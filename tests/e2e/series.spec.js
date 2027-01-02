import { expect, test } from '@playwright/test';

import { mockTmdb, movie, openPage, series } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

test('Series opens its catalogue, and a card opens the series', async ({ page }) => {
  await openPage(page, '/index.html');
  await page
    .locator('a[href="./tv-list.html"]:visible')
    .filter({ hasText: /^Series$/ })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All series');
  await expect(page.locator('a[aria-current="page"]:visible')).toHaveText('Series');
  await page.getByRole('link', { name: 'Test Series', exact: true }).click();
  await expect(page).toHaveURL(/tv-detail\.html\?id=1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Series');
  await expect(page.getByRole('link', { name: /^Test Actor/ })).toContainText('Commander Vega');
  await expect(page.locator('.facts-list')).toContainText('Casey Creator');
});

test('the seasons are listed without specials, and the rest appear on request', async ({ page }) => {
  await openPage(page, '/tv-detail.html?id=1');
  const seasons = page.getByRole('region', { name: 'Seasons' });
  await expect(seasons.getByRole('listitem')).toHaveCount(8);
  await expect(seasons.getByRole('listitem').first()).toContainText('1 episode');
  await expect(seasons).not.toContainText('Specials');
  await seasons.getByRole('button', { name: 'Show all seasons (10)' }).click();
  await expect(seasons.getByRole('listitem')).toHaveCount(10);
  await expect(seasons.getByRole('listitem').nth(8)).toBeFocused();
});

test('home mixes movies and series, and a search from it finds both', async ({ page }) => {
  await openPage(page, '/index.html');
  const trending = page.getByRole('region', { name: 'Trending now' });
  await expect(trending.locator('.movie-card').last()).toContainText('Series');
  await expect(page.getByRole('region', { name: 'Popular series' }).locator('.movie-card')).toHaveCount(2);
  await openPage(page, '/all-list.html?query=test');
  for (const name of ['Test Movie', 'Test Series']) {
    await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
  }
});

test('the trailer plays in the page', async ({ page }) => {
  await openPage(page, '/tv-detail.html?id=1');
  await page.getByRole('button', { name: 'Watch trailer' }).click();
  await expect(page.getByRole('dialog', { name: 'Series Trailer' }).locator('iframe')).toBeVisible();
});

test('a search switches between movies and series', async ({ page }) => {
  await openPage(page, '/movie-list.html?query=test&year=2026');
  const tabs = page.getByRole('navigation', { name: 'Movies or series' });
  await tabs.getByRole('link', { name: 'Series' }).click();
  await expect(page).toHaveURL(/tv-list\.html\?query=test$/);
  await expect(page.getByRole('link', { name: 'Test Series', exact: true })).toBeVisible();
  await expect(tabs.getByRole('link', { name: 'Series' })).toHaveAttribute('aria-current', 'page');
});

test('saving a series does not save the movie with the same id, and can be undone', async ({ page }) => {
  await openPage(page, '/tv-detail.html?id=1');
  await page.locator('.movie-hero').getByRole('button', { name: 'Save Test Series' }).click();
  await openPage(page, '/movie-list.html?view=favorites');
  await expect(page.getByRole('heading', { name: 'Your list is ready for its first movie' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Movies or series' }).getByRole('link', { name: 'Series' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Saved series');
  await page.getByRole('button', { name: 'Saved Test Series' }).click();
  await expect(page.getByRole('heading', { name: 'Your list is ready for its first series' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('link', { name: 'Test Series', exact: true })).toBeVisible();
});

test('the menu of a series page browses series genres', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page, '/tv-list.html');
  await page.getByRole('button', { name: 'Browse genres and languages' }).click();
  await page.getByRole('dialog', { name: 'Browse' }).getByRole('link', { name: 'Sci-Fi & Fantasy' }).click();
  await expect(page).toHaveURL(/tv-list\.html\?genre=10765&name=Sci-Fi\+%26\+Fantasy$/);
});

for (const width of [320, 390, 768, 1440]) {
  test(`the series pages do not overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/tv-list.html?query=test', '/tv-detail.html?id=1']) {
      await openPage(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
    }
  });
}

for (const [path, endpoint] of [
  ['/detail.html?id=1', 'movie/1'],
  ['/tv-detail.html?id=1', 'tv/1'],
]) {
  test(`video cards line up whatever their title length on ${path}`, async ({ page }) => {
    const names = ['Short', 'A title that needs two lines in the card', 'A very long title '.repeat(8).trim()];
    await page.route(`https://api.themoviedb.org/3/${endpoint}?**`, async (route) => {
      const results = names.map((name, index) => ({ name, key: `video-${index}`, site: 'YouTube', type: 'Clip' }));
      await route.fulfill({ json: { ...(endpoint.startsWith('tv') ? series : movie), videos: { results } } });
    });
    await page.goto(path);
    const cards = page.locator('.video-card');
    await expect(cards).toHaveCount(3);
    for (const part of ['media', 'type', 'title']) {
      const tops = await cards
        .locator(`.video-card__${part}`)
        .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
      expect(new Set(tops).size).toBe(1);
    }
    const heights = await cards
      .locator('.video-card__title')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    expect(heights[2]).toBeCloseTo(heights[0] * 2, 0);
  });
}
