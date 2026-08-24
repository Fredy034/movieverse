'use strict';

import { toggleFavorite } from './favorites.js';
import { actorUrl, favoritesUrl, genreUrl, languageUrl, movieUrl, searchUrl } from './url-state.js';

const addEventOnElements = (elements, eventType, callback) => {
  for (const element of elements) element.addEventListener(eventType, callback);
};

window.addEventOnElements = addEventOnElements;

const searchBox = document.querySelector('[search-box]');
if (searchBox) {
  addEventOnElements(document.querySelectorAll('[search-toggler]'), 'click', () =>
    searchBox.classList.toggle('active'),
  );
}

window.getMovieDetail = (movieId) => {
  window.location.href = movieUrl(movieId);
};

window.getActorDetail = (actorId) => {
  window.location.href = actorUrl(actorId);
};

window.getMovieKeyword = (keyword) => {
  window.location.href = searchUrl(keyword);
};

window.getMovieList = (urlParam, name) => {
  const [key, value] = String(urlParam).split('=');
  window.location.href = key === 'with_genres' ? genreUrl(value, name) : languageUrl(value, name);
};

window.getSavedMovies = (element, movieId) => {
  const { saved } = toggleFavorite(window.localStorage, movieId);
  element.classList.toggle('saved', saved);
  element.classList.toggle('removed', !saved);
  if (new URL(window.location.href).searchParams.get('view') === 'favorites') window.location.reload();
};

window.reloadPageWithFavorites = () => {
  window.location.href = favoritesUrl();
};
