window.SC = window.SC || {}; SC.G = SC.G || {};
/* Misprint: a real country in a real year, three facts about it, one misprinted. Spot the misprint.
   Kept easy on purpose: three facts not four, misprints that are far off, and today's figure shown under each
   number as a yardstick. Numbers come from the same World Bank snapshots as Data Rewind (SC.REWIND),
   history facts from the Era Stack events (SC.EVENTS).
   Daily puzzle: the same five rounds and the same misprints for everyone on a date (daily id 'yearthmisprint'). */
SC.misprintSet = n => ARCADE.deal('misprint', n, [{pool: SC.REWIND.map((_, k) => k), count: 5}], (a, b) => SC.REWIND[a].i === SC.REWIND[b].i)[0];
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
  /* a history fact: an event from this country that had (or had not yet) happened by that year */
  const ev = SC.EVENTS[d.i] || [], before = ev.filter(e => e[0] <= d.y - 2), after = ev.filter(e => e[0] >= d.y + 6);
  const facts = [];
  const keys = nums.map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const withEvent = before.length && after.length, pick = keys.slice(0, withEvent ? 2 : 3);
  /* back-to-back rounds may share facts, but at least one number must be new */
  if (pick.every(k => prev.includes(k))) { const fresh = keys.find(k => !prev.includes(k)); if (fresh) pick[pick.length - 1] = fresh; }
  for (const k of pick) facts.push({k, v: d[k], today: now[k]});
  if (withEvent) facts.push({k: 'ev', real: one(before), fake: one(after)});
  const fk = Math.floor(rand() * facts.length);
  facts.forEach((f, j) => {
    f.bad = j === fk;
    if (f.k === 'ev') { f.e = f.bad ? f.fake : f.real; return; }
    f.shown = f.bad ? FAKE[f.k](f.v) : f.v;
    if (f.bad && SC.IND[f.k].fmt(f.shown) === SC.IND[f.k].fmt(f.v)) f.shown = FAKE[f.k](f.v * 1.5 + 1);
  });
  return {d, facts: facts.map(x => [rand(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])};
};
SC.G.misprint = function (app, opt) {
  const N = 5, today = ARCADE.day().n, $ = id => app.querySelector('#' + id), ID = 'yearthmisprint';
  app.innerHTML = SC.head('misprint', 'A real country in a real year, and three facts about it. Two are true. <b>One is a misprint.</b> Tap it.') + `
  <div class="row" style="justify-content:flex-start;margin:0 0 12px"><button class="btn" id="tD" style="background:var(--soft);color:var(--ink)">Daily puzzle</button><button class="btn" id="tP" style="background:var(--soft);color:var(--ink)">Practice</button></div>
  <section class="stage" style="--c:#c2185b" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Use today as a yardstick</b><p>Each number shows today's figure too. Life expectancy, babies per woman and internet use moved a lot in fifty years, but not wildly.</p></div><div><b>Misprints are big</b><p>A misprinted number is way off: often a third or three times the real one.</p></div><div><b>Score</b><p>1,000 points for each misprint you catch. Catches in a row multiply it, up to ×2 at five.</p></div></div>`;
  let mode, set, r, res, cb, rounds;
  const MAX = ARCADE.comboMax(1000, N), CHEERS = ['Sharp eye!', 'Caught it.', 'Nothing gets past you.', 'Proofreader instincts.'];
  const evText = e => `${e[1]}`;
  function start(m) {
    mode = m; r = 0; res = [];
    $('tD').style.outline = m === 'daily' ? '3px solid #c2185b' : ''; $('tP').style.outline = m === 'practice' ? '3px solid #c2185b' : '';
    set = m === 'daily' ? SC.misprintSet(today) : SC.shuffle(SC.REWIND.map((_, k) => k)).slice(0, N);
    rounds = [];
    set.forEach((idx, k) => rounds.push(SC.misprintRound(idx, m === 'daily' ? ARCADE.rng(`misprint:${today}:${k}`) : Math.random, k ? rounds[k - 1].facts.map(f => f.k) : [])));
    const saved = m === 'daily' && ARCADE.daily.load(ID);
    if (saved) { res = saved.res || []; r = res.length; if (saved.done || r >= N) { finish(true); return; } }
    cb = ARCADE.combo(res.map(x => x.ok));
    round();
  }
  function card(f, j) {
    const base = 'display:block;text-align:left;background:#fff;color:#14110f;border:4px solid #fff;border-radius:16px;padding:14px;min-height:118px;width:100%';
    if (f.k === 'ev') return `<button data-j="${j}" style="${base}"><div style="font-size:14px;color:#5d6078">Had already happened</div>
      <div style="font:800 clamp(17px,2.6vw,21px)/1.25 Montserrat,sans-serif;margin:2px 0">${SC.esc(evText(f.e))}</div>
      <div style="font-size:13px;color:#5d6078">${SC.esc(f.e[2])}</div><div class="tag"></div></button>`;
    const m = SC.IND[f.k];
    return `<button data-j="${j}" style="${base}"><div style="font-size:14px;color:#5d6078">${m.k}</div>
      <div style="font:800 clamp(22px,4vw,28px)/1.2 Montserrat,sans-serif;font-variant-numeric:tabular-nums;margin:2px 0">${SC.esc(m.fmt(f.shown))}</div>
      <div style="font-size:13px;color:#5d6078">${m.u}${f.today !== null && f.today !== undefined ? ` · today: ${SC.esc(m.fmt(f.today))}` : ''}</div><div class="tag"></div></button>`;
  }
  function round() {
    const {d, facts} = rounds[r], tot = res.reduce((s, x) => s + x.pts, 0);
    $('body').innerHTML = `<div class="bar"><span>Round ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
      <h2 class="ctitle">${SC.flag(d.i, 34)} ${SC.esc(d.c)}, ${d.y}</h2>
      <p style="margin:-4px 0 12px;font-weight:600">Tap the misprint.</p>
      <div id="cards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px">${facts.map(card).join('')}</div><div id="out"></div>`;
    $('cards').onclick = e => {
      const b = e.target.closest('[data-j]'); if (!b || $('cards').dataset.done) return;
      $('cards').dataset.done = 1;
      answer(+b.dataset.j);
    };
  }
  function answer(j) {
    const {d, facts} = rounds[r], bad = facts.find(f => f.bad), ok = facts[j].bad;
    const h = ok ? cb.hit(1000) : (cb.miss(), null), pts = h ? h.pts : 0;
    res.push({c: d.c, y: d.y, ok, pts, cb: h ? h.bonus : 0});
    if (mode === 'daily') ARCADE.daily.save(ID, {res});
    $('cards').querySelectorAll('[data-j]').forEach(c => {
      const f = facts[+c.dataset.j];
      c.style.borderColor = f.bad ? '#e8452c' : +c.dataset.j === j ? '#5d6078' : '#fff';
      const yr = f.k === 'ev' ? ` (${f.e[0]})` : '';
      c.querySelector('.tag').innerHTML = f.bad
        ? `<div style="margin-top:6px;font-weight:700;color:#e8452c">MISPRINT. ${f.k === 'ev' ? `That happened in ${f.e[0]}, ${f.e[0] - d.y} years later.` : `The real figure: ${SC.esc(SC.IND[f.k].fmt(f.v))}`}</div>`
        : `<div style="margin-top:6px;font-weight:600;color:#1f9d55">True ✓${yr}</div>`;
    });
    const truth = bad.k === 'ev' ? `"${SC.esc(bad.e[1])}" only happened in ${bad.e[0]}.` : `${SC.esc(SC.IND[bad.k].k)} in ${d.y} was ${SC.esc(SC.IND[bad.k].fmt(bad.v))}, not ${SC.esc(SC.IND[bad.k].fmt(bad.shown))}.`;
    $('out').innerHTML = `<div class="panel pop"><div class="big" style="color:${ok ? '#1f9d55' : '#e8452c'}">${ok ? '+' + pts.toLocaleString('en-US') : 'Missed it'}</div>
      <p class="msg">${ok ? SC.shuffle(CHEERS)[0] : 'The misprint is the one in red.'} ${truth}${h && h.bonus ? ` Combo bonus +${h.bonus}.` : ''}</p>
      <p class="src">Source: World Bank WDI, ${SC.esc(d.c)} ${d.y}${facts.some(f => f.k === 'ev') ? '; history events from Wikidata' : ''}.</p>
      <button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next round'}</button></div>`;
    const mine = $('cards').querySelector(`[data-j="${j}"]`);
    if (h) ARCADE.fx.good(mine, '+' + pts.toLocaleString('en-US'), h); else ARCADE.fx.bad(mine);
    $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
  }
  function finish(revisit) {
    const t = res.reduce((s, x) => s + x.pts, 0), caught = res.filter(x => x.ok).length, grid = res.map(x => x.ok ? '🟩' : '🟥').join('');
    SC.end($('body'), {id: 'misprint', right: caught, of: N, label: mode === 'daily' ? 'Daily puzzle #' + ARCADE.day().n : 'Practice', total: t, max: MAX,
      rank: caught === N ? 'Eagle-eyed editor' : caught >= 3 ? 'Sharp proofreader' : caught >= 1 ? 'Reads the small print' : 'Fresh off the press',
      head: ['Country', 'Year', 'Result', 'Points'], rows: res.map(x => [x.c, x.y, x.ok ? 'Caught it' : 'Missed', x.pts]),
      share: grid, again: () => start('practice'),
      daily: mode === 'daily' ? {id: ID, grid, revisit} : null});
  }
  $('tD').onclick = () => { if (location.hash === '#misprint-daily') start('daily'); else location.hash = 'misprint-daily'; }; $('tP').onclick = () => start('practice');
  start(opt && opt.daily ? 'daily' : 'practice');
};
