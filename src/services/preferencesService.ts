import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { applyTheme, type Theme } from '@/hooks/useTheme';

export type DisplayDensity = 'compact' | 'comfortable' | 'spacious';
export type FontScale = 'small' | 'default' | 'large';

export type DashboardChartPalette = 'campus' | 'ocean' | 'forest' | 'sunset';

export interface DashboardWidgetPreferences {
  showQuickActions: boolean;
  showFinance: boolean;
  showAnalytics: boolean;
  showActivity: boolean;
  showEnrollmentByClass: boolean;
  showStudentDemographics: boolean;
  showAttendanceBreakdown: boolean;
  showAcademicPerformance: boolean;
  chartPalette: DashboardChartPalette;
}

export interface InterfacePreferences {
  theme: Theme;
  density: DisplayDensity;
  fontScale: FontScale;
  sidebarCollapsed: boolean;
  reducedMotion: boolean;
  dashboard: DashboardWidgetPreferences;
}

export const PREFERENCES_CHANGED_EVENT = 'erp-interface-preferences-change';
const LEGACY_DASHBOARD_KEY = 'erp_dashboard_preferences';
const LEGACY_THEME_KEY = 'theme';
const STORAGE_PREFIX = 'erp_interface_preferences';

export const DEFAULT_INTERFACE_PREFERENCES: InterfacePreferences = {
  theme: 'light',
  density: 'comfortable',
  fontScale: 'default',
  sidebarCollapsed: false,
  reducedMotion: false,
  dashboard: {
    showQuickActions: true,
    showFinance: true,
    showAnalytics: true,
    showActivity: true,
    showEnrollmentByClass: true,
    showStudentDemographics: true,
    showAttendanceBreakdown: true,
    showAcademicPerformance: true,
    chartPalette: 'campus',
  },
};

