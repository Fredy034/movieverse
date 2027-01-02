import { expect, test } from '@playwright/test';

import { mockTmdb, movie, openPage } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

test('search produces a reload-safe canonical URL', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Open search' }).click();
  await page.getByRole('searchbox', { name: 'Search movies, series and people' }).fill('<Alien & Predator>');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/all-list\.html\?query=%3CAlien\+%26\+Predator%3E$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Results for “<Alien & Predator>”');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Results for “<Alien & Predator>”');
});

test('catalogue filters produce a reload-safe canonical URL', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/movie-list.html?query=Alien');
  const filters = page.getByRole('form', { name: 'Movie filters' });
  await filters.getByRole('spinbutton', { name: 'Release year' }).fill('2026');
  await filters.getByRole('combobox', { name: 'Rating' }).selectOption('7');
  await filters.getByRole('combobox', { name: 'Sort by' }).selectOption('rating.desc');
  await filters.getByRole('button', { name: 'Apply filters' }).click();

  await expect(page).toHaveURL(/movie-list\.html\?query=Alien&year=2026&rating=7&sort=rating\.desc$/);
  await page.reload();
  await expect(page.getByRole('spinbutton', { name: 'Release year' })).toHaveValue('2026');
  await expect(page.getByRole('combobox', { name: 'Rating' })).toHaveValue('7');
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('rating.desc');
});

test('mobile catalogue controls open in a filter sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/movie-list.html?query=Alien&year=2026');
  await page.getByRole('button', { name: 'Filters · 1' }).click();

  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await expect(sheet.getByRole('form', { name: 'Movie filters' })).toBeVisible();
  await expect(sheet.getByRole('spinbutton', { name: 'Release year' })).toHaveValue('2026');
  await expect(sheet.getByRole('button', { name: 'Apply filters' })).toHaveCount(1);
});

test('favorites persist and use the canonical saved view', async ({ page }) => {
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Save Test Movie' }).first().click();
  await page
    .locator('a[href="./all-list.html?view=favorites"]:visible')
    .filter({ hasText: /^Saved$/ })
    .click();
  await expect(page).toHaveURL(/all-list\.html\?view=favorites$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Saved movies and series');
  await expect(page.getByRole('link', { name: 'Test Movie', exact: true })).toBeVisible();
});

test('featured carousel uses manual controls and canonical movie links', async ({ page }) => {
  await page.route('https://api.themoviedb.org/3/movie/popular**', async (route) => {
    await route.fulfill({
      json: {
        results: [
          { ...movie, id: 1, title: 'First' },
          { ...movie, id: 2, title: 'Second' },
          { ...movie, id: 3, title: 'Third' },
        ],
      },
    });
  });
  // Only movies here; the unit tests cover how series alternate with them.
  await page.route('https://api.themoviedb.org/3/trending/tv/week**', (route) =>
    route.fulfill({ json: { results: [] } }),
  );
  await page.goto('/index.html');

  const carousel = page.getByLabel('Featured movies and series');
  await expect(carousel.getByText('1 / 3')).toBeVisible();
  await carousel.getByRole('button', { name: 'Next featured title' }).click();
  await expect(carousel.getByRole('heading', { name: 'Second' })).toBeVisible();
  await expect(carousel.locator('[data-carousel-dot]').nth(1)).toHaveAttribute('aria-pressed', 'true');
  const save = carousel.locator('.featured-slide:not([hidden]) .save-btn');
  await save.click();
  await expect(save).toHaveText('Saved');
  await expect(save).toHaveAttribute('aria-pressed', 'true');

  await carousel.getByRole('button', { name: 'Previous featured title' }).click();
  await expect(carousel.getByRole('heading', { name: 'First' })).toBeVisible();
  // Phones use the arrows only: ten dots would not fit at a touchable size.
  const third = carousel.getByRole('button', { name: 'Show Third' });
  if (await third.isVisible()) await third.click();
  else await carousel.getByRole('button', { name: 'Previous featured title' }).click();
  await expect(carousel.getByRole('heading', { name: 'Third' })).toBeVisible();
  await carousel.getByRole('link', { name: 'More info about Third' }).click();
  await expect(page).toHaveURL(/detail\.html\?id=3$/);
});

test('a person leads to their series', async ({ page }) => {
  await openPage(page, '/actor-detail.html?id=3');
  const credits = page.locator('.credits-timeline');
  await expect(credits).toContainText('as Commander Vega · 62 episodes');
  await credits.getByRole('link', { name: 'Test Series' }).click();
  await expect(page).toHaveURL(/tv-detail\.html\?id=1$/);
});

test('movie and actor links preserve their identifiers', async ({ page }) => {
  await openPage(page, '/detail.html?id=1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Movie');
  await page.getByRole('link', { name: /^Test Actor/ }).click();
  await expect(page).toHaveURL(/actor-detail\.html\?id=3$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Actor');
});

test('Movies opens the whole catalogue', async ({ page }) => {
  const discover = page.waitForRequest(/\/discover\/movie/);
  await page.goto('/index.html');
  await page
    .locator('a[href="./movie-list.html"]:visible')
    .filter({ hasText: /^Movies$/ })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All movies');
  expect(new URL((await discover).url()).searchParams.has('with_genres')).toBe(false);
  await expect(page.locator('a[aria-current="page"]:visible')).toHaveText('Movies');
});

test('a search finds people as well as movies', async ({ page }) => {
  await openPage(page, '/all-list.html?query=test+actor');
  const people = page.getByRole('region', { name: 'People' });
  await people.getByRole('link', { name: /^Test Actor/ }).click();
  await expect(page).toHaveURL(/actor-detail\.html\?id=3$/);
});

test('active filters can be removed one by one', async ({ page }) => {
  await openPage(page, '/movie-list.html?genre=28&name=Action&language=es&rating=7');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Action movies in Spanish');
  await page.locator('.chips a').filter({ hasText: 'Rated 7+' }).click();
  await expect(page).toHaveURL(/movie-list\.html\?genre=28&name=Action&language=es$/);
});

test('a keyword lists the movies about it', async ({ page }) => {
  await openPage(page, '/detail.html?id=1');
  await page.getByRole('link', { name: 'found family' }).click();
  await expect(page).toHaveURL(/movie-list\.html\?keyword=41&name=found\+family$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Movies about “found family”');
});

test('the menu browses genres and languages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page, '/index.html');
  await page.getByRole('button', { name: 'Browse genres and languages' }).click();
  await page.getByRole('dialog', { name: 'Browse' }).getByRole('link', { name: 'Drama' }).click();
  await expect(page).toHaveURL(/movie-list\.html\?genre=18&name=Drama$/);
});

for (const path of [
  '/index.html',
  '/movie-list.html',
  '/detail.html?id=1',
  '/actor-detail.html?id=3',
  '/tv-list.html',
  '/all-list.html?query=test',
  '/tv-detail.html?id=1',
  '/privacy.html',
  '/404.html',
]) {
  test(`works when the browser blocks site data: ${path}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      for (const name of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, name, {
          get() {
            throw new DOMException('Access is denied.', 'SecurityError');
          },
        });
      }
    });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.getByRole('button', { name: /Switch to .* theme/ }).click();
    expect(errors).toEqual([]);
  });
}
