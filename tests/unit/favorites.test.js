import { beforeEach, describe, expect, it } from 'vitest';

import { FAVORITES_KEY, getFavorites, isFavorite, toggleFavorite } from '../../js/favorites.js';

describe('favorite persistence', () => {
  beforeEach(() => localStorage.clear());

  it('recovers from invalid storage data', () => {
    localStorage.setItem(FAVORITES_KEY, '{bad json');
    expect(getFavorites(localStorage)).toEqual([]);
  });

  it('migrates, validates, and deduplicates legacy saved movies', () => {
    localStorage.setItem('SavedMovies', JSON.stringify(['335977', 335977, '0', 'abc', '3']));

    expect(getFavorites(localStorage)).toEqual(['335977', '3']);
    expect(localStorage.getItem('SavedMovies')).toBeNull();
    expect(JSON.parse(localStorage.getItem(FAVORITES_KEY))).toEqual(['335977', '3']);
  });

  it('toggles a normalized movie id and reports state', () => {
    expect(toggleFavorite(localStorage, 335977)).toEqual({ favorites: ['335977'], saved: true });
    expect(isFavorite(localStorage, '335977')).toBe(true);
    expect(toggleFavorite(localStorage, '335977')).toEqual({ favorites: [], saved: false });
  });

  it('rejects an invalid movie id', () => {
    expect(() => toggleFavorite(localStorage, 0)).toThrow('Movie ID must be a positive integer');
  });
});
