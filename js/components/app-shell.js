'use strict';

import { element } from '../dom.js';

const PORTFOLIO_URL = 'https://fredyquintero.netlify.app/';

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
        element('p', {}, [
          `© ${new Date().getFullYear()} MovieVerse · Designed and built by Fredy Quintero · `,
          element('a', { className: 'text-link', text: 'View portfolio', attrs: { href: PORTFOLIO_URL } }),
        ]),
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
