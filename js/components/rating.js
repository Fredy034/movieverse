'use strict';

import { element } from '../dom.js';
import { createIcon } from './icon.js';

export function createRating(label) {
  return element('span', { className: 'meta-item rating' }, [
    createIcon('star', 'rating-star'),
    element('span', { className: 'rating-value', text: label }),
  ]);
}
