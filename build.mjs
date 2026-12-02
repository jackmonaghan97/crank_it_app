// Assembles the public website in dist/ for Cloudflare (run automatically by `wrangler deploy`; see wrangler.jsonc).
//   dist/index.html  <- games/home/index.html
//   dist/<path>/     <- games/<folder>/game/
// Links to the games' claude.ai artifact versions are rewritten to the site's own paths.
// The internal dashboard (games/dashboard) and the data-tools folders are not published.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist';
const GAMES = { yearth: 'yearth', bullpit: 'bullpit', popularsearch: 'search', versed: 'versed' }; // source folder -> URL path
const LINKS = {                                    // claude.ai artifact id -> site path
  H4BnMfnfhPKo4oXBbiaBhY: '/',                     // home
  CmXVeMzk2CUzkGaAxMaAXS: '/yearth/',
  '5yfruMxCP6x26opaLsAcFf': '/bullpit/',
  RZFVWV39smCg4kxL6N71n3: '/search/',
  QB3XRCuR5QD4FB1eJuFGYn: '/versed/',
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync('games/home/index.html', join(OUT, 'index.html'));
for (const [src, path] of Object.entries(GAMES)) cpSync(join('games', src, 'game'), join(OUT, path), { recursive: true });

const files = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]);
const left = new Set();
for (const f of files(OUT).filter(f => /\.(html|js)$/.test(f))) {
  const before = readFileSync(f, 'utf8');
  let s = before.replace(/https:\/\/claude\.ai\/artifact\/([A-Za-z0-9]+)/g, (m, id) => LINKS[id] || (left.add(m), m));
  // games now open on the same site, so stop forcing a new tab for the internal links
  if (f === join(OUT, 'index.html')) s = s.replaceAll('target="_blank" rel="noopener"', '');
  if (s !== before) writeFileSync(f, s);
}
if (left.size) console.warn('Warning: claude.ai links with no site path (add them to LINKS in build.mjs):', [...left].join(', '));
for (const path of Object.values(GAMES)) if (!existsSync(join(OUT, path, 'index.html'))) throw new Error(`missing ${path}/index.html`);
console.log(`Built ${OUT}/: home + ${Object.values(GAMES).map(p => '/' + p + '/').join(', ')}`);
