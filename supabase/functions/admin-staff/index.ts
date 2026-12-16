import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

type Action = 'list' | 'invite' | 'update-permissions' | 'set-active' | 'list-parents' | 'bulk-invite-parents' | 'resend-parent-invite' | 'set-parent-active' | 'update-parent-links' | 'bulk-import-students';

type ParentImportRow = {
  parentName?: string;
  parentEmail?: string;
  parentPhone?: string;
  relationship?: string;
  studentAdmissionNumber?: string;
};

type StudentImportRow = {
  admissionNumber?: string; firstName?: string; lastName?: string; middleName?: string;
  gender?: string; dateOfBirth?: string; classCode?: string; sectionName?: string;
  rollNumber?: string; guardianName?: string; guardianEmail?: string; guardianPhone?: string; guardianRelationship?: string;
};

type RequestBody = {
  action: Action;
  userId?: string;
  fullName?: string;
  email?: string;
  employeeId?: string;
  designation?: string;
  department?: string;
  permissionKeys?: string[];
  isActive?: boolean;
  rows?: ParentImportRow[];
  parentId?: string;
  studentAdmissionNumbers?: string[];
  studentRows?: StudentImportRow[];
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((origin) => origin.trim()).filter(Boolean);

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured for admin-staff.');
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function isOriginAllowed(origin: string | null) {
  return Boolean(origin && ALLOWED_ORIGINS.includes(origin));
}

function headers(request: Request) {
  const origin = request.headers.get('Origin');
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Vary': 'Origin',
    ...(isOriginAllowed(origin)
      ? { 'Access-Control-Allow-Origin': origin!, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
      : {}),
  };
}

function json(request: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: headers(request) });
}

function safeText(value: unknown, max = 160) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
    : '';
}

function boundedText(value: unknown, max: number, label: string) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value !== 'string') throw new Error(`${label} must be text.`);
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length > max) throw new Error(`${label} must be ${max} characters or fewer.`);
  return cleaned;
}

class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'RequestError';
  }
}

const MAX_REQUEST_BYTES = 1_048_576;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function readJsonBody(request: Request): Promise<RequestBody> {
  const contentType = request.headers.get('Content-Type') || '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw new RequestError('Send this request using application/json.', 415);
  }

  const declaredLength = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    throw new RequestError('Request body exceeds the 1 MB limit.', 413);
  }

  if (!request.body) throw new RequestError('Request body is required.', 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BYTES) {
        await reader.cancel();
        throw new RequestError('Request body exceeds the 1 MB limit.', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new RequestError('Request body must contain valid UTF-8 JSON.', 400);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new RequestError('Request body must be a JSON object.', 400);
  }
  if (typeof (parsed as { action?: unknown }).action !== 'string') {
    throw new RequestError('A valid action is required.', 400);
  }
  return parsed as RequestBody;
}

function validDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validPhone(value: string) {
  if (!value) return true;
  const digits = value.replace(/\D/g, '');
  return /^[+\d().\-\s]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

function normalisePermissionKeys(value: unknown) {
  if (!Array.isArray(value)) throw new Error('Permissions must be supplied as a list.');
  const valid = value.filter((key): key is string =>
    typeof key === 'string' && /^module\.[a-z_]+\.(view|create|update|delete|approve|manage)$/.test(key),
  );
  if (valid.length !== value.length) throw new Error('One or more requested permissions are invalid.');
  return [...new Set(valid)];
}

async function requireActiveAdmin(request: Request) {
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) throw new RequestError('A signed-in administrator is required.', 401);

  const token = authorization.slice('Bearer '.length);
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) throw new RequestError('Your sign-in session is invalid or has expired.', 401);

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, role, is_active')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (profileError || !profile || profile.role !== 'admin' || !profile.is_active) {
    throw new RequestError('Only active administrators can manage staff access.', 403);
  }
  return authData.user;
}

async function validatePermissionKeys(keys: string[]) {
  const { data, error } = await admin.from('permissions').select('id, key').in('key', keys);
  if (error) throw error;
  if ((data || []).length !== keys.length) throw new Error('One or more requested permissions are invalid.');
  return data || [];
}

async function buildStaffRecord(userId: string) {
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, full_name, email, is_active')
    .eq('id', userId)
    .single();
  if (profileError || !profile) throw new Error('Staff profile not found.');

  const [{ data: teacher }, { data: grants }] = await Promise.all([
    admin.from('teachers').select('id, designation, department').eq('user_id', userId).maybeSingle(),
    admin.from('user_permissions').select('permissions(key)').eq('user_id', userId),
  ]);

  const permissionKeys = (grants || [])
    .map((grant) => (grant.permissions as unknown as { key?: string } | null)?.key)
    .filter((key): key is string => Boolean(key));

  return {
    userId: profile.id,
    teacherId: teacher?.id || null,
    fullName: profile.full_name,
    email: profile.email,
    designation: teacher?.designation || null,
    department: teacher?.department || null,
    isActive: profile.is_active,
    permissionKeys,
  };
}

