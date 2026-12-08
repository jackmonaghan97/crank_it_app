// Shared bits for the Playwright checks: the pages and mini-games to visit, the hosts the site may contact before
// consent, an error collector and an in-page layout check.
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';

// Game pages come from site-names.json, so a renamed or new game is tested without editing this file.
const NAMES = JSON.parse(readFileSync('site-names.json', 'utf8'));
export const GAMES = Object.fromEntries(NAMES.games.map(g => [g.source, g.path])); // source folder -> page path
export const PAGES = ['/', ...Object.values(GAMES), '/about/', '/contact/', '/privacy/', '/terms/', '/credits/'];

// Each game's mini-games, read from each game's own list ({id:'duel',t:'Data Duel',...}) so new mini-games
// are tested without editing this file. Every game also has a daily puzzle at #daily.
export const MINI_GAMES = Object.entries(GAMES).flatMap(([src, path]) => {
  const html = readFileSync(`games/${src}/game/index.html`, 'utf8');
  return [...new Set([...html.matchAll(/\{id:'([a-z]+)',t:'([^']+)'/g)].map(m => m[1]))].concat('daily')
    .map(id => ({ path, id }));
});

// Google's AdSense loader and its consent message (Privacy & messaging) are the only third parties a page may contact
// before the visitor has made a consent choice: Google's consent message is itself loaded by the AdSense script, and
// no ad cookies are set until the visitor agrees. Both are named in the privacy policy. Any other outside host fails.
export const PRE_CONSENT_HOSTS = ['pagead2.googlesyndication.com', 'fundingchoicesmessages.google.com'];

// Opens a page with outside requests blocked (ads would make the checks slow and flaky) and records what was asked for.
export async function watch(page, baseURL) {
  const origin = new URL(baseURL).origin;
  const seen = { errors: [], thirdParty: [], broken: [] };
  page.on('pageerror', e => seen.errors.push(String(e).slice(0, 300)));
  page.on('response', r => { if (r.url().startsWith(origin) && r.status() >= 400) seen.broken.push(`${r.status()} ${r.url()}`); });
  await page.route(url => !url.href.startsWith(origin) && /^(https?|wss?):/.test(url.protocol), route => {
    seen.thirdParty.push(new URL(route.request().url()).host);
    return route.abort();
  });
  return seen;
}

export function expectClean(seen) {
  expect(seen.errors, 'script errors on the page').toEqual([]);
  expect(seen.broken, 'files on our own site that failed to load').toEqual([]);
}

// Runs in the page (page.evaluate(LAYOUT_CHECK, width)). Lists layout problems: sideways scrolling, and readable text squeezed into a narrow strip
// (like the game guides that once ended up in the 160px ad column on desktop, 90-150px wide). Three tip cards side
// by side on a tablet are about 215px each, which is fine, so the limit is 180px (less on very small screens).
// Takes the screen width from Playwright: on phones, Chrome widens innerWidth to fit content that is too wide,
// which would hide the very overflow we're looking for.
export const LAYOUT_CHECK = vw => {
  const issues = [];
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  if (document.documentElement.scrollWidth > vw + 1) issues.push(`page scrolls sideways: ${document.documentElement.scrollWidth}px wide in a ${vw}px window`);
  const minWidth = Math.min(180, vw * 0.45);
  for (const el of document.querySelectorAll('main p, main li, main h1, main h2, section p, section li, section h2, article p')) {
    const text = el.textContent.trim(), r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (text.length < 80 || !r.width || s.visibility === 'hidden' || el.closest('[aria-hidden=true], .rail, .ar-dim')) continue;
    if (r.width < minWidth) issues.push(`text squeezed to ${Math.round(r.width)}px wide: ${name(el.parentElement)} > ${name(el)} "${text.slice(0, 40)}…"`);
  }
  return [...new Set(issues)].slice(0, 10);
};
