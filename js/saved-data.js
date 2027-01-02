'use strict';

import { CACHE_PREFIX } from './api.js';
import { FAVORITES_KEY, TV_FAVORITES_KEY } from './favorites.js';
import { browserStorage } from './storage.js';
import { THEME_KEY } from './theme.js';

// Keys written by earlier versions of the site.
const LEGACY_KEYS = ['SavedMovies', 'movieId', 'actorId', 'Keyword', 'urlParam', 'genreName'];

/** Removes everything MovieVerse keeps on this device, and nothing that belongs to another project. */
export function clearSavedData(storage = browserStorage()) {
  for (const key of [FAVORITES_KEY, TV_FAVORITES_KEY, THEME_KEY, ...LEGACY_KEYS]) storage.removeItem(key);
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(key);
  } catch {
    // Without session storage there is no cache to clear.
  }
}
