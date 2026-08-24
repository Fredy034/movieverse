'use strict';

export const TMDB_API_ORIGIN = 'https://api.themoviedb.org';
export const TMDB_IMAGE_ORIGIN = 'https://image.tmdb.org/t/p';
export const LOCAL_IMAGE_FALLBACK = './assets/poster-bg-icon.png';
export const TMDB_API_KEY = globalThis.MOVIEVERSE_CONFIG?.tmdbApiKey ?? '';
