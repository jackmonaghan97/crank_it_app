window.SC = window.SC || {}; SC.G = SC.G || {};
/* Data Duel: eight rounds, your country card against the computer's. Also Yearth's daily puzzle (shared/daily.js, id
   'yearth'): SC.duelDaily(n) deals puzzle #n's cards and stats from the date, so everyone gets the same duel. */
SC.duelKit = (() => {
  const K = ['p', 'a', 'le', 'f', 'im', 'g', 'n'], FUN = Object.keys(SC.XIND || {});   /* core stats; extras: obesity, coffee, McDonald's… */
  const DECK = SC.SNAP.filter(d => K.every(k => d[k] !== null));
  const mix = (a, rand) => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const has = (a, b, k) => a[k] !== null && a[k] !== undefined && b[k] !== null && b[k] !== undefined;
  const wins = (a, b, k) => has(a, b, k) && (SC.IND[k].hi ? a[k] > b[k] : a[k] < b[k]);
  const winnable = (a, b) => [...K, ...FUN].some(k => wins(a, b, k));
  /* each round offers 5 stats: 3 of the core ones and 2 extras, shuffled, and only stats both cards have.
     At least one of the five always beats the computer's card, so every round can be won. */
  const offer = (a, b, rand = Math.random) => {
    const core = mix(K.filter(k => has(a, b, k)), rand), fun = mix(FUN.filter(k => has(a, b, k)), rand);
    let pick = [...core.slice(0, 3), ...fun.slice(0, 2)];
    if (pick.length < 5) pick = [...pick, ...core.slice(3, 3 + 5 - pick.length)];
    if (!pick.some(k => wins(a, b, k))) {
      const isCore = k => K.includes(k), w = [...core, ...fun].find(k => wins(a, b, k) && !pick.includes(k));
      if (w) { const slot = pick.findIndex(k => isCore(k) === isCore(w)); pick[slot < 0 ? 0 : slot] = w; }
    }
    return pick;
  };
  /* swap out any computer card your card can't beat on a single stat, with one from the rest of the pile */
  const fix = (you, cpu, spare) => { for (let r = 0; r < you.length; r++) if (!winnable(you[r], cpu[r])) { const j = spare.findIndex(d => winnable(you[r], d)); if (j >= 0) cpu[r] = spare.splice(j, 1)[0]; } };
  return {N: 8, K, FUN, DECK, mix, wins, winnable, offer, fix};
})();
/* puzzle #n: 16 cards dealt like a deck (no country two days running, none back until the deck is used up), the first
   eight yours, the rest the computer's. An unwinnable pairing swaps computer cards between today's rounds. */
