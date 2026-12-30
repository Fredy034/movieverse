import { describe, expect, it } from 'vitest';

import { formatCurrency, formatLanguage, formatRuntime } from '../../js/formatters.js';

describe('runtime formatting', () => {
  it('formats total minutes as hours and minutes', () => {
    expect(formatRuntime(97)).toBe('1h 37min');
  });

  it('keeps the unavailable fallback for missing runtime', () => {
    expect(formatRuntime(null)).toBe('Runtime unavailable');
  });
});

describe('currency and language', () => {
  it('writes amounts without cents and languages by name', () => {
    expect(formatCurrency(190000000)).toBe('$190,000,000');
    expect(formatCurrency(0)).toBe('Undisclosed');
    expect(formatLanguage('sv')).toBe('Swedish');
    expect(formatLanguage('cn')).toBe('Cantonese');
    expect(formatLanguage('Language unavailable')).toBe('Unavailable');
  });
});
