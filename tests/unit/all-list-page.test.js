import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderCatalogue } from '../../js/pages/catalogue.js';
import '../../js/components/register.js';

const movie = { id: 7, title: 'Seven', popularity: 5, release_date: '1995-09-22', genre_ids: [] };
const show = { id: 7, name: 'Dark', popularity: 50, first_air_date: '2017-12-01', genre_ids: [] };
const page = (results, total = results.length) => ({
  results,
  total_pages: total > results.length ? 2 : 1,
  total_results: total,
});

function runtime(path, client) {
  const result = {
    url: new URL(path, 'https://example.test/'),
    client: { searchPeople: async () => ({ results: [] }), ...client },
    content: document.createElement('article'),
    storage: localStorage,
    navigate: vi.fn(),
    setMetadata: vi.fn(),
    loadGenres: vi.fn(async () => ({ genres: [] })),
  };
  document.body.replaceChildren(result.content);
  return result;
}

const titles = (content) => [...content.querySelectorAll('.movie-card__link')].map((link) => link.textContent);

describe('movies and series together', () => {
  beforeEach(() => localStorage.clear());

  it('merges both searches, best known first, and labels each result', async () => {
    const searchMovies = vi.fn(async () => page([movie, { ...movie, id: 8, title: 'Eight' }], 12));
    const searchTv = vi.fn(async () => page([show], 3));
    const view = runtime('/all-list.html?query=x&year=2017&genre=18', { searchMovies, searchTv });
    await renderCatalogue(view);
    expect(titles(view.content)).toEqual(['Dark', 'Seven', 'Eight']);
    expect(view.content.querySelector('.result-card .card-badge').textContent).toBe('Series');
    expect(view.content.querySelector('.catalogue-count').textContent).toBe('15 results found');
    expect(searchMovies).toHaveBeenCalledWith('x', 1, { year: 2017 });
    expect(searchTv).toHaveBeenCalledWith('x', 1, { first_air_date_year: 2017 });
    expect(view.content.querySelector('select[name="genre"]')).toBeNull();
    expect(view.content.querySelector('.media-tabs [aria-current="page"]').textContent).toBe('All');
  });

  it('shows one saved list, and only takes out the title of the right type', async () => {
    localStorage.setItem('movieverse:favorites', '["7"]');
    localStorage.setItem('movieverse:tv-favorites', '["7"]');
    const view = runtime('/all-list.html?view=favorites', { getMovie: async () => movie, getTv: async () => show });
    await renderCatalogue(view);
    expect(titles(view.content)).toEqual(['Dark', 'Seven']);
    view.content.querySelector('[data-save-type="movie"]').click();
    expect(titles(view.content)).toEqual(['Dark']);
    document.querySelector('.toast button').click();
    expect(titles(view.content)).toEqual(['Dark', 'Seven']);
    expect(JSON.parse(localStorage.getItem('movieverse:favorites'))).toEqual(['7']);
  });

  it('invites to both kinds when nothing is saved, and rejects an address without a subject', async () => {
    const view = runtime('/all-list.html?view=favorites', {});
    await renderCatalogue(view);
    expect([...view.content.querySelectorAll('.view-state a')].map((link) => link.getAttribute('href'))).toEqual([
      './movie-list.html',
      './tv-list.html',
    ]);
    const bare = runtime('/all-list.html', {});
    await renderCatalogue(bare);
    expect(bare.content.querySelector('[role="alert"]')).not.toBeNull();
  });
});
