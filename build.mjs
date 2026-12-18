// Assembles the public website in dist/ for Cloudflare (run automatically by `wrangler deploy`; see wrangler.jsonc).
//   dist/index.html  <- games/home/index.html
//   dist/<path>/     <- games/<folder>/game/
// Links to the games' claude.ai artifact versions are rewritten to the site's own paths.
//   dist/            <- games/site/ (site-wide pages such as /privacy/)
//   dist/ads.js      <- games/shared/ads.js (the games carry their own copy in shared/)
//   dist/daily.js    <- games/shared/daily.js (daily puzzles, streaks, countdown; for the home page)
//   dist/rewards.js  <- games/shared/rewards.js (stars and badges; for the home page's trophy shelf)
// The internal dashboard (games/dashboard), the data-tools folders and archive/ (shelved games) are not published.
// Shelved games' old URLs are redirected to the home page by games/site/_redirects.
// Ads: when site.config.json has an adsenseClient (ca-pub-...), every page gets the AdSense script and the slot IDs,
// and dist/ads.txt is written. With it empty the site builds with no ads at all.
// GDPR: every page gets /legal.js (privacy policy and cookie settings links); Google Fonts links are swapped for the
// self-hosted copies in games/site/fonts/ so no page contacts Google for fonts; the privacy page gets owner and contact
// from site.config.json.
// Search: with siteUrl in site.config.json, every page gets a canonical link, og:url and the share image (/share.png),
// and dist/sitemap.xml lists the public pages. dist/robots.txt is always written (it names the sitemap once there is one).
// Home bar: every page except the home page gets /home.js, a "Back to Crank it!" bar that asks before quitting mid-game.
// Daily puzzles: the build first runs tools/daily-check/check.mjs and stops if a daily puzzle would repeat too soon.
// Icons: every page gets the Crank it! tab icon (the word Crank from the logo) from the files in games/site/.
// Speed: every local script and stylesheet a page links gets ?v=<hash of the file>, and dist/_headers tells browsers to
// keep scripts, styles and fonts for a year. A changed file gets a new ?v=, so players get it on their next page load;
// pages themselves are always checked for a new version. Pages preload the Montserrat font so text shows sooner.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';

// stop the deploy if a change would make a daily puzzle repeat or match yesterday's (tools/daily-check/check.mjs)
execFileSync(process.execPath, ['tools/daily-check/check.mjs'], { stdio: 'inherit' });

