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
  test(`movie detail preserves its approved section order at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/detail.html?id=1');
    await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

    const layout = await page.locator('.movie-detail').evaluate((detail) => {
      const selectors = ['.movie-hero', '.movie-facts-surface', '.movie-detail__discovery'];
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

test('desktop shell uses document scrolling without nested page scrollers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/index.html', '/movie-list.html?query=Test', '/detail.html?id=1', '/actor-detail.html?id=3']) {
    await page.goto(path);
    await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('main .sidebar')).toBeHidden();
    const offenders = await page.locator('body *').evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const overflow = getComputedStyle(node).overflowY;
          return (
            ['auto', 'scroll', 'overlay'].includes(overflow) &&
            node.scrollHeight > node.clientHeight + 1 &&
            node.matches('.container, .slider-list, .movie-preview, .cast-preview, main .sidebar')
          );
        })
        .map((node) => node.className),
    );
    expect(offenders, `${path} has nested vertical scrollers`).toEqual([]);
  }
});

test('pointer hover preview escapes the rail and stays inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const hasCoarsePointer = await page.evaluate(() => matchMedia('(hover: none), (pointer: coarse)').matches);
  test.skip(hasCoarsePointer, 'Hover previews are intentionally disabled on coarse pointers.');
  const rail = page.locator('.slider-list').first();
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
  expect(await preview.evaluate((node) => node.parentElement?.hasAttribute('data-preview-layer'))).toBe(true);
});

test('long featured summaries keep both hero actions visible', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  await page
    .locator('.featured-overview')
    .first()
    .evaluate((node) => {
      node.textContent = 'A long featured summary '.repeat(80);
    });

  const actions = page.locator('.featured-slide:not([hidden]) .featured-actions');
  await expect(actions).toBeVisible();
  const box = await actions.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(720);
  await expect(actions.getByRole('link', { name: 'More info' })).toBeVisible();
  await expect(actions.getByRole('button', { name: /Save/ })).toBeVisible();
});

test('movie cards keep a fixed footprint regardless of title content', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const cards = page.locator('.slider-list .movie-card');
  await cards
    .nth(1)
    .locator('.title')
    .evaluate((node) => {
      node.textContent = 'An exceptionally long movie title that must not resize the card';
    });
  const heights = await cards.evaluateAll((nodes) =>
    nodes.slice(0, 3).map((node) => node.getBoundingClientRect().height),
  );
  expect(new Set(heights).size).toBe(1);
});

test('genres follow every home rail and the TMDb disclaimer remains in the shared footer', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const lastRail = page.locator('.movie-list').last();
  const genres = page.locator('#browse-genres');
  expect((await genres.boundingBox()).y).toBeGreaterThanOrEqual((await lastRail.boundingBox()).y);
  await expect(page.locator('.site-footer')).toContainText(
    'This product uses the TMDb API but is not endorsed or certified by TMDb.',
  );
});

test('approved detail treatments use outlined keywords and two-column acting credits', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/detail.html?id=1');
  expect(await page.locator('.movie-hero__share .social').count()).toBe(5);
  const keyword = page.locator('.keywords a').first();
  await expect(keyword).toBeVisible();
  expect(await keyword.evaluate((node) => getComputedStyle(node).borderStyle)).toBe('solid');

  await page.goto('/actor-detail.html?id=3');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  expect(
    await page.locator('.credits-timeline__columns').evaluate((node) => getComputedStyle(node).gridTemplateColumns),
  ).toMatch(/px .*px/);
});

test('movie detail keeps Instagram from dominating and stacks discovery sections', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

  const icons = await page.locator('.movie-hero__share .social').evaluateAll((links) =>
    links.map((link) => {
      const icon = link.querySelector('.social-fallback') ?? link.querySelector('i');
      const box = icon.getBoundingClientRect();
      return { label: link.getAttribute('aria-label'), width: box.width, height: box.height };
    }),
  );
  const icon = (label) => icons.find((item) => item.label === label);
  expect(icon('Instagram').width).toBeLessThanOrEqual(icon('Facebook').width);
  expect(icon('Instagram').width).toBeLessThanOrEqual(icon('X').width);
  expect(icon('Official website').width).toBeGreaterThan(icon('Facebook').width);

  const discovery = await page.locator('.movie-detail__discovery').evaluate((node) => {
    const style = getComputedStyle(node);
    const trailers = node.querySelector('.trailers-section').getBoundingClientRect();
    const recommendations = node.querySelector('.recommendations-section').getBoundingClientRect();
    return {
      columns: style.gridTemplateColumns.trim().split(/\s+/),
      trailerWidth: trailers.width,
      recommendationWidth: recommendations.width,
    };
  });
  expect(discovery.columns).toHaveLength(1);
  expect(discovery.recommendationWidth).toBeGreaterThanOrEqual(discovery.trailerWidth);
  expect(
    await page
      .locator('.recommendations-section .movie-card .bookmark-add, .recommendations-section .movie-card .bookmark')
      .count(),
  ).toBeGreaterThan(0);
});

test('recommendation save icons keep a visible fallback footprint', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

  const icons = await page
    .locator('.recommendations-section .movie-card .icon-btn .bookmark-add')
    .evaluateAll((nodes) =>
      nodes.slice(0, 2).map((node) => {
        const box = node.getBoundingClientRect();
        return { width: box.width, height: box.height };
      }),
    );
  expect(icons.length).toBeGreaterThan(0);
  expect(icons.every(({ width, height }) => width >= 20 && height >= 22)).toBe(true);
  expect(
    await page
      .locator('.recommendations-section .movie-card .icon-btn .bookmark-add')
      .first()
      .evaluate((node) => getComputedStyle(node, '::after').content),
  ).toBe('none');

  const cardLayout = await page
    .locator('.recommendations-section .movie-card')
    .first()
    .evaluate((card) => {
      const cardBox = card.getBoundingClientRect();
      const metadata = card.querySelector('.meta-wrapper').getBoundingClientRect();
      const save = card.querySelector('.icon-btn').getBoundingClientRect();
      return {
        cardWidth: cardBox.width,
        metadataCenter: metadata.top + metadata.height / 2,
        saveCenter: save.top + save.height / 2,
      };
    });
  expect(cardLayout.cardWidth).toBeGreaterThanOrEqual(180);
  expect(Math.abs(cardLayout.metadataCenter - cardLayout.saveCenter)).toBeLessThanOrEqual(1);
});

test('actor detail keeps portrait and facts sticky while biography scrolls independently', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/actor-detail.html?id=3');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

  const layout = await page.locator('.actor-profile').evaluate((profile) => {
    const portrait = getComputedStyle(profile.querySelector('.actor-portrait'));
    const facts = getComputedStyle(profile.querySelector('.personal-details'));
    const biography = getComputedStyle(profile.querySelector('.biography-copy'));
    const knownFor = profile.nextElementSibling?.getBoundingClientRect();
    return {
      portraitPosition: portrait.position,
      factsPosition: facts.position,
      biographyOverflow: biography.overflowY,
      biographyMaxBlockSize: biography.maxBlockSize,
      biographyOverscroll: biography.overscrollBehaviorBlock,
      knownForTop: knownFor?.top ?? 0,
    };
  });
  expect(layout.portraitPosition).toBe('sticky');
  expect(layout.factsPosition).toBe('sticky');
  expect(layout.biographyOverflow).toBe('auto');
  expect(layout.biographyMaxBlockSize).not.toBe('none');
  expect(layout.biographyOverscroll).toBe('auto');
  expect(layout.knownForTop).toBeGreaterThan(0);
});

test('actor detail returns stacked panes to document flow on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/actor-detail.html?id=3');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

  const layout = await page.locator('.actor-profile').evaluate((profile) => {
    const portrait = getComputedStyle(profile.querySelector('.actor-portrait'));
    const facts = getComputedStyle(profile.querySelector('.personal-details'));
    const biography = getComputedStyle(profile.querySelector('.biography-copy'));
    return {
      portraitPosition: portrait.position,
      factsPosition: facts.position,
      biographyOverflow: biography.overflowY,
      biographyMaxBlockSize: biography.maxBlockSize,
    };
  });
  expect(layout.portraitPosition).toBe('static');
  expect(layout.factsPosition).toBe('static');
  expect(layout.biographyOverflow).toBe('hidden');
  expect(layout.biographyMaxBlockSize).toBe('none');
});

test('light theme applies light surfaces and backdrop overlays', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  expect(await page.locator('body').evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
    'rgb(247, 244, 239)',
  );
  expect(await page.locator('.header').evaluate((node) => getComputedStyle(node).backgroundColor)).not.toContain(
    '8, 9, 11',
  );
  expect(
    await page
      .locator('.featured-slide:not([hidden])')
      .evaluate((node) => getComputedStyle(node, '::after').backgroundImage),
  ).not.toContain('8 9 11');

  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  expect(
    await page.locator('.movie-hero').evaluate((node) => getComputedStyle(node, '::after').backgroundImage),
  ).not.toContain('8 9 11');
  expect(await page.locator('.search-field').evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
    'rgb(238, 233, 226)',
  );
  await page.screenshot({
    path: 'artifacts/design-qa/redesign/movie-detail-light-desktop.png',
    animations: 'disabled',
  });

  for (const path of ['/movie-list.html?query=Test', '/actor-detail.html?id=3']) {
    await page.goto(path);
    await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
    expect(await page.locator('body').evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
      'rgb(247, 244, 239)',
    );
    expect(await page.locator('.header').evaluate((node) => getComputedStyle(node).color)).not.toBe(
      'rgb(244, 241, 237)',
    );
  }
});

test('catalogue filter controls reserve stable widths and rails use a neutral scrollbar', async ({ page }) => {
  await page.goto('/movie-list.html?genre=28&name=Action');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const widths = await page
    .locator('.filter-bar .filter-control :is(select, input)')
    .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).inlineSize));
  expect(new Set(widths).size).toBe(1);
  await page.goto('/index.html');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const scrollbarColor = await page
    .locator('.slider-list')
    .first()
    .evaluate((node) => getComputedStyle(node).scrollbarColor);
  expect(scrollbarColor).not.toContain('e50932');
});

test('mobile navigation fallback never exposes Material icon names as visible text', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');
  const icons = await page.locator('.mobile-nav .nav-link').evaluateAll((links) =>
    links.map((link) => ({
      fallback: link.getAttribute('data-icon-fallback'),
      content: getComputedStyle(link, '::before').content,
    })),
  );
  expect(icons).toHaveLength(3);
  expect(
    icons.every(
      ({ fallback, content }) => fallback === 'true' && !['"home"', '"movie"', '"bookmark"'].includes(content),
    ),
  ).toBe(true);
});

test('horizontal rails keep scrolling available while hiding scrollbar chrome', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');

  await page
    .locator('.movie-detail__discovery .slider-list')
    .first()
    .evaluate((rail) => {
      const item = rail.querySelector('.video-card, .movie-card, li')?.cloneNode(true);
      if (!item) return;
      const inner = rail.firstElementChild;
      for (let index = 0; index < 5; index += 1) inner.append(item.cloneNode(true));
    });

  const railState = await page.locator('.movie-detail__discovery .slider-list').evaluateAll((rails) =>
    rails.map((rail) => {
      const style = getComputedStyle(rail);
      const scrollbar = getComputedStyle(rail, '::-webkit-scrollbar');
      return {
        overflowX: style.overflowX,
        scrollbarWidth: style.scrollbarWidth,
        scrollbarDisplay: scrollbar.display,
        scrollable: rail.scrollWidth > rail.clientWidth,
      };
    }),
  );

  expect(railState.length).toBeGreaterThanOrEqual(2);
  expect(railState.every((rail) => rail.overflowX === 'auto')).toBe(true);
  expect(railState.every((rail) => rail.scrollbarWidth === 'none')).toBe(true);
  expect(railState.every((rail) => rail.scrollbarDisplay === 'none')).toBe(true);
  expect(railState.some((rail) => rail.scrollable)).toBe(true);
});

test('movie detail ratings align their star and value on the same center line', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const alignment = await page.locator('.movie-hero .rating').evaluate((rating) => {
    const star = rating.querySelector('.rating-star').getBoundingClientRect();
    const value = rating.querySelector('.rating-value').getBoundingClientRect();
    return Math.abs(star.top + star.height / 2 - (value.top + value.height / 2));
  });
  expect(alignment).toBeLessThanOrEqual(1);
});

test('dark detail videos have no native white iframe border', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const frameStyle = await page
    .locator('.video-card iframe')
    .first()
    .evaluate((frame) => {
      const style = getComputedStyle(frame);
      const card = getComputedStyle(frame.closest('.video-card'));
      return { borderWidth: style.borderWidth, borderStyle: style.borderStyle, cardBorderColor: card.borderTopColor };
    });
  expect(frameStyle.borderWidth).toBe('0px');
  expect(frameStyle.borderStyle).toBe('none');
  expect(frameStyle.cardBorderColor).not.toBe('rgb(255, 255, 255)');
});

test('detail discovery stacks before tablet content becomes crowded', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto('/detail.html?id=1');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const columns = await page
    .locator('.movie-detail__discovery')
    .evaluate((node) => getComputedStyle(node).gridTemplateColumns);
  expect(columns.trim().split(/\s+/)).toHaveLength(1);
});

test('catalogue gives the featured result cinematic visual priority', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/movie-list.html?query=Test');
  await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
  const featured = page.locator('.result-card[data-featured="true"]');
  const widths = await featured.evaluate((card) => ({
    card: card.getBoundingClientRect().width,
    media: card.querySelector('.result-card__media').getBoundingClientRect().width,
  }));
  expect(widths.media / widths.card).toBeGreaterThanOrEqual(0.35);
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
