import { describe, expect, it } from 'vitest';

import actorNullable from '../fixtures/actor-nullable.json';
import movieNullable from '../fixtures/movie-nullable.json';
import {
  normalizeActor,
  normalizeMovie,
  normalizeMovieCollection,
  normalizeMovieSummary,
} from '../../js/normalizers.js';

describe('movie normalization', () => {
  it('turns nullable movie data into a safe view model', () => {
    expect(normalizeMovie(movieNullable)).toMatchObject({
      id: 335977,
      title: 'Unknown title',
      overview: 'Overview unavailable.',
      posterUrl: './assets/poster-bg-icon.svg',
      backdropUrl: './assets/poster-bg-icon.svg',
      releaseDateLabel: 'Release date unavailable',
      releaseYear: 'Unknown year',
      rating: null,
      ratingLabel: 'Not rated',
      genres: [],
      cast: [],
      crew: [],
      videos: [],
      keywords: [],
      homepage: null,
    });
  });

  it('bounds ratings, validates images, and formats complete summaries', () => {
    expect(
      normalizeMovieSummary({
        id: 9,
        title: 'Movie',
        vote_average: 14,
        popularity: 42.5,
        release_date: '2026-08-23',
        poster_path: '/poster.jpg',
        genre_ids: [28, 'bad'],
      }),
    ).toEqual({
      id: 9,
      title: 'Movie',
      rating: 10,
      ratingLabel: '10.0',
      popularity: 42.5,
      runtime: null,
      releaseDate: '2026-08-23',
      releaseDateLabel: 'Aug 23, 2026',
      releaseYear: '2026',
      posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
      posterSet:
        'https://image.tmdb.org/t/p/w185/poster.jpg 185w, https://image.tmdb.org/t/p/w342/poster.jpg 342w, https://image.tmdb.org/t/p/w500/poster.jpg 500w',
      backdropUrl: 'https://image.tmdb.org/t/p/w780/poster.jpg',
      backdropSet: null,
      overview: 'Overview unavailable.',
      genreIds: [28],
      originalLanguage: 'Language unavailable',
    });
  });

  it('preserves a valid runtime when a movie summary provides it', () => {
    expect(normalizeMovieSummary({ id: 9, runtime: 117 })).toMatchObject({ runtime: 117 });
  });

  it('normalizes missing or malformed collections to an empty array', () => {
    expect(normalizeMovieCollection(null)).toEqual([]);
    expect(normalizeMovieCollection({ results: 'invalid' })).toEqual([]);
  });

  it('normalizes writers and production companies', () => {
    const movie = normalizeMovie({
      casts: {
        crew: [
          { job: 'Director', name: 'Director' },
          { department: 'Writing', name: 'Writer' },
          { job: 'Screenplay', name: 'Writer' },
        ],
      },
      production_companies: [
        { id: 9, name: 'Studio' },
        { id: 10, name: 'Studio' },
      ],
    });

    expect(movie.directors).toEqual(['Director']);
    expect(movie.writers).toEqual(['Writer']);
    expect(movie.productionCompanies).toEqual(['Studio']);
  });
});

describe('actor normalization', () => {
  it('turns nullable actor data into a safe view model', () => {
    expect(normalizeActor(actorNullable)).toMatchObject({
      id: 3,
      name: 'Unknown person',
      biography: 'Biography unavailable.',
      birthday: null,
      birthdayLabel: 'Birthday unavailable',
      gender: 'Unknown',
      placeOfBirth: 'Place of birth unavailable',
      profileUrl: './assets/poster-bg-icon.svg',
      ratingLabel: 'Not rated',
      aliases: [],
      cast: [],
      crew: [],
      homepage: null,
      socialLinks: [],
    });
  });

  it('keeps only HTTPS external links', () => {
    const actor = normalizeActor({
      id: 3,
      name: 'Person',
      homepage: 'https://example.com/person',
      external_ids: { instagram_id: 'person', twitter_id: null, facebook_id: 'person.page' },
      movie_credits: { cast: [], crew: [] },
    });
    expect(actor.homepage).toBe('https://example.com/person');
    expect(actor.socialLinks).toEqual([
      { label: 'Instagram', url: 'https://www.instagram.com/person/' },
      { label: 'Facebook', url: 'https://www.facebook.com/person.page' },
    ]);
  });
});
