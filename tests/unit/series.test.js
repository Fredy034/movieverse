import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createTmdbClient } from '../../js/api.js';
import { createMovieCard } from '../../js/components/movie-card.js';
import { renderError } from '../../js/components/view-state.js';
import { toggleFavorite } from '../../js/favorites.js';
import { normalizeMovieSummary, normalizeTv, normalizeTvCollection, normalizeTvSummary } from '../../js/normalizers.js';
import { renderCatalogue } from '../../js/pages/catalogue.js';
import { renderTitleDetail } from '../../js/pages/title-detail.js';
import { keywordUrl, listUrl, mediaTypeOf, readListState, searchUrl, tvUrl } from '../../js/url-state.js';
import '../../js/components/register.js';

const show = { id: 7, name: 'Dark', first_air_date: '2017-12-01', vote_average: 8.4, genre_ids: [18] };

function runtime(path, client) {
  const result = {
    url: new URL(path, 'https://example.test/'),
    client,
    content: document.createElement('article'),
    storage: localStorage,
    navigate: vi.fn(),
    setMetadata: vi.fn(),
    loadGenres: vi.fn(async () => ({ genres: [{ id: 18, name: 'Drama' }] })),
    loadTvPreview: vi.fn(),
  };
  document.body.replaceChildren(result.content);
  return result;
}

beforeEach(() => localStorage.clear());

describe('series data', () => {
  it('requests the series endpoints', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    const client = createTmdbClient({ apiKey: 'key', fetchImpl });
    await Promise.all([client.getTvGenres(), client.searchTv('dark'), client.discoverTv(), client.getTv(7)]);
    await client.getRecommendedTv(7);
    expect(fetchImpl.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
      '/3/genre/tv/list',
      '/3/search/tv',
      '/3/discover/tv',
      '/3/tv/7',
      '/3/tv/7/recommendations',
    ]);
  });

  it('gives a series the same fields as a movie', () => {
    const series = normalizeTvSummary(show);
    expect(series).toMatchObject({ id: 7, title: 'Dark', releaseYear: '2017', mediaType: 'tv' });
    const shared = Object.keys(normalizeMovieSummary({})).filter((key) => key !== 'runtime');
    expect(Object.keys(series)).toEqual(expect.arrayContaining(shared));
  });

  it('survives an empty response and leaves the specials out of the seasons', () => {
    expect(normalizeTv({})).toMatchObject({
      title: 'Unknown title',
      seasons: [],
      cast: [],
      certification: 'Not rated',
    });
    expect(normalizeTvCollection({ results: [show, {}] })).toHaveLength(1);
    const { seasons, cast } = normalizeTv({
      seasons: [null, { season_number: 0, name: 'Specials' }, { season_number: 1, episode_count: 10 }],
      aggregate_credits: { cast: [{ id: 1, roles: [{ character: 'Jonas' }, { character: 'Adam' }, {}] }] },
    });
    expect(seasons).toMatchObject([{ name: 'Season 1', episodes: 10, airDateLabel: 'Air date unavailable' }]);
    expect(cast[0].character).toBe('Jonas, Adam');
  });

  it('reads and writes the addresses of its own pages', () => {
    expect(tvUrl(7)).toBe('./tv-detail.html?id=7');
    expect(() => tvUrl('x')).toThrow('Series ID');
    expect(searchUrl('dark')).toBe('./all-list.html?query=dark');
    expect(keywordUrl(4, 'time', 'tv')).toBe('./tv-list.html?keyword=4&name=time');
    const url = './tv-list.html?genre=18&name=Drama&language=de&year=2017&rating=8&sort=title.asc';
    expect(listUrl(readListState(url), 'tv')).toBe(url);
    expect(mediaTypeOf('https://example.test/MovieVerse/tv-detail?id=1')).toBe('tv');
    expect(mediaTypeOf('https://example.test/detail.html?id=1')).toBe('movie');
  });
});

