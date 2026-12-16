import { expect, it, vi } from 'vitest';
const rows = vi.hoisted(() => ({} as Record<string, unknown[]>));
vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { from: (key: string) => ({ select: () => ({
    order() { return this; },
    offset: 0,
    gt(_column: string, cursor: string) {
      this.offset = (rows[key] || []).findIndex(row => (row as { id: string }).id === cursor) + 1;
      return this;
    },
    limit(size: number) {
      return { data: (rows[key] || []).slice(this.offset, this.offset + size), error: null };
    }
  }) }) },
}));
import { schoolStore } from './schoolStore';
import { schoolService } from '../dataService';

it('loads and compiles 5,000 active students across 100 classes', async () => {
  const series = <T,>(n: number, make: (index: number) => T) => Array.from({length:n}, (_, i) => make(i));
  rows.school_settings = [{id:'school',name:'Scale test'}];
  rows.classes = series(100,i => ({id:String(i),name:'Class '+i,status:'active'}));
  rows.students = series(5000,i => ({id:String(i),full_name:'Student '+i,status:'active'}));
  rows.enrollments = series(5000,i => ({id:String(i),student_id:String(i),class_id:String(i%100),status:'active'}));
  rows.attendance = series(100000,i => ({id:String(i),student_id:String(i%5000),date:'2026-11-'+String(10+Math.floor(i/5000)),status:i<5000?'absent':'present'}));
  rows.student_fees = series(10000,i => ({id:String(i),student_id:String(i%5000),pending:100}));
  rows.subjects = series(100,i => ({id:String(i),class_id:String(i),subject_type:'core',name:'Math'}));
  rows.exam_results = series(5000,i => ({id:String(i),student_id:String(i),subject_id:String(i%100),marks:80}));
  const start = performance.now();
  await schoolStore.load('admin');
  expect(schoolService.getStudents(undefined,'99')).toHaveLength(50);
  expect(schoolService.getAttendance({date:'2026-11-10'})).toHaveLength(5000);
  expect(schoolService.getStudentFees('4999')[0].student?.full_name).toBe('Student 4999');
  const board = schoolService.getLeaderboard();
  expect(board).toHaveLength(5000);
  expect(board[0].attendance_percentage).toBe(95);
  console.info('In-memory mock, excluding network latency (ms)', Math.round(performance.now()-start));
  schoolStore.clear();
}, 15000);
