import { reportSchoolError } from '@/services/reportSchoolError';
import { schoolStore } from '@/services/persistence/schoolStore';
import { useAuth } from '@/hooks/useAuth';
import { useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, FileUp, ShieldCheck, X } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/supabase';
import { schoolService as dataService } from '@/services/dataService';
import { parseCsvRecords } from '@/lib/csv';
import { importStudentsToSupabase, type StudentImportRow } from '@/services/studentImportService';

type Notice = { type: 'success' | 'error'; message: string } | null;
const REQUIRED = ['admission_number', 'first_name', 'last_name'];

function downloadTemplate() {
  const csv = 'admission_number,first_name,last_name,middle_name,gender,date_of_birth,class_code,section_name,roll_number,guardian_name,guardian_email,guardian_phone,guardian_relationship\nADM-101,Aarav,Sharma,,male,2014-06-15,G10,A,12,Neha Sharma,neha@example.com,+15551234567,Mother\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'student-import-template.csv'; anchor.click(); URL.revokeObjectURL(url);
}

export default function StudentBulkImportPanel({ onImported }: { onImported: () => void }) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [pendingRows, setPendingRows] = useState<StudentImportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [rowFailures, setRowFailures] = useState<{ admissionNumber: string; error: string }[]>([]);

  const importLocal = async (rows: StudentImportRow[]) => {
    const classes = dataService.getClasses(); const sections = dataService.getSections(); const year = dataService.getAcademicYears().find((entry) => entry.is_current);
    const imported: string[] = []; const failures: { admissionNumber: string; error: string }[] = [];
    for (const row of rows) {
      try {
        const classCode = row.classCode || '';
        const schoolClass = classCode ? classes.find((entry) => entry.code?.toLowerCase() === classCode.toLowerCase()) : undefined;
        const section = schoolClass && row.sectionName ? sections.find((entry) => entry.class_id === schoolClass.id && entry.name.toLowerCase() === row.sectionName?.toLowerCase()) : undefined;
        if (classCode && !schoolClass) throw new Error(`Class code ${classCode} was not found.`);
        if (row.sectionName && !section) throw new Error(`Section ${row.sectionName} was not found.`);
        await dataService.createStudent({
          admission_number: row.admissionNumber, first_name: row.firstName, last_name: row.lastName, middle_name: row.middleName || null,
          gender: row.gender === 'male' || row.gender === 'female' ? row.gender : 'other', date_of_birth: row.dateOfBirth || null,
          admission_date: new Date().toISOString().slice(0, 10), roll_number: row.rollNumber || null, guardian_name: row.guardianName || null,
          guardian_email: row.guardianEmail || null, guardian_phone: row.guardianPhone || null, guardian_relationship: row.guardianRelationship || 'Guardian',
          primary_guardian: row.guardianRelationship || 'Guardian', status: 'active',
        }, schoolClass && year ? { class_id: schoolClass.id, section_id: section?.id, academic_year_id: year.id } : undefined);
        imported.push(row.admissionNumber);
      } catch (error) { failures.push({ admissionNumber: row.admissionNumber, error: error instanceof Error ? error.message : 'Unable to import student.' }); }
    }
    return { imported, failures };

  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setNotice(null); setRowFailures([]); setPendingRows([]); setFileName('');
    if (!file.name.toLowerCase().endsWith('.csv') || file.size > 2 * 1024 * 1024) {
      setNotice({ type: 'error', message: 'Choose a CSV file smaller than 2 MB.' });
      return;
    }

    try {
      const records = parseCsvRecords(await file.text(), REQUIRED, 500);
      const rows: StudentImportRow[] = records.map((row) => ({
        admissionNumber: row.admission_number,
        firstName: row.first_name,
        lastName: row.last_name,
        middleName: row.middle_name,
        gender: row.gender,
        dateOfBirth: row.date_of_birth,
        classCode: row.class_code,
        sectionName: row.section_name,
        rollNumber: row.roll_number,
        guardianName: row.guardian_name,
        guardianEmail: row.guardian_email,
        guardianPhone: row.guardian_phone,
        guardianRelationship: row.guardian_relationship,
      }));
      if (rows.some((row) => !row.admissionNumber || !row.firstName || !row.lastName)) {
        throw new Error('Every row needs an admission number, first name, and last name.');
      }
      setPendingRows(rows);
      setFileName(file.name);
      setNotice({ type: 'success', message: `${rows.length} rows are ready. Review the preview before importing.` });
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to read this CSV.' });
    }
  };

  const handleImport = async () => {
    if (!pendingRows.length || busy) return;
    setBusy(true); setNotice(null); setRowFailures([]);
    try {
      const result = isSupabaseConfigured ? await importStudentsToSupabase(pendingRows) : await importLocal(pendingRows);
      if (isSupabaseConfigured && user) await schoolStore.load(user.id, true);
      onImported();
      setRowFailures(result.failures);
      const auditWarning = 'auditWarning' in result ? result.auditWarning : undefined;
      setNotice({
        type: result.failures.length || auditWarning ? 'error' : 'success',
        message: `${result.imported.length} student${result.imported.length === 1 ? '' : 's'} imported${result.failures.length ? `; ${result.failures.length} row${result.failures.length === 1 ? '' : 's'} need correction.` : ' successfully.'}${isSupabaseConfigured && result.imported.length ? ' These records are saved in the school database and available in the directory.' : ''}${auditWarning ? ` ${auditWarning}` : ''}`,
      });
      setPendingRows([]);
      setFileName('');
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to import students.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="border-border bg-card shadow-sm">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileSpreadsheet className="h-5 w-5" /></div>
            <div>
              <h2 className="font-extrabold tracking-tight text-foreground">Bulk student import</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">Import up to 500 students using a CSV file. Choose a file to review its first rows before committing the import.</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> Server-side validation when Supabase is connected</span>
                <span>CSV only · 2 MB maximum</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
            <Button size="sm" variant="outline" onClick={downloadTemplate}><Download className="mr-1.5 h-4 w-4" />Download template</Button>
            <Button size="sm" onClick={() => inputRef.current?.click()} disabled={busy}><FileUp className="mr-1.5 h-4 w-4" />Choose CSV</Button>
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => void handleFileSelected(event)} />
          </div>
        </div>

        {pendingRows.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-teal-200 bg-teal-50/70">
            <div className="flex flex-col gap-3 border-b border-teal-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-800" />
                <div><p className="text-xs font-bold text-teal-950">{fileName}</p><p className="mt-0.5 text-[11px] text-teal-900/80">{pendingRows.length} student rows prepared for review</p></div>
              </div>
              <Button size="sm" onClick={() => void handleImport()} disabled={busy} className="bg-teal-800 text-white hover:bg-teal-900">
                <FileUp className="mr-1.5 h-4 w-4" />{busy ? 'Importing…' : `Import ${pendingRows.length} students`}
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-[560px] text-left text-xs">
                <thead className="bg-white/70 text-[10px] uppercase tracking-wider text-slate-600"><tr><th className="px-4 py-2.5 font-bold">Admission no.</th><th className="px-4 py-2.5 font-bold">Student name</th><th className="px-4 py-2.5 font-bold">Class</th><th className="px-4 py-2.5 font-bold">Section</th></tr></thead>
                <tbody className="divide-y divide-teal-100">{pendingRows.slice(0, 4).map((row, index) => <tr key={`${row.admissionNumber}-${index}`} className="text-slate-800"><td className="px-4 py-2.5 font-mono text-[11px]">{row.admissionNumber}</td><td className="px-4 py-2.5 font-semibold">{[row.firstName, row.middleName, row.lastName].filter(Boolean).join(' ')}</td><td className="px-4 py-2.5">{row.classCode || '—'}</td><td className="px-4 py-2.5">{row.sectionName || '—'}</td></tr>)}</tbody>
              </table>
            </div>
            {pendingRows.length > 4 && <p className="border-t border-teal-100 px-4 py-2 text-[11px] text-teal-900">Showing 4 of {pendingRows.length} rows. The full file will be validated during import.</p>}
          </div>
        )}

        {notice && <div role="status" aria-live="polite" className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-xs leading-5 ${notice.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          <span>{notice.message}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)} className="shrink-0 rounded-md p-0.5 hover:bg-black/5"><X className="h-3.5 w-3.5" /></button>
        </div>}

        {rowFailures.length > 0 && <div className="rounded-xl border border-rose-200 bg-white p-4">
          <h3 className="text-xs font-bold text-rose-800">Rows that need correction</h3>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-slate-700">{rowFailures.slice(0, 5).map((failure, index) => <li key={`${failure.admissionNumber}-${index}`}><span className="font-semibold">{failure.admissionNumber}:</span> {failure.error}</li>)}</ul>
          {rowFailures.length > 5 && <p className="mt-2 text-[11px] text-slate-500">Plus {rowFailures.length - 5} additional row errors.</p>}
        </div>}
      </CardContent>
    </Card>
  );
}
