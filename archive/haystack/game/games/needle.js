/* Find the Needle: the computer picks a secret country. Eight turns: ask a yes/no question about it (population under
   10 million? in Africa? drives on the left?) or name it. Wrong names are ruled out and cost a turn. After turn 8 you get
   one last guess. Every answer comes from Yearth's country data (/yearth/data.js, continents.js): nothing new is made up. */
window.HS = window.HS || {}; HS.G = HS.G || {};
(function () {
  const SC = window.SC, TURNS = 8, WIN = 1000, LEFT = 100;
  const STATS = ['p', 'le', 'f', 'im', 'g', 'n', 'a'];
  /* the secret is always a country with every figure the questions use, so every answer is a real yes or no */
  HS.POOL = SC.SNAP.filter(d => STATS.every(k => typeof d[k] === 'number') && SC.FACT[d.i] && SC.continent(d.i))
    .slice().sort((a, b) => a.c.localeCompare(b.c, 'en'));
  HS.byIso = iso => HS.POOL.find(d => d.i === iso);
  HS.TURNS = TURNS;
  HS.MAX = WIN + LEFT * (TURNS - 1);

  const lang = (d, L) => new RegExp('\\b' + L + '\\b').test(SC.FACT[d.i].l);
  /* question groups. Each question: id, q (asked in full), s (short chip label), yes(country) */
  const below = (k, list, q, s) => list.map(([v, lab]) => ({id: k + '<' + v, q: q(lab), s: s(lab), yes: d => d[k] < v}));
  HS.CATS = [
    {id: 'cont', t: 'Continent', qs: ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania']
      .map(c => ({id: 'cont=' + c, q: `Is it in ${c}?`, s: c, yes: d => SC.continent(d.i) === c}))},
    {id: 'p', t: 'Population', qs: below('p', [[1e6, '1 million'], [5e6, '5 million'], [1e7, '10 million'], [2.5e7, '25 million'], [5e7, '50 million'], [1e8, '100 million']],
      l => `Fewer than ${l} people?`, l => `Under ${l}`)},
    {id: 'a', t: 'Area', qs: below('a', [[1e4, '10,000'], [1e5, '100,000'], [5e5, '500,000'], [1e6, '1 million']],
      l => `Smaller than ${l} km²?`, l => `Under ${l} km²`)},
    {id: 'g', t: 'Income', qs: below('g', [[2000, '$2,000'], [5000, '$5,000'], [15000, '$15,000'], [40000, '$40,000']],
      l => `Income under ${l} a person (GDP per person)?`, l => `Under ${l}`)},
    {id: 'le', t: 'Life expectancy', qs: below('le', [[65, '65'], [70, '70'], [75, '75'], [80, '80']],
      l => `Life expectancy under ${l} years?`, l => `Under ${l} years`)},
    {id: 'f', t: 'Babies per woman', qs: below('f', [[1.5, '1.5'], [2, '2'], [3, '3'], [4, '4']],
      l => `Fewer than ${l} babies per woman?`, l => `Under ${l}`)},
    {id: 'n', t: 'Internet use', qs: below('n', [[25, '25%'], [50, '50%'], [75, '75%'], [90, '90%']],
      l => `Fewer than ${l} of people online?`, l => `Under ${l}`)},
    {id: 'im', t: 'Infant deaths', qs: below('im', [[5, '5'], [10, '10'], [25, '25'], [50, '50']],
      l => `Fewer than ${l} infant deaths per 1,000 births?`, l => `Under ${l}`)},
    {id: 'lang', t: 'Language', qs: ['English', 'French', 'Spanish', 'Arabic', 'Portuguese']
      .map(L => ({id: 'lang=' + L, q: `Is ${L} an official language?`, s: L, yes: d => lang(d, L)}))},
    {id: 'drive', t: 'Driving side', qs: [{id: 'drive=L', q: 'Do they drive on the left?', s: 'Drives on the left', yes: d => SC.FACT[d.i].d === 'L'}]}
  ];
  HS.Q = Object.fromEntries(HS.CATS.flatMap(c => c.qs.map(q => [q.id, q])));

  /* daily puzzle #n's secret country: dealt so no country comes back until the whole pool has been used */
  HS.needleDaily = n => ARCADE.deal('needle', n, [{pool: HS.POOL.map(d => d.i), count: 1}])[0][0];
  /* the countries still possible after a list of moves ({q, yes} questions and {g, ok} guesses) */
  HS.left = log => HS.POOL.filter(d => log.every(m => m.q ? HS.Q[m.q].yes(d) === m.yes : m.ok || m.g !== d.i));
  HS.card = d => [
    ['Continent', SC.continent(d.i)], ['Population', SC.fmtPop(d.p)], ['Area', SC.fmtArea(d.a)], ['Income per person', SC.fmtUsd(d.g)],
    ['Life expectancy', d.le.toFixed(1) + ' years'], ['Babies per woman', d.f.toFixed(2)], ['Internet use', SC.fmtPct(d.n)],
    ['Infant deaths', `${+d.im.toFixed(1)} per 1,000 births`], ['Drives on the', SC.FACT[d.i].d === 'L' ? 'Left' : 'Right'], ['Official language', SC.FACT[d.i].l]];
  HS.needleYesterday = () => {
    const y = ARCADE.day(-1); if (y.n < 1) return null;
    const d = HS.byIso(HS.needleDaily(y.n)); if (!d) return null;
    return {n: y.n, items: [`The secret country was ${d.c}.`],
      fact: `${d.c} has ${SC.fmtPop(d.p)} people on ${SC.fmtArea(d.a)}, and people drive on the ${SC.FACT[d.i].d === 'L' ? 'left' : 'right'}.`};
  };

  HS.G.needle = function (app, opt) {
    const $ = id => app.querySelector('#' + id), esc = HS.esc;
    let daily = !!(opt && opt.daily), secret, log, cat, pick, mode, note, over;
    app.innerHTML = HS.head('needle') + `<section class="stage" style="--c:#a8590b"><div id="body"></div></section>
      <div class="tips"><div><b>Split the field</b><p>The best question rules out about half of the countries left.</p></div><div><b>Guess early, score more</b><p>Every turn you don't use is worth 100 points.</p></div><div><b>Wrong guesses cost</b><p>A wrong name uses a turn, but that country is ruled out.</p></div></div>`;

    function start(isDaily) {
      daily = isDaily === true; log = []; cat = null; pick = null; mode = 'ask'; note = ''; over = false;
      secret = daily ? HS.byIso(HS.needleDaily(ARCADE.day().n)) : HS.POOL[Math.floor(Math.random() * HS.POOL.length)];
      const saved = daily && ARCADE.daily.load('haystack');
      if (saved && saved.res && Array.isArray(saved.res.log)) {
        log = saved.res.log;
        if (saved.done || log.some(m => m.ok) || log.length > TURNS) { finish(!!saved.done); return; }
        if (last()) mode = 'guess';
      }
      render();
    }
    const used = () => Math.min(log.length, TURNS);
    const last = () => log.length >= TURNS;          /* all 8 turns used: one last guess */
    function save() { if (daily) ARCADE.daily.save('haystack', {res: {log}}); }

    function ask(id) {
      if (over || last()) return;
      const q = HS.Q[id], before = HS.left(log).length, yes = q.yes(secret);
      log.push({q: id, yes}); save();
      const after = HS.left(log).length;
      note = `<p class="ans ${yes ? 'y' : 'n'} pop" role="status"><b>${yes ? 'Yes.' : 'No.'}</b> ${esc(q.q)} ${after === before ? `Still ${after} countries.` : `${after} ${after === 1 ? 'country' : 'countries'} left, down from ${before}.`}</p>`;
      cat = null; pick = null;
      if (last()) mode = 'guess';
      render();
    }
    function guess(iso) {
      if (over) return;
      const d = HS.byIso(iso); if (!d) return;
      const ok = iso === secret.i, final = last();
      log.push({g: iso, ok}); save(); pick = null;
      if (ok || final) { finish(); return; }
      note = `<p class="ans n pop" role="status"><b>Not ${esc(d.c)}.</b> It's ruled out.</p>`;
      if (last()) mode = 'guess';
      render();
    }

    function clues() {
      if (!log.length) return '';
      return `<ol class="clues">${log.map(m => m.q
        ? `<li><span>${esc(HS.Q[m.q].q)}</span><b class="${m.yes ? 'y' : 'n'}">${m.yes ? 'Yes' : 'No'}</b></li>`
        : `<li><span>Is it ${esc(HS.byIso(m.g).c)}?</span><b class="${m.ok ? 'y' : 'n'}">${m.ok ? 'Yes!' : 'No'}</b></li>`).join('')}</ol>`;
    }
    function countryList(list, sel) {
      return list.map(d => `<button type="button" class="ctry${sel === d.i ? ' on' : ''}" data-c="${d.i}" aria-pressed="${sel === d.i}">${HS.flag(d.i, 22)}<span>${esc(d.c)}</span></button>`).join('');
    }

    function render() {
      const L = HS.left(log), t = used();
      const asked = new Set(log.filter(m => m.q).map(m => m.q));
      const head = `<div class="bar"><span>${last() ? 'Last guess' : `Turn ${t + 1} of ${TURNS}`}</span><span class="dots">${HS.dots(TURNS, t)}</span><span><b>${L.length}</b> ${L.length === 1 ? 'country' : 'countries'} left</span></div>`;
      let main;
      if (mode === 'ask') {
        const C = HS.CATS.find(c => c.id === cat);
        main = `<h2 class="ctitle">Ask a yes or no question</h2>
          <div class="panel">
            <p class="pk">1. Pick a topic</p>
            <div class="chips" role="group" aria-label="Topics">${HS.CATS.map(c => { const done = c.qs.every(q => asked.has(q.id)); return `<button type="button" class="chip${cat === c.id ? ' on' : ''}" data-cat="${c.id}" aria-pressed="${cat === c.id}"${done ? ' disabled' : ''}>${esc(c.t)}</button>`; }).join('')}</div>
            ${C ? `<p class="pk">2. Ask</p><div class="qs">${C.qs.map(q => `<button type="button" class="qb" data-q="${esc(q.id)}"${asked.has(q.id) ? ' disabled' : ''}><span>${esc(q.q)}</span>${asked.has(q.id) ? '<small>Asked</small>' : ''}</button>`).join('')}</div>` : '<p class="hint">Population, area, continent, language and more. All figures are for ' + SC.SNAP_YEAR + '.</p>'}
            <div class="or"><span>or</span></div>
            <button type="button" class="go alt" id="toGuess">I know it: name the country</button>
          </div>
          <details class="shortlist"><summary>See the ${L.length} ${L.length === 1 ? 'country' : 'countries'} still in the haystack</summary><p>${L.map(d => esc(d.c)).join(' · ')}</p></details>`;
      } else {
        const sel = pick && HS.byIso(pick);
        main = `<h2 class="ctitle">${last() ? 'Last chance: name the country' : 'Name the country'}</h2>
          <div class="panel">
            <label class="pk" for="find">${L.length > 12 ? 'Type to search, or pick from the countries left' : 'Pick from the countries left'}</label>
            <input id="find" type="search" autocomplete="off" placeholder="Start typing a country" aria-controls="clist">
            <div class="clist" id="clist">${countryList(L, pick)}</div>
            <p class="hint" id="cnone" hidden>No country left matches that. Ruled-out countries don't show here.</p>
            <button type="button" class="go" id="sure"${sel ? '' : ' disabled'}>${sel ? `Guess ${esc(sel.c)}` : 'Pick a country to guess'}</button>
            ${last() ? '' : '<button type="button" class="btn back" id="toAsk">Back to questions</button>'}
          </div>`;
      }
      $('body').innerHTML = head + note + main + clues();
      note = '';
      wire();
    }
    function wire() {
      const b = $('body');
      b.querySelectorAll('[data-cat]').forEach(x => x.onclick = () => { cat = cat === x.dataset.cat ? null : x.dataset.cat; render(); const f = b.querySelector('.qs .qb:not([disabled])'); if (f) f.focus({preventScroll: true}); });
      b.querySelectorAll('[data-q]').forEach(x => x.onclick = () => ask(x.dataset.q));
      if ($('toGuess')) $('toGuess').onclick = () => { mode = 'guess'; render(); if ($('find')) $('find').focus({preventScroll: true}); };
      if ($('toAsk')) $('toAsk').onclick = () => { mode = 'ask'; pick = null; render(); };
      if ($('sure')) $('sure').onclick = () => { if (pick) guess(pick); };
      const list = $('clist');
      if (list) {
        list.onclick = e => { const x = e.target.closest('[data-c]'); if (!x) return; pick = x.dataset.c;
          list.querySelectorAll('[data-c]').forEach(y => { y.classList.toggle('on', y === x); y.setAttribute('aria-pressed', y === x); });
          const s = $('sure'); s.disabled = false; s.textContent = 'Guess ' + HS.byIso(pick).c; };
        $('find').oninput = e => {
          const v = HS.fold(e.target.value.trim()); let shown = 0;
          list.querySelectorAll('[data-c]').forEach(y => { const hit = !v || HS.fold(HS.byIso(y.dataset.c).c).includes(v); y.hidden = !hit; if (hit) shown++; });
          $('cnone').hidden = shown > 0;
        };
        $('find').onkeydown = e => { if (e.key !== 'Enter') return; const vis = [...list.querySelectorAll('[data-c]')].filter(y => !y.hidden); if (vis.length === 1) vis[0].click(); };
      }
    }

    function finish(revisit) {
      over = true;
      const won = log.some(m => m.ok), turn = log.findIndex(m => m.ok) + 1, n = Math.min(turn || log.length, TURNS);
      const total = won ? WIN + LEFT * Math.max(0, TURNS - turn) : 0;
      const grid = log.map(m => m.q ? '🟨' : m.ok ? '🟩' : '🟥').join('') + '⬜'.repeat(Math.max(0, TURNS - log.length));
      const rank = !won ? 'Lost in the hay' : turn <= 4 ? 'Needle whisperer' : turn <= 6 ? 'Sharp eye' : turn <= TURNS ? 'Found it' : 'Just in time';
      const reveal = `<div class="reveal pop"><p class="pk">The secret country</p><p class="who">${HS.flag(secret.i, 44)} ${esc(secret.c)}</p>
        <dl>${HS.card(secret).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <p class="src">Figures: World Bank, World Development Indicators, ${SC.SNAP_YEAR} (CC BY 4.0). Languages and driving side: see <a href="/credits/">credits</a>.</p></div>`;
      const rows = log.map((m, k) => [String(k + 1), m.q ? HS.Q[m.q].q : `Is it ${HS.byIso(m.g).c}?`, m.q ? (m.yes ? 'Yes' : 'No') : m.ok ? 'Yes!' : 'No']);
      HS.end($('body'), {id: 'needle', right: won ? 1 : 0, of: 1, mode: 'match', result: won ? 'win' : 'lose',
        label: won ? `You found ${secret.c} in ${n} turn${n > 1 ? 's' : ''}${turn > TURNS ? ' and a last guess' : ''}.` : `It was ${secret.c}.`,
        total, max: HS.MAX, rank, head: ['Turn', 'Question', 'Answer'], rows, share: grid, again: () => start(false),
        daily: daily ? {id: 'haystack', grid, revisit, yesterday: HS.needleYesterday()} : null});
      const hero = $('body').querySelector('.ae-hero'); if (hero) hero.insertAdjacentHTML('afterend', reveal);
    }
    start(daily);
  };
})();