SC.duelDaily = n => {
  const D = SC.duelKit, N = D.N, pick = ARCADE.deal('duel', n, [{pool: D.DECK.map((_, k) => k), count: 2 * N}])[0].map(k => D.DECK[k]);
  const you = pick.slice(0, N), cpu = pick.slice(N), rand = ARCADE.rng('duel:' + n);
  for (let r = 0; r < N; r++) if (!D.winnable(you[r], cpu[r])) {
    const j = cpu.findIndex((c, q) => q !== r && D.winnable(you[r], c) && D.winnable(you[q], cpu[r]));
    if (j >= 0) [cpu[r], cpu[j]] = [cpu[j], cpu[r]];
  }
  return you.map((d, r) => ({you: d, cpu: cpu[r], keys: D.offer(d, cpu[r], rand)}));
};
/* yesterday's duels: the stat that won each one by the most, and one fun fact */
SC.duelYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const rand = ARCADE.rng('fact' + y.key), facts = [];
  const items = SC.duelDaily(y.n).map(({you, cpu, keys}) => {
    const ratio = k => Math.max(you[k], cpu[k]) / Math.max(Math.min(you[k], cpu[k]), 1e-9);
    const best = keys.filter(k => SC.duelKit.wins(you, cpu, k)).sort((a, b) => ratio(b) - ratio(a))[0];
    if (!best) return `${you.c} v ${cpu.c}: no winning stat`;
    const m = SC.IND[best], r = ratio(best), hi = you[best] >= cpu[best] ? you : cpu, lo = hi === you ? cpu : you;
    if (r >= 3 && isFinite(r)) facts.push(`${m.k}: ${hi.c} has ${r >= 10 ? Math.round(r).toLocaleString('en-US') : r.toFixed(1)} times the figure of ${lo.c} (${m.fmt(hi[best])} v ${m.fmt(lo[best])}).`);
    return `${you.c} v ${cpu.c}: ${m.k} (${m.fmt(you[best])} v ${m.fmt(cpu[best])})`;
  });
  return {n: y.n, items, fact: facts.length ? facts[Math.floor(rand() * facts.length)] : ''};
};
SC.G.duel = function (app, opt) {
  const D = SC.duelKit, N = D.N, $ = id => app.querySelector('#' + id);
  const lowerWins = k => !SC.IND[k].hi;
  const srcOf = k => SC.IND[k].src ? `${SC.IND[k].src}, ${SC.IND[k].y}` : `World Bank WDI, ${k === 'a' ? 'AG.SRF.TOTL.K2' : SC.IND[k].code}, ${SC.SNAP_YEAR}`;
  app.innerHTML = SC.head('duel', `Pick a stat from your card. Higher wins, except <b>infant deaths</b>.`) + `
  <section class="stage" style="--c:#e8452c" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Know your card</b><p>Small rich countries win on income, lose on size.</p></div><div><b>You always pick</b><p>Play the stat where your card is strongest.</p></div><div><b>Score</b><p>125 per round won. Streaks multiply it.</p></div></div>`;
  let daily, rounds, you, cpu, t, won, lost, log, cb, total, keys;
  const beats = (k, a, b) => SC.IND[k].hi ? a > b : a < b;
  function start(isDaily) {
    daily = isDaily === true; t = 0; won = 0; lost = 0; log = []; total = 0;
    if (daily) {
      rounds = SC.duelDaily(ARCADE.day().n); you = rounds.map(x => x.you); cpu = rounds.map(x => x.cpu);
      /* today's saved answers (a save from another Yearth daily, before Data Duel took over, has no log: start fresh) */
      const saved = ARCADE.daily.load('yearth'), res = saved && saved.res;
      if (res && Array.isArray(res.log)) {
        log = res.log; t = log.length; won = log.filter(x => x.w === 'win').length; lost = log.filter(x => x.w === 'lose').length; total = log.reduce((s, x) => s + x.pts, 0);
        if (saved.done || t >= N) { cb = ARCADE.combo(); finish(true); return; }
      }
    } else {
      const s = SC.shuffle(D.DECK); rounds = null; you = s.slice(0, N); cpu = s.slice(N, 2 * N); D.fix(you, cpu, s.slice(2 * N));
    }
    cb = ARCADE.combo(log.filter(x => x.w !== 'tie').map(x => x.w === 'win'));
    render();
  }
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
      <div style="margin-top:8px;font-size:13px;color:#5d6078;line-height:1.4">Official language: ${SC.esc(SC.FACT[d.i].l)}</div></div>`;
  }
  function frame(left, right, below, title) {
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N}</span><span class="dots">${SC.dots(N, t)}</span><span>You ${won} · Computer ${lost}${cb.tag()}</span></div>
      <h2 class="ctitle" style="font-size:clamp(24px,4vw,34px)">${title || 'Pick a stat'}</h2>
      <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${left}${right}</div>${below || ''}`;
  }
  function render() {
    keys = daily ? rounds[t].keys : D.offer(you[t], cpu[t]);
    frame(card(you[t], {who: 'Your card', click: true}), card(null, {hidden: true, from: cpu[t].i}));
    $('body').querySelectorAll('[data-k]').forEach(b => b.onclick = () => play(b.dataset.k));
  }
  function play(k) {
    const a = you[t][k], b = cpu[t][k], w = a === b ? 'tie' : beats(k, a, b) ? 'win' : 'lose';
    if (w === 'win') won++; if (w === 'lose') lost++;
    const h = w === 'win' ? cb.hit(125) : w === 'lose' ? (cb.miss(), null) : null; if (h) total += h.pts;
    const gap = Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9), near = w === 'lose' && gap < 0.1;
    log.push({you: you[t].c, cpu: cpu[t].c, k, w, pts: h ? h.pts : 0});
    if (daily) ARCADE.daily.save('yearth', {res: {log}});
    frame(card(you[t], {who: 'Your card', k, res: w}), card(cpu[t], {who: "Computer's card", k, res: w === 'win' ? 'lose' : w === 'lose' ? 'win' : 'tie'}),
      `<div class="panel pop"><div class="big" style="color:${w === 'win' ? '#1f9d55' : w === 'lose' ? '#e8452c' : '#5d6078'}">${w === 'win' ? `You win! +${h.pts}` : w === 'lose' ? 'Computer wins' : 'Tie'}</div>${near ? ARCADE.nearHtml(`Lost by just ${Math.max(1, Math.round(gap * 100))}%.`) : ''}
      <p class="msg">${SC.IND[k].k}: ${SC.esc(you[t].c)} ${SC.esc(SC.IND[k].fmt(a))} vs ${SC.esc(cpu[t].c)} ${SC.esc(SC.IND[k].fmt(b))}</p>
      <p class="src">Source: ${SC.esc(srcOf(k))}.</p><button class="go" id="nx">${t === N - 1 ? 'See the result' : 'Next card'}</button></div>`, 'Showdown');
    const pn = $('body').querySelector('.panel'); if (h) ARCADE.fx.good(pn, '+' + h.pts, h); else if (near) ARCADE.fx.near(pn); else if (w === 'lose') ARCADE.fx.bad(pn);
    $('nx').onclick = () => { t++; t >= N ? finish() : render(); }; $('nx').focus();
  }
  function finish(revisit) {
    const grid = log.map(x => x.w === 'win' ? '🟩' : x.w === 'lose' ? '🟥' : '⬜').join('');
    SC.end($('body'), {id: 'duel', right: won, of: N, mode: 'match', result: won > lost ? 'win' : won === lost ? 'draw' : 'lose', label: (daily ? `Daily puzzle #${ARCADE.day().n} · ` : '') + `You ${won} · Computer ${lost}`, total, max: ARCADE.comboMax(125, N),
      rank: won > lost ? (won >= 6 ? 'Card shark' : 'Victory!') : won === lost ? 'A draw' : 'The computer wins this time',
      head: ['Your card', 'Stat', 'Computer', 'Result'], rows: log.map(x => [x.you, SC.IND[x.k].k, x.cpu, x.w === 'win' ? 'Won +' + x.pts : x.w === 'lose' ? 'Lost' : 'Tie']),
      share: grid, again: () => start(false),
      daily: daily ? {id: 'yearth', grid, revisit, yesterday: SC.duelYesterday()} : null});
  }
  start(!!(opt && opt.daily));
};
