// Every public page loads without script errors or broken files, and its layout fits the screen.
import { test, expect } from '@playwright/test';
import { PAGES, GAMES, watch, expectClean, LAYOUT_CHECK } from './helpers.mjs';

for (const path of PAGES) {
  test(`page ${path} loads and fits the screen`, async ({ page, baseURL }) => {
    const seen = await watch(page, baseURL);
    await page.goto(path);
    await page.waitForLoadState('load');
    await expect(page.locator('body')).toBeVisible();
    expect((await page.locator('body').innerText()).trim().length, 'page has visible text').toBeGreaterThan(100);
    await page.waitForTimeout(300);
    expect(await page.evaluate(LAYOUT_CHECK, page.viewportSize().width), 'layout problems').toEqual([]);
    expectClean(seen);
  });
}

// Under each game, after the ad banner: folded About, How to play, Tips and Sources sections, closed until tapped.
for (const path of Object.values(GAMES)) {
  test(`folded info sections under the game on ${path}`, async ({ page, baseURL }) => {
    const seen = await watch(page, baseURL);
    await page.goto(path);
    const folds = page.locator('details.cg-fold');
    await expect(folds).toHaveCount(4);
    await expect(folds.locator('summary')).toHaveText([/^About /, 'How to play', 'Tips', 'Sources']);
    for (const d of await folds.all()) expect(await d.getAttribute('open'), 'starts closed').toBeNull();
    const inOrder = await page.evaluate(() => { const [app, ad, info] = ['#app', 'main .banner', '.cg-info'].map(q => document.querySelector(q));
      return !!(app.compareDocumentPosition(ad) & 4) && !!(ad.compareDocumentPosition(info) & 4); });
    expect(inOrder, 'game, then the ad banner, then the folded sections').toBe(true);
    await folds.first().locator('summary').click();
    await expect(folds.first().locator('p').first()).toBeVisible();
    expectClean(seen);
  });
}
