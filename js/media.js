'use strict';

/** The two kinds of title. TMDb numbers them separately, so an id only means something next to its type. */
const MEDIA = Object.freeze({
  movie: Object.freeze({ type: 'movie', one: 'movie', many: 'movies', One: 'Movie', Many: 'Movies' }),
  tv: Object.freeze({ type: 'tv', one: 'series', many: 'series', One: 'Series', Many: 'Series' }),
});

/** Movies are the default: only series carry a `mediaType`. */
export function mediaFor(type) {
  return type === 'tv' ? MEDIA.tv : MEDIA.movie;
}
