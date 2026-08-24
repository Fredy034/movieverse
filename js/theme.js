'use strict';

const THEME_KEY = 'theme';

export function preferredTheme(storage = localStorage, media) {
  const stored = storage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  const preference = media ?? globalThis.matchMedia?.('(prefers-color-scheme: dark)') ?? { matches: false };
  return preference.matches ? 'dark' : 'light';
}

export function applyTheme(theme, storage = localStorage) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = normalized;
  storage.setItem(THEME_KEY, normalized);
  return normalized;
}

export function initializeTheme(storage = localStorage) {
  return applyTheme(preferredTheme(storage), storage);
}

export function toggleTheme(storage = localStorage) {
  return applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', storage);
}
