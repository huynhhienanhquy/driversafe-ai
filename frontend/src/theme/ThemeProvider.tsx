import { createContext, type ReactNode, useContext, useLayoutEffect, useMemo, useState } from 'react';

export type ThemeMode = 'light' | 'night';

interface ThemeContextValue {
  theme: ThemeMode;
  isNight: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'driver_safety_theme';

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'light';
  }

  try {
    const storedTheme = window.localStorage.getItem(STORAGE_KEY);
    if (storedTheme === 'light' || storedTheme === 'night') return storedTheme;
  } catch {
    // Use the system preference when browser storage is unavailable.
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme());

  useLayoutEffect(() => {
    const root = document.documentElement;
    const isNight = theme === 'night';

    root.classList.toggle('theme-night', isNight);
    root.style.colorScheme = isNight ? 'dark' : 'light';
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // The current theme stays applied for this visit.
    }
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isNight: theme === 'night',
      setTheme,
      toggleTheme: () => setTheme((current) => (current === 'night' ? 'light' : 'night')),
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
