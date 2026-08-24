import { describe, expect, it } from 'vitest';

describe('test environment', () => {
  it('loads the MovieVerse test setup', () => {
    expect(globalThis.__MOVIEVERSE_TEST_READY__).toBe(true);
  });
});
