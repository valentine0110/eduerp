import { describe, expect, it } from 'vitest';
import { createChanges } from './changes';

describe('School transaction builder', () => {
  it('does not persist joins or generated names', () => {
    const changes = createChanges({}, { students: [{ id: 'one', first_name: 'A', last_name: 'B', full_name: 'A B', current_enrollment: { class_id: 'c' } }] });
    expect(changes[0].after).toEqual({ id: 'one', first_name: 'A', last_name: 'B' });
  });
  it('retains previous values for conflict checks and emits only changed records', () => {
    const before = { classes: [{ id: 'one', name: 'A' }, { id: 'two', name: 'B' }] };
    const after = { classes: [{ id: 'one', name: 'Updated' }, { id: 'two', name: 'B' }] };
    expect(createChanges(before, after)).toEqual([{ table: 'classes', id: 'one', before: before.classes[0], after: after.classes[0] }]);
  });
  it('removes child links before parents or replacement links', () => {
    const changes = createChanges({ parents: [{ id: 'p' }], parent_students: [{ id: 'old', parent_id: 'p', student_id: 's' }] }, { parents: [], parent_students: [] });
    expect(changes.map(change => change.table)).toEqual(['parent_students', 'parents']);
  });
  it('clears the previous current year before inserting a new current year', () => {
    const changes = createChanges({ academic_years: [{ id: 'old', is_current: true }] }, { academic_years: [{ id: 'new', is_current: true }, { id: 'old', is_current: false }] });
    expect(changes.map(change => change.id)).toEqual(['old', 'new']);
  });
  it('never accepts client-generated payments, receipts or audit events', () => {
    expect(createChanges({}, { payments: [{ id: 'p' }], receipts: [{ id: 'r' }], audit_logs: [{ id: 'a' }] })).toEqual([]);
  });
});
