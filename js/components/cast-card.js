'use strict';

import { element, setImageSource } from '../dom.js';
import { normalizeActor } from '../normalizers.js';
import { actorUrl } from '../url-state.js';

function biographyExcerpt(value) {
  const biography = String(value ?? '').trim() || 'Biography unavailable.';
  return biography.length > 180 ? `${biography.slice(0, 179).trimEnd()}…` : biography;
}

function createPersonPreview(actor, character) {
  const image = element('img', { attrs: { alt: '', loading: 'lazy' } });
  setImageSource(image, actor.profileUrl, './assets/poster-bg-icon.png');
  return element(
    'aside',
    {
      className: 'cast-preview',
      attrs: { 'data-person-preview': '', 'aria-label': `${actor.name} preview` },
    },
    [
      image,
      element('div', { className: 'cast-preview__content' }, [
        element('h4', { text: actor.name }),
        element('p', { className: 'cast-preview__character', text: character }),
        element('p', { className: 'cast-preview__biography', text: biographyExcerpt(actor.biography) }),
        element('a', { text: 'View profile', attrs: { href: actorUrl(actor.id) } }),
      ]),
    ],
  );
}

export function createPersonPreviewLoader(client) {
  const cache = new Map();
  return (id) => {
    if (!cache.has(id)) cache.set(id, client.getPerson(id).then(normalizeActor));
    return cache.get(id);
  };
}

export function createCastCard(person, { loadPerson } = {}) {
  const actor = normalizeActor(person);
  const character = String(person?.character ?? '').trim() || 'Role unavailable';
  const image = element('img', {
    className: 'img-cover',
    attrs: { alt: `Portrait of ${actor.name}`, loading: 'lazy' },
  });
  setImageSource(image, actor.profileUrl, './assets/poster-bg-icon.png');
  const profileLink = element(
    'a',
    {
      className: 'cast-card__link',
      attrs: { href: actorUrl(actor.id), 'aria-label': `View profile for ${actor.name}` },
    },
    [
      element('figure', { className: 'cast-card__portrait' }, [image]),
      element('h3', { className: 'cast-card__name', text: actor.name }),
      element('p', { className: 'cast-card__character', text: character }),
    ],
  );
  const card = element('article', { className: 'cast-card' }, [profileLink]);
  if (!loadPerson) return card;

  let preview = null;
  let intentTimer = null;
  let loading = false;
  let pointerInside = false;
  let suppressRestoredFocusOpen = false;

  function hasFocusWithin() {
    return card.contains(document.activeElement);
  }

  function setPreviewEdge() {
    const rect = card.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const previewWidth = Math.min(420, viewportWidth * 0.88);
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
    preview.style.setProperty('--cast-preview-shift-y', `${shift}px`);
  }

  function closePreview({ restoreFocus = false } = {}) {
    if (intentTimer !== null) {
      window.clearTimeout(intentTimer);
      intentTimer = null;
    }
    preview?.remove();
    preview = null;
    document.removeEventListener('keydown', closeOnEscape);
    if (restoreFocus && document.activeElement !== profileLink) {
      suppressRestoredFocusOpen = true;
      profileLink.focus();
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
    Promise.resolve(loadPerson(actor.id))
      .then((fullActor) => {
        loading = false;
        if (!pointerInside && !hasFocusWithin()) return;
        preview = createPersonPreview(fullActor, character);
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
