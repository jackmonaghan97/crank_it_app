window.BP = window.BP || {}; BP.G = BP.G || {};
BP.G.ghost = function (app) {
  const N = 5, $ = id => app.querySelector('#' + id), LG = BP.META.lgrid;
  const weeks = c => c.pl ? c.pl.filter(v => v).length : 0;
  const POOL = BP.CO.filter(c => weeks(c) >= 60 && c.mc);
  /* chart from the first week with a price, up to five years */
  const view = c => { const s = c.pl.findIndex(v => v); return { px: c.pl.slice(s), dates: LG.slice(s), s }; };
  const move = c => { const v = view(c); return (v.px[v.px.length - 1] / v.px[0] - 1) * 100; };
  app.innerHTML = BP.head('ghost', `An unlabelled price chart covering up to five years. Numbered pins mark the stock's biggest moments, and lettered lines mark market-wide events. Which of the four companies drew it? A hint shows the sector and size, but halves the points.`) + `
  <section class="stage" style="--c:#3a4fd8" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Read the pins</b><p>A huge jump after a results release, a slide when the top boss changed. The pins come from the company's own SEC filings.</p></div><div><b>Use the market lines</b><p>Did it crash in the AI chip scare or shrug off the tariff shock? That says a lot about the business.</p></div><div><b>Score</b><p>200 for a clean call, 100 with the hint, ${N} charts.</p></div></div>`;
  let rounds, t, score, log, hint;
  function start() {
    const g = BP.shuffle(POOL).slice(0, N);
    rounds = g.map(c => ({ c, opts: BP.shuffle([c, ...BP.shuffle(POOL.filter(o => o !== c && Math.abs(move(o) - move(c)) >= 8)).slice(0, 3)]) }));
    t = 0; score = 0; log = []; draw();
  }
  function draw() {
    const { c, opts } = rounds[t], v = view(c), mv = move(c); hint = false;
    const marks = (c.ev || []).filter(e => e[0] >= v.s).map((e, j) => ({ i: e[0] - v.s, n: String(j + 1), t: e[1] }));
    const mac = BP.macroFor(v.dates).map((m, j) => ({ i: m.i, n: String.fromCharCode(65 + j), t: m.t }));
    $('body').innerHTML = `<div class="bar"><span>Chart ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Score ${score}</span></div>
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
    const { c, opts } = rounds[t], ok = p === c, pts = ok ? (hint ? 100 : 200) : 0; score += pts;
    log.push([c.n, ok ? (hint ? 'With hint' : 'Clean call') : 'Missed', String(pts)]);
    app.querySelectorAll('[data-o]').forEach(b => { const o = opts[+b.dataset.o]; b.disabled = true; if (o === c) b.classList.add('ok'); else if (o === p) b.classList.add('no'); b.querySelector('small').textContent = `${o.t} · ${BP.pct(move(o), 1)} on its own chart`; });
    const hb = $('hb'); if (hb) hb.remove();
    const known = c.known && c.known.length ? ` Best known for ${BP.esc(c.known.slice(0, 2).join(' and '))}.` : '';
    $('body').querySelector('.panel').insertAdjacentHTML('beforeend', `<p class="msg"><b>${ok ? `Correct, +${pts}.` : 'Not this one.'}</b> It was ${BP.esc(c.n)} (${BP.esc(c.t)}).${known}</p>
      <p class="src">Weekly average closing prices, adjusted for stock splits. Source: SEC fails-to-deliver data; pins from the company's SEC filings.</p><button class="go" id="nx">${t + 1 < N ? 'Next chart' : 'See final score'}</button>`);
    $('nx').onclick = () => { t++; t < N ? draw() : finish(); }; $('nx').focus();
  }
  function finish() {
    const max = N * 200, rank = score >= 800 ? 'Chart whisperer' : score >= 500 ? 'Technical analyst' : score >= 200 ? 'Squinting at candles' : 'Reads charts upside down';
    BP.end($('body'), { id: 'ghost', total: score, max, rank, head: ['Company', 'Call', 'Points'], rows: log, share: log.map(l => l[1] === 'Clean call' ? '🟩' : l[1] === 'With hint' ? '🟨' : '🟥').join(''), again: start });
  }
  start();
};
