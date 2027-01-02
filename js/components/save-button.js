'use strict';

import { element } from '../dom.js';
import { FAVORITES_EVENT, favoritesKey, isFavorite } from '../favorites.js';
import { browserStorage } from '../storage.js';
import { createIcon } from './icon.js';

let listening = false;

function paint(button, saved) {
  const label = saved ? 'Saved' : 'Save';
  button.setAttribute('aria-pressed', String(saved));
  button.setAttribute('aria-label', `${label} ${button.dataset.title}`);
  const text = button.querySelector('.save-btn__label');
  if (text) text.textContent = label;
}

// Every copy of a title on the page, and in other tabs, follows the same saved state.
function listenOnce() {
  if (listening) return;
  listening = true;
  document.addEventListener(FAVORITES_EVENT, ({ detail }) => {
    for (const button of document.querySelectorAll(
      `[data-save-type="${detail.mediaType}"][data-save-id="${detail.id}"]`,
    ))
      paint(button, detail.saved);
  });
  window.addEventListener('storage', (event) => {
    for (const button of document.querySelectorAll('[data-save-id]')) {
      const { saveId, saveType } = button.dataset;
      if (event.key === favoritesKey(saveType)) paint(button, isFavorite(browserStorage(), saveId, saveType));
    }
  });
}

/** The only save control: with a visible label by default, or icon-only on dense cards. */
export function createSaveButton(movie, { favorite = false, onToggleFavorite, iconOnly = false } = {}) {
  listenOnce();
  const button = element(
    'button',
    {
      className: iconOnly ? 'icon-btn save-btn' : 'btn btn--secondary save-btn',
      attrs: {
        type: 'button',
        'data-save-id': movie.id,
        'data-save-type': movie.mediaType ?? 'movie',
        'data-title': movie.title,
      },
    },
    [createIcon('bookmark', 'save-btn__off'), createIcon('bookmarkFilled', 'save-btn__on')],
  );
  if (!iconOnly) button.append(element('span', { className: 'save-btn__label' }));
  paint(button, Boolean(favorite));
  button.addEventListener('click', () => {
    const wasSaved = button.getAttribute('aria-pressed') === 'true';
    const result = onToggleFavorite?.(movie.id);
    paint(button, typeof result === 'boolean' ? result : !wasSaved);
  });
  return button;
}
