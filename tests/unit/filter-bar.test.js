import { describe, expect, it, vi } from 'vitest';

import { activeFilters, createFilterBar } from '../../js/components/filter-bar.js';

const state = {
  kind: 'search',
  query: 'Alien',
  year: 2026,
  minRating: 7,
  sort: 'rating.desc',
};

describe('catalogue filter bar', () => {
  it('renders the approved labeled controls from one reusable form', () => {
    const form = createFilterBar(state, {
      genres: [{ id: 878, name: 'Science Fiction' }],
      onApply: vi.fn(),
      onClear: vi.fn(),
    });

    expect(form.tagName).toBe('FORM');
    expect(form.getAttribute('aria-label')).toBe('Movie filters');
    expect([...form.querySelectorAll('.filter-control > span')].map((label) => label.textContent)).toEqual([
      'Genre',
      'Language',
      'Release year',
      'Rating',
      'Sort by',
    ]);
    expect(form.elements.genre.value).toBe('');
    expect(form.elements.language.value).toBe('');
    expect(form.elements.year.value).toBe('2026');
    expect(form.elements.rating.value).toBe('7');
    expect(form.elements.sort.value).toBe('rating.desc');
    expect(form.querySelector('[data-clear-filters]').textContent).toBe('Clear');
    expect(form.textContent).toContain('Science Fiction');
  });

  it('applies validated optional values while preserving primary state', () => {
    const onApply = vi.fn();
    const form = createFilterBar(state, { genres: [], onApply, onClear: vi.fn() });
    form.elements.year.value = '2025';
    form.elements.rating.value = '8';
    form.elements.sort.value = 'title.asc';

    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

    expect(onApply).toHaveBeenCalledWith({
      kind: 'search',
      query: 'Alien',
      year: 2025,
      minRating: 8,
      sort: 'title.asc',
    });
  });

  it('filters a search by genre and language without losing its text', () => {
    const onApply = vi.fn();
    const form = createFilterBar(state, { genres: [{ id: 878, name: 'Science Fiction' }], onApply });

    form.elements.genre.value = '878';
    form.elements.language.value = 'es';
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

    expect(onApply).toHaveBeenCalledWith({ ...state, genre: 878, language: 'es' });
  });

  it('offers every canonical sidebar language and applies its canonical label', () => {
    const onApply = vi.fn();
    const form = createFilterBar({ ...state, kind: 'all' }, { genres: [], onApply, onClear: vi.fn() });

    expect([...form.elements.language.options].map((option) => [option.value, option.textContent])).toEqual([
      ['', 'All languages'],
      ['en', 'English'],
      ['es', 'Spanish'],
      ['fr', 'French'],
      ['de', 'German'],
      ['it', 'Italian'],
      ['pt', 'Portuguese'],
      ['ja', 'Japanese'],
      ['zh', 'Chinese'],
      ['ru', 'Russian'],
    ]);

    form.elements.language.value = 'ja';
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

    expect(onApply).toHaveBeenCalledWith({
      kind: 'language',
      language: 'ja',
      name: 'Japanese',
      year: 2026,
      minRating: 7,
      sort: 'rating.desc',
    });
  });

  it('combines genre and language in a discovery list', () => {
    const onApply = vi.fn();
    const genreState = {
      kind: 'genre',
      genre: 878,
      name: 'Science Fiction',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    };
    const form = createFilterBar(genreState, { genres: [{ id: 878, name: 'Science Fiction' }], onApply });

    form.elements.language.value = 'es';
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(onApply).toHaveBeenCalledWith({ ...genreState, language: 'es' });

    form.elements.genre.value = '';
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(onApply).toHaveBeenLastCalledWith({
      kind: 'language',
      language: 'es',
      name: 'Spanish',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    });
  });

  it('describes each active filter and the list without it', () => {
    const filters = activeFilters({ ...state, language: 'es' });

    expect(filters.map(({ label }) => label)).toEqual(['Spanish', '2026', 'Rated 7+']);
    expect(filters[0].next).toEqual(state);
    expect(filters[1].next).toEqual({ ...state, language: 'es', year: null });
  });

  it('clears through the caller', () => {
    const onClear = vi.fn();
    const saved = { kind: 'favorites', year: null, minRating: null, sort: 'popularity.desc' };
    const form = createFilterBar(saved, { genres: [], onApply: vi.fn(), onClear });

    form.querySelector('[data-clear-filters]').click();
    expect(onClear).toHaveBeenCalledWith(saved);
  });

  it('keeps genre and language selections as local filters for saved movies', () => {
    const onApply = vi.fn();
    const saved = {
      kind: 'favorites',
      genre: 878,
      language: 'es',
      year: 2026,
      minRating: 7,
      sort: 'rating.desc',
    };
    const form = createFilterBar(saved, { genres: [{ id: 878, name: 'Science Fiction' }], onApply, onClear: vi.fn() });

    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

    expect(onApply).toHaveBeenCalledWith(saved);
  });
});
