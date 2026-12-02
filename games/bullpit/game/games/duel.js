window.BP = window.BP || {}; BP.G = BP.G || {};
BP.G.duel = function (app) {
  const N = 8, K = ['mv', 'mc', 'rev', 'mg', 'gr', 'dd'], $ = id => app.querySelector('#' + id);
  const DECK = BP.CO.filter(c => K.every(k => c[k] !== null && c[k] !== undefined));
  app.innerHTML = BP.head('duel', `You and the computer each get ${N} company cards. Whoever's turn it is picks a stat and the better number wins. Before the reveal, size your bet: <b>1x, 2x or 3x</b>. Higher wins, except <b>worst drop</b>, where the smaller fall wins.`) + `
  <section class="stage" style="--c:#d6283e" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Read your card</b><p>A mega-cap can lose on growth. A small, hot stock can lose on margin.</p></div><div><b>The computer is sharp</b><p>On its turn it plays its card's strongest stat compared with the other 99 companies.</p></div><div><b>Score</b><p>Win: +100 × your bet. Lose: −50 × your bet. Ties pay nothing. Final score never goes below zero.</p></div></div>`;
  let you, cpu, t, turn, score, log, stat, size;
  const beats = (k, a, b) => BP.ST[k].hi ? a > b : a < b;
  const pct = (k, c) => DECK.filter(d => d !== c && beats(k, c[k], d[k])).length / (DECK.length - 1);
  function start() { const s = BP.shuffle(DECK); you = s.slice(0, N); cpu = s.slice(N, 2 * N); t = 0; turn = 'you'; score = 0; log = []; round(); }
  function card(c, o) {
    if (o.hidden) return `<div class="card back"><div><div style="font:800 22px Montserrat,sans-serif">Computer's card</div><div style="margin-top:14px;font-size:13px;opacity:.7">Hint: industry</div><div style="font:700 18px/1.25 Montserrat,sans-serif;margin-top:2px;color:#ffc629">${BP.esc(c.sector)}</div><div style="opacity:.6;margin-top:12px;font-size:14px">Company and numbers stay face down until the reveal</div></div></div>`;
    return `<div class="card ${o.anim ? 'pop' : ''}"><div><div class="nm">${BP.esc(c.n)}</div><div class="tk">${BP.esc(c.t)} · ${BP.esc(c.sector)}</div></div>
      ${K.map(k => {
        const cl = o.res && k === stat ? (o.res === 'w' ? 'win' : o.res === 'l' ? 'lose' : 'pick') : (!o.res && k === stat ? 'pick' : '');
        const v = BP.ST[k].f(c[k]), vc = (k === 'mv' || k === 'gr') ? BP.cls(c[k]) : '';
        return o.pick ? `<button class="srow ${cl}" data-k="${k}"><span class="k">${BP.ST[k].k}</span><span class="v mono ${vc}">${v}</span></button>`
          : `<div class="srow ${cl}"><span class="k">${BP.ST[k].k}</span><span class="v mono ${vc}">${v}</span></div>`;
      }).join('')}</div>`;
  }
  function round() {
    stat = null; size = null;
    if (turn === 'cpu') { const c = cpu[t]; stat = K.reduce((b, k) => pct(k, c) > pct(b, c) ? k : b, K[0]); }
    draw();
  }
  function draw() {
    const mine = you[t];
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N} · ${turn === 'you' ? 'Your pick' : "Computer's pick"}</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Score ${score}</span></div>
      <p class="ctitle">${turn === 'you' ? (stat ? `You picked ${BP.ST[stat].k.toLowerCase()}. Size your bet.` : 'Pick your strongest stat') : `The computer plays ${BP.ST[stat].k.toLowerCase()}. Size your bet.`}</p>
      <div class="grid2">${card(mine, { pick: turn === 'you' && !size, anim: !stat || turn === 'cpu' && !size })}${card(cpu[t], { hidden: 1 })}</div>
      ${stat ? `<div class="size" role="group" aria-label="Bet size">${[1, 2, 3].map(s => `<button data-s="${s}" class="${size === s ? 'on' : ''}">${s}x</button>`).join('')}</div>
      <button class="go" id="rev" ${size ? '' : 'disabled'}>Reveal</button>` : ''}`;
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { stat = b.dataset.k; draw(); });
    app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { size = +b.dataset.s; draw(); });
    const r = $('rev'); if (r) r.onclick = reveal;
  }
  function reveal() {
    const a = you[t], b = cpu[t], res = a[stat] === b[stat] ? 't' : beats(stat, a[stat], b[stat]) ? 'w' : 'l';
    const pts = res === 'w' ? 100 * size : res === 'l' ? -50 * size : 0; score += pts;
    log.push([`${a.t} vs ${b.t}`, BP.ST[stat].k, `${size}x`, (pts > 0 ? '+' : '') + pts]);
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t + 1)}</div><span class="mono">Score ${score}</span></div>
      <p class="ctitle">${res === 'w' ? `You win, +${pts}` : res === 'l' ? `You lose, ${pts}` : 'A tie. Nobody scores.'}</p>
      <div class="grid2">${card(a, { res })}${card(b, { res: res === 'w' ? 'l' : res === 'l' ? 'w' : 't', anim: 1 })}</div>
      <div class="panel"><p class="msg"><b>${BP.ST[stat].k}:</b> ${BP.esc(a.t)} <span class="mono">${BP.ST[stat].f(a[stat])}</span> vs ${BP.esc(b.t)} <span class="mono">${BP.ST[stat].f(b[stat])}</span></p><p class="src">Source: ${BP.ST[stat].src}. Window ${BP.WIN}.</p>
      <button class="go" id="nx">${t + 1 < N ? 'Next round' : 'See final score'}</button></div>`;
    $('nx').onclick = () => { t++; turn = turn === 'you' ? 'cpu' : 'you'; t < N ? round() : finish(); };
    $('nx').focus();
  }
  function finish() {
    const total = Math.max(0, score), max = N * 300;
    const won = log.filter(r => +r[3] > 0).length, lost = log.filter(r => +r[3] < 0).length;
    const rank = total >= 1500 ? 'Head of the desk' : total >= 900 ? 'Senior trader' : total >= 400 ? 'Junior analyst' : 'Back to the mailroom';
    BP.end($('body'), { id: 'duel', mode: 'match', result: won > lost ? 'win' : won === lost ? 'draw' : 'lose', label: `Rounds: you ${won} · computer ${lost}`, total, max, rank, head: ['Round', 'Stat', 'Bet', 'P&L'], rows: log, share: log.map(r => +r[3] > 0 ? '🟩' : +r[3] < 0 ? '🟥' : '⬜').join(''), again: start });
  }
  start();
};
