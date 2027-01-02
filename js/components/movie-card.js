'use strict';

import { element, setImageSource } from '../dom.js';
import { formatRuntime } from '../formatters.js';
import { movieUrl } from '../url-state.js';
import { attachHoverPreview } from './hover-preview.js';
import { createMoviePreview } from './movie-preview.js';
import { createRating } from './rating.js';
import { createSaveButton } from './save-button.js';

const FALLBACK_IMAGE = './assets/poster-bg-icon.svg';

function cardImage(movie, { wide, sizes }) {
  const image = element('img', {
    className: 'img-cover',
    attrs: { alt: `${wide ? 'Still from' : 'Poster for'} ${movie.title}`, loading: 'lazy' },
  });
  return setImageSource(image, wide ? movie.backdropUrl : movie.posterUrl, FALLBACK_IMAGE, {
    srcset: wide ? movie.backdropSet : movie.posterSet,
    sizes,
  });
}

function createResultCard(movie, favoriteOptions, genreNames) {
  const picture = element('picture', {}, []);
  // Small screens show the poster, which stays readable at thumbnail size.
  if (movie.posterSet) {
    picture.append(
      element('source', { attrs: { media: '(max-width: 767px)', srcset: movie.posterSet, sizes: '9.6rem' } }),
    );
  }
  const image = cardImage(movie, { wide: true, sizes: '(max-width: 767px) 9.6rem, 42vw' });
  image.alt = `Image from ${movie.title}`;
  picture.append(image);

  const facts = [
    createRating(movie.ratingLabel),
    element('span', { text: movie.releaseYear }),
    movie.runtime ? element('span', { text: formatRuntime(movie.runtime) }) : null,
    genreNames.length ? element('span', { text: genreNames.join(', ') }) : null,
  ];
  return element(
    'article',
    { className: 'movie-card result-card', attrs: { 'data-variant': 'result', 'data-result-row': '' } },
    [
      element('figure', { className: 'result-card__media' }, [picture]),
      element('div', { className: 'result-card__content' }, [
        element('h2', { className: 'title' }, [
          element('a', { className: 'movie-card__link', text: movie.title, attrs: { href: movieUrl(movie.id) } }),
        ]),
        element('div', { className: 'result-card__facts' }, facts),
        element('p', { className: 'result-card__overview', text: movie.overview }),
      ]),
      createSaveButton(movie, favoriteOptions),
    ],
  );
}

export function createMovieCard(
  movie,
  { favorite = false, onToggleFavorite, loadPreview, variant = 'poster', genreNames = [] } = {},
) {
  const favoriteOptions = { favorite, onToggleFavorite };
  let card;
  if (variant === 'result') {
    card = createResultCard(movie, favoriteOptions, genreNames);
  } else {
    const wide = variant === 'landscape';
    card = element('article', { className: 'movie-card', attrs: { 'data-variant': variant } }, [
      element('figure', { className: 'movie-card__media' }, [
        cardImage(movie, { wide, sizes: wide ? '(max-width: 767px) 72vw, 34rem' : '20rem' }),
      ]),
      element('h3', { className: 'title' }, [
        element('a', { className: 'movie-card__link', text: movie.title, attrs: { href: movieUrl(movie.id) } }),
      ]),
      wide && movie.character ? element('p', { className: 'movie-card__character', text: movie.character }) : null,
      element('div', { className: 'movie-card__meta' }, [
        createRating(movie.ratingLabel),
        element('span', { className: 'card-badge', text: movie.releaseYear }),
        createSaveButton(movie, { ...favoriteOptions, iconOnly: true }),
      ]),
    ]);
  }

  if (!loadPreview) return card;
  return attachHoverPreview(card, {
    preferredWidth: 672,
    load: () => loadPreview(movie.id),
    build: (details) =>
      createMoviePreview(details, {
        favorite: card.querySelector('.save-btn').getAttribute('aria-pressed') === 'true',
        onToggleFavorite,
      }),
  });
}
