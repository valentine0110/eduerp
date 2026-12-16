import { schoolStore } from '@/services/persistence/schoolStore';
import { Database, RefreshCw } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useInterfacePreferences } from '@/hooks/useInterfacePreferences';
import { loadSchoolPalette } from '@/services/schoolPaletteService';
import { applyInstitutionBranding } from '@/lib/institution';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const store = useSyncExternalStore(schoolStore.subscribe, schoolStore.getState);
  const { user } = useAuth();
  const { preferences, updatePreferences } = useInterfacePreferences(user?.id);

  useEffect(() => {
    let active = true;
    if (user?.id) {
      void loadSchoolPalette().then((palette) => {
        if (active && palette) applyInstitutionBranding(palette);
      });
    }
    return () => { active = false; };
  }, [user?.id]);

  return (
    <div className="app-layout flex h-screen overflow-hidden bg-background text-foreground selection:bg-primary/20 selection:text-primary w-full max-w-full print:block print:h-auto print:overflow-visible print:bg-white print:text-slate-900">
      {/* Sidebar Navigation */}
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={preferences.sidebarCollapsed}
        onToggleCollapse={() => updatePreferences({ sidebarCollapsed: !preferences.sidebarCollapsed })}
      />

      {/* Main Content Viewport */}
      <div className="app-content relative flex flex-1 flex-col overflow-hidden min-w-0 w-full max-w-full print:block print:overflow-visible">
        {/* Global navigation */}
        <TopBar onMenuClick={() => setSidebarOpen(true)} />

        {/* Scrollable Workspace */}
        <main className="app-workspace flex-1 overflow-y-auto overflow-x-hidden min-w-0 w-full max-w-full bg-background px-3 py-4 sm:px-6 sm:py-6 md:px-8 md:py-7 print:block print:overflow-visible print:p-0">
          <div className="mx-auto w-full max-w-[1440px] min-w-0 animate-in fade-in-50 duration-200 print:max-w-none print:animate-none">
            {!isSupabaseConfigured ? (
              <div className="mb-4 flex gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-100 print:hidden">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p><strong>Local demo mode:</strong> records are stored only in this browser. Use synthetic data only; do not enter real student, financial, medical, or identity information.</p>
              </div>
            ) : (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-xs print:hidden">
                <div className="flex items-center gap-2"><Database className="h-4 w-4 text-primary" /><span>{store.error || `School database · Last refreshed ${store.lastSynced ? new Date(store.lastSynced).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'just now'}`}</span></div>
                <button className="inline-flex items-center gap-1.5 font-semibold text-primary disabled:opacity-50" disabled={store.phase !== 'ready'} onClick={async () => { if (!user) return; if (!window.confirm('Refresh the workspace? Any unsaved form changes will be discarded.')) return; try { await schoolStore.load(user.id, true); setWorkspaceVersion(value => value + 1); } catch { /* The data gate presents a retry screen. */ } }}><RefreshCw className="h-3.5 w-3.5" />Refresh records</button>
              </div>
            )}
            <Outlet key={workspaceVersion} />
          </div>
        </main>
      </div>
    </div>
  );
}
