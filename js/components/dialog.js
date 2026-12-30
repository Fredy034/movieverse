'use strict';

import { element } from '../dom.js';
import { createIcon } from './icon.js';

/** Header shared by every dialog: a title and a close button that receives the initial focus. */
export function createDialogHeader({ title, titleId, closeLabel, dialog }) {
  const close = element(
    'button',
    {
      className: 'icon-btn dialog-close',
      attrs: { type: 'button', autofocus: '', 'data-dialog-close': '', 'aria-label': closeLabel },
    },
    [createIcon('close')],
  );
  close.addEventListener('click', () => dialog.close());
  return element('div', { className: 'dialog-heading' }, [
    element('h2', { className: 'title-large', text: title, attrs: { id: titleId } }),
    close,
  ]);
}

/** A click that lands on the dialog itself, not on its content, is a click on the backdrop. */
export function closeOnBackdrop(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}
