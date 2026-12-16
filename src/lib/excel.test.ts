import { expect, it, vi } from 'vitest';
import { exportToExcel } from './excel';

const save = vi.hoisted(() => vi.fn());
const writer = vi.hoisted(() => vi.fn(() => ({ toFile: save })));
vi.mock('write-excel-file/browser', () => ({ default: writer }));

it('exports literal spreadsheet text and preserves numeric values', async () => {
  exportToExcel([{ student: '=1+1', score: 80 }], 'grades', 'Results');
  await vi.waitFor(() => expect(save).toHaveBeenCalledWith('grades.xlsx'));
  expect(writer).toHaveBeenCalledWith([
    [{ value: 'student' }, { value: 'score' }],
    [{ value: "'=1+1" }, { type: Number, value: 80 }],
  ], { sheet: 'Results' });
});
