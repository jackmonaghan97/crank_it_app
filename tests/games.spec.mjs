// Each mini-game and daily puzzle opens, gets past its how-to-play screen, and plays a few turns without errors.
import { test, expect } from '@playwright/test';
import { MINI_GAMES, watch, expectClean, LAYOUT_CHECK } from './helpers.mjs';

const GO = /next|lock|submit|check|confirm|continue|reveal|done|finish|bet|guess|play|start/i;

for (const { path, id } of MINI_GAMES) {
  test(`game ${path}#${id} starts and plays`, async ({ page, baseURL }) => {
    const seen = await watch(page, baseURL);
    await page.goto(`${path}#${id}`);
    // close the rules screen (and the How to play popup on a first visit)
    for (let k = 0; k < 3; k++) {
      const go = page.locator('.ar-go').first();
      if (!(await go.isVisible().catch(() => false))) break;
      await go.click();
      await page.waitForTimeout(250);
    }
    const buttons = page.locator('#app button:not([disabled]):visible, #app [role=button]:visible');
    await expect(buttons.first(), 'game shows something to tap').toBeVisible();
    expect(await page.evaluate(LAYOUT_CHECK, page.viewportSize().width), 'layout problems at the start of play').toEqual([]);

    // a few turns: prefer buttons that move the game on, otherwise tap the first answer
    for (let turn = 0; turn < 8; turn++) {
      if (await page.locator('.ae').count()) break; // end screen
      const all = await buttons.all();
      if (!all.length) { await page.waitForTimeout(250); continue; }
      let pick = all[0];
      for (const b of all) if (GO.test((await b.textContent()) || '')) { pick = b; break; }
      await pick.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(150);
    }
    expect(await page.evaluate(LAYOUT_CHECK, page.viewportSize().width), 'layout problems during play').toEqual([]);
    expectClean(seen);
  });
}
