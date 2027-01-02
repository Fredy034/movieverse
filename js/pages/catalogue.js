'use strict';

import { createCastCard, createPersonPreviewLoader } from '../components/cast-card.js';
import { createIcon } from '../components/icon.js';
import { activeFilters, createFilterBar } from '../components/filter-bar.js';
import { loadingRegion, rowsSkeleton } from '../components/skeleton.js';
import { renderEmptyFavorites, renderError, renderNoResults, renderSectionError } from '../components/view-state.js';
import { showToast } from '../components/toast.js';
import { clear, element } from '../dom.js';
import { FAVORITES_EVENT, getFavorites, toggleFavorite } from '../favorites.js';
import { findMovieLanguage } from '../languages.js';
import { mediaFor, titleKey } from '../media.js';
import { normalizeMovie, normalizeMovieCollection, normalizeTv, normalizeTvCollection } from '../normalizers.js';
import { listUrl, mediaTypeOf, readListState, withListFilters } from '../url-state.js';
import { endPage, movieCard } from './page-runtime.js';

const DEFAULT_SORT = 'popularity.desc';
/** What TMDb calls differently for movies and for series. */
const SOURCES = {
  movie: {
    get: (client, id) => client.getMovie(id),
    search: (client, ...request) => client.searchMovies(...request),
    discover: (client, ...request) => client.discoverMovies(...request),
    normalize: normalizeMovie,
    normalizeCollection: normalizeMovieCollection,
    searchYear: 'year',
    discoverYear: 'primary_release_year',
    dateLimit: 'primary_release_date.lte',
    sort: {
      'popularity.desc': 'popularity.desc',
      'rating.desc': 'vote_average.desc',
      'release.desc': 'primary_release_date.desc',
      'title.asc': 'original_title.asc',
    },
  },
  tv: {
    get: (client, id) => client.getTv(id),
    search: (client, ...request) => client.searchTv(...request),
    discover: (client, ...request) => client.discoverTv(...request),
    normalize: normalizeTv,
    normalizeCollection: normalizeTvCollection,
    searchYear: 'first_air_date_year',
    discoverYear: 'first_air_date_year',
    dateLimit: 'first_air_date.lte',
    sort: {
      'popularity.desc': 'popularity.desc',
      'rating.desc': 'vote_average.desc',
      'release.desc': 'first_air_date.desc',
      'title.asc': 'original_name.asc',
    },
  },
};
// Below this, an average says little: a movie with one vote can have a 10.
const MIN_VOTES = 200;
// The newest titles need fewer votes, but one is not enough to tell a release from a draft entry.
const MIN_VOTES_NEWEST = 5;
const MAX_PEOPLE = 6;
// Below this, TMDb profiles are nearly always empty namesakes of the movie being searched.
const MIN_PERSON_POPULARITY = 1;
const MAX_PARALLEL_REQUESTS = 6;

const typesOf = (mediaType) => (mediaType === 'all' ? ['movie', 'tv'] : [mediaType]);
const isLocal = (state) => state.kind === 'search' || state.kind === 'favorites';

function headingFor(state, { many, Many }) {
  const language = findMovieLanguage(state.language)?.[1];
  const suffix = language ? ` in ${language}` : '';
  if (state.kind === 'search') return `Results for “${state.query}”`;
  if (state.kind === 'favorites') return `Saved ${many}`;
  if (state.kind === 'keyword') return state.name ? `${Many} about “${state.name}”` : `${Many} with this keyword`;
  if (state.kind === 'genre') return `${state.name ? `${state.name} ${many}` : `${Many} in this genre`}${suffix}`;
  return language ? `${Many}${suffix}` : `All ${many}`;
}

function pageTitle(state, media) {
  return state.kind === 'search'
    ? `“${state.query}” – ${media.type === 'tv' ? 'Series search' : 'Search'}`
    : headingFor(state, media);
}

function withoutFilters(state) {
  return withListFilters(state, { year: null, minRating: null, sort: DEFAULT_SORT });
}

/** Searches and saved lists exist for both kinds of title. Filters stay behind: genres are not the same. */
function mediaTabs(state, { type }) {
  if (!isLocal(state)) return null;
  const subject = { kind: state.kind, query: state.query };
  return element(
    'nav',
    { className: 'media-tabs', attrs: { 'aria-label': 'Movies or series' } },
    ['all', 'movie', 'tv'].map((mediaType) =>
      element('a', {
        text: mediaType === 'all' ? 'All' : mediaFor(mediaType).Many,
        attrs: { href: listUrl(subject, mediaType), 'aria-current': mediaType === type ? 'page' : null },
      }),
    ),
  );
}

