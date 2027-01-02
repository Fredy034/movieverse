'use strict';

import { element } from '../dom.js';
import { closeOnBackdrop, createDialogHeader } from './dialog.js';

function externalLink(text, href) {
  return element('a', { className: 'text-link', text, attrs: { href, target: '_blank', rel: 'noopener noreferrer' } });
}

/** Plays a YouTube video over the page. The player exists only while the dialog is open. */
export function openVideo(video) {
  const title = video.name || 'Movie trailer';
  const key = encodeURIComponent(video.key);
  const dialog = element('dialog', { className: 'video-dialog', attrs: { 'aria-labelledby': 'video-dialog-title' } });
  dialog.append(
    createDialogHeader({ title, titleId: 'video-dialog-title', closeLabel: 'Close video', dialog }),
    element('iframe', {
      attrs: {
        title,
        src: `https://www.youtube-nocookie.com/embed/${key}?rel=0&autoplay=1`,
        allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
        allowfullscreen: '',
        referrerpolicy: 'strict-origin-when-cross-origin',
      },
    }),
    element('p', { className: 'video-dialog__links' }, [
      externalLink('Open on YouTube', `https://www.youtube.com/watch?v=${key}`),
      externalLink('YouTube Terms of Service', 'https://www.youtube.com/t/terms'),
      externalLink('Google Privacy Policy', 'https://policies.google.com/privacy'),
    ]),
  );
  closeOnBackdrop(dialog);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