async function listStaff() {
  const { data, error } = await admin.from('profiles')
    .select('id,full_name,email,is_active,teachers(id,designation,department),user_permissions!user_permissions_user_id_fkey(permissions(key))')
    .eq('role', 'teacher').order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(profile => {
    const teacher = profile.teachers?.[0];
    return {
      userId: profile.id, fullName: profile.full_name, email: profile.email,
      isActive: profile.is_active, teacherId: teacher?.id || null,
      designation: teacher?.designation || null, department: teacher?.department || null,
      permissionKeys: profile.user_permissions.flatMap(grant => {
        const permission = grant.permissions as unknown as { key?: string } | null;
        return permission?.key ? [permission.key] : [];
      }),
    };
  });
}

async function inviteTeacher(body: RequestBody, actorId: string) {
  const fullName = boundedText(body.fullName, 160, 'Full name');
  const email = boundedText(body.email, 254, 'Work email').toLowerCase();
  const employeeId = boundedText(body.employeeId, 64, 'Employee ID');
  const designation = boundedText(body.designation || 'Faculty Member', 96, 'Designation') || 'Faculty Member';
  const department = boundedText(body.department || 'Academics', 96, 'Department') || 'Academics';
  const permissionKeys = normalisePermissionKeys(body.permissionKeys ?? []);

  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || employeeId.length < 2) {
    throw new Error('Provide a name, valid work email, and employee ID.');
  }
  if (permissionKeys.length > 162) throw new Error('Too many permissions were requested.');

  const permissions = await validatePermissionKeys(permissionKeys);
  const origin = ALLOWED_ORIGINS[0];
  if (!origin) throw new Error('ALLOWED_ORIGINS is not configured for staff invitation links.');

  const [profileLookup, teacherLookup] = await Promise.all([
    admin.from('profiles').select('id').eq('email', email).maybeSingle(),
    admin.from('teachers').select('id').eq('employee_id', employeeId).maybeSingle(),
  ]);
  if (profileLookup.error || teacherLookup.error) throw new Error('Unable to verify the email and employee ID. No invitation was created.');
  if (profileLookup.data) throw new Error('A profile already exists for this work email.');
  if (teacherLookup.data) throw new Error('That employee ID is already in use.');

  const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, role: 'teacher' },
    redirectTo: `${origin}/auth/reset-password`,
  });
  if (inviteError || !invite.user) throw new Error(inviteError?.message || 'Unable to send the staff invitation.');

  const userId = invite.user.id;
  const nameParts = fullName.split(/\s+/);
  const firstName = nameParts.shift() || fullName;
  const lastName = nameParts.join(' ') || '-';

  try {
    const { error: profileError } = await admin.from('profiles').upsert({
      id: userId, email, full_name: fullName, role: 'teacher', is_active: true,
    }, { onConflict: 'id' });
    if (profileError) throw profileError;

    const { error: teacherError } = await admin.from('teachers').insert({
      user_id: userId,
      first_name: firstName,
      last_name: lastName,
      employee_id: employeeId,
      email,
      designation,
      department,
      status: 'active',
    });
    if (teacherError) throw teacherError;

    if (permissions.length) {
      const { error: grantsError } = await admin.from('user_permissions').insert(
        permissions.map((permission) => ({ user_id: userId, permission_id: permission.id, granted_by: actorId })),
      );
      if (grantsError) throw grantsError;
    }

    const { error: auditError } = await admin.rpc('record_security_audit', {
      action_name: 'INVITE_STAFF', entity_name: 'profile', entity_value: userId,
      details: { email, permission_count: permissionKeys.length, actor_id: actorId },
    });
    if (auditError) throw new Error('The staff invitation could not be recorded in the audit log. The account will be rolled back.');
  } catch (error) {
    // Avoid leaving an unusable account if provisioning or required audit logging
    // fails after Supabase Auth accepted the invitation.
    const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
    if (cleanupError) {
      throw new Error('Staff provisioning failed and automatic account cleanup also failed. Disable the new account and review its profile before retrying.');
    }
    throw error;
  }
  return buildStaffRecord(userId);
}

async function updatePermissions(userId: string, permissionKeys: string[], actorId: string) {
  if (!UUID_PATTERN.test(userId)) throw new Error('Invalid staff account.');
  const keys = normalisePermissionKeys(permissionKeys);
  const permissions = await validatePermissionKeys(keys);

  const { data: profile, error: profileError } = await admin.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (profileError || !profile || profile.role !== 'teacher') throw new Error('Only teacher accounts can receive staff module permissions.');

  const { error } = await admin.rpc('replace_staff_permissions', {
    actor: actorId, target: userId, grants: permissions.map(permission => permission.id),
  });
  if (error) throw error;
  return buildStaffRecord(userId);
}

