'use strict';

import { createCastCard, createPersonPreviewLoader } from '../components/cast-card.js';
import { createRating } from '../components/rating.js';
import { createSocialIconLink } from '../components/social-link.js';
import { renderEmpty, renderError } from '../components/view-state.js';
import { clear, element, safeExternalLink, setImageSource } from '../dom.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { normalizeMovie } from '../normalizers.js';
import { readMovieId, searchUrl } from '../url-state.js';
import { beginPage, connectShell, createPageRuntime, endPage, renderMovieGrid } from './page-runtime.js';

const MAX_TRAILER_CARDS = 6;
const MAX_KEYWORD_CHIPS = 12;
const MAX_RECOMMENDATION_CARDS = 8;

export async function renderMovieDetail(runtime) {
  const id = readMovieId(runtime.url);
  if (!id) {
    clear(runtime.content).append(renderError({ message: 'Choose a valid movie to view its details.' }));
    endPage(runtime);
    return;
  }

  beginPage(runtime, 'Loading movie details…');
  try {
    Promise.resolve(runtime.loadGenres()).catch(() => {});
    const [rawMovie, similar] = await Promise.all([runtime.client.getMovie(id), runtime.client.getSimilarMovies(id)]);
    const movie = normalizeMovie(rawMovie);
    const videos = safeYouTubeVideos(movie.videos);
    const section = element('section', { className: 'movie-detail' });

    section.append(
      movieHero({
        backdrop: movie.backdropUrl || movie.posterUrl,
        poster: movie.posterUrl,
        title: movie.title,
        meta: heroMetadata(movie),
        genres: movie.genres,
        tagline: movie.tagline,
        overview: movie.overview,
        trailerAction: videos[0] ? createTrailerAction(videos[0]) : null,
        saveButton: createSaveButton(movie, runtime),
        socialLinks: createSocialLinks(movie),
      }),
      movieFactsSurface({
        cast: movie.cast.slice(0, 10),
        loadPerson: createPersonPreviewLoader(runtime.client),
        keywords: movie.keywords,
        details: [
          ['Director', movie.directors.join(', ') || 'Unavailable'],
          ['Writers', movie.writers.join(', ') || 'Unavailable'],
          ['Release date', movie.releaseDateLabel],
          ['Original language', languageName(movie.originalLanguage)],
          ['Budget', formatCurrency(movie.budget)],
          ['Revenue', formatCurrency(movie.revenue)],
          ['Production', movie.productionCompanies.join(', ') || 'Unavailable'],
        ],
      }),
      element('div', { className: 'movie-detail__discovery' }, [
        trailersSection(videos),
        recommendationsSection(similar, runtime),
      ]),
    );

    clear(runtime.content).append(section);
    runtime.setMetadata({
      title: movie.title,
      description: movie.overview,
      path: `/detail.html?id=${id}`,
      image: movie.posterUrl,
    });
  } catch {
    clear(runtime.content).append(
      renderError({ message: 'Movie details could not be loaded.', onRetry: () => renderMovieDetail(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

function movieHero({
  backdrop,
  poster,
  title,
  meta,
  genres,
  tagline,
  overview,
  trailerAction,
  saveButton,
  socialLinks,
}) {
  const backdropImage = element('div', { className: 'backdrop-image', attrs: { 'aria-hidden': 'true' } });
  backdropImage.style.backgroundImage = `url("${backdrop}"), url("${poster}")`;
  const posterImage = element('img', { className: 'img-cover', attrs: { alt: `Poster for ${title}` } });
  setImageSource(posterImage, poster, './assets/poster-bg-icon.png');
  const content = element('div', { className: 'movie-hero__content' }, [
    element('h1', { className: 'heading', text: title, attrs: { id: 'movie-title' } }),
    meta,
    element('p', {
      className: 'genre',
      text: genres.map((genre) => genre.name).join(', ') || 'Genres unavailable',
    }),
  ]);
  if (tagline) content.append(element('p', { className: 'tagline', text: tagline }));
  content.append(
    element('div', { className: 'overview' }, [
      element('strong', { text: 'Overview' }),
      element('p', { text: overview }),
    ]),
  );
  const actions = element('div', { className: 'movie-hero__actions' });
  if (trailerAction) actions.append(trailerAction);
  actions.append(saveButton);
  content.append(actions);
  if (socialLinks.childElementCount)
    content.append(
      element('div', { className: 'movie-hero__share' }, [element('span', { text: 'Share' }), socialLinks]),
    );

  return element('section', { className: 'movie-hero', attrs: { 'aria-labelledby': 'movie-title' } }, [
    backdropImage,
    element('figure', { className: 'poster-box movie-poster' }, [posterImage]),
    content,
  ]);
}

function heroMetadata(movie) {
  return element('div', { className: 'meta-list' }, [
    createRating(movie.ratingLabel),
    element('span', { className: 'separator', attrs: { 'aria-hidden': 'true' } }),
    element('span', { className: 'meta-item', text: formatRuntime(movie.runtime) }),
    element('span', { className: 'separator', attrs: { 'aria-hidden': 'true' } }),
    element('span', { className: 'meta-item', text: movie.releaseDateLabel }),
    element('span', { className: 'separator', attrs: { 'aria-hidden': 'true' } }),
    element('span', { className: 'meta-item card-badge', text: movie.certification }),
  ]);
}

function movieFactsSurface({ cast, details, loadPerson, keywords }) {
  const castSection = element('section', { className: 'cast-section', attrs: { 'aria-labelledby': 'cast-title' } }, [
    element('h2', { className: 'title-large', text: 'Cast', attrs: { id: 'cast-title' } }),
  ]);
  const castGrid = element('div', { className: 'cast-grid' });
  for (const person of cast) {
    if (Number(person?.id) > 0) castGrid.append(createCastCard(person, { loadPerson }));
  }
  castSection.append(castGrid.childElementCount ? castGrid : renderEmpty('No cast information available.'));

  const facts = element('dl', { className: 'facts-list', attrs: { 'aria-label': 'Movie facts' } });
  for (const [label, value] of details) {
    facts.append(
      element('div', { className: 'facts-list__item' }, [
        element('dt', { text: label }),
        element('dd', { text: value }),
      ]),
    );
  }
  facts.append(element('div', { className: 'facts-list__keywords' }, [keywordsSection(keywords)]));
  return element('section', { className: 'movie-facts-surface' }, [castSection, facts]);
}

function trailersSection(videos) {
  const section = element(
    'section',
    { className: 'trailers-section', attrs: { 'aria-labelledby': 'trailers-title' } },
    [element('h2', { className: 'title-large', text: 'Trailers & clips', attrs: { id: 'trailers-title' } })],
  );
  if (!videos.length) {
    section.append(renderEmpty('No trailers or clips available.'));
    return section;
  }
  const videoSlider = element('div', { className: 'slider-inner' });
  for (const video of videos) {
    const frame = element('iframe', {
      className: 'img-cover',
      attrs: {
        title: video.name || 'Movie trailer',
        loading: 'lazy',
        allowfullscreen: '',
        src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.key)}?rel=0`,
      },
    });
    videoSlider.append(
      element('div', { className: 'video-card' }, [
        frame,
        element('span', { className: 'video-card__play', text: '▶', attrs: { 'aria-hidden': 'true' } }),
      ]),
    );
  }
  section.append(element('div', { className: 'slider-list' }, [videoSlider]));
  return section;
}

function keywordsSection(keywords) {
  const section = element(
    'section',
    { className: 'keywords-section', attrs: { 'aria-labelledby': 'keywords-title' } },
    [element('h2', { className: 'title-large', text: 'Keywords', attrs: { id: 'keywords-title' } })],
  );
  const list = element('ul', { className: 'keywords' });
  const visibleKeywords = keywords.slice(0, MAX_KEYWORD_CHIPS);
  for (const keyword of visibleKeywords) {
    if (keyword?.name)
      list.append(element('li', {}, [element('a', { text: keyword.name, attrs: { href: searchUrl(keyword.name) } })]));
  }
  section.append(list.childElementCount ? list : renderEmpty('No keywords available.'));
  if (keywords.length > visibleKeywords.length)
    section.append(
      element('p', {
        className: 'keywords__more',
        text: `+${keywords.length - visibleKeywords.length} more keywords`,
      }),
    );
  return section;
}

function recommendationsSection(similar, runtime) {
  const section = element('section', {
    className: 'movie-list recommendations-section',
    attrs: { 'aria-labelledby': 'recommendations-title' },
  });
  section.append(
    element('h2', { className: 'title-large', text: 'You may also like', attrs: { id: 'recommendations-title' } }),
  );
  const grid = renderMovieGrid(similar, runtime, 'slider-inner', {
    transformMovies: (movies) => movies.slice(0, MAX_RECOMMENDATION_CARDS),
  });
  if (!grid.childElementCount) section.append(renderEmpty('No similar movies available.'));
  else {
    grid.setAttribute('aria-label', 'Similar movies');
    section.append(element('div', { className: 'slider-list' }, [grid]));
  }
  return section;
}

function createTrailerAction(video) {
  return element(
    'a',
    {
      className: 'btn btn-primary movie-hero__trailer',
      attrs: {
        href: `https://www.youtube.com/watch?v=${encodeURIComponent(video.key)}`,
        target: '_blank',
        rel: 'noopener noreferrer',
      },
    },
    [
      element('i', { className: 'fa-solid fa-play', text: '▶', attrs: { 'aria-hidden': 'true' } }),
      element('span', { text: 'Watch trailer' }),
    ],
  );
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

function createSaveButton(movie, runtime) {
  let saved = isFavorite(runtime.storage, movie.id);
  const button = element(
    'button',
    {
      className: `btn-saved btn-secondary has-state ${saved ? 'saved' : 'removed'}`,
      attrs: {
        type: 'button',
        'aria-pressed': String(saved),
        'aria-label': `${saved ? 'Remove' : 'Add'} ${movie.title} ${saved ? 'from' : 'to'} favorites`,
      },
    },
    [
      element('span', {
        className: 'material-symbols-outlined bookmark-add',
        attrs: { 'aria-hidden': 'true' },
        text: 'bookmark_add',
      }),
      element('span', {
        className: 'material-symbols-outlined bookmark',
        attrs: { 'aria-hidden': 'true' },
        text: 'bookmark',
      }),
      element('span', { className: 'save-text', text: 'Save' }),
      element('span', { className: 'unsaved-text', text: 'Unsave' }),
    ],
  );
  button.addEventListener('click', () => {
    saved = toggleFavorite(runtime.storage, movie.id).saved;
    button.classList.toggle('saved', saved);
    button.classList.toggle('removed', !saved);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', `${saved ? 'Remove' : 'Add'} ${movie.title} ${saved ? 'from' : 'to'} favorites`);
  });
  return button;
}

function formatRuntime(runtime) {
  if (!runtime) return 'Runtime unavailable';
  return `${Math.floor(runtime / 60)}h ${runtime % 60}min`;
}

function formatCurrency(value) {
  if (!Number(value)) return 'Undisclosed';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value));
}

function languageName(code) {
  const names = {
    en: 'English',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    it: 'Italian',
    pt: 'Portuguese',
    ja: 'Japanese',
    ko: 'Korean',
    zh: 'Chinese',
    ru: 'Russian',
  };
  return names[String(code).toLowerCase()] ?? code;
}

function createSocialLinks(movie) {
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

if (document.querySelector('[data-page="movie-detail"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderMovieDetail(runtime);
}
