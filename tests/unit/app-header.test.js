import { beforeEach, describe, expect, it } from 'vitest';

import '../../js/components/register.js';

describe('app header', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('renders four routes, centered search, and an action-named persistent theme toggle', () => {
    const header = document.createElement('app-header');
    document.body.append(header);

    expect(header.querySelector('.logo').textContent.trim()).toBe('MOVIEVERSE');
    expect(header.querySelector('.logo img')).toBeNull();

    expect([...header.querySelectorAll('[data-desktop-nav] a')].map((link) => link.textContent.trim())).toEqual([
      'Home',
      'Movies',
      'Series',
      'Saved',
    ]);
    expect(header.querySelector('[data-desktop-nav] a[href="./index.html"]').getAttribute('aria-current')).toBe('page');
    expect(header.querySelector('input').placeholder).toBe('Movies, series and people…');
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

  it('keeps the current search in the field', () => {
    window.history.replaceState({}, '', '/movie-list.html?query=dune+two');
    const header = document.createElement('app-header');
    document.body.append(header);
    expect(header.querySelector('input').value).toBe('dune two');
    window.history.replaceState({}, '', '/');
  });

  it('keeps the desktop header free of a non-functional Genres route', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    const header = document.createElement('app-header');
    document.body.append(header);

    expect(header.querySelector('[data-filter-route]')).toBeNull();
  });
});
