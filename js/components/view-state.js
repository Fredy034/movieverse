'use strict';

import { element } from '../dom.js';
import { favoritesUrl, moviesUrl } from '../url-state.js';

const HOME = { label: 'Go to home', href: './index.html' };
const BROWSE = { label: 'Browse movies', href: moviesUrl() };

/** One quiet line for a section that has nothing to show. */
export function renderEmpty(message) {
  return element('p', { className: 'inline-state', text: message });
}

/** A section failed but the rest of the page works. */
export function renderSectionError({ message, onRetry }) {
  const retry = element('button', { className: 'btn btn--secondary', text: 'Try again', attrs: { type: 'button' } });
  retry.addEventListener('click', onRetry);
  return element('div', { className: 'inline-state', attrs: { role: 'alert' } }, [
    element('p', { text: message }),
    retry,
  ]);
}

function action(control, className) {
  if (control.href) return element('a', { className, text: control.label, attrs: { href: control.href } });
  const button = element('button', { className, text: control.label, attrs: { type: 'button' } });
  button.addEventListener('click', () => control.onClick?.());
  return button;
}

function actionState({ modifier, eyebrow, heading, level = 2, message, primary, secondary, support, role }) {
  const actions = element('div', { className: 'view-state__actions' }, [action(primary, 'btn btn--primary')]);
  if (secondary) actions.append(action(secondary, 'btn btn--secondary'));
  return element('section', { className: `view-state view-state--${modifier}`, attrs: { role } }, [
    eyebrow ? element('p', { className: 'eyebrow', text: eyebrow }) : null,
    element(`h${level}`, { className: 'view-state__heading', text: heading }),
    element('p', { className: 'view-state__message', text: message }),
    actions,
    support ? element('p', { className: 'view-state__message', text: support }) : null,
  ]);
}

/**
 * The only full-page error. The cause decides what it says and offers:
 * retrying helps with a lost connection or a failing service, but not with a page that does not exist.
 */
export function renderError({ error, subject = 'movies', onRetry, level = 2, onSavedPage = false } = {}) {
  if (error?.kind === 'invalid-link') {
    return actionState({
      modifier: 'error',
      eyebrow: 'Broken link',
      heading: `This link doesn’t point to a ${subject}`,
      level,
      message: 'Part of the address is missing or wrong. Search for the title, or start from here.',
      primary: BROWSE,
      secondary: HOME,
      role: 'alert',
    });
  }
  if (error?.status === 404) {
    return actionState({
      modifier: 'error',
      eyebrow: 'Not found',
      heading: `We couldn’t find this ${subject}`,
      level,
      message: 'It may have been removed from TMDB, or the link may be wrong.',
      primary: BROWSE,
      secondary: HOME,
      role: 'alert',
    });
  }
  const serviceFailed = ['http', 'invalid-response', 'configuration'].includes(error?.kind);
  return actionState({
    modifier: 'error',
    eyebrow: serviceFailed ? 'Service problem' : 'Connection problem',
    heading: `We couldn’t load ${subject === 'movies' ? 'the movies' : `this ${subject}`}`,
    level,
    message: `${
      serviceFailed
        ? 'TMDB, our source of movie data, isn’t responding as expected. Try again in a moment.'
        : 'Check your connection and try again.'
    } Your saved movies are still available on this device.`,
    primary: { label: 'Try again', onClick: onRetry },
    secondary: onSavedPage ? HOME : { label: 'View saved movies', href: favoritesUrl() },
    role: 'alert',
  });
}

export function renderNoResults({ onClear, hasFilters = true } = {}) {
  return actionState({
    modifier: 'empty',
    heading: 'No movies found',
    message: hasFilters ? 'Try another title or remove some filters.' : 'Check the spelling or try another title.',
    primary: hasFilters ? { label: 'Clear filters', onClick: onClear } : BROWSE,
    secondary: hasFilters ? BROWSE : HOME,
    role: 'status',
  });
}

export function renderEmptyFavorites() {
  return actionState({
    modifier: 'empty',
    heading: 'Your list is ready for its first movie',
    message: 'Save movies you want to watch and find them here on any visit.',
    primary: { label: 'Explore movies', href: moviesUrl() },
    support: 'Use the bookmark icon on any movie.',
    role: 'status',
  });
}
