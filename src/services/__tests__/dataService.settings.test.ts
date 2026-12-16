import { beforeEach, expect, it } from 'vitest';
import { dataService, isValidPhone } from '../dataService';

beforeEach(() => localStorage.clear());

it('saves an institution profile with a formatted international phone number', () => {
  dataService.updateSettings({ school_code: 'DEMO-QA', phone: '+91 80 2345 6789' });
  expect(dataService.getSettings()).toMatchObject({ school_code: 'DEMO-QA', phone: '+91 80 2345 6789' });
  expect(isValidPhone('-------')).toBe(false);
  expect(isValidPhone('1234567890123456')).toBe(false);
});

it('persists a custom school week in calendar order and rejects invalid days', () => {
  dataService.updateSettings({ working_days: ['Sunday', 'Wednesday'] });
  for (const days of [[], ['Friday', 'Friday'], ['Funday']]) {
    expect(() => dataService.updateSettings({ working_days: days })).toThrow(/working day/);
  }
  expect(dataService.getSettings().working_days).toEqual(['Wednesday', 'Sunday']);
  expect(dataService.createTimetableSlot({
    class_id: 'c1', day: 'Monday', period: 1, teacher_id: null, subject_id: null,
    section_id: null, room: null, start_time: '09:00', end_time: '10:00',
  })).toMatchObject({ success: false, error: expect.stringContaining('working day') });
});

it('accepts the default afternoon schedule and rejects overlapping periods', () => {
  const schedule = dataService.getPeriodSchedule();
  dataService.savePeriodSchedule(schedule);
  expect(schedule[4].endTime).toBe('13:15');
  schedule[1].startTime = '09:00';
  expect(() => dataService.savePeriodSchedule(schedule)).toThrow(/overlaps/);
});

it('updates a daily record in a batch without duplicates or losing remarks', () => {
  const record = { class_id: 'test', student_id: 'student_1', date: '2026-10-11' };
  dataService.markAttendance([{ ...record, status: 'absent', remarks: 'Called home' },
    { ...record, status: 'leave' }], 'admin');
  expect(dataService.getAttendance(record)).toMatchObject([{ status: 'leave', remarks: 'Called home' }]);
});
