import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INTERFACE_PREFERENCES,
  normalizeInterfacePreferences,
} from './preferencesService';

describe('normalizeInterfacePreferences', () => {
  it('uses safe defaults for unknown preference values', () => {
    expect(normalizeInterfacePreferences({
      theme: 'neon',
      density: 'ultra',
      fontScale: 'tiny',
      sidebarCollapsed: 'yes',
    })).toEqual(DEFAULT_INTERFACE_PREFERENCES);
  });

  it('preserves valid personal settings and hidden dashboard panels', () => {
    const result = normalizeInterfacePreferences({
      theme: 'dark',
      density: 'compact',
      fontScale: 'large',
      sidebarCollapsed: true,
      reducedMotion: true,
      dashboard: {
        showQuickActions: false,
        showFinance: true,
      },
    });

    expect(result).toEqual({
      theme: 'dark',
      density: 'compact',
      fontScale: 'large',
      sidebarCollapsed: true,
      reducedMotion: true,
      dashboard: {
        showQuickActions: false,
        showFinance: true,
        showAnalytics: true,
        showActivity: true,
        showEnrollmentByClass: true,
        showStudentDemographics: true,
        showAttendanceBreakdown: true,
        showAcademicPerformance: true,
        chartPalette: 'campus',
      },
    });
  });

  it('preserves a selected chart palette and individual chart visibility', () => {
    const result = normalizeInterfacePreferences({
      dashboard: { chartPalette: 'sunset', showEnrollmentByClass: false, showAcademicPerformance: false },
    });
    expect(result.dashboard.chartPalette).toBe('sunset');
    expect(result.dashboard.showEnrollmentByClass).toBe(false);
    expect(result.dashboard.showAcademicPerformance).toBe(false);
    expect(result.dashboard.showStudentDemographics).toBe(true);
  });

  it('falls back to campus colors for an invalid chart palette', () => {
    expect(normalizeInterfacePreferences({ dashboard: { chartPalette: 'ultraviolet' } }).dashboard.chartPalette).toBe('campus');
  });

  it('handles malformed input without throwing', () => {
    expect(normalizeInterfacePreferences(null)).toEqual(DEFAULT_INTERFACE_PREFERENCES);
    expect(normalizeInterfacePreferences([])).toEqual(DEFAULT_INTERFACE_PREFERENCES);
  });
});
