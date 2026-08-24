'use strict';

import { renderEmpty, renderError } from '../components/view-state.js';
import { clear, element } from '../dom.js';
import { getFavorites } from '../favorites.js';
import { readListState } from '../url-state.js';
import { beginPage, connectShell, createPageRuntime, endPage, renderMovieGrid } from './page-runtime.js';

function headingFor(state) {
  if (state.kind === 'search') return `Results for “${state.query}”`;
  if (state.kind === 'favorites') return 'Saved movies';
  return `All ${state.name} Movies`;
}

async function loadPage(runtime, state, page = 1) {
  if (state.kind === 'search') return runtime.client.searchMovies(state.query, page);
  if (state.kind === 'genre') return runtime.client.discoverMovies({ with_genres: state.genre }, page);
  if (state.kind === 'language') return runtime.client.discoverMovies({ with_original_language: state.language }, page);
  const results = await Promise.allSettled(
    getFavorites(runtime.storage).map((id) => runtime.client.getMovie(Number(id))),
  );
  return {
    results: results.filter((result) => result.status === 'fulfilled').map((result) => result.value),
    total_pages: 1,
  };
}

export async function renderMovieList(runtime) {
  const state = readListState(runtime.url);
  if (state.kind === 'invalid') {
    clear(runtime.content).append(renderError({ message: 'Choose a valid movie list to continue.' }));
    endPage(runtime);
    return;
  }
  beginPage(runtime, 'Loading movies…');
  try {
    Promise.resolve(runtime.loadGenres()).catch(() => {});
    const payload = await loadPage(runtime, state);
    clear(runtime.content);
    runtime.content.append(element('h1', { className: 'heading', text: headingFor(state) }));
    if (!Array.isArray(payload.results) || payload.results.length === 0) {
      runtime.content.append(renderEmpty('No movies found.'));
    } else {
      const grid = renderMovieGrid(payload, runtime);
      runtime.content.append(grid);
      let page = 1;
      if (Number(payload.total_pages) > 1) {
        const more = element('button', { className: 'btn load-more', text: 'Load more', attrs: { type: 'button' } });
        more.addEventListener('click', async () => {
          more.disabled = true;
          page += 1;
          const next = await loadPage(runtime, state, page);
          grid.append(...renderMovieGrid(next, runtime).children);
          more.disabled = false;
          if (page >= Number(payload.total_pages)) more.remove();
        });
        runtime.content.append(more);
      }
    }
  } catch {
    clear(runtime.content).append(
      renderError({ message: 'This movie list could not be loaded.', onRetry: () => renderMovieList(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

if (document.querySelector('[data-page="movie-list"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderMovieList(runtime);
}
