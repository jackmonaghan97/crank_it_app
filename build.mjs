// Assembles the public website in dist/ for Cloudflare (run automatically by `wrangler deploy`; see wrangler.jsonc).
//   dist/index.html  <- games/home/index.html
//   dist/<path>/     <- games/<folder>/game/
// Links to the games' claude.ai artifact versions are rewritten to the site's own paths.
//   dist/            <- games/site/ (site-wide pages such as /privacy/)
//   dist/ads.js      <- games/shared/ads.js (the games carry their own copy in shared/)
//   dist/daily.js    <- games/shared/daily.js (daily puzzles, streaks, countdown; for the home page)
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
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

// stop the deploy if a change would make a daily puzzle repeat or match yesterday's (tools/daily-check/check.mjs)
execFileSync(process.execPath, ['tools/daily-check/check.mjs'], { stdio: 'inherit' });

const OUT = 'dist';
const GAMES = { yearth: 'yearth', bullpit: 'stock-jock', popularsearch: 'search-party' }; // source folder -> URL path
const LINKS = {                                    // claude.ai artifact id -> site path
  H4BnMfnfhPKo4oXBbiaBhY: '/',                     // home
  CmXVeMzk2CUzkGaAxMaAXS: '/yearth/',
  '5yfruMxCP6x26opaLsAcFf': '/stock-jock/',
  RZFVWV39smCg4kxL6N71n3: '/search-party/',
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync('games/home/index.html', join(OUT, 'index.html'));
for (const [src, path] of Object.entries(GAMES)) cpSync(join('games', src, 'game'), join(OUT, path), { recursive: true });
cpSync('games/site', OUT, { recursive: true });
cpSync('games/shared/ads.js', join(OUT, 'ads.js'));
cpSync('games/shared/daily.js', join(OUT, 'daily.js')); // the home page's "Today's daily puzzles" cards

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
<meta name="theme-color" content="#ff5a36">
`;
const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const OWNER = (CONFIG.owner || '').trim(), EMAIL = (CONFIG.contactEmail || '').trim();
const FEEDBACK = (CONFIG.feedbackEmail || '').trim() || EMAIL;
if (!OWNER || !EMAIL) console.warn('Warning: site.config.json owner or contactEmail is empty; the privacy policy needs both for GDPR');
const PRIVACY = {
  '{{OWNER}}': OWNER ? esc(OWNER) : 'the owner of Crank it!',
  '{{CONTACT}}': EMAIL ? `<a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a>` : 'use the feedback form on our <a href="/#feedback">home page</a>',
};
// self-hosted fonts in games/site/fonts/: Google Fonts family name -> local stylesheet
const FONTS = { Montserrat: '/fonts/montserrat.css', 'Noto Color Emoji': '/fonts/noto-color-emoji.css' };
const localFonts = (html, f) => html
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"[^>]*>\n?/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2\?([^"]+)" rel="stylesheet">/g, (m, q) =>
    new URLSearchParams(q).getAll('family').map(fam => {
      const css = FONTS[fam.split(':')[0]];
      if (!css) throw new Error(`${f}: font "${fam}" has no self-hosted copy; add it to games/site/fonts and FONTS in build.mjs`);
      return `<link href="${css}" rel="stylesheet">`;
    }).join('\n'));
const SITE = (CONFIG.siteUrl || '').trim().replace(/\/+$/, '');
if (SITE && !/^https:\/\/[a-z0-9.-]+$/i.test(SITE)) throw new Error(`site.config.json siteUrl should look like https://example.com, got "${SITE}"`);
if (!SITE) console.warn('Warning: site.config.json siteUrl is empty; pages have no canonical link or share image and there is no sitemap.xml');
const PAGES = ['/', '/yearth/', '/stock-jock/', '/search-party/', '/privacy/', '/terms/', '/credits/']; // public pages listed in the sitemap (Versed is hidden for now)
const pagePath = f => '/' + f.slice(OUT.length + 1).replace(/index\.html$/, '');      // dist/yearth/index.html -> /yearth/
const SEO_HEAD = f => SITE ? `<link rel="canonical" href="${SITE}${pagePath(f)}">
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
    if (FEEDBACK && f === join(OUT, 'index.html')) s = s.replace("const FEEDBACK_EMAIL='';", `const FEEDBACK_EMAIL=${JSON.stringify(FEEDBACK)};`); // home page feedback form
  }
  if (/fonts\.(googleapis|gstatic)\.com/.test(s)) throw new Error(`${f} still loads Google Fonts`);
  if (s !== before) writeFileSync(f, s);
}
if (left.size) console.warn('Warning: claude.ai links with no site path (add them to LINKS in build.mjs):', [...left].join(', '));
for (const path of Object.values(GAMES)) if (!existsSync(join(OUT, path, 'index.html'))) throw new Error(`missing ${path}/index.html`);
console.log(`Built ${OUT}/: home + ${Object.values(GAMES).map(p => '/' + p + '/').join(', ')} + /privacy/, /terms/, /credits/, ads ${CLIENT ? 'on (' + CLIENT + ')' : 'off (no adsenseClient in site.config.json)'}`);
