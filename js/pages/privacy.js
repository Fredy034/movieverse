'use strict';

import { closeOnBackdrop, createDialogHeader } from '../components/dialog.js';
import { element } from '../dom.js';
import { clearSavedData } from '../saved-data.js';
import { initializeTheme } from '../theme.js';
import { connectShell, createPageRuntime } from './page-runtime.js';

function confirmClear(onConfirm) {
  const dialog = element('dialog', { className: 'confirm-dialog', attrs: { 'aria-labelledby': 'clear-title' } });
  const confirm = element('button', { className: 'btn btn--primary', text: 'Clear data', attrs: { type: 'button' } });
  confirm.addEventListener('click', () => {
    dialog.close();
    onConfirm();
  });
  dialog.append(
    createDialogHeader({ title: 'Clear saved data?', titleId: 'clear-title', closeLabel: 'Cancel', dialog }),
    element('div', { className: 'confirm-dialog__body' }, [
      element('p', {
        text: 'Your saved movies, your saved series and your theme will be removed from this device. This can’t be undone.',
      }),
      confirm,
    ]),
  );
  closeOnBackdrop(dialog);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

const runtime = createPageRuntime();
connectShell(runtime);
Promise.resolve(runtime.loadGenres()).catch(() => {});

const clearButton = document.querySelector('[data-clear-data]');
clearButton.addEventListener('click', () => {
  confirmClear(() => {
    clearSavedData(runtime.storage);
    document.querySelector('app-header').updateTheme(initializeTheme());
    document.querySelector('[data-clear-status]').textContent = 'Your saved data was cleared from this device.';
  });
});
// Disabled in the page until it works, so that an early click is not lost.
clearButton.disabled = false;
