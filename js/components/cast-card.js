'use strict';

import { element, setImageSource } from '../dom.js';
import { normalizeActor } from '../normalizers.js';
import { actorUrl } from '../url-state.js';
import { attachHoverPreview } from './hover-preview.js';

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
        element('p', { className: 'title', text: actor.name }),
        element('p', { className: 'cast-preview__character', text: character }),
        element('p', { className: 'cast-preview__biography', text: biographyExcerpt(actor.biography) }),
        element('a', { className: 'text-link', text: 'View profile', attrs: { href: actorUrl(actor.id) } }),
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

/** `caption` replaces the character name where the person is not listed as part of a cast. */
export function createCastCard(person, { loadPerson, caption } = {}) {
  const actor = normalizeActor(person);
  const character = caption ?? (String(person?.character ?? '').trim() || 'Role unavailable');
  const image = element('img', {
    className: 'img-cover',
    attrs: { alt: '', loading: 'lazy' },
  });
  setImageSource(image, actor.profileUrl, './assets/poster-bg-icon.png', {
    srcset: actor.profileSet,
    sizes: '14rem',
  });
  const profileLink = element(
    'a',
    {
      className: 'cast-card__link',
      attrs: { href: actorUrl(actor.id) },
    },
    [
      element('figure', { className: 'cast-card__portrait' }, [image]),
      element('h3', { className: 'cast-card__name', text: actor.name }),
      element('p', { className: 'cast-card__character', text: character }),
    ],
  );
  const card = element('article', { className: 'cast-card' }, [profileLink]);
  if (!loadPerson) return card;

  return attachHoverPreview(card, {
    preferredWidth: 420,
    load: () => loadPerson(actor.id),
    build: (fullActor) => createPersonPreview(fullActor, character),
  });
}
