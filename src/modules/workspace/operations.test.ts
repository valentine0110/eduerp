import { describe, expect, it } from 'vitest';
import { localDateKey, summarizeOperations } from './operations';
import type { AttendanceRecord, StudentFee, StudentRecord } from '@/types';

const student = (id: string, status = 'active') => ({ id, status }) as StudentRecord;
const attendance = (student_id: string, status: string, created_at: string, date = '2026-12-13') => ({ student_id, status, date, created_at }) as AttendanceRecord;
const fee = (overrides: Partial<StudentFee> = {}) => ({ id: 'fee-1', academic_year_id: 'year-1', paid: 20, pending: 80, due_date: '2026-12-12', status: 'pending', ...overrides }) as StudentFee;
const base = { students: [student('one'), student('two'), student('inactive', 'inactive')], attendance: [], fees: [], admissions: [], today: '2026-12-13', academicYearId: 'year-1' };

describe('School operations overview', () => {
  it('counts each active student once using the latest attendance record', () => {
    const result = summarizeOperations({ ...base, attendance: [attendance('one', 'absent', '2026-12-13T08:00:00'), attendance('one', 'present', '2026-12-13T09:00:00'), attendance('inactive', 'present', '2026-12-13T08:00:00'), attendance('two', 'present', '2026-12-12T08:00:00', '2026-12-12')] });
    expect(result.marked).toBe(1);
    expect(result.unmarked).toBe(1);
    expect(result.present).toBe(1);
    expect(result.attendanceRate).toBe(100);
  });
  it('shows an unrecorded state instead of a misleading zero attendance rate', () => {
    expect(summarizeOperations(base).attendanceRate).toBeNull();
  });
  it('scopes balances to the academic year and excludes waived invoices', () => {
    const result = summarizeOperations({ ...base, fees: [fee(), fee({ academic_year_id: 'old-year' }), fee({ status: 'waived' }), fee({ due_date: '2026-12-13' }), fee({ pending: 0, paid: 100, status: 'paid' })] });
    expect(result.collected).toBe(140);
    expect(result.outstanding).toBe(160);
    expect(result.overdue).toHaveLength(1);
    expect(result.overdueAmount).toBe(80);
  });
  it('does not combine all academic years when no current year exists', () => {
    const result = summarizeOperations({ ...base, academicYearId: undefined, fees: [fee()] });
    expect(result.outstanding).toBe(0);
    expect(result.overdue).toHaveLength(0);
  });
  it('uses the local calendar date including year and month boundaries', () => {
    expect(localDateKey(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01');
    expect(localDateKey(new Date(2026, 11, 31, 23, 55))).toBe('2026-12-31');
  });
});
