import { describe, expect, it, vi } from 'vitest';

import { createFilterBar } from '../../js/components/filter-bar.js';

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
    expect(form.querySelector('.filter-context').textContent).toBe('Movies');
    expect([...form.querySelectorAll('.filter-control > span')].map((label) => label.textContent)).toEqual([
      'Genre',
      'Language',
      'Release year',
      'Rating',
      'Sort',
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

  it('maps genre and language selections to their canonical list states', () => {
    const onApply = vi.fn();
    const form = createFilterBar(state, {
      genres: [{ id: 878, name: 'Science Fiction' }],
      onApply,
      onClear: vi.fn(),
    });

    form.elements.genre.value = '878';
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(onApply).toHaveBeenLastCalledWith({
      kind: 'genre',
      genre: 878,
      name: 'Science Fiction',
      year: 2026,
      minRating: 7,
      sort: 'rating.desc',
    });

    form.elements.genre.value = '';
    form.elements.language.value = 'es';
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(onApply).toHaveBeenLastCalledWith({
      kind: 'language',
      language: 'es',
      name: 'Spanish',
      year: 2026,
      minRating: 7,
      sort: 'rating.desc',
    });
  });

  it('offers every canonical sidebar language and applies its canonical label', () => {
    const onApply = vi.fn();
    const form = createFilterBar(state, { genres: [], onApply, onClear: vi.fn() });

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

  it('switches an existing genre route to language instead of silently keeping the genre', () => {
    const onApply = vi.fn();
    const genreState = {
      kind: 'genre',
      genre: 878,
      name: 'Science Fiction',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    };
    const form = createFilterBar(genreState, {
      genres: [{ id: 878, name: 'Science Fiction' }],
      onApply,
      onClear: vi.fn(),
    });

    form.elements.language.value = 'es';
    form.elements.language.dispatchEvent(new Event('change', { bubbles: true }));
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

    expect(form.elements.genre.value).toBe('');
    expect(onApply).toHaveBeenCalledWith({
      kind: 'language',
      language: 'es',
      name: 'Spanish',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    });
  });

  it('clears through the caller and identifies the saved context', () => {
    const onClear = vi.fn();
    const saved = { kind: 'favorites', year: null, minRating: null, sort: 'popularity.desc' };
    const form = createFilterBar(saved, { genres: [], onApply: vi.fn(), onClear });

    expect(form.querySelector('.filter-context').textContent).toBe('Saved');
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
