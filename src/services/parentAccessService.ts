import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type ParentImportRow = {
  parentName: string;
  parentEmail: string;
  parentPhone?: string;
  relationship?: string;
  studentAdmissionNumber: string;
};

export type ParentAccessRecord = {
  parentId: string;
  userId: string | null;
  fullName: string;
  email: string | null;
  phone: string | null;
  relationship: string | null;
  isActive: boolean;
  linkedStudents: { id: string; admission_number: string; full_name: string }[];
  auditWarning?: string;
  accessEmailSent?: boolean;
  setupEmailWarning?: string;
};

type EdgeResult<T> = { data?: T; error?: { message?: string } | Error | null };

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  if (!isSupabaseConfigured) throw new Error('Connect Supabase before sending parent invitations or saving parent links.');
  const result = await supabase.functions.invoke('admin-staff', { body }) as EdgeResult<T>;
  if (result.error) throw new Error(result.error.message || 'Parent access service could not complete this request.');
  if (!result.data) throw new Error('Parent access service returned no data.');
  return result.data;
}

export const parentAccessService = {
  isConfigured: isSupabaseConfigured,
  async list() {
    return (await invoke<{ parents: ParentAccessRecord[] }>({ action: 'list-parents' })).parents;
  },
  async bulkInvite(rows: ParentImportRow[]) {
    return (await invoke<{ result: { invited: ParentAccessRecord[]; failures: { email: string; error: string }[]; auditWarnings?: string[] } }>({ action: 'bulk-invite-parents', rows })).result;
  },
  async resend(parentId: string) {
    return (await invoke<{ parent: ParentAccessRecord }>({ action: 'resend-parent-invite', parentId })).parent;
  },
  async setActive(parentId: string, isActive: boolean) {
    return (await invoke<{ parent: ParentAccessRecord }>({ action: 'set-parent-active', parentId, isActive })).parent;
  },
  async updateLinks(parentId: string, studentAdmissionNumbers: string[]) {
    return (await invoke<{ parent: ParentAccessRecord }>({ action: 'update-parent-links', parentId, studentAdmissionNumbers })).parent;
  },
};
