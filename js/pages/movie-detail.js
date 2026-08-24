'use strict';

import { renderEmpty, renderError } from '../components/view-state.js';
import { createSocialIconLink } from '../components/social-link.js';
import { createRating } from '../components/rating.js';
import { clear, element, safeExternalLink, setImageSource } from '../dom.js';
import { normalizeMovie } from '../normalizers.js';
import { actorUrl, readMovieId, searchUrl } from '../url-state.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { beginPage, connectShell, createPageRuntime, endPage, renderMovieGrid } from './page-runtime.js';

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
    clear(runtime.content);
    const section = element('section', { className: 'movie-detail' });
    const backdrop = element('div', { className: 'backdrop-image', attrs: { 'aria-hidden': 'true' } });
    backdrop.style.backgroundImage = `url("${movie.backdropUrl}")`;
    const image = element('img', { className: 'img-cover', attrs: { alt: `Poster for ${movie.title}` } });
    setImageSource(image, movie.posterUrl, './assets/poster-bg-icon.png');
    const saved = isFavorite(runtime.storage, movie.id);
    const saveButton = element(
      'button',
      {
        className: `btn-saved btn-secondary has-state ${saved ? 'saved' : 'removed'}`,
        attrs: { type: 'button', 'aria-pressed': String(saved), 'aria-label': `Save ${movie.title}` },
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
    saveButton.addEventListener('click', () => {
      const result = toggleFavorite(runtime.storage, movie.id).saved;
      saveButton.classList.toggle('saved', result);
      saveButton.classList.toggle('removed', !result);
      saveButton.setAttribute('aria-pressed', String(result));
    });
    const meta = element('div', { className: 'meta-list' }, [
      createRating(movie.ratingLabel),
      element('span', { className: 'separator', attrs: { 'aria-hidden': 'true' } }),
      element('span', { className: 'meta-item', text: formatRuntime(movie.runtime) }),
      element('span', { className: 'separator', attrs: { 'aria-hidden': 'true' } }),
      element('span', { className: 'meta-item', text: movie.releaseDateLabel }),
      element('span', { className: 'separator', attrs: { 'aria-hidden': 'true' } }),
      element('span', { className: 'meta-item card-badge', text: movie.certification }),
    ]);
    const detailContent = element('div', { className: 'detail-content' }, [
      element('div', { className: 'meta-list saved-m' }, [
        element('h1', { className: 'heading', text: movie.title }),
        saveButton,
      ]),
      meta,
      element('p', {
        className: 'genre',
        text: movie.genres.map((genre) => genre.name).join(', ') || 'Genres unavailable',
      }),
    ]);
    if (movie.tagline) detailContent.append(element('p', { className: 'tagline', text: movie.tagline }));
    detailContent.append(
      element('p', { className: 'overview' }, [
        element('strong', { text: 'Overview' }),
        element('br'),
        document.createTextNode(movie.overview),
      ]),
    );
    const detailList = element('ul', { className: 'detail-list' });
    const socialLinks = createSocialLinks(movie);
    if (socialLinks.childElementCount) detailList.append(detailRow('Social', socialLinks));
    if (movie.cast.length) {
      const cast = element('div', { className: 'list-actor' });
      for (const person of movie.cast.slice(0, 10)) {
        if (Number(person.id) > 0)
          cast.append(
            element('a', {
              text: `${person.name ?? 'Unknown person'} (${person.character ?? 'Role unavailable'})`,
              attrs: { href: actorUrl(person.id) },
            }),
          );
      }
      detailList.append(detailRow('Starring', cast));
    }
    const directors = movie.crew
      .filter((person) => person?.job === 'Director')
      .map((person) => person.name)
      .filter(Boolean);
    if (directors.length) detailList.append(detailRow('Directed By', element('p', { text: directors.join(', ') })));
    detailList.append(detailRow('Status', element('p', { text: movie.status })));
    detailList.append(detailRow('Language', element('p', { text: languageName(movie.originalLanguage) })));
    detailList.append(detailRow('Budget', element('p', { text: formatCurrency(movie.budget) })));
    detailList.append(detailRow('Revenue', element('p', { text: formatCurrency(movie.revenue) })));
    if (movie.keywords.length) {
      const keywords = element('ul', { className: 'keywords' });
      for (const keyword of movie.keywords) {
        if (keyword?.name)
          keywords.append(
            element('li', {}, [element('a', { text: keyword.name, attrs: { href: searchUrl(keyword.name) } })]),
          );
      }
      detailList.append(detailRow('Keywords', keywords));
    }
    detailContent.append(detailList);
    const detailBox = element('div', { className: 'detail-box' }, [detailContent]);
    const videos = movie.videos.filter(
      (video) => video?.site === 'YouTube' && ['Trailer', 'Teaser'].includes(video.type),
    );
    if (videos.length) {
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
        videoSlider.append(element('div', { className: 'video-card' }, [frame]));
      }
      detailBox.append(
        element('div', { className: 'title-wrapper' }, [
          element('h2', { className: 'title-large', text: 'Trailers and clips' }),
        ]),
        element('div', { className: 'slider-list' }, [videoSlider]),
      );
    }
    section.append(backdrop, element('figure', { className: 'poster-box movie-poster' }, [image]), detailBox);
    runtime.content.append(section);
    const similarSection = element('section', { className: 'movie-list' }, [
      element('div', { className: 'title-wrapper' }, [
        element('h2', { className: 'title-large', text: 'You may also like' }),
      ]),
    ]);
    const similarGrid = renderMovieGrid(similar, runtime, 'slider-inner');
    if (similarGrid.childElementCount) {
      similarGrid.setAttribute('aria-label', 'Similar movies');
      similarSection.append(element('div', { className: 'slider-list' }, [similarGrid]));
    } else similarSection.append(renderEmpty('No similar movies available.'));
    runtime.content.append(similarSection);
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

function detailRow(label, value) {
  return element('li', { className: 'list-item' }, [element('p', { className: 'list-name', text: label }), value]);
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
    const link = createSocialIconLink(label, url, { separated: ['Official website', 'IMDb'].includes(label) });
    if (link) links.append(link);
  }
  return links;
}

if (document.querySelector('[data-page="movie-detail"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderMovieDetail(runtime);
}