function filterControls(runtime, state, genres, mediaType) {
  return {
    mediaType,
    genres,
    onApply: (nextState) => runtime.navigate(listUrl(nextState, mediaType)),
    onClear: () => runtime.navigate(listUrl(withoutFilters(state), mediaType)),
  };
}

function catalogueHeader(runtime, state, genres, media) {
  const controls = filterControls(runtime, state, genres, media.type);
  const filters = activeFilters(state, genres);
  const sidebar = document.querySelector('app-sidebar');
  if (sidebar) sidebar.catalogueFilters = { state, ...controls };

  const openFilters = element(
    'button',
    { className: 'btn btn--secondary open-filters', attrs: { type: 'button', 'aria-haspopup': 'dialog' } },
    [createIcon('tune'), element('span', { text: filters.length ? `Filters · ${filters.length}` : 'Filters' })],
  );
  openFilters.addEventListener('click', () => {
    openFilters.dispatchEvent(new CustomEvent('movieverse:open-sheet', { bubbles: true, detail: { mode: 'filters' } }));
  });

  const header = element('header', { className: 'catalogue-header' }, [
    element('h1', { className: 'heading', text: headingFor(state, media) }),
    mediaTabs(state, media),
    element('div', { className: 'catalogue-summary' }, [
      element('p', { className: 'catalogue-count', attrs: { role: 'status' } }),
      openFilters,
    ]),
  ]);
  if (filters.length) {
    header.append(
      element(
        'ul',
        { className: 'chips', attrs: { 'aria-label': 'Active filters' } },
        filters.map(({ label, next }) =>
          element('li', {}, [
            element(
              'a',
              {
                className: 'chip',
                attrs: { href: listUrl(next, media.type), 'aria-label': `Remove filter: ${label}` },
              },
              [element('span', { text: label }), createIcon('close')],
            ),
          ]),
        ),
      ),
    );
  }
  clear(runtime.content).append(header, createFilterBar(state, controls));
}

function setCount(runtime, text) {
  runtime.content.querySelector('.catalogue-count').textContent = text;
}

/** Search filters and sorting only reach the results already loaded, and the count says so. */
function countLabel(state, { shown, loaded, total }) {
  const number = (value) => value.toLocaleString('en-US');
  const partial = state.kind === 'search' && loaded < total;
  if (partial && (state.genre || state.language || state.minRating !== null)) {
    return `${number(shown)} ${shown === 1 ? 'match' : 'matches'} in the first ${number(loaded)} of ${number(total)} results`;
  }
  const count = isLocal(state) && !partial ? shown : total;
  const label = `${number(count)} ${count === 1 ? 'result' : 'results'} found`;
  return partial && state.sort !== DEFAULT_SORT ? `${label} · sorted within the first ${number(loaded)}` : label;
}

/** Without limits, TMDb starts with placeholders dated decades ahead. */
function newestReleases(state, { dateLimit }) {
  return {
    [dateLimit]: new Date().toISOString().slice(0, 10),
    ...(state.minRating === null ? { 'vote_count.gte': MIN_VOTES_NEWEST } : {}),
  };
}

function discoveryFilters(state, source) {
  return {
    ...(state.keyword ? { with_keywords: state.keyword } : {}),
    ...(state.genre ? { with_genres: state.genre } : {}),
    ...(state.language ? { with_original_language: state.language } : {}),
    ...(state.year ? { [source.discoverYear]: state.year } : {}),
    ...(state.minRating !== null ? { 'vote_average.gte': state.minRating } : {}),
    ...(state.minRating !== null || state.sort === 'rating.desc' ? { 'vote_count.gte': MIN_VOTES } : {}),
    ...(state.sort === 'release.desc' && !state.year ? newestReleases(state, source) : {}),
    sort_by: source.sort[state.sort] ?? DEFAULT_SORT,
  };
}

/** `Promise.allSettled` over a list of any length, without sending every request at once. */
async function settleAll(items, task) {
  const settled = [];
  const pending = items.entries();
  const worker = async () => {
    for (const [index, item] of pending) [settled[index]] = await Promise.allSettled([task(item)]);
  };
  await Promise.all(Array.from({ length: MAX_PARALLEL_REQUESTS }, worker));
  return settled;
}

