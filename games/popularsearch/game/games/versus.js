/* Search Off: two terms, vote for the one looked up more over the whole window, then both curves on one chart. */
window.PS = window.PS || {}; PS.G = PS.G || {};
PS.G.versus = function (app) {
  const D = PS.DATA, N = 8, PLAN = [1, 1, 1, 2, 2, 2, 3, 3], $ = id => app.querySelector('#' + id);
  app.innerHTML = `<h2 style="color:#ff5a36">Search Off</h2><p class="lede">Two searches, one vote: which did the world search more, from ${PS.esc(PS.span())}? It starts easy and ends neck and neck. 100 points per right call, ${N} rounds.</p><section id="body" aria-live="polite"></section>`;
  let rounds, t, score, log, okd;
  function pick() {
    const used = new Set(), out = [];
    for (const lv of PLAN) {
      const p = PS.shuffle(D.pairs.filter(p => p.level === lv && !used.has(p.a) && !used.has(p.b)))[0]
        || PS.shuffle(D.pairs.filter(p => !used.has(p.a) && !used.has(p.b)))[0];
      if (!p) break;
      used.add(p.a); used.add(p.b);
      const A = [p.a, p.a], B = [p.b, p.b];
      out.push(Math.random() < .5 ? { a: A, b: B, g: p.g } : { a: B, b: A, g: p.g });
    }
    return out;
  }
  function start() { rounds = pick(); t = 0; score = 0; log = []; okd = []; ask(); }
  const head = () => `<div class="bar"><span>Round ${t + 1} of ${rounds.length}</span><div class="dots">${PS.dots(rounds.length, t, okd)}</div><span>${score} pts</span></div>`;
  function ask() {
    const { a, b } = rounds[t];
    $('body').innerHTML = head() + `<p class="q">Which was ${PS.VERB} more?</p>
      <div class="pick pop"><button data-k="a" style="--c:var(--a)">${PS.GLASS}${PS.esc(a[0])}</button><span class="vs">vs</span><button data-k="b" style="--c:var(--b)">${PS.GLASS}${PS.esc(b[0])}</button></div>`;
    app.querySelectorAll('[data-k]').forEach(btn => btn.onclick = () => reveal(btn.dataset.k));
    app.querySelector('[data-k=a]').focus({ preventScroll: true });
  }
  function reveal(k) {
    const { a, b, g } = rounds[t], sa = PS.sum(a[1], g), sb = PS.sum(b[1], g), win = sa >= sb ? 'a' : 'b', ok = k === win;
    const W = win === 'a' ? a : b, Lo = win === 'a' ? b : a, ratio = Math.max(sa, sb) / Math.min(sa, sb);
    if (ok) score += 100; okd.push(ok);
    log.push([`${a[0]} vs ${b[0]}`, W[0], ok ? '+100' : '0']);
    const gap = ratio >= 2 ? `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)} times the search interest of` : `${Math.round((ratio - 1) * 100)}% more search interest than`;
    $('body').innerHTML = head() + `<div class="pop"><p class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Right call!' : 'Not this time.'}</p>
      <p style="margin:0 0 6px;font-size:17px"><b>${PS.esc(W[0])}</b> drew ${gap} ${PS.esc(Lo[0])} since ${PS.esc(PS.mlabel(0))}.</p>
      <div class="legend"><span><i style="background:var(--a)"></i>${PS.esc(a[0])} <b>peak ${PS.esc(PS.mlabel(PS.ser(a[1], g).indexOf(Math.max(...PS.ser(a[1], g)))))}</b></span><span><i style="background:var(--b)"></i>${PS.esc(b[0])} <b>peak ${PS.esc(PS.mlabel(PS.ser(b[1], g).indexOf(Math.max(...PS.ser(b[1], g)))))}</b></span></div>
      ${PS.chart([{ v: PS.ser(a[1], g), col: '#ff5a36' }, { v: PS.ser(b[1], g), col: '#2f49ff' }], { label: `Monthly search interest in ${a[0]} and ${b[0]}` })}
      <p class="src">Worldwide monthly search interest, 100 = the busiest month in this comparison. Data source: Google Trends. Hover or tap the chart for any month.</p>
      <button class="go" id="nx">${t + 1 < rounds.length ? 'Next round' : 'See my score'}</button></div>`;
    PS.mount($('body'));
    $('nx').onclick = () => { t++; t < rounds.length ? ask() : finish(); }; $('nx').focus({ preventScroll: true });
  }
  function finish() {
    const r = score / (rounds.length * 100);
    const rank = r === 1 ? 'Trend oracle' : r >= .75 ? 'Zeitgeist reader' : r >= .5 ? 'Casual browser' : 'Off the grid';
    PS.end($('body'), { id: 'versus', total: score, max: rounds.length * 100, rank, head: ['Matchup', 'Winner', 'Points'], rows: log, share: okd.map(o => o ? '🟩' : '🟥').join(''), again: start });
  }
  start();
};
