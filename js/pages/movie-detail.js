'use strict';

import { renderEmpty, renderError } from '../components/view-state.js';
import { clear, element, safeExternalLink, setImageSource } from '../dom.js';
import { normalizeMovie } from '../normalizers.js';
import { actorUrl, readMovieId, searchUrl } from '../url-state.js';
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
    const image = element('img', { className: 'img-cover', attrs: { alt: `Poster for ${movie.title}` } });
    setImageSource(image, movie.posterUrl, './assets/poster-bg-icon.png');
    section.append(
      element('figure', { className: 'poster-box' }, [image]),
      element('h1', { className: 'heading', text: movie.title }),
      element('p', { text: movie.overview }),
      element('p', { className: 'meta-list', text: `${movie.releaseDateLabel} · ${movie.ratingLabel}` }),
    );
    const homepage = safeExternalLink(movie.homepage);
    if (homepage)
      section.append(
        element('a', {
          text: 'Official website',
          attrs: { href: homepage, target: '_blank', rel: 'noopener noreferrer' },
        }),
      );
    if (movie.cast.length) {
      const cast = element('section', {}, [element('h2', { text: 'Cast' })]);
      for (const person of movie.cast.slice(0, 20)) {
        if (Number(person.id) > 0)
          cast.append(
            element('a', {
              text: `${person.name ?? 'Unknown person'} (${person.character ?? 'Role unavailable'})`,
              attrs: { href: actorUrl(person.id) },
            }),
          );
      }
      section.append(cast);
    }
    if (movie.keywords.length) {
      const keywords = element('section', {}, [element('h2', { text: 'Keywords' })]);
      for (const keyword of movie.keywords) {
        if (keyword?.name)
          keywords.append(element('a', { text: keyword.name, attrs: { href: searchUrl(keyword.name) } }));
      }
      section.append(keywords);
    }
    runtime.content.append(section);
    const similarSection = element('section', { className: 'movie-list' }, [element('h2', { text: 'Similar movies' })]);
    const similarGrid = renderMovieGrid(similar, runtime);
    similarSection.append(similarGrid.childElementCount ? similarGrid : renderEmpty('No similar movies available.'));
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

if (document.querySelector('[data-page="movie-detail"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderMovieDetail(runtime);
}
