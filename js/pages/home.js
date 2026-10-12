'use strict';

import { createMovieCard } from '../components/movie-card.js';
import { renderError } from '../components/view-state.js';
import { clear, element, setImageSource } from '../dom.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { formatRuntime } from '../formatters.js';
import { normalizeMovieCollection } from '../normalizers.js';
import { genreUrl, movieUrl } from '../url-state.js';
import { beginPage, connectShell, createPageRuntime, endPage } from './page-runtime.js';

const COLLECTIONS = [
  ['/trending/movie/week', 'Trending now'],
  ['/movie/popular', 'Popular movies'],
  ['/movie/upcoming', 'Upcoming movies'],
  ['/movie/top_rated', 'Top rated movies'],
];

function card(movie, runtime) {
  return createMovieCard(movie, {
    favorite: isFavorite(runtime.storage, movie.id),
    onToggleFavorite: (id) => toggleFavorite(runtime.storage, id).saved,
    loadPreview: runtime.loadMoviePreview,
  });
}

function connectCarousel({ slides, dots, count, previous, next, onActivate }) {
  let active = 0;
  const setActive = (index) => {
    active = (index + slides.length) % slides.length;
    slides.forEach((slide, itemIndex) => {
      slide.hidden = itemIndex !== active;
      slide.setAttribute('aria-hidden', String(itemIndex !== active));
    });
    dots.forEach((dot, itemIndex) => dot.setAttribute('aria-pressed', String(itemIndex === active)));
    count.textContent = `${active + 1} / ${slides.length}`;
    onActivate?.(active);
  };
  previous.addEventListener('click', () => setActive(active - 1));
  next.addEventListener('click', () => setActive(active + 1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => setActive(index)));
  setActive(0);
  return setActive;
}

function createHeroSave(movie, runtime) {
  let saved = isFavorite(runtime.storage, movie.id);
  const save = element('button', {
    className: `btn btn-secondary has-state ${saved ? 'saved' : 'removed'}`,
    attrs: {
      type: 'button',
      'aria-pressed': String(saved),
      'aria-label': `${saved ? 'Remove' : 'Save'} ${movie.title} ${saved ? 'from' : 'to'} favorites`,
      'data-carousel-save': '',
    },
    text: saved ? 'Saved' : 'Save',
  });
  save.addEventListener('click', () => {
    saved = toggleFavorite(runtime.storage, movie.id).saved;
    save.classList.toggle('saved', saved);
    save.classList.toggle('removed', !saved);
    save.setAttribute('aria-pressed', String(saved));
    save.setAttribute('aria-label', `${saved ? 'Remove' : 'Save'} ${movie.title} ${saved ? 'from' : 'to'} favorites`);
    save.textContent = saved ? 'Saved' : 'Save';
  });
  return save;
}

function createFeaturedSlide(movie, index, genreNames, runtime) {
  const image = element('img', {
    className: 'featured-backdrop img-cover',
    attrs: { alt: '', loading: index === 0 ? 'eager' : 'lazy' },
  });
  setImageSource(image, movie.backdropUrl, movie.posterUrl);
  const genres = movie.genreIds
    .map((genreId) => genreNames.get(genreId))
    .filter(Boolean)
    .join(', ');
  const content = element('div', { className: 'featured-content' }, [
    element('p', { className: 'featured-eyebrow', text: 'Featured movie' }),
    element(index === 0 ? 'h1' : 'h2', { className: 'heading', text: movie.title }),
    element('div', { className: 'meta-list featured-meta' }, [
      element('span', { className: 'meta-item', text: movie.releaseYear }),
      element('span', {
        className: 'meta-item',
        attrs: { 'data-featured-runtime': '' },
        text: movie.runtime ? formatRuntime(movie.runtime) : 'Loading runtime…',
      }),
      element('span', { className: 'meta-item card-badge', text: movie.ratingLabel }),
    ]),
  ]);
  if (genres) content.append(element('p', { className: 'genre featured-genres', text: genres }));
  content.append(
    element('p', { className: 'featured-overview', text: movie.overview }),
    element('div', { className: 'featured-actions' }, [
      element('a', { className: 'btn', attrs: { href: movieUrl(movie.id) }, text: 'More info' }),
      createHeroSave(movie, runtime),
    ]),
  );
  return element(
    'article',
    {
      className: 'featured-slide',
      attrs: {
        role: 'group',
        'aria-roledescription': 'slide',
        'aria-label': `${index + 1} of featured movies`,
      },
    },
    [image, content],
  );
}

