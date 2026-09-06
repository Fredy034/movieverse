import { expect, test } from '@playwright/test';

import { mockTmdb } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

for (const width of [390, 768, 1280, 1440]) {
  test(`has no document overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/index.html', '/movie-list.html?query=Test', '/detail.html?id=1', '/actor-detail.html?id=3']) {
      await page.goto(path);
      await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
        `${path} should not overflow a ${width}px viewport`,
      ).toBe(true);
    }
  });
}

for (const width of [768, 1280, 1440]) {
  test(`movie detail sections remain vertically stacked at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/detail.html?id=1');
    await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

    const layout = await page.locator('.movie-detail').evaluate((detail) => {
      const selectors = [
        '.movie-hero',
        '.movie-facts-surface',
        '.trailers-section',
        '.keywords-section',
        '.recommendations-section',
      ];
      return {
        display: getComputedStyle(detail).display,
        sections: selectors.map((selector) => {
          const rect = detail.querySelector(selector).getBoundingClientRect();
          return { top: rect.top, bottom: rect.bottom };
        }),
      };
    });

    expect(layout.display).toBe('block');
    for (let index = 1; index < layout.sections.length; index += 1) {
      expect(layout.sections[index].top).toBeGreaterThanOrEqual(layout.sections[index - 1].bottom - 1);
    }
  });
}

test('standalone 404 keeps the cinematic hero full bleed on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/404.html');

  const layout = await page.locator('.not-found-hero').evaluate((hero) => {
    const artwork = hero.querySelector('.not-found-hero__art');
    const heroRect = hero.getBoundingClientRect();
    const artworkRect = artwork.getBoundingClientRect();
    const style = getComputedStyle(hero);

    return {
      heroLeft: heroRect.left,
      heroRight: heroRect.right,
      heroWidth: heroRect.width,
      artworkLeft: artworkRect.left,
      artworkRight: artworkRect.right,
      maxInlineSize: style.maxInlineSize,
      marginInlineStart: style.marginInlineStart,
      marginInlineEnd: style.marginInlineEnd,
      viewportWidth: innerWidth,
    };
  });

  expect(layout.maxInlineSize).toBe('none');
  expect(layout.marginInlineStart).toBe('0px');
  expect(layout.marginInlineEnd).toBe('0px');
  expect(layout.heroLeft).toBe(0);
  expect(layout.heroRight).toBe(layout.viewportWidth);
  expect(layout.heroWidth).toBe(layout.viewportWidth);
  expect(layout.artworkLeft).toBeLessThan(layout.viewportWidth * 0.6);
  expect(layout.artworkRight).toBeGreaterThan(layout.viewportWidth * 0.95);
});

test('mobile search opens and closes without hiding bottom navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');

  const navigation = page.getByRole('navigation', { name: 'Mobile navigation' });
  const search = page.getByRole('searchbox', { name: 'Search movies' });
  await expect(navigation).toBeVisible();
  await page.getByRole('button', { name: 'Open search' }).click();
  await expect(search).toBeVisible();
  await expect(search).toBeFocused();
  await expect(navigation).toBeVisible();
  await page.locator('[data-search-close]').click();
  await expect(search).toBeHidden();
  await expect(navigation).toBeVisible();
});

test('movie detail save action shows exactly the active saved-state label', async ({ page }) => {
  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

  const saveAction = page.locator('.movie-hero__actions .btn-saved');
  const saveLabel = saveAction.locator('.save-text');
  const unsaveLabel = saveAction.locator('.unsaved-text');

  await expect(saveLabel).toBeVisible();
  await expect(unsaveLabel).toBeHidden();

  await saveAction.click();
  await expect(saveLabel).toBeHidden();
  await expect(unsaveLabel).toBeVisible();
});

test('mobile filter sheet traps focus in both directions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/movie-list.html?query=Test');
  const trigger = page.getByRole('button', { name: 'Open movie filters' });
  await trigger.click();

  const sheet = page.getByRole('dialog', { name: 'Filters' });
  const close = sheet.getByRole('button', { name: 'Close filters' });
  const clear = sheet.getByRole('button', { name: 'Clear', exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(clear).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('keyboard focus opens movie and cast previews and Escape restores focus', async ({ page }) => {
  const hasCoarsePointer = await page.evaluate(() => matchMedia('(hover: none), (pointer: coarse)').matches);
  test.skip(hasCoarsePointer, 'Previews are intentionally hidden on coarse pointers.');

  await page.goto('/movie-list.html?query=Test');
  const movieLink = page.getByRole('link', { name: 'View details for Test Movie' });
  await movieLink.focus();
  await expect(page.getByLabel('Test Movie preview')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Test Movie preview')).toHaveCount(0);
  await expect(movieLink).toBeFocused();

  await page.goto('/detail.html?id=1');
  const castLink = page.getByRole('link', { name: 'View profile for Test Actor' });
  await castLink.focus();
  await expect(page.getByLabel('Test Actor preview')).toContainText('Captain Nova');
  await expect(page.getByLabel('Test Actor preview')).toContainText('character-led science fiction');
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Test Actor preview')).toHaveCount(0);
  await expect(castLink).toBeFocused();
});

test('theme persists across reload without refetching when toggled', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('theme') === null) localStorage.setItem('theme', 'light');
  });
  let tmdbRequests = 0;
  page.on('request', (request) => {
    if (request.url().startsWith('https://api.themoviedb.org/')) tmdbRequests += 1;
  });
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const requestsBeforeToggle = tmdbRequests;

  await page.locator('[data-theme-button]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => tmdbRequests).toBe(requestsBeforeToggle);
  await page.reload();
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('[data-theme-button]')).toHaveAttribute('aria-pressed', 'true');
});

test('reduced motion removes meaningful card motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/index.html');
  const style = await page
    .locator('.slider-list .movie-card')
    .first()
    .evaluate((card) => {
      const computed = getComputedStyle(card);
      return {
        animationDuration: computed.animationDuration,
        transitionDuration: computed.transitionDuration,
        transform: computed.transform,
      };
    });

  expect(Number.parseFloat(style.animationDuration)).toBeLessThanOrEqual(0.001);
  expect(style.transitionDuration === '0s' || style.transform === 'none').toBe(true);
});

test('removing the final favorite renders the approved empty state in place', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('movieverse:favorites', JSON.stringify(['1'])));
  await page.goto('/movie-list.html?view=favorites');
  await page.getByRole('button', { name: 'Remove Test Movie from favorites' }).click();

  await expect(page.getByRole('heading', { name: 'Your list is ready for its first movie' })).toBeVisible();
  await expect(page.getByText('Use the bookmark icon on any movie.')).toBeVisible();
  await expect(page.getByText('0 results found')).toBeVisible();
  await expect(page).toHaveURL(/movie-list\.html\?view=favorites$/);
});
