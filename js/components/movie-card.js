'use strict';

import { element, setImageSource } from '../dom.js';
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
  const details = element(
    'a',
    {
      className: 'movie-card__link',
      attrs: { href: movieUrl(movie.id), 'aria-label': `View details for ${movie.title}` },
    },
    [element('figure', { className: 'poster-box card-banner' }, [image]), title],
  );

  const metadata = element('div', { className: 'meta-list' }, [
    element('span', { className: 'meta-item', text: `★ ${movie.ratingLabel}` }),
    element('span', { className: 'card-badge', text: movie.releaseYear }),
  ]);

  let saved = Boolean(favorite);
  const button = element('button', {
    className: `icon-btn btn-bg has-state ${saved ? 'saved' : 'removed'}`,
    attrs: { type: 'button', 'aria-pressed': String(saved), 'aria-label': favoriteLabel(movie, saved) },
  });
  button.append(element('span', { attrs: { 'aria-hidden': 'true' }, text: saved ? '★' : '☆' }));
  button.addEventListener('click', () => {
    const result = onToggleFavorite(movie.id);
    saved = typeof result === 'boolean' ? result : !saved;
    button.classList.toggle('saved', saved);
    button.classList.toggle('removed', !saved);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', favoriteLabel(movie, saved));
  });

  return element('article', { className: 'movie-card' }, [details, metadata, button]);
}