async function loadFavorites(runtime, mediaType) {
  const saved = typesOf(mediaType).flatMap((type) =>
    getFavorites(runtime.storage, type).map((id) => ({ id: Number(id), source: SOURCES[type] })),
  );
  const settled = await settleAll(saved, async ({ id, source }) =>
    source.normalize(await source.get(runtime.client, id)),
  );
  const titles = settled.filter(({ status }) => status === 'fulfilled').map(({ value }) => value);
  const errors = settled.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
  const removed = errors.filter((error) => error?.status === 404).length;
  const failed = errors.length - removed;
  if (failed && !titles.length) throw errors.find((error) => error?.status !== 404);
  return { titles, failed, removed, saved: saved.length, totalPages: 1, total: titles.length };
}

/** TMDb ranks each kind on its own. Ranks are kept, and the best known title of each rank goes first. */
function mergeRanked(movies, series) {
  return Array.from({ length: Math.max(movies.length, series.length) }, (_, rank) =>
    [movies[rank], series[rank]].filter(Boolean).sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)),
  ).flat();
}

async function loadPage(runtime, state, mediaType, page = 1) {
  if (state.kind === 'favorites') return loadFavorites(runtime, mediaType);
  if (mediaType === 'all') {
    const [movies, series] = await Promise.all(typesOf('all').map((type) => loadPage(runtime, state, type, page)));
    return {
      titles: mergeRanked(movies.titles, series.titles),
      totalPages: Math.max(movies.totalPages, series.totalPages),
      total: movies.total + series.total,
    };
  }
  const source = SOURCES[mediaType];
  const payload =
    state.kind === 'search'
      ? await source.search(runtime.client, state.query, page, state.year ? { [source.searchYear]: state.year } : {})
      : await source.discover(runtime.client, discoveryFilters(state, source), page);
  const titles = source.normalizeCollection(payload);
  return {
    titles,
    // TMDb serves at most 500 pages of any list.
    totalPages: Math.min(Number(payload.total_pages) || 1, 500),
    total: Number(payload.total_results ?? titles.length),
  };
}

/** The name in the address can say anything, so the page only shows the one TMDB has for that id. */
async function loadKeywordName(runtime, state) {
  if (state.kind !== 'keyword') return undefined;
  try {
    return (await runtime.client.getKeyword(state.keyword)).name;
  } catch {
    return undefined;
  }
}

/** People are a complement of the search: if they fail, the movies are shown anyway. */
async function loadPeople(runtime, state) {
  if (state.kind !== 'search' || activeFilters(state).length) return [];
  try {
    const payload = await runtime.client.searchPeople(state.query);
    return payload.results
      .filter((person) => Number(person?.id) > 0 && person.name && person.popularity >= MIN_PERSON_POPULARITY)
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, MAX_PEOPLE);
  } catch {
    return [];
  }
}

function peopleSection(people, runtime) {
  const loadPerson = createPersonPreviewLoader(runtime.client);
  return element('section', { className: 'people-section', attrs: { 'aria-labelledby': 'people-title' } }, [
    element('h2', { className: 'title-large', text: 'People', attrs: { id: 'people-title' } }),
    element(
      'div',
      { className: 'cast-grid cast-grid--row' },
      people.map((person) =>
        createCastCard(person, { loadPerson, caption: person.known_for_department ?? 'Movies and TV' }),
      ),
    ),
  ]);
}

function localCatalogueOrder(movies, state) {
  const filtered = movies.filter((movie) => {
    const genreIds = movie.genres?.length ? movie.genres.map((genre) => genre.id) : movie.genreIds;
    if (state.genre && !genreIds.includes(state.genre)) return false;
    if (state.language && movie.originalLanguage !== state.language) return false;
    // TMDb already applies the year to a search, and matches any release date of the movie.
    if (state.kind === 'favorites' && state.year !== null && movie.releaseYear !== String(state.year)) return false;
    return state.minRating === null || (movie.rating !== null && movie.rating >= state.minRating);
  });
  if (state.kind === 'search' && state.sort === DEFAULT_SORT) return filtered;
  if (state.sort === 'title.asc') return filtered.sort((left, right) => left.title.localeCompare(right.title));
  if (state.sort === 'rating.desc') {
    return filtered.sort((left, right) => (right.rating ?? -1) - (left.rating ?? -1));
  }
  if (state.sort === 'release.desc') {
    return filtered.sort((left, right) => {
      const leftKnown = Boolean(left.releaseDate);
      const rightKnown = Boolean(right.releaseDate);
      if (!leftKnown && !rightKnown) return left.title.localeCompare(right.title) || left.id - right.id;
      if (!leftKnown) return 1;
      if (!rightKnown) return -1;
      return (
        right.releaseDate.localeCompare(left.releaseDate) || left.title.localeCompare(right.title) || left.id - right.id
      );
    });
  }
  return filtered.sort((left, right) => {
    const popularityDifference = (right.popularity ?? -1) - (left.popularity ?? -1);
    return popularityDifference || left.title.localeCompare(right.title) || left.id - right.id;
  });
}