const OUT = 'dist';
const GAMES = { yearth: 'yearth', bullpit: 'stock-jock', popularsearch: 'popularity-contest' }; // source folder -> URL path
const LINKS = {                                    // claude.ai artifact id -> site path
  H4BnMfnfhPKo4oXBbiaBhY: '/',                     // home
  CmXVeMzk2CUzkGaAxMaAXS: '/yearth/',
  '5yfruMxCP6x26opaLsAcFf': '/stock-jock/',
  RZFVWV39smCg4kxL6N71n3: '/popularity-contest/',
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync('games/home/index.html', join(OUT, 'index.html'));
for (const [src, path] of Object.entries(GAMES)) cpSync(join('games', src, 'game'), join(OUT, path), { recursive: true });
cpSync('games/site', OUT, { recursive: true });
cpSync('games/shared/ads.js', join(OUT, 'ads.js'));
cpSync('games/shared/daily.js', join(OUT, 'daily.js')); // the home page's "Today's daily puzzles" cards
cpSync('games/shared/rewards.js', join(OUT, 'rewards.js')); // the home page's trophy shelf (stars, streaks, badges)

const CONFIG = JSON.parse(readFileSync('site.config.json', 'utf8'));
const CLIENT = (CONFIG.adsenseClient || '').trim();
if (CLIENT && !/^ca-pub-\d{16}$/.test(CLIENT)) throw new Error(`site.config.json adsenseClient should look like ca-pub-1234567890123456, got "${CLIENT}"`);
const ADS_HEAD = CLIENT ? `<meta name="google-adsense-account" content="${CLIENT}">
<script>window.CRANK_ADS=${JSON.stringify({ client: CLIENT, slots: CONFIG.adSlots || {} })}</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}" crossorigin="anonymous"></script>
` : '';
const ICON_HEAD = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#f06414">
`;
const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const OWNER = (CONFIG.owner || '').trim(), EMAIL = (CONFIG.contactEmail || '').trim();
const FEEDBACK = (CONFIG.feedbackEmail || '').trim() || EMAIL;
if (!OWNER || !EMAIL) console.warn('Warning: site.config.json owner or contactEmail is empty; the privacy policy needs both for GDPR');
const PRIVACY = {
  '{{OWNER}}': OWNER ? esc(OWNER) : 'the owner of Crank it!',
  '{{CONTACT}}': EMAIL ? `<a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a>` : 'use our <a href="/contact/#feedback">feedback form</a>',
};
// self-hosted fonts in games/site/fonts/: Google Fonts family name -> local stylesheet
// (Yearth's flags use the flag part of Noto Color Emoji, loaded by the page itself only where the device has no flags.)
const FONTS = { Montserrat: '/fonts/montserrat.css', Unbounded: '/fonts/unbounded.css' }; // Unbounded: headlines and game titles
const PRELOAD = { Montserrat: '/fonts/montserrat-latin.woff2' }; // the file every page needs first, fetched with the CSS
const localFonts = (html, f) => html
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"[^>]*>\n?/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2\?([^"]+)" rel="stylesheet">/g, (m, q) =>
    new URLSearchParams(q).getAll('family').map(fam => {
      const css = FONTS[fam.split(':')[0]];
      if (!css) throw new Error(`${f}: font "${fam}" has no self-hosted copy; add it to games/site/fonts and FONTS in build.mjs`);
      const pre = PRELOAD[fam.split(':')[0]];
      return (pre ? `<link rel="preload" href="${pre}" as="font" type="font/woff2" crossorigin>\n` : '') + `<link href="${css}" rel="stylesheet">`;
    }).join('\n'));
const SITE = (CONFIG.siteUrl || '').trim().replace(/\/+$/, '');
if (SITE && !/^https:\/\/[a-z0-9.-]+$/i.test(SITE)) throw new Error(`site.config.json siteUrl should look like https://example.com, got "${SITE}"`);
if (!SITE) console.warn('Warning: site.config.json siteUrl is empty; pages have no canonical link or share image and there is no sitemap.xml');
const PAGES = ['/', '/yearth/', '/stock-jock/', '/popularity-contest/', '/about/', '/contact/', '/privacy/', '/terms/', '/credits/']; // public pages listed in the sitemap (Versed and Haystack are hidden for now)
const pagePath = f => '/' + f.slice(OUT.length + 1).replace(/index\.html$/, '');      // dist/yearth/index.html -> /yearth/
// Visitors who type www.crankit-game.com get the same files (wrangler.jsonc routes); send them on to the main address,
// keeping the page and #game, so saved scores and streaks (stored per address) stay in one place.
const WWW = SITE ? `www.${new URL(SITE).hostname}` : '';
const SEO_HEAD = f => SITE ? `<script>if(location.hostname==='${WWW}')location.replace('${SITE}'+location.pathname+location.search+location.hash)</script>
<link rel="canonical" href="${SITE}${pagePath(f)}">
<meta property="og:url" content="${SITE}${pagePath(f)}">
<meta property="og:image" content="${SITE}/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:image" content="${SITE}/share.png">
` : '';
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n${SITE ? `\nSitemap: ${SITE}/sitemap.xml\n` : ''}`);
if (SITE) writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map(p => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}
</urlset>
`);
if (CLIENT) writeFileSync(join(OUT, 'ads.txt'), `google.com, ${CLIENT.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);

// Game guides: each game page gets folded sections under the game, after the ad banner: About <game> (intro and where
// the data comes from), How to play (from the game's own rules.js, so it stays in step) and Tips. The page's own
// Sources footer folds the same way (class cg-fold in each game's HTML). They are closed <details>, so the page shows
// just the game, but the text is in the page before any script runs, so visitors, search engines and AdSense's content
// review all see it. Text lives in guides.json.
const GUIDES = JSON.parse(readFileSync('guides.json', 'utf8'));
const FOLD_CSS = `<style>.cg-fold{border-top:1px solid var(--line,#8884);font-size:16px;color:var(--ink,inherit)}
.cg-info{margin-top:28px}.cg-info+footer{margin-top:0}footer .cg-fold{border-bottom:1px solid var(--line,#8884)}
.cg-fold>summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;cursor:pointer;list-style:none;
  font:800 18px/1.2 Montserrat,system-ui,sans-serif;color:var(--ink,inherit)}
.cg-fold>summary::-webkit-details-marker{display:none}
.cg-fold>summary::after{content:"+";font-size:26px;font-weight:400;line-height:1}.cg-fold[open]>summary::after{content:"\\2212"}
.cg-fold>summary:focus-visible{outline:3px solid currentColor;outline-offset:2px}
.cg-fold>:not(summary){margin-top:0}.cg-fold[open]{padding-bottom:16px}
.cg-fold h3{font:800 16px/1.3 Montserrat,system-ui,sans-serif;margin:18px 0 4px}.cg-fold p,.cg-fold li{line-height:1.6}
.cg-fold ol,.cg-fold ul{padding-left:22px;margin:6px 0}.cg-fold a{color:var(--link,inherit)}</style>
`;
function guideHtml(src) {
  const g = GUIDES[src]; if (!g) return '';
  const html = readFileSync(join('games', src, 'game', 'index.html'), 'utf8');
  const titles = Object.fromEntries([...html.matchAll(/\{id:'([a-z]+)',t:'([^']+)'/g)].map(m => [m[1], m[2]]));
  const ctx = {}; ctx.window = ctx; runInNewContext(readFileSync(join('games', src, 'game', 'rules.js'), 'utf8'), ctx);
  const rules = Object.values(ctx).find(v => v && v.RULES).RULES;
  const how = Object.entries(rules).map(([id, r]) => `<h3>${esc(titles[id] || id)}: ${esc(r.headline)}</h3>
<ol>${r.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
<p><strong>Scoring:</strong> ${esc(r.score)}</p>${g.modes && g.modes[id] ? `\n<p>${esc(g.modes[id])}</p>` : ''}`).join('\n');
  return `<section class="cg-info" aria-label="About this game">
<details class="cg-fold"><summary>About ${esc(g.name)}</summary>
${g.intro.map(p => `<p>${esc(p)}</p>`).join('\n')}
${g.glossary ? `<h3>Words we use</h3>\n<ul>${g.glossary.map(([w, d]) => `<li><strong>${esc(w)}:</strong> ${esc(d)}</li>`).join('')}</ul>\n` : ''}<p>${esc(g.data)} <a href="/credits/">See all credits</a>.</p>
<p>More from Crank it!: ${Object.entries(GAMES).filter(([k]) => k !== src && GUIDES[k]).map(([k, p]) => `<a href="/${p}/">${esc(GUIDES[k].name)}</a>`).join(', ')}, or <a href="/">every game and today's puzzles on the home page</a>.</p>
</details>
<details class="cg-fold"><summary>How to play</summary>
${how}
</details>
<details class="cg-fold"><summary>Tips</summary>
<ul>${g.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
<p>Questions, a wrong fact or an idea? <a href="/contact/">Contact us</a> or read <a href="/about/">about Crank it!</a> <a href="/">Back to the Crank it! home page</a>.</p>
</details>
</section>
`;
}
for (const [src, path] of Object.entries(GAMES)) {
  const f = join(OUT, path, 'index.html'), s = readFileSync(f, 'utf8'), gh = guideHtml(src);
  if (gh && s.split('<footer><details class="cg-fold">').length !== 2) throw new Error(`${f}: expected one folded Sources <footer> after the ad banner, to put the game guide before`);
  if (gh) writeFileSync(f, s.replace('</head>', FOLD_CSS + '</head>').replace('<footer><details class="cg-fold">', gh + '<footer><details class="cg-fold">'));
}

const files = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]);
const left = new Set();
for (const f of files(OUT).filter(f => /\.(html|js)$/.test(f))) {
  const before = readFileSync(f, 'utf8');
  let s = before.replace(/https:\/\/claude\.ai\/artifact\/([A-Za-z0-9]+)/g, (m, id) => LINKS[id] || (left.add(m), m));
  // games now open on the same site, so stop forcing a new tab for the internal links
  if (f === join(OUT, 'index.html')) s = s.replaceAll('target="_blank" rel="noopener"', '');
  if (f.endsWith('.html')) {
    const HOME_BAR = f === join(OUT, 'index.html') ? '' : '<script src="/home.js" defer></script>\n'; // back-to-home bar on every page but home
    s = localFonts(s, f).replace('</head>', SEO_HEAD(f) + ICON_HEAD + '<script src="/legal.js" defer></script>\n' + HOME_BAR + ADS_HEAD + '</head>');
    for (const [k, v] of Object.entries(PRIVACY)) s = s.replaceAll(k, v);
    if (FEEDBACK && f === join(OUT, 'contact/index.html')) s = s.replace("const FEEDBACK_EMAIL='';", `const FEEDBACK_EMAIL=${JSON.stringify(FEEDBACK)};`); // contact page feedback form
  }
  if (/fonts\.(googleapis|gstatic)\.com/.test(s)) throw new Error(`${f} still loads Google Fonts`);
  if (s !== before) writeFileSync(f, s);
}

// Cache: version every local script and stylesheet link with a hash of the file, so it can be cached for a year (see top).
const hashes = {};
const version = (f, url) => {
  const target = url.startsWith('/') ? join(OUT, url) : join(f, '..', url);
  if (!existsSync(target)) throw new Error(`${f}: links ${url}, which is not in the site`);
  return hashes[target] ??= createHash('sha256').update(readFileSync(target)).digest('hex').slice(0, 10);
};
for (const f of files(OUT).filter(f => f.endsWith('.html'))) {
  const s = readFileSync(f, 'utf8').replace(/(<(?:script|link)\b[^>]*\b(?:src|href)=")([^"?#:]+\.(?:js|css))"/g,
    (m, pre, url) => `${pre}${url}?v=${version(f, url)}"`);
  const bare = s.match(/<(?:script|link)\b[^>]*\b(?:src|href)="(?![a-z]+:|\/\/)[^"?]+\.(?:js|css)"/);
  if (bare) throw new Error(`${f}: ${bare[0]} has no ?v= version, so it would be cached for a year unchanged`);
  writeFileSync(f, s);
}
writeFileSync(join(OUT, '_headers'), `# Written by build.mjs. Cloudflare's default makes browsers re-check every file on every page load.
# Scripts and styles are linked with ?v=<content hash> (a change means a new address) and fonts never change, so
# browsers can keep them for a year. To change a font file, give it a new name.
/*.js
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
/*.css
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
/*.png
  ! Cache-Control
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/favicon.ico
  ! Cache-Control
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
`);

if (left.size) console.warn('Warning: claude.ai links with no site path (add them to LINKS in build.mjs):', [...left].join(', '));
for (const path of Object.values(GAMES)) if (!existsSync(join(OUT, path, 'index.html'))) throw new Error(`missing ${path}/index.html`);
console.log(`Built ${OUT}/: home + ${Object.values(GAMES).map(p => '/' + p + '/').join(', ')} + /about/, /contact/, /privacy/, /terms/, /credits/, ads ${CLIENT ? 'on (' + CLIENT + ')' : 'off (no adsenseClient in site.config.json)'}`);
