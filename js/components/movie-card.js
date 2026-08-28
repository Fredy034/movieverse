'use strict';

import { element, setImageSource } from '../dom.js';
import { createRating } from './rating.js';
import { createMoviePreview } from './movie-preview.js';
import { movieUrl } from '../url-state.js';

function favoriteLabel(movie, favorite) {
  return `${favorite ? 'Remove' : 'Add'} ${movie.title} ${favorite ? 'from' : 'to'} favorites`;
}

export function createMovieCard(
  movie,
  { favorite = false, onToggleFavorite = () => !favorite, loadPreview, variant = 'poster' } = {},
) {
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
    updateFavorite();
  });

  function updateFavorite() {
    const result = onToggleFavorite(movie.id);
    saved = typeof result === 'boolean' ? result : !saved;
    button.classList.toggle('saved', saved);
    button.classList.toggle('removed', !saved);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', favoriteLabel(movie, saved));
    return saved;
  }

  metadata.append(metadataValues, button, details);
  const card = element('article', { className: 'movie-card', attrs: { 'data-variant': variant } }, [
    element('figure', { className: 'poster-box card-banner' }, [image]),
    title,
    metadata,
  ]);

  if (!loadPreview) return card;

  let preview = null;
  let intentTimer = null;
  let loading = false;
  let pointerInside = false;
  let suppressRestoredFocusOpen = false;

  function setPreviewEdge() {
    const rect = card.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const previewWidth = Math.min(672, viewportWidth * 0.88);
    const center = rect.left + rect.width / 2;
    card.dataset.edge =
      center - previewWidth / 2 < 0 ? 'start' : center + previewWidth / 2 > viewportWidth ? 'end' : 'center';
  }

  function clampPreviewVertically() {
    const gutter = 16;
    const rect = preview.getBoundingClientRect();
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    const shift =
      rect.top < gutter
        ? gutter - rect.top
        : rect.bottom > viewportHeight - gutter
          ? viewportHeight - gutter - rect.bottom
          : 0;
    card.dataset.edgeBlock = shift > 0 ? 'top' : shift < 0 ? 'bottom' : 'center';
    preview.style.setProperty('--movie-preview-shift-y', `${shift}px`);
  }

  function hasFocusWithin() {
    return card.contains(document.activeElement);
  }

  function closePreview({ restoreFocus = false } = {}) {
    if (intentTimer !== null) {
      window.clearTimeout(intentTimer);
      intentTimer = null;
    }
    preview?.remove();
    preview = null;
    document.removeEventListener('keydown', closeOnEscape);
    if (restoreFocus && document.activeElement !== details) {
      suppressRestoredFocusOpen = true;
      details.focus();
    }
  }

  function closeOnEscape(event) {
    if (event.key !== 'Escape' || !preview) return;
    event.preventDefault();
    closePreview({ restoreFocus: true });
  }

  function openPreview() {
    if (preview || loading) return;
    loading = true;
    setPreviewEdge();
    Promise.resolve(loadPreview(movie.id))
      .then((fullMovie) => {
        loading = false;
        if (!pointerInside && !hasFocusWithin()) return;
        preview = createMoviePreview(fullMovie, {
          favorite: saved,
          onToggleFavorite: updateFavorite,
          onClose: () => closePreview({ restoreFocus: true }),
        });
        card.append(preview);
        clampPreviewVertically();
        document.addEventListener('keydown', closeOnEscape);
      })
      .catch(() => {
        loading = false;
      });
  }

  function canHoverPrecisely() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  }

  card.addEventListener('pointerenter', () => {
    pointerInside = true;
    if (!canHoverPrecisely() || preview || loading) return;
    intentTimer = window.setTimeout(() => {
      intentTimer = null;
      if (pointerInside) openPreview();
    }, 220);
  });
  card.addEventListener('pointerleave', () => {
    pointerInside = false;
    if (intentTimer !== null) {
      window.clearTimeout(intentTimer);
      intentTimer = null;
    }
    if (!hasFocusWithin()) closePreview();
  });
  card.addEventListener('focusin', () => {
    if (suppressRestoredFocusOpen) {
      suppressRestoredFocusOpen = false;
      return;
    }
    openPreview();
  });
  card.addEventListener('focusout', () => {
    window.setTimeout(() => {
      if (!pointerInside && !hasFocusWithin()) closePreview();
    }, 0);
  });

  return card;
}
