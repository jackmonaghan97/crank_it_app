// Soft rise on the home page: parts below the first screen fade in on scroll, and nothing stays hidden.
import { test, expect } from '@playwright/test';
import { watch, expectClean } from './helpers.mjs';

const waiting = page => page.locator('.rise-wait').count();

test('home sections rise in on scroll and all end up visible', async ({ page, baseURL }) => {
  const seen = await watch(page, baseURL);
  await page.goto('/');
  expect(await waiting(page), 'parts waiting below the first screen').toBeGreaterThan(0);
  const onScreen = await page.locator('.rise-wait').evaluateAll(els => els.filter(el => el.getBoundingClientRect().top < innerHeight).length);
  expect(onScreen, 'parts hidden on the first screen').toBe(0);

  await expect(async () => {
    const atEnd = await page.evaluate(() => {
      scrollBy({ top: innerHeight / 2, behavior: 'instant' });
      return scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    });
    expect(atEnd).toBe(true);
    expect(await waiting(page), 'parts still hidden at the end of the page').toBe(0);
  }).toPass({ intervals: [100], timeout: 20_000 });
  await expect(page.locator('.rise-in'), 'animations that never finished').toHaveCount(0);
  expectClean(seen);
});

test('home shows everything at once with reduced motion', async ({ page, baseURL }) => {
  const seen = await watch(page, baseURL);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await waiting(page)).toBe(0);
  expectClean(seen);
});
