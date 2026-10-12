import { describe, expect, it } from 'vitest';

import { formatRuntime } from '../../js/formatters.js';

describe('runtime formatting', () => {
  it('formats total minutes as hours and minutes', () => {
    expect(formatRuntime(97)).toBe('1h 37min');
  });

  it('keeps the unavailable fallback for missing runtime', () => {
    expect(formatRuntime(null)).toBe('Runtime unavailable');
  });
});
