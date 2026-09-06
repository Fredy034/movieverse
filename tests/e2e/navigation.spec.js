import { expect, test } from '@playwright/test';

import { mockTmdb, movie } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

test('search produces a reload-safe canonical URL', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Movie');
  await page.getByRole('button', { name: 'Open search' }).click();
  await page.getByRole('searchbox', { name: 'Search movies' }).fill('<Alien & Predator>');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/movie-list\.html\?query=%3CAlien\+%26\+Predator%3E$/);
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
  await filters.getByRole('combobox', { name: 'Sort' }).selectOption('rating.desc');
  await filters.getByRole('button', { name: 'Apply filters' }).click();

  await expect(page).toHaveURL(/movie-list\.html\?query=Alien&year=2026&rating=7&sort=rating\.desc$/);
  await page.reload();
  await expect(page.getByRole('spinbutton', { name: 'Release year' })).toHaveValue('2026');
  await expect(page.getByRole('combobox', { name: 'Rating' })).toHaveValue('7');
  await expect(page.getByRole('combobox', { name: 'Sort' })).toHaveValue('rating.desc');
});

test('mobile catalogue controls use the existing filter sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/movie-list.html?query=Alien&year=2026');
  await page.locator('[data-menu-button]').click();

  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await expect(sheet.getByRole('form', { name: 'Movie filters' })).toBeVisible();
  await expect(sheet.getByRole('spinbutton', { name: 'Release year' })).toHaveValue('2026');
  await expect(sheet.getByRole('button', { name: 'Apply filters' })).toHaveCount(1);
});

test('favorites persist and use the canonical saved view', async ({ page }) => {
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Add Test Movie to favorites' }).first().click();
  await page
    .locator('a[href="./movie-list.html?view=favorites"]:visible')
    .filter({ hasText: /^Saved$/ })
    .click();
  await expect(page).toHaveURL(/movie-list\.html\?view=favorites$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Saved movies');
  await expect(page.getByRole('link', { name: 'View details for Test Movie' })).toBeVisible();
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
  await page.goto('/index.html');

  const carousel = page.getByLabel('Featured movies');
  await expect(carousel.getByText('1 / 3')).toBeVisible();
  await carousel.getByRole('button', { name: 'Next featured movie' }).click();
  await expect(carousel.getByRole('heading', { name: 'Second' })).toBeVisible();
  await expect(carousel.locator('[data-carousel-dot]').nth(1)).toHaveAttribute('aria-pressed', 'true');
  const save = carousel.locator('.featured-slide:not([hidden]) [data-carousel-save]');
  await save.click();
  await expect(save).toHaveText('Saved');
  await expect(save).toHaveAttribute('aria-pressed', 'true');

  await carousel.getByRole('button', { name: 'Previous featured movie' }).click();
  await expect(carousel.getByRole('heading', { name: 'First' })).toBeVisible();
  await carousel.locator('[data-carousel-dot]').nth(2).click();
  await expect(carousel.getByRole('heading', { name: 'Third' })).toBeVisible();
  await carousel.getByRole('link', { name: 'More info' }).click();
  await expect(page).toHaveURL(/detail\.html\?id=3$/);
});

test('movie and actor links preserve their identifiers', async ({ page }, testInfo) => {
  await page.goto('/detail.html?id=1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Movie');
  const actorLink = page.getByRole('link', { name: 'View profile for Test Actor' });
  if (testInfo.project.name === 'desktop-chromium') {
    await actorLink.focus();
    await expect(page.getByLabel('Test Actor preview')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Test Actor preview')).toHaveCount(0);
    await expect(actorLink).toBeFocused();
  } else {
    await expect(page.getByLabel('Test Actor preview')).toHaveCount(0);
  }
  await actorLink.click();
  await expect(page).toHaveURL(/actor-detail\.html\?id=3$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Actor');
});
