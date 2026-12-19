window.BP = window.BP || {}; BP.G = BP.G || {};
/* Stock Duel: eight rounds, your company card against the computer's, with a 1x/2x/3x bet before each reveal.
   Also Stock Jock's daily puzzle (shared/daily.js, id 'stockjock'): BP.duelDaily(n) deals puzzle #n's cards from the
   date, so everyone gets the same duel, and every round has at least one stat that wins. */
BP.duelKit = () => {
  const N = 8, K = ['mv', 'mc', 'rev', 'mg', 'gr', 'dd'];
  /* in ticker order, so a date seed deals the same companies for everyone */
  const DECK = BP.CO.filter(c => K.every(k => c[k] !== null && c[k] !== undefined)).sort((a, b) => a.t < b.t ? -1 : 1);
  const HI = { mv: 1, mc: 1, rev: 1, mg: 1, gr: 1, dd: 0 };   /* as BP.ST in index.html: worst drop, smaller wins */
  const wins = (a, b, k) => HI[k] ? a[k] > b[k] : a[k] < b[k];
  const winnable = (a, b) => K.some(k => wins(a, b, k));
  return { N, K, DECK, wins, winnable };
};
/* puzzle #n: 16 companies dealt like a deck (none two days running, none back until the deck is used up), the first
   eight yours, the rest the computer's. A pairing your card can't win on any stat swaps computer cards between rounds. */
