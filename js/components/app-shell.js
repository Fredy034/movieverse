'use strict';

import { element } from '../dom.js';

export class AppShell extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = 'true';
    const pageContent = [...this.childNodes];
    this.replaceChildren();

    const skip = element('a', { className: 'skip-link', text: 'Skip to content', attrs: { href: '#main-content' } });
    const header = document.createElement('app-header');
    const sidebar = document.createElement('app-sidebar');
    const overlay = element('button', {
      className: 'overlay',
      attrs: { type: 'button', 'aria-label': 'Close movie filters', 'data-overlay': '' },
    });
    const main = element('main');
    main.append(sidebar, overlay, ...pageContent);
    const mobile = document.createElement('mobile-nav');
    this.append(skip, header, mobile, main);

    this.openMenu = false;
    this.addEventListener('movieverse:menu-toggle', () => this.setMenu(!this.openMenu));
    overlay.addEventListener('click', () => this.setMenu(false));
    this.handleEscape = (event) => {
      if (event.key === 'Escape' && this.openMenu) this.setMenu(false);
    };
    document.addEventListener('keydown', this.handleEscape);
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.handleEscape);
  }

  setMenu(expanded) {
    this.openMenu = expanded;
    const navigation = this.querySelector('[data-sidebar]');
    const overlay = this.querySelector('[data-overlay]');
    const header = this.querySelector('app-header');
    navigation.classList.toggle('active', expanded);
    overlay.classList.toggle('active', expanded);
    header.setMenuExpanded(expanded);
    if (expanded) setTimeout(() => this.querySelector('#movie-filters a')?.focus(), 50);
    else header.menuButton.focus();
  }
}
