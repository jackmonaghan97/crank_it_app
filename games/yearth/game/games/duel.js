window.SC = window.SC || {}; SC.G = SC.G || {};
SC.G.duel = function (app) {
  const N = 8, K = ['p', 'a', 'le', 'f', 'im', 'g', 'n'], $ = id => app.querySelector('#' + id);
  const FUN = Object.keys(SC.XIND || {});                     /* the extra stats: obesity, coffee, McDonald's… */
  const DECK = SC.SNAP.filter(d => K.every(k => d[k] !== null));
  /* each round offers 5 stats: 3 of the core ones and 2 extras, shuffled, and only stats both cards have.
     At least one of the five always beats the computer's card, so every round can be won. */
  const has = (a, b, k) => a[k] !== null && a[k] !== undefined && b[k] !== null && b[k] !== undefined;
  const wins = (a, b, k) => has(a, b, k) && (SC.IND[k].hi ? a[k] > b[k] : a[k] < b[k]);
  const winnable = (a, b) => [...K, ...FUN].some(k => wins(a, b, k));
  const offer = (a, b) => {
    const core = SC.shuffle(K.filter(k => has(a, b, k))), fun = SC.shuffle(FUN.filter(k => has(a, b, k)));
    let pick = [...core.slice(0, 3), ...fun.slice(0, 2)];
    if (pick.length < 5) pick = [...pick, ...core.slice(3, 3 + 5 - pick.length)];
    if (!pick.some(k => wins(a, b, k))) {
      const isCore = k => K.includes(k), w = [...core, ...fun].find(k => wins(a, b, k) && !pick.includes(k));
      if (w) { const slot = pick.findIndex(k => isCore(k) === isCore(w)); pick[slot < 0 ? 0 : slot] = w; }
    }
    return pick;
  };
  const lowerWins = k => !SC.IND[k].hi;
  const srcOf = k => SC.IND[k].src ? `${SC.IND[k].src}, ${SC.IND[k].y}` : `World Bank WDI, ${k === 'a' ? 'AG.SRF.TOTL.K2' : SC.IND[k].code}, ${SC.SNAP_YEAR}`;
  app.innerHTML = SC.head('duel', `You and the computer each get ${N} country cards. Every round your card shows five statistics, a different mix each time. Pick one, and the better number wins the round. Higher wins, except <b>infant deaths</b>, where lower wins.`) + `
  <section class="stage" style="--c:#e8452c" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Know your card</b><p>A small rich country beats giants on income, but loses on population and area.</p></div><div><b>You always pick</b><p>You choose the stat every round, so play the one where your card is strongest compared with the whole deck.</p></div><div><b>Score</b><p>125 points per round won, ${N} rounds. Rounds won in a row multiply your points, up to ×2 at five. Ties score nothing and keep your combo.</p></div></div>`;
  let you, cpu, t, won, lost, log, cb, total, keys;
  const beats = (k, a, b) => SC.IND[k].hi ? a > b : a < b;
  function start() { const s = SC.shuffle(DECK); you = s.slice(0, N); cpu = s.slice(N, 2 * N); t = 0; won = 0; lost = 0; log = []; cb = ARCADE.combo(); total = 0;
    /* swap out any computer card your card can't beat on a single stat */
    const spare = s.slice(2 * N);
    for (let r = 0; r < N; r++) if (!winnable(you[r], cpu[r])) { const j = spare.findIndex(d => winnable(you[r], d)); if (j >= 0) cpu[r] = spare.splice(j, 1)[0]; }
    render(); }
  function card(d, o) {
    if (o.hidden) return `<div style="background:#14110f;color:#fff;border-radius:18px;padding:16px;min-height:clamp(180px,32vh,420px);display:grid;place-items:center;text-align:center"><div><div style="font:800 64px/1 Montserrat,sans-serif;color:#ffc629">?</div><div style="margin-top:8px;opacity:.85">Computer's card</div>${o.from && SC.continent(o.from) ? `<div style="margin-top:10px;font:700 18px/1.2 Montserrat,sans-serif">A country in ${SC.continent(o.from)}</div>` : ''}${o.k ? `<div style="margin-top:12px;background:#ffc629;color:#14110f;border-radius:999px;padding:4px 14px;font-weight:700">Plays: ${SC.IND[o.k].k}</div>` : ''}</div></div>`;
    const bg = o.res === 'win' ? '#1f9d55' : o.res === 'lose' ? '#5d6078' : '#14110f';
    return `<div style="background:#fff;color:#14110f;border-radius:18px;padding:12px 14px;border:4px solid ${o.res ? bg : '#fff'}">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 8px"><b style="font:800 21px/1.15 Montserrat,sans-serif;overflow-wrap:anywhere">${SC.flag(d.i, 26)} ${SC.esc(d.c)}</b><span style="font-size:13px;color:#5d6078;white-space:nowrap">${o.who}</span></div>
      ${(o.keys || keys).map(k => {
        const m = SC.IND[k], hl = o.k === k, inner = `<span style="color:#5d6078;font-size:14px">${m.k}${lowerWins(k) ? ' <i style="font-style:normal;font-size:12px">(lower wins)</i>' : ''}</span><b style="font-variant-numeric:tabular-nums;text-align:right;overflow-wrap:anywhere">${SC.esc(m.fmt(d[k]))}</b>`;
        const st = `display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:2px 8px;width:100%;min-height:44px;padding:6px 10px;margin-top:4px;border-radius:10px;text-align:left;border:0;background:${hl ? (o.res === 'win' ? '#dff5e8' : o.res === 'lose' ? '#eceef5' : '#fff1c2') : '#f6f6f8'}`;
        return o.click ? `<button data-k="${k}" style="${st};cursor:pointer;color:#14110f">${inner}</button>` : `<div style="${st}">${inner}</div>`;
      }).join('')}
      <div style="margin-top:8px;font-size:13px;color:#5d6078;line-height:1.4">Drives on the ${SC.FACT[d.i].d === 'L' ? 'left' : 'right'} · ${SC.esc(SC.FACT[d.i].l)}</div></div>`;
  }
  function frame(left, right, below, title) {
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N}</span><span class="dots">${SC.dots(N, t)}</span><span>You ${won} · Computer ${lost}${cb.tag()}</span></div>
      <h2 class="ctitle" style="font-size:clamp(24px,4vw,34px)">${title || 'Pick a stat'}</h2>
      <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${left}${right}</div>${below || ''}`;
  }
  function render() {
    keys = offer(you[t], cpu[t]);
    frame(card(you[t], {who: 'Your card', click: true}), card(null, {hidden: true, from: cpu[t].i}));
    $('body').querySelectorAll('[data-k]').forEach(b => b.onclick = () => play(b.dataset.k));
  }
  function play(k) {
    const a = you[t][k], b = cpu[t][k], w = a === b ? 'tie' : beats(k, a, b) ? 'win' : 'lose';
    if (w === 'win') won++; if (w === 'lose') lost++;
    const h = w === 'win' ? cb.hit(125) : w === 'lose' ? (cb.miss(), null) : null; if (h) total += h.pts;
    const gap = Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9), near = w === 'lose' && gap < 0.1;
    log.push({you: you[t].c, cpu: cpu[t].c, k, w, pts: h ? h.pts : 0});
    frame(card(you[t], {who: 'Your card', k, res: w}), card(cpu[t], {who: "Computer's card", k, res: w === 'win' ? 'lose' : w === 'lose' ? 'win' : 'tie'}),
      `<div class="panel pop"><div class="big" style="color:${w === 'win' ? '#1f9d55' : w === 'lose' ? '#e8452c' : '#5d6078'}">${w === 'win' ? `You win! +${h.pts}` : w === 'lose' ? 'Computer wins' : 'Tie'}</div>${near ? ARCADE.nearHtml(`Lost by just ${Math.max(1, Math.round(gap * 100))}%.`) : ''}
      <p class="msg">${SC.IND[k].k}: ${SC.esc(you[t].c)} ${SC.esc(SC.IND[k].fmt(a))} vs ${SC.esc(cpu[t].c)} ${SC.esc(SC.IND[k].fmt(b))}</p>
      <p class="src">Source: ${SC.esc(srcOf(k))}.</p><button class="go" id="nx">${t === N - 1 ? 'See the result' : 'Next card'}</button></div>`, 'Showdown');
    const pn = $('body').querySelector('.panel'); if (h) ARCADE.fx.good(pn, '+' + h.pts, h); else if (near) ARCADE.fx.near(pn); else if (w === 'lose') ARCADE.fx.bad(pn);
    $('nx').onclick = () => { t++; t >= N ? finish() : render(); }; $('nx').focus();
  }
  function finish() {
    SC.end($('body'), {id: 'duel', right: won, of: N, mode: 'match', result: won > lost ? 'win' : won === lost ? 'draw' : 'lose', label: `You ${won} · Computer ${lost}`, total, max: ARCADE.comboMax(125, N),
      rank: won > lost ? (won >= 6 ? 'Card shark' : 'Victory!') : won === lost ? 'A draw' : 'The computer wins this time',
      head: ['Your card', 'Stat', 'Computer', 'Result'], rows: log.map(x => [x.you, SC.IND[x.k].k, x.cpu, x.w === 'win' ? 'Won +' + x.pts : x.w === 'lose' ? 'Lost' : 'Tie']),
      share: log.map(x => x.w === 'win' ? '🟩' : x.w === 'lose' ? '🟥' : '⬜').join(''), again: start});
  }
  start();
};
