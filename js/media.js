'use strict';

/**
 * The two kinds of title, and the lists that mix them. TMDb numbers movies and series separately, so an id only
 * means something next to its type.
 */
const MEDIA = Object.freeze({
  movie: Object.freeze({ type: 'movie', one: 'movie', many: 'movies', One: 'Movie', Many: 'Movies' }),
  tv: Object.freeze({ type: 'tv', one: 'series', many: 'series', One: 'Series', Many: 'Series' }),
  all: Object.freeze({
    type: 'all',
    one: 'movie or series',
    many: 'movies and series',
    One: 'Movie or series',
    Many: 'Movies and series',
  }),
});

/** Movies are the default: only series carry a `mediaType`. */
export function mediaFor(type) {
  return MEDIA[type] ?? MEDIA.movie;
}

/** Identifies a normalized title among others of both types. */
export function titleKey({ id, mediaType = 'movie' }) {
  return `${mediaType}:${id}`;
}

/** Takes one of each in turn, so neither kind hides the other. */
export function interleave(first, second) {
  const longest = Math.max(first.length, second.length);
  return Array.from({ length: longest }, (_, index) => [first[index], second[index]])
    .flat()
    .filter(Boolean);
}
