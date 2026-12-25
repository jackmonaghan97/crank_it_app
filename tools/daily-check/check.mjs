// Checks that every game's daily puzzle really changes every day. Run: node tools/daily-check/check.mjs
// (the build runs it too, so a deploy fails if a change breaks this).
// For the next 3 years of daily puzzles it checks, per game:
//   - no two puzzles are the same, and two days in a row never share a round (a one-round puzzle, like Haystack's
//     secret country, can only come back with its round, so for those the round-gap rule below is the check)
//   - a round only comes back once its whole pool has been used (so repeats are as rare as the pool allows)
//   - the puzzle number for a date is the same in every time zone (everyone gets the same puzzle on the same date)
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DAYS = 3 * 365;
let failed = 0;
const fail = m => { failed++; console.error('  FAIL ' + m); };

// a bare browser-like sandbox with the game's data, the shared daily.js and the daily game's script
const load = (game, files) => {
  const ctx = { console, localStorage: { getItem: () => null, setItem() {} }, location: { reload() {} } };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of files) vm.runInContext(readFileSync(join(ROOT, 'games', game, 'game', f), 'utf8'), ctx, { filename: f });
  return ctx;
};

const GAMES = {
  'Yearth · Data Duel': {
    game: 'yearth', files: ['data.js', 'shared/daily.js', 'games/duel.js'],
    pool: c => c.SC.duelKit.DECK.length, perDay: 10,   // 5 rounds, two country cards each; no country two days running
    day: (c, n) => c.SC.duelDaily(n).flatMap(r => [r.you.c, r.cpu.c]),
    extra: (c, n) => c.SC.duelDaily(n).every(r => r.keys.length === 4 && r.keys.some(k => c.SC.duelKit.wins(r.you, r.cpu, k))) ? '' : 'has a round without four stats or with no winning stat on offer',
  },
  'Stock Jock · Stock Duel': {
    game: 'bullpit', files: ['data.js', 'shared/daily.js', 'games/duel.js'],
    pool: c => c.BP.duelKit().DECK.length, perDay: 16,   // 8 rounds, two company cards each; no company two days running
    day: (c, n) => c.BP.duelDaily(n).flatMap(r => [r.you.t, r.cpu.t]),
    extra: (c, n) => { const D = c.BP.duelKit(); return c.BP.duelDaily(n).every(r => r.keys.length === 4 && r.keys.some(k => D.wins(r.you, r.cpu, k))) ? '' : 'has a round without four stats or with no winning stat on offer'; },
  },
  'Popularity Contest · Search Off': {
    game: 'popularsearch', files: ['data.js', 'shared/daily.js', 'games/versus.js'],
    pool: c => c.PS.DATA.pairs.length, perDay: 8,
    lanes: c => [[1, 3], [2, 3], [3, 2]].map(([lv, count]) => ({ size: c.PS.DATA.pairs.filter(p => p.level === lv).length, count })), // must match PS.versusDaily
    day: (c, n) => c.PS.versusDaily(n).map(p => p.a + ' v ' + p.b),
    group: (c, n) => c.PS.versusDaily(n).flatMap(p => [p.a, p.b]),    // no search term two days running
  },
};

for (const [name, g] of Object.entries(GAMES)) {
  const c = load(g.game, g.files);
  const P = g.pool(c), days = [];
  for (let n = 1; n <= DAYS; n++) days.push(g.day(c, n));
  console.log(`${name}: ${P} rounds in the pool, ${g.perDay} a day, so each comes back about every ${Math.round(P / g.perDay)} days`);
  const before = failed, sigs = new Map(), last = new Map();
  let minGap = Infinity;
  days.forEach((d, i) => {
    if (d.length !== g.perDay) fail(`puzzle #${i + 1} has ${d.length} rounds, not ${g.perDay}`);
    if (new Set(d).size !== d.length) fail(`puzzle #${i + 1} has the same round twice`);
    if (g.extra) { const e = g.extra(c, i + 1); if (e) fail(`puzzle #${i + 1} ${e}`); }   // a game's own rule for a fair puzzle
    const sig = [...d].sort().join('|');
    if (sigs.has(sig) && !g.oneRound) fail(`puzzle #${i + 1} is the same as #${sigs.get(sig)}`); else sigs.set(sig, i + 1);
    if (i) {
      const same = d.filter(x => days[i - 1].includes(x));
      if (same.length) fail(`puzzles #${i} and #${i + 1} (two days in a row) share ${same.join(', ')}`);
      if (g.group) { const a = new Set(g.group(c, i)), b = g.group(c, i + 1).filter(x => a.has(x)); if (b.length) fail(`puzzles #${i} and #${i + 1} both use ${b.join(', ')}`); }
    }
    for (const x of d) { if (last.has(x)) minGap = Math.min(minGap, i - last.get(x)); last.set(x, i); }
  });
  // a round can't come back before the rest of its pool has been dealt (when a deck runs out the cards from the last few days go to the end of the new one, so allow half a deck).
  // Games that deal from several lanes (one per difficulty) have a deck per lane, so the shortest allowed gap is the smallest lane's half deck.
  const lanes = g.lanes ? g.lanes(c) : [{ size: P, count: g.perDay }];
  const want = Math.min(...lanes.map(l => Math.floor(l.size / l.count / 2)));
  if (minGap < Math.max(2, want)) fail(`a round came back after only ${minGap} days (expected at least ${Math.max(2, want)})`);
  if (failed === before) console.log(`  ok: ${DAYS} puzzles, ${g.oneRound ? "one round each" : "all different"}, no round on two days in a row, shortest gap before a round repeats ${minGap} days`);
}

// time zones: on a given calendar date every player gets the same puzzle number
const zones = ['Pacific/Honolulu', 'America/Los_Angeles', 'Europe/London', 'Asia/Kolkata', 'Pacific/Auckland', 'Pacific/Kiritimati'];
// run daily.js in a fresh Node with TZ set, at noon local time on a few dates (DST changes, a leap day, new year)
const probe = `const fs = require('fs'), vm = require('vm'), R = Date, out = [];
for (const [y, m, d] of [[2026, 11, 3], [2027, 2, 14], [2027, 2, 28], [2027, 9, 31], [2028, 1, 29], [2029, 0, 1]]) {
  const c = { Date: class extends R { constructor(...a) { a.length ? super(...a) : super(y, m, d, 12); } } };
  c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(process.argv[1], 'utf8'), c);
  const t = c.ARCADE.day(); out.push(t.key + '=' + t.n);
}
console.log(out.join(' '));`;
const results = zones.map(tz => execFileSync(process.execPath, ['-e', probe, join(ROOT, 'games/shared/daily.js')], { env: { ...process.env, TZ: tz } }).toString().trim());
if (new Set(results).size !== 1) fail('puzzle numbers differ between time zones:\n    ' + zones.map((z, i) => z + ': ' + results[i]).join('\n    '));
else console.log(`Time zones: same date, same puzzle number in ${zones.length} zones (${results[0]})`);

if (failed) { console.error(`\n${failed} daily puzzle check(s) failed`); process.exit(1); }
console.log('\nAll daily puzzle checks passed');
