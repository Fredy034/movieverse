'use strict';

import { createIcon } from '../components/icon.js';
import { createRating } from '../components/rating.js';
import { createSaveButton } from '../components/save-button.js';
import { heroSkeleton, loadingRegion, railSkeleton } from '../components/skeleton.js';
import { renderError, renderSectionError } from '../components/view-state.js';
import { clear, element, setImageSource } from '../dom.js';
import { formatRuntime } from '../formatters.js';
import { normalizeMovieCollection } from '../normalizers.js';
import { genreUrl, movieUrl } from '../url-state.js';
import { connectShell, createPageRuntime, createRail, endPage, favoriteOptions, movieCard } from './page-runtime.js';

const COLLECTIONS = [
  ['trending', '/trending/movie/week', 'Trending now'],
  ['popular', '/movie/popular', 'Popular movies'],
  ['upcoming', '/movie/upcoming', 'Upcoming movies'],
  ['top-rated', '/movie/top_rated', 'Top rated movies'],
];
const HERO_MOVIES = 10;

function connectCarousel({ slides, dots, count, previous, next, onActivate }) {
  let active = 0;
  const setActive = (index) => {
    active = (index + slides.length) % slides.length;
    slides.forEach((slide, itemIndex) => {
      slide.hidden = itemIndex !== active;
    });
    dots.forEach((dot, itemIndex) => dot.setAttribute('aria-pressed', String(itemIndex === active)));
    count.textContent = `${active + 1} / ${slides.length}`;
    onActivate(active);
  };
  previous.addEventListener('click', () => setActive(active - 1));
  next.addEventListener('click', () => setActive(active + 1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => setActive(index)));
  setActive(0);
}

function createFeaturedSlide(movie, index, total, genreNames, runtime) {
  const genres = movie.genreIds
    .map((genreId) => genreNames.get(genreId))
    .filter(Boolean)
    .join(', ');
  return element(
    'div',
    {
      className: 'featured-slide',
      attrs: { role: 'group', 'aria-roledescription': 'slide', 'aria-label': `${index + 1} of ${total}` },
    },
    [
      element('img', { className: 'featured-backdrop img-cover', attrs: { alt: '' } }),
      element('div', { className: 'featured-content' }, [
        element('p', { className: 'eyebrow', text: 'Featured movie' }),
        element('h2', { className: 'heading', text: movie.title }),
        element('div', { className: 'meta-list featured-meta' }, [
          createRating(movie.ratingLabel),
          element('span', { className: 'meta-item', text: movie.releaseYear }),
          element('span', { className: 'meta-item', attrs: { 'data-featured-runtime': '', hidden: '' } }),
        ]),
        genres ? element('p', { className: 'featured-genres', text: genres }) : null,
        element('p', { className: 'featured-overview', text: movie.overview }),
        element('div', { className: 'featured-actions' }, [
          element('a', {
            className: 'btn btn--primary',
            text: 'More info',
            attrs: { href: movieUrl(movie.id), 'aria-label': `More info about ${movie.title}` },
          }),
          createSaveButton(movie, favoriteOptions(runtime, movie.id)),
        ]),
      ]),
    ],
  );
}

function carouselButton(icon, label, attribute) {
  return element('button', { className: 'icon-btn', attrs: { type: 'button', 'aria-label': label, [attribute]: '' } }, [
    createIcon(icon),
  ]);
}

function createFeaturedCarousel(movies, genreNames, runtime) {
  const slides = movies.map((movie, index) => createFeaturedSlide(movie, index, movies.length, genreNames, runtime));
  const previous = carouselButton('chevronLeft', 'Previous featured movie', 'data-carousel-previous');
  const next = carouselButton('chevronRight', 'Next featured movie', 'data-carousel-next');
  const dots = movies.map((movie) =>
    element('button', {
      className: 'featured-dot',
      attrs: { type: 'button', 'aria-label': `Show ${movie.title}`, 'data-carousel-dot': '' },
    }),
  );
  const count = element('p', {
    className: 'featured-count',
    attrs: { 'aria-live': 'polite', 'data-carousel-count': '' },
  });

  // Images and running times load when their slide is first shown.
  const shown = new Set();
  const loadSlide = (index) => {
    if (shown.has(index)) return;
    shown.add(index);
    const movie = movies[index];
    setImageSource(slides[index].querySelector('.featured-backdrop'), movie.backdropUrl, movie.posterUrl, {
      srcset: movie.backdropSet,
      sizes: '100vw',
    });
    const label = slides[index].querySelector('[data-featured-runtime]');
    Promise.resolve(movie.runtime ? movie : runtime.loadMoviePreview(movie.id))
      .then((details) => {
        if (!details?.runtime) return;
        label.textContent = formatRuntime(details.runtime);
        label.hidden = false;
      })
      .catch(() => {});
  };

  const carousel = element(
    'section',
    {
      className: 'featured-carousel',
      attrs: { 'aria-label': 'Featured movies', 'aria-roledescription': 'carousel' },
    },
    [
      ...slides,
      element('div', { className: 'featured-controls' }, [
        previous,
        element(
          'div',
          { className: 'featured-dots', attrs: { role: 'group', 'aria-label': 'Choose featured movie' } },
          dots,
        ),
        count,
        next,
      ]),
    ],
  );
  connectCarousel({ slides, dots, count, previous, next, onActivate: loadSlide });
  return carousel;
}

