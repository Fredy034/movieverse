'use strict';

import { createIcon } from '../components/icon.js';
import { createRating } from '../components/rating.js';
import { createSaveButton } from '../components/save-button.js';
import { heroSkeleton, loadingRegion, railSkeleton } from '../components/skeleton.js';
import { createTypeSwitch } from '../components/type-switch.js';
import { renderError, renderSectionError } from '../components/view-state.js';
import { clear, element, setImageSource } from '../dom.js';
import { formatRuntime } from '../formatters.js';
import { interleave, mediaFor } from '../media.js';
import { normalizeMixedCollection, normalizeMovieCollection, normalizeTvCollection } from '../normalizers.js';
import { genreUrl, titleUrl } from '../url-state.js';
import { connectShell, createPageRuntime, createRail, endPage, favoriteOptions, movieCard } from './page-runtime.js';

// Without a minimum of votes, daily programmes of a single country fill the popular series.
const MIN_SERIES_VOTES = 200;
const collection = (path) => (client) => client.getHomeCollection(path);
const COLLECTIONS = [
  {
    id: 'trending',
    title: 'Trending now',
    load: collection('/trending/all/week'),
    normalize: normalizeMixedCollection,
  },
  { id: 'popular', title: 'Popular movies', load: collection('/movie/popular'), normalize: normalizeMovieCollection },
  {
    id: 'popular-series',
    title: 'Popular series',
    load: (client) => client.discoverTv({ 'vote_count.gte': MIN_SERIES_VOTES }),
    normalize: normalizeTvCollection,
  },
  {
    id: 'upcoming',
    title: 'Upcoming movies',
    load: collection('/movie/upcoming'),
    normalize: normalizeMovieCollection,
  },
  {
    id: 'top-rated',
    title: 'Top rated movies',
    load: collection('/movie/top_rated'),
    normalize: normalizeMovieCollection,
  },
  {
    id: 'top-rated-series',
    title: 'Top rated series',
    load: collection('/tv/top_rated'),
    normalize: normalizeTvCollection,
  },
];
const HERO_TITLES_PER_TYPE = 5;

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
        element('p', { className: 'eyebrow', text: `Featured ${mediaFor(movie.mediaType).one}` }),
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
            attrs: { href: titleUrl(movie), 'aria-label': `More info about ${movie.title}` },
          }),
          createSaveButton(movie, favoriteOptions(runtime, movie.id, movie.mediaType)),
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
  const previous = carouselButton('chevronLeft', 'Previous featured title', 'data-carousel-previous');
  const next = carouselButton('chevronRight', 'Next featured title', 'data-carousel-next');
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
    const loadPreview = movie.mediaType === 'tv' ? runtime.loadTvPreview : runtime.loadMoviePreview;
    Promise.resolve(movie.runtime ? movie : loadPreview(movie.id))
      .then((details) => {
        const seasons = details?.seasons?.length;
        if (!details?.runtime && !seasons) return;
        label.textContent = seasons
          ? `${seasons} ${seasons === 1 ? 'season' : 'seasons'}`
          : formatRuntime(details.runtime);
        label.hidden = false;
      })
      .catch(() => {});
  };

  const carousel = element(
    'section',
    {
      className: 'featured-carousel',
      attrs: { 'aria-label': 'Featured movies and series', 'aria-roledescription': 'carousel' },
    },
    [
      ...slides,
      element('div', { className: 'featured-controls' }, [
        previous,
        element(
          'div',
          { className: 'featured-dots', attrs: { role: 'group', 'aria-label': 'Choose featured title' } },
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

/** One compact block for both kinds. Its place is kept while the genres load, so nothing below it moves. */
function createGenreBrowser() {
  const list = element('div', { className: 'genre-browser__list' });
  const header = element('div', { className: 'genre-browser__header' }, [
    element('h2', { className: 'title-large', text: 'Browse by genre', attrs: { id: 'genres-title' } }),
  ]);
  const node = element('nav', { className: 'genre-browser', attrs: { 'aria-labelledby': 'genres-title' } }, [
    header,
    list,
  ]);
  const setGenres = (genres) => {
    const types = Object.keys(genres).filter((type) => genres[type].length);
    if (!types.length) {
      node.remove();
      return;
    }
    const show = (mediaType) => {
      list.replaceChildren(
        ...genres[mediaType].map(({ id, name }) =>
          element('a', { className: 'chip', text: name, attrs: { href: genreUrl(id, name, mediaType) } }),
        ),
      );
      list.scrollLeft = 0;
    };
    show(types[0]);
    if (types.length > 1) header.append(createTypeSwitch(types[0], show));
  };
  return { node, setGenres };
}

/** Half movies, half series. The hero only fails when both do. */
async function loadFeatured(client) {
  const results = await Promise.allSettled([client.getPopularMovies(), client.getHomeCollection('/trending/tv/week')]);
  if (results.every(({ status }) => status === 'rejected')) throw results[0].reason;
  const [movies, series] = results.map(({ value }) => value);
  return interleave(
    normalizeMovieCollection(movies).slice(0, HERO_TITLES_PER_TYPE),
    normalizeTvCollection(series).slice(0, HERO_TITLES_PER_TYPE),
  );
}

async function loadGenreList(runtime, mediaType) {
  const payload = await Promise.resolve(runtime.loadGenres(mediaType)).catch(() => null);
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
  const genreBrowser = createGenreBrowser();
  const sections = COLLECTIONS.map(({ id, title, ...source }) => {
    const slot = element('div');
    const node = element('section', { className: 'movie-list', attrs: { 'aria-labelledby': `${id}-title` } }, [
      element('h2', { className: 'title-large', text: title, attrs: { id: `${id}-title` } }),
      slot,
    ]);
    return { id, title, slot, node, ...source };
  });
  clear(runtime.content).append(
    element('h1', { className: 'visually-hidden', text: 'Discover movies and series' }),
    hero,
    ...sections.map(({ node }) => node),
  );
  // High on the page: browsing by genre is a way in, not a footnote.
  sections[0].node.after(genreBrowser.node);

  const genresReady = Promise.all(['movie', 'tv'].map((type) => loadGenreList(runtime, type))).then(([movie, tv]) => {
    genreBrowser.setGenres({ movie, tv });
    return [...movie, ...tv];
  });
  const errors = await Promise.all([
    fillSlot(hero, {
      skeleton: heroSkeleton,
      load: () => Promise.all([loadFeatured(runtime.client), genresReady]),
      render: ([movies, genres]) => {
        const genreNames = new Map(genres.map((genre) => [genre.id, genre.name]));
        return movies.length ? [createFeaturedCarousel(movies, genreNames, runtime)] : [];
      },
      message: 'The featured titles couldn’t be loaded.',
    }),
    ...sections.map(({ id, load, normalize, title, slot }) =>
      fillSlot(slot, {
        skeleton: railSkeleton,
        load: () => load(runtime.client),
        render: (payload) => {
          const showType = normalize === normalizeMixedCollection;
          const cards = normalize(payload).map((movie) => movieCard(movie, runtime, { showType }));
          return [createRail(cards, { label: title, id })];
        },
        message: 'This list couldn’t be loaded.',
      }),
    ),
  ]);
  if (errors.every(Boolean)) {
    clear(runtime.content).append(
      renderError({ error: errors[0], mediaType: 'all', level: 1, onRetry: () => renderHome(runtime) }),
    );
  }
  endPage(runtime);
}

if (document.querySelector('[data-page="home"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderHome(runtime);
}
