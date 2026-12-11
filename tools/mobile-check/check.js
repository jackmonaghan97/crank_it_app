// Phone layout check: opens every page and mini-game at common phone sizes, plays each game with random taps,
// screenshots the rules, play and end screens (at 390px wide), and lists problems: sideways overflow, tap targets
// under 36px, text under 12px and script errors. See README.md in this folder.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8123';
const OUT = process.argv[2] || 'mobile-check-out';
const WIDTHS = (process.argv[3] || '360x800,375x667,390x844').split(',').map(s => s.split('x').map(Number));
const ONLY = process.argv[4] ? process.argv[4].split(',') : null;
const SHOT_W = 390;
fs.mkdirSync(OUT, { recursive: true });
const PAGES = [
  ['home', '/'], ['privacy', '/privacy/'], ['terms', '/terms/'], ['credits', '/credits/'],
  ['yearth', '/yearth/', ['rewind', 'eras', 'duel', 'bullseye', 'impostor', 'misprint']],
  ['bullpit', '/stock-jock/', null], ['search', '/popularity-contest/', null], ['haystack', '/haystack/', null],
].filter(p => !ONLY || ONLY.includes(p[0]));
const CHECK = () => {
  const vw = innerWidth, issues = [];
  const path = el => { const p = []; while (el && el !== document.body && p.length < 4) { p.unshift(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '')); el = el.parentElement } return p.join('>') };
  if (document.documentElement.scrollWidth > vw + 1) issues.push(`PAGE scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
  const clipped = el => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(hidden|auto|scroll|clip)/.test(s.overflowX)) { const r = p.getBoundingClientRect(); if (r.right <= vw + 1 && r.left >= -1) return true } } return false };
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none') continue;
    if ((r.right > vw + 1 || r.left < -1) && !clipped(el) && s.position !== 'fixed') issues.push(`OVERFLOW ${path(el)} [${Math.round(r.left)}..${Math.round(r.right)}]`);
    if (el.matches('button,input,select,[role=button]') || (el.tagName === 'A' && s.display !== 'inline')) {
      if ((r.height < 36 || r.width < 36) && !el.closest('footer') && el.type !== 'range' && el.type !== 'hidden') issues.push(`SMALLTAP ${path(el)} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.textContent || '').trim().slice(0, 20)}"`);
    }
    if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(s.fontSize) < 12) issues.push(`TINYTEXT ${path(el)} ${s.fontSize} "${el.textContent.trim().slice(0, 20)}"`);
  }
  return [...new Set(issues)];
};
async function monkey(page, shot, log) {
  let shotPlay = false;
  for (let i = 0; i < 200; i++) {
    if (await page.$('.ae')) break;
    if (await page.$('.ar-dim .ar-go')) { await page.$eval('.ar-dim .ar-go', b => b.click()); await page.waitForTimeout(300); continue; }
    const cands = await page.$$('#app button:not([disabled]), #app [role=button], #app input[type=range], #app input[type=text], #app input[type=search], #app input:not([type])');
    const vis = [];
    for (const c of cands) if (await c.isVisible()) vis.push(c);
    if (!vis.length) { await page.waitForTimeout(300); continue; }
    if (!shotPlay) { await shot('play'); log.push(...(await page.evaluate(CHECK)).map(x => 'play: ' + x)); shotPlay = true; }
    const go = [];
    for (const v of vis) { const t = (await v.textContent() || '').toLowerCase(); if (/next|lock|submit|check|confirm|continue|see|reveal|done|finish|bet|guess|play/.test(t)) go.push(v); }
    const el = go.length && Math.random() < .5 ? go[Math.floor(Math.random() * go.length)] : vis[Math.floor(Math.random() * vis.length)];
    try {
      const type = await el.getAttribute('type');
      const tag = await el.evaluate(e => e.tagName);
      if (type === 'range') { await el.evaluate(e => { e.value = +e.min + Math.random() * (e.max - e.min); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }); }
      else if (tag === 'INPUT') { await el.fill('a'); await page.keyboard.press('Enter'); }
      else await el.click({ timeout: 1500 });
    } catch (e) { }
    await page.waitForTimeout(120);
    if (i % 30 === 29) log.push(...(await page.evaluate(CHECK)).map(x => 'mid: ' + x));
  }
  if (await page.$('.ae')) { await page.waitForTimeout(700); await shot('end'); log.push(...(await page.evaluate(CHECK)).map(x => 'end: ' + x)); }
  else { log.push('NOTE: did not reach end screen'); await shot('stuck'); }
}
(async () => {
  const browser = await chromium.launch();
  const report = {};
  for (const [w, h] of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: w === SHOT_W ? 2 : 1 });
    const page = await ctx.newPage();
    page.on('pageerror', e => (report[`${w} JS`] ||= []).push(String(e).slice(0, 200)));
    await page.route(/googlesyndication|doubleclick/, r => r.abort());
    for (const [name, url, games] of PAGES) {
      await page.goto(BASE + url); await page.waitForTimeout(500);
      const shot = async tag => { if (w === SHOT_W) await page.screenshot({ path: `${OUT}/${name}-${tag}.png`, fullPage: true }); };
      await shot('landing');
      report[`${w} ${name}`] = await page.evaluate(CHECK);
      let ids = games;
      if (ids === null) ids = await page.$$eval('#app a[href^="#"]', as => [...new Set(as.map(a => a.getAttribute('href').slice(1)).filter(Boolean))]);
      for (const id of ids || []) {
        const log = [];
        await page.goto(BASE + url + '#' + id); await page.waitForTimeout(400);
        const s2 = async tag => shot(`${id}-${tag}`);
        await s2('rules'); log.push(...(await page.evaluate(CHECK)).map(x => 'rules: ' + x));
        // close the rules screen / How to play popup (screenshot the popup first)
        for (let k = 0; k < 3 && await page.$('.ar-go'); k++) { if (k === 0 && await page.$('.ar-dim')) { await s2('howto'); log.push(...(await page.evaluate(CHECK)).map(x => 'howto: ' + x)); } await page.$eval('.ar-go', b => b.click()); await page.waitForTimeout(400); }
        await monkey(page, s2, log);
        report[`${w} ${name}#${id}`] = log;
        await page.evaluate(() => localStorage.clear());
      }
    }
    await ctx.close();
  }
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
  const lines = []; for (const [k, v] of Object.entries(report)) for (const x of new Set(v)) lines.push(`${k}: ${x}`);
  console.log(lines.length ? lines.join('\n') : 'No problems found.');
  await browser.close();
})();
