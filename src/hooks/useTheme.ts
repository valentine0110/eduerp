import { useCallback, useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'theme';
const THEME_CHANGE_EVENT = 'erp-theme-change';

function isTheme(value: string | null): value is Theme {
  return value === 'dark' || value === 'light';
}

/** Returns the active interface theme without assuming browser storage is available. */
export function getActiveTheme(): Theme {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('light')) {
    return 'light';
  }

  if (typeof window !== 'undefined') {
    try {
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isTheme(storedTheme)) return storedTheme;
    } catch {
      // Storage can be unavailable in privacy-restricted browser contexts.
    }
  }

  return 'light';
}

/** Applies the theme and notifies every mounted theme control. */
export function applyTheme(theme: Theme, notifyPreferenceListeners = true): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  root.classList.toggle('light', theme === 'light');
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;

  try {
    if (notifyPreferenceListeners) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    else window.localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // The visual change should still work if the preference cannot persist.
  }

  if (notifyPreferenceListeners) {
    window.dispatchEvent(new CustomEvent<Theme>(THEME_CHANGE_EVENT, { detail: theme }));
  }
}

export function toggleAppTheme(): Theme {
  const nextTheme: Theme = getActiveTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  return nextTheme;
}

/** Keeps public-portal and staff-workspace theme buttons in sync. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getActiveTheme);

  useEffect(() => {
    const syncTheme = (event?: Event) => {
      const nextTheme = event instanceof CustomEvent && isTheme(event.detail)
        ? event.detail
        : getActiveTheme();
      setTheme(nextTheme);
    };

    syncTheme();
    window.addEventListener(THEME_CHANGE_EVENT, syncTheme);
    window.addEventListener('storage', syncTheme);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, syncTheme);
      window.removeEventListener('storage', syncTheme);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    toggleAppTheme();
  }, []);

  return { theme, isDark: theme === 'dark', toggleTheme };
}
