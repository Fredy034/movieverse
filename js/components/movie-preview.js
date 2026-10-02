'use strict';

import { element, setImageSource } from '../dom.js';
import { normalizeMovie } from '../normalizers.js';
import { movieUrl } from '../url-state.js';

const PREVIEW_OVERVIEW_LIMIT = 110;

function metadataItem(label, value) {
  return element('div', {}, [element('dt', { text: label }), element('dd', { text: value })]);
}

function previewOverview(overview) {
  const text = typeof overview === 'string' ? overview.trim() : '';
  if (text.length <= PREVIEW_OVERVIEW_LIMIT) return text;

  const excerpt = text
    .slice(0, PREVIEW_OVERVIEW_LIMIT)
    .replace(/\s+\S*$/, '')
    .trimEnd();
  return `${excerpt}…`;
}

function runtimeLabel(runtime) {
  return Number.isFinite(runtime) && runtime > 0 ? `${runtime} min` : 'Runtime unavailable';
}

function genreLabel(genres) {
  const names = Array.isArray(genres)
    ? genres.map((genre) => genre?.name).filter((name) => typeof name === 'string' && name.trim())
    : [];
  return names.join(', ') || 'Genres unavailable';
}

export function createPreviewLoader(client) {
  const cache = new Map();
  return (id) => {
    if (!cache.has(id)) cache.set(id, client.getMovie(id).then(normalizeMovie));
    return cache.get(id);
  };
}

export function createMoviePreview(movie, { favorite, onToggleFavorite, onClose }) {
  const preview = element('aside', {
    className: 'movie-preview',
    attrs: { 'data-movie-preview': '', 'aria-label': `${movie.title} preview` },
  });
  const image = element('img', { attrs: { alt: '', loading: 'lazy' } });
  setImageSource(image, movie.backdropUrl, movie.posterUrl);
  const metadata = element('dl', { className: 'movie-preview__meta', attrs: { 'aria-label': 'Movie metadata' } }, [
    metadataItem('Release year', movie.releaseYear),
    metadataItem('Runtime', runtimeLabel(movie.runtime)),
    metadataItem('Rating', movie.ratingLabel),
    metadataItem('Genres', genreLabel(movie.genres)),
  ]);

  let saved = Boolean(favorite);
  const save = element('button', {
    text: saved ? 'Saved' : 'Save',
    attrs: {
      type: 'button',
      'aria-pressed': String(saved),
      'aria-label': `${saved ? 'Remove' : 'Add'} ${movie.title} ${saved ? 'from' : 'to'} favorites`,
    },
  });
  save.addEventListener('click', () => {
    const result = onToggleFavorite(movie.id);
    saved = typeof result === 'boolean' ? result : !saved;
    save.textContent = saved ? 'Saved' : 'Save';
    save.setAttribute('aria-pressed', String(saved));
    save.setAttribute('aria-label', `${saved ? 'Remove' : 'Add'} ${movie.title} ${saved ? 'from' : 'to'} favorites`);
  });

  preview.append(
    element('figure', { className: 'movie-preview__media' }, [image]),
    element('div', { className: 'movie-preview__content' }, [
      element('p', { className: 'movie-preview__eyebrow', text: 'Movie preview' }),
      element('h4', { text: movie.title }),
      metadata,
      element('p', { className: 'movie-preview__overview', text: previewOverview(movie.overview) }),
      element('div', { className: 'movie-preview__actions' }, [
        element('a', { text: 'Details', attrs: { href: movieUrl(movie.id) } }),
        save,
      ]),
    ]),
  );
  preview.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') onClose();
  });
  return preview;
}
