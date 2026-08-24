'use strict';

import { createMovieCard } from '../components/movie-card.js';
import { renderError } from '../components/view-state.js';
import { clear, element, setImageSource } from '../dom.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { normalizeMovieCollection, normalizeMovieSummary } from '../normalizers.js';
import { beginPage, connectShell, createPageRuntime, endPage } from './page-runtime.js';

const COLLECTIONS = [
  ['/movie/upcoming', 'Upcoming movies'],
  ['/trending/movie/week', 'Trending this week'],
  ['/movie/top_rated', 'Top rated movies'],
];

function card(movie, runtime) {
  return createMovieCard(movie, {
    favorite: isFavorite(runtime.storage, movie.id),
    onToggleFavorite: (id) => toggleFavorite(runtime.storage, id).saved,
  });
}

export async function renderHome(runtime) {
  beginPage(runtime, 'Loading movies…');
  try {
    Promise.resolve(runtime.loadGenres()).catch(() => {});
    const [popular, ...collections] = await Promise.all([
      runtime.client.getPopularMovies(),
      ...COLLECTIONS.map(([path]) => runtime.client.getHomeCollection(path)),
    ]);
    clear(runtime.content);
    const heroMovie = normalizeMovieSummary(popular.results?.[0] ?? {});
    const hero = element('section', { className: 'banner', attrs: { 'aria-labelledby': 'hero-title' } });
    const image = element('img', { className: 'img-cover', attrs: { alt: '' } });
    setImageSource(image, heroMovie.posterUrl, './assets/poster-bg-icon.png');
    hero.append(image, element('h1', { className: 'heading', text: heroMovie.title, attrs: { id: 'hero-title' } }));
    runtime.content.append(hero);

    COLLECTIONS.forEach(([, title], index) => {
      const section = element('section', { className: 'movie-list' });
      section.append(element('h2', { className: 'title-large', text: title }));
      const slider = element('div', { className: 'slider-inner' });
      for (const movie of normalizeMovieCollection(collections[index])) slider.append(card(movie, runtime));
      section.append(slider);
      runtime.content.append(section);
    });
  } catch {
    clear(runtime.content).append(
      renderError({ message: 'Movies could not be loaded.', onRetry: () => renderHome(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

if (document.querySelector('[data-page="home"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderHome(runtime);
}