/** Rows of the catalogue. New movies are inserted in place, so existing rows never move or lose the focus. */
function createRows(runtime, state, genreMap, { showType }) {
  const node = element('div', { className: 'result-list' });
  const movies = new Map();
  const cards = new Map();
  const visible = () => {
    const loaded = [...movies.values()];
    return isLocal(state) ? localCatalogueOrder(loaded, state) : loaded;
  };

  function sync() {
    const order = visible();
    const added = [];
    let cursor = node.firstElementChild;
    for (const movie of order) {
      let card = cards.get(titleKey(movie));
      if (!card) {
        card = movieCard(movie, runtime, {
          variant: 'result',
          showType,
          genreNames:
            movie.genres?.map((genre) => genre.name) ?? movie.genreIds.map((id) => genreMap.get(id)).filter(Boolean),
        });
        cards.set(titleKey(movie), card);
        added.push(card);
      }
      if (card === cursor) cursor = cursor.nextElementSibling;
      else node.insertBefore(card, cursor);
    }
    [...node.children].forEach((card, index) => card.toggleAttribute('data-featured', index === 0));
    return added;
  }

  return {
    node,
    get shown() {
      return node.childElementCount;
    },
    get loaded() {
      return movies.size;
    },
    has: (key) => movies.has(key),
    add(list) {
      for (const movie of list) if (!movies.has(titleKey(movie))) movies.set(titleKey(movie), movie);
      return sync();
    },
    /** Takes a movie out and returns a function that puts it back in the same place. */
    remove(key) {
      const movie = movies.get(key);
      const card = cards.get(key);
      const neighbour = card.nextElementSibling ?? card.previousElementSibling;
      movies.delete(key);
      cards.delete(key);
      card.remove();
      sync();
      return {
        title: movie.title,
        neighbour,
        restore: () => {
          const [restored] = this.add([movie]);
          return restored;
        },
      };
    },
  };
}

function favoritesNotice({ titles, failed, removed, saved }, { one, many }, onRetry) {
  if (failed) {
    return renderSectionError({ message: `${titles.length} of ${saved} saved ${many} loaded.`, onRetry });
  }
  if (removed) {
    return element('p', {
      className: 'inline-state',
      text: `${removed} saved ${removed === 1 ? `${one} is` : `${many} are`} no longer available on TMDB.`,
    });
  }
  return null;
}

/** Movies that stop being saved, from their row or from their preview, leave the list and can be put back. */
function connectUndo(runtime, rows, { onChange }) {
  document.addEventListener(FAVORITES_EVENT, ({ detail }) => {
    const key = titleKey(detail);
    if (detail.saved || !rows.node.isConnected || !rows.has(key)) return;
    const { title, neighbour, restore } = rows.remove(key);
    onChange();
    const next = neighbour ?? runtime.content.querySelector('.view-state');
    next?.querySelector('a, button')?.focus({ preventScroll: true });
    showToast({
      message: `${title} removed from Saved.`,
      actionLabel: 'Undo',
      onAction: () => {
        toggleFavorite(runtime.storage, detail.id, detail.mediaType);
        const card = restore();
        onChange();
        card?.querySelector('.save-btn').focus();
      },
    });
  });
}

function connectLoadMore(runtime, state, rows, { media, totalPages, onLoaded }) {
  let page = 1;
  const status = element('p', {
    className: 'load-more-status',
    attrs: { 'data-results-announcement': '', role: 'status', 'aria-live': 'polite' },
  });
  const more = element('button', {
    className: 'btn btn--secondary',
    text: 'Load more',
    attrs: { type: 'button', 'data-load-more': '' },
  });
  more.addEventListener('click', async () => {
    if (more.getAttribute('aria-disabled') === 'true') return;
    more.setAttribute('aria-disabled', 'true');
    more.textContent = 'Loading…';
    status.textContent = '';
    try {
      const next = await loadPage(runtime, state, media.type, page + 1);
      page += 1;
      const added = rows.add(next.titles);
      onLoaded(page >= totalPages);
      status.textContent = `${added.length} more ${added.length === 1 ? media.one : media.many} loaded.`;
      if (page >= totalPages) {
        more.remove();
        added[0]?.querySelector('a').focus({ preventScroll: true });
      }
    } catch {
      status.textContent = `More ${media.many} could not be loaded. Try again.`;
    } finally {
      more.removeAttribute('aria-disabled');
      more.textContent = 'Load more';
    }
  });
  return element('div', { className: 'load-more' }, [more, status]);
}

