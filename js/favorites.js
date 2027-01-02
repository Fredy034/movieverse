'use strict';

import { mediaFor } from './media.js';
import { browserStorage } from './storage.js';

export const FAVORITES_KEY = 'movieverse:favorites';
export const TV_FAVORITES_KEY = 'movieverse:tv-favorites';
export const FAVORITES_EVENT = 'movieverse:favorites-change';
const LEGACY_KEY = 'SavedMovies';

function normalizeId(value) {
  const text = String(value ?? '');
  return /^[1-9]\d*$/.test(text) ? text : null;
}

function normalizeList(value) {
  return Array.isArray(value) ? [...new Set(value.map(normalizeId).filter(Boolean))] : [];
}

function parseStoredList(storage, key) {
  try {
    return normalizeList(JSON.parse(storage.getItem(key) ?? '[]'));
  } catch {
    return [];
  }
}

export function favoritesKey(mediaType) {
  return mediaType === 'tv' ? TV_FAVORITES_KEY : FAVORITES_KEY;
}

/** Movies and series are saved apart, because the same id can belong to one of each. */
export function getFavorites(storage = browserStorage(), mediaType = 'movie') {
  if (mediaType === 'tv') return parseStoredList(storage, TV_FAVORITES_KEY);
  if (storage.getItem(FAVORITES_KEY) !== null) return parseStoredList(storage, FAVORITES_KEY);
  const legacy = parseStoredList(storage, LEGACY_KEY);
  if (storage.getItem(LEGACY_KEY) !== null) {
    storage.setItem(FAVORITES_KEY, JSON.stringify(legacy));
    storage.removeItem(LEGACY_KEY);
  }
  return legacy;
}

export function isFavorite(storage, titleId, mediaType = 'movie') {
  const id = normalizeId(titleId);
  return Boolean(id && getFavorites(storage, mediaType).includes(id));
}

export function toggleFavorite(storage, titleId, mediaType = 'movie') {
  const id = normalizeId(titleId);
  if (!id) throw new TypeError(`${mediaFor(mediaType).One} ID must be a positive integer`);
  const favorites = getFavorites(storage, mediaType);
  const index = favorites.indexOf(id);
  const saved = index === -1;
  if (saved) favorites.push(id);
  else favorites.splice(index, 1);
  storage.setItem(favoritesKey(mediaType), JSON.stringify(favorites));
  document.dispatchEvent(new CustomEvent(FAVORITES_EVENT, { detail: { id, saved, mediaType } }));
  return { favorites, saved };
}
