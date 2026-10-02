'use strict';

import { element, safeExternalLink } from '../dom.js';

const ICONS = {
  Facebook: 'fa-brands fa-facebook',
  X: 'fa-brands fa-x-twitter',
  Instagram: 'fa-brands fa-instagram',
  'Official website': 'fa-solid fa-link',
  IMDb: 'fa-brands fa-imdb',
};

const FALLBACKS = {
  Facebook: 'f',
  X: '𝕏',
  Instagram: '',
  'Official website': '',
  IMDb: 'IMDb',
};

function fontLoaded(icon) {
  const family = getComputedStyle(icon).fontFamily;
  return family.includes('Font Awesome');
}

export function createSocialIconLink(label, url, { separated = false } = {}) {
  const href = safeExternalLink(url);
  if (!href || !ICONS[label]) return null;
  const link = element('a', {
    className: 'social',
    attrs: { href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': label, title: label },
  });
  const icon = element('i', { className: ICONS[label], attrs: { 'aria-hidden': 'true' } });
  link.append(icon);
  if (!fontLoaded(icon))
    link.append(
      element('span', {
        className: `social-fallback social-fallback--${label.toLowerCase().replaceAll(' ', '-')}`,
        text: FALLBACKS[label],
        attrs: { 'aria-hidden': 'true' },
      }),
    );
  return separated ? element('span', { className: 'social-container' }, [link]) : link;
}
