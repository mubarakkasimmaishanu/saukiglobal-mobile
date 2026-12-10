import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

export type AppTheme = 'dark_emerald' | 'white_liquid_glass';

interface ThemeContextValue {
  theme: AppTheme;
  isLiquidGlass: boolean;
  allowThemeSwitch: boolean;
  setTheme: (next: AppTheme, persist?: boolean) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'sg_theme';

function normalizeTheme(raw?: string | null): AppTheme {
  const v = (raw || '').toLowerCase().trim();
  if (v === 'white_liquid_glass' || v === 'liquid_glass' || v === 'light' || v === 'white') {
    return 'white_liquid_glass';
  }
  return 'dark_emerald';
}

function applyThemeToDom(theme: AppTheme) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  if (theme === 'dark_emerald') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  // Update mobile browser / Android status bar theme-color meta tag
  let meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = theme === 'white_liquid_glass' ? '#f4fbf8' : '#020d08';
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark_emerald',
  isLiquidGlass: false,
  allowThemeSwitch: true,
  setTheme: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return normalizeTheme(saved);
    } catch {
      // ignore storage errors
    }
    return 'dark_emerald';
  });

  const [allowThemeSwitch, setAllowThemeSwitch] = useState<boolean>(true);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  // Hydrate server-controlled default_theme & allow_theme_switch from backend
  useEffect(() => {
    let mounted = true;
    api.getThemeConfig()
      .then((res) => {
        if (!mounted || !res?.success || !res.data) return;
        const canSwitch = res.data.allow_theme_switch !== false;
        setAllowThemeSwitch(canSwitch);

        const hasLocalChoice = !!localStorage.getItem(STORAGE_KEY);
        if (!canSwitch && res.data.default_theme) {
          const forced = normalizeTheme(res.data.default_theme);
          setThemeState(forced);
          applyThemeToDom(forced);
        } else if (!hasLocalChoice && (res.data.active_theme || res.data.default_theme)) {
          const initial = normalizeTheme(res.data.active_theme || res.data.default_theme);
          setThemeState(initial);
          applyThemeToDom(initial);
        }
      })
      .catch(() => {
        // Offline / fallback keeps local preference
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setTheme = useCallback((next: AppTheme, persist = true) => {
    const normalized = normalizeTheme(next);
    setThemeState(normalized);
    applyThemeToDom(normalized);
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
    if (persist) {
      api.updateThemePreference(normalized).catch(() => {
        // Non-blocking: local preference is already applied
      });
    }
  }, []);

  const toggleTheme = useCallback(() => {
    if (!allowThemeSwitch) return;
    setTheme(theme === 'white_liquid_glass' ? 'dark_emerald' : 'white_liquid_glass', true);
  }, [allowThemeSwitch, theme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isLiquidGlass: theme === 'white_liquid_glass',
        allowThemeSwitch,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
