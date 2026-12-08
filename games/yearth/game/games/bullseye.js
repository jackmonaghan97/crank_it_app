window.SC = window.SC || {}; SC.G = SC.G || {};
SC.G.bullseye = function (app) {
  const N = 5, $ = id => app.querySelector('#' + id);
  const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  /* lin: slider is the value; log: slider 0..1000 maps onto a log scale */
  const S = {
    le: {min: 40, max: 90, step: 0.5, q: c => `How long can a baby born in ${c} in ${SC.SNAP_YEAR} expect to live?`, unit: v => v.toFixed(1) + ' years'},
    n:  {min: 0, max: 100, step: 1, q: c => `What share of people in ${c} used the internet in ${SC.SNAP_YEAR}?`, unit: v => Math.round(v) + '%'},
    f:  {min: 0.5, max: 6.5, step: 0.1, q: c => `On average, how many babies does a woman in ${c} have? (${SC.SNAP_YEAR} rate)`, unit: v => v.toFixed(1) + ' babies'},
    im: {min: 0, max: 100, step: 0.5, q: c => `Out of 1,000 babies born in ${c} in ${SC.SNAP_YEAR}, how many died before their first birthday?`, unit: v => (+v.toFixed(1)) + ' per 1,000'},
    a:  {log: 1, min: 10000, max: 20000000, q: c => `How big is ${c}, in square kilometres?`, unit: v => SC.fmtArea(nice(v))},
    p:  {log: 1, min: 1e6, max: 2e9, q: c => `How many people lived in ${c} in ${SC.SNAP_YEAR}?`, unit: v => SC.fmtPop(nice(v))},
    g:  {log: 1, min: 300, max: 150000, q: c => `What was the average income per person (GDP per capita) in ${c} in ${SC.SNAP_YEAR}, in US dollars?`, unit: v => SC.fmtUsd(nice(v))}
  };
  const SRC = k => k === 'a' ? 'AG.SRF.TOTL.K2, ' + SC.SNAP_YEAR : SC.IND[k].code + ', ' + SC.SNAP_YEAR;
  app.innerHTML = SC.head('bullseye', 'Set a range you are sure the real number falls inside. If it does, a narrower range scores more points. If it doesn\'t, you score nothing.') + `
  <section class="stage dark" style="--c:#f2b100" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Be honest with yourself</b><p>The game rewards knowing how sure you really are, not just your best guess.</p></div><div><b>Big numbers, big scales</b><p>Area, population and income use a stretched scale, so each step multiplies the number rather than adding to it.</p></div><div><b>Score</b><p>Up to 1,000 points if the real value is inside your range. A range one-tenth of the scale earns about 730 points. A miss scores 0 and ends your combo. Hits in a row multiply your points, up to ×2 at five.</p></div></div>`;
  let qs, r, res, cb;
  const MAX = ARCADE.comboMax(1000, N);
  const score = frac => Math.round(1000 * Math.pow(1 - frac, 3));
  function start() {
    const ks = SC.shuffle(Object.keys(S)).slice(0, N), cs = SC.shuffle(SC.SNAP);
    /* one country per question, with a value inside the slider's range */
    const seen = new Set(); qs = ks.map(k => { const d = cs.find(d => d[k] !== null && d[k] !== undefined && d[k] >= S[k].min && d[k] <= S[k].max && !seen.has(d)); seen.add(d); return {k, d}; }); r = 0; res = []; cb = ARCADE.combo(); round();
  }
  function round() {
    const {k, d} = qs[r], s = S[k], tot = res.reduce((a, x) => a + x.pts, 0);
    const T = s.log ? {min: 0, max: 1000, step: 1} : s;                      /* slider units */
    const val = t => s.log ? nice(s.min * Math.pow(s.max / s.min, t / 1000)) : t;  /* log values snap to the rounded figure shown */  /* slider → value */
    const pos = v => ((s.log ? Math.log(v / s.min) / Math.log(s.max / s.min) : (v - s.min) / (s.max - s.min)) * 100).toFixed(2) + '%';
    const span = T.max - T.min, snap = t => Math.round(t / T.step) * T.step;
    let lo = snap(T.min + span * 0.3), hi = snap(T.min + span * 0.7);
    $('body').innerHTML = `<div class="bar"><span>Question ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
      <h2 class="ctitle" style="font-size:clamp(22px,4vw,32px)">${SC.flag(d.i, 34)} ${SC.esc(s.q(d.c))}</h2>
      <div class="panel" id="pn">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px 12px;flex-wrap:wrap"><span style="font:800 clamp(22px,4.5vw,36px)/1.15 Montserrat,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere" id="rg"></span><span id="pp" style="font-weight:600;color:#8a6400"></span></div>
        <div style="position:relative;height:56px;margin:16px 6px 4px" id="trk">
          <div style="position:absolute;left:0;right:0;top:24px;height:10px;border-radius:5px;background:#eee6cc"></div>
          <div id="band" style="position:absolute;top:24px;height:10px;border-radius:5px;background:#14110f"></div>
        </div>
        <div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;color:#5d6078"><span>${s.unit(s.min)}</span><span style="text-align:right">${s.unit(s.max)}</span></div>
        <label style="display:block;margin-top:10px;font-weight:600">From<input type="range" id="lo" min="${T.min}" max="${T.max}" step="${T.step}" value="${lo}" style="width:100%;height:40px;accent-color:#14110f"></label>
        <label style="display:block;font-weight:600">To<input type="range" id="hi" min="${T.min}" max="${T.max}" step="${T.step}" value="${hi}" style="width:100%;height:40px;accent-color:#14110f"></label>
        <button class="go" id="go">Lock in my range</button>
      </div>`;
    const upd = src => {
      lo = +$('lo').value; hi = +$('hi').value;
      if (lo > hi) { if (src === 'lo') { hi = lo; $('hi').value = hi; } else { lo = hi; $('lo').value = lo; } }
      $('rg').textContent = `${s.unit(val(lo))} – ${s.unit(val(hi))}`;
      $('pp').textContent = `Worth ${score((hi - lo) / span)} points if right`;
      $('band').style.left = pos(val(lo)); $('band').style.width = `calc(${pos(val(hi))} - ${pos(val(lo))})`;
    };
    $('lo').oninput = () => upd('lo'); $('hi').oninput = () => upd('hi'); upd();
    $('go').onclick = () => {
      const v = d[k], a = val(lo), b = val(hi), inside = v >= a * (1 - 1e-9) && v <= b * (1 + 1e-9), base = inside ? score((hi - lo) / span) : 0;
      const c = inside ? cb.hit(base) : (cb.miss(), null), pts = c ? c.pts : 0;
      const tv = s.log ? Math.log(Math.max(v, 1e-9) / s.min) / Math.log(s.max / s.min) * 1000 : v, near = !inside && Math.max(lo - tv, tv - hi) <= span * 0.08;
      res.push({c: d.c, k, v, a, b, pts, inside, base});
      ['lo', 'hi'].forEach(id => $(id).disabled = true);
      const pv = parseFloat(pos(Math.min(s.max, Math.max(s.min, v))));
      $('trk').insertAdjacentHTML('beforeend', `<div style="position:absolute;top:0;left:${pv}%;transform:translateX(${pv < 4 ? '0' : pv > 96 ? '-100%' : '-50%'});text-align:center;font-size:12px;font-weight:700;color:#e8452c">Real<div style="width:4px;height:30px;background:#e8452c;margin:2px auto 0;border-radius:2px"></div></div>`);
      $('go').outerHTML = `<div class="pop" style="margin-top:12px"><div class="big" style="color:${inside ? '#1f9d55' : '#e8452c'}">${inside ? '+' + pts.toLocaleString('en-US') : 'Missed'}</div>
        <p class="msg">The real figure: <b>${SC.esc(SC.IND[k].fmt(v))}${k === 'le' ? ' years' : k === 'im' ? ' per 1,000' : k === 'f' ? ' babies per woman' : ''}</b>. It was ${inside ? 'inside' : 'outside'} your range.${c && c.bonus ? ` Combo bonus +${c.bonus}.` : ''}</p>
        ${near ? ARCADE.nearHtml('Just outside your range.') : ''}
        <p class="src">Source: World Bank WDI, ${SRC(k)}. <a href="https://data.worldbank.org/indicator/${SC.IND[k].code}?locations=${d.i}">See the data</a></p>
        <button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next question'}</button></div>`;
      if (c) ARCADE.fx.good($('pn'), '+' + pts.toLocaleString('en-US'), c); else if (near) ARCADE.fx.near($('pn')); else ARCADE.fx.bad($('pn'));
      $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
    };
  }
  function finish() {
    const t = res.reduce((a, x) => a + x.pts, 0), b = res.reduce((a, x) => a + x.base, 0), hits = res.filter(x => x.inside).length;
    SC.end($('body'), {id: 'bullseye', right: hits, of: N, label: `${hits} of ${N} inside your range`, total: t, max: MAX,
      rank: b >= 3500 ? 'Sharpshooter' : b >= 2200 ? 'Well calibrated' : hits === N ? 'Safe, but too cautious' : hits <= 2 ? 'Overconfident' : 'Getting there',
      head: ['Question', 'Your range', 'Real', 'Points'], rows: res.map(x => [`${x.c}: ${SC.IND[x.k].k}`, `${S[x.k].unit(x.a)} – ${S[x.k].unit(x.b)}`, SC.IND[x.k].fmt(x.v), x.pts]),
      share: res.map(x => !x.inside ? '🟥' : x.pts >= 600 ? '🎯' : '🟨').join(''), again: start});
  }
  start();
};
