// GDPR: before a visitor has made a consent choice, no page sets cookies, stores anything that could track them,
// or contacts any outside host other than Google's AdSense loader and consent message (see PRE_CONSENT_HOSTS).
import { test, expect } from '@playwright/test';
import { PAGES, PRE_CONSENT_HOSTS, watch } from './helpers.mjs';

// Saved game progress (best scores, streaks, "rules seen") is allowed and listed in the privacy policy. Anything that
// looks like a visitor ID is not.
const TRACKING_KEY = /(^_g|^_f|uid|user|visitor|client.?id|session|track|analytic|fingerprint|device|^amp_|^mp_|^ajs_)/i;
const ID_VALUE = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})|\b[0-9a-f]{24,}\b|GA\d\.\d/i;

for (const path of PAGES.concat('/yearth/#daily')) {
  test(`no cookies, tracking or outside requests before consent on ${path}`, async ({ page, context, baseURL }) => {
    const seen = await watch(page, baseURL);
    await page.goto(path);
    await page.waitForLoadState('load');
    await page.waitForTimeout(1500); // let late scripts run

    expect(await context.cookies(), 'cookies set before consent').toEqual([]);
    expect(await page.evaluate(() => document.cookie), 'document.cookie before consent').toBe('');

    const outside = [...new Set(seen.thirdParty)].filter(h => !PRE_CONSENT_HOSTS.includes(h));
    expect(outside, 'outside hosts contacted before consent').toEqual([]);

    const stored = await page.evaluate(async () => ({
      local: Object.entries(localStorage), session: Object.entries(sessionStorage),
      dbs: indexedDB.databases ? (await indexedDB.databases()).map(x => x.name) : [],
    }));
    const tracking = [...stored.local, ...stored.session].filter(([k, v]) => TRACKING_KEY.test(k) || ID_VALUE.test(v));
    expect(tracking, 'browser storage that looks like a visitor ID').toEqual([]);
    expect(stored.dbs, 'IndexedDB databases').toEqual([]);
  });
}
