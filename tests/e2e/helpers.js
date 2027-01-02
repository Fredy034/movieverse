import { expect } from '@playwright/test';

const cast = [
  { id: 3, name: 'Test Actor', character: 'Captain Nova', profile_path: '/test-actor.jpg' },
  { id: 5, name: 'Second Actor', character: 'Dr. Orbit', profile_path: '/second-actor.jpg' },
  { id: 6, name: 'Third Actor', character: 'The Archivist', profile_path: '/third-actor.jpg' },
  { id: 7, name: 'Fourth Actor', character: 'Mission Control', profile_path: '/fourth-actor.jpg' },
];

const crew = [
  { id: 20, name: 'Daria Director', job: 'Director', department: 'Directing' },
  { id: 21, name: 'Wes Writer', job: 'Screenplay', department: 'Writing' },
  { id: 22, name: 'Priya Producer', job: 'Producer', department: 'Production' },
];

export const movie = {
  id: 1,
  title: 'Test Movie',
  tagline: 'The test is only the beginning.',
  overview: 'A controlled test movie about a crew crossing an uncharted part of space.',
  vote_average: 8.2,
  release_date: '2026-01-02',
  runtime: 126,
  original_language: 'en',
  status: 'Released',
  budget: 75_000_000,
  revenue: 240_000_000,
  poster_path: '/test-movie-poster.jpg',
  backdrop_path: '/test-movie-backdrop.jpg',
  genre_ids: [28, 878],
  genres: [
    { id: 28, name: 'Action' },
    { id: 878, name: 'Science Fiction' },
  ],
  production_companies: [{ id: 30, name: 'Deterministic Pictures' }],
  casts: { cast, crew },
  videos: {
    results: [{ id: 'video-1', key: 'dQw4w9WgXcQ', name: 'Official Trailer', site: 'YouTube', type: 'Trailer' }],
  },
  keywords: {
    keywords: [
      { id: 40, name: 'space' },
      { id: 41, name: 'found family' },
    ],
  },
  releases: { countries: [{ iso_3166_1: 'US', certification: 'PG-13' }] },
  external_ids: {
    facebook_id: 'testmovie',
    twitter_id: 'testmovie',
    imdb_id: 'tt0000001',
    instagram_id: 'testmovie',
  },
  homepage: 'https://example.com/test-movie',
};

export const heroMovies = [
  movie,
  {
    ...movie,
    id: 2,
    title: 'Second Feature',
    tagline: 'Every orbit has a cost.',
    release_date: '2025-06-15',
    runtime: 104,
    vote_average: 7.4,
    budget: null,
    revenue: null,
    poster_path: '/second-feature-poster.jpg',
    backdrop_path: '/second-feature-backdrop.jpg',
    videos: { results: [] },
    keywords: { keywords: [{ id: 42, name: 'orbit' }] },
  },
  {
    ...movie,
    id: 4,
    title: 'Fourth Horizon',
    tagline: 'Look beyond the map.',
    release_date: '2024-10-20',
    runtime: 98,
    vote_average: 6.9,
    original_language: 'es',
    poster_path: '/fourth-horizon-poster.jpg',
    backdrop_path: '/fourth-horizon-backdrop.jpg',
  },
];

// Shares its id with a movie, as happens in TMDb.
export const series = {
  id: 1,
  name: 'Test Series',
  tagline: 'Every season counts.',
  overview: 'A controlled test series about a station at the edge of a quiet system.',
  vote_average: 8.7,
  popularity: 50,
  first_air_date: '2021-04-05',
  original_language: 'en',
  status: 'Returning Series',
  poster_path: '/test-series-poster.jpg',
  backdrop_path: '/test-series-backdrop.jpg',
  genre_ids: [18],
  genres: [{ id: 18, name: 'Drama' }],
  created_by: [{ id: 50, name: 'Casey Creator' }],
  networks: [{ id: 60, name: 'Test Network' }],
  episode_run_time: [45],
  seasons: [
    { season_number: 0, name: 'Specials', episode_count: 2, air_date: null, poster_path: null },
    ...Array.from({ length: 10 }, (_, index) => ({
      season_number: index + 1,
      name: `Season ${index + 1}`,
      episode_count: index ? 8 : 1,
      air_date: index === 9 ? null : `${2021 + index}-04-05`,
      poster_path: '/test-season.jpg',
    })),
  ],
  aggregate_credits: { cast: [{ ...cast[0], character: undefined, roles: [{ character: 'Commander Vega' }] }] },
  videos: {
    results: [{ id: 'video-2', key: 'dQw4w9WgXcQ', name: 'Series Trailer', site: 'YouTube', type: 'Trailer' }],
  },
  keywords: { results: [{ id: 40, name: 'space' }] },
  content_ratings: { results: [{ iso_3166_1: 'US', rating: 'TV-14' }] },
  external_ids: { imdb_id: 'tt0000002' },
  homepage: null,
};

const seriesList = [
  series,
  { ...series, id: 70, name: 'Second Series', first_air_date: '2019-09-09', vote_average: 7.1 },
];

const knownFor = [
  { ...movie, id: 1, character: 'Captain Nova', popularity: 90 },
  { ...heroMovies[1], character: 'Avery Vale', popularity: 80 },
  { ...heroMovies[2], character: 'Lucia Vega', popularity: 70 },
  {
    ...movie,
    id: 8,
    title: 'The Last Signal',
    release_date: '2023-03-03',
    backdrop_path: '/last-signal-backdrop.jpg',
    character: 'Mara',
    popularity: 60,
  },
];