async function setStaffActive(userId: string, isActive: unknown, actorId: string) {
  if (!UUID_PATTERN.test(userId) || typeof isActive !== 'boolean') throw new Error('Invalid account status request.');
  const { data: profile, error: profileError } = await admin.from('profiles').select('role, is_active').eq('id', userId).maybeSingle();
  if (profileError || !profile || profile.role !== 'teacher') throw new Error('Only teacher accounts can be enabled or disabled here.');

  if (isActive) {
    // Keep the profile inactive until the Auth ban has been lifted successfully.
    const { error: authError } = await admin.auth.admin.updateUserById(userId, { ban_duration: 'none' });
    if (authError) throw new Error('The account could not be enabled in the authentication service.');
    const { error: profileUpdateError } = await admin.from('profiles').update({ is_active: true }).eq('id', userId);
    if (profileUpdateError) {
      if (!profile.is_active) await admin.auth.admin.updateUserById(userId, { ban_duration: '876000h' });
      throw new Error('The authentication account was updated, but the profile could not be enabled. The account remains blocked until repaired.');
    }
  } else {
    // Disable the RLS-visible profile first; this remains fail-closed even if
    // Auth banning is temporarily unavailable.
    const { error: profileUpdateError } = await admin.from('profiles').update({ is_active: false }).eq('id', userId);
    if (profileUpdateError) throw profileUpdateError;
    const { error: authError } = await admin.auth.admin.updateUserById(userId, { ban_duration: '876000h' });
    if (authError) throw new Error('The profile is disabled, but Auth could not apply its additional ban. RLS access is already blocked; retry the operation.');
  }

  const { error: auditError } = await admin.rpc('record_security_audit', {
    action_name: isActive ? 'ENABLE_STAFF' : 'DISABLE_STAFF', entity_name: 'profile', entity_value: userId,
    details: { actor_id: actorId, is_active: isActive },
  });
  const staff = await buildStaffRecord(userId);
  return auditError ? { ...staff, auditWarning: 'Account status changed, but the audit entry could not be saved. Review the audit log.' } : staff;
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const parentQuery = () => admin.from('parents').select('id, user_id, name, email, phone, relationship, portal_status, profiles(id, full_name, email, is_active), parent_students(students(id, admission_number, full_name))');

function formatParent(parent: NonNullable<Awaited<ReturnType<typeof parentQuery>>['data']>[number]) {
  const profile = parent.profiles as unknown as { id: string; full_name: string; email: string; is_active: boolean } | null;
  const links = (parent.parent_students || []) as unknown as { students: { id: string; admission_number: string; full_name: string } | null }[];
  return {
    parentId: parent.id,
    userId: parent.user_id,
    fullName: parent.name,
    email: parent.email,
    phone: parent.phone,
    relationship: parent.relationship,
    isActive: parent.portal_status === 'active' && Boolean(profile?.is_active),
    linkedStudents: links.map((link) => link.students).filter(Boolean),
  };
}

async function parentRecord(parentId: string) {
  const { data, error } = await parentQuery().eq('id', parentId).single();
  if (error || !data) throw new Error('Parent account not found.');
  return formatParent(data);
}

async function listParents() {
  const { data, error } = await parentQuery().order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(formatParent);
}

async function resolveStudents(admissionNumbers: unknown) {
  if (!Array.isArray(admissionNumbers) || admissionNumbers.length > 500 || !admissionNumbers.every((value) => typeof value === 'string')) {
    throw new Error('Provide between 1 and 500 student admission numbers as text values.');
  }
  const cleanedNumbers = admissionNumbers.map((value) => boundedText(value, 64, 'Admission number').toUpperCase());
  if (cleanedNumbers.some((value) => !value)) throw new Error('Student admission numbers cannot be empty.');
  const uniqueNumbers = [...new Set(cleanedNumbers)];
  if (!uniqueNumbers.length) throw new Error('At least one student admission number is required.');
  const { data, error } = await admin
    .from('students')
    .select('id, admission_number')
    .in('admission_number', uniqueNumbers)
    .eq('status', 'active');
  if (error) throw new Error('Unable to verify the supplied student admission numbers.');
  const found = new Map((data || []).map((student) => [student.admission_number, student.id]));
  const missing = uniqueNumbers.filter((number) => !found.has(number));
  if (missing.length) throw new Error(`No active student was found for: ${missing.join(', ')}.`);
  return uniqueNumbers.map((number) => found.get(number)!);
}

async function provisionParent(row: ParentImportRow, actorId: string) {
  const fullName = boundedText(row.parentName, 160, 'Parent name');
  const email = boundedText(row.parentEmail, 254, 'Parent email').toLowerCase();
  const phone = boundedText(row.parentPhone, 32, 'Parent phone');
  const relationship = boundedText(row.relationship || 'Guardian', 48, 'Relationship') || 'Guardian';
  const admissionNumbers = [boundedText(row.studentAdmissionNumber, 64, 'Student admission number')];
  if (fullName.length < 2 || !validEmail(email)) throw new Error('Each parent needs a name and a valid email address.');
  if (!validPhone(phone)) throw new Error('Parent phone must contain 7–15 digits.');

  // Validate all existing records before sending an invitation or creating an Auth user.
  const studentIds = await resolveStudents(admissionNumbers);
  const origin = ALLOWED_ORIGINS[0];
  if (!origin) throw new Error('ALLOWED_ORIGINS is not configured for parent invitation links.');

  const { data: existingParent, error: findParentError } = await admin
    .from('parents')
    .select('id, user_id, portal_status, name, phone, relationship, email')
    .eq('email', email)
    .maybeSingle();
  if (findParentError) throw new Error('Unable to verify the parent family record. No changes were made.');
  if (existingParent && existingParent.portal_status !== 'active') {
    throw new Error('This parent portal is disabled. Re-enable it in Parent & Family Access before adding learners.');
  }

  const { data: existingProfile, error: profileLookupError } = await admin
    .from('profiles').select('id, email, role, is_active').eq('email', email).maybeSingle();
  if (profileLookupError) throw new Error('Unable to verify the parent account. No changes were made.');
  if (existingProfile && existingProfile.role !== 'parent') throw new Error(`${email} is already used by a non-parent account.`);
  if (existingProfile && !existingProfile.is_active) throw new Error('This parent account is disabled. Re-enable it in Parent & Family Access before adding learners or resending access.');
  if (existingParent?.user_id && existingProfile && existingParent.user_id !== existingProfile.id) {
    throw new Error('The family record and account email point to different users. Correct the parent email/account link before retrying.');
  }

  let userId = existingParent?.user_id || existingProfile?.id || null;
  if (existingParent?.user_id && !existingProfile) {
    const { data: linkedProfile, error: linkedProfileError } = await admin
      .from('profiles').select('id, email, role, is_active').eq('id', existingParent.user_id).maybeSingle();
    if (linkedProfileError || !linkedProfile || linkedProfile.role !== 'parent' || !linkedProfile.is_active) {
      throw new Error('The existing family record is linked to an unavailable account. Repair the account link before retrying.');
    }
    if (linkedProfile.email.toLowerCase() !== email) {
      throw new Error('The family record is linked to a different email address. Update the parent email before retrying.');
    }
    userId = linkedProfile.id;
  }

  let createdAuthUser = false;
  let accessEmailSent = false;
  if (!userId) {
    const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName, role: 'parent' }, redirectTo: `${origin}/auth/reset-password`,
    });
    if (inviteError || !invite.user) throw new Error(inviteError?.message || `Unable to invite ${email}.`);
    userId = invite.user.id;
    createdAuthUser = true;
    accessEmailSent = true;

    const { error: newProfileError } = await admin.from('profiles').upsert({
      id: userId, email, full_name: fullName, phone: phone || null, role: 'parent', is_active: true,
    }, { onConflict: 'id' });
    if (newProfileError) {
      const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
      if (cleanupError) throw new Error('Parent profile creation failed and automatic account cleanup also failed. Review this account before retrying.');
      throw new Error('Parent profile could not be created. No invitation was retained.');
    }
  }

  const wasExistingParent = Boolean(existingParent);
  const parentId = existingParent?.id;
  let resolvedParentId = parentId || '';
  if (existingParent) {
    const { error } = await admin.from('parents').update({
      user_id: userId, name: fullName, phone: phone || null, relationship,
    }).eq('id', existingParent.id);
    if (error) {
      if (createdAuthUser) {
        await admin.from('profiles').delete().eq('id', userId);
        await admin.auth.admin.deleteUser(userId);
      }
      throw new Error('Parent details could not be updated.');
    }
  } else {
    const { data, error } = await admin.from('parents').insert({
      user_id: userId, name: fullName, email, phone: phone || null, relationship,
      primary_contact: true, portal_status: 'active',
    }).select('id').single();
    if (error || !data) {
      if (createdAuthUser) {
        await admin.from('profiles').delete().eq('id', userId);
        await admin.auth.admin.deleteUser(userId);
      }
      throw new Error('Unable to create the parent family record.');
    }
    resolvedParentId = data.id;
  }

  const { error: linksError } = await admin.from('parent_students').upsert(
    studentIds.map((studentId) => ({ parent_id: resolvedParentId, student_id: studentId, relationship })),
    { onConflict: 'parent_id,student_id' },
  );
  if (linksError) {
    // Compensate the parent/profile/Auth writes if this row could not be linked.
    if (wasExistingParent && existingParent) {
      await admin.from('parents').update({
        user_id: existingParent.user_id, name: existingParent.name, phone: existingParent.phone,
        relationship: existingParent.relationship,
      }).eq('id', existingParent.id);
    } else {
      await admin.from('parents').delete().eq('id', resolvedParentId);
    }
    if (createdAuthUser) {
      await admin.from('profiles').delete().eq('id', userId);
      await admin.auth.admin.deleteUser(userId);
    }
    throw new Error('The parent account could not be linked to the learner. Any new account changes were rolled back; review the family record before retrying.');
  }

  let setupEmailWarning: string | undefined;
  if (!createdAuthUser) {
    // Existing parent profiles may never have accepted an old invitation, or may
    // have forgotten their password. Send a verified password-setup/recovery link.
    const { error: setupError } = await admin.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/reset-password`,
    });
    if (setupError) setupEmailWarning = 'The account and learner link were saved, but the password setup email could not be sent. Use Resend after checking the school email provider.';
    else accessEmailSent = true;
  }

  const { error: auditError } = await admin.rpc('record_security_audit', {
    action_name: 'INVITE_PARENT', entity_name: 'parent', entity_value: resolvedParentId,
    details: { email, student_count: studentIds.length, actor_id: actorId },
  });
  const record = await parentRecord(resolvedParentId);
  return {
    ...record,
    accessEmailSent,
    ...(setupEmailWarning ? { setupEmailWarning } : {}),
    ...(auditError ? { auditWarning: 'Parent access was saved, but the audit entry could not be saved. Review the audit log.' } : {}),
  };
}

async function bulkInviteParents(rows: ParentImportRow[], actorId: string) {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 500) {
    throw new Error('Upload between 1 and 500 parent rows at a time.');
  }

  const grouped = new Map<string, ParentImportRow & { studentAdmissionNumbers: string[] }>();
  const failures: { email: string; error: string }[] = [];
  rows.forEach((row, index) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      failures.push({ email: `Row ${index + 2}`, error: 'Each row must contain a parent email and student admission number.' });
      return;
    }
    const rawEmail = typeof row.parentEmail === 'string' ? row.parentEmail : '';
    try {
      const name = boundedText(row.parentName, 160, 'Parent name');
      const email = boundedText(row.parentEmail, 254, 'Parent email').toLowerCase();
      const phone = boundedText(row.parentPhone, 32, 'Parent phone');
      const relationship = boundedText(row.relationship || 'Guardian', 48, 'Relationship') || 'Guardian';
      const admission = boundedText(row.studentAdmissionNumber, 64, 'Student admission number').toUpperCase();
      if (name.length < 2 || !validEmail(email) || !admission) throw new Error('A parent name, valid email, and student admission number are required.');
      if (!validPhone(phone)) throw new Error('Parent phone must contain 7–15 digits.');

      const current = grouped.get(email);
      if (current) {
        const sameName = safeText(current.parentName, 160).toLocaleLowerCase() === name.toLocaleLowerCase();
        const samePhone = safeText(current.parentPhone, 32) === phone;
        const sameRelationship = safeText(current.relationship || 'Guardian', 48).toLocaleLowerCase() === relationship.toLocaleLowerCase();
        if (!sameName || !samePhone || !sameRelationship) throw new Error('Rows for the same parent email must use consistent name, phone, and relationship details.');
        current.studentAdmissionNumbers.push(admission);
      } else {
        grouped.set(email, { parentName: name, parentEmail: email, parentPhone: phone, relationship, studentAdmissionNumber: admission, studentAdmissionNumbers: [admission] });
      }
    } catch (error) {
      failures.push({ email: safeText(rawEmail, 254) || `Row ${index + 2}`, error: error instanceof Error ? error.message : 'Invalid parent row.' });
    }
  });

  const invited: Record<string, unknown>[] = [];
  const auditWarnings: string[] = [];
  for (const parent of grouped.values()) {
    try {
      // Validate every child before provisioning the account so an invalid sibling
      // admission number cannot leave a partially processed family record.
      const allStudentIds = await resolveStudents(parent.studentAdmissionNumbers);
      const first = await provisionParent({ ...parent, studentAdmissionNumber: parent.studentAdmissionNumbers[0] }, actorId);
      if ('auditWarning' in first && typeof first.auditWarning === 'string') auditWarnings.push(`${parent.parentEmail}: ${first.auditWarning}`);
      let siblingLinkError: string | null = null;
      if (parent.studentAdmissionNumbers.length > 1) {
        const ids = allStudentIds;
        const { error: linkError } = await admin
          .from('parent_students')
          .upsert(ids.map((studentId) => ({ parent_id: first.parentId, student_id: studentId, relationship: safeText(parent.relationship || 'Guardian', 48) || 'Guardian' })), { onConflict: 'parent_id,student_id' });
        if (linkError) {
          siblingLinkError = 'The parent account and first learner link were saved, but additional sibling links could not be saved. Review the family record before retrying.';
          failures.push({ email: safeText(parent.parentEmail, 254), error: siblingLinkError });
        } else {
          const { error: auditError } = await admin.rpc('record_security_audit', {
            action_name: 'LINK_PARENT_SIBLINGS', entity_name: 'parent', entity_value: first.parentId,
            details: { student_count: ids.length, actor_id: actorId },
          });
          if (auditError) auditWarnings.push(`${parent.parentEmail}: sibling links were saved but the audit entry could not be saved.`);
        }
      }
      const finalRecord = await parentRecord(first.parentId);
      const hasAuditWarning = auditWarnings.some((warning) => warning.startsWith(`${parent.parentEmail}:`));
      invited.push({
        ...finalRecord,
        accessEmailSent: Boolean(first.accessEmailSent),
        ...('setupEmailWarning' in first && typeof first.setupEmailWarning === 'string' ? { setupEmailWarning: first.setupEmailWarning } : {}),
        ...(hasAuditWarning ? { auditWarning: 'One or more operations completed without a corresponding audit entry.' } : {}),
      });
    } catch (error) {
      failures.push({ email: safeText(parent.parentEmail, 254), error: error instanceof Error ? error.message : 'Unable to create parent access.' });
    }
  }
  return { invited, failures, auditWarnings };
}

async function resendParentInvite(parentId: string, actorId: string) {
  const parent = await parentRecord(parentId);
  if (!parent.isActive) throw new Error('This parent account is disabled. Enable access before sending a password setup email.');
  if (!parent.email || !validEmail(parent.email)) throw new Error('This parent does not have a valid email address.');
  const origin = ALLOWED_ORIGINS[0];
  if (!origin) throw new Error('ALLOWED_ORIGINS is not configured for password setup links.');
  const { error } = await admin.auth.resetPasswordForEmail(parent.email, { redirectTo: `${origin}/auth/reset-password` });
  if (error) throw new Error('The password setup email could not be sent.');
  const { error: auditError } = await admin.rpc('record_security_audit', {
    action_name: 'RESEND_PARENT_INVITE', entity_name: 'parent', entity_value: parent.parentId,
    details: { email: parent.email, actor_id: actorId },
  });
  return auditError ? { ...parent, auditWarning: 'The email was sent, but the audit entry could not be saved. Review the audit log.' } : parent;
}

async function setParentActive(parentId: string, isActive: unknown, actorId: string) {
  const parent = await parentRecord(parentId);
  if (!parent.userId || typeof isActive !== 'boolean') throw new Error('Invalid parent account request.');
  if (isActive) {
    const { error: authError } = await admin.auth.admin.updateUserById(parent.userId, { ban_duration: 'none' });
    if (authError) throw new Error('The parent account could not be enabled in the authentication service.');
    const { error: profileError } = await admin.from('profiles').update({ is_active: true }).eq('id', parent.userId);
    if (profileError) {
      await admin.auth.admin.updateUserById(parent.userId, { ban_duration: '876000h' });
      throw new Error('The Auth account was updated but the profile could not be enabled. The account remains blocked until repaired.');
    }
    const { error: parentError } = await admin.from('parents').update({ portal_status: 'active' }).eq('id', parentId);
    if (parentError) {
      await admin.from('profiles').update({ is_active: false }).eq('id', parent.userId);
      await admin.auth.admin.updateUserById(parent.userId, { ban_duration: '876000h' });
      throw new Error('The parent portal could not be enabled. Access was left blocked until the record is repaired.');
    }
  } else {
    // Disable portal status first because RLS checks it even if Auth has a live token.
    const { error: parentError } = await admin.from('parents').update({ portal_status: 'inactive' }).eq('id', parentId);
    if (parentError) throw parentError;
    const { error: profileError } = await admin.from('profiles').update({ is_active: false }).eq('id', parent.userId);
    if (profileError) throw new Error('Parent portal access is blocked, but the profile status could not be updated. Review this account.');
    const { error: authError } = await admin.auth.admin.updateUserById(parent.userId, { ban_duration: '876000h' });
    if (authError) throw new Error('Parent portal access is blocked by RLS, but Auth could not apply its additional ban. Retry the operation.');
  }
  const { error: auditError } = await admin.rpc('record_security_audit', {
    action_name: isActive ? 'ENABLE_PARENT' : 'DISABLE_PARENT',
    entity_name: 'parent', entity_value: parentId,
    details: { email: parent.email, is_active: isActive, actor_id: actorId },
  });
  const updated = await parentRecord(parentId);
  return auditError
    ? { ...updated, auditWarning: 'Parent access changed, but the audit event could not be saved. Review the audit log.' }
    : updated;
}

async function updateParentLinks(parentId: string, admissionNumbers: unknown, actorId: string) {
  if (!UUID_PATTERN.test(parentId)) throw new Error('Invalid parent account.');
  const parent = await parentRecord(parentId);
  const studentIds = Array.isArray(admissionNumbers) && admissionNumbers.length === 0
    ? []
    : await resolveStudents(admissionNumbers);
  const { data: previousLinks, error: previousError } = await admin
    .from('parent_students')
    .select('student_id, relationship')
    .eq('parent_id', parentId);
  if (previousError) throw new Error('Unable to read the current family links. No changes were made.');

  const { error: removeError } = await admin.from('parent_students').delete().eq('parent_id', parentId);
  if (removeError) throw removeError;
  const { error: addError } = studentIds.length
    ? await admin.from('parent_students').insert(
      studentIds.map((studentId) => ({ parent_id: parentId, student_id: studentId, relationship: 'Child' })),
    )
    : { error: null };
  if (addError) {
    const { error: rollbackError } = previousLinks?.length
      ? await admin.from('parent_students').insert(previousLinks.map((link) => ({ ...link, parent_id: parentId })))
      : { error: null };
    if (rollbackError) throw new Error('Family links could not be updated and restoring the previous links also failed. Review this family record immediately.');
    throw new Error('Family links could not be updated. The previous links were restored.');
  }

  const { error: auditError } = await admin.rpc('record_security_audit', {
    action_name: 'UPDATE_PARENT_LINKS', entity_name: 'parent', entity_value: parentId,
    details: { student_count: studentIds.length, parent_email: parent.email, actor_id: actorId },
  });
  const updated = await parentRecord(parentId);
  return auditError
    ? { ...updated, auditWarning: 'Family links were updated, but the audit event could not be saved. Review the audit log.' }
    : updated;
}

async function bulkImportStudents(rows: StudentImportRow[], actorId: string) {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 500) {
    throw new Error('Upload between 1 and 500 student rows at a time.');
  }

  const seen = new Set<string>();
  const imported: { admissionNumber: string; studentId: string }[] = [];
  const failures: { admissionNumber: string; error: string }[] = [];
  const yearResult = await admin.from('academic_years').select('id').eq('is_current', true).maybeSingle();
  if (yearResult.error) throw new Error('Unable to read current academic-year settings.');
  const currentYear = yearResult.data;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());

  for (const rawRow of rows) {
    let admissionNumber = '';
    try {
      if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
        throw new Error('Each CSV row must be a valid student record.');
      }

      admissionNumber = boundedText(rawRow.admissionNumber, 64, 'Admission number').toUpperCase();
      const firstName = boundedText(rawRow.firstName, 80, 'First name');
      const lastName = boundedText(rawRow.lastName, 80, 'Last name');
      const middleName = boundedText(rawRow.middleName, 80, 'Middle name');
      const gender = safeText(rawRow.gender || 'other', 10).toLowerCase();
      const guardianEmail = boundedText(rawRow.guardianEmail, 254, 'Guardian email').toLowerCase();
      const guardianPhone = boundedText(rawRow.guardianPhone, 32, 'Guardian phone');
      const dateOfBirth = boundedText(rawRow.dateOfBirth, 10, 'Date of birth');

      if (!admissionNumber || firstName.length < 1 || lastName.length < 1) {
        throw new Error('Admission number, first name, and last name are required.');
      }
      if (!/^[A-Z0-9][A-Z0-9 ._/-]{0,63}$/.test(admissionNumber)) {
        throw new Error('Admission number can contain letters, numbers, spaces, dots, slashes, underscores, and hyphens only.');
      }
      if (!['male', 'female', 'other'].includes(gender)) throw new Error('Gender must be male, female, or other.');
      if (guardianEmail && !validEmail(guardianEmail)) throw new Error('Guardian email is invalid.');
      if (!validPhone(guardianPhone)) throw new Error('Guardian phone must contain 7–15 digits.');
      if (dateOfBirth && !validDateOnly(dateOfBirth)) throw new Error('Date of birth must be a real date in YYYY-MM-DD format.');
      if (dateOfBirth && dateOfBirth > today) throw new Error('Date of birth cannot be in the future.');

      const normalizedAdmission = admissionNumber.toLowerCase();
      if (seen.has(normalizedAdmission)) throw new Error('Duplicate admission number in this file.');
      seen.add(normalizedAdmission);

      const duplicateResult = await admin.from('students').select('id').eq('admission_number', admissionNumber).maybeSingle();
      if (duplicateResult.error) throw new Error('Unable to verify whether this admission number already exists.');
      if (duplicateResult.data) throw new Error('Admission number already exists.');

      const classCode = boundedText(rawRow.classCode, 64, 'Class code');
      const sectionName = boundedText(rawRow.sectionName, 64, 'Section name');
      let classId: string | null = null;
      let sectionId: string | null = null;

      if (sectionName && !classCode) throw new Error('A section can only be assigned when a class code is provided.');
      if (classCode) {
        if (!currentYear) throw new Error('No current academic year is configured for enrollment.');
        const classResult = await admin.from('classes').select('id').eq('code', classCode).maybeSingle();
        if (classResult.error) throw new Error('Unable to verify the supplied class code.');
        if (!classResult.data) throw new Error(`Class code ${classCode} was not found.`);
        classId = classResult.data.id;

        if (sectionName) {
          const sectionResult = await admin.from('sections').select('id').eq('class_id', classId).eq('name', sectionName).maybeSingle();
          if (sectionResult.error) throw new Error('Unable to verify the supplied section.');
          if (!sectionResult.data) throw new Error(`Section ${sectionName} was not found for class ${classCode}.`);
          sectionId = sectionResult.data.id;
        }
      }

      const studentResult = await admin.from('students').insert({
        admission_number: admissionNumber,
        first_name: firstName,
        middle_name: middleName || null,
        last_name: lastName,
        gender,
        date_of_birth: dateOfBirth || null,
        admission_date: today,
        roll_number: safeText(rawRow.rollNumber, 32) || null,
        guardian_name: safeText(rawRow.guardianName, 160) || null,
        guardian_email: guardianEmail || null,
        guardian_phone: guardianPhone || null,
        guardian_relationship: safeText(rawRow.guardianRelationship || 'Guardian', 48) || 'Guardian',
        primary_guardian: safeText(rawRow.guardianRelationship || 'Guardian', 48) || 'Guardian',
        status: 'active',
      }).select('id, student_id').single();

      if (studentResult.error || !studentResult.data) {
        // Do not expose SQL details to the client. Duplicate constraints are
        // also enforced by PostgreSQL in case another import races this one.
        const code = (studentResult.error as { code?: string } | null)?.code;
        if (code === '23505') throw new Error('Admission number or generated student ID already exists.');
        throw new Error('Student record could not be created. Check the row and try again.');
      }

      const student = studentResult.data;
      if (classId && currentYear) {
        const { error: enrollmentError } = await admin.from('enrollments').insert({
          student_id: student.id,
          class_id: classId,
          section_id: sectionId,
          academic_year_id: currentYear.id,
          roll_number: safeText(rawRow.rollNumber, 32) || null,
          status: 'active',
        });
        if (enrollmentError) {
          const { error: cleanupError } = await admin.from('students').delete().eq('id', student.id);
          if (cleanupError) throw new Error('Enrollment failed and automatic rollback failed. Review the student record before retrying.');
          throw new Error('Enrollment could not be created. No student record was retained for this row.');
        }
      }

      imported.push({ admissionNumber, studentId: student.student_id });
    } catch (error) {
      failures.push({
        admissionNumber: admissionNumber || 'Unknown row',
        error: error instanceof Error ? error.message : 'Unable to import student.',
      });
    }
  }

  const { error: auditError } = await admin.rpc('record_security_audit', {
    action_name: 'BULK_IMPORT_STUDENTS',
    entity_name: 'student',
    details: { imported: imported.length, failed: failures.length, actor_id: actorId },
  });
  return {
    imported,
    failures,
    ...(auditError ? { auditWarning: 'Student rows were processed, but the audit entry could not be saved. Contact the system administrator.' } : {}),
  };
}

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin');
  if (request.method === 'OPTIONS') {
    return isOriginAllowed(origin) ? new Response(null, { status: 204, headers: headers(request) }) : json(request, { error: 'Origin is not allowed.' }, 403);
  }
  if (request.method !== 'POST' || !isOriginAllowed(origin)) return json(request, { error: 'Request is not allowed.' }, 403);

  try {
    const body = await readJsonBody(request);
    const actor = await requireActiveAdmin(request);
    switch (body.action) {
      case 'list': return json(request, { staff: await listStaff() });
      case 'invite': return json(request, { staff: await inviteTeacher(body, actor.id) }, 201);
      case 'update-permissions': return json(request, { staff: await updatePermissions(body.userId || '', body.permissionKeys || [], actor.id) });
      case 'set-active': return json(request, { staff: await setStaffActive(body.userId || '', body.isActive, actor.id) });
      case 'list-parents': return json(request, { parents: await listParents() });
      case 'bulk-invite-parents': return json(request, { result: await bulkInviteParents(body.rows || [], actor.id) });
      case 'resend-parent-invite': return json(request, { parent: await resendParentInvite(body.parentId || '', actor.id) });
      case 'set-parent-active': return json(request, { parent: await setParentActive(body.parentId || '', body.isActive, actor.id) });
      case 'update-parent-links': return json(request, { parent: await updateParentLinks(body.parentId || '', body.studentAdmissionNumbers, actor.id) });
      case 'bulk-import-students': return json(request, { result: await bulkImportStudents(body.studentRows || [], actor.id) });
      default: return json(request, { error: 'Unsupported action.' }, 400);
    }
  } catch (error) {
    const candidate = error && typeof error === 'object' ? error as { code?: unknown; details?: unknown; hint?: unknown } : null;
    const looksLikeDatabaseError = Boolean(candidate && (
      typeof candidate.details === 'string' || typeof candidate.hint === 'string' ||
      (typeof candidate.code === 'string' && /^[0-9A-Z]{5}$/.test(candidate.code))
    ));
    if (looksLikeDatabaseError) {
      return json(request, { error: 'The operation could not be completed. Check the record and try again.' }, 500);
    }
    const message = error instanceof Error ? error.message : 'Unexpected access-control error.';
    const status = error instanceof RequestError ? error.status : 400;
    return json(request, { error: message }, status);
  }
});
