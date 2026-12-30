import { describe, expect, it, vi } from 'vitest';

import { createMoviePreview, createPreviewLoader } from '../../js/components/movie-preview.js';
import { createMovieCard } from '../../js/components/movie-card.js';

function hover(card) {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn(() => ({ matches: true })) });
  card.dispatchEvent(new Event('pointerenter'));
}

describe('movie preview', () => {
  it('ignores keyboard focus, opens on hover, and returns the focus to the card on Escape', async () => {
    vi.useFakeTimers();
    const loadPreview = vi.fn(async () => ({
      id: 1,
      title: 'Beyond Horizon',
      overview: 'A voyage beyond known space.',
      releaseYear: '2026',
      runtime: 121,
      ratingLabel: '8.4',
      genres: [{ id: 878, name: 'Science Fiction' }],
      backdropUrl: '/backdrop.jpg',
    }));
    const card = createMovieCard(
      { id: 1, title: 'Beyond Horizon', releaseYear: '2026', ratingLabel: '8.4' },
      { loadPreview },
    );
    document.body.append(card);
    card.querySelector('.movie-card__link').focus();
    await vi.runAllTimersAsync();
    expect(loadPreview).not.toHaveBeenCalled();

    hover(card);
    await vi.runAllTimersAsync();
    expect(loadPreview).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-movie-preview]')).not.toBeNull();
    document.querySelector('[data-movie-preview] a').focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await vi.runAllTimersAsync();
    expect(document.querySelector('[data-movie-preview]')).toBeNull();
    expect(document.activeElement).toBe(card.querySelector('.movie-card__link'));
  });

  it('renders normalized metadata with accessible fallback labels', () => {
    const preview = createMoviePreview(
      {
        id: 3,
        title: 'Beyond Horizon',
        overview: 'A voyage beyond known space.',
        releaseYear: '2026',
        runtime: 121,
        ratingLabel: '8.4',
        genres: [
          { id: 878, name: 'Science Fiction' },
          { id: 12, name: 'Adventure' },
        ],
      },
      { favorite: false, onToggleFavorite: vi.fn() },
    );
    const fallback = createMoviePreview(
      {
        id: 4,
        title: 'Untitled',
        overview: 'Overview unavailable.',
        releaseYear: 'Unknown year',
        runtime: null,
        ratingLabel: 'Not rated',
        genres: [],
      },
      { favorite: false, onToggleFavorite: vi.fn() },
    );

    expect(preview.querySelector('dl[aria-label="Movie metadata"]')).not.toBeNull();
    expect(preview.querySelector('.movie-preview__media img')).not.toBeNull();
    expect(preview.querySelector('.movie-preview__content')).not.toBeNull();
    expect(preview.querySelector('.movie-preview__actions')).not.toBeNull();
    expect(preview.textContent).toContain('Release year2026');
    expect(preview.textContent).toContain('Runtime2h 1min');
    expect(preview.textContent).toContain('Rating8.4');
    expect(preview.textContent).toContain('GenresScience Fiction, Adventure');
    expect(fallback.textContent).toContain('Release yearUnknown year');
    expect(fallback.textContent).toContain('RuntimeRuntime unavailable');
    expect(fallback.textContent).toContain('RatingNot rated');
    expect(fallback.textContent).toContain('GenresGenres unavailable');
  });

  it('closes when focus leaves the preview without trapping focus', async () => {
    vi.useFakeTimers();
    const loadPreview = vi.fn(async () => ({
      id: 2,
      title: 'Silent Orbit',
      overview: 'A lost station sends one final signal.',
      backdropUrl: '/backdrop.jpg',
    }));
    const card = createMovieCard(
      { id: 2, title: 'Silent Orbit', releaseYear: '2026', ratingLabel: '8.4' },
      { loadPreview },
    );
    const outside = document.createElement('button');
    document.body.append(card, outside);
    hover(card);
    await vi.runAllTimersAsync();
    document.querySelector('[data-movie-preview] a').focus();
    card.dispatchEvent(new Event('pointerleave'));

    outside.focus();
    await vi.runAllTimersAsync();

    expect(document.querySelector('[data-movie-preview]')).toBeNull();
    expect(document.activeElement).toBe(outside);
  });

  it('caches normalized details by movie id', async () => {
    const client = { getMovie: vi.fn(async () => ({ id: 7, title: 'Movie' })) };
    const load = createPreviewLoader(client);
    await load(7);
    await load(7);
    expect(client.getMovie).toHaveBeenCalledTimes(1);
  });
});
