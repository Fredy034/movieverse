'use strict';

import { createCastCard, createPersonPreviewLoader } from '../components/cast-card.js';
import { createIcon } from '../components/icon.js';
import { createRating } from '../components/rating.js';
import { createSaveButton } from '../components/save-button.js';
import { movieSkeleton } from '../components/skeleton.js';
import { createSocialIconLink } from '../components/social-link.js';
import { openVideo } from '../components/video-dialog.js';
import { renderEmpty, renderError, renderSectionError } from '../components/view-state.js';
import { clear, element, safeExternalLink, setImageSource } from '../dom.js';
import { formatCurrency, formatLanguage, formatRuntime } from '../formatters.js';
import { mediaFor } from '../media.js';
import { normalizeMovie, normalizeMovieCollection, normalizeTv, normalizeTvCollection } from '../normalizers.js';
import { keywordUrl, mediaTypeOf, readMovieId, readTvId, searchUrl, titleUrl } from '../url-state.js';
import { beginPage, createRail, endPage, favoriteOptions, movieCard } from './page-runtime.js';

const MAX_TRAILER_CARDS = 6;
const MAX_KEYWORD_CHIPS = 12;
const MAX_CAST_CARDS = 10;
const MAX_RECOMMENDATION_CARDS = 8;
const MAX_SEASONS = 8;

const SOURCES = {
  movie: {
    readId: readMovieId,
    load: async (client, id) => normalizeMovie(await client.getMovie(id)),
    loadSimilar: async (client, id) => normalizeMovieCollection(await client.getSimilarMovies(id)),
    facts: movieFacts,
  },
  tv: {
    readId: readTvId,
    load: async (client, id) => normalizeTv(await client.getTv(id)),
    loadSimilar: async (client, id) => normalizeTvCollection(await client.getRecommendedTv(id)),
    facts: seriesFacts,
  },
};

const count = (number, one) => `${number} ${one}${number === 1 ? '' : 's'}`;

