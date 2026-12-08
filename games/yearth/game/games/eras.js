window.SC = window.SC || {}; SC.G = SC.G || {};
SC.G.eras = function (app) {
  const N = 5, $ = id => app.querySelector('#' + id), ORD = ['1st', '2nd', '3rd'];
  app.innerHTML = SC.head('eras', 'Five rounds of real moments from history, shuffled. Tap them from <b>oldest to newest</b>.') + `
  <section class="stage" style="--c:#0f7f6f" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Anchor on what you know</b><p>Place the one event you're sure about first, then fit the others around it.</p></div><div><b>Five kinds of round</b><p>Three events from one country, then two from two countries, three from one, two from two, and finally three from three countries.</p></div><div><b>Score</b><p>1,000 points for a perfect order, 300 per card in place otherwise, plus a 100-point bonus question. Perfect orders in a row multiply the 1,000, up to ×2 at five.</p></div></div>`;
  /* the five rounds: how many events, and from how many countries */
  const PLAN = [{n: 3, k: 1}, {n: 2, k: 2}, {n: 3, k: 1}, {n: 2, k: 2}, {n: 3, k: 3}];
  let r, res, cards, pick, locked, cb, used;
  const MAX = ARCADE.comboMax(1000, N) + 100 * N;
  const name = iso => SC.SNAP.find(x => x.i === iso).c;
  const far = s => s.every((e, k) => k === 0 || e.y - s[k - 1].y >= 3);   /* sorted, at least 3 years apart */
  /* n events from k different countries, oldest first; countries not used earlier in the game when possible */
  function choose(n, k) {
    const all = Object.keys(SC.EVENTS), fresh = all.filter(i => !used.includes(i)), pool = fresh.length >= k + 2 ? fresh : all;
    for (let t = 0; t < 400; t++) {
      const isos = SC.shuffle(pool).slice(0, k);
      const ev = k === 1 ? SC.shuffle(SC.EVENTS[isos[0]]).slice(0, n).map(e => [isos[0], e])
        : isos.map(i => [i, SC.shuffle(SC.EVENTS[i])[0]]);
      const s = ev.map(([i, e]) => ({iso: i, y: e[0], t: e[1], d: e[2], ic: e[3]})).sort((a, b) => a.y - b.y);
      if (s.length === n && far(s)) { used.push(...isos); return s; }
    }
    return null;
  }
  function start() { r = 0; res = []; used = []; cb = ARCADE.combo(); round(); }
  function round() {
    const {n, k} = PLAN[r], tot = res.reduce((a, x) => a + x.pts, 0);
    const ev = choose(n, k);                            /* sorted oldest → newest */
    cards = SC.shuffle(ev.map((e, rank) => ({...e, c: name(e.iso), rank})));
    pick = cards.map(() => null); locked = false;
    const isos = [...new Set(ev.map(e => e.iso))], title = k === 1 ? SC.esc(name(isos[0])) : n === 2 ? 'Which came first?' : 'Three countries';
    $('body').innerHTML = `<div class="bar"><span>Round ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
      <h2 class="ctitle">${title}</h2>
      <div id="cards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px"></div>
      <button class="go" id="go" disabled>Check my order</button><div id="out"></div>`;
    draw();
    $('cards').onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b || locked) return;
      const j = +b.dataset.k;
      if (pick[j] !== null) pick[j] = null; else { let m = 0; while (pick.includes(m)) m++; pick[j] = m; }
      draw(); $('go').disabled = pick.includes(null);
    };
    $('go').onclick = () => check(isos, title);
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
          ${PLAN[r].k > 1 ? `<span style="display:block;font-size:13px;font-weight:700;color:#0f7f6f;margin-top:3px">${SC.esc(e.c)}</span>` : ''}
          <span style="display:block;font-size:14px;color:#55605c;margin-top:3px;line-height:1.4">${SC.esc(e.d)}</span>
          ${locked && !ok ? `<span style="display:block;font-size:13px;color:#55605c;margin-top:4px">You placed it ${ORD[p]}; it belongs ${ORD[e.rank]}</span>` : !locked && p === null ? `<span style="display:block;font-size:13px;color:#0f7f6f;margin-top:4px;font-weight:600">Tap to place</span>` : ''}
        </span></button>`;
    }).join('');
  }
  function check(isos, title) {
    const n = cards.length;
    let right = 0; cards.forEach((e, j) => { if (pick[j] === e.rank) right++; });
    /* a near miss: only two cards, swapped with each other (not for two-card rounds, where that is every miss) */
    const wrong = cards.map((e, j) => j).filter(j => pick[j] !== cards[j].rank);
    const near = n > 2 && wrong.length === 2 && pick[wrong[0]] === cards[wrong[1]].rank && pick[wrong[1]] === cards[wrong[0]].rank;
    const h = right === n ? cb.hit(1000) : (cb.miss(), null), pts = h ? h.pts : right * 300;
    res.push({c: title.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&'), who: isos.map(name).join(', '), right, n, pts, cb: h ? h.bonus : 0});
    locked = true; draw();
    $('go').remove();
    /* the right order next to the player's, each with its year */
    const byRank = [...cards].sort((a, b) => a.rank - b.rank), byPick = [...cards].sort((a, b) => pick[cards.indexOf(a)] - pick[cards.indexOf(b)]);
    const cell = (e, ok) => `<td style="padding:6px 8px;vertical-align:top;${ok === undefined ? '' : `color:${ok ? '#1f7a45' : '#c0392b'}`}"><b>${e.y}</b> ${SC.esc(e.t)}${PLAN[r].k > 1 ? ` <span style="color:#55605c">(${SC.esc(e.c)})</span>` : ''}</td>`;
    const table = `<table style="width:100%;border-collapse:collapse;text-align:left;font-size:14px;margin-top:12px">
      <tr style="border-bottom:2px solid #dfe2f2"><th style="padding:6px 8px">#</th><th style="padding:6px 8px">Right order</th><th style="padding:6px 8px">Your order</th></tr>
      ${byRank.map((e, m) => `<tr style="border-bottom:1px solid #eef0f8"><td style="padding:6px 8px;font-weight:700">${m + 1}</td>${cell(e)}${cell(byPick[m], byPick[m] === e)}</tr>`).join('')}</table>`;
    $('out').innerHTML = `<div class="panel pop"><div class="big">+${pts.toLocaleString('en-US')}</div><p class="msg">${right === n ? 'Perfect order!' : n === 2 ? 'Other way round.' : `${right} of ${n} in the right place.`}${h && h.bonus ? ` Combo bonus +${h.bonus}.` : ''}</p>${near ? ARCADE.nearHtml('Just two cards swapped.') : ''}${table}</div>`;
    const host = $('out').firstElementChild;
    if (h) ARCADE.fx.good(host, '+' + pts.toLocaleString('en-US'), h); else if (near) ARCADE.fx.near(host); else ARCADE.fx.bad(host);
    SC.bonus(host, SC.shuffle(isos)[0], b => {
      res[res.length - 1].pts += b;
      host.insertAdjacentHTML('beforeend', `<button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next round'}</button>`);
      $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
    });
  }
  function finish() {
    const t = res.reduce((a, x) => a + x.pts, 0), b = t - res.reduce((a, x) => a + x.cb, 0);
    SC.end($('body'), {id: 'eras', right: res.reduce((a, x) => a + x.right, 0), of: res.reduce((a, x) => a + x.n, 0), total: t, max: MAX,
      rank: b >= 4800 ? 'Master archivist' : b >= 3600 ? 'Sharp historian' : b >= 2500 ? 'Decent sense of history' : 'Time-scrambled',
      head: ['Round', 'Correct', 'Points'], rows: res.map(x => [x.who, x.right + ' / ' + x.n, x.pts]),
      share: res.map(x => x.right === x.n ? '🟩' : x.right >= 1 ? '🟨' : '🟥').join(''), again: start});
  }
  start();
};
