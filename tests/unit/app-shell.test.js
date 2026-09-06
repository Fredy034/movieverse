import { beforeEach, describe, expect, it, vi } from 'vitest';

import '../../js/components/register.js';

function mountShell(path = '/') {
  window.history.replaceState({}, '', path);
  document.body.innerHTML = '<app-shell><article id="main-content">Page content</article></app-shell>';
  return document.querySelector('app-shell');
}

function setViewport(width) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

describe('shared application shell', () => {
  beforeEach(() => {
    setViewport(390);
    document.documentElement.removeAttribute('data-theme');
    localStorage.clear();
  });

  it('renders one English shell with a skip link and landmarks', () => {
    const shell = mountShell('/');
    expect(shell.querySelector('.skip-link').getAttribute('href')).toBe('#main-content');
    expect(shell.querySelector('header')).not.toBeNull();
    expect(shell.querySelector('[data-sidebar]')).not.toBeNull();
    expect(shell.querySelector('nav[aria-label="Mobile navigation"]')).not.toBeNull();
    expect(shell.querySelector('#main-content').textContent).toBe('Page content');
    expect(shell.textContent).toContain(String(new Date().getFullYear()));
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

  it('opens and closes the menu with focus restoration', async () => {
    const shell = mountShell('/');
    const menu = shell.querySelector('[data-menu-button]');
    menu.focus();
    menu.click();
    await new Promise((resolve) => setTimeout(resolve, 60));

    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(shell.querySelector('[data-sidebar]').classList.contains('active')).toBe(true);
    expect(document.activeElement).toBe(shell.querySelector('[data-filter-close]'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menu);
  });

  it('renders the mobile filters as a modal dialog with explicit controls', () => {
    const shell = mountShell('/');
    const dialog = shell.querySelector('[data-sidebar]');

    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('filter-sheet-title');
    expect(shell.querySelector('#filter-sheet-title').textContent).toBe('Filters');
    expect(dialog.querySelector('[data-filter-close]').getAttribute('aria-label')).toBe('Close filters');
    expect(dialog.querySelector('button[data-filter-apply]').textContent).toBe('Apply filters');
    expect(dialog.querySelector('button[data-filter-clear]').textContent).toBe('Clear filters');
  });

  it('cycles focus from the last filter control to the first', () => {
    const shell = mountShell('/');
    shell.querySelector('[data-menu-button]').click();
    const dialog = shell.querySelector('[data-sidebar]');
    const focusable = [
      ...dialog.querySelectorAll('a[href], button:not([disabled]), select:not([disabled]), input:not([disabled])'),
    ];
    const first = focusable[0];
    const last = focusable.at(-1);
    last.focus();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));

    expect(document.activeElement).toBe(first);
  });

  it('keeps the desktop filters as labeled navigation', () => {
    setViewport(1024);
    const shell = mountShell('/');
    const navigation = shell.querySelector('[data-sidebar]');

    expect(navigation.tagName).toBe('NAV');
    expect(navigation.getAttribute('aria-label')).toBe('Movie filters');
    expect(navigation.hasAttribute('aria-modal')).toBe(false);
  });

  it('does not trap Tab focus for desktop filter navigation', () => {
    setViewport(1024);
    const shell = mountShell('/');
    shell.setMenu(true);
    const navigation = shell.querySelector('[data-sidebar]');
    const focusable = [...navigation.querySelectorAll('a[href], button:not([disabled])')];
    focusable.at(-1).focus();
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });

    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });

  it('preserves an open menu and its focus when genres arrive', async () => {
    const shell = mountShell('/');
    shell.querySelector('[data-menu-button]').click();
    const sidebar = shell.querySelector('app-sidebar');
    sidebar.genres = [{ id: 28, name: 'Action' }];
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sidebar.querySelector('[data-sidebar]').classList.contains('active')).toBe(true);
    expect(document.activeElement).toBe(sidebar.querySelector('[data-filter-close]'));
  });

  it('initializes and persists the theme with accurate state', () => {
    localStorage.setItem('theme', 'dark');
    const shell = mountShell('/');
    const button = shell.querySelector('[data-theme-button]');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
  });

  it('renders encoded genre and language links and current navigation', () => {
    const shell = mountShell('/movie-list.html?view=favorites');
    shell.querySelector('app-sidebar').genres = [{ id: 28, name: 'Action & Adventure' }];

    expect(shell.querySelector('a[href="./movie-list.html?genre=28&name=Action+%26+Adventure"]')).not.toBeNull();
    expect(shell.querySelector('a[href="./movie-list.html?language=es&name=Spanish"]')).not.toBeNull();
    expect(
      shell.querySelector('mobile-nav a[href="./movie-list.html?view=favorites"]').getAttribute('aria-current'),
    ).toBe('page');
  });

  it.each([
    '/movie-list.html?query=Alien&year=2026',
    '/movie-list.html?genre=28&name=Action',
    '/movie-list.html?language=es&name=Spanish',
  ])('marks Movies current across catalogue query variants: %s', (path) => {
    const shell = mountShell(path);

    expect(
      shell
        .querySelector('[data-desktop-nav] a[href="./movie-list.html?genre=28&name=Action"]')
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(
      shell.querySelector('mobile-nav a[href="./movie-list.html?genre=28&name=Action"]').getAttribute('aria-current'),
    ).toBe('page');
    expect(shell.querySelector('[data-desktop-nav] a[href="#movie-filters"]').hasAttribute('aria-current')).toBe(false);
    expect(shell.querySelector('mobile-nav a[href="#movie-filters"]').hasAttribute('aria-current')).toBe(false);
  });

  it('marks Saved current when favorites retains filters', () => {
    const shell = mountShell('/movie-list.html?view=favorites&year=2026&minRating=7');

    expect(
      shell.querySelector('[data-desktop-nav] a[href="./movie-list.html?view=favorites"]').getAttribute('aria-current'),
    ).toBe('page');
    expect(
      shell.querySelector('mobile-nav a[href="./movie-list.html?view=favorites"]').getAttribute('aria-current'),
    ).toBe('page');
    expect(
      shell
        .querySelector('[data-desktop-nav] a[href="./movie-list.html?genre=28&name=Action"]')
        .hasAttribute('aria-current'),
    ).toBe(false);
  });

  it('marks Home current for the bare root route in desktop and mobile navigation', () => {
    const shell = mountShell('/');

    expect(shell.querySelector('[data-desktop-nav] a[href="./index.html"]').getAttribute('aria-current')).toBe('page');
    expect(shell.querySelector('mobile-nav a[href="./index.html"]').getAttribute('aria-current')).toBe('page');
  });

  it('opens filters from the mobile Genres route', () => {
    const shell = mountShell('/');

    shell.querySelector('mobile-nav a[href="#movie-filters"]').click();

    expect(shell.querySelector('[data-menu-button]').getAttribute('aria-expanded')).toBe('true');
    expect(shell.querySelector('[data-sidebar]').classList.contains('active')).toBe(true);
  });
});