/** The page of a movie or of a series, depending on the address. */
export async function renderTitleDetail(runtime) {
  const mediaType = mediaTypeOf(runtime.url);
  const source = SOURCES[mediaType];
  const { one } = mediaFor(mediaType);
  const id = source.readId(runtime.url);
  if (!id) {
    clear(runtime.content).append(
      renderError({ error: { kind: 'invalid-link' }, subject: `valid ${one}`, mediaType, level: 1 }),
    );
    endPage(runtime);
    return;
  }

  beginPage(runtime, `Loading ${one} details…`, movieSkeleton());
  Promise.resolve(runtime.loadGenres()).catch(() => {});
  // Recommendations are secondary: they load and fail on their own.
  const recommendations = recommendationsSection(id, runtime, mediaType);
  try {
    const movie = await source.load(runtime.client, id);
    const videos = safeYouTubeVideos(movie.videos);
    clear(runtime.content).append(
      element('div', { className: 'movie-detail' }, [
        movieHero(movie, videos[0], runtime),
        element('div', { className: 'movie-facts-surface' }, [
          castSection(movie.cast, runtime),
          factsPanel(movie, source.facts(movie)),
        ]),
        movie.seasons ? seasonsSection(movie.seasons) : null,
        element('div', { className: 'movie-detail__discovery' }, [
          trailersSection(videos, movie),
          recommendations.section,
        ]),
      ]),
    );
    runtime.setMetadata({
      title: movie.title,
      description: movie.overview,
      path: titleUrl(movie).slice(1),
      image: movie.posterUrl,
    });
    await recommendations.ready;
  } catch (error) {
    clear(runtime.content).append(
      renderError({ error, subject: one, mediaType, level: 1, onRetry: () => renderTitleDetail(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

function movieHero(movie, trailer, runtime) {
  const backdrop = element('img', { className: 'backdrop-image', attrs: { alt: '' } });
  setImageSource(backdrop, movie.backdropUrl, movie.posterUrl, { srcset: movie.backdropSet, sizes: '100vw' });
  const poster = element('img', { className: 'img-cover', attrs: { alt: `Poster for ${movie.title}` } });
  setImageSource(poster, movie.posterUrl, './assets/poster-bg-icon.svg', {
    srcset: movie.posterSet,
    sizes: '(max-width: 767px) 11rem, 32rem',
  });

  const actions = element('div', { className: 'movie-hero__actions' });
  if (trailer) {
    const play = element(
      'button',
      { className: 'btn btn--primary movie-hero__trailer', attrs: { type: 'button', 'aria-haspopup': 'dialog' } },
      [createIcon('play'), element('span', { text: 'Watch trailer' })],
    );
    play.addEventListener('click', () => openVideo(trailer));
    actions.append(play);
  }
  actions.append(createSaveButton(movie, favoriteOptions(runtime, movie.id, movie.mediaType)));

  const links = createOfficialLinks(movie);
  return element('section', { className: 'movie-hero', attrs: { 'aria-labelledby': 'movie-title' } }, [
    backdrop,
    element('figure', { className: 'movie-poster' }, [poster]),
    element('div', { className: 'movie-hero__intro' }, [
      element('h1', { className: 'heading', text: movie.title, attrs: { id: 'movie-title' } }),
      element('div', { className: 'meta-list' }, [
        createRating(movie.ratingLabel),
        movie.runtime ? element('span', { className: 'meta-item', text: formatRuntime(movie.runtime) }) : null,
        movie.seasons?.length
          ? element('span', { className: 'meta-item', text: count(movie.seasons.length, 'season') })
          : null,
        element('span', { className: 'meta-item', text: movie.releaseDateLabel }),
        element('span', { className: 'meta-item card-badge', text: movie.certification }),
      ]),
      movie.genres.length
        ? element('p', { className: 'genre', text: movie.genres.map((genre) => genre.name).join(', ') })
        : null,
    ]),
    element('div', { className: 'movie-hero__body' }, [
      movie.tagline ? element('p', { className: 'tagline', text: movie.tagline }) : null,
      actions,
      element('div', { className: 'overview' }, [
        element('h2', { className: 'title', text: 'Overview' }),
        element('p', { text: movie.overview }),
      ]),
      links.childElementCount
        ? element('div', { className: 'movie-hero__links' }, [element('span', { text: 'Official links' }), links])
        : null,
    ]),
  ]);
}

/** Shows the first items and, when there are more, a button that reveals the rest. */
function createExpandableList(list, items, { limit, label, className }) {
  list.append(...items.slice(0, limit));
  if (items.length <= limit) return [list];
  const button = element('button', {
    className: `btn btn--text ${className}`,
    text: `Show all ${label} (${items.length})`,
    attrs: { type: 'button' },
  });
  button.addEventListener('click', () => {
    const rest = items.slice(limit);
    list.append(...rest);
    button.remove();
    (rest[0].querySelector('a') ?? rest[0]).focus({ preventScroll: true });
  });
  return [list, button];
}

function castSection(cast, runtime) {
  const loadPerson = createPersonPreviewLoader(runtime.client);
  const cards = cast.filter((person) => Number(person?.id) > 0).map((person) => createCastCard(person, { loadPerson }));
  return element('section', { className: 'cast-section', attrs: { 'aria-labelledby': 'cast-title' } }, [
    element('h2', { className: 'title-large', text: 'Cast', attrs: { id: 'cast-title' } }),
    ...(cards.length
      ? createExpandableList(element('div', { className: 'cast-grid' }), cards, {
          limit: MAX_CAST_CARDS,
          label: 'cast',
          className: 'show-all-cast',
        })
      : [renderEmpty('No cast information available.')]),
  ]);
}

function movieFacts(movie) {
  return [
    ['Director', movie.directors.join(', ') || 'Unavailable'],
    ['Writers', movie.writers.join(', ') || 'Unavailable'],
    ['Release date', movie.releaseDateLabel],
    ['Original language', formatLanguage(movie.originalLanguage)],
    ['Budget', formatCurrency(movie.budget)],
    ['Revenue', formatCurrency(movie.revenue)],
    ['Production', movie.productionCompanies.join(', ') || 'Unavailable'],
  ];
}

function seriesFacts(series) {
  const episodes = series.seasons.reduce((total, season) => total + season.episodes, 0);
  return [
    ['Created by', series.creators.join(', ') || 'Unavailable'],
    ['Network', series.networks.join(', ') || 'Unavailable'],
    ['First air date', series.releaseDateLabel],
    ['Status', series.status],
    ['Episodes', episodes || 'Unavailable'],
    // TMDb no longer fills this in for many series.
    ...(series.episodeRuntime ? [['Episode length', `${series.episodeRuntime} min`]] : []),
    ['Original language', formatLanguage(series.originalLanguage)],
    ['Production', series.productionCompanies.join(', ') || 'Unavailable'],
  ];
}

function seasonsSection(seasons) {
  const cards = seasons.map((season) => {
    const image = element('img', { className: 'img-cover', attrs: { alt: '', loading: 'lazy' } });
    setImageSource(image, season.posterUrl, './assets/poster-bg-icon.svg', { srcset: season.posterSet, sizes: '8rem' });
    return element('li', { className: 'season-card', attrs: { tabindex: '-1' } }, [
      element('figure', { className: 'season-card__poster' }, [image]),
      element('div', {}, [
        element('h3', { className: 'title', text: season.name }),
        element('p', { text: season.episodes ? count(season.episodes, 'episode') : 'Episodes unavailable' }),
        element('p', { text: season.airDateLabel }),
      ]),
    ]);
  });
  return element('section', { className: 'seasons-section', attrs: { 'aria-labelledby': 'seasons-title' } }, [
    element('h2', { className: 'title-large', text: 'Seasons', attrs: { id: 'seasons-title' } }),
    ...(cards.length
      ? createExpandableList(element('ul', { className: 'season-list' }), cards, {
          limit: MAX_SEASONS,
          label: 'seasons',
          className: 'show-all-seasons',
        })
      : [renderEmpty('No season information available.')]),
  ]);
}

function factsPanel(movie, details) {
  return element('div', { className: 'facts-panel' }, [
    element(
      'dl',
      { className: 'facts-list', attrs: { 'aria-label': `${mediaFor(movie.mediaType).One} facts` } },
      details.map(([label, value]) =>
        element('div', {}, [element('dt', { text: label }), element('dd', { text: value })]),
      ),
    ),
    keywordsSection(movie.keywords, movie.mediaType),
  ]);
}

function trailersSection(videos, movie) {
  const cards = videos.map((video) => {
    const image = element('img', { className: 'img-cover', attrs: { alt: '', loading: 'lazy' } });
    // YouTube's own thumbnail would tell Google about the visit before anyone plays a video.
    setImageSource(image, movie.backdropUrl, './assets/video-bg-icon.svg', {
      srcset: movie.backdropSet,
      sizes: '34rem',
    });
    const card = element('button', { className: 'video-card', attrs: { type: 'button', 'aria-haspopup': 'dialog' } }, [
      element('span', { className: 'video-card__media' }, [
        image,
        element('span', { className: 'video-card__play' }, [createIcon('play')]),
      ]),
      element('span', { className: 'visually-hidden', text: 'Play video: ' }),
      element('span', { className: 'video-card__title', text: video.name || 'Trailer' }),
      element('span', { className: 'video-card__type', text: video.type }),
    ]);
    card.addEventListener('click', () => openVideo(video));
    return card;
  });
  return element('section', { className: 'trailers-section', attrs: { 'aria-labelledby': 'trailers-title' } }, [
    element('h2', { className: 'title-large', text: 'Trailers & clips', attrs: { id: 'trailers-title' } }),
    cards.length
      ? createRail(cards, { label: 'Trailers & clips', id: 'trailers' })
      : renderEmpty('No trailers or clips available.'),
  ]);
}

function keywordsSection(keywords, mediaType) {
  const items = keywords
    .filter((keyword) => keyword?.name)
    .map(({ id, name }) =>
      element('li', {}, [
        element('a', {
          className: 'chip',
          text: name,
          attrs: { href: Number(id) > 0 ? keywordUrl(id, name, mediaType) : searchUrl(name, mediaType) },
        }),
      ]),
    );
  return element('section', { className: 'keywords-section', attrs: { 'aria-labelledby': 'keywords-title' } }, [
    element('h2', { className: 'title', text: 'Keywords', attrs: { id: 'keywords-title' } }),
    ...(items.length
      ? createExpandableList(element('ul', { className: 'chips keywords' }), items, {
          limit: MAX_KEYWORD_CHIPS,
          label: 'keywords',
          className: 'show-all-keywords',
        })
      : [renderEmpty('No keywords available.')]),
  ]);
}

function recommendationsSection(id, runtime, mediaType) {
  const { many } = mediaFor(mediaType);
  const slot = element('div');
  const load = async () => {
    try {
      const cards = (await SOURCES[mediaType].loadSimilar(runtime.client, id))
        .slice(0, MAX_RECOMMENDATION_CARDS)
        .map((movie) => movieCard(movie, runtime));
      slot.replaceChildren(
        cards.length
          ? createRail(cards, { label: 'You may also like', id: 'recommendations' })
          : renderEmpty(`No similar ${many} available.`),
      );
    } catch {
      slot.replaceChildren(renderSectionError({ message: `Similar ${many} couldn’t be loaded.`, onRetry: load }));
    }
  };
  const section = element(
    'section',
    { className: 'recommendations-section', attrs: { 'aria-labelledby': 'recommendations-title' } },
    [
      element('h2', { className: 'title-large', text: 'You may also like', attrs: { id: 'recommendations-title' } }),
      slot,
    ],
  );
  return { section, ready: load() };
}

function safeYouTubeVideos(videos) {
  return videos
    .filter(
      (video) =>
        video?.site === 'YouTube' &&
        ['Trailer', 'Teaser', 'Clip'].includes(video.type) &&
        typeof video.key === 'string' &&
        video.key.trim(),
    )
    .slice(0, MAX_TRAILER_CARDS);
}

function createOfficialLinks(movie) {
  const links = element('div', { className: 'social-links' });
  const values = [
    [
      'Facebook',
      movie.externalIds.facebook_id && `https://www.facebook.com/${encodeURIComponent(movie.externalIds.facebook_id)}`,
    ],
    ['X', movie.externalIds.twitter_id && `https://x.com/${encodeURIComponent(movie.externalIds.twitter_id)}`],
    [
      'Instagram',
      movie.externalIds.instagram_id &&
        `https://www.instagram.com/${encodeURIComponent(movie.externalIds.instagram_id)}`,
    ],
    ['Official website', safeExternalLink(movie.homepage)],
    [
      'IMDb',
      movie.externalIds.imdb_id && `https://www.imdb.com/title/${encodeURIComponent(movie.externalIds.imdb_id)}`,
    ],
  ];
  for (const [label, url] of values) {
    const link = createSocialIconLink(label, url);
    if (link) links.append(link);
  }
  return links;
}
