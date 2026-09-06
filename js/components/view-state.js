'use strict';

import { element } from '../dom.js';
import { favoritesUrl } from '../url-state.js';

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

function action(control, className) {
  if (!control) return null;
  if (control.href) return element('a', { className, text: control.label, attrs: { href: control.href } });
  const button = element('button', { className, text: control.label, attrs: { type: 'button' } });
  if (typeof control.onClick === 'function') button.addEventListener('click', control.onClick);
  return button;
}

function actionState({ modifier, eyebrow, heading, message, primary, secondary, support, role = 'status' }) {
  const container = element('section', {
    className: `view-state view-state--action view-state--${modifier}`,
    attrs: { role },
  });
  if (eyebrow) container.append(element('p', { className: 'view-state__eyebrow', text: eyebrow }));
  container.append(
    element('h2', { className: 'view-state__heading', text: heading }),
    element('p', { className: 'view-state__message', text: message }),
  );
  const actions = element('div', { className: 'view-state__actions' });
  const primaryAction = action(primary, 'btn view-state__primary');
  const secondaryAction = action(secondary, 'view-state__secondary');
  if (primaryAction) actions.append(primaryAction);
  if (secondaryAction) actions.append(secondaryAction);
  if (actions.childElementCount) container.append(actions);
  if (support) container.append(element('p', { className: 'view-state__support', text: support }));
  return container;
}

export function renderLoadingState() {
  const container = element('section', { className: 'catalogue-loading' });
  container.append(
    element('p', {
      className: 'catalogue-loading__status',
      text: 'Loading movies…',
      attrs: { role: 'status', 'aria-live': 'polite' },
    }),
  );
  const rows = element('div', { className: 'catalogue-loading__rows', attrs: { 'aria-hidden': 'true' } });
  for (let index = 0; index < 6; index += 1) {
    rows.append(
      element('div', { className: 'skeleton-row', attrs: { 'data-skeleton-row': '' } }, [
        element('span', { className: 'skeleton-row__media' }),
        element('span', { className: 'skeleton-row__copy' }),
      ]),
    );
  }
  container.append(rows);
  return container;
}

export function renderConnectionError({ onRetry } = {}) {
  return actionState({
    modifier: 'error',
    eyebrow: 'Connection problem',
    heading: 'We couldn’t load the movies',
    message: 'Check your connection and try again. Your saved movies are still available on this device.',
    primary: { label: 'Try again', onClick: onRetry },
    secondary: { label: 'View saved movies', href: favoritesUrl() },
    role: 'alert',
  });
}

export function renderNoResults({ onClear } = {}) {
  return actionState({
    modifier: 'empty',
    heading: 'No movies found',
    message: 'Try another title or remove some filters.',
    primary: { label: 'Clear filters', onClick: onClear },
    secondary: { label: 'Browse popular movies', href: './index.html' },
  });
}

export function renderEmptyFavorites() {
  return actionState({
    modifier: 'saved',
    heading: 'Your list is ready for its first movie',
    message: 'Save movies you want to watch and find them here on any visit.',
    primary: { label: 'Explore movies', href: './index.html' },
    support: 'Use the bookmark icon on any movie.',
  });
}
