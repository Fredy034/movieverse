'use strict';

import { element } from '../dom.js';

const DURATION = 10_000;
let dismissCurrent = null;

function toastRegion() {
  let region = document.querySelector('[data-toast-region]');
  if (!region) {
    region = element('div', {
      className: 'toast-region',
      attrs: { 'data-toast-region': '', role: 'status', 'aria-live': 'polite' },
    });
    document.body.append(region);
  }
  return region;
}

/** Announces a message with one optional action. It stays while the pointer or the focus is on it. */
export function showToast({ message, actionLabel, onAction, duration = DURATION }) {
  dismissCurrent?.();
  const toast = element('div', { className: 'toast' }, [element('p', { text: message })]);
  let timer = null;
  const dismiss = () => {
    window.clearTimeout(timer);
    toast.remove();
    if (dismissCurrent === dismiss) dismissCurrent = null;
  };
  const start = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(dismiss, duration);
  };
  if (actionLabel) {
    const action = element('button', { className: 'btn btn--text', text: actionLabel, attrs: { type: 'button' } });
    action.addEventListener('click', () => {
      dismiss();
      onAction?.();
    });
    toast.append(action);
  }
  for (const type of ['pointerenter', 'focusin']) toast.addEventListener(type, () => window.clearTimeout(timer));
  for (const type of ['pointerleave', 'focusout']) toast.addEventListener(type, start);
  toastRegion().append(toast);
  dismissCurrent = dismiss;
  start();
  return dismiss;
}
