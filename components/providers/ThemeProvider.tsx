'use client';

import React, { createContext, useContext, useLayoutEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function readSavedTheme(): Theme {
  try {
    const savedTheme = window.localStorage.getItem('theme');
    if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
  } catch {
    // Storage may be unavailable in this browser context.
  }
  return 'system';
}

function applyTheme(theme: Theme) {
  const { classList } = document.documentElement;
  classList.toggle('dark', theme === 'dark');
  classList.toggle('light', theme === 'light');
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');

  const updateTheme = (newTheme: Theme) => {
    const root = document.documentElement;
    root.classList.add('disable-transitions');
    applyTheme(newTheme);
    setThemeState(newTheme);
    window.dispatchEvent(new Event('theme-changed'));
    setTimeout(() => {
      root.classList.remove('disable-transitions');
    }, 0);
  };

  const setTheme = (newTheme: Theme) => {
    try {
      if (newTheme === 'system') {
        window.localStorage.removeItem('theme');
      } else {
        window.localStorage.setItem('theme', newTheme);
      }
    } catch {
      // Keep the theme usable for the current page when storage is unavailable.
    }
    updateTheme(newTheme);
  };

  useLayoutEffect(() => {
    // React can reset the root classes during hydration or a development remount.
    const savedTheme = readSavedTheme();
    applyTheme(savedTheme);
    setThemeState(savedTheme);

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== 'theme' && event.key !== null) return;
      if (event.storageArea !== window.localStorage) return;
      updateTheme(readSavedTheme());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
