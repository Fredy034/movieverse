import { expect, test } from '@playwright/test';

import { hasFinePointer, heroMovies, mockTmdb, movie, openPage } from './helpers.js';

const LONG_TITLE =
  'Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb, the Extraordinarily Long Anniversary Restoration';
const pages = [
  '/index.html',
  '/all-list.html?query=Test',
  '/movie-list.html?query=Test',
  '/detail.html?id=1',
  '/actor-detail.html?id=3',
];

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

async function useLongContent(page) {
  const long = { ...movie, title: LONG_TITLE, overview: 'A long featured summary '.repeat(60) };
  await page.route(/api\.themoviedb\.org\/3\/movie\/(popular|1)\?/, (route) =>
    route.fulfill({
      json: route.request().url().includes('popular') ? { results: [long, heroMovies[1], heroMovies[2]] } : long,
    }),
  );
}

for (const width of [320, 375, 768, 1280, 1440, 1920]) {
  test(`nothing overflows and the hero keeps its controls at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useLongContent(page);
    for (const path of pages) {
      await openPage(page, path);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
        `${path} should not overflow a ${width}px viewport`,
      ).toBe(true);
    }

    await openPage(page, '/index.html');
    const hero = await page.locator('.featured-carousel').evaluate((node) => {
      const box = (target) => {
        const { left, right, top, bottom, width: inline } = target.getBoundingClientRect();
        return { left, right, top, bottom, width: inline };
      };
      const slide = node.querySelector('.featured-slide:not([hidden])');
      return {
        hero: box(node),
        actions: [...slide.querySelectorAll('.featured-actions > *')].map(box),
        controls: [...node.querySelectorAll('.featured-controls .icon-btn')].map(box),
        overview: box(slide.querySelector('.featured-overview')),
      };
    });
    for (const control of [...hero.actions, ...hero.controls]) {
      expect(control.left).toBeGreaterThanOrEqual(0);
      expect(control.right).toBeLessThanOrEqual(width);
      expect(control.bottom).toBeLessThanOrEqual(hero.hero.bottom);
    }
    const actionsBottom = Math.max(...hero.actions.map(({ bottom }) => bottom));
    expect(actionsBottom).toBeLessThanOrEqual(Math.min(...hero.controls.map(({ top }) => top)));
    expect(hero.overview.width).toBeGreaterThanOrEqual(Math.min(width - 48, 480));
  });
}

for (const width of [375, 768, 1440]) {
  test(`movie and actor pages keep their reading order at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, selectors] of [
      ['/detail.html?id=1', ['.movie-hero', '.movie-facts-surface', '.movie-detail__discovery']],
      ['/actor-detail.html?id=3', ['.actor-profile', '.known-for-section', '.credits-timeline']],
    ]) {
      await openPage(page, path);
      const boxes = await Promise.all(selectors.map((selector) => page.locator(selector).boundingBox()));
      for (let index = 1; index < boxes.length; index += 1) {
        expect(boxes[index].y).toBeGreaterThanOrEqual(boxes[index - 1].y + boxes[index - 1].height - 1);
      }
    }
  });
}

test('the movie title and its main action are visible without scrolling on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page, '/detail.html?id=1');
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Watch trailer' })).toBeInViewport({ ratio: 1 });
});

test('mobile search opens and closes without hiding bottom navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page, '/index.html');

  const navigation = page.getByRole('navigation', { name: 'Mobile navigation' });
  const search = page.getByRole('searchbox', { name: 'Search movies, series and people' });
  await expect(search).toBeHidden();
  await page.getByRole('button', { name: 'Open search' }).click();
  await expect(search).toBeFocused();
  await expect(navigation).toBeVisible();
  await page.getByRole('button', { name: 'Close search' }).click();
  await expect(search).toBeHidden();
  await expect(navigation).toBeVisible();
});

