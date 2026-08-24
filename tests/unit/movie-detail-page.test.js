import { describe, expect, it, vi } from 'vitest';

import movieNullable from '../fixtures/movie-nullable.json';
import { renderMovieDetail } from '../../js/pages/movie-detail.js';

function runtime(url, client) {
  return {
    url: new URL(url),
    client,
    content: document.createElement('article'),
    storage: localStorage,
    navigate: vi.fn(),
    loadGenres: vi.fn(),
    setMetadata: vi.fn(),
  };
}

describe('movie detail page', () => {
  it('rejects an invalid movie id before fetching', async () => {
    const client = { getMovie: vi.fn() };
    const page = runtime('https://movieverse.test/detail.html?id=bad', client);
    await renderMovieDetail(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('valid movie');
    expect(client.getMovie).not.toHaveBeenCalled();
  });

  it('renders nullable movie data without unsafe HTML', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=335977', {
      getMovie: async () => movieNullable,
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderMovieDetail(page);
    expect(page.content.querySelector('h1').textContent).toBe('Unknown title');
    expect(page.content.textContent).toContain('Overview unavailable.');
    expect(page.content.textContent).toContain('Release date unavailable');
    expect(page.setMetadata).toHaveBeenCalledWith(expect.objectContaining({ title: 'Unknown title' }));
  });

  it('creates actor and keyword query links', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        release_date: '2026-01-01',
        casts: { cast: [{ id: 3, name: 'Actor', character: 'Hero' }] },
        keywords: { keywords: [{ name: 'space opera' }] },
      }),
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderMovieDetail(page);
    expect(page.content.querySelector('a[href="./actor-detail.html?id=3"]')).not.toBeNull();
    expect(page.content.querySelector('a[href="./movie-list.html?query=space+opera"]')).not.toBeNull();
  });
});
