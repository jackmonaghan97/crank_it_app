/* Search Off: two terms, vote for the one looked up more over the whole window, then both curves on one chart. */
window.PS = window.PS || {}; PS.G = PS.G || {};
/* the eight matchups, easy to hard. n: the daily puzzle's number (shared/daily.js, id 'searchparty'), with rand a
   date seed for which side each term is on; without n, eight at random */
PS.versusDaily = n => {
  const P = PS.DATA.pairs, lane = (lv, count) => ({ pool: P.filter(p => p.level === lv), count });
  /* dealt so no matchup comes back until its level's whole list has been used; a term is never in two matchups
     on one day, or on two days running */
  return ARCADE.deal('versus', n, [lane(1, 3), lane(2, 3), lane(3, 2)], (x, y) => x.a === y.a || x.a === y.b || x.b === y.a || x.b === y.b).flat();
};
PS.versusRounds = (rand = Math.random, n) => {
  const D = PS.DATA, PLAN = [1, 1, 1, 2, 2, 2, 3, 3], used = new Set(), out = [];
  if (n) return PS.versusDaily(n).map(p => { const A = [p.a, p.a], B = [p.b, p.b]; return rand() < .5 ? { a: A, b: B, g: p.g } : { a: B, b: A, g: p.g }; });
  for (const lv of PLAN) {
    const p = PS.shuffle(D.pairs.filter(p => p.level === lv && !used.has(p.a) && !used.has(p.b)), rand)[0]
      || PS.shuffle(D.pairs.filter(p => !used.has(p.a) && !used.has(p.b)), rand)[0];
    if (!p) break;
    used.add(p.a); used.add(p.b);
    const A = [p.a, p.a], B = [p.b, p.b];
    out.push(rand() < .5 ? { a: A, b: B, g: p.g } : { a: B, b: A, g: p.g });
  }
  return out;
};
PS.versusYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const rs = PS.versusRounds(ARCADE.rng('versus' + y.key), y.n), rand = ARCADE.rng('fact' + y.key), facts = [];
  const items = rs.map(({ a, b, g }) => { const sa = PS.sum(a[1], g), sb = PS.sum(b[1], g), W = sa >= sb ? a : b, L = sa >= sb ? b : a, r = Math.max(sa, sb) / Math.min(sa, sb);
    const ser = PS.ser(W[1], g), pk = ser.indexOf(Math.max(...ser));
    if (r >= 2) facts.push(`People searched ${W[0]} ${r >= 10 ? Math.round(r) : r.toFixed(1)} times as much as ${L[0]}. ${W[0]} peaked in ${PS.mlabel(pk)}.`);
    else facts.push(`${W[0]} beat ${L[0]} by just ${Math.round((r - 1) * 100)}%. ${W[0]} peaked in ${PS.mlabel(pk)}.`);
    return `${W[0]} beat ${L[0]}`; });
  return { n: y.n, items, fact: facts.length ? facts[Math.floor(rand() * facts.length)] : '' };
};
PS.G.versus = function (app, opt) {
  const N = 8, $ = id => app.querySelector('#' + id);
  let daily = !!(opt && opt.daily);
  app.innerHTML = `<h2 style="color:#ff5a36">Search Off</h2><p class="lede">Two searches, one vote: which did the world search more, from ${PS.esc(PS.span())}? It starts easy and ends neck and neck. 100 points per right call, ${N} rounds. Right calls in a row multiply your points, up to ×2 at five.</p><section id="body" aria-live="polite"></section>`;
  let rounds, t, score, log, okd, cb;
  function start(isDaily) {
    daily = isDaily === true;
    const d = ARCADE.day();
    rounds = daily ? PS.versusRounds(ARCADE.rng('versus' + d.key), d.n) : PS.versusRounds(); t = 0; score = 0; log = []; okd = [];
    const saved = daily && ARCADE.daily.load('searchparty');
    if (saved) { log = saved.res.log; okd = saved.res.okd; t = okd.length; score = log.reduce((s, l) => s + (parseInt(l[2], 10) || 0), 0); if (saved.done || t >= rounds.length) { finish(true); return; } }
    cb = ARCADE.combo(okd);
    ask();
  }
  const head = () => `<div class="bar"><span>Round ${t + 1} of ${rounds.length}</span><div class="dots">${PS.dots(rounds.length, t, okd)}</div><span>${score} pts${cb.tag()}</span></div>`;
  function ask() {
    const { a, b } = rounds[t];
    $('body').innerHTML = head() + `<p class="q">Which was ${PS.VERB} more?</p>
      <div class="pick pop"><button data-k="a" style="--c:var(--a)">${PS.GLASS}${PS.term(a[0])}</button><span class="vs">vs</span><button data-k="b" style="--c:var(--b)">${PS.GLASS}${PS.term(b[0])}</button></div>`;
    app.querySelectorAll('[data-k]').forEach(btn => btn.onclick = () => reveal(btn.dataset.k));
    app.querySelector('[data-k=a]').focus({ preventScroll: true });
  }
  function reveal(k) {
    const { a, b, g } = rounds[t], sa = PS.sum(a[1], g), sb = PS.sum(b[1], g), win = sa >= sb ? 'a' : 'b', ok = k === win;
    const W = win === 'a' ? a : b, Lo = win === 'a' ? b : a, ratio = Math.max(sa, sb) / Math.min(sa, sb);
    const h = ok ? cb.hit(100) : (cb.miss(), null), pts = h ? h.pts : 0, near = !ok && ratio < 1.2;
    score += pts; okd.push(ok);
    log.push([`${a[0]} vs ${b[0]}`, W[0], ok ? '+' + pts : '0']);
    if (daily) ARCADE.daily.save('searchparty', { res: { log, okd } });
    const gap = ratio >= 2 ? `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)} times the search interest of` : `${Math.round((ratio - 1) * 100)}% more search interest than`;
    $('body').innerHTML = head() + `<div class="pop"><p class="verdict ${ok ? 'ok' : 'no'}">${ok ? `Right call! +${pts}` : 'Not this time.'}</p>${near ? ARCADE.nearHtml(`Only ${Math.max(1, Math.round((ratio - 1) * 100))}% in it.`) : ''}
      <p style="margin:0 0 6px;font-size:17px"><b>${PS.esc(W[0])}</b> drew ${gap} ${PS.esc(Lo[0])} since ${PS.esc(PS.mlabel(0))}.</p>
      <div class="legend"><span><i style="background:var(--a)"></i>${PS.esc(a[0])} <b>peak ${PS.esc(PS.mlabel(PS.ser(a[1], g).indexOf(Math.max(...PS.ser(a[1], g)))))}</b></span><span><i style="background:var(--b)"></i>${PS.esc(b[0])} <b>peak ${PS.esc(PS.mlabel(PS.ser(b[1], g).indexOf(Math.max(...PS.ser(b[1], g)))))}</b></span></div>
      ${PS.chart([{ v: PS.ser(a[1], g), col: '#ff5a36' }, { v: PS.ser(b[1], g), col: '#2f49ff' }], { label: `Monthly search interest in ${a[0]} and ${b[0]}` })}
      <p class="src">Worldwide monthly search interest, 100 = the busiest month in this comparison. Data source: Google Trends. Hover or tap the chart for any month.</p>
      <button class="go" id="nx">${t + 1 < rounds.length ? 'Next round' : 'See my score'}</button></div>`;
    PS.mount($('body'));
    const v = $('body').querySelector('.verdict'); if (h) ARCADE.fx.good(v, '+' + pts, h); else if (near) ARCADE.fx.near(v); else ARCADE.fx.bad(v);
    $('nx').onclick = () => { t++; t < rounds.length ? ask() : finish(); }; $('nx').focus({ preventScroll: true });
  }
  function finish(revisit) {
    const r = okd.filter(Boolean).length / rounds.length, grid = okd.map(o => o ? '🟩' : '🟥').join('');
    const rank = r === 1 ? 'Trend oracle' : r >= .75 ? 'Zeitgeist reader' : r >= .5 ? 'Casual browser' : 'Off the grid';
    PS.end($('body'), { id: 'versus', right: okd.filter(Boolean).length, of: rounds.length, total: score, max: ARCADE.comboMax(100, rounds.length), rank, head: ['Matchup', 'Winner', 'Points'], rows: log, share: grid, again: () => start(false), label: daily ? 'Daily puzzle #' + ARCADE.day().n : '',
      daily: daily ? { id: 'searchparty', grid, revisit, yesterday: PS.versusYesterday() } : null });
  }
  start(daily);
};
