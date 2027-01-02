import { describe, expect, it, vi } from 'vitest';

import movieNullable from '../fixtures/movie-nullable.json';
import { renderTitleDetail } from '../../js/pages/title-detail.js';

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
    await renderTitleDetail(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('valid movie');
    expect(client.getMovie).not.toHaveBeenCalled();
  });

  it('renders nullable movie data without unsafe HTML', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=335977', {
      getMovie: async () => movieNullable,
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderTitleDetail(page);
    expect(page.content.querySelector('h1').textContent).toBe('Unknown title');
    expect(page.content.textContent).toContain('Overview unavailable.');
    expect(page.content.textContent).toContain('Release date unavailable');
    expect(page.setMetadata).toHaveBeenCalledWith(expect.objectContaining({ title: 'Unknown title' }));
  });

  it('keeps cast and facts on a solid surface below the image-backed hero', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        poster_path: '/poster.jpg',
        backdrop_path: '/backdrop.jpg',
        casts: { cast: [{ id: 3, name: 'Actor', character: 'Hero' }] },
      }),
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
      getPerson: async () => ({ id: 3, name: 'Actor' }),
    });

    await renderTitleDetail(page);

    expect(page.content.querySelector('.movie-hero .movie-poster')).not.toBeNull();
    expect(page.content.querySelector('.movie-facts-surface > .cast-section')).not.toBeNull();
    expect(page.content.querySelector('.movie-facts-surface .facts-list')).not.toBeNull();
    expect(page.content.querySelector('.movie-hero .facts-list')).toBeNull();
    expect(page.content.querySelector('dl section')).toBeNull();
    expect(page.content.querySelector('.facts-list').textContent).toContain('Undisclosed');
  });

  it('creates actor and keyword query links', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        release_date: '2026-01-01',
        casts: { cast: [{ id: 3, name: 'Actor', character: 'Hero' }] },
        keywords: { keywords: [{ id: 9, name: 'space opera' }] },
      }),
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderTitleDetail(page);
    expect(page.content.querySelector('a[href="./actor-detail.html?id=3"]')).not.toBeNull();
    expect(page.content.querySelector('a[href="./movie-list.html?keyword=9&name=space+opera"]')).not.toBeNull();
  });

  it('keeps keywords below production facts and out of the discovery columns', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        production_companies: [{ id: 9, name: 'Studio' }],
        keywords: { keywords: [{ id: 9, name: 'space opera' }] },
      }),
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });

    await renderTitleDetail(page);

    expect(page.content.querySelector('.facts-list + .keywords-section')).not.toBeNull();
    expect(page.content.querySelector('.movie-detail__discovery .keywords-section')).toBeNull();
    expect(page.content.querySelectorAll('.movie-detail__discovery > section')).toHaveLength(2);
  });

  it('renders social destinations as accessible local icons', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        external_ids: { facebook_id: 'movie', twitter_id: 'movie', instagram_id: 'movie', imdb_id: 'tt1' },
        homepage: 'https://example.com/movie',
      }),
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderTitleDetail(page);
    expect(page.content.querySelector('a[aria-label="Facebook"] svg[data-icon="facebook"]')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="X"] svg[data-icon="x"]')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="Instagram"] svg[data-icon="instagram"]')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="Official website"] svg[data-icon="link"]')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="IMDb"] svg[data-icon="imdb"]')).not.toBeNull();
    expect(page.content.querySelector('.movie-hero__actions .social-links')).toBeNull();
    expect(page.content.querySelector('.movie-hero__links > span').textContent).toBe('Official links');
  });

  it('renders the cinematic hero, separated facts, and safe trailer actions', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        release_date: '2026-01-01',
        runtime: 173,
        vote_average: 8,
        poster_path: '/poster.jpg',
        backdrop_path: '/backdrop.jpg',
        overview: 'Overview text',
        tagline: 'Defy the gods.',
        original_language: 'en',
        budget: 250000000,
        revenue: 900000000,
        genres: [{ id: 12, name: 'Adventure' }],
        releases: { countries: [{ iso_3166_1: 'US', certification: 'PG-13' }] },
        casts: {
          crew: [
            { job: 'Director', name: 'Director' },
            { department: 'Writing', name: 'Writer' },
          ],
        },
        production_companies: [{ id: 9, name: 'Studio' }],
        videos: {
          results: [
            { site: 'YouTube', type: 'Trailer', key: 'safe-key', name: 'Official trailer' },
            { site: 'Vimeo', type: 'Trailer', key: 'unsafe-key', name: 'Other trailer' },
            ...Array.from({ length: 8 }, (_, index) => ({
              site: 'YouTube',
              type: 'Clip',
              key: `clip-${index}`,
              name: `Clip ${index}`,
            })),
          ],
        },
      }),
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderTitleDetail(page);
    expect(page.content.querySelector('.movie-hero .backdrop-image')).not.toBeNull();
    expect(page.content.querySelector('.movie-hero .heading').textContent).toBe('Movie');
    expect(page.content.querySelector('.tagline').textContent).toBe('Defy the gods.');
    expect(page.content.querySelector('.overview').textContent).toContain('Overview text');
    expect(page.content.textContent).toContain('2h 53min');
    expect(page.content.textContent).toContain('PG-13');
    expect(page.content.textContent).toContain('English');
    expect(page.content.querySelector('.facts-list').textContent).toContain('Director');
    expect(page.content.querySelector('.facts-list').textContent).toContain('Writer');
    expect(page.content.querySelector('.facts-list').textContent).toContain('Studio');
    expect(page.content.textContent).toContain('$250,000,000');
    expect(page.content.textContent).toContain('$900,000,000');

    expect(page.content.querySelectorAll('.video-card')).toHaveLength(6);
    expect(page.content.querySelector('.video-card__title').textContent).toBe('Official trailer');
    expect(document.querySelector('iframe')).toBeNull();
    page.content.querySelector('.movie-hero__trailer').click();
    const dialog = document.querySelector('dialog');
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('iframe').getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/safe-key?rel=0&autoplay=1',
    );
    expect(dialog.querySelector('a').getAttribute('href')).toBe('https://www.youtube.com/watch?v=safe-key');
    dialog.querySelector('[data-dialog-close]').click();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('reveals the whole cast and every keyword on request', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        casts: { cast: Array.from({ length: 14 }, (_, index) => ({ id: index + 1, name: `Actor ${index}` })) },
        keywords: { keywords: Array.from({ length: 20 }, (_, index) => ({ id: index + 1, name: `keyword ${index}` })) },
      }),
      getSimilarMovies: async () => ({ results: [] }),
    });
    await renderTitleDetail(page);

    expect(page.content.querySelectorAll('.cast-card')).toHaveLength(10);
    const showCast = page.content.querySelector('.show-all-cast');
    expect(showCast.textContent).toBe('Show all cast (14)');
    showCast.click();
    expect(page.content.querySelectorAll('.cast-card')).toHaveLength(14);
    page.content.querySelector('.show-all-keywords').click();
    expect(page.content.querySelectorAll('.keywords li')).toHaveLength(20);
  });

  it('tells a missing movie from a lost connection, and keeps the page when only the recommendations fail', async () => {
    const getMovie = vi.fn().mockRejectedValueOnce(Object.assign(new Error('gone'), { kind: 'http', status: 404 }));
    const getSimilarMovies = vi.fn(async () => {
      throw new Error('offline');
    });
    const page = runtime('https://movieverse.test/detail.html?id=1', { getMovie, getSimilarMovies });
    await renderTitleDetail(page);
    expect(page.content.querySelector('h1').textContent).toBe('We couldn’t find this movie');
    expect(page.content.querySelector('[role="alert"] button')).toBeNull();

    getMovie.mockResolvedValue({ id: 1, title: 'Movie' });
    await renderTitleDetail(page);
    expect(page.content.querySelector('h1').textContent).toBe('Movie');
    expect(page.content.querySelector('.recommendations-section [role="alert"]').textContent).toContain('Try again');
  });
});