function createGenreLinks(genres) {
  return element('nav', { className: 'genre-links', attrs: { id: 'browse-genres', 'aria-label': 'Browse by genre' } }, [
    ...genres.map((genre) => element('a', { text: genre.name, attrs: { href: genreUrl(genre.id, genre.name) } })),
  ]);
}

async function loadGenreList(runtime) {
  const payload = await Promise.resolve(runtime.loadGenres()).catch(() => null);
  return (Array.isArray(payload?.genres) ? payload.genres : [])
    .filter((genre) => Number(genre?.id) > 0 && typeof genre.name === 'string' && genre.name.trim())
    .map((genre) => ({ id: Number(genre.id), name: genre.name.trim() }));
}

/** Fills one slot of the page. It fails and retries on its own, and resolves to its error, if any. */
async function fillSlot(slot, { skeleton, load, render, message }) {
  slot.replaceChildren(loadingRegion('Loading…', [skeleton()]));
  try {
    slot.replaceChildren(...render(await load()));
    return null;
  } catch (error) {
    slot.replaceChildren(
      renderSectionError({ message, onRetry: () => fillSlot(slot, { skeleton, load, render, message }) }),
    );
    return error;
  }
}

export async function renderHome(runtime) {
  runtime.content.scrollTop = 0;
  runtime.content.setAttribute('aria-busy', 'true');
  const hero = element('div', { className: 'featured-slot' });
  const genreSlot = element('div');
  const sections = COLLECTIONS.map(([id, path, title]) => {
    const slot = element('div');
    const node = element('section', { className: 'movie-list', attrs: { 'aria-labelledby': `${id}-title` } }, [
      element('h2', { className: 'title-large', text: title, attrs: { id: `${id}-title` } }),
      slot,
    ]);
    return { id, path, title, slot, node };
  });
  clear(runtime.content).append(
    element('h1', { className: 'visually-hidden', text: 'Discover movies' }),
    hero,
    ...sections.map(({ node }) => node),
    genreSlot,
  );

  const genresReady = loadGenreList(runtime).then((genres) => {
    if (genres.length) genreSlot.replaceChildren(createGenreLinks(genres));
    return genres;
  });
  const errors = await Promise.all([
    fillSlot(hero, {
      skeleton: heroSkeleton,
      load: () => Promise.all([runtime.client.getPopularMovies(), genresReady]),
      render: ([popular, genres]) => {
        const movies = normalizeMovieCollection(popular).slice(0, HERO_MOVIES);
        const genreNames = new Map(genres.map((genre) => [genre.id, genre.name]));
        return movies.length ? [createFeaturedCarousel(movies, genreNames, runtime)] : [];
      },
      message: 'The featured movies couldn’t be loaded.',
    }),
    ...sections.map(({ id, path, title, slot }) =>
      fillSlot(slot, {
        skeleton: railSkeleton,
        load: () => runtime.client.getHomeCollection(path),
        render: (collection) => {
          const cards = normalizeMovieCollection(collection).map((movie) => movieCard(movie, runtime));
          return [createRail(cards, { label: title, id })];
        },
        message: 'This list couldn’t be loaded.',
      }),
    ),
  ]);
  if (errors.every(Boolean)) {
    clear(runtime.content).append(renderError({ error: errors[0], level: 1, onRetry: () => renderHome(runtime) }));
  }
  endPage(runtime);
}

if (document.querySelector('[data-page="home"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderHome(runtime);
}
