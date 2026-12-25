window.SC = window.SC || {}; SC.G = SC.G || {};
/* Data Duel: five rounds, your country card against the computer's. Also Yearth's daily puzzle (shared/daily.js, id
   'yearth'): SC.duelDaily(n) deals puzzle #n's cards and stats from the date, so everyone gets the same duel. */
SC.duelKit = (() => {
  const K = ['p', 'a', 'le', 'f', 'im', 'g', 'n'], FUN = Object.keys(SC.XIND || {});   /* core stats; extras: obesity, coffee, McDonald's… */
  const DECK = SC.SNAP.filter(d => K.every(k => d[k] !== null));
  const mix = (a, rand) => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const has = (a, b, k) => a[k] !== null && a[k] !== undefined && b[k] !== null && b[k] !== undefined;
  const wins = (a, b, k) => has(a, b, k) && (SC.IND[k].hi ? a[k] > b[k] : a[k] < b[k]);
  const winnable = (a, b) => [...K, ...FUN].some(k => wins(a, b, k));
  /* each round offers 4 stats: 2 of the core ones and 2 extras, shuffled, and only stats both cards have.
     At least one of the four always beats the computer's card, so every round can be won. */
  const offer = (a, b, rand = Math.random) => {
    const core = mix(K.filter(k => has(a, b, k)), rand), fun = mix(FUN.filter(k => has(a, b, k)), rand);
    let pick = [...core.slice(0, 2), ...fun.slice(0, 2)];
    if (pick.length < 4) pick = [...pick, ...core.slice(2, 2 + 4 - pick.length)];
    if (!pick.some(k => wins(a, b, k))) {
      const isCore = k => K.includes(k), w = [...core, ...fun].find(k => wins(a, b, k) && !pick.includes(k));
      if (w) { const slot = pick.findIndex(k => isCore(k) === isCore(w)); pick[slot < 0 ? 0 : slot] = w; }
    }
    return pick;
  };
  /* swap out any computer card your card can't beat on a single stat, with one from the rest of the pile */
  const fix = (you, cpu, spare) => { for (let r = 0; r < you.length; r++) if (!winnable(you[r], cpu[r])) { const j = spare.findIndex(d => winnable(you[r], d)); if (j >= 0) cpu[r] = spare.splice(j, 1)[0]; } };
  return {N: 5, K, FUN, DECK, mix, wins, winnable, offer, fix};
})();
/* puzzle #n: 10 cards dealt like a deck (no country two days running, none back until the deck is used up), the first
   five yours, the rest the computer's. An unwinnable pairing swaps computer cards between today's rounds. */
SC.duelDaily = n => {
  const D = SC.duelKit, N = D.N, pick = ARCADE.deal('duel', n, [{pool: D.DECK.map((_, k) => k), count: 2 * N}])[0].map(k => D.DECK[k]);
  const you = pick.slice(0, N), cpu = pick.slice(N), rand = ARCADE.rng('duel:' + n);
  for (let r = 0; r < N; r++) if (!D.winnable(you[r], cpu[r])) {
    const j = cpu.findIndex((c, q) => q !== r && D.winnable(you[r], c) && D.winnable(you[q], cpu[r]));
    if (j >= 0) [cpu[r], cpu[j]] = [cpu[j], cpu[r]];
  }
  return you.map((d, r) => ({you: d, cpu: cpu[r], keys: D.offer(d, cpu[r], rand)}));
};
/* yesterday's duels: the stat that won each one by the most */
SC.duelYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const items = SC.duelDaily(y.n).map(({you, cpu, keys}) => {
    const ratio = k => Math.max(you[k], cpu[k]) / Math.max(Math.min(you[k], cpu[k]), 1e-9);
    const best = keys.filter(k => SC.duelKit.wins(you, cpu, k)).sort((a, b) => ratio(b) - ratio(a))[0];
    if (!best) return `${you.c} v ${cpu.c}: no winning stat`;
    const m = SC.IND[best];
    return `${you.c} v ${cpu.c}: ${m.k} (${m.fmt(you[best])} v ${m.fmt(cpu[best])})`;
  });
  return {n: y.n, items};
};
/* each round: pick a stat, then "No bet" or "Bet double". A win pays 125, or 250 with a bet (streaks multiply it); a
   loss costs nothing, or 100 with a bet; a tie nothing. The final score never goes below 0. */
