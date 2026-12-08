// GDPR scan of the built site (run after `node build.mjs`; CI runs it on every pull request):
// - no analytics, tracking pixels or ad networks other than Google AdSense anywhere in the pages or scripts
// - every outside host a page loads scripts, styles, frames or images from is on the list below, which also names
//   the words the privacy policy must contain about it, so a new third party can't be added without the policy
// - the privacy policy and terms have their owner and contact filled in
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist';
const ALLOWED = { // outside host -> text the privacy policy must contain about it
  'pagead2.googlesyndication.com': 'Google AdSense',
};
const TRACKERS = /google-analytics\.com|googletagmanager\.com|\bgtag\(|connect\.facebook\.net|fbq\(|hotjar|clarity\.ms|plausible\.io|cdn\.segment|mixpanel|amplitude\.com|static\.ads-twitter|snap\.licdn|tiktok\.com\/i18n|matomo|umami|fonts\.(googleapis|gstatic)\.com/i;
const DATA_FILES = /\/(data|defs|continents)\.js$/; // game data: big tables of facts, not code

const files = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]);
const problems = [];
const privacy = readFileSync(join(OUT, 'privacy/index.html'), 'utf8');
for (const f of files(OUT).filter(f => /\.(html|js)$/.test(f) && !DATA_FILES.test(f))) {
  const s = readFileSync(f, 'utf8');
  const t = s.match(TRACKERS);
  if (t) problems.push(`${f}: loads or mentions a tracker/analytics service (${t[0]})`);
  if (!f.endsWith('.html')) continue;
  const loads = [...s.matchAll(/<(script|iframe|img)\b[^>]*\bsrc="(https?:)?\/\/([^/"]+)/gi), ...s.matchAll(/<link\b(?=[^>]*\brel="(?:stylesheet|preconnect|preload|dns-prefetch)")[^>]*\bhref="(https?:)?\/\/([^/"]+)/gi)]
    .map(m => m[m.length - 1]);
  for (const host of new Set(loads)) {
    if (!(host in ALLOWED)) problems.push(`${f}: loads from ${host}, which is not on the GDPR allow-list in tools/quality/gdpr-scan.mjs (add it there and to the privacy policy, and only load it after consent)`);
    else if (!privacy.includes(ALLOWED[host])) problems.push(`privacy policy doesn't mention "${ALLOWED[host]}" (${host} is used on ${f})`);
  }
}
for (const f of ['privacy/index.html', 'terms/index.html']) {
  if (/\{\{[A-Z]+\}\}/.test(readFileSync(join(OUT, f), 'utf8'))) problems.push(`${f}: owner or contact not filled in (set owner and contactEmail in site.config.json)`);
}
if (!/data-cookie-settings/.test(privacy)) problems.push('privacy policy has no Cookie settings link (data-cookie-settings) to change or withdraw consent');

if (problems.length) { console.error('GDPR scan found problems:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('GDPR scan passed: no trackers, every outside host is allowed and named in the privacy policy.');
