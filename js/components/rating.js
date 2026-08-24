'use strict';

import { element } from '../dom.js';

export function createRating(label) {
  return element('span', { className: 'meta-item rating' }, [
    element('span', {
      className: 'material-symbols-outlined rating-star',
      attrs: { 'aria-hidden': 'true' },
      text: 'star',
    }),
    element('span', { className: 'rating-value', text: label }),
  ]);
}
