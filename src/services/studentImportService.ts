import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type StudentImportRow = {
  admissionNumber: string; firstName: string; lastName: string; middleName?: string; gender?: string;
  dateOfBirth?: string; classCode?: string; sectionName?: string; rollNumber?: string;
  guardianName?: string; guardianEmail?: string; guardianPhone?: string; guardianRelationship?: string;
};

async function importBatch(studentRows: StudentImportRow[]) {
  if (!isSupabaseConfigured) throw new Error('Connect Supabase before importing production student records.');
  const { data, error } = await supabase.functions.invoke('admin-staff', { body: { action: 'bulk-import-students', studentRows } });
  if (error) throw new Error(error.message || 'The student import service could not complete this request.');
  if (!data?.result) throw new Error('The student import service returned no result.');
  return data.result as { imported: { admissionNumber: string; studentId: string }[]; failures: { admissionNumber: string; error: string }[]; auditWarning?: string };
}

export async function importStudentsToSupabase(studentRows: StudentImportRow[]) {
  const result: Awaited<ReturnType<typeof importBatch>> = { imported: [], failures: [] };
  const size = 20;
  for (let start = 0; start < studentRows.length; start += size) {
    try {
      const batch = await importBatch(studentRows.slice(start, start + size));
      result.imported.push(...batch.imported);
      result.failures.push(...batch.failures);
      if (batch.auditWarning) result.auditWarning = batch.auditWarning;
    } catch (error) {
      const end = Math.min(start + size, studentRows.length);
      const detail = error instanceof Error ? error.message : 'Service unavailable';
      throw new Error(`${result.imported.length} confirmed imports, ${result.failures.length} rejected. Check rows ${start + 1}–${end} by admission number before retrying. Later rows were skipped. ${detail}`);
    }
  }
  return result;
}
