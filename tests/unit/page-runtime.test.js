import { afterEach, describe, expect, it } from 'vitest';

import { createPageRuntime } from '../../js/pages/page-runtime.js';

function mountContent() {
  document.body.innerHTML = '<main id="main-content"></main>';
  return document.querySelector('#main-content');
}

describe('page runtime client selection', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    document.body.innerHTML = '';
  });

  it('never replaces the production client based on public URL parameters', async () => {
    const content = mountContent();
    window.history.replaceState({}, '', '/index.html?qaFixture=ready');

    const runtime = createPageRuntime({ content });

    await expect(runtime.client.getPopularMovies()).rejects.toMatchObject({ kind: 'configuration' });
  });

  it('accepts an explicitly injected client for tests', async () => {
    const content = mountContent();
    const fixtureClient = {
      getPopularMovies: async () => ({ results: [{ id: 91, title: 'Injected movie' }] }),
    };

    const runtime = createPageRuntime({ content, client: fixtureClient });

    await expect(runtime.client.getPopularMovies()).resolves.toEqual({
      results: [{ id: 91, title: 'Injected movie' }],
    });
  });
});
