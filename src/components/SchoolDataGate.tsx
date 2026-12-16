import { useEffect, useState, useSyncExternalStore } from 'react';
import { Database, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { schoolStore, scopeForRoute } from '@/services/persistence/schoolStore';
import { useLocation } from 'react-router-dom';

export default function SchoolDataGate({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const state = useSyncExternalStore(schoolStore.subscribe, schoolStore.getState);
  const [attempt, setAttempt] = useState(0);
  const location = useLocation();
  const scope = scopeForRoute(location.pathname);
  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    void schoolStore.load(user.id, false, scope).catch(() => undefined);
  }, [user?.id, user?.role, user?.permissions.join(','), attempt, location.pathname, state.phase === 'ready' && schoolStore.needsLoad(scope)]);
  if (!isSupabaseConfigured) return <>{children}</>;
  if ((!state.lastSynced || schoolStore.needsLoad(scope)) && state.phase !== 'error') return <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /><h1 className="text-lg font-semibold">Opening your school workspace</h1><p className="text-sm text-muted-foreground">Loading the records available to your account.</p></div>;
  if (state.phase === 'error') return <div className="flex min-h-screen items-center justify-center bg-background p-6"><section className="workspace-panel max-w-lg p-8"><Database className="mb-5 h-8 w-8 text-primary" /><h1 className="text-xl font-semibold">Your school workspace could not load</h1><p role="alert" className="mt-3 text-sm leading-relaxed text-muted-foreground">{state.error}</p><p className="mt-3 text-xs text-muted-foreground">No local sample records will be substituted. Your provider can check the database connection and school installation.</p><div className="mt-6 flex gap-3"><button className="workspace-button" onClick={() => setAttempt(value => value + 1)}><RefreshCw className="h-4 w-4" /> Try again</button><button className="workspace-button" onClick={() => void signOut()}>Sign out</button></div></section></div>;
  return <>{children}{state.phase === 'saving' && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-background/10 pb-8" role="status" aria-live="polite"><div className="flex items-center gap-3 rounded-xl border border-border bg-card px-5 py-3 text-sm shadow-lg"><Loader2 className="h-4 w-4 animate-spin text-primary" />Saving to your school database…</div></div>}</>;
}
