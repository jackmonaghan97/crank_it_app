window.BP = window.BP || {}; BP.G = BP.G || {};
/* shared by the game and the daily puzzle (shared/daily.js, id 'stockjock'): the companies with enough price history,
   in ticker order so a date seed picks the same companies for everyone */
BP.ghostKit = () => {
  const LG = BP.META.lgrid, weeks = c => c.pl ? c.pl.filter(v => v).length : 0;
  const POOL = BP.CO.filter(c => weeks(c) >= 60 && c.mc).sort((a, b) => a.t < b.t ? -1 : 1);
  /* chart from the first week with a price, up to five years */
  const view = c => { const s = c.pl.findIndex(v => v); return { px: c.pl.slice(s), dates: LG.slice(s), s }; };
  const move = c => { const v = view(c); return (v.px[v.px.length - 1] / v.px[0] - 1) * 100; };
  /* cs: the companies to use (the daily's, from ARCADE.deal); otherwise N at random */
  const rounds = (N, rand = Math.random, cs) => (cs || BP.shuffle(POOL, rand).slice(0, N))
    .map(c => ({ c, opts: BP.shuffle([c, ...BP.shuffle(POOL.filter(o => o !== c && Math.abs(move(o) - move(c)) >= 8), rand).slice(0, 3)], rand) }));
  /* puzzle #n's companies: dealt so none comes back until every company has been used, and never two days running */
  const daily = n => ARCADE.deal('ghost', n, [{ pool: POOL, count: 5 }])[0];
  return { POOL, view, move, rounds, daily };
};
BP.ghostYesterday = () => {
  const y = ARCADE.day(-1); if (y.n < 1) return null;
  const K = BP.ghostKit(), cs = K.daily(y.n), rand = ARCADE.rng('fact' + y.key), facts = [];
  for (const c of cs) {
    const v = K.view(c), mv = K.move(c), yrs = Math.round(v.dates.length / 52);
    if (Math.abs(mv) >= 50) facts.push(`${c.n} ${mv > 0 ? 'rose' : 'fell'} ${BP.pct(Math.abs(mv))} over the ${yrs}-year chart${c.known && c.known.length ? `. It's best known for ${c.known.slice(0, 2).join(' and ')}` : ''}.`);
    else if (c.known && c.known.length) facts.push(`${c.n} (${c.t}) is best known for ${c.known.slice(0, 3).join(', ')}.`);
  }
  return { n: y.n, items: cs.map(c => `${c.n} (${c.t})`), fact: facts.length ? facts[Math.floor(rand() * facts.length)] : '' };
};
BP.G.ghost = function (app, opt) {
  const N = 5, $ = id => app.querySelector('#' + id), K = BP.ghostKit(), view = K.view, move = K.move;
  let daily = !!(opt && opt.daily);
  app.innerHTML = BP.head('ghost', `An unlabelled price chart covering up to five years. Numbered pins mark the stock's biggest moments, and lettered lines mark market-wide events. Which of the four companies drew it? A hint shows the sector and size, but halves the points.`) + `
  <section class="stage" style="--c:#3a4fd8" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Read the pins</b><p>A huge jump after a results release, a slide when the top boss changed. The pins come from the company's own SEC filings.</p></div><div><b>Use the market lines</b><p>Did it crash in the AI chip scare or shrug off the tariff shock? That says a lot about the business.</p></div><div><b>Score</b><p>200 for a clean call, 100 with the hint, ${N} charts. Right calls in a row multiply your points, up to ×2 at five.</p></div></div>`;
  let rounds, t, score, log, hint, cb;
  const MAX = ARCADE.comboMax(200, N);
  function start(isDaily) {
    daily = isDaily === true;
    const d = ARCADE.day();
    rounds = daily ? K.rounds(N, ARCADE.rng('ghost' + d.key), K.daily(d.n)) : K.rounds(N);
    t = 0; score = 0; log = [];
    const saved = daily && ARCADE.daily.load('stockjock');
    if (saved) { log = saved.res || []; t = log.length; score = log.reduce((s, l) => s + +l[2], 0); if (saved.done || t >= N) { finish(true); return; } }
    cb = ARCADE.combo(log.map(l => l[1] !== 'Missed'));
    draw();
  }
  function draw() {
    const { c, opts } = rounds[t], v = view(c), mv = move(c); hint = false;
    const marks = (c.ev || []).filter(e => e[0] >= v.s).map((e, j) => ({ i: e[0] - v.s, n: String(j + 1), t: e[1] }));
    const mac = BP.macroFor(v.dates).map((m, j) => ({ i: m.i, n: String.fromCharCode(65 + j), t: m.t }));
    $('body').innerHTML = `<div class="bar"><span>Chart ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Score ${score}${cb.tag()}</span></div>
      <p class="ctitle">Whose chart is this? <span class="mono ${BP.cls(mv)}" style="background:#fff;border-radius:10px;padding:0 8px;font-size:.8em">${BP.pct(mv, 1)}</span></p>
      <div class="panel">${BP.chart([{ px: v.px, col: '#ffc629', w: 3 }], { label: 'Mystery company price chart', dates: v.dates, marks, vlines: mac, price: true })}
      <p class="src" style="text-align:left;margin-top:8px">${BP.date(v.dates[0])} to ${BP.date(v.dates[v.dates.length - 1])}</p>
      <ol class="pins">${marks.map(m => `<li><b>${m.n}</b><span>${BP.date(v.dates[m.i]).replace(/^\d+ /, '')}: ${BP.esc(m.t)}</span></li>`).join('')}${mac.map(m => `<li class="mk"><b>${m.n}</b><span>${BP.esc(m.t)}</span></li>`).join('')}</ol>
      <p id="hn" class="src" style="text-align:left"><button class="btn" id="hb" style="min-height:40px;background:#eef1fb">Show hint (half points)</button></p>
      <div class="opts">${opts.map((o, k) => `<button data-o="${k}">${BP.esc(o.n)}<small>${BP.esc(o.t)}</small></button>`).join('')}</div></div>`;
    $('hb').onclick = () => { hint = true; $('hn').innerHTML = `<b>Hint:</b> ${BP.esc(c.sector)} · market cap ${BP.money(c.mc)}`; };
    app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => answer(opts[+b.dataset.o]));
  }
  function answer(p) {
    const { c, opts } = rounds[t], ok = p === c, h = ok ? cb.hit(hint ? 100 : 200) : (cb.miss(), null), pts = h ? h.pts : 0; score += pts;
    const near = !ok && Math.abs(move(p) - move(c)) < 20;
    log.push([c.n, ok ? (hint ? 'With hint' : 'Clean call') : 'Missed', String(pts)]);
    if (daily) ARCADE.daily.save('stockjock', { res: log });
    app.querySelectorAll('[data-o]').forEach(b => { const o = opts[+b.dataset.o]; b.disabled = true; if (o === c) b.classList.add('ok'); else if (o === p) b.classList.add('no'); b.querySelector('small').textContent = `${o.t} · ${BP.pct(move(o), 1)} on its own chart`; });
    const hb = $('hb'); if (hb) hb.remove();
    const known = c.known && c.known.length ? ` Best known for ${BP.esc(c.known.slice(0, 2).join(' and '))}.` : '';
    $('body').querySelector('.panel').insertAdjacentHTML('beforeend', `<p class="msg"><b>${ok ? `Correct, +${pts}.` : 'Not this one.'}</b> It was ${BP.esc(c.n)} (${BP.esc(c.t)}).${known}</p>${near ? ARCADE.nearHtml(`${p.n}'s chart moved almost the same: ${BP.pct(move(p), 1)} against ${BP.pct(move(c), 1)}.`) : ''}
      <p class="src">Weekly average closing prices, adjusted for stock splits. Source: SEC fails-to-deliver data; pins from the company's SEC filings.</p><button class="go" id="nx">${t + 1 < N ? 'Next chart' : 'See final score'}</button>`);
    const mine = [...app.querySelectorAll('[data-o]')].find(b => opts[+b.dataset.o] === p); if (h) ARCADE.fx.good(mine, '+' + pts, h); else if (near) ARCADE.fx.near(mine); else ARCADE.fx.bad(mine);
    $('nx').onclick = () => { t++; t < N ? draw() : finish(); }; $('nx').focus();
  }
  function finish(revisit) {
    const grid = log.map(l => l[1] === 'Clean call' ? '🟩' : l[1] === 'With hint' ? '🟨' : '🟥').join(''), max = MAX, rank = score >= MAX * .7 ? 'Chart whisperer' : score >= MAX * .4 ? 'Technical analyst' : score >= MAX * .13 ? 'Squinting at candles' : 'Reads charts upside down';
    BP.end($('body'), { id: 'ghost', right: log.filter(l => l[1] !== 'Missed').length, of: N, total: score, max, rank, head: ['Company', 'Call', 'Points'], rows: log, share: grid, label: daily ? 'Daily puzzle #' + ARCADE.day().n : '',
      again: () => start(false), daily: daily ? { id: 'stockjock', grid, revisit, yesterday: BP.ghostYesterday() } : null });
  }
  start(daily);
};
