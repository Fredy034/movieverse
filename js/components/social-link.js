'use strict';

import { element, safeExternalLink } from '../dom.js';
import { createIcon } from './icon.js';

const ICONS = { Facebook: 'facebook', X: 'x', Instagram: 'instagram', 'Official website': 'link', IMDb: 'imdb' };

export function createSocialIconLink(label, url) {
  const href = safeExternalLink(url);
  if (!href || !ICONS[label]) return null;
  return element(
    'a',
    {
      className: 'icon-btn social',
      attrs: { href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': label, title: label },
    },
    [createIcon(ICONS[label])],
  );
}
