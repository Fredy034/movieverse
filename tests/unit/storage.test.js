import { afterEach, describe, expect, it, vi } from 'vitest';

import { getFavorites, toggleFavorite } from '../../js/favorites.js';
import { browserStorage } from '../../js/storage.js';
import { initializeTheme, toggleTheme } from '../../js/theme.js';

describe('browser storage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is the real one when the browser allows it', () => {
    expect(browserStorage()).toBe(localStorage);
  });

  it('keeps theme and favorites working in memory when site data is blocked', () => {
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied.', 'SecurityError');
    });
    expect(initializeTheme()).toBe('dark');
    expect(toggleTheme()).toBe('light');
    expect(initializeTheme()).toBe('light');
    toggleFavorite(browserStorage(), 7);
    expect(getFavorites()).toEqual(['7']);
    toggleFavorite(browserStorage(), 7);
    expect(getFavorites()).toEqual([]);
  });
});
