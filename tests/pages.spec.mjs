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

// The "About <game>" guides live on the About us page only, not under the games.
test('game guides are on the About us page', async ({ page, baseURL }) => {
  const seen = await watch(page, baseURL);
  await page.goto('/about/');
  for (const path of Object.values(GAMES)) await expect(page.locator(`section.cg-guide#${path.replaceAll('/', '')}`)).toBeVisible();
  expectClean(seen);
});
for (const path of Object.values(GAMES)) {
  test(`no game guide under the game on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('.cg-guide')).toHaveCount(0);
  });
}
