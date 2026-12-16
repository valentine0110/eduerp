import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { COLLECTIONS, type CollectionKey } from './collections';
import { clone, createChanges, type Snapshot } from './changes';
import type { Payment, Receipt } from '@/types';

type State = { phase: 'idle' | 'loading' | 'ready' | 'saving' | 'error'; error: string | null; lastSynced: string | null; revision: number };
let state: State = { phase: 'idle', error: null, lastSynced: null, revision: 0 };
let snapshot: Snapshot = {};
let draft: Snapshot | null = null;
let sessionId: string | null = null;
let generation = 0;
type Scope = 'dashboard' | 'standard' | 'history';
let loadedScope: Scope = 'dashboard';
const depth = { dashboard: 0, standard: 1, history: 2 };

export function scopeForRoute(path: string): Scope {
  if (/^\/app(?:\/dashboard)?\/?$/.test(path)) return 'dashboard';
  // Include history for attendance rates, individual records, analytics and exports.
  return /^\/app\/(attendance|analytics|reports|report-card|results|settings|students\/[^/]+)\/?$/.test(path)
    ? 'history' : 'standard';
}

const overviewKeys: CollectionKey[] = [
  'settings', 'modules', 'academic_years', 'classes', 'sections', 'students',
  'enrollments', 'teachers', 'subjects', 'timetable', 'attendance', 'student_fees',
  'admissions', 'notices', 'leave_requests',
];
let accessFingerprint = '';
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = (updates: Partial<State>) => { state = { ...state, ...updates }; listeners.forEach(listener => listener()); };
const message = (error: unknown) => error && typeof error === 'object' && 'message' in error ? String(error.message) : 'The school database could not be reached.';

