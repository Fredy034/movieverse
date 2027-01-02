import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHome } from '../../js/pages/home.js';

const movie = {
  id: 1,
  title: 'Movie',
  vote_average: 8,
  release_date: '2026-01-02',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  overview: 'A featured movie overview.',
  genre_ids: [28],
};

const show = { id: 1, name: 'Show', vote_average: 9, first_air_date: '2020-02-03', genre_ids: [18] };

/** Without its own answer, a list of series is empty. */
function runtime({ discoverTv = async () => ({ results: [] }), getHomeCollection, ...client }) {
  const content = document.createElement('article');
  const emptySeries = async (path) => (path.includes('/tv/') ? { results: [] } : getHomeCollection(path));
  return {
    client: { discoverTv, getHomeCollection: client.withSeries ? getHomeCollection : emptySeries, ...client },
    content,
    storage: localStorage,
    navigate: vi.fn(),
    loadGenres: vi.fn(),
    loadMoviePreview: vi.fn(async (id) => ({ ...movie, id, runtime: 97 })),
    loadTvPreview: vi.fn(async (id) => ({ id, seasons: [{}, {}] })),
  };
}

describe('home page', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the approved manual hero and discovery order', async () => {
    const heroMovies = [
      { ...movie, id: 1, title: 'First' },
      { ...movie, id: 2, title: 'Second' },
      { ...movie, id: 3, title: 'Third' },
    ];
    const page = runtime({
      getPopularMovies: async () => ({ results: heroMovies }),
      getHomeCollection: async () => ({ results: [movie] }),
    });
    page.loadGenres.mockResolvedValue({ genres: [{ id: 28, name: 'Action' }] });
    page.content.scrollTop = 240;
    await renderHome(page);

    expect(page.content.scrollTop).toBe(0);
    expect(page.content.querySelector('.featured-carousel')?.getAttribute('aria-roledescription')).toBe('carousel');
    expect(page.content.querySelectorAll('[data-carousel-dot]')).toHaveLength(3);
    expect(page.content.querySelector('[data-carousel-count]').textContent).toBe('1 / 3');
    await vi.waitFor(() => expect(page.content.querySelector('[data-featured-runtime]').textContent).toBe('1h 37min'));
    expect([...page.content.querySelectorAll('.movie-list h2')].map((node) => node.textContent)).toEqual([
      'Trending now',
      'Popular movies',
      'Popular series',
      'Upcoming movies',
      'Top rated movies',
      'Top rated series',
    ]);
    expect(page.content.querySelector('.genre-browser a').textContent).toBe('Action');
    expect(page.content.querySelector('.movie-list').nextElementSibling.className).toBe('genre-browser');
    expect(page.content.querySelectorAll('h1')).toHaveLength(1);
    expect(page.content.querySelector('.featured-slide a').getAttribute('href')).toBe('./detail.html?id=1');
    expect(page.content.querySelectorAll('.movie-card')).toHaveLength(4);
    expect(page.loadMoviePreview).toHaveBeenCalledWith(1);
  });

  it('keeps slide visibility, controls, count, and save state in sync', async () => {
    const heroMovies = [
      { ...movie, id: 1, title: 'First' },
      { ...movie, id: 2, title: 'Second' },
      { ...movie, id: 3, title: 'Third' },
    ];
    const page = runtime({
      getPopularMovies: async () => ({ results: heroMovies }),
      getHomeCollection: async () => ({ results: [] }),
    });
    page.loadGenres.mockResolvedValue({ genres: [{ id: 28, name: 'Action' }] });
    await renderHome(page);

    const slides = page.content.querySelectorAll('.featured-slide');
    const dots = page.content.querySelectorAll('[data-carousel-dot]');
    const count = page.content.querySelector('[data-carousel-count]');
    page.content.querySelector('[data-carousel-next]').click();

    expect(slides[0].hidden).toBe(true);
    expect(slides[1].hidden).toBe(false);
    expect(dots[1].getAttribute('aria-pressed')).toBe('true');
    expect(count.textContent).toBe('2 / 3');
    const secondSave = slides[1].querySelector('.save-btn');
    secondSave.click();
    expect(secondSave.getAttribute('aria-pressed')).toBe('true');
    expect(secondSave.textContent).toBe('Saved');

    page.content.querySelector('[data-carousel-previous]').click();
    expect(slides[0].hidden).toBe(false);
    expect(count.textContent).toBe('1 / 3');

    dots[2].click();
    expect(slides[2].hidden).toBe(false);
    expect(dots[2].getAttribute('aria-pressed')).toBe('true');
    expect(count.textContent).toBe('3 / 3');
    expect(slides[2].querySelector('.save-btn').getAttribute('aria-pressed')).toBe('false');

    dots[1].click();
    expect(secondSave.getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps the rest of the page when one list fails, and retries only that list', async () => {
    let fail = true;
    const getHomeCollection = vi.fn(async (path) => {
      if (path === '/movie/upcoming' && fail) throw new Error('offline');
      return { results: [movie] };
    });
    const page = runtime({ getPopularMovies: async () => ({ results: [movie] }), getHomeCollection });
    page.loadGenres.mockResolvedValue({ genres: [] });
    await renderHome(page);

    expect(page.content.querySelector('.featured-carousel')).not.toBeNull();
    expect(page.content.querySelectorAll('.movie-card')).toHaveLength(3);
    const alert = page.content.querySelector('[role="alert"]');
    expect(alert.closest('section').querySelector('h2').textContent).toBe('Upcoming movies');

    fail = false;
    alert.querySelector('button').click();
    await vi.waitFor(() => expect(page.content.querySelectorAll('.movie-card')).toHaveLength(4));
    expect(getHomeCollection).toHaveBeenCalledTimes(5);
  });

  it('alternates movies and series, and says which is which', async () => {
    const page = runtime({
      withSeries: true,
      getPopularMovies: async () => ({ results: [movie, { ...movie, id: 2, title: 'Second' }] }),
      discoverTv: async () => ({ results: [show] }),
      getHomeCollection: async (path) => ({
        results: path.startsWith('/trending/all')
          ? [
              { ...movie, media_type: 'movie' },
              { ...show, media_type: 'tv' },
              { id: 9, name: 'Actor', media_type: 'person' },
            ]
          : path.includes('/tv/')
            ? [show]
            : [movie],
      }),
    });
    page.loadGenres.mockImplementation(async (type) => ({
      genres: [type === 'tv' ? { id: 18, name: 'Drama' } : { id: 28, name: 'Action' }],
    }));
    await renderHome(page);

    const slides = [...page.content.querySelectorAll('.featured-slide')];
    expect(slides.map((slide) => slide.querySelector('.eyebrow').textContent)).toEqual([
      'Featured movie',
      'Featured series',
      'Featured movie',
    ]);
    expect(slides[1].querySelector('a').getAttribute('href')).toBe('./tv-detail.html?id=1');
    page.content.querySelector('[data-carousel-next]').click();
    await vi.waitFor(() => expect(slides[1].querySelector('[data-featured-runtime]').textContent).toBe('2 seasons'));

    const [trending, popular] = page.content.querySelectorAll('.movie-list');
    expect([...trending.querySelectorAll('.movie-card__media .card-badge')].map((node) => node.textContent)).toEqual([
      'Movie',
      'Series',
    ]);
    expect(popular.querySelector('.movie-card__media .card-badge')).toBeNull();
    const genreLinks = () =>
      [...page.content.querySelectorAll('.genre-browser a')].map((link) => link.getAttribute('href'));
    expect(genreLinks()).toEqual(['./movie-list.html?genre=28&name=Action']);
    const showSeries = page.content.querySelector('.genre-browser [data-browse-type="tv"]');
    showSeries.click();
    expect(genreLinks()).toEqual(['./tv-list.html?genre=18&name=Drama']);
    expect(showSeries.getAttribute('aria-pressed')).toBe('true');
    expect(page.content.querySelectorAll('.genre-browser [aria-pressed="true"]')).toHaveLength(1);
  });

  it('keeps the hero with only movies when the series fail', async () => {
    const page = runtime({
      withSeries: true,
      getPopularMovies: async () => ({ results: [movie] }),
      getHomeCollection: async (path) => {
        if (path.includes('/tv/')) throw new Error('offline');
        return { results: [movie] };
      },
    });
    page.loadGenres.mockResolvedValue({ genres: [] });
    await renderHome(page);
    expect(page.content.querySelectorAll('.featured-slide')).toHaveLength(1);
  });

  it('shows one recoverable error when nothing loads', async () => {
    const offline = async () => {
      throw Object.assign(new Error('offline'), { kind: 'network' });
    };
    const page = runtime({
      withSeries: true,
      getPopularMovies: offline,
      getHomeCollection: offline,
      discoverTv: offline,
    });
    page.loadGenres.mockRejectedValue(new Error('offline'));
    await renderHome(page);

    expect(page.content.getAttribute('aria-busy')).toBe('false');
    expect(page.content.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(page.content.querySelector('h1').textContent).toBe('We couldn’t load the movies and series');
    expect(page.content.querySelector('[role="alert"] button').textContent).toBe('Try again');
  });

  it('downloads the image of a slide when it is first shown', async () => {
    const page = runtime({
      getPopularMovies: async () => ({ results: [movie, { ...movie, id: 2 }] }),
      getHomeCollection: async () => ({ results: [] }),
    });
    page.loadGenres.mockResolvedValue({ genres: [] });
    await renderHome(page);
    const images = page.content.querySelectorAll('.featured-backdrop');

    expect(images[0].getAttribute('src')).toContain('/w1280/');
    expect(images[1].hasAttribute('src')).toBe(false);
    page.content.querySelector('[data-carousel-next]').click();
    expect(images[1].hasAttribute('src')).toBe(true);
  });
});
