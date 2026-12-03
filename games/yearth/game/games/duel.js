window.SC = window.SC || {}; SC.G = SC.G || {};
SC.G.duel = function (app) {
  const N = 8, K = ['p', 'a', 'le', 'f', 'im', 'g', 'n'], $ = id => app.querySelector('#' + id);
  const DECK = SC.SNAP.filter(d => K.every(k => d[k] !== null));
  app.innerHTML = SC.head('duel', `You and the computer each get ${N} country cards. Whoever's turn it is picks a statistic, and the better number wins the round. Higher wins, except <b>infant deaths</b>, where lower wins.`) + `
  <section class="stage" style="--c:#e8452c" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Know your card</b><p>A small rich country beats giants on income, but loses on population and area.</p></div><div><b>The computer is smart</b><p>When it's the computer's turn, it picks its card's strongest stat compared with the whole deck.</p></div><div><b>Score</b><p>125 points per round won, ${N} rounds. Ties score nothing for either side.</p></div></div>`;
  let you, cpu, t, turn, won, lost, log;
  const beats = (k, a, b) => SC.IND[k].hi ? a > b : a < b;
  const pct = (k, v) => DECK.filter(d => beats(k, v, d[k])).length / (DECK.length - 1);
  function start() { const s = SC.shuffle(DECK); you = s.slice(0, N); cpu = s.slice(N, 2 * N); t = 0; turn = 'you'; won = 0; lost = 0; log = []; render(); }
  function card(d, o) {
    if (o.hidden) return `<div style="background:#14110f;color:#fff;border-radius:18px;padding:16px;min-height:clamp(180px,32vh,420px);display:grid;place-items:center;text-align:center"><div><div style="font:800 64px/1 Montserrat,sans-serif;color:#ffc629">?</div><div style="margin-top:8px;opacity:.85">Computer's card</div>${o.from && SC.continent(o.from) ? `<div style="margin-top:10px;font:700 18px/1.2 Montserrat,sans-serif">A country in ${SC.continent(o.from)}</div>` : ''}${o.k ? `<div style="margin-top:12px;background:#ffc629;color:#14110f;border-radius:999px;padding:4px 14px;font-weight:700">Plays: ${SC.IND[o.k].k}</div>` : ''}</div></div>`;
    const bg = o.res === 'win' ? '#1f9d55' : o.res === 'lose' ? '#5d6078' : '#14110f';
    return `<div style="background:#fff;color:#14110f;border-radius:18px;padding:12px 14px;border:4px solid ${o.res ? bg : '#fff'}">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 8px"><b style="font:800 21px/1.15 Montserrat,sans-serif;overflow-wrap:anywhere">${SC.flag(d.i, 26)} ${SC.esc(d.c)}</b><span style="font-size:13px;color:#5d6078;white-space:nowrap">${o.who}</span></div>
      ${K.map(k => {
        const m = SC.IND[k], hl = o.k === k, inner = `<span style="color:#5d6078;font-size:14px">${m.k}${k === 'im' ? ' <i style="font-style:normal;font-size:12px">(lower wins)</i>' : ''}</span><b style="font-variant-numeric:tabular-nums;text-align:right;overflow-wrap:anywhere">${SC.esc(m.fmt(d[k]))}</b>`;
        const st = `display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:2px 8px;width:100%;min-height:44px;padding:6px 10px;margin-top:4px;border-radius:10px;text-align:left;border:0;background:${hl ? (o.res === 'win' ? '#dff5e8' : o.res === 'lose' ? '#eceef5' : '#fff1c2') : '#f6f6f8'}`;
        return o.click ? `<button data-k="${k}" style="${st};cursor:pointer;color:#14110f">${inner}</button>` : `<div style="${st}">${inner}</div>`;
      }).join('')}
      <div style="margin-top:8px;font-size:13px;color:#5d6078;line-height:1.4">Drives on the ${SC.FACT[d.i].d === 'L' ? 'left' : 'right'} · ${SC.esc(SC.FACT[d.i].l)}</div></div>`;
  }
  function frame(left, right, below, title) {
    $('body').innerHTML = `<div class="bar"><span>Round ${t + 1} of ${N}</span><span class="dots">${SC.dots(N, t)}</span><span>You ${won} · Computer ${lost}</span></div>
      <h2 class="ctitle" style="font-size:clamp(24px,4vw,34px)">${title || (turn === 'you' ? 'Your turn: pick a stat' : "Computer's turn")}</h2>
      <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${left}${right}</div>${below || ''}`;
  }
  function render() {
    if (turn === 'you') {
      frame(card(you[t], {who: 'Your card', click: true}), card(null, {hidden: true, from: cpu[t].i}));
      $('body').querySelectorAll('[data-k]').forEach(b => b.onclick = () => play(b.dataset.k));
    } else {
      const k = K.reduce((a, b) => pct(b, cpu[t][b]) > pct(a, cpu[t][a]) ? b : a);
      frame(card(you[t], {who: 'Your card', k}), card(null, {hidden: true, k, from: cpu[t].i}), `<button class="go" id="rv" style="background:#14110f">Reveal the computer's card</button>`);
      $('rv').onclick = () => play(k); $('rv').focus();
    }
  }
  function play(k) {
    const a = you[t][k], b = cpu[t][k], w = a === b ? 'tie' : beats(k, a, b) ? 'win' : 'lose';
    if (w === 'win') won++; if (w === 'lose') lost++;
    log.push({you: you[t].c, cpu: cpu[t].c, k, w});
    frame(card(you[t], {who: 'Your card', k, res: w}), card(cpu[t], {who: "Computer's card", k, res: w === 'win' ? 'lose' : w === 'lose' ? 'win' : 'tie'}),
      `<div class="panel pop"><div class="big" style="color:${w === 'win' ? '#1f9d55' : w === 'lose' ? '#e8452c' : '#5d6078'}">${w === 'win' ? 'You win!' : w === 'lose' ? 'Computer wins' : 'Tie'}</div>
      <p class="msg">${SC.IND[k].k}: ${SC.esc(you[t].c)} ${SC.esc(SC.IND[k].fmt(a))} vs ${SC.esc(cpu[t].c)} ${SC.esc(SC.IND[k].fmt(b))}</p>
      <p class="src">Source: World Bank WDI, ${k === 'a' ? 'AG.SRF.TOTL.K2, ' + SC.SNAP_YEAR : SC.IND[k].code + ', ' + SC.SNAP_YEAR}.</p><button class="go" id="nx">${t === N - 1 ? 'See the result' : 'Next card'}</button></div>`, 'Showdown');
    if (w === 'lose') turn = 'cpu'; else if (w === 'win') turn = 'you';
    $('nx').onclick = () => { t++; t >= N ? finish() : render(); }; $('nx').focus();
  }
  function finish() {
    const total = won * 125;
    SC.end($('body'), {id: 'duel', mode: 'match', result: won > lost ? 'win' : won === lost ? 'draw' : 'lose', label: `You ${won} · Computer ${lost}`, total, max: N * 125,
      rank: won > lost ? (won >= 6 ? 'Card shark' : 'Victory!') : won === lost ? 'A draw' : 'The computer wins this time',
      head: ['Your card', 'Stat', 'Computer', 'Result'], rows: log.map(x => [x.you, SC.IND[x.k].k, x.cpu, x.w === 'win' ? 'Won' : x.w === 'lose' ? 'Lost' : 'Tie']),
      share: log.map(x => x.w === 'win' ? '🟩' : x.w === 'lose' ? '🟥' : '⬜').join(''), again: start});
  }
  start();
};
