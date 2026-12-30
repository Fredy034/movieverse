import { expect, test } from '@playwright/test';

import { mockTmdb } from './helpers.js';

const desktopCases = [
  ['home-desktop', '/index.html'],
  ['movie-detail-desktop', '/detail.html?id=1'],
  ['actor-detail-desktop', '/actor-detail.html?id=3'],
  ['catalog-search-desktop', '/movie-list.html?query=Test'],
  ['404-desktop', '/404.html'],
  ['movie-detail-light-desktop', '/detail.html?id=1', 'light'],
];

for (const [name, path, theme = 'dark'] of desktopCases) {
  test(`capture ${name}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop reference capture only.');
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockTmdb(page);
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    await page.goto(path);
    if (path === '/404.html') await expect(page.locator('.header')).toBeVisible();
    else await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
    await page.screenshot({ path: `artifacts/design-qa/redesign/${name}.png`, animations: 'disabled' });
  });
}

test('capture home-mobile-search-active', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'Mobile reference capture only.');
  await page.setViewportSize({ width: 390, height: 844 });
  await mockTmdb(page);
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  await page.getByRole('button', { name: 'Open search' }).click();
  await page.screenshot({ path: 'artifacts/design-qa/redesign/home-mobile-search-active.png', animations: 'disabled' });
});

test('capture home-desktop-movie-hover', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Hover evidence only applies to a fine-pointer project.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockTmdb(page);
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  await page.locator('.rail .movie-card').first().hover();
  await expect(page.locator('[data-movie-preview]')).toBeVisible();
  await page.screenshot({ path: 'artifacts/design-qa/redesign/home-desktop-movie-hover.png', animations: 'disabled' });
});

for (const [name, path, selector] of [
  ['movie-detail-lower-desktop', '/detail.html?id=1', '.trailers-section'],
  ['actor-credits-desktop', '/actor-detail.html?id=3', '.credits-timeline'],
]) {
  test(`capture ${name}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop reference capture only.');
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockTmdb(page);
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto(path);
    await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
    await page.locator(selector).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `artifacts/design-qa/redesign/${name}.png`, animations: 'disabled' });
  });
}
