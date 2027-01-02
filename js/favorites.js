'use strict';

import { browserStorage } from './storage.js';

export const FAVORITES_KEY = 'movieverse:favorites';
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

export function getFavorites(storage = browserStorage()) {
  if (storage.getItem(FAVORITES_KEY) !== null) return parseStoredList(storage, FAVORITES_KEY);
  const legacy = parseStoredList(storage, LEGACY_KEY);
  if (storage.getItem(LEGACY_KEY) !== null) {
    storage.setItem(FAVORITES_KEY, JSON.stringify(legacy));
    storage.removeItem(LEGACY_KEY);
  }
  return legacy;
}

export function isFavorite(storage, movieId) {
  const id = normalizeId(movieId);
  return Boolean(id && getFavorites(storage).includes(id));
}

export function toggleFavorite(storage, movieId) {
  const id = normalizeId(movieId);
  if (!id) throw new TypeError('Movie ID must be a positive integer');
  const favorites = getFavorites(storage);
  const index = favorites.indexOf(id);
  const saved = index === -1;
  if (saved) favorites.push(id);
  else favorites.splice(index, 1);
  storage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  document.dispatchEvent(new CustomEvent(FAVORITES_EVENT, { detail: { id, saved } }));
  return { favorites, saved };
}
