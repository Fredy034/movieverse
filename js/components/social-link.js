'use strict';

import { element, safeExternalLink } from '../dom.js';

const ICONS = {
  Facebook: 'fa-brands fa-facebook',
  X: 'fa-brands fa-x-twitter',
  Instagram: 'fa-brands fa-instagram',
  'Official website': 'fa-solid fa-link',
  IMDb: 'fa-brands fa-imdb',
};

export function createSocialIconLink(label, url, { separated = false } = {}) {
  const href = safeExternalLink(url);
  if (!href || !ICONS[label]) return null;
  const link = element('a', {
    className: 'social',
    attrs: { href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': label, title: label },
  });
  link.append(element('i', { className: ICONS[label], attrs: { 'aria-hidden': 'true' } }));
  return separated ? element('span', { className: 'social-container' }, [link]) : link;
}
