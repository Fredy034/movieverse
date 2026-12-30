'use strict';

import { mountFloatingPreview } from './floating-preview.js';

export const PREVIEW_INTENT_DELAY = 1200;

function canHoverPrecisely() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

/**
 * Opens a floating preview after a deliberate mouse hover. The keyboard never opens it: the card's own
 * link and save button already offer the same actions.
 */
export function attachHoverPreview(card, { load, build, preferredWidth }) {
  let floating = null;
  let intentTimer = null;
  let loading = false;
  let pointerInside = false;

  const hasFocus = () => Boolean(floating?.contains(document.activeElement));

  function cancelIntent() {
    window.clearTimeout(intentTimer);
    intentTimer = null;
  }

  function close() {
    cancelIntent();
    floating?.close();
    floating = null;
    document.removeEventListener('keydown', closeOnEscape);
  }

  function closeOnEscape(event) {
    if (event.key !== 'Escape' || !floating) return;
    event.preventDefault();
    const restoreFocus = hasFocus();
    close();
    if (restoreFocus) card.querySelector('a')?.focus();
  }

  function closeIfLeft() {
    window.setTimeout(() => {
      if (!pointerInside && !hasFocus()) close();
    }, 0);
  }

  async function open() {
    if (floating || loading) return;
    loading = true;
    try {
      const data = await load();
      if (!pointerInside || !card.isConnected) return;
      const preview = build(data);
      preview.addEventListener('pointerenter', () => {
        pointerInside = true;
      });
      preview.addEventListener('pointerleave', () => {
        pointerInside = false;
        closeIfLeft();
      });
      preview.addEventListener('focusout', closeIfLeft);
      floating = mountFloatingPreview({ anchor: card, preview, preferredWidth });
      document.addEventListener('keydown', closeOnEscape);
    } catch {
      // The preview is optional: the card still links to the full page.
    } finally {
      loading = false;
    }
  }

  card.addEventListener('pointerenter', () => {
    pointerInside = true;
    if (!canHoverPrecisely() || floating || loading) return;
    cancelIntent();
    intentTimer = window.setTimeout(open, PREVIEW_INTENT_DELAY);
  });
  card.addEventListener('pointerleave', () => {
    pointerInside = false;
    cancelIntent();
    closeIfLeft();
  });
  return card;
}
