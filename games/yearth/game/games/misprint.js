window.SC = window.SC || {}; SC.G = SC.G || {};
/* Misprint: a real country in a real year, three facts about it, one number misprinted and marked.
   Fix it: pick the real figure from three options. The other facts (and today's figure under each number)
   are the clues. Numbers come from the same World Bank snapshots as Data Rewind (SC.REWIND),
   history facts from the Era Stack events (SC.EVENTS). Unlike Impostor, you're told which fact is wrong;
   the challenge is knowing the right scale. */
SC.misprintRound = (idx, rand, prev = []) => {
  const d = SC.REWIND[idx], now = SC.SNAP.find(x => x.i === d.i) || {}, R = (a, b) => a + rand() * (b - a), one = a => a[Math.floor(rand() * a.length)];
  /* far-off misprints: a reader who knows roughly what the world looked like then should catch them */
  const FAKE = {
    p:  v => v * one([0.3, 0.4, 2.5, 3]),
    le: v => v > 60 ? v - R(14, 20) : v + R(14, 20),
    f:  v => v > 3 ? v * R(0.3, 0.4) : v * R(2.4, 3),
    im: v => v > 30 ? v * R(0.12, 0.25) : v * R(4, 6),
    g:  v => v > 5000 ? v * R(0.12, 0.25) : v * R(4, 6),
    n:  v => v > 50 ? Math.max(1, v - R(40, 55)) : Math.min(98, v + R(45, 60))
  };
  const nums = Object.keys(FAKE).filter(k => d[k] !== null && d[k] !== undefined && !(k === 'n' && d.y < 1995));
  /* a history fact, always true: an event from this country that had already happened by that year */
  const before = (SC.EVENTS[d.i] || []).filter(e => e[0] <= d.y - 2);
  const facts = [];
  const keys = nums.map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const pick = keys.slice(0, before.length ? 2 : 3);
  /* back-to-back rounds may share facts, but at least one number must be new */
  if (pick.every(k => prev.includes(k))) { const fresh = keys.find(k => !prev.includes(k)); if (fresh) pick[pick.length - 1] = fresh; }
  for (const k of pick) facts.push({k, v: d[k], today: now[k]});
  if (before.length) facts.push({k: 'ev', e: one(before)});
  /* the misprint is always a number, so there is a real figure to fix it with */
  const bad = facts[Math.floor(rand() * pick.length)], fmt = SC.IND[bad.k].fmt;
  bad.bad = true;
  bad.shown = FAKE[bad.k](bad.v);
  if (fmt(bad.shown) === fmt(bad.v)) bad.shown = FAKE[bad.k](bad.v * 1.5 + 1);
  bad.opts = SC.misprintOptions(bad.k, bad.v, bad.shown, rand);
  return {d, facts: facts.map(x => [rand(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])};
};
/* Three choices to fix a misprint: the real figure and two decoys, all different from each other and from the
   misprint once formatted. The real figure lands low, middle or high at random, so its position gives nothing away. */
SC.misprintOptions = (k, v, shown, rand) => {
  const fmt = SC.IND[k].fmt, R = (a, b) => a + rand() * (b - a), one = a => a[Math.floor(rand() * a.length)];
  const ratio = {p: 1, g: 1, im: 1, f: 0.4}[k], step = {le: 8, n: 15}[k];
  const clamp = x => k === 'le' ? Math.min(85, Math.max(30, x)) : k === 'n' ? Math.min(99, Math.max(0.5, x)) : Math.max(0.05, x);
  for (let tries = 0; tries < 12; tries++) {
    const pattern = one([[-1, 1], [1, 2], [-2, -1]]), j = () => R(0.85, 1.15);
    const dec = pattern.map(m => clamp(step ? v + m * step * j() : v * Math.exp(m * Math.log(1 + ratio) * j())));
    const all = [v, ...dec], seen = new Set(all.map(fmt));
    if (seen.size === 3 && !seen.has(fmt(shown))) return all.map(x => [rand(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  return [v, clamp(step ? v + 3 * step : v * 3.7), clamp(step ? v - 3 * step : v / 3.7)];
};
SC.G.misprint = function (app) {
  const N = 5, $ = id => app.querySelector('#' + id);
  app.innerHTML = SC.head('misprint', 'Three facts about a country. <b>One number is a misprint.</b> Fix it.') + `
  <section class="stage" style="--c:#2c5aa0" aria-live="polite"><div id="body"></div></section>`;
  let r, res, cb, rounds;
  const MAX = ARCADE.comboMax(1000, N), CHEERS = ['Fixed it!', 'Spot on.', 'Nothing gets past you.', 'Proofreader instincts.'];
  const muted = 'font-size:13px;color:#5d6078';
  function start() {
    r = 0; res = []; rounds = [];
    SC.shuffle(SC.REWIND.map((_, k) => k)).slice(0, N).forEach((idx, k) => rounds.push(SC.misprintRound(idx, Math.random, k ? rounds[k - 1].facts.map(f => f.k) : [])));
    cb = ARCADE.combo([]);
    round();
  }
  function card(f) {
    const base = `background:#fffaf2;color:#14110f;border:4px solid ${f.bad ? '#e8452c' : '#fff'};border-radius:16px;padding:12px 14px`;
    if (f.k === 'ev') return `<div style="${base}"><div style="font-size:14px;color:#5d6078">Had already happened</div>
      <div style="font:800 clamp(17px,2.6vw,21px)/1.25 Montserrat,sans-serif;margin:2px 0">${SC.esc(f.e[1])}</div>
      <div style="${muted}">${SC.esc(f.e[2])}</div></div>`;
    const m = SC.IND[f.k];
    return `<div style="${base}"><div style="font-size:14px;color:${f.bad ? '#e8452c;font-weight:700' : '#5d6078'}">${f.bad ? 'MISPRINT · ' : ''}${m.k}</div>
      <div style="font:800 clamp(22px,4vw,28px)/1.2 Montserrat,sans-serif;font-variant-numeric:tabular-nums;margin:2px 0${f.bad ? ';text-decoration:line-through;text-decoration-color:#e8452c;color:#8a8d9e' : ''}">${SC.esc(m.fmt(f.shown ?? f.v))}</div>
      <div style="${muted}">${m.u}${f.today !== null && f.today !== undefined ? ` · today: ${SC.esc(m.fmt(f.today))}` : ''}</div></div>`;
  }
  function round() {
    const {d, facts} = rounds[r], bad = facts.find(f => f.bad), m = SC.IND[bad.k], tot = res.reduce((s, x) => s + x.pts, 0);
    $('body').innerHTML = `<div class="bar"><span>Round ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
      <h2 class="ctitle">${SC.flag(d.i, 34)} ${SC.esc(d.c)}, ${d.y}</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px">${facts.map(card).join('')}</div>
      <p style="margin:16px 0 8px;font-weight:700">Fix the misprint: what was the real ${SC.esc(m.k.toLowerCase())}?</p>
      <div id="opts" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${bad.opts.map((v, o) =>
        `<button data-o="${o}" style="background:#fffaf2;color:#14110f;border:4px solid #fff;border-radius:14px;padding:12px 6px;min-height:56px;font:800 clamp(17px,3.6vw,22px)/1.2 Montserrat,sans-serif;font-variant-numeric:tabular-nums">${SC.esc(m.fmt(v))}</button>`).join('')}</div>
      <div id="out"></div>`;
    $('opts').onclick = e => {
      const b = e.target.closest('[data-o]'); if (!b || $('opts').dataset.done) return;
      $('opts').dataset.done = 1;
      answer(+b.dataset.o);
    };
  }
  function answer(o) {
    const {d, facts} = rounds[r], bad = facts.find(f => f.bad), m = SC.IND[bad.k], ok = bad.opts[o] === bad.v;
    const h = ok ? cb.hit(1000) : (cb.miss(), null), pts = h ? h.pts : 0;
    res.push({c: d.c, y: d.y, ok, pts});
    $('opts').querySelectorAll('[data-o]').forEach(b => {
      const right = bad.opts[+b.dataset.o] === bad.v;
      b.style.borderColor = right ? '#1f9d55' : +b.dataset.o === o ? '#e8452c' : '#fff';
      if (!right && +b.dataset.o !== o) b.style.opacity = '.55';
    });
    $('out').innerHTML = `<div class="panel pop"><div class="big" style="color:${ok ? '#1f9d55' : '#e8452c'}">${ok ? '+' + pts.toLocaleString('en-US') : 'Not quite'}</div>
      <p class="msg">${ok ? SC.shuffle(CHEERS)[0] : 'The real figure is in green.'} ${SC.esc(m.k)} in ${d.y} was ${SC.esc(m.fmt(bad.v))}, not ${SC.esc(m.fmt(bad.shown))}.${h && h.bonus ? ` Combo bonus +${h.bonus}.` : ''}</p>
      <p class="src">Source: World Bank WDI, ${SC.esc(d.c)} ${d.y}${facts.some(f => f.k === 'ev') ? '; history events from Wikidata' : ''}.</p>
      <button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next round'}</button></div>`;
    const mine = $('opts').querySelector(`[data-o="${o}"]`);
    if (h) ARCADE.fx.good(mine, '+' + pts.toLocaleString('en-US'), h); else ARCADE.fx.bad(mine);
    $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
  }
  function finish() {
    const t = res.reduce((s, x) => s + x.pts, 0), fixed = res.filter(x => x.ok).length, grid = res.map(x => x.ok ? '🟩' : '🟥').join('');
    SC.end($('body'), {id: 'misprint', right: fixed, of: N, label: `${fixed} of ${N} misprints fixed`, total: t, max: MAX,
      rank: fixed === N ? 'Eagle-eyed editor' : fixed >= 3 ? 'Sharp proofreader' : fixed >= 1 ? 'Reads the small print' : 'Fresh off the press',
      head: ['Country', 'Year', 'Result', 'Points'], rows: res.map(x => [x.c, x.y, x.ok ? 'Fixed it' : 'Missed', x.pts]),
      share: grid, again: start});
  }
  start();
};
