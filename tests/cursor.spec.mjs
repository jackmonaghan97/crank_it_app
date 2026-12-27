// The home page's mouse effects: a spotlight behind the hero's text and game rows that fill with colour.
// Desktop only; phones, tablets and visitors who ask for reduced motion get the plain page.
import { test, expect } from '@playwright/test';
import { watch, expectClean } from './helpers.mjs';

const WHITE = 'rgb(255, 255, 255)';

test('home page spotlight follows the mouse on desktop only', async ({ page, baseURL, isMobile, hasTouch }) => {
  const seen = await watch(page, baseURL);
  await page.goto('/');
  const spot = page.locator('.hero .spot'), hero = page.locator('.hero');
  if (isMobile || hasTouch) return expect(spot).toHaveCount(0);

  await expect(spot).toBeHidden();
  await page.locator('.hero h1').hover();
  await expect(hero).toHaveClass(/spotlit/);
  await expect.poll(async () => Math.round((await spot.boundingBox()).width), 'light grows to full size').toBeGreaterThan(290);
  const h1 = await page.locator('.hero h1').boundingBox(), light = await spot.boundingBox();
  expect(Math.abs(light.x + light.width / 2 - (h1.x + h1.width / 2)), 'light is centred on the pointer').toBeLessThan(5);

  const row = page.locator('#list .list a').first();
  await row.hover();
  await expect(row).toHaveCSS('color', WHITE);
  await expect(spot).toBeHidden();
  await expect(hero).not.toHaveClass(/spotlit/);

  await page.locator('.hero .panel .go').first().click(); // the light never gets in the way of a click
  await expect(page).toHaveURL(/#daily$/);
  expectClean(seen);
});

test('home page has no spotlight with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.hero h1').hover();
  await expect(page.locator('.hero .spot')).toHaveCount(0);
});
