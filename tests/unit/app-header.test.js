import { beforeEach, describe, expect, it, vi } from 'vitest';

import '../../js/components/register.js';

describe('app header', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('renders four routes, centered search, and an action-named persistent theme toggle', () => {
    const header = document.createElement('app-header');
    document.body.append(header);

    expect([...header.querySelectorAll('[data-desktop-nav] a')].map((link) => link.textContent.trim())).toEqual([
      'Home',
      'Movies',
      'Genres',
      'Saved',
    ]);
    expect(header.querySelector('[data-desktop-nav] a[href="./index.html"]').getAttribute('aria-current')).toBe('page');
    expect(header.querySelector('input').placeholder).toBe('Search movies, actors, genres…');
    expect(header.querySelector('[data-theme-button]').getAttribute('aria-label')).toMatch(
      /^Switch to (light|dark) theme$/,
    );
  });

  it('expands mobile search below the top row and restores focus on Escape', () => {
    const header = document.createElement('app-header');
    document.body.append(header);
    const trigger = header.querySelector('[data-search-open]');

    trigger.click();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-label')).toBe('Close search');
    expect(header.querySelector('[data-search-box]').getAttribute('data-open')).toBe('true');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(trigger.getAttribute('aria-label')).toBe('Open search');
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps the desktop Genres route as a normal filter anchor', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    const header = document.createElement('app-header');
    const onMenuToggle = vi.fn();
    header.addEventListener('movieverse:menu-toggle', onMenuToggle);
    document.body.append(header);

    header.querySelector('[data-filter-route]').click();

    expect(onMenuToggle).not.toHaveBeenCalled();
  });
});
