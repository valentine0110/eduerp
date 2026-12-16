import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type StaffAccessRecord = {
  userId: string;
  teacherId: string | null;
  fullName: string;
  email: string;
  designation: string | null;
  department: string | null;
  isActive: boolean;
  permissionKeys: string[];
  auditWarning?: string;
};

export type InviteTeacherPayload = {
  fullName: string;
  email: string;
  employeeId: string;
  designation?: string;
  department?: string;
  permissionKeys: string[];
};

type EdgeResult<T> = { data?: T; error?: { message?: string } | Error | null };

function requireConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Connect Supabase before creating real staff logins or assigning live permissions.');
  }
}

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  requireConfigured();
  const result = await supabase.functions.invoke('admin-staff', { body }) as EdgeResult<T>;
  if (result.error) throw new Error(result.error.message || 'The access-control service could not complete this request.');
  if (!result.data) throw new Error('The access-control service returned no data.');
  return result.data;
}

export const adminAccessService = {
  isConfigured: isSupabaseConfigured,

  async listStaff(): Promise<StaffAccessRecord[]> {
    const response = await invoke<{ staff: StaffAccessRecord[] }>({ action: 'list' });
    return response.staff;
  },

  async inviteTeacher(payload: InviteTeacherPayload): Promise<StaffAccessRecord> {
    const response = await invoke<{ staff: StaffAccessRecord }>({ action: 'invite', ...payload });
    return response.staff;
  },

  async updatePermissions(userId: string, permissionKeys: string[]): Promise<StaffAccessRecord> {
    const response = await invoke<{ staff: StaffAccessRecord }>({
      action: 'update-permissions',
      userId,
      permissionKeys,
    });
    return response.staff;
  },

  async setStaffActive(userId: string, isActive: boolean): Promise<StaffAccessRecord> {
    const response = await invoke<{ staff: StaffAccessRecord }>({ action: 'set-active', userId, isActive });
    return response.staff;
  },
};
