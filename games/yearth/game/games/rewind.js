window.SC = window.SC || {}; SC.G = SC.G || {};
SC.G.rewind = function (app) {
  const N = 5, Y0 = SC.REWIND_MIN, Y1 = SC.REWIND_MAX, $ = id => app.querySelector('#' + id);
  app.innerHTML = SC.head('rewind', 'Six real stats from one country. Slide to the year they are from.') + `
  <section class="stage" style="--c:#1769c2" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Read the readouts</b><p>Babies per woman, infant deaths and internet use are the best clues.</p></div><div><b>Mind the dollars</b><p>Income is in dollars of that year, so inflation helps.</p></div><div><b>Score</b><p>1,000 for the exact year, 40 less per year off. Streaks multiply it.</p></div></div>`;
  let set, r, res, cb;
  const HIT = 5, MAX = ARCADE.comboMax(1000, N) + 100 * N;  /* within 5 years counts as a hit for the combo */
  const sq = x => x.diff <= 2 ? '🟩' : x.diff <= 7 ? '🟨' : x.diff <= 15 ? '🟧' : '🟥';
  function start() {
    r = 0; res = []; set = SC.shuffle(SC.REWIND.map((_, k) => k)).slice(0, N);
    cb = ARCADE.combo();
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
        <output id="yv" style="font:800 clamp(52px,10vw,84px)/1 Montserrat,sans-serif;color:#1769c2;min-width:4.2ch;text-align:center;font-variant-numeric:tabular-nums">1990</output>
        <button class="btn" id="pl" aria-label="One year later" style="width:50px;padding:0;background:#f3f4fb;font-size:22px">+</button>
      </div>
      <input type="range" id="yr" min="${Y0}" max="${Y1}" value="1990" aria-label="Your year guess" style="width:100%;height:44px;accent-color:#f06414">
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
    const pos = y => ((y - Y0) / (Y1 - Y0) * 100).toFixed(2) + '%', lo = Math.min(g, d.y), hi = Math.max(g, d.y);
    $('pn').innerHTML = `<div class="pop"><div class="big">+${pts.toLocaleString('en-US')}</div>
      <p class="msg">${diff === 0 ? `Spot on: it's ${d.y}!` : `It was ${d.y}. You were ${diff} year${diff > 1 ? 's' : ''} ${g < d.y ? 'early' : 'late'}.`}${c && c.bonus ? ` Combo bonus +${c.bonus}.` : ''}</p>
      ${near ? ARCADE.nearHtml(`Within ${HIT} years would have kept your combo.`) : ''}
      <div style="position:relative;height:54px;margin:14px 8px 0">
        <div style="position:absolute;left:0;right:0;top:22px;height:6px;border-radius:3px;background:#dfe2f2"></div>
        <div style="position:absolute;top:22px;height:6px;background:#f06414;left:${pos(lo)};width:calc(${pos(hi)} - ${pos(lo)})"></div>
        <div style="position:absolute;top:0;left:${pos(g)};transform:translateX(${g < Y0 + 6 ? '0' : g > Y1 - 6 ? '-100%' : '-50%'});font-size:12px;font-weight:600;color:#5d6078;white-space:nowrap">You ${g}</div>
        <div style="position:absolute;top:36px;left:${pos(d.y)};transform:translateX(${d.y < Y0 + 6 ? '0' : d.y > Y1 - 6 ? '-100%' : '-50%'});font-size:12px;font-weight:700;color:#1769c2;white-space:nowrap">Real ${d.y}</div>
      </div>
      <p class="src">Source: World Bank WDI, ${SC.esc(d.c)} ${d.y}. <a href="https://data.worldbank.org/country/${d.i}">See ${SC.esc(d.c)} today</a></p>${SC.todayFacts(d.i)}</div>`;
    const host = $('pn').firstElementChild;
    if (c) ARCADE.fx.good($('pn'), '+' + pts.toLocaleString('en-US'), c); else if (near) ARCADE.fx.near($('pn')); else ARCADE.fx.bad($('pn'));
    SC.bonus(host, d.i, b => {
      res[res.length - 1].pts += b;
      host.insertAdjacentHTML('beforeend', `<button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next round'}</button>`);
      $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
    });
  }
  function finish() {
    const t = res.reduce((s, x) => s + x.pts, 0), b = t - res.reduce((s, x) => s + (x.cb || 0), 0), grid = res.map(sq).join('');
    SC.end($('body'), {id: 'rewind', right: res.filter(x => x.diff <= HIT).length, of: N, label: `${res.filter(x => x.diff <= HIT).length} of ${N} within ${HIT} years`, total: t, max: MAX,
      rank: b >= 4800 ? 'Time lord' : b >= 3600 ? 'Seasoned historian' : b >= 2500 ? 'Good sense of time' : b >= 1500 ? 'A bit jet-lagged' : 'Lost in time',
      head: ['Country', 'Real', 'You', 'Points'], rows: res.map(x => [x.c, x.y, x.g, x.pts]),
      share: grid, again: start});
  }
  start();
};