function createFeaturedCarousel(movies, genreNames, runtime) {
  const carousel = element('section', {
    className: 'featured-carousel',
    attrs: { 'aria-label': 'Featured movies', 'aria-roledescription': 'carousel' },
  });
  const slides = movies.map((movie, index) => createFeaturedSlide(movie, index, genreNames, runtime));
  const previous = element('button', {
    className: 'icon-btn',
    attrs: { type: 'button', 'aria-label': 'Previous featured movie', 'data-carousel-previous': '' },
    text: '‹',
  });
  const next = element('button', {
    className: 'icon-btn',
    attrs: { type: 'button', 'aria-label': 'Next featured movie', 'data-carousel-next': '' },
    text: '›',
  });
  const dots = movies.map((movie) =>
    element('button', {
      className: 'featured-dot',
      attrs: {
        type: 'button',
        'aria-label': `Show ${movie.title}`,
        'aria-pressed': 'false',
        'data-carousel-dot': '',
      },
    }),
  );
  const count = element('p', {
    className: 'featured-count',
    attrs: { 'aria-live': 'polite', 'data-carousel-count': '' },
  });
  const dotsGroup = element(
    'div',
    { className: 'featured-dots', attrs: { 'aria-label': 'Choose featured movie' } },
    dots,
  );
  const runtimeLoads = new Map();
  const loadFeaturedRuntime = (index) => {
    const movie = movies[index];
    const runtimeLabel = slides[index].querySelector('[data-featured-runtime]');
    if (movie.runtime) return;
    if (!runtimeLoads.has(movie.id)) {
      runtimeLoads.set(
        movie.id,
        Promise.resolve(runtime.loadMoviePreview(movie.id))
          .then((details) => (Number.isFinite(details?.runtime) && details.runtime > 0 ? details.runtime : null))
          .catch(() => null),
      );
    }
    runtimeLoads.get(movie.id).then((minutes) => {
      runtimeLabel.textContent = formatRuntime(minutes);
    });
  };
  carousel.append(...slides, element('div', { className: 'featured-controls' }, [previous, dotsGroup, count, next]));
  connectCarousel({ slides, dots, count, previous, next, onActivate: loadFeaturedRuntime });
  return carousel;
}

function createGenreLinks(genres) {
  const links = element('nav', {
    className: 'genre-links',
    attrs: { id: 'browse-genres', 'aria-label': 'Browse by genre', tabindex: '0' },
  });
  for (const genre of genres)
    links.append(element('a', { attrs: { href: genreUrl(genre.id, genre.name) }, text: genre.name }));
  return links;
}

function createCollection(title, collection, runtime) {
  const section = element('section', { className: 'movie-list' });
  section.append(
    element('div', { className: 'title-wrapper' }, [element('h2', { className: 'title-large', text: title })]),
  );
  const slider = element('div', { className: 'slider-inner' });
  for (const movie of normalizeMovieCollection(collection)) slider.append(card(movie, runtime));
  section.append(element('div', { className: 'slider-list', attrs: { tabindex: '0', 'aria-label': title } }, [slider]));
  return section;
}

export async function renderHome(runtime) {
  beginPage(runtime, 'Loading movies…');
  try {
    const [genrePayload, popular, ...collections] = await Promise.all([
      Promise.resolve(runtime.loadGenres()).catch(() => ({ genres: [] })),
      runtime.client.getPopularMovies(),
      ...COLLECTIONS.map(([path]) => runtime.client.getHomeCollection(path)),
    ]);
    const genres = (Array.isArray(genrePayload?.genres) ? genrePayload.genres : [])
      .filter((genre) => Number(genre?.id) > 0 && typeof genre.name === 'string' && genre.name.trim())
      .map((genre) => ({ id: Number(genre.id), name: genre.name.trim() }));
    const genreNames = new Map(genres.map((genre) => [genre.id, genre.name]));
    clear(runtime.content);
    const heroMovies = normalizeMovieCollection(popular).slice(0, 10);
    if (heroMovies.length) runtime.content.append(createFeaturedCarousel(heroMovies, genreNames, runtime));

    COLLECTIONS.forEach(([, title], index) => {
      runtime.content.append(createCollection(title, collections[index], runtime));
    });
    if (genres.length) runtime.content.append(createGenreLinks(genres));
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
