'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

export type ThemeName = 'celeste' | 'oceano' | 'bosque';

interface ThemeContextType {
  theme: ThemeName;
  dark: boolean;
  setTheme: (t: ThemeName) => void;
  toggleDark: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_KEY = 'mrprof-theme';
const DARK_KEY = 'mrprof-dark';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>('celeste');
  const [dark, setDark] = useState(false);

  // Leer preferencias guardadas al montar
  useEffect(() => {
    const savedTheme = (localStorage.getItem(THEME_KEY) as ThemeName) || 'celeste';
    const savedDark = localStorage.getItem(DARK_KEY) === '1';
    setThemeState(savedTheme);
    setDark(savedDark);
  }, []);

  // Aplicar al DOM
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', dark);
  }, [theme, dark]);

  function setTheme(t: ThemeName) {
    setThemeState(t);
    localStorage.setItem(THEME_KEY, t);
  }

  function toggleDark() {
    setDark((prev) => {
      const next = !prev;
      localStorage.setItem(DARK_KEY, next ? '1' : '0');
      return next;
    });
  }

  return (
    <ThemeContext.Provider value={{ theme, dark, setTheme, toggleDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de ThemeProvider');
  return ctx;
}
