import { afterEach, describe, expect, it } from 'vitest';

import { createPageRuntime } from '../../js/pages/page-runtime.js';

function mountContent() {
  document.body.innerHTML = '<main id="main-content"></main>';
  return document.querySelector('#main-content');
}

describe('page runtime QA fixtures', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    document.body.innerHTML = '';
  });

  it('uses deterministic ready fixtures when the URL requests visual QA mode', async () => {
    const content = mountContent();
    window.history.replaceState({}, '', '/index.html?qaFixture=ready');

    const runtime = createPageRuntime({ content });

    await expect(runtime.client.getPopularMovies()).resolves.toMatchObject({
      results: [{ id: 1 }, { id: 2 }, { id: 4 }],
      total_pages: 1,
    });
    await expect(runtime.client.getMovie(1)).resolves.toMatchObject({
      id: 1,
      title: 'Test Movie',
      casts: {
        cast: expect.arrayContaining([expect.objectContaining({ id: 3, name: 'Test Actor' })]),
      },
    });
  });

  it('ignores unknown qaFixture values and leaves the normal TMDb client in place', async () => {
    const content = mountContent();
    window.history.replaceState({}, '', '/index.html?qaFixture=unknown');

    const runtime = createPageRuntime({ content });

    await expect(runtime.client.getPopularMovies()).rejects.toMatchObject({ kind: 'configuration' });
  });
});
