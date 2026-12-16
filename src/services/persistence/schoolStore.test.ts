import { beforeEach, describe, expect, it, vi } from 'vitest';
const backend = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, failure: '', rpc: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ isSupabaseConfigured: true, supabase: {
  from: (table: string) => ({ select: () => ({ order: function() { return this; }, offset: 0,
    eq() { return this; },
    gt(_column: string, cursor: string) {
      this.offset = (backend.rows[table] || []).findIndex(row => (row as { id: string }).id === cursor) + 1;
      return this;
    },
    limit(size: number) {
      return { data: (backend.rows[table] || []).slice(this.offset, this.offset + size), error: backend.failure === table ? { message: 'Unavailable' } : null };
    } }) }),
  rpc: backend.rpc,
} }));
import { schoolStore } from './schoolStore';

beforeEach(() => {
  schoolStore.clear(); backend.rows = { school_settings: [{ id: 'school', name: 'Test school' }], classes: [{ id: 'class', name: 'Before' }] };
  backend.failure = ''; backend.rpc.mockReset(); backend.rpc.mockResolvedValue({ data: null, error: null });
  localStorage.clear();
});
describe('Authenticated school store', () => {
  it('loads empty server collections without substituting demo records or writing browser storage', async () => {
    await schoolStore.load('admin');
    expect(schoolStore.read('students', [{ id: 'demo' }])).toEqual([]);
    expect(localStorage.length).toBe(0);
  });
  it('defers history on the dashboard and loads omitted collections on navigation', async () => {
    backend.rows.books = [{ id: 'book' }];
    await schoolStore.load('admin', false, 'dashboard');
    expect(schoolStore.read('books', [])).toEqual([]);
    await schoolStore.load('admin');
    expect(schoolStore.read('books', [])).toEqual([{ id: 'book' }]);
  });
  it('refreshes changed collections without reading unrelated ones', async () => {
    await schoolStore.load('admin');
    backend.failure = 'students';
    backend.rows.classes = [{ id: 'class', name: 'After' }];
    await schoolStore.mutate('updateClass', () => schoolStore.write('classes', backend.rows.classes));
    expect(schoolStore.getState().phase).toBe('ready');
    expect(schoolStore.read('classes', [])).toEqual(backend.rows.classes);
  });
  it('paginates beyond the API row limit', async () => {
    backend.rows.students = Array.from({ length: 1002 }, (_, id) => ({ id: String(id) }));
    await schoolStore.load('admin');
    expect(schoolStore.read<unknown[]>('students', [])).toHaveLength(1002);
  });
  it('does not expose an unconfirmed mutation and rolls back on a rejected save', async () => {
    await schoolStore.load('admin');
    backend.rpc.mockResolvedValueOnce({ error: { message: 'Conflict' } });
    await expect(schoolStore.mutate('updateClass', () => schoolStore.write('classes', [{ id: 'class', name: 'After' }]))).rejects.toThrow('Conflict');
    expect(schoolStore.read('classes', [])).toEqual([{ id: 'class', name: 'Before' }]);
    expect(schoolStore.getState().phase).toBe('ready');
  });
  it('rolls back local validation failures without making a server request', async () => {
    await schoolStore.load('admin');
    await expect(schoolStore.mutate('invalid', () => { schoolStore.write('classes', []); throw new Error('Invalid'); })).rejects.toThrow('Invalid');
    expect(backend.rpc).not.toHaveBeenCalled();
    expect(schoolStore.read('classes', [])).toHaveLength(1);
  });
  it('fails closed when a collection cannot load', async () => {
    backend.failure = 'students';
    await expect(schoolStore.load('admin')).rejects.toThrow('students');
    expect(schoolStore.getState().phase).toBe('error');
    expect(schoolStore.read('classes', [{ id: 'demo' }])).toEqual([]);
  });
  it('clears records on logout and authorization changes', async () => {
    await schoolStore.load('admin');
    schoolStore.authorize('admin', 'admin', ['all']);
    schoolStore.authorize('admin', 'teacher', []);
    expect(schoolStore.read('classes', [])).toEqual([]);
    expect(schoolStore.getState().phase).toBe('idle');
  });
  it('does not restore an old session after an in-flight save', async () => {
    await schoolStore.load('admin');
    let resolve!: (value: unknown) => void;
    backend.rpc.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    const saving = schoolStore.mutate('updateClass', () => schoolStore.write('classes', [{ id: 'class', name: 'After' }]));
    schoolStore.clear(); resolve({ error: null });
    await expect(saving).rejects.toThrow('session changed');
    expect(schoolStore.read('classes', [])).toEqual([]);
  });
});
