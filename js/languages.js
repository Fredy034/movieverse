'use strict';

export const MOVIE_LANGUAGES = Object.freeze([
  ['en', 'English'],
  ['es', 'Spanish'],
  ['fr', 'French'],
  ['de', 'German'],
  ['it', 'Italian'],
  ['pt', 'Portuguese'],
  ['ja', 'Japanese'],
  ['zh', 'Chinese'],
  ['ru', 'Russian'],
]);

export function findMovieLanguage(value) {
  const code = String(value ?? '')
    .trim()
    .toLowerCase();
  return MOVIE_LANGUAGES.find(([languageCode]) => languageCode === code) ?? null;
}
