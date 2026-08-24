'use strict';

import { element } from '../dom.js';

function status(message, className) {
  return element('div', {
    className: `view-state ${className}`,
    text: message,
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
}

export function renderLoading(message = 'Loading…') {
  return status(message, 'view-state--loading');
}

export function renderEmpty(message) {
  return status(message, 'view-state--empty');
}

export function renderError({ message = 'Something went wrong.', onRetry }) {
  const container = element('div', {
    className: 'view-state view-state--error',
    attrs: { role: 'alert' },
  });
  container.append(element('p', { text: message }));
  if (typeof onRetry === 'function') {
    const button = element('button', { className: 'btn', text: 'Retry', attrs: { type: 'button' } });
    button.addEventListener('click', onRetry);
    container.append(button);
  }
  return container;
}