export const schoolStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getState: () => state,
  authorize(userId: string, role: string, permissions: string[]) {
    const next = JSON.stringify([userId, role, [...permissions].sort()]);
    if (accessFingerprint && accessFingerprint !== next) this.clear();
    accessFingerprint = next;
  },
  clear() {
    loadedScope = 'dashboard'; generation += 1; accessFingerprint = ''; paymentKeys.clear(); sessionId = null; snapshot = {}; draft = null; pending = null;
    emit({ phase: 'idle', error: null, lastSynced: null, revision: state.revision + 1 });
  },
  read<T>(key: string, fallback: T): T {
    if (!isSupabaseConfigured) return fallback;
    if (key === 'period_schedule') return clone(((draft || snapshot).settings as Record<string, unknown> | undefined)?.period_schedule || []) as T;
    const source = draft || snapshot;
    // Attendance rows have only scalar fields. Copy on mutation, and let read
    // paths filter before enriching rows with student information.
    if (key === 'attendance' && !draft && Array.isArray(source[key])) return source[key].slice() as T;
    if (key in source) return clone(source[key]) as T;
    if (key in COLLECTIONS && key !== 'settings') return [] as T;
    if (Array.isArray(fallback)) return [] as T;
    // Public/login screens get a neutral school identity, never sample people or records.
    if (key === 'settings') return { id: '', name: import.meta.env.VITE_SCHOOL_NAME || 'School workspace', email: import.meta.env.VITE_SCHOOL_EMAIL || null, primary_color: '#0f766e', secondary_color: '#38bdf8', institution_type: 'k12', currency_symbol: '₹' } as T;
    return null as T;
  },
  write(key: string, value: unknown) {
    if (!draft) throw new Error('Server records can only be changed inside a confirmed school operation.');
    if (key === 'period_schedule') draft.settings = { ...draft.settings as object, period_schedule: clone(value) };
    else draft[key] = clone(key === 'parent_students' && Array.isArray(value) ? value.map(row => ({ ...row, id: row.id || crypto.randomUUID() })) : value);
  },
  needsLoad(scope: Scope) { return depth[scope] > depth[loadedScope]; },
  async load(userId: string, force = false, scope: Scope = 'history', changed?: CollectionKey[]): Promise<void> {
    if (!isSupabaseConfigured) return;
    if (sessionId !== userId) { const access = accessFingerprint; this.clear(); accessFingerprint = access; sessionId = userId; }
    if (pending) {
      await pending;
      if (sessionId === userId && this.needsLoad(scope)) return this.load(userId, false, scope);
      return;
    }
    if (state.phase === 'saving' || (!force && state.phase === 'ready' && !this.needsLoad(scope))) return;
    const version = generation;
    if (!force && state.phase === 'ready' && loadedScope === 'standard' && scope === 'history') {
      changed = ['attendance', 'audit_logs'];
    }
    emit({ phase: 'loading', error: null });
    const task = async () => {
      const result: Snapshot = changed ? { ...snapshot } : {};
      const keys: CollectionKey[] = accessFingerprint && JSON.parse(accessFingerprint)[1] === 'parent'
        ? ['settings', 'modules']
        : changed ?? (scope === 'dashboard' ? overviewKeys :
          (Object.keys(COLLECTIONS) as CollectionKey[]).filter(key => scope === 'history' || key !== 'audit_logs'));
      // Limit concurrent requests; paginate instead of silently accepting the API row limit.
      for (let offset = 0; offset < keys.length; offset += 5) {
        if (version !== generation) return;
        await Promise.all(keys.slice(offset, offset + 5).map(async key => {
          const rows: Record<string, unknown>[] = [];
          let cursor: string | undefined;
          while (version === generation) {
            const query = supabase.from(COLLECTIONS[key].table).select('*').order('id');
            if (scope !== 'history' && key === 'attendance') {
              const now = new Date();
              const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
              query.eq('date', today);
            }
            if (cursor) query.gt('id', cursor);
            const { data, error } = await query.limit(1000);
            if (error) throw new Error(`Unable to load ${COLLECTIONS[key].table}: ${error.message}`);
            if (!data?.length) break;
            rows.push(...data);
            cursor = data[data.length - 1].id;
            if (!cursor) throw new Error('Missing pagination key');
          }
          if (key === 'attendance') rows.forEach(row => Object.freeze(row));
          if (key === 'audit_logs') rows.sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)));
          result[key] = key === 'settings' ? rows[0] || null : rows;
        }));
      }
      if (version !== generation) return;
      if (!result.settings) throw new Error('This school has not been configured. Ask your service provider to complete the school setup.');
      loadedScope = scope;
      snapshot = result;
      emit({ phase: 'ready', error: null, lastSynced: new Date().toISOString(), revision: state.revision + 1 });
      window.dispatchEvent(new Event('erp-school-settings-change'));
    };
    const promise = task().catch(error => {
      if (version === generation) emit({ phase: 'error', error: message(error) });
      throw error;
    }).finally(() => { if (version === generation) pending = null; });
    pending = promise;
    return promise;
  },
  async mutate<T>(operation: string, execute: () => T): Promise<T> {
    if (state.phase !== 'ready' || !sessionId) throw new Error('Wait for the school workspace to finish loading or saving.');
    const version = generation;
    const userId = sessionId;
    const original = snapshot;
    let result: T;
    let candidate: Snapshot;
    try {
      draft = { ...snapshot };
      result = execute();
      candidate = draft;
    } finally { draft = null; }
    const changes = createChanges(original, candidate);
    if (!changes.length) return result;
    emit({ phase: 'saving', error: null });
    try {
      const { error } = await supabase.rpc('commit_school_changes', { changes, operation });
      if (error) throw error;
    } catch (error) {
      if (version === generation) emit({ phase: 'ready', error: message(error) });
      throw new Error(message(error));
    }
    if (version !== generation) throw new Error('The session changed while saving. Sign in again to verify the saved record.');
    snapshot = candidate;
    emit({ phase: 'loading' });
    // A refresh failure after a successful commit must not be reported as a failed save.
    // Cascading deletes can touch collections absent from the submitted batch.
    const affected = new Set(changes.map(change => change.table));
    const refresh = changes.some(change => !change.after) ? undefined :
      (Object.keys(COLLECTIONS) as CollectionKey[]).filter(key => (key === 'audit_logs' && loadedScope === 'history') || affected.has(COLLECTIONS[key].table));
    try { await this.load(userId, true, loadedScope, refresh); }
    catch { if (version === generation) emit({ phase: 'error', error: 'Saved to the server, but the refreshed records could not be loaded. Refresh before continuing.' }); }
    window.dispatchEvent(new Event('erp-data-change'));
    return result;
  },
  async recordPayment(args: unknown[]): Promise<{ payment: Payment; receipt: Receipt }> {
    if (state.phase !== 'ready' || !sessionId) throw new Error('Wait for the workspace to finish loading or saving.');
    const [studentId, feeId, amount, method, , reference, remarks] = args;
    const userId = sessionId;
    const version = generation;
    emit({ phase: 'saving', error: null });
    // One key is retained for a network retry of this exact operation in this session.
    const signature = JSON.stringify([studentId, feeId, amount, method, reference, remarks]);
    const key = paymentKeys.get(signature) || crypto.randomUUID();
    paymentKeys.set(signature, key);
    let response;
    try {
      response = await supabase.rpc('record_school_payment', { p_student_id: studentId, p_fee_id: feeId, p_amount: amount, p_method: method, p_reference: reference || null, p_remarks: remarks || null, p_request_id: key });
    } catch (error) {
      if (version === generation) emit({ phase: 'ready', error: message(error) });
      throw new Error(message(error));
    }
    const { data, error } = response;
    if (version !== generation) throw new Error('Session changed. Verify the payment in the fee ledger before retrying.');
    if (error) { emit({ phase: 'ready', error: message(error) }); throw new Error(message(error)); }
    paymentKeys.delete(signature);
    emit({ phase: 'loading' });
    try { await this.load(userId, true, loadedScope, ['payments', 'receipts', 'student_fees']); }
    catch { if (version === generation) emit({ phase: 'error', error: 'Payment recorded. Refresh to load the latest fee ledger.' }); }
    window.dispatchEvent(new Event('erp-data-change'));
    return data as { payment: Payment; receipt: Receipt };
  },
  exportSnapshot() { return JSON.stringify({ _format: 'school-server-export-v1', _exported_at: new Date().toISOString(), ...snapshot }, null, 2); },
};
const paymentKeys = new Map<string, string>();
