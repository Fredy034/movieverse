'use strict';

import { element } from '../dom.js';

export class AppShell extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = 'true';
    const pageContent = [...this.childNodes];

    const header = document.createElement('app-header');
    const sheet = document.createElement('app-sidebar');
    this.replaceChildren(
      element('a', { className: 'skip-link', text: 'Skip to content', attrs: { href: '#main-content' } }),
      header,
      document.createElement('mobile-nav'),
      element('main', {}, pageContent),
      element('footer', { className: 'site-footer' }, [
        element('p', { text: 'This product uses the TMDb API but is not endorsed or certified by TMDb.' }),
        element('p', { text: `© ${new Date().getFullYear()} MovieVerse · Fredy Quintero` }),
      ]),
      sheet,
    );

    this.addEventListener('movieverse:open-sheet', (event) => {
      sheet.open(event.detail?.mode);
      header.menuButton.setAttribute('aria-expanded', String(event.detail?.mode === 'browse'));
    });
    sheet.dialog.addEventListener('close', () => header.menuButton.setAttribute('aria-expanded', 'false'));
  }
}
