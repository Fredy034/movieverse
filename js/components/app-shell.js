'use strict';

import { element } from '../dom.js';

function focusableWithin(node) {
  return [...node.querySelectorAll('a[href], button:not([disabled]), select:not([disabled]), input:not([disabled])')];
}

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
    const footer = element('footer', { className: 'site-footer' }, [
      element('p', {
        text: 'This product uses the TMDb API but is not endorsed or certified by TMDb.',
      }),
      element('p', { text: `© ${new Date().getFullYear()} MovieVerse` }),
    ]);
    this.append(skip, header, mobile, main, footer);

    this.openMenu = false;
    this.addEventListener('movieverse:menu-toggle', () => this.setMenu(!this.openMenu));
    overlay.addEventListener('click', () => this.setMenu(false));
    this.handleKeydown = (event) => {
      if (event.key === 'Escape' && this.openMenu) {
        this.setMenu(false);
        return;
      }
      const sidebar = this.querySelector('[data-sidebar]');
      if (event.key === 'Tab' && this.openMenu && sidebar.getAttribute('role') === 'dialog') {
        const items = focusableWithin(sidebar);
        const first = items[0];
        const last = items.at(-1);
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    this.handleResize = () => this.querySelector('app-sidebar').render();
    document.addEventListener('keydown', this.handleKeydown);
    window.addEventListener('resize', this.handleResize);
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.handleKeydown);
    window.removeEventListener('resize', this.handleResize);
  }

  setMenu(expanded) {
    this.openMenu = Boolean(expanded);
    const sidebar = this.querySelector('app-sidebar');
    const overlay = this.querySelector('[data-overlay]');
    const header = this.querySelector('app-header');
    sidebar.setMenu(this.openMenu);
    overlay.classList.toggle('active', this.openMenu);
    header.setMenuExpanded(this.openMenu);
    if (this.openMenu) this.querySelector('[data-filter-close], #movie-filters a')?.focus();
    else header.menuButton.focus();
  }
}
