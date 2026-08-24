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
});
