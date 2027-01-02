'use strict';

import { browserStorage } from './storage.js';

export const THEME_KEY = 'theme';

/** The person's choice, then the system's, then dark. */
export function preferredTheme(storage = browserStorage(), media) {
  const stored = storage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  const preference = media ?? globalThis.matchMedia?.('(prefers-color-scheme: light)') ?? { matches: false };
  return preference.matches ? 'light' : 'dark';
}

export function applyTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = normalized;
  return normalized;
}

export function initializeTheme(storage = browserStorage()) {
  return applyTheme(preferredTheme(storage));
}

/** Follows the system while the person has not chosen a theme. */
export function followSystemTheme(onChange, storage = browserStorage()) {
  const media = globalThis.matchMedia?.('(prefers-color-scheme: light)');
  const update = () => onChange(initializeTheme(storage));
  media?.addEventListener?.('change', update);
  return () => media?.removeEventListener?.('change', update);
}

export function toggleTheme(storage = browserStorage()) {
  const theme = applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  storage.setItem(THEME_KEY, theme);
  return theme;
}
