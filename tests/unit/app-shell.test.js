import { beforeEach, describe, expect, it, vi } from 'vitest';

import '../../js/components/register.js';

function mountShell(path = '/') {
  window.history.replaceState({}, '', path);
  document.body.innerHTML = '<app-shell><article id="main-content">Page content</article></app-shell>';
  return document.querySelector('app-shell');
}

function currentRoutes(shell) {
  return ['[data-desktop-nav]', 'mobile-nav'].map((nav) =>
    [...shell.querySelectorAll(`${nav} a[aria-current="page"]`)].map((link) => link.textContent),
  );
}

describe('shared application shell', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.clear();
  });

  it('renders one English shell with a skip link and landmarks', () => {
    const shell = mountShell('/');
    expect(shell.querySelector('.skip-link').getAttribute('href')).toBe('#main-content');
    expect(shell.querySelector('header')).not.toBeNull();
    expect(shell.querySelector('nav[aria-label="Mobile navigation"]')).not.toBeNull();
    expect(shell.querySelector('#main-content').textContent).toBe('Page content');
    expect(shell.textContent).toContain(String(new Date().getFullYear()));
    expect(shell.querySelector('.site-footer').textContent).toContain(
      'This product uses the TMDB API but is not endorsed or certified by TMDB.',
    );
    expect(shell.querySelector('.site-footer a[href="https://www.themoviedb.org/"] img').alt).toBe('TMDB');
  });

  it('links to the privacy page and the portfolio from every page', () => {
    const [privacy, link] = mountShell('/').querySelectorAll('.site-footer .text-link');
    expect(privacy.getAttribute('href')).toBe('./privacy.html');
    expect(link.textContent).toBe('View portfolio');
    expect(link.getAttribute('href')).toBe('https://fredyquintero.netlify.app/');
  });

  it('submits trimmed search text in a composed event', () => {
    const shell = mountShell('/');
    const listener = vi.fn();
    shell.addEventListener('movieverse:search', listener);
    const input = shell.querySelector('input[type="search"]');
    input.value = '  Alien  ';
    input.form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0][0].detail).toEqual({ query: 'Alien' });
  });

  it('opens and closes search with focus restoration and Escape', () => {
    const shell = mountShell('/');
    const open = shell.querySelector('[data-search-open]');
    const input = shell.querySelector('input[type="search"]');
    open.focus();
    open.click();

    expect(open.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(input);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(open.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(open);
  });

  it('opens a browse dialog from the menu and restores the focus when it closes', () => {
    const shell = mountShell('/');
    const menu = shell.querySelector('[data-menu-button]');
    const dialog = shell.querySelector('dialog[data-sidebar]');
    menu.focus();
    menu.click();

    expect(dialog.open).toBe(true);
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('filter-sheet-title');
    expect(dialog.querySelector('#filter-sheet-title').textContent).toBe('Browse');
    expect(document.activeElement).toBe(dialog.querySelector('[data-dialog-close]'));

    dialog.querySelector('[data-dialog-close]').click();
    expect(dialog.open).toBe(false);
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menu);
  });

  it('only offers controls that do something when browsing', () => {
    const shell = mountShell('/');
    shell.querySelector('app-sidebar').setGenres('movie', [{ id: 28, name: 'Action' }]);
    shell.querySelector('[data-menu-button]').click();
    const dialog = shell.querySelector('dialog');

    const names = [...dialog.querySelectorAll('button')].map(
      (button) => button.getAttribute('aria-label') ?? button.textContent,
    );
    expect(names).toEqual(['Close browse menu', 'Movies', 'Series']);
  });

  it('switches the menu between the genres of movies and of series', () => {
    const shell = mountShell('/');
    const sidebar = shell.querySelector('app-sidebar');
    sidebar.setGenres('movie', [{ id: 28, name: 'Action' }]);
    sidebar.setGenres('tv', [{ id: 10765, name: 'Sci-Fi & Fantasy' }]);
    shell.querySelector('[data-menu-button]').click();
    expect(shell.querySelector('dialog a[href^="./tv-list.html"]')).toBeNull();
    shell.querySelector('[data-browse-type="tv"]').click();
    expect(shell.querySelector('dialog a[href="./tv-list.html?genre=10765&name=Sci-Fi+%26+Fantasy"]')).not.toBeNull();
    expect(shell.querySelector('dialog a[href="./tv-list.html?language=es&name=Spanish"]')).not.toBeNull();
    expect(shell.querySelector('dialog a[href^="./movie-list.html"]')).toBeNull();
    expect(document.activeElement).toBe(shell.querySelector('[data-browse-type="tv"][aria-pressed="true"]'));
  });

  it('adds genres that arrive while the menu is open without moving the focus', () => {
    const shell = mountShell('/');
    shell.querySelector('[data-menu-button]').click();
    const close = shell.querySelector('[data-dialog-close]');
    shell.querySelector('app-sidebar').setGenres('movie', [{ id: 28, name: 'Action & Adventure' }]);

    expect(shell.querySelector('dialog a[href="./movie-list.html?genre=28&name=Action+%26+Adventure"]')).not.toBeNull();
    expect(shell.querySelector('dialog a[href="./movie-list.html?language=es&name=Spanish"]')).not.toBeNull();
    expect(document.activeElement).toBe(close);
  });

  it('keeps unapplied filter values when the window is resized', () => {
    const shell = mountShell('/movie-list.html');
    shell.querySelector('app-sidebar').catalogueFilters = {
      state: { kind: 'all', year: null, minRating: null, sort: 'popularity.desc' },
      genres: [],
    };
    shell.dispatchEvent(new CustomEvent('movieverse:open-sheet', { detail: { mode: 'filters' } }));
    expect(shell.querySelector('#filter-sheet-title').textContent).toBe('Filters');
    shell.querySelector('dialog input[name="year"]').value = '1999';
    window.dispatchEvent(new Event('resize'));

    expect(shell.querySelector('dialog input[name="year"]').value).toBe('1999');
  });

  it('stores the theme only when the person chooses it', () => {
    const shell = mountShell('/');
    const button = shell.querySelector('[data-theme-button]');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('theme')).toBeNull();
    button.click();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(button.getAttribute('aria-label')).toBe('Switch to dark theme');
    expect(localStorage.getItem('theme')).toBe('light');
  });

  it.each([
    ['/', 'Home'],
    ['/index.html', 'Home'],
    ['/MovieVerse/', 'Home'],
    ['/movie-list.html', 'Movies'],
    ['/MovieVerse/movie-list', 'Movies'],
    ['/movie-list.html?query=Alien&year=2026', 'Movies'],
    ['/movie-list.html?genre=28&name=Action', 'Movies'],
    ['/movie-list.html?language=es&name=Spanish', 'Movies'],
    ['/movie-list.html?view=favorites&year=2026', 'Saved'],
    ['/MovieVerse/movie-list?view=favorites', 'Saved'],
    ['/tv-list.html', 'Series'],
    ['/MovieVerse/tv-list?query=dark', 'Series'],
    ['/tv-list.html?view=favorites', 'Saved'],
    ['/all-list.html?view=favorites', 'Saved'],
  ])('marks the current section, with or without extension: %s', (path, label) => {
    expect(currentRoutes(mountShell(path))).toEqual([[label], [label]]);
  });

  it('marks no section on a movie page and links Movies to the whole catalogue', () => {
    expect(currentRoutes(mountShell('/all-list.html?query=dune'))).toEqual([[], []]);
    const shell = mountShell('/detail.html?id=1');
    expect(currentRoutes(shell)).toEqual([[], []]);
    for (const nav of ['[data-desktop-nav]', 'mobile-nav']) {
      expect([...shell.querySelectorAll(`${nav} a`)].map((link) => link.getAttribute('href'))).toEqual([
        './index.html',
        './movie-list.html',
        './tv-list.html',
        './all-list.html?view=favorites',
      ]);
    }
  });
});
