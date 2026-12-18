// Whole-site check of the built site (run after `node build.mjs`; CI runs it on every pull request). Whatever a
// change touched, it checks the entire site:
// 1. Links: every internal link, script, stylesheet, image and font on every page (and links in the shared scripts)
//    points to a file that exists; links to #sections on ordinary pages point to a section that exists; every page
//    can be reached from the home page; the sitemap and redirects point to real pages.
// 2. Names: each game's name from site-names.json is used in its page title, link preview, guide, the home page,
//    About, Credits, daily puzzles, end screens, the feedback form and the sitemap, and no retired name is left.
// 3. Consistency: daily puzzle titles match the mini-game they open; each game's copy of games/shared/ matches the
//    original (sh games/shared/sync.sh was run).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';

const OUT = 'dist';
const NAMES = JSON.parse(readFileSync('site-names.json', 'utf8'));
const DATA_FILES = /\/(data|defs|continents)\.js$/; // game data: big tables of facts, not code
const problems = [];
const fail = msg => problems.push(msg);
const files = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]);
const read = f => readFileSync(f, 'utf8');
const all = files(OUT);
const html = all.filter(f => f.endsWith('.html') && !/google[0-9a-f]+\.html$/.test(f));
const urlOf = f => '/' + f.slice(OUT.length + 1).replace(/index\.html$/, '');          // dist/yearth/index.html -> /yearth/

