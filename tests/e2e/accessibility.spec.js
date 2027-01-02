import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { mockTmdb, movie, openPage } from './helpers.js';

const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

test('skip link, menu, search, and theme are keyboard operable', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('.mobile-nav a')).toHaveText(['Home', 'Movies', 'Series', 'Saved']);
  await expect(page.locator('.mobile-nav a[aria-current="page"]')).toHaveText('Home');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();

  const menu = page.locator('[data-menu-button]');
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  const dialog = page.getByRole('dialog', { name: 'Browse' });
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
  await expect(page.getByRole('button', { name: 'Close browse menu' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();

  const theme = page.locator('[data-theme-button]');
  await theme.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(theme).toHaveAccessibleName('Switch to light theme');
});

test('a failed list is announced and retried without losing the rest of the page', async ({ page }) => {
  await page.unroute('https://api.themoviedb.org/**');
  let failing = true;
  await mockTmdb(page, { fail: (path) => failing && path.endsWith('/movie/upcoming') });
  await openPage(page, '/index.html');
  await expect(page.locator('.featured-carousel')).toBeVisible();
  const section = page.getByRole('region', { name: 'Upcoming movies' });
  await expect(section.getByRole('alert')).toContainText('This list couldn’t be loaded.');
  failing = false;
  await section.getByRole('button', { name: 'Try again' }).click();
  await expect(section.locator('.movie-card')).toHaveCount(3);
});

test('a service failure explains itself and recovers', async ({ page }) => {
  await page.unroute('https://api.themoviedb.org/**');
  let failing = true;
  await mockTmdb(page, { fail: () => failing });
  await openPage(page, '/index.html');
  await expect(page.getByRole('alert')).toHaveCount(1);
  await expect(page.getByRole('alert')).toContainText('Service problem');
  failing = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.featured-carousel')).toBeVisible();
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
  await expect(page.getByRole('link', { name: 'Second Movie' })).toBeFocused();
});

test('critical pages produce no unexpected console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const path of [
    '/index.html',
    '/movie-list.html?query=Alien',
    '/detail.html?id=1',
    '/actor-detail.html?id=3',
    '/tv-list.html',
    '/tv-detail.html?id=1',
  ]) {
    await openPage(page, path);
  }
  expect(errors).toEqual([]);
});

for (const theme of ['light', 'dark']) {
  test(`has no detectable accessibility problems: ${theme}`, async ({ page }, testInfo) => {
    // Each project scans at its own device size.
    if (testInfo.project.name === 'desktop-chromium') await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((value) => {
      localStorage.setItem('theme', value);
      localStorage.setItem('movieverse:favorites', '["1"]');
      localStorage.setItem('movieverse:tv-favorites', '["1"]');
    }, theme);
    for (const path of [
      '/index.html',
      '/movie-list.html?query=test&genre=28&rating=7',
      '/movie-list.html?view=favorites',
      '/all-list.html?view=favorites',
      '/all-list.html?query=test',
      '/detail.html?id=1',
      '/actor-detail.html?id=3',
      '/detail.html',
      '/tv-list.html?query=test&genre=18&rating=7',
      '/tv-list.html?view=favorites',
      '/tv-detail.html?id=1',
      '/tv-detail.html',
      '/privacy.html',
      '/404.html',
    ]) {
      if (['/404.html', '/privacy.html'].includes(path)) await page.goto(path);
      else await openPage(page, path);
      await page.evaluate(axeSource);
      const violations = await page.evaluate(async () => {
        const result = await globalThis.axe.run(document, {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'],
        });
        return result.violations.map(
          ({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`,
        );
      });
      expect(violations, path).toEqual([]);
    }
  });
}

for (const theme of ['light', 'dark']) {
  test(`the error page of the whole site works at a nested address: ${theme}`, async ({ page, baseURL }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400 && !response.url().includes('/OtherProject/')) errors.push(response.url());
    });
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    // As on Neocities: the page answers at the address that failed and the app lives under /MovieVerse/.
    await page.route('**/OtherProject/**', async (route) => {
      const response = await route.fetch({ url: `${baseURL}/root-not-found.html` });
      await route.fulfill({ response, status: 404 });
    });
    await page.route('**/MovieVerse/**', async (route) => {
      await route.fulfill({ response: await route.fetch({ url: route.request().url().replace('/MovieVerse/', '/') }) });
    });

    await page.goto('/OtherProject/deep/missing-page');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /Poppins/);
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible();
    await page.evaluate(axeSource);
    const violations = await page.evaluate(async () =>
      (await globalThis.axe.run(document)).violations.map(({ id }) => id),
    );
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
    await expect(page.getByRole('link', { name: 'Open MovieVerse' })).toHaveAttribute('href', '/MovieVerse/');
  });
}