test('the filter sheet is modal, keeps its values and returns the focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page, '/movie-list.html?query=Test');
  const trigger = page.getByRole('button', { name: 'Filters', exact: true });
  await trigger.click();

  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await expect(sheet.getByRole('button', { name: 'Close filters' })).toBeFocused();
  expect(await sheet.evaluate((node) => node.matches(':modal'))).toBe(true);
  const year = sheet.getByRole('spinbutton', { name: 'Release year' });
  await year.fill('1999');
  await page.setViewportSize({ width: 740, height: 390 });
  await expect(year).toHaveValue('1999');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('keyboard focus never opens previews and a rail can be skipped', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page, '/index.html');
  await page.locator('.rail .movie-card__link').first().focus();
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-movie-preview]')).toHaveCount(0);

  const skip = page.locator('.skip-rail').first();
  await skip.focus();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  // The genres come right after the first rail.
  const genres = page.getByRole('navigation', { name: 'Browse by genre' });
  await expect(genres.getByRole('button', { name: 'Movies' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(genres.getByRole('link').first()).toHaveAttribute('href', /^\.\/tv-list\.html\?genre=/);
});

test('a deliberate hover opens a preview that stays inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page, '/index.html');
  test.skip(!(await hasFinePointer(page)), 'Hover previews are intentionally disabled on coarse pointers.');
  const rail = page.locator('.rail').first();
  const railHeight = await rail.evaluate((node) => node.scrollHeight);
  await rail.locator('.movie-card').first().hover();
  const preview = page.locator('[data-movie-preview]');
  await page.waitForTimeout(800);
  await expect(preview).toBeHidden();
  await expect(preview).toBeVisible();
  const box = await preview.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(16);
  expect(box.y).toBeGreaterThanOrEqual(16);
  expect(box.x + box.width).toBeLessThanOrEqual(1424);
  expect(box.y + box.height).toBeLessThanOrEqual(884);
  expect(await rail.evaluate((node) => node.scrollHeight)).toBeLessThanOrEqual(railHeight + 1);
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
});

test('videos load their player on request and return the focus', async ({ page }) => {
  const google = [];
  page.on('request', (request) => {
    if (/youtube|ytimg|google/.test(new URL(request.url()).hostname)) google.push(request.url());
  });
  await openPage(page, '/detail.html?id=1');
  await expect(page.locator('iframe')).toHaveCount(0);
  const card = page.getByRole('button', { name: /Official Trailer/ });
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('img')).toHaveJSProperty('complete', true);
  expect(google).toEqual([]);
  await card.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\//);
  await page.keyboard.press('Escape');
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(card).toBeFocused();
});

test('movie cards keep a fixed footprint regardless of title content', async ({ page }) => {
  await openPage(page, '/index.html');
  const cards = page.locator('.rail .movie-card');
  await cards
    .nth(1)
    .locator('.movie-card__link')
    .evaluate((node, title) => {
      node.textContent = title;
    }, LONG_TITLE);
  const heights = await cards.evaluateAll((nodes) =>
    nodes.slice(0, 3).map((node) => Math.round(node.getBoundingClientRect().height)),
  );
  expect(new Set(heights).size).toBe(1);
});

test('controls are large enough to touch', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of pages) {
    await openPage(page, path);
    const small = await page
      .locator('button:visible, .btn:visible, .chip:visible, .mobile-nav a:visible, .social:visible')
      .evaluateAll((nodes) =>
        nodes
          .map((node) => ({ name: node.className, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 43.5 || box.height < 43.5)
          .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
      );
    expect(small, path).toEqual([]);
  }
});

test('light theme applies light surfaces and overlays', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  for (const path of pages) {
    await openPage(page, path);
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(247, 244, 239)');
  }
  await openPage(page, '/index.html');
  expect(
    await page
      .locator('.featured-slide:not([hidden])')
      .evaluate((node) => getComputedStyle(node, '::after').backgroundImage),
  ).toContain('rgb(247, 244, 239)');
});

test('theme follows the system until the person chooses, and does not request TMDb again', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  let tmdbRequests = 0;
  page.on('request', (request) => {
    if (request.url().startsWith('https://api.themoviedb.org/')) tmdbRequests += 1;
  });
  await openPage(page, '/index.html');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
  const requestsBeforeToggle = tmdbRequests;

  await page.locator('[data-theme-button]').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(tmdbRequests).toBe(requestsBeforeToggle);
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('the first paint already uses the right theme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  // Without modules, only the boot script can set the theme.
  await page.route(/\/js\/(?!theme-boot)/, (route) => route.abort());
  for (const path of [...pages, '/404.html']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  }
});

test('reduced motion removes meaningful card motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPage(page, '/index.html');
  const durations = await page.locator('.rail .movie-card, .btn, .movie-card img').evaluateAll((nodes) =>
    nodes.map((node) => {
      const style = getComputedStyle(node);
      return Math.max(Number.parseFloat(style.transitionDuration), Number.parseFloat(style.animationDuration) || 0);
    }),
  );
  expect(Math.max(...durations)).toBeLessThanOrEqual(0.001);
});

test('removing the final favorite shows the empty state and can be undone', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('movieverse:favorites')) localStorage.setItem('movieverse:favorites', '["1"]');
  });
  await openPage(page, '/movie-list.html?view=favorites');
  await page.getByRole('button', { name: 'Saved Test Movie' }).click();

  await expect(page.getByRole('heading', { name: 'Your list is ready for its first movie' })).toBeVisible();
  await expect(page.getByText('Test Movie removed from Saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('link', { name: 'Test Movie', exact: true })).toBeVisible();
  await expect(page.getByText('1 result found')).toBeVisible();
});