describe('series pages', () => {
  it('discovers with the parameters TMDb uses for series', async () => {
    const discoverTv = vi.fn(async () => ({ results: [show], total_pages: 1, total_results: 1 }));
    const page = runtime('/tv-list.html?genre=18&name=Fake&year=2017&sort=release.desc', { discoverTv });
    await renderCatalogue(page);
    expect(discoverTv).toHaveBeenCalledWith(
      { with_genres: 18, first_air_date_year: 2017, sort_by: 'first_air_date.desc' },
      1,
    );
    expect(page.content.querySelector('h1').textContent).toBe('Drama series');
    expect(page.content.querySelector('.movie-card__link').getAttribute('href')).toBe('./tv-detail.html?id=7');
    expect(page.content.querySelector('form').getAttribute('aria-label')).toBe('Series filters');
    expect(page.content.querySelector('.media-tabs')).toBeNull();
  });

  it('links a search to the same search for movies, without its filters', async () => {
    const searchTv = vi.fn(async () => ({ results: [show], total_pages: 1, total_results: 1 }));
    const page = runtime('/tv-list.html?query=dark&genre=18&year=2017', { searchTv });
    await renderCatalogue(page);
    expect(searchTv).toHaveBeenCalledWith('dark', 1, { first_air_date_year: 2017 });
    const tabs = [...page.content.querySelectorAll('.media-tabs a')];
    expect(tabs.map((tab) => [tab.getAttribute('href'), tab.getAttribute('aria-current')])).toEqual([
      ['./all-list.html?query=dark', null],
      ['./movie-list.html?query=dark', null],
      ['./tv-list.html?query=dark', 'page'],
    ]);
  });

  it('ignores a movie with the same id when it stops being saved', async () => {
    toggleFavorite(localStorage, 7);
    toggleFavorite(localStorage, 7, 'tv');
    const page = runtime('/tv-list.html?view=favorites', { getTv: async () => show });
    await renderCatalogue(page);
    const save = page.content.querySelector('.save-btn');
    toggleFavorite(localStorage, 7);
    expect(save.isConnected).toBe(true);
    expect(save.getAttribute('aria-pressed')).toBe('true');
    save.click();
    expect(page.content.querySelector('.movie-card')).toBeNull();
    expect(page.content.textContent).toContain('Your list is ready for its first series');
  });

  it('shows the details even when everything optional is missing', async () => {
    const page = runtime('/tv-detail.html?id=7', { getTv: async () => show, getRecommendedTv: async () => ({}) });
    await renderTitleDetail(page);
    expect(page.content.querySelector('h1').textContent).toBe('Dark');
    expect(page.content.textContent).toContain('No season information available.');
    expect(page.content.textContent).toContain('No similar series available.');
    expect(page.setMetadata).toHaveBeenCalledWith(expect.objectContaining({ path: '/tv-detail.html?id=7' }));
  });

  it('explains a broken link and a missing series, and leads back to series', async () => {
    const page = runtime('/tv-detail.html?id=x', {});
    await renderTitleDetail(page);
    expect(page.content.querySelector('h1').textContent).toBe('This link doesn’t point to a valid series');
    expect(page.content.querySelector('a').getAttribute('href')).toBe('./tv-list.html');
    const missing = renderError({ error: { status: 404 }, subject: 'series', mediaType: 'tv' });
    expect(missing.querySelector('h2').textContent).toBe('We couldn’t find this series');
  });

  it('keeps the save buttons of a movie and a series with the same id apart', () => {
    const movieCard = createMovieCard(normalizeMovieSummary({ id: 7, title: 'Seven' }));
    const seriesCard = createMovieCard(normalizeTvSummary(show));
    document.body.replaceChildren(movieCard, seriesCard);
    toggleFavorite(localStorage, 7, 'tv');
    const pressed = (card) => card.querySelector('.save-btn').getAttribute('aria-pressed');
    expect([pressed(movieCard), pressed(seriesCard)]).toEqual(['false', 'true']);
  });
});
