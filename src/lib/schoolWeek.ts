import type { PeriodDefinition } from '@/types';

export const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function schoolWeek(days?: string[] | null) {
  const selected = WEEK.filter(day => days?.includes(day));
  return selected.length ? selected : WEEK.slice(0, 5);
}

export function validateWeek(days: string[]) {
  if (!Array.isArray(days) || !days.length || days.some(day => !WEEK.includes(day)) || new Set(days).size !== days.length) {
    throw new Error('Choose at least one working day and select each day only once.');
  }
  return schoolWeek(days);
}

export function weekday(date: string) {
  return WEEK[(new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7];
}

export function scheduleError(periods: PeriodDefinition[]) {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!periods.length) return 'Add at least one period.';
  for (const [i, period] of periods.entries()) {
    if (period.period !== i + 1 || !time.test(period.startTime) || !time.test(period.endTime) || period.startTime >= period.endTime)
      return `Period ${i + 1} needs a start time before its end time.`;
    if (i && period.startTime < periods[i - 1].endTime)
      return `Period ${i + 1} overlaps period ${i}.`;
  }
}
