'use strict';

import { element, setImageSource } from '../dom.js';
import { createRating } from './rating.js';
import { movieUrl } from '../url-state.js';

function favoriteLabel(movie, favorite) {
  return `${favorite ? 'Remove' : 'Add'} ${movie.title} ${favorite ? 'from' : 'to'} favorites`;
}

export function createMovieCard(movie, { favorite = false, onToggleFavorite = () => !favorite } = {}) {
  const image = element('img', {
    className: 'img-cover',
    attrs: { alt: `Poster for ${movie.title}`, loading: 'lazy' },
  });
  setImageSource(image, movie.posterUrl, './assets/poster-bg-icon.png');

  const title = element('h3', { className: 'title', text: movie.title });
  const details = element('a', {
    className: 'card-btn movie-card__link',
    attrs: { href: movieUrl(movie.id), 'aria-label': `View details for ${movie.title}` },
  });
  details.append(element('span', { className: 'visually-hidden', text: movie.title }));

  const metadata = element('div', { className: 'meta-list' });
  const metadataValues = element('div', { className: 'meta-wrapper' }, [
    createRating(movie.ratingLabel),
    element('span', { className: 'card-badge', text: movie.releaseYear }),
  ]);

  let saved = Boolean(favorite);
  const button = element('button', {
    className: `icon-btn btn-bg has-state ${saved ? 'saved' : 'removed'}`,
    attrs: { type: 'button', 'aria-pressed': String(saved), 'aria-label': favoriteLabel(movie, saved) },
  });
  button.append(
    element('span', {
      className: 'material-symbols-outlined bookmark-add',
      attrs: { 'aria-hidden': 'true' },
      text: 'bookmark_add',
    }),
    element('span', {
      className: 'material-symbols-outlined bookmark',
      attrs: { 'aria-hidden': 'true' },
      text: 'bookmark',
    }),
  );
  button.addEventListener('click', () => {
    const result = onToggleFavorite(movie.id);
    saved = typeof result === 'boolean' ? result : !saved;
    button.classList.toggle('saved', saved);
    button.classList.toggle('removed', !saved);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', favoriteLabel(movie, saved));
  });

  metadata.append(metadataValues, button, details);
  return element('article', { className: 'movie-card' }, [
    element('figure', { className: 'poster-box card-banner' }, [image]),
    title,
    metadata,
  ]);
}
