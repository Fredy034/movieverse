import { expect, test } from '@playwright/test';

import { mockTmdb } from './helpers.js';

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

test('movie and actor links preserve their identifiers', async ({ page }) => {
  await page.goto('/detail.html?id=1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Movie');
  await page.getByRole('link', { name: /Test Actor/ }).click();
  await expect(page).toHaveURL(/actor-detail\.html\?id=3$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Actor');
});