// URL path -> file in dist, the way Cloudflare serves it (auto-trailing-slash)
function resolve(path) {
  const p = join(OUT, decodeURIComponent(path));
  if (path.endsWith('/')) return existsSync(join(p, 'index.html')) ? join(p, 'index.html') : null;
  if (existsSync(p) && statSync(p).isFile()) return p;
  if (existsSync(join(p, 'index.html'))) return join(p, 'index.html');
  if (existsSync(p + '.html')) return p + '.html';
  return null;
}
const SITE = (JSON.parse(read('site.config.json')).siteUrl || '').replace(/\/+$/, '');
const internal = (ref, from) => {
  if (!ref || /^(mailto:|tel:|javascript:|data:|blob:|\$\{)/.test(ref)) return null;
  if (SITE && ref.startsWith(SITE)) ref = ref.slice(SITE.length) || '/';
  if (/^([a-z]+:)?\/\//i.test(ref)) return null;                                      // another site
  const [pathPart, hash = ''] = ref.split('#');
  const path = pathPart.split('?')[0];
  const abs = path === '' ? urlOf(from) : path.startsWith('/') ? path : posix.join(posix.dirname(urlOf(from) + 'x'), path);
  return { path: abs, hash };
};

// 1. Links
const reached = new Set();
const linksFrom = new Map();
for (const f of html) {
  const s = read(f), refs = [];
  for (const m of s.matchAll(/\s(?:href|src|action|poster)="([^"]*)"/g)) refs.push(m[1]);
  for (const m of s.matchAll(/\ssrcset="([^"]*)"/g)) refs.push(...m[1].split(',').map(x => x.trim().split(/\s+/)[0]));
  for (const m of s.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) refs.push(m[2]);
  for (const m of s.matchAll(/<meta property="og:image" content="([^"]+)"/g)) refs.push(m[1]);
  linksFrom.set(f, refs);
}
for (const f of all.filter(f => f.endsWith('.js') && !DATA_FILES.test(f))) {
  const refs = [];
  for (const m of read(f).matchAll(/(?:href=\\?["']|\b(?:path|href|url)\s*:\s*["'])(\/[^"'\\#?$]*[^"'\\#?$]?)/g)) refs.push(m[1]);
  linksFrom.set(f, refs);
}
for (const f of all.filter(f => f.endsWith('.css'))) linksFrom.set(f, [...read(f).matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(m => m[2]));

for (const [f, refs] of linksFrom) {
  for (const ref of refs) {
    const r = internal(ref, f.endsWith('.html') ? f : join(OUT, 'index.html'));
    if (!r) continue;
    // CSS urls are relative to the stylesheet
    const target = f.endsWith('.css') && !ref.startsWith('/') ? resolve(posix.join('/' + dirname(f).slice(OUT.length + 1), ref)) : resolve(r.path);
    if (!target) { fail(`${f}: link to ${ref} goes nowhere (no such page or file)`); continue; }
    if (target.endsWith('.html')) reached.add(target);
    // #section links: game pages use #... for their mini-games, so only check ordinary pages
    if (r.hash && target.endsWith('.html') && !/id="app"/.test(read(target)) && !new RegExp(`id="${r.hash}"`).test(read(target)))
      fail(`${f}: link to ${ref} points to a section #${r.hash} that doesn't exist on that page`);
  }
}
// pages reachable from home: follow links from the home page outwards
const seen = new Set([join(OUT, 'index.html')]), queue = [...seen];
while (queue.length) {
  const f = queue.shift();
  for (const ref of linksFrom.get(f) || []) {
    const r = internal(ref, f), t = r && resolve(r.path);
    if (t && t.endsWith('.html') && !seen.has(t)) { seen.add(t); queue.push(t); }
  }
}
// pages also link through the legal bar (legal.js) and the home bar (home.js), which every page loads
for (const ref of [...(linksFrom.get(join(OUT, 'legal.js')) || []), ...(linksFrom.get(join(OUT, 'home.js')) || [])]) { const t = resolve(ref); if (t) seen.add(t); }
for (const f of html) if (!seen.has(f) && !f.includes('/shared/')) fail(`${urlOf(f)} can't be reached by following links from the home page`);
const sitemap = existsSync(join(OUT, 'sitemap.xml')) ? read(join(OUT, 'sitemap.xml')) : '';
for (const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) if (!resolve(m[1].slice(SITE.length) || '/')) fail(`sitemap.xml lists ${m[1]}, which doesn't exist`);
for (const f of html) if (sitemap && !sitemap.includes(`${SITE}${urlOf(f)}<`)) fail(`${urlOf(f)} is missing from sitemap.xml (add it to PAGES in build.mjs)`);
for (const line of read(join(OUT, '_redirects')).split('\n')) {
  const [, to] = line.trim().split(/\s+/);
  if (line.trim() && !line.startsWith('#') && to && !to.includes(':') && !resolve(to)) fail(`_redirects sends visitors to ${to}, which doesn't exist`);
}

// 2. Names
const textFiles = all.filter(f => /\.(html|js|json|webmanifest|txt|xml)$/.test(f) && !DATA_FILES.test(f));
for (const old of NAMES.retired) {
  const re = new RegExp(`\\b${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  const allowed = (NAMES.retiredAllowedIn || []).filter(a => a.name === old).map(a => a.file);
  for (const f of textFiles.filter(f => !allowed.some(a => f.endsWith('/' + a)))) {
    const lines = read(f).split('\n').flatMap((l, i) => re.test(l) ? [i + 1] : []);
    if (lines.length) fail(`${f} (line ${lines.slice(0, 5).join(', ')}): still says "${old}", a retired name (site-names.json)`);
  }
}
const GUIDES = JSON.parse(read('guides.json'));
const home = read(join(OUT, 'index.html')), about = read(join(OUT, 'about/index.html')), credits = read(join(OUT, 'credits/index.html')), contact = read(join(OUT, 'contact/index.html'));
const daily = read('games/shared/daily.js'), endscreen = read('games/shared/endscreen.js');
for (const g of NAMES.games) {
  const page = resolve(g.path);
  if (!page) { fail(`${g.name}: no page at ${g.path}`); continue; }
  const s = read(page), title = (s.match(/<title>([^<]*)<\/title>/) || [])[1] || '', og = (s.match(/og:title" content="([^"]*)"/) || [])[1] || '';
  if (!title.startsWith(g.name)) fail(`${g.path}: page title "${title}" should start with "${g.name}"`);
  if (!og.startsWith(g.name)) fail(`${g.path}: link preview title (og:title) "${og}" should start with "${g.name}"`);
  if ((GUIDES[g.source] || {}).name !== g.name) fail(`guides.json: ${g.source} guide is called "${(GUIDES[g.source] || {}).name}", should be "${g.name}"`);
  if (!new RegExp(`name:'${g.name}'[^}]*url:'${g.path}'`).test(home)) fail(`home page: no "${g.name}" game card linking to ${g.path}`);
  if (!contact.includes(`<option>${g.name}</option>`)) fail(`/contact/: feedback form has no "${g.name}" option`);
  if (!about.includes(`<a href="${g.path}">${g.name}</a>`)) fail(`/about/: no link "${g.name}" to ${g.path}`);
  if (!credits.includes(`<h2>${g.name}</h2>`)) fail(`/credits/: no "${g.name}" section`);
  const d = daily.match(new RegExp(`${g.daily}: \\{brand: '([^']*)', game: '([^']*)', title: '([^']*)', path: '([^']*)'`));
  if (!d) fail(`games/shared/daily.js: no daily puzzle entry "${g.daily}"`);
  else {
    if (d[1] !== g.name) fail(`games/shared/daily.js: daily puzzle brand "${d[1]}" should be "${g.name}"`);
    if (d[4] !== g.path) fail(`games/shared/daily.js: ${g.name} daily path "${d[4]}" should be "${g.path}"`);
    // 3. the daily's title is the mini-game it opens
    const src = read(`games/${g.source}/game/index.html`);
    const t = (src.match(new RegExp(`\\{id:'${d[2]}',t:'([^']+)'`)) || [])[1];
    if (t !== d[3]) fail(`games/shared/daily.js: ${g.name} daily is called "${d[3]}" but opens mini-game "${d[2]}", which is called "${t}"`);
  }
  if (!new RegExp(`brand: '${g.name}', path: '${g.path}'`).test(endscreen)) fail(`games/shared/endscreen.js: "Keep playing" list has no ${g.name} linking to ${g.path}`);
}

// 3. Shared copies
for (const g of readdirSync('games').filter(d => existsSync(join('games', d, 'game', 'shared')))) {
  for (const f of readdirSync('games/shared').filter(f => f.endsWith('.js'))) {
    const copy = join('games', g, 'game', 'shared', f);
    if (existsSync(copy) && read(copy) !== read(join('games/shared', f))) fail(`${copy} differs from games/shared/${f}: edit games/shared/ and run sh games/shared/sync.sh`);
  }
}

if (problems.length) { console.error(`Whole-site check found ${problems.length} problem(s):\n- ` + [...new Set(problems)].join('\n- ')); process.exit(1); }
console.log(`Whole-site check passed: ${html.length} pages, every link and file found, game names consistent, shared files in sync.`);
