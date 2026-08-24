import { describe, expect, it, vi } from 'vitest';

import actorNullable from '../fixtures/actor-nullable.json';
import { calculateAge, renderActorDetail } from '../../js/pages/actor-detail.js';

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

describe('actor detail page', () => {
  it('calculates age using the full birth date', () => {
    expect(calculateAge('2000-12-31', new Date('2026-08-23T00:00:00Z'))).toBe(25);
    expect(calculateAge(null, new Date())).toBeNull();
  });

  it('rejects an invalid actor id before fetching', async () => {
    const client = { getPerson: vi.fn() };
    const page = runtime('https://movieverse.test/actor-detail.html', client);
    await renderActorDetail(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('valid actor');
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
    expect(page.content.querySelector('th[scope="col"]')).not.toBeNull();
  });

  it('groups acting credits by descending year and renders roles below linked titles', async () => {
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
    const groups = [...page.content.querySelectorAll('.credit-group')];
    expect(groups.map((group) => group.dataset.year)).toEqual(['Soon', '2026', '2024']);
    expect(groups[1].querySelector('.movie-title').getAttribute('href')).toBe('./detail.html?id=3');
    expect(groups[1].querySelector('.character').textContent).toContain('as New role');
    expect(page.content.querySelector('.credits-list h2').textContent).toBe('Acting Credits');
  });

  it('restores the actor profile layout and known-for movie rail', async () => {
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
          cast: [{ id: 1, title: 'Known Movie', release_date: '2026-01-01', character: 'Hero', popularity: 10 }],
        },
      }),
      getGenres: async () => ({ genres: [] }),
    });
    await renderActorDetail(page);
    expect(page.content.querySelector('.actor-detail > .actor-box')).not.toBeNull();
    expect(page.content.querySelector('.actor-detail > .detail-box .actor-title h1').textContent).toBe('Actor');
    expect(page.content.querySelector('.detail-list').textContent).toContain('Known For');
    expect(page.content.querySelector('.biography').querySelectorAll('p')).toHaveLength(2);
    expect(page.content.querySelector('.social-links i.fa-instagram')).not.toBeNull();
    expect(page.content.querySelector('.rating-star').textContent).toBe('star');
    expect(page.content.querySelector('.movie-list .slider-list .movie-card')).not.toBeNull();
  });
});
