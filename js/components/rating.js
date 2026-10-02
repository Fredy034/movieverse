'use strict';

import { element } from '../dom.js';
import { createMaterialIcon } from './material-icon.js';

export function createRating(label) {
  return element('span', { className: 'meta-item rating' }, [
    createMaterialIcon('star', 'rating-star'),
    element('span', { className: 'rating-value', text: label }),
  ]);
}
