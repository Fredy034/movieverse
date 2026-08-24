import { beforeEach, describe, expect, it, vi } from 'vitest';

import '../../js/components/register.js';

function mountShell(path = '/') {
  window.history.replaceState({}, '', path);
  document.body.innerHTML = '<app-shell><article id="main-content">Page content</article></app-shell>';
  return document.querySelector('app-shell');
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
    expect(shell.querySelector('nav[aria-label="Movie filters"]')).not.toBeNull();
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
    expect(document.activeElement).toBe(shell.querySelector('[data-sidebar] a'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menu);
  });

  it('preserves an open menu and its focus when genres arrive', async () => {
    const shell = mountShell('/');
    shell.querySelector('[data-menu-button]').click();
    const sidebar = shell.querySelector('app-sidebar');
    sidebar.genres = [{ id: 28, name: 'Action' }];
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sidebar.querySelector('[data-sidebar]').classList.contains('active')).toBe(true);
    expect(document.activeElement).toBe(sidebar.querySelector('a'));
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
});
