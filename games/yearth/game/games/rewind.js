window.SC = window.SC || {}; SC.G = SC.G || {};
/* daily puzzle: the same five rounds for everyone on a date (shared/daily.js, id 'yearth'); opt.daily from the #daily route */
/* puzzle #n's five rounds, dealt so no round comes back until all have been used, and no country two days running */
SC.rewindSet = n => ARCADE.deal('rewind', n, [{pool: SC.REWIND.map((_, k) => k), count: 5}], (a, b) => SC.REWIND[a].i === SC.REWIND[b].i)[0];
/* yesterday's answers and one fun fact: how a figure from that year compares with today's */
SC.rewindYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const set = SC.rewindSet(y.n).map(k => SC.REWIND[k]), rand = SC.rng('fact' + y.key), facts = [];
  for (const d of set) {
    const now = SC.SNAP.find(x => x.i === d.i); if (!now) continue;
    if (d.le && now.le && Math.abs(now.le - d.le) >= 5) facts.push(`In ${d.y}, people in ${d.c} could expect to live ${Math.round(d.le)} years. By ${SC.SNAP_YEAR} it was ${Math.round(now.le)}.`);
    if (d.f && now.f && Math.abs(now.f - d.f) >= 1) facts.push(`In ${d.y}, women in ${d.c} had ${d.f.toFixed(1)} babies on average. By ${SC.SNAP_YEAR} it was ${now.f.toFixed(1)}.`);
    if (d.im && now.im && d.im / now.im >= 2) facts.push(`In ${d.y}, ${Math.round(d.im)} of every 1,000 babies born in ${d.c} died before their first birthday. By ${SC.SNAP_YEAR} it was ${+now.im.toFixed(1)}.`);
  }
  return {n: y.n, items: set.map(d => `${d.c}: ${d.y}`), fact: facts.length ? facts[Math.floor(rand() * facts.length)] : ''};
};
SC.G.rewind = function (app, opt) {
  const N = 5, today = ARCADE.day().n, Y0 = SC.REWIND_MIN, Y1 = SC.REWIND_MAX, $ = id => app.querySelector('#' + id);
  app.innerHTML = SC.head('rewind', 'One real country, one moment in time, six official statistics. Slide the dial to the year you think it is. Closer guesses earn more points.') + `
  <div class="row" style="justify-content:flex-start;margin:0 0 12px"><button class="btn" id="tD" style="background:var(--soft);color:var(--ink)">Daily puzzle</button><button class="btn" id="tP" style="background:var(--soft);color:var(--ink)">Practice</button></div>
  <section class="stage" style="--c:#1d2bd8" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Read the readouts</b><p>Babies per woman, infant deaths and internet use change fast over the decades. They're your best clues.</p></div><div><b>Mind the dollars</b><p>Income is in US dollars of that year, so inflation is a clue too.</p></div><div><b>Score</b><p>1,000 points for the exact year, 40 off for every year you're out, plus a 100-point bonus question about the country. Within 5 years keeps your combo going: up to ×2 points at five in a row.</p></div></div>`;
  let mode, set, r, res, cb;
  const HIT = 5, MAX = ARCADE.comboMax(1000, N) + 100 * N;  /* within 5 years counts as a hit for the combo */
  const sq = x => x.diff <= 2 ? '🟩' : x.diff <= 7 ? '🟨' : x.diff <= 15 ? '🟧' : '🟥';
  function start(m) {
    mode = m; r = 0; res = [];
    $('tD').style.outline = m === 'daily' ? '3px solid #1d2bd8' : ''; $('tP').style.outline = m === 'practice' ? '3px solid #1d2bd8' : '';
    set = m === 'daily' ? SC.rewindSet(today) : SC.shuffle(SC.REWIND.map((_, k) => k)).slice(0, N);
    const saved = m === 'daily' && ARCADE.daily.load('yearth');
    if (saved) { res = saved.res || []; r = res.length; if (saved.done || r >= N) { finish(true); return; } }
    cb = ARCADE.combo(res.map(x => x.diff <= HIT));
    round();
  }
  function round() {
    const d = SC.REWIND[set[r]], tot = res.reduce((s, x) => s + x.pts, 0);
    $('body').innerHTML = `<div class="bar"><span>Round ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
    <h2 class="ctitle">${SC.esc(d.c)}</h2>
    <div class="grid3">${['p', 'le', 'f', 'im', 'g', 'n'].map(k => SC.stat(k, d[k])).join('')}</div>
    <div class="panel" id="pn">
      <div style="display:flex;align-items:center;justify-content:center;gap:14px">
        <button class="btn" id="mi" aria-label="One year earlier" style="width:50px;padding:0;background:#f3f4fb;font-size:22px">−</button>
        <output id="yv" style="font:800 clamp(52px,10vw,84px)/1 Montserrat,sans-serif;color:#1d2bd8;min-width:4.2ch;text-align:center;font-variant-numeric:tabular-nums">1990</output>
        <button class="btn" id="pl" aria-label="One year later" style="width:50px;padding:0;background:#f3f4fb;font-size:22px">+</button>
      </div>
      <input type="range" id="yr" min="${Y0}" max="${Y1}" value="1990" aria-label="Your year guess" style="width:100%;height:44px;accent-color:#ff5a36">
      <div style="display:flex;justify-content:space-between;font-size:13px;color:#5d6078"><span>${Y0}</span><span>${Y1}</span></div>
      <button class="go" id="lock">Lock in my year</button>
    </div>`;
    const set_ = v => { v = Math.min(Y1, Math.max(Y0, v)); $('yr').value = v; $('yv').textContent = v; };
    $('yr').oninput = e => set_(+e.target.value);
    $('mi').onclick = () => set_(+$('yr').value - 1); $('pl').onclick = () => set_(+$('yr').value + 1);
    $('lock').onclick = lock;
  }
  function lock() {
    const d = SC.REWIND[set[r]], g = +$('yr').value, diff = Math.abs(g - d.y), base = Math.max(0, 1000 - 40 * diff);
    const c = diff <= HIT ? cb.hit(base) : (cb.miss(), null), pts = c ? c.pts : base, near = !c && diff <= HIT + 3;
    res.push({c: d.c, y: d.y, g, pts, diff, cb: c ? c.bonus : 0});
    if (mode === 'daily') ARCADE.daily.save('yearth', {res});
    const pos = y => ((y - Y0) / (Y1 - Y0) * 100).toFixed(2) + '%', lo = Math.min(g, d.y), hi = Math.max(g, d.y);
    $('pn').innerHTML = `<div class="pop"><div class="big">+${pts.toLocaleString('en-US')}</div>
      <p class="msg">${diff === 0 ? `Spot on: it's ${d.y}!` : `It was ${d.y}. You were ${diff} year${diff > 1 ? 's' : ''} ${g < d.y ? 'early' : 'late'}.`}${c && c.bonus ? ` Combo bonus +${c.bonus}.` : ''}</p>
      ${near ? ARCADE.nearHtml(`Within ${HIT} years would have kept your combo.`) : ''}
      <div style="position:relative;height:54px;margin:14px 8px 0">
        <div style="position:absolute;left:0;right:0;top:22px;height:6px;border-radius:3px;background:#dfe2f2"></div>
        <div style="position:absolute;top:22px;height:6px;background:#ff5a36;left:${pos(lo)};width:calc(${pos(hi)} - ${pos(lo)})"></div>
        <div style="position:absolute;top:0;left:${pos(g)};transform:translateX(${g < Y0 + 6 ? '0' : g > Y1 - 6 ? '-100%' : '-50%'});font-size:12px;font-weight:600;color:#5d6078;white-space:nowrap">You ${g}</div>
        <div style="position:absolute;top:36px;left:${pos(d.y)};transform:translateX(${d.y < Y0 + 6 ? '0' : d.y > Y1 - 6 ? '-100%' : '-50%'});font-size:12px;font-weight:700;color:#1d2bd8;white-space:nowrap">Real ${d.y}</div>
      </div>
      <p class="src">Source: World Bank WDI, ${SC.esc(d.c)} ${d.y}. <a href="https://data.worldbank.org/country/${d.i}">See ${SC.esc(d.c)} today</a></p>${SC.todayFacts(d.i)}</div>`;
    const host = $('pn').firstElementChild;
    if (c) ARCADE.fx.good($('pn'), '+' + pts.toLocaleString('en-US'), c); else if (near) ARCADE.fx.near($('pn')); else ARCADE.fx.bad($('pn'));
    SC.bonus(host, d.i, b => {
      res[res.length - 1].pts += b;
      if (mode === 'daily') ARCADE.daily.save('yearth', {res});
      host.insertAdjacentHTML('beforeend', `<button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next round'}</button>`);
      $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
    });
  }
  function finish(revisit) {
    const t = res.reduce((s, x) => s + x.pts, 0), b = t - res.reduce((s, x) => s + (x.cb || 0), 0), grid = res.map(sq).join('');
    SC.end($('body'), {id: 'rewind', right: res.filter(x => x.diff <= HIT).length, of: N, label: mode === 'daily' ? 'Daily puzzle #' + ARCADE.day().n : 'Practice', total: t, max: MAX,
      rank: b >= 4800 ? 'Time lord' : b >= 3600 ? 'Seasoned historian' : b >= 2500 ? 'Good sense of time' : b >= 1500 ? 'A bit jet-lagged' : 'Lost in time',
      head: ['Country', 'Real', 'You', 'Points'], rows: res.map(x => [x.c, x.y, x.g, x.pts]),
      share: grid, again: () => start('practice'),
      daily: mode === 'daily' ? {id: 'yearth', grid, revisit, yesterday: SC.rewindYesterday()} : null});
  }
  $('tD').onclick = () => { if (location.hash === '#daily') start('daily'); else location.hash = 'daily'; }; $('tP').onclick = () => start('practice');
  start(opt && opt.daily ? 'daily' : 'practice');
};
