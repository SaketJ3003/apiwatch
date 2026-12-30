import { useState } from 'react';

type Theme = 'light' | 'dark';

/** Uses the saved choice, or the computer's setting the first time. */
export function applySavedTheme(): void {
  const saved = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = saved ?? (prefersDark ? 'dark' : 'light');
}

export function useTheme() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme as Theme);
  const other: Theme = theme === 'dark' ? 'light' : 'dark';
  const toggle = () => {
    document.documentElement.dataset.theme = other;
    localStorage.setItem('theme', other);
    setTheme(other);
  };
  return { label: other === 'dark' ? 'Dark mode' : 'Light mode', toggle };
}
