import { expect, test } from '@playwright/test';

import { mockTmdb, openPage } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await mockTmdb(page);
});

test('the footer leads to the privacy page, where saved data is cleared after confirming', async ({ page }) => {
  await openPage(page, '/index.html');
  await page.getByRole('button', { name: 'Save Test Movie' }).first().click();
  await page.getByRole('button', { name: /Switch to .* theme/ }).click();
  await page.evaluate(() => {
    localStorage.setItem('movieverse:tv-favorites', '["1"]');
    localStorage.setItem('another-project', 'kept');
  });
  await page.getByRole('link', { name: 'Privacy and terms' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy and terms');

  const clear = page.getByRole('button', { name: 'Clear saved data on this device' });
  await clear.click();
  await page.keyboard.press('Escape');
  await expect(clear).toBeFocused();
  expect(await page.evaluate(() => localStorage.length)).toBe(4);

  await clear.click();
  await page.getByRole('button', { name: 'Clear data', exact: true }).click();
  await expect(page.getByText('Your saved data was cleared from this device.')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['another-project']);
  const cached = await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.includes('/movie/')));
  expect(cached).toEqual([]);
});

test('the video dialog links the terms and the privacy policy that apply to it', async ({ page }) => {
  await openPage(page, '/detail.html?id=1');
  await page.getByRole('button', { name: 'Watch trailer' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('link', { name: 'YouTube Terms of Service' })).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Google Privacy Policy' })).toBeVisible();
});
