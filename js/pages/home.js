'use strict';

import { createMovieCard } from '../components/movie-card.js';
import { renderError } from '../components/view-state.js';
import { clear, element, setImageSource } from '../dom.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { normalizeMovieCollection, normalizeMovieSummary } from '../normalizers.js';
import { movieUrl } from '../url-state.js';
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
    loadPreview: runtime.loadMoviePreview,
  });
}

export async function renderHome(runtime) {
  beginPage(runtime, 'Loading movies…');
  try {
    const [genrePayload, popular, ...collections] = await Promise.all([
      Promise.resolve(runtime.loadGenres()).catch(() => ({ genres: [] })),
      runtime.client.getPopularMovies(),
      ...COLLECTIONS.map(([path]) => runtime.client.getHomeCollection(path)),
    ]);
    const genreNames = new Map(
      (Array.isArray(genrePayload?.genres) ? genrePayload.genres : [])
        .filter((genre) => Number(genre?.id) > 0 && typeof genre.name === 'string')
        .map((genre) => [Number(genre.id), genre.name.trim()]),
    );
    clear(runtime.content);
    const heroMovies = normalizeMovieCollection(popular).slice(0, 10);
    const hero = element('section', { className: 'banner', attrs: { 'aria-label': 'Popular movies' } });
    const bannerSlider = element('div', { className: 'banner-slider' });
    const controlInner = element('div', { className: 'control-inner' });
    heroMovies.forEach((summary, index) => {
      const raw = popular.results?.find((item) => Number(item.id) === summary.id) ?? {};
      const movie = normalizeMovieSummary(raw);
      const image = element('img', {
        className: 'img-cover',
        attrs: { alt: '', loading: index === 0 ? 'eager' : 'lazy' },
      });
      setImageSource(image, movie.backdropUrl, movie.posterUrl);
      const favorite = isFavorite(runtime.storage, movie.id);
      const save = element('button', {
        className: `btn-saved btn-secondary has-state ${favorite ? 'saved' : 'removed'}`,
        attrs: { type: 'button', 'aria-pressed': String(favorite), 'aria-label': `Save ${movie.title}` },
      });
      save.append(
        element('span', {
          className: 'material-symbols-outlined',
          attrs: { 'aria-hidden': 'true' },
          text: 'bookmark_add',
        }),
        element('span', { text: favorite ? 'Unsave' : 'Save' }),
      );
      save.addEventListener('click', () => {
        const saved = toggleFavorite(runtime.storage, movie.id).saved;
        save.classList.toggle('saved', saved);
        save.classList.toggle('removed', !saved);
        save.setAttribute('aria-pressed', String(saved));
        save.lastElementChild.textContent = saved ? 'Unsave' : 'Save';
      });
      const content = element('div', { className: 'banner-content' }, [
        element(index === 0 ? 'h1' : 'h2', { className: 'heading', text: movie.title }),
        element('div', { className: 'meta-list' }, [
          element('span', { className: 'meta-item', text: movie.releaseYear }),
          element('span', { className: 'meta-item card-badge', text: movie.ratingLabel }),
        ]),
      ]);
      const genres = movie.genreIds
        .map((genreId) => genreNames.get(genreId))
        .filter(Boolean)
        .join(', ');
      if (genres) content.append(element('p', { className: 'genre', text: genres }));
      content.append(element('p', { className: 'banner-text', text: movie.overview }));
      const actions = element('div', { className: 'meta-list saved-m' }, [
        element('a', { className: 'btn', attrs: { href: movieUrl(movie.id) } }, [
          element('span', { className: 'material-symbols-outlined', attrs: { 'aria-hidden': 'true' }, text: 'info' }),
          element('span', { text: 'More Info' }),
        ]),
        save,
      ]);
      content.append(actions);
      bannerSlider.append(
        element('div', { className: `slider-item${index === 0 ? ' active' : ''}` }, [image, content]),
      );
      const thumbnail = element('img', { className: 'img-cover', attrs: { alt: '', loading: 'lazy' } });
      setImageSource(thumbnail, movie.posterUrl, './assets/poster-bg-icon.png');
      const control = element(
        'button',
        {
          className: `poster-box slider-item${index === 0 ? ' active' : ''}`,
          attrs: { type: 'button', 'aria-label': `Show ${movie.title}`, 'aria-pressed': String(index === 0) },
        },
        [thumbnail],
      );
      control.addEventListener('click', () => {
        [...bannerSlider.children].forEach((item, itemIndex) => item.classList.toggle('active', itemIndex === index));
        [...controlInner.children].forEach((item, itemIndex) => {
          item.classList.toggle('active', itemIndex === index);
          item.setAttribute('aria-pressed', String(itemIndex === index));
        });
      });
      controlInner.append(control);
    });
    hero.append(bannerSlider, element('div', { className: 'slider-control' }, [controlInner]));
    runtime.content.append(hero);

    COLLECTIONS.forEach(([, title], index) => {
      const section = element('section', { className: 'movie-list' });
      section.append(
        element('div', { className: 'title-wrapper' }, [element('h2', { className: 'title-large', text: title })]),
      );
      const slider = element('div', { className: 'slider-inner' });
      for (const movie of normalizeMovieCollection(collections[index])) slider.append(card(movie, runtime));
      section.append(
        element('div', { className: 'slider-list', attrs: { tabindex: '0', 'aria-label': title } }, [slider]),
      );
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
