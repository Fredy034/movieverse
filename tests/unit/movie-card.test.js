import { describe, expect, it, vi } from 'vitest';

import { toggleFavorite } from '../../js/favorites.js';
import { createMovieCard } from '../../js/components/movie-card.js';

const movie = {
  id: 335977,
  title: 'Indiana Jones & the Dial of Destiny',
  posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
  ratingLabel: '6.6',
  releaseYear: '2023',
};

describe('movie card', () => {
  it('renders a semantic details link and separate favorite action', () => {
    const card = createMovieCard(movie, { favorite: false, onToggleFavorite: vi.fn() });
    const details = card.querySelector('a');
    const favorite = card.querySelector('button');

    expect(card.tagName).toBe('ARTICLE');
    expect(details.textContent).toBe(movie.title);
    expect(details.closest('h3')).not.toBeNull();
    expect(details.getAttribute('href')).toBe('./detail.html?id=335977');
    expect(card.querySelector('.rating-value').textContent).toBe('6.6');
    expect(favorite.getAttribute('aria-label')).toBe(`Save ${movie.title}`);
    expect(favorite.getAttribute('aria-pressed')).toBe('false');
    expect(favorite.textContent).toBe('');
  });

  it('renders untrusted titles as inert text', () => {
    const card = createMovieCard(
      { ...movie, title: '<img src=x onerror=alert(1)>' },
      { favorite: false, onToggleFavorite: vi.fn() },
    );
    expect(card.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(card.querySelectorAll('img')).toHaveLength(1);
  });

  it('does not show a runtime fallback for summary cards that do not include the value', () => {
    const card = createMovieCard(movie, { variant: 'result' });

    expect(card.querySelector('.result-card__facts').textContent).not.toContain('Runtime unavailable');
  });

  it('uses accessible fallback values', () => {
    const card = createMovieCard(
      {
        id: 9,
        title: 'Unknown title',
        posterUrl: './assets/poster-bg-icon.svg',
        ratingLabel: 'Not rated',
        releaseYear: 'Unknown year',
      },
      { favorite: true, onToggleFavorite: vi.fn() },
    );
    expect(card.querySelector('img').alt).toBe('Poster for Unknown title');
    expect(card.textContent).toContain('Not rated');
    expect(card.textContent).toContain('Unknown year');
    expect(card.querySelector('button').getAttribute('aria-label')).toBe('Saved Unknown title');
  });

  it('notifies the caller and updates its pressed state', () => {
    const onToggleFavorite = vi.fn(() => true);
    const card = createMovieCard(movie, { favorite: false, onToggleFavorite });
    const button = card.querySelector('button');
    button.click();

    expect(onToggleFavorite).toHaveBeenCalledWith(335977);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe(`Saved ${movie.title}`);
  });

  it('uses backdrop imagery, credit metadata, and the canonical movie URL for landscape cards', async () => {
    const poster = createMovieCard(movie);
    const loadPreview = vi.fn(async () => ({
      ...movie,
      backdropUrl: 'https://image.tmdb.org/t/p/original/backdrop.jpg',
      character: 'Indiana Jones',
      overview: 'An adventurous preview.',
      runtime: 121,
      genres: [],
    }));
    const landscape = createMovieCard(
      { ...movie, backdropUrl: 'https://image.tmdb.org/t/p/original/backdrop.jpg', character: 'Indiana Jones' },
      { variant: 'landscape', loadPreview },
    );

    expect(poster.dataset.variant).toBe('poster');
    expect(landscape.dataset.variant).toBe('landscape');
    expect(landscape.querySelector('img').src).toBe('https://image.tmdb.org/t/p/original/backdrop.jpg');
    expect(landscape.textContent).toContain('Indiana Jones');
    expect(landscape.querySelector('.movie-card__link').getAttribute('href')).toBe('./detail.html?id=335977');
    expect(loadPreview).not.toHaveBeenCalled();
  });

  it('keeps every copy of a movie in the same saved state', () => {
    localStorage.clear();
    const options = { onToggleFavorite: (id) => toggleFavorite(localStorage, id).saved };
    const copies = [createMovieCard(movie, options), createMovieCard(movie, { ...options, variant: 'result' })];
    document.body.replaceChildren(...copies);

    copies[0].querySelector('button').click();

    expect(copies.map((copy) => copy.querySelector('button').getAttribute('aria-pressed'))).toEqual(['true', 'true']);
    expect(copies[1].querySelector('button').textContent).toBe('Saved');
    document.body.replaceChildren();
  });
});
