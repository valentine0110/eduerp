import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyInterfacePreferences,
  DEFAULT_INTERFACE_PREFERENCES,
  getLocalInterfacePreferences,
  loadInterfacePreferences,
  normalizeInterfacePreferences,
  PREFERENCES_CHANGED_EVENT,
  saveInterfacePreferences,
  type InterfacePreferences,
} from '@/services/preferencesService';

export function useInterfacePreferences(userId?: string | null) {
  const [preferences, setPreferences] = useState<InterfacePreferences>(() => getLocalInterfacePreferences(userId));
  const preferencesRef = useRef(preferences);
  const preferenceRevisionRef = useRef(0);
  const [syncStatus, setSyncStatus] = useState<'local' | 'synced' | 'offline'>('local');

  useEffect(() => {
    let cancelled = false;
    const local = getLocalInterfacePreferences(userId);
    const startingRevision = preferenceRevisionRef.current;
    preferencesRef.current = local;
    setPreferences(local);
    applyInterfacePreferences(local);

    void loadInterfacePreferences(userId).then((loaded) => {
      if (!cancelled && preferenceRevisionRef.current === startingRevision) {
        preferencesRef.current = loaded.preferences;
        setPreferences(loaded.preferences);
        setSyncStatus(loaded.remoteSynced ? 'synced' : 'local');
        applyInterfacePreferences(loaded.preferences);
      }
    });

    const handlePreferenceChange = (event: Event) => {
      const detail = event instanceof CustomEvent
        ? event.detail as { userId?: string | null; preferences?: unknown }
        : null;
      if (!detail || (detail.userId || null) !== (userId || null) || !detail.preferences) return;
      const next = normalizeInterfacePreferences(detail.preferences);
      preferenceRevisionRef.current += 1;
      preferencesRef.current = next;
      setPreferences(next);
    };

    // Keep settings in sync with the existing top-bar theme toggle.
    const handleThemeChange = (event: Event) => {
      if (!(event instanceof CustomEvent) || (event.detail !== 'dark' && event.detail !== 'light')) return;
      const current = preferencesRef.current;
      if (current.theme === event.detail) return;
      const next = { ...current, theme: event.detail };
      preferenceRevisionRef.current += 1;
      preferencesRef.current = next;
      setPreferences(next);
      void saveInterfacePreferences(next, userId).then((result) => {
        setSyncStatus(result.remoteSaved ? 'synced' : 'local');
      });
    };

    window.addEventListener(PREFERENCES_CHANGED_EVENT, handlePreferenceChange);
    window.addEventListener('erp-theme-change', handleThemeChange);
    return () => {
      cancelled = true;
      window.removeEventListener(PREFERENCES_CHANGED_EVENT, handlePreferenceChange);
      window.removeEventListener('erp-theme-change', handleThemeChange);
    };
  }, [userId]);

  const updatePreferences = useCallback((patch: Partial<InterfacePreferences>) => {
    const current = preferencesRef.current;
    preferenceRevisionRef.current += 1;
    const next = normalizeInterfacePreferences({
      ...current,
      ...patch,
      dashboard: patch.dashboard ? { ...current.dashboard, ...patch.dashboard } : current.dashboard,
    });
    preferencesRef.current = next;
    setPreferences(next);
    applyInterfacePreferences(next);
    void saveInterfacePreferences(next, userId).then((result) => {
      setSyncStatus(result.remoteSaved ? 'synced' : 'local');
    });
  }, [userId]);

  const updateDashboardPreferences = useCallback((patch: Partial<InterfacePreferences['dashboard']>) => {
    const current = preferencesRef.current;
    updatePreferences({ dashboard: { ...current.dashboard, ...patch } });
  }, [updatePreferences]);

  const resetPreferences = useCallback(() => {
    updatePreferences(DEFAULT_INTERFACE_PREFERENCES);
  }, [updatePreferences]);

  const resetDashboardPreferences = useCallback(() => {
    updatePreferences({ dashboard: DEFAULT_INTERFACE_PREFERENCES.dashboard });
  }, [updatePreferences]);

  return { preferences, updatePreferences, updateDashboardPreferences, resetPreferences, resetDashboardPreferences, syncStatus };
}