/** The list of movies or of series, depending on the page. */
export async function renderCatalogue(runtime) {
  const mediaType = mediaTypeOf(runtime.url);
  const media = mediaFor(mediaType);
  const state = readListState(runtime.url);
  if (state.kind === 'genre' || state.kind === 'keyword') state.name = undefined;
  // Searches and saved lists are the only ones that mix both kinds, and their genres differ.
  if (mediaType === 'all') delete state.genre;
  if (state.kind === 'invalid' || (mediaType === 'all' && !isLocal(state))) {
    clear(runtime.content).append(
      renderError({ error: { kind: 'invalid-link' }, subject: `valid ${media.one} list`, mediaType, level: 1 }),
    );
    endPage(runtime);
    return;
  }

  const describePage = () =>
    runtime.setMetadata({
      title: pageTitle(state, media),
      description: `Search and filter ${media.many}, or revisit your saved titles with MovieVerse.`,
      path: listUrl(state, mediaType).slice(1),
    });
  describePage();
  runtime.content.setAttribute('aria-busy', 'true');
  catalogueHeader(runtime, state, [], media);
  runtime.content.append(loadingRegion(`Loading ${media.many}…`, [rowsSkeleton()]));

  const reload = () => renderCatalogue(runtime);
  try {
    const [first, genrePayload, people, keywordName] = await Promise.all([
      loadPage(runtime, state, mediaType),
      Promise.resolve(runtime.loadGenres()).catch(() => null),
      mediaType === 'all' ? loadPeople(runtime, state) : [],
      loadKeywordName(runtime, state),
    ]);
    const genres = Array.isArray(genrePayload?.genres) ? genrePayload.genres : [];
    if (state.kind === 'keyword') state.name = keywordName;
    if (state.kind === 'genre') state.name = genres.find(({ id }) => Number(id) === state.genre)?.name;
    if (state.name) describePage();
    catalogueHeader(runtime, state, genres, media);
    if (people.length) runtime.content.append(peopleSection(people, runtime));

    const rows = createRows(runtime, state, new Map(genres.map((genre) => [Number(genre.id), genre.name])), {
      showType: mediaType === 'all',
    });
    rows.add(first.titles);
    const placeholder = element('div');
    const hasFilters = activeFilters(state, genres).length > 0;
    const refresh = (complete = true) => {
      const { shown, loaded } = rows;
      const total = state.kind === 'favorites' ? loaded : first.total;
      setCount(runtime, countLabel(state, { shown, loaded: complete ? total : loaded, total }));
      if (shown) placeholder.replaceChildren();
      else if (!complete) {
        placeholder.replaceChildren(
          element('p', { className: 'inline-state', text: 'No matches yet. Load more results to keep looking.' }),
        );
      } else if (
        state.kind === 'favorites' &&
        !typesOf(mediaType).some((type) => getFavorites(runtime.storage, type).length)
      ) {
        placeholder.replaceChildren(renderEmptyFavorites(mediaType));
      } else {
        const onClear = () => runtime.navigate(listUrl(withoutFilters(state), mediaType));
        placeholder.replaceChildren(renderNoResults({ onClear, hasFilters, mediaType }));
      }
    };
    const notice = state.kind === 'favorites' ? favoritesNotice(first, media, reload) : null;
    if (notice) runtime.content.append(notice);
    runtime.content.append(rows.node, placeholder);
    refresh(first.totalPages <= 1);

    if (state.kind === 'favorites') connectUndo(runtime, rows, { onChange: refresh });
    if (first.totalPages > 1) {
      runtime.content.append(
        connectLoadMore(runtime, state, rows, { media, totalPages: first.totalPages, onLoaded: refresh }),
      );
    }
  } catch (error) {
    runtime.content.querySelector('[data-loading]')?.remove();
    runtime.content.append(renderError({ error, mediaType, onRetry: reload, onSavedPage: state.kind === 'favorites' }));
  } finally {
    endPage(runtime);
  }
}
