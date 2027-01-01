window.BP = window.BP || {}; BP.G = BP.G || {};
/* Stock Duel: eight rounds, your company card against the computer's, with "No bet" or "Bet double" before each reveal.
   Also Stock Jock's daily puzzle (shared/daily.js, id 'stockjock'): BP.duelDaily(n) deals puzzle #n's cards and stats from the
   date, so everyone gets the same duel, and every round has at least one stat that wins. */
BP.duelKit = () => {
  const N = 8, K = ['mv', 'mc', 'rev', 'mg', 'gr', 'dd'];
  /* in ticker order, so a date seed deals the same companies for everyone */
  const DECK = BP.CO.filter(c => K.every(k => c[k] !== null && c[k] !== undefined)).sort((a, b) => a.t < b.t ? -1 : 1);
  const HI = { mv: 1, mc: 1, rev: 1, mg: 1, gr: 1, dd: 0 };   /* as BP.ST in index.html: worst drop, smaller wins */
  const wins = (a, b, k) => HI[k] ? a[k] > b[k] : a[k] < b[k];
  const winnable = (a, b) => K.some(k => wins(a, b, k));
  /* each round offers 4 of the 6 stats, in the usual card order; at least one wins if the pairing can be won at all */
  const offer = (a, b, rand = Math.random) => {
    const mix = K.map(k => ({ k, r: rand() })).sort((x, y) => x.r - y.r).map(x => x.k), pick = mix.slice(0, 4);
    if (!pick.some(k => wins(a, b, k))) pick[3] = mix.find(k => wins(a, b, k)) || pick[3];
    return K.filter(k => pick.includes(k));
  };
  /* free play: swap out any computer card your card can't beat on a single stat, with one from the rest of the pile */
  const fix = (you, cpu, spare) => { for (let r = 0; r < you.length; r++) if (!winnable(you[r], cpu[r])) { const j = spare.findIndex(c => winnable(you[r], c)); if (j >= 0) cpu[r] = spare.splice(j, 1)[0]; } };
  return { N, DECK, wins, winnable, offer, fix };
};
/* puzzle #n: 16 companies dealt like a deck (none two days running, none back until the deck is used up), the first
   eight yours, the rest the computer's. A pairing your card can't win on any stat swaps computer cards between rounds. */
