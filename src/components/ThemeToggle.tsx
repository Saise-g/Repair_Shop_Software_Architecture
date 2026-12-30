import { useState } from 'react';
import { getTheme, setTheme, type Theme } from '../services/theme';

const NEXT: Record<Theme, Theme> = { auto: 'light', light: 'dark', dark: 'auto' };
const LABEL: Record<Theme, string> = { auto: '◐ Tema: automatico', light: '☀ Tema: chiaro', dark: '☾ Tema: scuro' };

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, set] = useState<Theme>(getTheme);
  return (
    <button type="button" title="Cambia tema" onClick={() => { setTheme(NEXT[theme]); set(NEXT[theme]); }}
      className={`whitespace-nowrap rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 ${className}`}>
      {LABEL[theme]}
    </button>
  );
}
