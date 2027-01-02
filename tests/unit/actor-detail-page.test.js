import { describe, expect, it, vi } from 'vitest';

import actorNullable from '../fixtures/actor-nullable.json';
import { calculateAge, lifeFacts, renderActorDetail } from '../../js/pages/actor-detail.js';

function runtime(url, client) {
  return {
    url: new URL(url),
    client,
    content: document.createElement('article'),
    storage: localStorage,
    navigate: vi.fn(),
    loadGenres: vi.fn(),
    loadMoviePreview: vi.fn(),
    setMetadata: vi.fn(),
  };
}

describe('actor detail page', () => {
  it('calculates age using the full birth date', () => {
    expect(calculateAge('2000-12-31', new Date('2026-08-23T00:00:00Z'))).toBe(25);
    expect(calculateAge(null, new Date())).toBeNull();
  });

  it('gives the age at death, not the age today', () => {
    const life = {
      birthday: '1967-07-23',
      birthdayLabel: 'Jul 23, 1967',
      deathday: '2014-02-02',
      deathdayLabel: 'Feb 2, 2014',
    };
    expect(lifeFacts(life)).toEqual([
      ['Born', 'Jul 23, 1967'],
      ['Died', 'Feb 2, 2014 (aged 46)'],
    ]);
    expect(lifeFacts({ ...life, deathday: null }, new Date('2026-01-01T00:00:00Z'))).toEqual([
      ['Born', 'Jul 23, 1967 (58 years old)'],
    ]);
  });

  it('names the profession of people who are not actors', async () => {
    const page = runtime('https://movieverse.test/actor-detail.html?id=3', {
      getPerson: async () => ({ id: 3, name: 'Director', known_for_department: 'Directing' }),
    });
    await renderActorDetail(page);
    expect(page.content.querySelector('.eyebrow').textContent).toBe('Director');
  });

  it('rejects an invalid actor id before fetching', async () => {
    const client = { getPerson: vi.fn() };
    const page = runtime('https://movieverse.test/actor-detail.html', client);
    await renderActorDetail(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('valid person');
    expect(client.getPerson).not.toHaveBeenCalled();
  });

  it('renders nullable actor data and an accessible empty credits table', async () => {
    const page = runtime('https://movieverse.test/actor-detail.html?id=3', {
      getPerson: async () => actorNullable,
      getGenres: async () => ({ genres: [] }),
    });
    await renderActorDetail(page);
    expect(page.content.querySelector('h1').textContent).toBe('Unknown person');
    expect(page.content.textContent).toContain('Biography unavailable.');
    expect(page.content.textContent).toContain('No acting credits available.');
    expect(page.setMetadata).toHaveBeenCalledWith(expect.objectContaining({ title: 'Unknown person' }));
  });

  it('links acting credits through canonical movie URLs', async () => {
    const page = runtime('https://movieverse.test/actor-detail.html?id=3', {
      getPerson: async () => ({
        id: 3,
        name: 'Actor',
        movie_credits: { cast: [{ id: 1, title: 'Movie', release_date: '2026-01-01', character: 'Hero' }] },
      }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderActorDetail(page);
    expect(page.content.querySelector('a[href="./detail.html?id=1"]').textContent).toBe('Movie');
    expect(page.content.querySelector('.credits-timeline table')).toBeNull();
  });

  it('groups acting credits chronologically and renders each role after its linked title', async () => {
    const page = runtime('https://movieverse.test/actor-detail.html?id=3', {
      getPerson: async () => ({
        id: 3,
        name: 'Actor',
        movie_credits: {
          cast: [
            { id: 1, title: 'Older', release_date: '2024-01-01', character: 'Old role' },
            { id: 2, title: 'Upcoming', release_date: '', character: 'Future role' },
            { id: 3, title: 'Newest', release_date: '2026-01-01', character: 'New role' },
          ],
        },
      }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderActorDetail(page);
    const groups = [...page.content.querySelectorAll('.credits-timeline [data-year]')];
    expect(groups.map((group) => group.dataset.year)).toEqual(['Soon', '2026', '2024']);
    expect(groups[1].querySelector('.movie-title').getAttribute('href')).toBe('./detail.html?id=3');
    expect(groups[1].querySelector('.credit-entry').textContent).toContain('as New role');
    expect(groups[1].querySelector('.credit-entry__marker')).not.toBeNull();
    expect(page.content.querySelector('.credits-timeline h2').textContent).toBe('Acting credits');
  });

  it('renders the approved editorial profile hierarchy', async () => {
    const page = runtime('https://movieverse.test/actor-detail.html?id=3', {
      getPerson: async () => ({
        id: 3,
        name: 'Actor',
        birthday: '2000-01-01',
        known_for_department: 'Acting',
        popularity: 18.9,
        place_of_birth: 'London, UK',
        also_known_as: ['Stage Name'],
        biography: 'First paragraph.\nSecond paragraph.',
        external_ids: { instagram_id: 'actor' },
        movie_credits: {
          cast: [
            { id: 1, title: 'Known Movie', release_date: '2026-01-01', character: 'Hero', popularity: 10 },
            { id: 2, title: 'Second Movie', release_date: '2025-01-01', character: 'Pilot', popularity: 9 },
            { id: 3, title: 'Third Movie', release_date: '2024-01-01', character: 'Guide', popularity: 8 },
            { id: 4, title: 'Fourth Movie', release_date: '2023-01-01', character: 'Captain', popularity: 7 },
            { id: 5, title: 'Fifth Movie', release_date: '2022-01-01', character: 'Writer', popularity: 6 },
          ],
        },
      }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderActorDetail(page);
    expect(page.content.querySelector('.actor-profile > .actor-portrait')).not.toBeNull();
    expect(page.content.querySelector('.actor-profile > .actor-biography')).not.toBeNull();
    expect(page.content.querySelector('.actor-profile > .personal-details')).not.toBeNull();
    expect(page.content.querySelector('.actor-intro h1').textContent).toBe('Actor');
    expect(page.content.querySelectorAll('.biography-copy p')).toHaveLength(2);
    expect(page.content.querySelector('.social-links svg[data-icon="instagram"]')).not.toBeNull();
    expect(page.content.querySelector('.personal-details').textContent).toContain('TMDB popularity');
    expect(page.content.querySelectorAll('.known-for .movie-card[data-variant="landscape"]')).toHaveLength(4);
    expect(page.content.querySelector('.credits-timeline [data-year="2026"]')).not.toBeNull();
  });

  it('keeps the Known For heading outside its card rail and expands the full biography on request', async () => {
    const page = runtime('https://movieverse.test/actor-detail.html?id=3', {
      getPerson: async () => ({
        id: 3,
        name: 'Actor',
        biography: `${'First paragraph. '.repeat(60)}\nSecond paragraph.`,
        movie_credits: {
          cast: [
            { id: 1, title: 'Known Movie', release_date: '2026-01-01', popularity: 10 },
            { id: 2, title: 'Second Movie', release_date: '2025-01-01', popularity: 9 },
          ],
        },
      }),
      getGenres: async () => ({ genres: [] }),
    });

    await renderActorDetail(page);

    const knownFor = page.content.querySelector('.known-for-section');
    expect(knownFor.querySelector(':scope > h2').textContent).toBe('Known for');
    expect(page.content.querySelector('.known-for > .title-large')).toBeNull();
    expect(knownFor.querySelector(':scope > .known-for .movie-card')).not.toBeNull();

    const biography = page.content.querySelector('.biography-copy');
    const disclosure = page.content.querySelector('.biography-disclosure');
    expect(disclosure.getAttribute('aria-expanded')).toBe('false');
    expect(biography.dataset.collapsed).toBe('true');
    disclosure.click();
    expect(disclosure.getAttribute('aria-expanded')).toBe('true');
    expect(biography.dataset.collapsed).toBe('false');
    expect(biography.textContent).toContain('Second paragraph.');
  });

  it('keeps the profile panes addressable while the biography owns its scroll region', async () => {
    const page = runtime('https://movieverse.test/actor-detail.html?id=3', {
      getPerson: async () => ({
        id: 3,
        name: 'Actor',
        biography: 'First paragraph.',
        movie_credits: { cast: [{ id: 1, title: 'Known Movie', release_date: '2026-01-01' }] },
      }),
      getGenres: async () => ({ genres: [] }),
    });

    await renderActorDetail(page);

    expect(page.content.querySelector('.actor-profile > .actor-portrait')).not.toBeNull();
    expect(page.content.querySelector('.actor-profile > .personal-details')).not.toBeNull();
    expect(page.content.querySelector('.actor-profile .biography-copy')).not.toBeNull();
    expect(page.content.querySelector('.known-for-section')).not.toBeNull();
    expect(
      page.content.querySelector('.known-for-section').previousElementSibling.classList.contains('actor-profile'),
    ).toBe(true);
  });
});
