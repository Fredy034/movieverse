export const movie = {
  id: 1,
  title: 'Test Movie',
  overview: 'A controlled test movie.',
  vote_average: 8.2,
  release_date: '2026-01-02',
  poster_path: null,
  backdrop_path: null,
  genre_ids: [28],
  genres: [{ id: 28, name: 'Action' }],
  casts: { cast: [{ id: 3, name: 'Test Actor', character: 'Hero' }], crew: [] },
  videos: { results: [] },
  keywords: { keywords: [{ name: 'space' }] },
};

export async function mockTmdb(page, options = {}) {
  await page.route('https://api.themoviedb.org/**', async (route) => {
    const url = new URL(route.request().url());
    if (options.failOnce && !options.failOnce.used && url.pathname.endsWith('/movie/popular')) {
      options.failOnce.used = true;
      await route.fulfill({ status: 503, json: { status_message: 'Unavailable' } });
      return;
    }
    if (url.pathname.endsWith('/genre/movie/list')) {
      await route.fulfill({ json: { genres: [{ id: 28, name: 'Action' }] } });
    } else if (url.pathname.endsWith('/person/3')) {
      await route.fulfill({
        json: {
          id: 3,
          name: 'Test Actor',
          biography: 'Actor biography.',
          birthday: '1980-01-01',
          movie_credits: { cast: [{ ...movie, character: 'Hero' }], crew: [] },
          external_ids: {},
        },
      });
    } else if (url.pathname.endsWith('/movie/1/similar')) {
      await route.fulfill({ json: { results: [] } });
    } else if (url.pathname.endsWith('/movie/1')) {
      await route.fulfill({ json: movie });
    } else {
      await route.fulfill({ json: { results: [movie], total_pages: 1 } });
    }
  });
}
