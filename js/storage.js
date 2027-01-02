'use strict';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

let fallback = null;

/** The browser's storage or, when the person blocks it, one that lasts as long as the page. */
export function browserStorage() {
  try {
    if (globalThis.localStorage) return globalThis.localStorage;
  } catch {
    // Reading the property throws when site data is blocked.
  }
  fallback ??= memoryStorage();
  return fallback;
}