export function getPreferenceStorageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}:${userId || 'guest'}`;
}

function safeParse(value: string | null): Record<string, unknown> | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

export function normalizeInterfacePreferences(input: unknown): InterfacePreferences {
  const source = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const dashboardInput = source.dashboard && typeof source.dashboard === 'object' && !Array.isArray(source.dashboard)
    ? source.dashboard as Record<string, unknown>
    : {};

  return {
    theme: source.theme === 'dark' ? 'dark' : 'light',
    density: source.density === 'compact' || source.density === 'spacious' ? source.density : 'comfortable',
    fontScale: source.fontScale === 'small' || source.fontScale === 'large' ? source.fontScale : 'default',
    sidebarCollapsed: source.sidebarCollapsed === true,
    reducedMotion: source.reducedMotion === true,
    dashboard: {
      showQuickActions: dashboardInput.showQuickActions !== false,
      showFinance: dashboardInput.showFinance !== false,
      showAnalytics: dashboardInput.showAnalytics !== false,
      showActivity: dashboardInput.showActivity !== false,
      showEnrollmentByClass: dashboardInput.showEnrollmentByClass !== false,
      showStudentDemographics: dashboardInput.showStudentDemographics !== false,
      showAttendanceBreakdown: dashboardInput.showAttendanceBreakdown !== false,
      showAcademicPerformance: dashboardInput.showAcademicPerformance !== false,
      chartPalette: ['campus', 'ocean', 'forest', 'sunset'].includes(String(dashboardInput.chartPalette))
        ? dashboardInput.chartPalette as DashboardChartPalette
        : 'campus',
    },
  };
}

export function getLocalInterfacePreferences(userId?: string | null): InterfacePreferences {
  try {
    const userSaved = safeParse(localStorage.getItem(getPreferenceStorageKey(userId)));
    // Older versions stored dashboard controls and theme separately. Import them once into the new shape.
    const legacyPrefs = safeParse(localStorage.getItem(STORAGE_PREFIX));
    const legacyDashboard = safeParse(localStorage.getItem(LEGACY_DASHBOARD_KEY));
    const legacyTheme = localStorage.getItem(LEGACY_THEME_KEY);
    const merged = {
      ...DEFAULT_INTERFACE_PREFERENCES,
      ...(legacyPrefs || {}),
      ...(userSaved || {}),
      dashboard: {
        ...DEFAULT_INTERFACE_PREFERENCES.dashboard,
        ...(legacyDashboard || {}),
        ...((legacyPrefs?.dashboard as Record<string, unknown> | undefined) || {}),
        ...((userSaved?.dashboard as Record<string, unknown> | undefined) || {}),
      },
      theme: userSaved?.theme || legacyPrefs?.theme || legacyTheme || DEFAULT_INTERFACE_PREFERENCES.theme,
    };
    return normalizeInterfacePreferences(merged);
  } catch {
    return DEFAULT_INTERFACE_PREFERENCES;
  }
}


function persistScopedLocalPreferences(preferences: InterfacePreferences, userId?: string | null): boolean {
  try {
    localStorage.setItem(getPreferenceStorageKey(userId), JSON.stringify(normalizeInterfacePreferences(preferences)));
    // Retire pre-account-specific keys after importing them once; later users on this browser start with their own defaults.
    localStorage.removeItem(STORAGE_PREFIX);
    localStorage.removeItem(LEGACY_DASHBOARD_KEY);
    localStorage.removeItem(LEGACY_THEME_KEY);
    return true;
  } catch {
    return false;
  }
}

export function applyInterfacePreferences(preferences: InterfacePreferences): void {
  if (typeof document === 'undefined') return;
  const normalized = normalizeInterfacePreferences(preferences);
  applyTheme(normalized.theme, false);
  const root = document.documentElement;
  root.dataset.density = normalized.density;
  root.dataset.fontScale = normalized.fontScale;
  root.dataset.reducedMotion = normalized.reducedMotion ? 'true' : 'false';
  const fontSize = normalized.fontScale === 'small' ? 15 : normalized.fontScale === 'large' ? 18 : 16;
  root.style.fontSize = `${fontSize}px`;
}

async function saveCloudPreferences(preferences: InterfacePreferences, userId?: string | null): Promise<boolean> {
  if (!isSupabaseConfigured || !userId) return false;
  try {
    const { error } = await supabase.from('user_preferences').upsert({
      user_id: userId,
      preferences: normalizeInterfacePreferences(preferences),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (error) throw error;
    return true;
  } catch (error) {
    // Local behavior remains available if the migration has not yet been applied.
    console.warn('Unable to sync interface preferences to Supabase:', error);
    return false;
  }
}

/** Saves immediately to this browser and, when configured, syncs the user's preferences to Supabase. */
export async function saveInterfacePreferences(
  preferences: InterfacePreferences,
  userId?: string | null,
): Promise<{ localSaved: boolean; remoteSaved: boolean }> {
  const normalized = normalizeInterfacePreferences(preferences);
  const localSaved = persistScopedLocalPreferences(normalized, userId);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PREFERENCES_CHANGED_EVENT, { detail: { userId: userId || null, preferences: normalized } }));
  }
  applyInterfacePreferences(normalized);
  const remoteSaved = await saveCloudPreferences(normalized, userId);
  return { localSaved, remoteSaved };
}

export async function loadInterfacePreferences(userId?: string | null): Promise<{ preferences: InterfacePreferences; remoteSynced: boolean }> {
  const local = getLocalInterfacePreferences(userId);
  // Migrate one-time browser preferences into this account's scoped key, then clear the shared legacy keys.
  persistScopedLocalPreferences(local, userId);
  if (!isSupabaseConfigured || !userId) {
    return { preferences: local, remoteSynced: false };
  }

  try {
    const { data, error } = await supabase
      .from('user_preferences')
      .select('preferences')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    if (data?.preferences) {
      const normalized = normalizeInterfacePreferences(data.preferences);
      persistScopedLocalPreferences(normalized, userId);
      return { preferences: normalized, remoteSynced: true };
    }

    // Bootstrap the cloud row without firing UI events, so an early local click cannot be overwritten.
    const remoteSynced = await saveCloudPreferences(local, userId);
    return { preferences: local, remoteSynced };
  } catch (error) {
    console.warn('Unable to load cloud interface preferences; using this browser:', error);
  }

  return { preferences: local, remoteSynced: false };
}
