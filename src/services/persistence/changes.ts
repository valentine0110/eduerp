import { COLLECTIONS, type CollectionKey } from './collections';
export type Row = Record<string, unknown> & { id: string };
export type Snapshot = Record<string, unknown>;
export interface Change { table: string; id: string; before: Row | null; after: Row | null }
export const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function records(key: string, value: unknown): Row[] {
  return key === 'settings' ? (value ? [value as Row] : []) : Array.isArray(value) ? value as Row[] : [];
}
export function project(key: CollectionKey, row: Row): Row {
  const result: Record<string, unknown> = {};
  for (const column of COLLECTIONS[key].columns) {
    if (row[column] !== undefined) result[column] = column.endsWith('_id') && row[column] === '' ? null : row[column];
  }
  return result as Row;
}
export function createChanges(before: Snapshot, after: Snapshot): Change[] {
  const changes: Change[] = [];
  for (const key of Object.keys(COLLECTIONS) as CollectionKey[]) {
    if (before[key] === after[key] || key === 'audit_logs' || key === 'payments' || key === 'receipts') continue;
    const previous = new Map(records(key, before[key]).map(row => [row.id, project(key, row)]));
    const next = new Map(records(key, after[key]).map(row => [row.id, project(key, row)]));
    for (const [id, row] of next) {
      const old = previous.get(id) || null;
      if (JSON.stringify(old) !== JSON.stringify(row)) changes.push({ table: COLLECTIONS[key].table, id, before: old, after: row });
    }
    for (const [id, row] of previous) {
      if (!next.has(id)) changes.push({ table: COLLECTIONS[key].table, id, before: row, after: null });
    }
  }
  const order = Object.values(COLLECTIONS).map(collection => collection.table as string);
  // Delete children before parents, and old relationship links before replacements.
  // Clear the old current year before activating its replacement.
  return changes.sort((a, b) => {
    if (!a.after && !b.after) return order.indexOf(b.table) - order.indexOf(a.table);
    if (!a.after) return -1;
    if (!b.after) return 1;
    return Number(b.table === 'academic_years' && b.after.is_current === false) - Number(a.table === 'academic_years' && a.after.is_current === false);
  });
}
