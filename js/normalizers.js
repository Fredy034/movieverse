'use strict';

import { LOCAL_IMAGE_FALLBACK, TMDB_IMAGE_ORIGIN } from './config.js';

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

export function normalizeMovieSummary(movie = {}) {
  const release = dateFields(movie.release_date, 'Release date unavailable');
  const posterUrl = imageUrl(movie.poster_path);
  const backdropFallbackUrl = imageUrl(movie.poster_path, 'w780');
  return {
    id: positiveId(movie.id),
    title: text(movie.title, 'Unknown title'),
    ...ratingFields(movie.vote_average),
    popularity: popularity(movie.popularity),
    runtime: runtime(movie.runtime),
    releaseDate: release.date,
    releaseDateLabel: release.label,
    releaseYear: release.year,
    posterUrl,
    posterSet: imageSet(movie.poster_path, POSTER_SIZES),
    backdropUrl: imageUrl(movie.backdrop_path, 'w1280', backdropFallbackUrl),
    backdropSet: imageSet(movie.backdrop_path, BACKDROP_SIZES),
    overview: text(movie.overview, 'Overview unavailable.'),
    genreIds: array(movie.genre_ids).map(positiveId).filter(Boolean),
    originalLanguage: text(movie.original_language, 'Language unavailable'),
  };
}

export function normalizeMovie(movie = {}) {
  const summary = normalizeMovieSummary(movie);
  const genreObjects = array(movie.genres).filter((genre) => genre && positiveId(genre.id));
  const crew = array(movie.casts?.crew).filter(Boolean);
  const uniqueNames = (values) => [...new Set(values.filter(Boolean))];
  return {
    ...summary,
    tagline: text(movie.tagline, ''),
    genres: genreObjects.map((genre) => ({ id: positiveId(genre.id), name: text(genre.name, 'Unknown genre') })),
    cast: array(movie.casts?.cast).filter(Boolean),
    crew,
    directors: uniqueNames(crew.filter((person) => person.job === 'Director').map((person) => person.name)),
    writers: uniqueNames(
      crew
        .filter((person) => person.department === 'Writing' || ['Writer', 'Screenplay'].includes(person.job))
        .map((person) => person.name),
    ),
    productionCompanies: uniqueNames(
      array(movie.production_companies)
        .map((company) => text(company?.name, ''))
        .filter(Boolean),
    ),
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
    cast: array(actor.movie_credits?.cast).filter(Boolean),
    crew: array(actor.movie_credits?.crew).filter(Boolean),
    homepage: httpsUrl(actor.homepage),
    socialLinks,
  };
}