BP.duelDaily = n => {
  const D = BP.duelKit(), N = D.N, pick = ARCADE.deal('stockduel', n, [{ pool: D.DECK, count: 2 * N }])[0];
  const you = pick.slice(0, N), cpu = pick.slice(N), rand = ARCADE.rng('stockduel:' + n);
  for (let r = 0; r < N; r++) if (!D.winnable(you[r], cpu[r])) {
    const j = cpu.findIndex((c, q) => q !== r && D.winnable(you[r], c) && D.winnable(you[q], cpu[r]));
    if (j >= 0) { [cpu[r], cpu[j]] = [cpu[j], cpu[r]]; continue; }
    /* no computer card fits: try swapping your own cards between rounds */
    const m = you.findIndex((c, q) => q !== r && D.winnable(c, cpu[r]) && D.winnable(you[r], cpu[q]));
    if (m >= 0) { [you[r], you[m]] = [you[m], you[r]]; continue; }
    /* still stuck (the computer's card beats yours on every stat): swap the two cards in this round, so it's winnable */
    [you[r], cpu[r]] = [cpu[r], you[r]];
  }
  return you.map((c, r) => ({ you: c, cpu: cpu[r], keys: D.offer(c, cpu[r], rand) }));
};
/* yesterday's duels: the stat that won each one by the most */
BP.duelYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const D = BP.duelKit();
  const items = BP.duelDaily(y.n).map(({ you, cpu, keys }) => {
    const gap = k => Math.abs(you[k] - cpu[k]) / Math.max(Math.abs(you[k]), Math.abs(cpu[k]), 1e-9);
    const best = keys.filter(k => D.wins(you, cpu, k)).sort((a, b) => gap(b) - gap(a))[0];
    if (!best) return `${you.t} v ${cpu.t}: no winning stat`;
    return `${you.t} v ${cpu.t}: ${BP.ST[best].k} (${BP.ST[best].f(you[best])} v ${BP.ST[best].f(cpu[best])})`;
  });
  return { n: y.n, items };
};
/* a win pays 100, or 200 with a bet (streaks multiply it); a loss costs nothing, or 100 with a bet; a tie nothing */
BP.duelBets = [{ t: 'No bet', win: 100, lose: 0 }, { t: 'Bet double', win: 200, lose: 100 }];
BP.G.duel = function (app, opt) {
  const D = BP.duelKit(), N = D.N, DECK = D.DECK, BETS = BP.duelBets, $ = id => app.querySelector('#' + id);
  app.innerHTML = BP.head('duel', `Pick your best stat, then choose <b>no bet</b> or <b>bet double</b>. Higher wins, except <b>worst drop</b>.`) + `
  <section class="stage" style="--c:#005e4a" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Read your card</b><p>Giants can lose on growth, small stocks on margin.</p></div><div><b>You always pick</b><p>Play the stat where your card is strongest.</p></div><div><b>Score</b><p>No bet: win +100, lose nothing. Bet double: win +200, lose −100. Streaks multiply wins.</p></div></div>`;
  const MAX = ARCADE.comboMax(BETS[1].win, N);
  if (BP.best('duel') > MAX) BP.store.set('bp_best_duel', null);   /* a best from the old 3x bets can't be beaten now */
  /* a saved round's result: 'w', 'l' or 't' (rounds saved before "No bet" existed only have points) */
  const resOf = r => r[4] || (+r[3] > 0 ? 'w' : +r[3] < 0 ? 'l' : 't');
  let daily, rounds, you, cpu, t, score, log, keys, stat, bet, cb;
  const beats = (k, a, b) => BP.ST[k].hi ? a > b : a < b;
  function start(isDaily) {
    daily = isDaily === true; t = 0; score = 0; log = [];
    if (daily) {
      rounds = BP.duelDaily(ARCADE.day().n); you = rounds.map(x => x.you); cpu = rounds.map(x => x.cpu);
      /* today's saved rounds (a save from Ghost Chart, the daily before Stock Duel, has no log: start fresh) */
      const saved = ARCADE.daily.load('stockjock'), res = saved && saved.res;
      if (res && Array.isArray(res.log)) {
        log = res.log; t = log.length; score = log.reduce((s, r) => s + +r[3], 0);
        if (saved.done || t >= N) { finish(true); return; }
      }
    } else { const s = BP.shuffle(DECK); you = s.slice(0, N); cpu = s.slice(N, 2 * N); D.fix(you, cpu, s.slice(2 * N)); }
    cb = ARCADE.combo(log.map(resOf).filter(x => x !== 't').map(x => x === 'w'));
    round();
  }
  function card(c, o) {
    if (o.hidden) return `<div class="card cpu back"><div><div class="bt">Opponent's card</div><div class="bh">Hint: industry</div><div class="bs">${BP.esc(c.sector)}</div><div class="bn">Company and numbers stay face down until the reveal</div></div></div>`;
    return `<div class="card${o.cpu ? ' cpu' : ''}${o.anim ? ' pop' : ''}"><div><div class="nm">${BP.esc(c.n)}</div><div class="tk">${BP.esc(c.t)} · ${BP.esc(c.sector)}</div></div>
      ${keys.map(k => {
        const cl = o.res && k === stat ? (o.res === 'w' ? 'win' : o.res === 'l' ? 'lose' : 'pick') : (!o.res && k === stat ? 'pick' : '');
        const v = BP.ST[k].f(c[k]), vc = (k === 'mv' || k === 'gr') ? BP.cls(c[k]) : '';
        return o.pick ? `<button class="srow ${cl}" data-k="${k}"><span class="k">${BP.ST[k].k}</span><span class="v mono ${vc}">${v}</span></button>`
          : `<div class="srow ${cl}"><span class="k">${BP.ST[k].k}</span><span class="v mono ${vc}">${v}</span></div>`;
      }).join('')}</div>`;
  }
  function round() {
    keys = daily ? rounds[t].keys : D.offer(you[t], cpu[t]); stat = null; bet = null;
    draw();
  }
  function draw() {
    const mine = you[t];
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N} · Your pick</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Score ${score}${cb.tag()}</span></div>
      <p class="ctitle">${stat ? 'Bet double or no bet?' : 'Pick your strongest stat'}</p>
      <div class="grid2 duel">${card(mine, { pick: !bet, anim: !stat })}${card(cpu[t], { hidden: 1 })}</div>
      ${stat ? `<div class="size" role="group" aria-label="Your bet">${BETS.map((b, n) => `<button data-s="${n}" class="${bet === b ? 'on' : ''}" aria-pressed="${bet === b}">${b.t}<small>Win +${b.win}, lose ${b.lose ? '−' : ''}${b.lose}</small></button>`).join('')}</div>
      <button class="go" id="rev" ${bet ? '' : 'disabled'}>Reveal</button>` : ''}`;
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { stat = b.dataset.k; draw(); });
    app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { bet = BETS[b.dataset.s]; draw(); });
    const r = $('rev'); if (r) r.onclick = reveal;
  }
  function reveal() {
    const a = you[t], b = cpu[t], res = a[stat] === b[stat] ? 't' : beats(stat, a[stat], b[stat]) ? 'w' : 'l';
    const h = res === 'w' ? cb.hit(bet.win) : res === 'l' ? (cb.miss(), null) : null;
    const pts = h ? h.pts : res === 'l' ? -bet.lose : 0; score += pts;
    const gap = Math.abs(a[stat] - b[stat]) / Math.max(Math.abs(a[stat]), Math.abs(b[stat]), 1e-9), near = res === 'l' && gap < 0.1;
    log.push([`${a.t} vs ${b.t}`, BP.ST[stat].k, bet.t, (pts > 0 ? '+' : '') + pts, res]);
    if (daily) ARCADE.daily.save('stockjock', { res: { log } });
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t + 1)}</div><span class="mono">Score ${score}</span></div>
      <p class="ctitle">${res === 'w' ? `You win, +${pts}` : res === 'l' ? `You lose${pts ? `, ${pts}` : ''}` : 'A tie. Nobody scores.'}</p>
      <div class="grid2 duel">${card(a, { res })}${card(b, { cpu: 1, res: res === 'w' ? 'l' : res === 'l' ? 'w' : 't', anim: 1 })}</div>
      <div class="panel">${near ? ARCADE.nearHtml(`Lost by just ${Math.max(1, Math.round(gap * 100))}%.`) : ''}<p class="msg"><b>${BP.ST[stat].k}:</b> ${BP.esc(a.t)} <span class="mono">${BP.ST[stat].f(a[stat])}</span> vs ${BP.esc(b.t)} <span class="mono">${BP.ST[stat].f(b[stat])}</span></p><p class="src">Source: ${BP.ST[stat].src}. Window ${BP.WIN}.</p>
      <button class="go" id="nx">${t + 1 < N ? 'Next round' : 'See final score'}</button></div>`;
    const pn = $('body').querySelector('.panel'); if (h) ARCADE.fx.good(pn, '+' + pts, h); else if (near) ARCADE.fx.near(pn); else if (res === 'l') ARCADE.fx.bad(pn);
    $('nx').onclick = () => { t++; t < N ? round() : finish(); };
    $('nx').focus();
  }
  function finish(revisit) {
    const total = Math.max(0, score), max = MAX, results = log.map(resOf);
    const won = results.filter(x => x === 'w').length, lost = results.filter(x => x === 'l').length;
    const rank = total >= max * .5 ? 'Head of the desk' : total >= max * .3 ? 'Senior trader' : total >= max * .13 ? 'Junior analyst' : 'Back to the mailroom';
    const grid = results.map(x => x === 'w' ? '🟩' : x === 'l' ? '🟥' : '⬜').join('');
    BP.end($('body'), { id: 'duel', right: won, of: N, mode: 'match', result: won > lost ? 'win' : won === lost ? 'draw' : 'lose', label: (daily ? 'Daily puzzle · ' : '') + `Rounds: you ${won} · opponent ${lost}`, total, max, rank, head: ['Round', 'Stat', 'Bet', 'P&L'], rows: log.map(r => r.slice(0, 4)), share: grid,
      again: () => start(false), daily: daily ? { id: 'stockjock', grid, revisit, yesterday: BP.duelYesterday() } : null });
  }
  start(!!(opt && opt.daily));
};
