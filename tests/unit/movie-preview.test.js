import { describe, expect, it, vi } from 'vitest';

import { createPreviewLoader } from '../../js/components/movie-preview.js';
import { createMovieCard } from '../../js/components/movie-card.js';

describe('movie preview', () => {
  it('loads once after keyboard focus, remains open inside the preview, and closes to its origin on Escape', async () => {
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
    expect(loadPreview).toHaveBeenCalledTimes(1);
    expect(card.querySelector('[data-movie-preview]')).not.toBeNull();
    card.querySelector('[data-movie-preview] a').focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(card.querySelector('[data-movie-preview]')).toBeNull();
    expect(document.activeElement).toBe(card.querySelector('.movie-card__link'));
  });

  it('closes when focus leaves the card without trapping focus', async () => {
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
    card.querySelector('.movie-card__link').focus();
    await vi.runAllTimersAsync();

    outside.focus();
    await vi.runAllTimersAsync();

    expect(card.querySelector('[data-movie-preview]')).toBeNull();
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
