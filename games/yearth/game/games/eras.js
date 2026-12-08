window.SC = window.SC || {}; SC.G = SC.G || {};
SC.G.eras = function (app) {
  const N = 5, $ = id => app.querySelector('#' + id), ORD = ['1st', '2nd', '3rd', '4th'];
  app.innerHTML = SC.head('eras', 'Four moments from one country\'s history, shuffled. Tap them from <b>oldest to newest</b>.') + `
  <section class="stage" style="--c:#0f7f6f" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Anchor on what you know</b><p>Place the one event you're sure about first, then fit the others around it.</p></div><div><b>A new mix every time</b><p>Each country has a pool of events, and you get four at random.</p></div><div><b>Score</b><p>250 points per card in the right place, plus a 100-point bonus question about the country. Perfect orders in a row multiply the 1,000, up to ×2 at five.</p></div></div>`;
  let set, r, res, cards, pick, locked, cb;
  const MAX = ARCADE.comboMax(1000, N) + 100 * N;
  function choose(ev) {
    for (let t = 0; t < 300; t++) {
      const s = SC.shuffle(ev).slice(0, 4).sort((a, b) => a[0] - b[0]);
      if (s.every((e, k) => k === 0 || e[0] - s[k - 1][0] >= 3)) return s;
    }
    return SC.shuffle(ev).slice(0, 4).sort((a, b) => a[0] - b[0]);
  }
  function start() { set = SC.shuffle(Object.keys(SC.EVENTS)).slice(0, N); r = 0; res = []; cb = ARCADE.combo(); round(); }
  function round() {
    const iso = set[r], c = SC.SNAP.find(x => x.i === iso).c, tot = res.reduce((a, x) => a + x.pts, 0);
    const ev = choose(SC.EVENTS[iso]);                 /* sorted oldest → newest */
    cards = SC.shuffle(ev.map((e, rank) => ({y: e[0], t: e[1], d: e[2], ic: e[3], rank})));
    pick = [null, null, null, null]; locked = false;
    $('body').innerHTML = `<div class="bar"><span>Country ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
      <h2 class="ctitle">${SC.esc(c)}</h2>
      <div id="cards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px"></div>
      <button class="go" id="go" disabled>Check my order</button><div id="out"></div>`;
    draw();
    $('cards').onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b || locked) return;
      const k = +b.dataset.k;
      if (pick[k] !== null) pick[k] = null; else { let n = 0; while (pick.includes(n)) n++; pick[k] = n; }
      draw(); $('go').disabled = pick.includes(null);
    };
    $('go').onclick = () => check(iso, c);
  }
  function draw() {
    $('cards').innerHTML = cards.map((e, k) => {
      const p = pick[k], ok = locked && p === e.rank;
      const badge = locked ? `<span style="flex:none;background:${ok ? '#1f9d55' : '#e8452c'};color:#fff;border-radius:999px;padding:3px 10px;font-weight:700;font-size:14px">${ok ? '✓' : '✗'} ${e.y}</span>`
        : p === null ? '' : `<span style="flex:none;background:#0f7f6f;color:#fff;border-radius:999px;padding:3px 12px;font-weight:700;font-size:14px">${ORD[p]}</span>`;
      return `<button data-k="${k}" style="display:flex;gap:12px;align-items:flex-start;text-align:left;background:#fff;color:#14110f;border:3px solid ${p !== null && !locked ? '#ffc629' : locked ? (ok ? '#1f9d55' : '#e8452c') : 'transparent'};border-radius:16px;padding:12px;min-height:96px;width:100%">
        ${SC.emb(e.ic, '#0f7f6f', 64)}
        <span style="flex:1;min-width:0;display:block">
          <span style="display:flex;gap:8px;align-items:flex-start;justify-content:space-between"><b style="font:700 17px/1.25 Montserrat,sans-serif;overflow-wrap:anywhere">${SC.esc(e.t)}</b>${badge}</span>
          <span style="display:block;font-size:14px;color:#55605c;margin-top:3px;line-height:1.4">${SC.esc(e.d)}</span>
          ${locked && !ok ? `<span style="display:block;font-size:13px;color:#55605c;margin-top:4px">You placed it ${ORD[p]}; it belongs ${ORD[e.rank]}</span>` : !locked && p === null ? `<span style="display:block;font-size:13px;color:#0f7f6f;margin-top:4px;font-weight:600">Tap to place</span>` : ''}
        </span></button>`;
    }).join('');
  }
  function check(iso, c) {
    let right = 0; cards.forEach((e, k) => { if (pick[k] === e.rank) right++; });
    /* a near miss: only two cards, swapped with each other */
    const wrong = cards.map((e, k) => k).filter(k => pick[k] !== cards[k].rank);
    const near = wrong.length === 2 && pick[wrong[0]] === cards[wrong[1]].rank && pick[wrong[1]] === cards[wrong[0]].rank;
    const h = right === 4 ? cb.hit(1000) : (cb.miss(), null), pts = h ? h.pts : right * 250;
    res.push({c, right, pts, cb: h ? h.bonus : 0});
    locked = true; draw();
    $('go').remove();
    $('out').innerHTML = `<div class="panel pop"><div class="big">+${pts.toLocaleString('en-US')}</div><p class="msg">${right === 4 ? 'Perfect order!' : `${right} of 4 in the right place.`}${h && h.bonus ? ` Combo bonus +${h.bonus}.` : ''}</p>${near ? ARCADE.nearHtml('Just two cards swapped.') : ''}${SC.todayFacts(iso)}</div>`;
    const host = $('out').firstElementChild;
    if (h) ARCADE.fx.good(host, '+' + pts.toLocaleString('en-US'), h); else if (near) ARCADE.fx.near(host); else ARCADE.fx.bad(host);
    SC.bonus(host, iso, b => {
      res[res.length - 1].pts += b;
      host.insertAdjacentHTML('beforeend', `<button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next country'}</button>`);
      $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
    });
  }
  function finish() {
    const t = res.reduce((a, x) => a + x.pts, 0), b = t - res.reduce((a, x) => a + x.cb, 0);
    SC.end($('body'), {id: 'eras', right: res.reduce((a, x) => a + x.right, 0), of: 4 * N, total: t, max: MAX,
      rank: b >= 4800 ? 'Master archivist' : b >= 3600 ? 'Sharp historian' : b >= 2500 ? 'Decent sense of history' : 'Time-scrambled',
      head: ['Country', 'Correct', 'Points'], rows: res.map(x => [x.c, x.right + ' / 4', x.pts]),
      share: res.map(x => x.right === 4 ? '🟩' : x.right >= 2 ? '🟨' : '🟥').join(''), again: start});
  }
  start();
};