SC.duelBets = [{id: 'none', t: 'No bet', win: 125, lose: 0}, {id: 'double', t: 'Bet double', win: 250, lose: 100}];
SC.G.duel = function (app, opt) {
  const D = SC.duelKit, N = D.N, BETS = SC.duelBets, TOP = BETS[1].win, $ = id => app.querySelector('#' + id);
  const lowerWins = k => !SC.IND[k].hi;
  const srcOf = k => SC.IND[k].src ? `${SC.IND[k].src}, ${SC.IND[k].y}` : `World Bank WDI, ${k === 'a' ? 'AG.SRF.TOTL.K2' : SC.IND[k].code}, ${SC.SNAP_YEAR}`;
  app.innerHTML = SC.head('duel', `Pick a stat from your card, then choose <b>no bet</b> or <b>bet double</b>. Higher wins, except <b>infant deaths</b>.`) + `
  <section class="stage" style="--c:#0076cc" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Know your card</b><p>Small rich countries win on income, lose on size.</p></div><div><b>You always pick</b><p>Play the stat where your card is strongest.</p></div><div><b>Score</b><p>No bet: win +125, lose nothing. Bet double: win +250, lose −100. Streaks multiply wins.</p></div></div>`;
  if (SC.best('duel') > ARCADE.comboMax(TOP, N)) SC.store.set('sc_best_duel', null);   /* a best from the old eight-round game can't be beaten in five */
  let daily, rounds, you, cpu, t, won, lost, log, cb, total, keys, stat, bet;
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
  /* cards are styled in index.html (.dgrid, .dcard): on phones the computer's card is a narrow column to the right of yours */
  function card(d, o) {
    if (o.hidden) return `<div class="dcard cpu dback"><div><div class="q">?</div><div class="who">Opponent's card</div>${o.from && SC.continent(o.from) ? `<div class="hint">A country in ${SC.continent(o.from)}</div>` : ''}${o.k ? `<div class="plays">Plays: ${SC.IND[o.k].k}</div>` : ''}</div></div>`;
    return `<div class="dcard${o.cpu ? ' cpu' : ''}${o.res ? ' ' + o.res : ''}">
      <div class="dhead"><b>${SC.flag(d.i, 26)} ${SC.esc(d.c)}</b><span>${o.who}</span></div>
      ${(o.keys || keys).map(k => {
        const m = SC.IND[k], cl = o.k === k ? ' on' : '', inner = `<span class="k">${m.k}${lowerWins(k) ? ' <i>(lower wins)</i>' : ''}</span><b class="v">${SC.esc(m.fmt(d[k]))}</b>`;
        return o.click ? `<button data-k="${k}" class="drow">${inner}</button>` : `<div class="drow${cl}">${inner}</div>`;
      }).join('')}
      <div class="lang">Official language: ${SC.esc(SC.FACT[d.i].l)}</div></div>`;
  }
  function frame(left, right, below, title) {
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N}</span><span class="dots">${SC.dots(N, t)}</span><span>You ${won} · Opponent ${lost}${cb.tag()}</span></div>
      <h2 class="ctitle" style="font-size:clamp(24px,4vw,34px)">${title || 'Pick a stat'}</h2>
      <div class="dgrid">${left}${right}</div>${below || ''}`;
  }
  function render() {
    keys = daily ? rounds[t].keys : D.offer(you[t], cpu[t]); stat = null; bet = null;
    draw();
  }
  /* pick a stat (you can change it until the reveal), then no bet or bet double, then reveal */
  function draw() {
    frame(card(you[t], {who: 'Your card', click: true}), card(null, {hidden: true, from: cpu[t].i}),
      stat ? `<p class="betq">You picked <b>${SC.esc(SC.IND[stat].k.toLowerCase())}</b>. Bet double on it?</p>
      <div class="size" role="group" aria-label="Your bet">${BETS.map((b, n) => `<button data-s="${n}" class="${bet === b ? 'on' : ''}" aria-pressed="${bet === b}">${b.t}<small>Win +${b.win}, lose ${b.lose ? '−' : ''}${b.lose}</small></button>`).join('')}</div>
      <button class="go" id="rev" ${bet ? '' : 'disabled'}>Reveal</button>` : '', stat ? 'Bet double or no bet?' : 'Pick a stat');
    $('body').querySelectorAll('[data-k]').forEach(b => { if (b.dataset.k === stat) b.classList.add('on'); b.onclick = () => { stat = b.dataset.k; draw(); }; });
    $('body').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { bet = BETS[b.dataset.s]; draw(); });
    const r = $('rev'); if (r) { r.onclick = () => play(stat, bet); if (bet) r.focus({preventScroll: true}); }
  }
  function play(k, bet) {
    const a = you[t][k], b = cpu[t][k], w = a === b ? 'tie' : beats(k, a, b) ? 'win' : 'lose';
    if (w === 'win') won++; if (w === 'lose') lost++;
    const h = w === 'win' ? cb.hit(bet.win) : w === 'lose' ? (cb.miss(), null) : null, pts = h ? h.pts : w === 'lose' ? -bet.lose : 0; total += pts;
    const gap = Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9), near = w === 'lose' && gap < 0.1;
    log.push({you: you[t].c, cpu: cpu[t].c, k, w, bet: bet.id, pts});
    if (daily) ARCADE.daily.save('yearth', {res: {log}});
    frame(card(you[t], {who: 'Your card', k, res: w}), card(cpu[t], {who: "Opponent's card", cpu: true, k, res: w === 'win' ? 'lose' : w === 'lose' ? 'win' : 'tie'}),
      `<div class="panel pop"><div class="big" style="color:${w === 'win' ? '#1f9d55' : w === 'lose' ? '#e8452c' : '#5d6078'}">${w === 'win' ? `You win! +${h.pts}` : w === 'lose' ? `Opponent wins${pts ? `, ${pts}` : ''}` : 'Tie'}</div>${near ? ARCADE.nearHtml(`Lost by just ${Math.max(1, Math.round(gap * 100))}%.`) : ''}
      <p class="msg">${SC.IND[k].k}: ${SC.esc(you[t].c)} ${SC.esc(SC.IND[k].fmt(a))} vs ${SC.esc(cpu[t].c)} ${SC.esc(SC.IND[k].fmt(b))}</p>
      <p class="src">Source: ${SC.esc(srcOf(k))}.</p><button class="go" id="nx">${t === N - 1 ? 'See the result' : 'Next card'}</button></div>`, 'Showdown');
    const pn = $('body').querySelector('.panel'); if (h) ARCADE.fx.good(pn, '+' + h.pts, h); else if (near) ARCADE.fx.near(pn); else if (w === 'lose') ARCADE.fx.bad(pn);
    $('nx').onclick = () => { t++; t >= N ? finish() : render(); }; $('nx').focus();
  }
  function finish(revisit) {
    const of = Math.max(N, log.length);   /* longer than N only for a daily saved while the game still had eight rounds */
    const grid = log.map(x => x.w === 'win' ? '🟩' : x.w === 'lose' ? '🟥' : '⬜').join('');
    SC.end($('body'), {id: 'duel', right: won, of, mode: 'match', result: won > lost ? 'win' : won === lost ? 'draw' : 'lose', label: (daily ? `Daily puzzle · ` : '') + `You ${won} · Opponent ${lost}`, total: Math.max(0, total), max: ARCADE.comboMax(TOP, of),
      rank: won > lost ? (won >= 4 ? 'Card shark' : 'Victory!') : won === lost ? 'A draw' : 'Your opponent wins this time',
      head: ['Your card', 'Stat', 'Opponent', 'Bet', 'Result'], rows: log.map(x => [x.you, SC.IND[x.k].k, x.cpu, x.bet === 'double' ? 'Double' : x.bet > 1 ? x.bet + 'x' : 'No bet', x.w === 'win' ? 'Won +' + x.pts : x.w === 'lose' ? x.pts ? 'Lost ' + x.pts : 'Lost' : 'Tie']),
      share: grid, again: () => start(false),
      daily: daily ? {id: 'yearth', grid, revisit, yesterday: SC.duelYesterday()} : null});
  }
  start(!!(opt && opt.daily));
};
