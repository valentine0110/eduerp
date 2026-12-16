import type { AdmissionRecord, AttendanceRecord, StudentFee, StudentRecord } from '@/types';

/** Use the school's browser-local calendar date, rather than UTC's day boundary. */
export function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function summarizeOperations(input: {
  students: StudentRecord[];
  attendance: AttendanceRecord[];
  fees: StudentFee[];
  admissions: AdmissionRecord[];
  academicYearId?: string;
  today: string;
}) {
  const activeStudents = input.students.filter(student => student.status === 'active');
  const activeIds = new Set(activeStudents.map(student => student.id));
  const todayRecords = new Map<string, AttendanceRecord>();
  for (const record of input.attendance) {
    if (record.date !== input.today || !activeIds.has(record.student_id)) continue;
    const previous = todayRecords.get(record.student_id);
    if (!previous || record.created_at >= previous.created_at) todayRecords.set(record.student_id, record);
  }
  const records = [...todayRecords.values()];
  const present = records.filter(record => ['present', 'late'].includes(record.status)).length;
  // Without a selected year, don't mix historical balances into current-year KPIs.
  const fees = input.academicYearId ? input.fees.filter(fee => fee.academic_year_id === input.academicYearId && fee.status !== 'waived') : [];
  const overdue = fees.filter(fee => fee.pending > 0 && fee.due_date && fee.due_date < input.today);
  const pendingAdmissions = input.admissions.filter(admission => ['pending', 'under_review'].includes(admission.status));
  return {
    activeStudents,
    marked: records.length,
    unmarked: Math.max(0, activeStudents.length - records.length),
    present,
    attendanceRate: records.length ? Math.round(present / records.length * 100) : null,
    collected: fees.reduce((sum, fee) => sum + fee.paid, 0),
    outstanding: fees.reduce((sum, fee) => sum + Math.max(0, fee.pending), 0),
    overdueAmount: overdue.reduce((sum, fee) => sum + fee.pending, 0),
    overdue,
    pendingAdmissions,
  };
}
