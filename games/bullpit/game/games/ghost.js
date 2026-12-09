window.BP = window.BP || {}; BP.G = BP.G || {};
/* Ghost Chart: two unlabelled lines, A and B, on one chart. Both start with $1,000 on the same day.
   The player says which of the two named companies drew line A (the other one drew B).
   Shared by the game and the daily puzzle (shared/daily.js, id 'stockjock'): the companies with enough price history,
   in ticker order so a date seed picks the same companies for everyone. */
BP.ghostKit = () => {
  const LG = BP.META.lgrid, weeks = c => c.pl ? c.pl.filter(v => v).length : 0;
  const POOL = BP.CO.filter(c => weeks(c) >= 60 && c.mc).sort((a, b) => a.t < b.t ? -1 : 1);
  const LENS = [260, 156, 104, 52], YRS = { 260: 'five years', 156: 'three years', 104: 'two years', 52: 'one year' };
  const first = c => c.pl.findIndex(v => v);
  /* the last `len` weeks, starting on a week where both have a price; each line is the value of $1,000 put in on that week */
  const span = (a, b, len) => {
    let s = LG.length - len; while (s < LG.length && !(a.pl[s] && b.pl[s])) s++;
    const val = c => c.pl.slice(s).map(v => v ? 1000 * v / c.pl[s] : null), end = v => v.filter(x => x !== null).pop();
    const A = val(a), B = val(b);
    return { s, len, yrs: YRS[len], dates: LG.slice(s), A, B, mA: end(A) / 10 - 100, mB: end(B) / 10 - 100 };
  };
  const lens = (a, b) => LENS.filter(l => LG.length - l >= Math.max(first(a), first(b)));
  /* the period that pulls the two lines furthest apart, so every pair is readable */
  const best = (a, b) => lens(a, b).map(l => span(a, b, l)).sort((x, y) => Math.abs(y.mA - y.mB) - Math.abs(x.mA - x.mB))[0];
  const round = (a, b, rand, w) => {
    w = w || best(a, b);
    return rand() < .5 ? { a, b, w } : { a: b, b: a, w: { ...w, A: w.B, B: w.A, mA: w.mB, mB: w.mA } };
  };
  /* a famous collapse (fallen.js): a company that went bust since 2007 against one that came through the same years */
  const FALLEN = BP.FALLEN || [];
  const collapse = (f, rand) => {
    const val = px => px.map(v => v ? 1000 * v / px[0] : null), end = v => v.filter(x => x !== null).pop();
    const len = f.dates.length, A = val(f.A), B = val(f.B);
    const yrs = len >= 150 ? 'three years' : len >= 100 ? 'two years' : Math.round(len * 7 / 30.44) + ' months';
    const co = c => ({ n: c.n, t: c.t, sector: c.sector, known: c.known });
    return { ...round(co(f), co(f.peer), rand, { s: 0, len, yrs, dates: f.dates, A, B, mA: end(A) / 10 - 100, mB: end(B) / 10 - 100 }), fall: f };
  };
  /* free play: random pairs over a random period, at least 25 points apart, plus one famous collapse at a random spot */
  const rounds = (N, rand = Math.random) => {
    const out = [], used = new Set(), pool = BP.shuffle(POOL, rand), M = FALLEN.length ? N - 1 : N;
    for (const a of pool) {
      if (out.length >= M) break; if (used.has(a)) continue;
      for (const b of pool) {
        if (b === a || used.has(b)) continue;
        const ls = lens(a, b); if (!ls.length) continue;
        const w = span(a, b, ls[Math.floor(rand() * ls.length)]);
        if (Math.abs(w.mA - w.mB) < 25) continue;
        used.add(a); used.add(b); out.push(round(a, b, rand, w)); break;
      }
    }
    if (FALLEN.length) out.splice(Math.floor(rand() * (out.length + 1)), 0, collapse(FALLEN[Math.floor(rand() * FALLEN.length)], rand));
    return out;
  };
  /* puzzle #n's ten companies, dealt so none comes back until every company has been used, and never two days running */
  const daily = n => ARCADE.deal('ghost', n, [{ pool: POOL, count: 10 }])[0];
  const dailyRounds = (n, rand) => { const cs = daily(n), out = []; for (let i = 0; i + 1 < cs.length; i += 2) out.push(round(cs[i], cs[i + 1], rand)); return out; };
  return { POOL, rounds, daily, dailyRounds };
};
BP.ghostYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const K = BP.ghostKit(), rs = K.dailyRounds(y.n, ARCADE.rng('ghost' + y.key)), rand = ARCADE.rng('fact' + y.key);
  const facts = rs.map(r => {
    const [c, m] = Math.abs(r.w.mA) >= Math.abs(r.w.mB) ? [r.a, r.w.mA] : [r.b, r.w.mB];
    return `$1,000 in ${c.n} ${r.w.len >= 104 ? r.w.yrs : 'a year'} earlier ended up as $${Math.round(1000 * (1 + m / 100)).toLocaleString('en-US')}${c.known && c.known.length ? `. It's best known for ${c.known.slice(0, 2).join(' and ')}` : ''}.`;
  });
  return { n: y.n, items: rs.map(r => `A: ${r.a.n} · B: ${r.b.n}`), fact: facts[Math.floor(rand() * facts.length)] || '' };
};
BP.G.ghost = function (app, opt) {
  const N = 5, $ = id => app.querySelector('#' + id), K = BP.ghostKit(), CA = '#ffc629', CB = '#ff6fb1';
  let daily = !!(opt && opt.daily);
  app.innerHTML = BP.head('ghost', `Two stocks, one chart. Line A and line B each show what $1,000 put into a company grew (or shrank) to over the same stretch of time. Here are the two companies: which one drew line A?`) + `
  <section class="stage" style="--c:#3a4fd8" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Think about the story</b><p>Which company rode the AI boom? Which one is a steady drink or grocery business? The bumpier, steeper line is usually the riskier business.</p></div><div><b>Use the market lines</b><p>Numbered dashed lines mark market-wide events. A stock that crashed when a cheap Chinese AI model appeared is probably a chip company.</p></div><div><b>Score</b><p>100 for each right call, ${N} charts. Right calls in a row multiply your points, up to ×2 at five.</p></div></div>`;
  let rounds, t, score, log, cb;
  const MAX = ARCADE.comboMax(100, N);
  const fmt = m => '$' + Math.round(1000 * (1 + m / 100)).toLocaleString('en-US');
  const card = (c, k) => `<button data-o="${k}"><span class="gname">${BP.esc(c.n)}</span><small>${BP.esc(c.t)} · ${BP.esc(c.sector || '')}${c.known && c.known.length ? ` · ${BP.esc(c.known.slice(0, 2).join(', '))}` : ''}</small></button>`;
  function start(isDaily) {
    daily = isDaily === true;
    const d = ARCADE.day();
    rounds = daily ? K.dailyRounds(d.n, ARCADE.rng('ghost' + d.key)) : K.rounds(N);
    t = 0; score = 0; log = [];
    const saved = daily && ARCADE.daily.load('stockjock');
    if (saved) { log = saved.res || []; t = log.length; score = log.reduce((s, l) => s + +l[2], 0); if (saved.done || t >= N) { finish(true); return; } }
    cb = ARCADE.combo(log.map(l => l[1] !== 'Missed'));
    draw();
  }
  function draw() {
    const { a, b, w, fall } = rounds[t], rand = ARCADE.rng('opts' + a.t + b.t);
    const opts = rand() < .5 ? [a, b] : [b, a];
    /* no market lines on a collapse chart: one of them could name the company */
    const mac = fall ? [] : BP.macroFor(w.dates).map((m, j) => ({ i: m.i, n: String(j + 1), t: m.t }));
    $('body').innerHTML = `<div class="bar"><span>Chart ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Score ${score}${cb.tag()}</span></div>
      ${fall ? `<p class="gfall">Famous collapse: one of these two companies went bust.</p>` : ''}
      <p class="ctitle">Which company drew line <b style="color:${CA}">A</b>?</p>
      <div class="panel">${BP.chart([{ px: w.A, col: CA, w: 3.5, tag: 'A' }, { px: w.B, col: CB, w: 3.5, tag: 'B' }], { label: 'Two unlabelled lines, A and B: the value of $1,000 invested in each company', dates: w.dates, vlines: mac, price: true })}
      <div class="glegend"><span><i style="background:${CA}"></i>Line A ends at <b class="mono">${fmt(w.mA)}</b></span><span><i style="background:${CB}"></i>Line B ends at <b class="mono">${fmt(w.mB)}</b></span></div>
      <p class="src" style="text-align:left;margin-top:6px">$1,000 put into each stock on ${BP.date(w.dates[0])}, to ${BP.date(w.dates[w.dates.length - 1])} (${w.yrs}).</p>
      ${mac.length ? `<ol class="pins">${mac.map(m => `<li class="mk"><b>${m.n}</b><span>${BP.esc(m.t)}</span></li>`).join('')}</ol>` : ''}
      <p class="gq">Tap the company that drew line <b style="color:${CA}">A</b>. The other one drew line <b style="color:${CB}">B</b>.</p>
      <div class="opts">${opts.map((c, k) => card(c, k)).join('')}</div></div>`;
    app.querySelectorAll('[data-o]').forEach(btn => btn.onclick = () => answer(opts, opts[+btn.dataset.o]));
  }
  function answer(opts, p) {
    const { a, b, w, fall } = rounds[t], ok = p === a, h = ok ? cb.hit(100) : (cb.miss(), null), pts = h ? h.pts : 0; score += pts;
    log.push([`${a.t} vs ${b.t}`, ok ? 'Right' : 'Missed', String(pts)]);
    if (daily) ARCADE.daily.save('stockjock', { res: log });
    app.querySelectorAll('[data-o]').forEach(btn => {
      const c = opts[+btn.dataset.o], isA = c === a; btn.disabled = true;
      btn.classList.add(c === p ? (ok ? 'ok' : 'no') : (ok ? 'dim' : 'ok'));
      btn.insertAdjacentHTML('afterbegin', `<em class="gtag" style="background:${isA ? CA : CB}">${isA ? 'A' : 'B'}</em>`);
      btn.querySelector('small').textContent = `${c.t} · $1,000 became ${fmt(isA ? w.mA : w.mB)} (${BP.pct(isA ? w.mA : w.mB, 1)})`;
    });
    $('body').querySelector('.panel').insertAdjacentHTML('beforeend', `<p class="msg"><b>${ok ? `Correct, +${pts}.` : 'Swapped.'}</b> Line A was ${BP.esc(a.n)} and line B was ${BP.esc(b.n)}.</p>
      ${fall ? `<p class="msg">${BP.esc(fall.fact)}</p>` : ''}
      <p class="src">Weekly average closing prices, adjusted for stock splits. Source: SEC fails-to-deliver data.</p><button class="go" id="nx">${t + 1 < N ? 'Next chart' : 'See final score'}</button>`);
    const mine = [...app.querySelectorAll('[data-o]')].find(btn => opts[+btn.dataset.o] === p); if (h) ARCADE.fx.good(mine, '+' + pts, h); else ARCADE.fx.bad(mine);
    $('nx').onclick = () => { t++; t < N ? draw() : finish(); }; $('nx').focus();
  }
  function finish(revisit) {
    const grid = log.map(l => l[1] === 'Right' ? '🟩' : '🟥').join(''), rank = score >= MAX * .7 ? 'Chart whisperer' : score >= MAX * .4 ? 'Technical analyst' : score >= MAX * .13 ? 'Squinting at candles' : 'Reads charts upside down';
    BP.end($('body'), { id: 'ghost', right: log.filter(l => l[1] === 'Right').length, of: N, total: score, max: MAX, rank, head: ['Pair', 'Call', 'Points'], rows: log, share: grid, label: daily ? 'Daily puzzle #' + ARCADE.day().n : '',
      again: () => start(false), daily: daily ? { id: 'stockjock', grid, revisit, yesterday: BP.ghostYesterday() } : null });
  }
  start(daily);
};
