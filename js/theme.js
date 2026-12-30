'use strict';

const THEME_KEY = 'theme';

export function preferredTheme(storage = localStorage, media) {
  const stored = storage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  const preference = media ?? globalThis.matchMedia?.('(prefers-color-scheme: dark)') ?? { matches: false };
  return preference.matches ? 'dark' : 'light';
}

export function applyTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = normalized;
  return normalized;
}

export function initializeTheme(storage = localStorage) {
  return applyTheme(preferredTheme(storage));
}

/** Follows the system while the person has not chosen a theme. */
export function followSystemTheme(onChange, storage = localStorage) {
  const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  const update = () => onChange(initializeTheme(storage));
  media?.addEventListener?.('change', update);
  return () => media?.removeEventListener?.('change', update);
}

export function toggleTheme(storage = localStorage) {
  const theme = applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  storage.setItem(THEME_KEY, theme);
  return theme;
}
