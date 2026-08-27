'use strict';

import { element, setImageSource } from '../dom.js';
import { normalizeMovie } from '../normalizers.js';
import { movieUrl } from '../url-state.js';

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
    image,
    element('h4', { text: movie.title }),
    element('p', { text: movie.overview }),
    element('a', { text: 'Details', attrs: { href: movieUrl(movie.id) } }),
    save,
  );
  preview.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') onClose();
  });
  return preview;
}
