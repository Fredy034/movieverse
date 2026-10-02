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

    await renderMovieDetail(page);

    expect(page.content.querySelector('.movie-hero .movie-poster')).not.toBeNull();
    expect(page.content.querySelector('.movie-facts-surface > .cast-section')).not.toBeNull();
    expect(page.content.querySelector('.movie-facts-surface > .facts-list')).not.toBeNull();
    expect(page.content.querySelector('.movie-hero .facts-list')).toBeNull();
    expect(page.content.querySelector('.facts-list').textContent).toContain('Undisclosed');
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

  it('keeps keywords below production facts and out of the discovery columns', async () => {
    const page = runtime('https://movieverse.test/detail.html?id=1', {
      getMovie: async () => ({
        id: 1,
        title: 'Movie',
        production_companies: [{ id: 9, name: 'Studio' }],
        keywords: { keywords: [{ name: 'space opera' }] },
      }),
      getSimilarMovies: async () => ({ results: [] }),
      getGenres: async () => ({ genres: [] }),
    });

    await renderMovieDetail(page);

    const facts = page.content.querySelector('.facts-list');
    const production = [...facts.querySelectorAll('.facts-list__item')].find((item) =>
      item.querySelector('dt').textContent.includes('Production'),
    );
    const keywords = facts.querySelector('.keywords-section');
    expect(keywords).not.toBeNull();
    expect(production.compareDocumentPosition(keywords) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(page.content.querySelector('.movie-detail__discovery .keywords-section')).toBeNull();
    expect(page.content.querySelectorAll('.movie-detail__discovery > section')).toHaveLength(2);
  });

  it('renders social destinations as accessible Font Awesome icons', async () => {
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
    await renderMovieDetail(page);
    expect(page.content.querySelector('a[aria-label="Facebook"] i.fa-facebook')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="X"] i.fa-x-twitter')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="Instagram"] i.fa-instagram')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="Official website"] i.fa-link')).not.toBeNull();
    expect(page.content.querySelector('a[aria-label="IMDb"] i.fa-imdb')).not.toBeNull();
    expect(page.content.querySelector('.movie-hero__actions .social-links')).toBeNull();
    expect(page.content.querySelector('.movie-hero__share > span').textContent).toBe('Share');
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
    await renderMovieDetail(page);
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
    expect(page.content.textContent).toContain('$250,000,000.00');
    expect(page.content.textContent).toContain('$900,000,000.00');
    expect(page.content.querySelector('.rating-star').textContent).toBe('star');
    expect(page.content.querySelector('.movie-hero a').getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=safe-key',
    );
    expect(page.content.querySelector('.movie-hero__trailer .fa-play')).not.toBeNull();
    expect(page.content.querySelectorAll('iframe')).toHaveLength(6);
    expect(page.content.querySelectorAll('.video-card__play')).toHaveLength(6);
    expect(page.content.querySelector('iframe').getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/safe-key?rel=0',
    );
    expect(page.content.querySelector('.movie-hero__actions .bookmark-add').textContent).toBe('bookmark_add');
    expect(page.content.querySelector('.movie-hero__actions .bookmark').textContent).toBe('bookmark');
  });
});
