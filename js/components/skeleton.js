'use strict';

import { element } from '../dom.js';

function block(className) {
  return element('span', { className: `skeleton ${className}` });
}

function repeat(count, create) {
  return Array.from({ length: count }, create);
}

/** Placeholders keep the shape of what replaces them; a hidden message tells screen readers to wait. */
export function loadingRegion(message, children) {
  return element('div', { className: 'loading', attrs: { 'data-loading': '' } }, [
    element('p', { className: 'visually-hidden', text: message, attrs: { role: 'status' } }),
    element('div', { attrs: { 'aria-hidden': 'true' } }, children),
  ]);
}

export function railSkeleton() {
  return element(
    'div',
    { className: 'rail rail--loading' },
    repeat(8, () => element('div', { className: 'movie-card' }, [block('skeleton--poster'), block('skeleton--line')])),
  );
}

export function heroSkeleton() {
  return element('div', { className: 'featured-carousel' }, [
    element('div', { className: 'featured-content' }, [
      block('skeleton--title'),
      block('skeleton--line'),
      block('skeleton--copy'),
    ]),
  ]);
}

export function rowsSkeleton() {
  return element(
    'div',
    { className: 'result-list' },
    repeat(6, () =>
      element('div', { className: 'movie-card result-card', attrs: { 'data-skeleton-row': '' } }, [
        element('div', { className: 'result-card__media' }, [block('skeleton--fill')]),
        element('div', { className: 'result-card__content' }, [block('skeleton--line'), block('skeleton--copy')]),
      ]),
    ),
  );
}

export function movieSkeleton() {
  return element('div', { className: 'movie-hero' }, [
    element('div', { className: 'movie-poster' }, [block('skeleton--fill')]),
    element('div', { className: 'movie-hero__intro' }, [block('skeleton--title'), block('skeleton--line')]),
    element('div', { className: 'movie-hero__body' }, [block('skeleton--copy')]),
  ]);
}

export function personSkeleton() {
  return element('div', { className: 'actor-profile' }, [
    element('div', { className: 'actor-portrait' }, [block('skeleton--fill')]),
    element('div', { className: 'actor-intro' }, [block('skeleton--title')]),
    element('div', { className: 'actor-biography' }, [block('skeleton--copy')]),
  ]);
}