const personCredits = [
  ...knownFor.map((credit) => ({ ...credit, media_type: 'movie' })),
  { ...series, media_type: 'tv', character: 'Commander Vega', episode_count: 62, vote_count: 900 },
];

export const person = {
  id: 3,
  name: 'Test Actor',
  biography:
    'Test Actor built a career around precise, character-led science fiction.\nTheir stage work continues to shape every screen performance.',
  birthday: '1980-01-01',
  deathday: null,
  gender: 1,
  place_of_birth: 'Bogota, Colombia',
  profile_path: '/test-actor.jpg',
  popularity: 42.5,
  also_known_as: ['The Test Pilot'],
  known_for_department: 'Acting',
  homepage: 'https://example.com/test-actor',
  combined_credits: { cast: personCredits, crew: [] },
  external_ids: { instagram_id: 'testactor', twitter_id: 'testactor' },
};

function personFixture(id) {
  if (id === person.id) return person;
  const castMember = cast.find((candidate) => candidate.id === id);
  return {
    ...person,
    id,
    name: castMember?.name ?? `Test Person ${id}`,
    biography: `${castMember?.name ?? `Test Person ${id}`} has a deterministic preview biography.`,
    profile_path: castMember?.profile_path ?? null,
  };
}

function movieFixture(id) {
  return (
    heroMovies.find((candidate) => candidate.id === id) ?? {
      ...movie,
      id,
      title: id === 8 ? 'The Last Signal' : `Test Movie ${id}`,
      backdrop_path: id === 8 ? '/last-signal-backdrop.jpg' : movie.backdrop_path,
    }
  );
}

export async function mockTmdb(page, options = {}) {
  await page.route('https://www.youtube-nocookie.com/**', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><style>html,body{margin:0;background:#151518}</style><title>Mock video</title>',
    });
  });

  await page.route(/^https:\/\/(image\.tmdb\.org|i\.ytimg\.com)\//, async (route) => {
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9" viewBox="0 0 16 9"/>',
    });
  });

  await page.route('https://api.themoviedb.org/**', async (route) => {
    const url = new URL(route.request().url());
    if (options.fail?.(url.pathname)) {
      await route.fulfill({ status: 503, json: { status_message: 'Unavailable' } });
      return;
    }

    if (url.pathname.endsWith('/genre/movie/list')) {
      await route.fulfill({
        json: {
          genres: [
            { id: 28, name: 'Action' },
            { id: 878, name: 'Science Fiction' },
            { id: 18, name: 'Drama' },
          ],
        },
      });
      return;
    }

    if (url.pathname.endsWith('/genre/tv/list')) {
      await route.fulfill({
        json: {
          genres: [
            { id: 18, name: 'Drama' },
            { id: 10765, name: 'Sci-Fi & Fantasy' },
          ],
        },
      });
      return;
    }

    if (url.pathname.endsWith('/trending/all/week')) {
      const results = [
        ...heroMovies.map((title) => ({ ...title, media_type: 'movie' })),
        { ...series, media_type: 'tv' },
      ];
      await route.fulfill({ json: { results, total_pages: 1, total_results: results.length } });
      return;
    }

    const seriesMatch = url.pathname.match(/\/3\/tv\/(\d+)$/);
    if (seriesMatch) {
      const id = Number(seriesMatch[1]);
      await route.fulfill({ json: seriesList.find((candidate) => candidate.id === id) ?? { ...series, id } });
      return;
    }

    if (/\/3\/(search|discover)\/tv$|\/3\/tv\/|\/trending\/tv\//.test(url.pathname)) {
      await route.fulfill({ json: { results: seriesList, total_pages: 1, total_results: seriesList.length } });
      return;
    }

    if (url.pathname.endsWith('/search/person')) {
      const matches = cast.filter(({ name }) =>
        name.toLowerCase().includes(url.searchParams.get('query').toLowerCase()),
      );
      await route.fulfill({
        json: { results: matches.map((actor) => ({ ...actor, known_for_department: 'Acting', popularity: 12 })) },
      });
      return;
    }

    const keyword = movie.keywords.keywords.find(({ id }) => url.pathname.endsWith(`/keyword/${id}`));
    if (keyword) {
      await route.fulfill({ json: keyword });
      return;
    }

    const personMatch = url.pathname.match(/\/person\/(\d+)$/);
    if (personMatch) {
      await route.fulfill({ json: personFixture(Number(personMatch[1])) });
      return;
    }

    const similarMatch = url.pathname.match(/\/movie\/(\d+)\/similar$/);
    if (similarMatch) {
      const id = Number(similarMatch[1]);
      await route.fulfill({
        json: { results: heroMovies.filter((candidate) => candidate.id !== id), total_pages: 1, total_results: 2 },
      });
      return;
    }

    const movieMatch = url.pathname.match(/\/movie\/(\d+)$/);
    if (movieMatch) {
      await route.fulfill({ json: movieFixture(Number(movieMatch[1])) });
      return;
    }

    await route.fulfill({ json: { results: heroMovies, total_pages: 1, total_results: heroMovies.length } });
  });
}

export async function openPage(page, path) {
  await page.goto(path);
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
}

export function hasFinePointer(page) {
  return page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
}
