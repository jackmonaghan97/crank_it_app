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

// The "About <game>" guide sits under the game across the full content width, not in a side column.
for (const path of Object.values(GAMES)) {
  test(`game guide on ${path} sits below the game at full width`, async ({ page, baseURL }) => {
    const seen = await watch(page, baseURL);
    await page.goto(path);
    const guide = page.locator('.cg-guide');
    await expect(guide).toBeVisible();
    const vw = page.viewportSize().width;
    const [g, main] = await Promise.all([guide.boundingBox(), page.locator('main').boundingBox()]);
    expect(g.width, 'guide width').toBeGreaterThanOrEqual(Math.min(600, vw - 64));
    expect(g.y, 'guide starts below the game').toBeGreaterThanOrEqual(main.y + main.height - 1);
    expectClean(seen);
  });
}
