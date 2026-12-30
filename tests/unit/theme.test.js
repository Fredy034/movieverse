import { beforeEach, describe, expect, it } from 'vitest';

import { preferredTheme } from '../../js/theme.js';

describe('preferred theme', () => {
  beforeEach(() => localStorage.clear());

  it('follows the choice, then the system, and is dark without any preference', () => {
    expect(preferredTheme(localStorage)).toBe('dark');
    expect(preferredTheme(localStorage, { matches: false })).toBe('dark');
    expect(preferredTheme(localStorage, { matches: true })).toBe('light');
    localStorage.setItem('theme', 'dark');
    expect(preferredTheme(localStorage, { matches: true })).toBe('dark');
  });
});
