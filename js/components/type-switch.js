'use strict';

import { element } from '../dom.js';
import { mediaFor } from '../media.js';

/** Movies or series: their genres are not the same, so a list of genres shows one kind at a time. */
export function createTypeSwitch(current, onChange) {
  const buttons = ['movie', 'tv'].map((type) =>
    element('button', {
      text: mediaFor(type).Many,
      attrs: { type: 'button', 'data-browse-type': type, 'aria-pressed': String(type === current) },
    }),
  );
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      onChange(button.dataset.browseType);
    }),
  );
  return element(
    'div',
    { className: 'media-tabs', attrs: { role: 'group', 'aria-label': 'Browse movies or series' } },
    buttons,
  );
}
