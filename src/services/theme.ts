// Tema chiaro/scuro: di default segue il browser, la scelta manuale resta salvata in questo browser
export type Theme = 'auto' | 'light' | 'dark';

const media = window.matchMedia('(prefers-color-scheme: dark)');

export function getTheme(): Theme {
  const t = localStorage.getItem('theme');
  return t === 'light' || t === 'dark' ? t : 'auto';
}

function apply() {
  const t = getTheme();
  document.documentElement.classList.toggle('dark', t === 'dark' || (t === 'auto' && media.matches));
}

export function setTheme(t: Theme) {
  if (t === 'auto') localStorage.removeItem('theme');
  else localStorage.setItem('theme', t);
  apply();
}

export function initTheme() {
  apply();
  media.addEventListener('change', apply);
  window.addEventListener('storage', apply);
}
