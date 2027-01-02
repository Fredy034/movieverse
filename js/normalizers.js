'use strict';

import { LOCAL_IMAGE_FALLBACK, TMDB_IMAGE_ORIGIN } from './config.js';
import { titleKey } from './media.js';

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function text(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateFields(value, unavailableLabel) {
  const date = validDate(value);
  return date
    ? { date: value, label: DATE_FORMATTER.format(date), year: String(date.getUTCFullYear()) }
    : { date: null, label: unavailableLabel, year: 'Unknown year' };
}

function ratingFields(value) {
  if (value === null || value === undefined || value === '') return { rating: null, ratingLabel: 'Not rated' };
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return { rating: null, ratingLabel: 'Not rated' };
  const rating = Math.min(10, Math.max(0, numeric));
  return { rating, ratingLabel: rating.toFixed(1) };
}

function popularity(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function runtime(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

function imageUrl(path, size = 'w500', fallback = LOCAL_IMAGE_FALLBACK) {
  return typeof path === 'string' && /^\/[A-Za-z0-9._/-]+$/.test(path)
    ? `${TMDB_IMAGE_ORIGIN}/${size}${path}`
    : fallback;
}

const POSTER_SIZES = [
  ['w185', 185],
  ['w342', 342],
  ['w500', 500],
];
const PROFILE_SIZES = [
  ['w185', 185],
  ['h632', 421],
];
const BACKDROP_SIZES = [
  ['w300', 300],
  ['w780', 780],
  ['w1280', 1280],
];

function imageSet(path, sizes) {
  if (!imageUrl(path, 'w500', null)) return null;
  return sizes.map(([size, width]) => `${imageUrl(path, size)} ${width}w`).join(', ');
}

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function positiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function summaryFields(title, { name, date, dateUnavailable }) {
  const release = dateFields(date, dateUnavailable);
  return {
    id: positiveId(title.id),
    title: text(name, 'Unknown title'),
    ...ratingFields(title.vote_average),
    popularity: popularity(title.popularity),
    releaseDate: release.date,
    releaseDateLabel: release.label,
    releaseYear: release.year,
    posterUrl: imageUrl(title.poster_path),
    posterSet: imageSet(title.poster_path, POSTER_SIZES),
    backdropUrl: imageUrl(title.backdrop_path, 'w1280', imageUrl(title.poster_path, 'w780')),
    backdropSet: imageSet(title.backdrop_path, BACKDROP_SIZES),
    overview: text(title.overview, 'Overview unavailable.'),
    genreIds: array(title.genre_ids).map(positiveId).filter(Boolean),
    originalLanguage: text(title.original_language, 'Language unavailable'),
  };
}

function genreFields(genres) {
  return array(genres)
    .filter((genre) => genre && positiveId(genre.id))
    .map((genre) => ({ id: positiveId(genre.id), name: text(genre.name, 'Unknown genre') }));
}

function uniqueNames(values) {
  return [
    ...new Set(
      array(values)
        .map((value) => text(value?.name, ''))
        .filter(Boolean),
    ),
  ];
}

export function normalizeMovieSummary(movie = {}) {
  return {
    ...summaryFields(movie, {
      name: movie.title,
      date: movie.release_date,
      dateUnavailable: 'Release date unavailable',
    }),
    runtime: runtime(movie.runtime),
  };
}

export function normalizeMovie(movie = {}) {
  const summary = normalizeMovieSummary(movie);
  const crew = array(movie.casts?.crew).filter(Boolean);
  return {
    ...summary,
    tagline: text(movie.tagline, ''),
    genres: genreFields(movie.genres),
    cast: array(movie.casts?.cast).filter(Boolean),
    crew,
    directors: uniqueNames(crew.filter((person) => person.job === 'Director')),
    writers: uniqueNames(
      crew.filter((person) => person.department === 'Writing' || ['Writer', 'Screenplay'].includes(person.job)),
    ),
    productionCompanies: uniqueNames(movie.production_companies),
    videos: array(movie.videos?.results).filter(Boolean),
    keywords: array(movie.keywords?.keywords ?? movie.keywords?.results).filter(Boolean),
    homepage: httpsUrl(movie.homepage),
    externalIds: movie.external_ids && typeof movie.external_ids === 'object' ? movie.external_ids : {},
    certification: text(
      array(movie.releases?.countries).find((country) => country?.iso_3166_1 === 'US')?.certification ??
        array(movie.releases?.countries)[0]?.certification,
      'Not rated',
    ),
    status: text(movie.status, 'Status unavailable'),
    budget: Number.isFinite(Number(movie.budget)) ? Number(movie.budget) : 0,
    revenue: Number.isFinite(Number(movie.revenue)) ? Number(movie.revenue) : 0,
  };
}

export function normalizeMovieCollection(payload) {
  return array(payload?.results)
    .map(normalizeMovieSummary)
    .filter((movie) => movie.id);
}

/** Series share the fields of movies, so the same cards, filters and sorting work for both. */
export function normalizeTvSummary(series = {}) {
  return {
    ...summaryFields(series, {
      name: series.name,
      date: series.first_air_date,
      dateUnavailable: 'First air date unavailable',
    }),
    mediaType: 'tv',
  };
}

function normalizeSeason(season) {
  const number = Number(season.season_number);
  return {
    name: text(season.name, `Season ${number}`),
    episodes: Number(season.episode_count) || 0,
    airDateLabel: dateFields(season.air_date, 'Air date unavailable').label,
    posterUrl: imageUrl(season.poster_path),
    posterSet: imageSet(season.poster_path, POSTER_SIZES),
  };
}

export function normalizeTv(series = {}) {
  const ratings = array(series.content_ratings?.results);
  return {
    ...normalizeTvSummary(series),
    tagline: text(series.tagline, ''),
    genres: genreFields(series.genres),
    cast: array(series.aggregate_credits?.cast)
      .filter(Boolean)
      .map((person) => ({
        ...person,
        character: uniqueNames(array(person.roles).map((role) => ({ name: role?.character }))).join(', '),
      })),
    creators: uniqueNames(series.created_by),
    networks: uniqueNames(series.networks),
    productionCompanies: uniqueNames(series.production_companies),
    // Season 0 holds the specials, which TMDb does not count as a season either.
    seasons: array(series.seasons)
      .filter((season) => positiveId(season?.season_number))
      .map(normalizeSeason),
    episodeRuntime: runtime(array(series.episode_run_time)[0]),
    videos: array(series.videos?.results).filter(Boolean),
    keywords: array(series.keywords?.results).filter(Boolean),
    homepage: httpsUrl(series.homepage),
    externalIds: series.external_ids && typeof series.external_ids === 'object' ? series.external_ids : {},
    certification: text((ratings.find((rating) => rating?.iso_3166_1 === 'US') ?? ratings[0])?.rating, 'Not rated'),
    status: text(series.status, 'Status unavailable'),
  };
}

export function normalizeTvCollection(payload) {
  return array(payload?.results)
    .map(normalizeTvSummary)
    .filter((series) => series.id);
}

/** A list with both kinds of title. TMDb also puts people in some of them. */
export function normalizeMixedCollection(payload) {
  return array(payload?.results)
    .filter((title) => title?.media_type !== 'person')
    .map((title) => (title?.media_type === 'tv' ? normalizeTvSummary(title) : normalizeMovieSummary(title)))
    .filter((title) => title.id);
}

const TALK_AND_NEWS = [10763, 10767];
const GUEST_EPISODES = 10;

/** Interviews and award shows, which TMDb lists as credits. Someone with many episodes is part of the show. */
function isGuestAsSelf({ media_type: type, character, genre_ids: genres, episode_count: episodes }) {
  if (type !== 'tv' || Number(episodes) >= GUEST_EPISODES) return false;
  return (
    /^(self|himself|herself|themselves)\b/i.test(character ?? '') ||
    array(genres).some((id) => TALK_AND_NEWS.includes(id))
  );
}

/** One credit per title: TMDb repeats a series for each character the person played in it. */
function actingCredits(cast) {
  const credits = new Map();
  for (const raw of array(cast)) {
    if (!raw || isGuestAsSelf(raw)) continue;
    const series = raw.media_type === 'tv';
    const title = series ? normalizeTvSummary(raw) : normalizeMovieSummary(raw);
    if (!title.id || !text(series ? raw.name : raw.title, '')) continue;
    const key = titleKey(title);
    const known = credits.get(key);
    const character = text(raw.character, '');
    const episodes = series ? Number(raw.episode_count) || 0 : 0;
    // A series is listed in the year the person joined it, not in the year it started.
    const date = validDate(series ? raw.first_credit_air_date : null) ? raw.first_credit_air_date : title.releaseDate;
    if (!known) {
      credits.set(key, {
        ...title,
        characters: character ? [character] : [],
        episodes,
        creditDate: date,
        votes: Number(raw.vote_count) || 0,
        order: Number(raw.order) || 0,
      });
      continue;
    }
    if (character && !known.characters.includes(character)) known.characters.push(character);
    known.episodes += episodes;
    if (date && (!known.creditDate || date < known.creditDate)) known.creditDate = date;
  }
  return [...credits.values()].map(({ characters, ...credit }) => ({ ...credit, character: characters.join(', ') }));
}

export function normalizeActor(actor = {}) {
  const birthday = dateFields(actor.birthday, 'Birthday unavailable');
  const deathday = dateFields(actor.deathday, '');
  const socialLinks = [];
  const external = actor.external_ids && typeof actor.external_ids === 'object' ? actor.external_ids : {};
  if (external.instagram_id)
    socialLinks.push({
      label: 'Instagram',
      url: `https://www.instagram.com/${encodeURIComponent(external.instagram_id)}/`,
    });
  if (external.twitter_id)
    socialLinks.push({ label: 'X', url: `https://x.com/${encodeURIComponent(external.twitter_id)}` });
  if (external.facebook_id)
    socialLinks.push({
      label: 'Facebook',
      url: `https://www.facebook.com/${encodeURIComponent(external.facebook_id)}`,
    });

  return {
    id: positiveId(actor.id),
    name: text(actor.name, 'Unknown person'),
    biography: text(actor.biography, 'Biography unavailable.'),
    birthday: birthday.date,
    birthdayLabel: birthday.label,
    deathday: deathday.date,
    deathdayLabel: deathday.label,
    gender: { 1: 'Female', 2: 'Male', 3: 'Non-binary' }[actor.gender] ?? 'Unknown',
    placeOfBirth: text(actor.place_of_birth, 'Place of birth unavailable'),
    profileUrl: imageUrl(actor.profile_path),
    ...ratingFields(actor.popularity),
    popularityLabel: Number.isFinite(Number(actor.popularity)) ? Number(actor.popularity).toFixed(1) : 'Unavailable',
    aliases: array(actor.also_known_as).filter((alias) => typeof alias === 'string' && alias.trim()),
    knownFor: text(actor.known_for_department, 'Department unavailable'),
    profileSet: imageSet(actor.profile_path, PROFILE_SIZES),
    cast: actingCredits(actor.combined_credits?.cast),
    homepage: httpsUrl(actor.homepage),
    socialLinks,
  };
}