BP.duelDaily = n => {
  const D = BP.duelKit(), N = D.N, pick = ARCADE.deal('stockduel', n, [{ pool: D.DECK, count: 2 * N }])[0];
  const you = pick.slice(0, N), cpu = pick.slice(N);
  for (let r = 0; r < N; r++) if (!D.winnable(you[r], cpu[r])) {
    const j = cpu.findIndex((c, q) => q !== r && D.winnable(you[r], c) && D.winnable(you[q], cpu[r]));
    if (j >= 0) [cpu[r], cpu[j]] = [cpu[j], cpu[r]];
  }
  return you.map((c, r) => ({ you: c, cpu: cpu[r] }));
};
/* yesterday's duels: the stat that won each one by the most */
BP.duelYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const D = BP.duelKit();
  const items = BP.duelDaily(y.n).map(({ you, cpu }) => {
    const gap = k => Math.abs(you[k] - cpu[k]) / Math.max(Math.abs(you[k]), Math.abs(cpu[k]), 1e-9);
    const best = D.K.filter(k => D.wins(you, cpu, k)).sort((a, b) => gap(b) - gap(a))[0];
    if (!best) return `${you.t} v ${cpu.t}: no winning stat`;
    return `${you.t} v ${cpu.t}: ${BP.ST[best].k} (${BP.ST[best].f(you[best])} v ${BP.ST[best].f(cpu[best])})`;
  });
  return { n: y.n, items };
};
BP.G.duel = function (app, opt) {
  const D = BP.duelKit(), N = D.N, K = D.K, DECK = D.DECK, $ = id => app.querySelector('#' + id);
  app.innerHTML = BP.head('duel', `Pick your best stat and bet <b>1x, 2x or 3x</b>. Higher wins, except <b>worst drop</b>.`) + `
  <section class="stage" style="--c:#005e4a" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Read your card</b><p>Giants can lose on growth, small stocks on margin.</p></div><div><b>You always pick</b><p>Play the stat where your card is strongest.</p></div><div><b>Score</b><p>Win +100 × bet, lose −50 × bet. Streaks multiply wins.</p></div></div>`;
  let daily, you, cpu, t, score, log, stat, size, cb;
  const beats = (k, a, b) => BP.ST[k].hi ? a > b : a < b;
  function start(isDaily) {
    daily = isDaily === true; t = 0; score = 0; log = [];
    if (daily) {
      const rounds = BP.duelDaily(ARCADE.day().n); you = rounds.map(x => x.you); cpu = rounds.map(x => x.cpu);
      /* today's saved rounds (a save from Ghost Chart, the daily before Stock Duel, has no log: start fresh) */
      const saved = ARCADE.daily.load('stockjock'), res = saved && saved.res;
      if (res && Array.isArray(res.log)) {
        log = res.log; t = log.length; score = log.reduce((s, r) => s + +r[3], 0);
        if (saved.done || t >= N) { finish(true); return; }
      }
    } else { const s = BP.shuffle(DECK); you = s.slice(0, N); cpu = s.slice(N, 2 * N); }
    cb = ARCADE.combo(log.filter(r => +r[3] !== 0).map(r => +r[3] > 0));
    round();
  }
  function card(c, o) {
    if (o.hidden) return `<div class="card cpu back"><div><div class="bt">Computer's card</div><div class="bh">Hint: industry</div><div class="bs">${BP.esc(c.sector)}</div><div class="bn">Company and numbers stay face down until the reveal</div></div></div>`;
    return `<div class="card${o.cpu ? ' cpu' : ''}${o.anim ? ' pop' : ''}"><div><div class="nm">${BP.esc(c.n)}</div><div class="tk">${BP.esc(c.t)} · ${BP.esc(c.sector)}</div></div>
      ${K.map(k => {
        const cl = o.res && k === stat ? (o.res === 'w' ? 'win' : o.res === 'l' ? 'lose' : 'pick') : (!o.res && k === stat ? 'pick' : '');
        const v = BP.ST[k].f(c[k]), vc = (k === 'mv' || k === 'gr') ? BP.cls(c[k]) : '';
        return o.pick ? `<button class="srow ${cl}" data-k="${k}"><span class="k">${BP.ST[k].k}</span><span class="v mono ${vc}">${v}</span></button>`
          : `<div class="srow ${cl}"><span class="k">${BP.ST[k].k}</span><span class="v mono ${vc}">${v}</span></div>`;
      }).join('')}</div>`;
  }
  function round() {
    stat = null; size = null;
    draw();
  }
  function draw() {
    const mine = you[t];
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N} · Your pick</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Score ${score}${cb.tag()}</span></div>
      <p class="ctitle">${stat ? `You picked ${BP.ST[stat].k.toLowerCase()}. Size your bet.` : 'Pick your strongest stat'}</p>
      <div class="grid2 duel">${card(mine, { pick: !size, anim: !stat })}${card(cpu[t], { hidden: 1 })}</div>
      ${stat ? `<div class="size" role="group" aria-label="Bet size">${[1, 2, 3].map(s => `<button data-s="${s}" class="${size === s ? 'on' : ''}">${s}x</button>`).join('')}</div>
      <button class="go" id="rev" ${size ? '' : 'disabled'}>Reveal</button>` : ''}`;
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { stat = b.dataset.k; draw(); });
    app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { size = +b.dataset.s; draw(); });
    const r = $('rev'); if (r) r.onclick = reveal;
  }
  function reveal() {
    const a = you[t], b = cpu[t], res = a[stat] === b[stat] ? 't' : beats(stat, a[stat], b[stat]) ? 'w' : 'l';
    const h = res === 'w' ? cb.hit(100 * size) : res === 'l' ? (cb.miss(), null) : null;
    const pts = h ? h.pts : res === 'l' ? -50 * size : 0; score += pts;
    const gap = Math.abs(a[stat] - b[stat]) / Math.max(Math.abs(a[stat]), Math.abs(b[stat]), 1e-9), near = res === 'l' && gap < 0.1;
    log.push([`${a.t} vs ${b.t}`, BP.ST[stat].k, `${size}x`, (pts > 0 ? '+' : '') + pts]);
    if (daily) ARCADE.daily.save('stockjock', { res: { log } });
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t + 1)}</div><span class="mono">Score ${score}</span></div>
      <p class="ctitle">${res === 'w' ? `You win, +${pts}` : res === 'l' ? `You lose, ${pts}` : 'A tie. Nobody scores.'}</p>
      <div class="grid2 duel">${card(a, { res })}${card(b, { cpu: 1, res: res === 'w' ? 'l' : res === 'l' ? 'w' : 't', anim: 1 })}</div>
      <div class="panel">${near ? ARCADE.nearHtml(`Lost by just ${Math.max(1, Math.round(gap * 100))}%.`) : ''}<p class="msg"><b>${BP.ST[stat].k}:</b> ${BP.esc(a.t)} <span class="mono">${BP.ST[stat].f(a[stat])}</span> vs ${BP.esc(b.t)} <span class="mono">${BP.ST[stat].f(b[stat])}</span></p><p class="src">Source: ${BP.ST[stat].src}. Window ${BP.WIN}.</p>
      <button class="go" id="nx">${t + 1 < N ? 'Next round' : 'See final score'}</button></div>`;
    const pn = $('body').querySelector('.panel'); if (h) ARCADE.fx.good(pn, '+' + pts, h); else if (near) ARCADE.fx.near(pn); else if (res === 'l') ARCADE.fx.bad(pn);
    $('nx').onclick = () => { t++; t < N ? round() : finish(); };
    $('nx').focus();
  }
  function finish(revisit) {
    const total = Math.max(0, score), max = ARCADE.comboMax(300, N);
    const won = log.filter(r => +r[3] > 0).length, lost = log.filter(r => +r[3] < 0).length;
    const rank = total >= max * .5 ? 'Head of the desk' : total >= max * .3 ? 'Senior trader' : total >= max * .13 ? 'Junior analyst' : 'Back to the mailroom';
    const grid = log.map(r => +r[3] > 0 ? '🟩' : +r[3] < 0 ? '🟥' : '⬜').join('');
    BP.end($('body'), { id: 'duel', right: won, of: N, mode: 'match', result: won > lost ? 'win' : won === lost ? 'draw' : 'lose', label: (daily ? 'Daily puzzle · ' : '') + `Rounds: you ${won} · computer ${lost}`, total, max, rank, head: ['Round', 'Stat', 'Bet', 'P&L'], rows: log, share: grid,
      again: () => start(false), daily: daily ? { id: 'stockjock', grid, revisit, yesterday: BP.duelYesterday() } : null });
  }
  start(!!(opt && opt.daily));
};
