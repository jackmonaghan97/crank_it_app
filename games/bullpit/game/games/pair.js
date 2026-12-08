window.BP = window.BP || {}; BP.G = BP.G || {};
BP.G.pair = function (app) {
  let N = 5; const LEG = 10000, $ = id => app.querySelector('#' + id);
  const POOL = BP.CO.filter(c => c.rev !== null && c.mc && c.pl);
  const LG = BP.META.lgrid, LAST = LG.length - 1;
  /* holding periods: one 6-month trade, the rest 1 to 3 years */
  const PER = { '6m': { w: 26, t: '6 months' }, '1y': { w: 52, t: '1 year' }, '2y': { w: 104, t: '2 years' }, '3y': { w: 156, t: '3 years' }, '5y': { w: 260, t: '5 years' } };
  const leg = (c, k) => {
    if (k === '6m') return c.px && c.mv !== null ? { px: c.px, mv: c.mv, dates: BP.META.grid } : null;
    const px = c.pl.slice(LAST - PER[k].w), a = px[0], b = px[px.length - 1];
    return a && b ? { px, mv: (b / a - 1) * 100, dates: LG.slice(LAST - PER[k].w) } : null;
  };
  const usd = v => (v < 0 ? '−' : v > 0 ? '+' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
  app.innerHTML = BP.head('pair', `Two Nasdaq-100 names and a holding period, from six months up to five years. Go <b>long</b> one and <b>short</b> the other, $${LEG.toLocaleString('en-US')} on each side. Your profit is the real gap between their moves over that period.`) + `
  <section class="stage" style="--c:#0c8a5f" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Relative, not absolute</b><p>Both can fall. You only need your long to beat your short.</p></div><div><b>Clues on the card</b><p>Size, growth and margins hint at who the market loved. Over several years, big themes like the AI boom matter more than any one quarter.</p></div><div><b>Score</b><p>Your book is the total profit across ${N} trades. Winning trades in a row multiply your profit, up to ×2 at five. The best possible book is shown at the end.</p></div></div>`;
  let pairs, t, book, best, log, cb;
  function pick() {
    const kinds = BP.shuffle(['6m', '1y', '2y', BP.shuffle(['3y', '5y'])[0], BP.shuffle(['1y', '3y', '5y'])[0]]), out = [], used = new Set();
    for (const k of kinds) {
      const ok = BP.shuffle(POOL).filter(c => !used.has(c.t) && leg(c, k));
      let pair = null;
      for (const a of ok) {
        const la = leg(a, k), b = ok.find(b => b !== a && Math.abs(la.mv - leg(b, k).mv) >= 6 && (b.sector === a.sector || Math.random() < .5));
        if (b) { pair = [a, b]; break; }
      }
      if (!pair) continue; used.add(pair[0].t); used.add(pair[1].t); out.push({ k, a: pair[0], b: pair[1] });
    }
    return out;
  }
  function start() { pairs = pick(); N = pairs.length; t = 0; book = 0; best = 0; log = []; cb = ARCADE.combo(); draw(); }
  const row = (k, v, cl) => `<div class="srow"><span class="k">${k}</span><span class="v mono ${cl || ''}">${v}</span></div>`;
  function card(c) {
    return `<div class="card pop"><div><div class="nm">${BP.esc(c.n)}</div><div class="tk">${BP.esc(c.t)} · ${BP.esc(c.sector)}</div></div>
      ${row('Market cap', BP.money(c.mc))}${row('Revenue', BP.money(c.rev))}${c.gr !== null ? row('Revenue growth', BP.pct(c.gr, 1), BP.cls(c.gr)) : ''}${c.mg !== null ? row('Profit margin', BP.pct(c.mg)) : ''}
      <button class="go" data-l="${c.t}">Long ${BP.esc(c.t)}</button></div>`;
  }
  function draw() {
    const { k, a, b } = pairs[t], d = leg(a, k).dates;
    $('body').innerHTML = `<div class="bar"><span>Trade ${t + 1} of ${N} · ${PER[k].t} hold</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Book ${usd(book)}${cb.tag()}</span></div>
      <p class="ctitle">Hold for ${PER[k].t}: which one do you go long?</p><p class="msg" style="margin:-6px 0 12px;font-size:15px;opacity:.92">${BP.date(d[0])} to ${BP.date(d[d.length - 1])}</p><div class="grid2">${card(a)}${card(b)}</div>
      <p class="msg" style="opacity:.9;font-size:15px">You short the other one.</p>`;
    app.querySelectorAll('[data-l]').forEach(btn => btn.onclick = () => settle(btn.dataset.l === a.t ? a : b, btn.dataset.l === a.t ? b : a));
  }
  function settle(Lc, Sc) {
    const k = pairs[t].k, L = Object.assign({ n: Lc.n, t: Lc.t }, leg(Lc, k)), S = Object.assign({ n: Sc.n, t: Sc.t }, leg(Sc, k));
    const mac = k === '6m' ? [] : BP.macroFor(L.dates).map((m, j) => ({ i: m.i, n: String.fromCharCode(65 + j), t: m.t }));
    const raw = LEG * (L.mv - S.mv) / 100, top = LEG * Math.abs(L.mv - S.mv) / 100;
    const h = raw > 0 ? cb.hit(raw) : (cb.miss(), null), pnl = h ? h.pts : raw, near = raw < 0 && Math.abs(L.mv - S.mv) < 3;
    book += pnl; best += Math.round(top * ARCADE.comboMult(t + 1));   /* the best book wins every trade, so its combo never breaks */
    log.push([`${PER[k].t}: long ${L.t} / short ${S.t}`, BP.pct(L.mv - S.mv, 1), usd(pnl)]);
    $('body').innerHTML = `<div class="bar"><span>Trade ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t + 1)}</div><span class="mono">Book ${usd(book)}</span></div>
      <p class="ctitle">${pnl >= 0 ? `Nice trade, ${usd(pnl)}` : `Ouch, ${usd(pnl)}`}</p>
      <div class="panel">${h && h.bonus ? `<p class="msg" style="margin-top:0">Combo bonus ${usd(h.bonus)}</p>` : ''}${near ? ARCADE.nearHtml(`Only ${Math.abs(L.mv - S.mv).toFixed(1)}% between them.`) : ''}${BP.chart([{ px: S.px, col: '#ff4d5e' }, { px: L.px, col: '#19c37d', w: 4 }], { label: `${L.n} versus ${S.n}, ${PER[k].t}`, dates: L.dates, vlines: mac })}
      <div class="legend"><span><i style="background:#19c37d"></i>Long ${BP.esc(L.n)} <b class="mono">${BP.pct(L.mv, 1)}</b></span><span><i style="background:#ff4d5e"></i>Short ${BP.esc(S.n)} <b class="mono">${BP.pct(S.mv, 1)}</b></span></div>
      ${mac.length ? `<p class="src" style="text-align:left">${mac.map(m => `<b>${m.n}</b> ${BP.esc(m.t)}`).join(' · ')}</p>` : ''}
      <p class="src">Weekly average closing prices, ${BP.date(L.dates[0])} to ${BP.date(L.dates[L.dates.length - 1])}, adjusted for stock splits. Source: SEC fails-to-deliver data.</p>
      <button class="go" id="nx">${t + 1 < N ? 'Next trade' : 'Close the book'}</button></div>`;
    const pn = $('body').querySelector('.panel'); if (h) ARCADE.fx.good(pn, usd(pnl), h); else if (near) ARCADE.fx.near(pn); else ARCADE.fx.bad(pn);
    $('nx').onclick = () => { t++; t < N ? draw() : finish(); }; $('nx').focus();
  }
  function finish() {
    const r = best ? book / best : 0;
    const rank = r >= .8 ? 'Pair-trade legend' : r >= .4 ? 'Solid PM' : r >= 0 ? 'Flat-ish quarter' : 'Margin call';
    BP.end($('body'), { id: 'pair', right: log.filter(l => !l[2].startsWith('−') && l[2] !== '$0').length, of: N, total: Math.round(book), max: Math.round(best), fmt: usd, rank, head: ['Trade', 'Spread', 'P&L'], rows: log, share: log.map(l => l[2].startsWith('−') ? '🟥' : '🟩').join(''), again: start });
  }
  start();
};
