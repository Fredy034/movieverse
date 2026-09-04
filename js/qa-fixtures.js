'use strict';

import { TmdbError } from './api.js';

const QA_FIXTURE_MODES = new Set(['ready', 'loading', 'error', 'no-results']);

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

const movie = {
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
  external_ids: { imdb_id: 'tt0000001', instagram_id: 'testmovie' },
  homepage: 'https://example.com/test-movie',
};

const heroMovies = [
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

const person = {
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
  movie_credits: { cast: knownFor, crew: [] },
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

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function maybeDelay(mode, url) {
  if (mode !== 'loading') return Promise.resolve();
  const delayMs = Number(url.searchParams.get('qaDelayMs') ?? '2500');
  return wait(Number.isFinite(delayMs) && delayMs > 0 ? delayMs : 2500);
}

function maybeReject(mode) {
  if (mode !== 'error') return;
  throw new TmdbError('http', 'TMDb request failed with status 503.', { status: 503 });
}

function listPayload(results) {
  return { results, total_pages: 1, total_results: results.length };
}

export function createQaTmdbClient(url) {
  const mode = url.searchParams.get('qaFixture');
  if (!QA_FIXTURE_MODES.has(mode)) return null;

  async function respond(factory) {
    await maybeDelay(mode, url);
    maybeReject(mode);
    return factory();
  }

  return {
    request: (path) =>
      respond(() => {
        if (path === '/genre/movie/list')
          return {
            genres: [
              { id: 28, name: 'Action' },
              { id: 878, name: 'Science Fiction' },
            ],
          };
        return listPayload(heroMovies);
      }),
    getGenres: () =>
      respond(() => ({
        genres: [
          { id: 28, name: 'Action' },
          { id: 878, name: 'Science Fiction' },
          { id: 18, name: 'Drama' },
        ],
      })),
    getPopularMovies: () => respond(() => listPayload(mode === 'no-results' ? [] : heroMovies)),
    getHomeCollection: () => respond(() => listPayload(mode === 'no-results' ? [] : [movie])),
    searchMovies: () => respond(() => listPayload(mode === 'no-results' ? [] : heroMovies)),
    discoverMovies: () => respond(() => listPayload(mode === 'no-results' ? [] : heroMovies)),
    getMovie: (id) => respond(() => movieFixture(Number(id))),
    getSimilarMovies: (id) => respond(() => listPayload(heroMovies.filter((candidate) => candidate.id !== Number(id)))),
    getPerson: (id) => respond(() => personFixture(Number(id))),
  };
}
