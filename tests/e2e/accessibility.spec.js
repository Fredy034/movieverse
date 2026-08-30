import { expect, test } from '@playwright/test';

import { mockTmdb, movie } from './helpers.js';

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

test('skip link, menu, search, and theme are keyboard operable', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('.mobile-nav a')).toHaveText(['Home', 'Movies', 'Genres', 'Saved']);
  await expect(page.locator('.mobile-nav a[aria-current="page"]')).toHaveCSS('color', 'rgb(229, 9, 50)');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();

  const menu = page.locator('[data-menu-button]');
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  const dialog = page.getByRole('dialog', { name: 'Filters' });
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect
    .poll(() =>
      dialog.evaluate((sheet) => {
        const bounds = sheet.getBoundingClientRect();
        return (
          bounds.left === 0 &&
          bounds.right === window.innerWidth &&
          bounds.bottom === window.innerHeight &&
          bounds.height < window.innerHeight
        );
      }),
    )
    .toBe(true);
  await expect(page.getByRole('button', { name: 'Close filters' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();

  const theme = page.locator('[data-theme-button]');
  await theme.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
});

test('API errors are announced and retryable', async ({ page }) => {
  await page.unroute('https://api.themoviedb.org/**');
  const failOnce = { used: false };
  await mockTmdb(page, { failOnce });
  await page.goto('/index.html');
  await expect(page.getByRole('alert')).toContainText('Movies could not be loaded.');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Movie');
});

test('catalogue pagination announces appended results without replacing earlier rows', async ({ page }) => {
  await page.route('https://api.themoviedb.org/3/search/movie**', async (route) => {
    const requested = new URL(route.request().url());
    const pageNumber = requested.searchParams.get('page');
    await route.fulfill({
      json: {
        results: [
          { ...movie, id: pageNumber === '2' ? 2 : 1, title: pageNumber === '2' ? 'Second Movie' : 'First Movie' },
        ],
        total_pages: 2,
      },
    });
  });
  await page.goto('/movie-list.html?query=Alien');

  await page.getByRole('button', { name: 'Load more' }).click();

  await expect(page.locator('[data-results-announcement]')).toHaveText('1 more movie loaded.');
  await expect(page.locator('[data-result-row]')).toHaveCount(2);
});

test('critical pages produce no unexpected console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const path of ['/index.html', '/movie-list.html?query=Alien', '/detail.html?id=1', '/actor-detail.html?id=3']) {
    await page.goto(path);
    await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  }
  expect(errors).toEqual([]);
});
