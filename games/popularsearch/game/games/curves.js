/* Curve Match: four unlabelled curves from one Trends export, all on that export's shared 0-100 scale, and four terms; match them. */
window.PS = window.PS || {}; PS.G = PS.G || {};
PS.G.curves = function (app) {
  const D = PS.DATA, PLAN = [1, 1, 2, 2, 3], SKIP = new Set(['ChatGPT']), PER = 50, KEYS = 'ABCD', COLS = ['#ff5a36', '#2f49ff', '#14a85f', '#b04ad8'], $ = id => app.querySelector('#' + id);
  app.innerHTML = `<h2 style="color:var(--bl)">Curve Match</h2><p class="lede">Four interest-over-time curves, ${PS.esc(PS.span())}, all on the same scale: 100 is the busiest month of any of the four. Tap a term, then tap the curve it drew. Look for the giveaways: a pandemic spike, a viral month, a holiday that comes back every year. ${PER} points per correct match, and perfect rounds in a row multiply them, up to ×2 at five.</p><section id="body" aria-live="polite"></section>`;

  /* Every round is four terms from one export, so all four curves share the export's scale. Exports have four or five
     terms; from a five-term one, each round draws four. Flat, no-data terms (and SKIP) can't be picked. The four are
     rescaled so 100 is the busiest month of any of them, as with a four-term export. */
  const SETS = D.groups.map((g, gi) => ({ g: gi, terms: g.terms.filter((x, j) => Math.max(...g.v[j]) > 1 && !SKIP.has(x)) }))
    .filter(s => s.terms.length >= 4);
  let rounds, t, score, log, okd, as, sel, cb, base, last;
  function pick() {
    const out = [];
    for (const st of PS.shuffle(SETS).slice(0, PLAN.length)) {
      const terms = PS.shuffle(st.terms).slice(0, 4).map(x => [x, x]);
      const k = 100 / Math.max(...terms.map(x => Math.max(...PS.ser(x[1], st.g))));
      out.push({ g: st.g, k, curves: PS.shuffle(terms), terms: PS.shuffle(terms) });
    }
    return out;
  }
  /* a term's curve on the round's scale: whole numbers, with "<1" kept as 0.5 */
  const curve = (x, R) => PS.ser(x, R.g).map(v => v && Math.max(.5, Math.round(v * R.k)));
  function start() { rounds = pick(); t = 0; score = 0; base = 0; log = []; okd = []; cb = ARCADE.combo(); ask(); }
  const head = () => `<div class="bar"><span>Round ${t + 1} of ${rounds.length}</span><div class="dots">${PS.dots(rounds.length, t, okd)}</div><span>${score} pts${cb.tag()}</span></div>`;
  function ask() { as = [null, null, null, null]; sel = null; render(false); }
  function render(done) {
    const R = rounds[t];
    const card = (c, i) => {
      const got = as[i], right = done && got && got[1] === c[1];
      return `<button class="cv ${done ? (right ? 'ok' : 'no') : ''}" data-c="${i}" ${done ? 'disabled' : ''} aria-label="Curve ${KEYS[i]}${got ? ', matched to ' + PS.esc(got[0]) : ''}">
        <div class="lab"><span class="k">${KEYS[i]}</span><span class="t ${got ? 'f' : ''}">${got ? PS.term(got[0]) : 'Tap a term, then here'}</span>${done && !right ? `<span class="fix">${PS.esc(c[0])}</span>` : ''}</div>
        ${PS.chart([{ v: curve(c[1], R), col: COLS[i], w: 2.2 }], { max: 100, small: true, label: 'Curve ' + KEYS[i] })}</button>`;
    };
    const placed = new Set(as.filter(Boolean).map(x => x[1]));
    $('body').innerHTML = head() + (done ? '' : `<p class="hint">${sel ? `Now tap the curve for <b>${PS.esc(sel[0])}</b>.` : 'Pick a term first.'}</p>
      <div class="chips">${R.terms.map((x, j) => `<button class="chip ${sel && sel[1] === x[1] ? 'on' : ''} ${placed.has(x[1]) ? 'used' : ''}" data-t="${j}">${PS.term(x[0])}</button>`).join('')}</div>`) +
      `<div class="cgrid">${R.curves.map(card).join('')}</div>` +
      (done ? `<p class="src">Worldwide monthly search interest, all four on one scale (100 = the busiest month of any of them). Data source: Google Trends. Hover or tap a curve for any month.</p><button class="go" id="nx">${t + 1 < rounds.length ? 'Next round' : 'See my score'}</button>`
        : `<p style="margin-top:14px"><button class="go t" id="ck" ${as.every(Boolean) ? '' : 'disabled'}>Check my matches</button></p>`);
    PS.mount($('body'));
    if (done) {
      if (last.near) $('nx').insertAdjacentHTML('beforebegin', ARCADE.nearHtml('Just two curves swapped.'));
      if (last.h) ARCADE.fx.good($('body').querySelector('.cgrid'), '+' + last.pts, last.h); else if (last.near) ARCADE.fx.near($('body').querySelector('.cgrid')); else ARCADE.fx.bad($('body').querySelector('.cgrid'));
      $('nx').onclick = () => { t++; t < rounds.length ? ask() : finish(); }; $('nx').focus({ preventScroll: true }); return;
    }
    app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const x = R.terms[+b.dataset.t]; sel = x; render(false); });
    app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const i = +b.dataset.c;
      if (sel) { as = as.map(x => x && x[1] === sel[1] ? null : x); as[i] = sel; sel = R.terms.find(x => !as.some(y => y && y[1] === x[1])) || null; }
      else if (as[i]) { sel = as[i]; as[i] = null; }
      render(false);
    });
    if ($('ck')) $('ck').onclick = check;
  }
  function check() {
    const R = rounds[t], hits = R.curves.filter((c, i) => as[i] && as[i][1] === c[1]).length;
    const h = hits === 4 ? cb.hit(4 * PER) : (cb.miss(), null), pts = h ? h.pts : hits * PER;
    /* a near miss: two right and the other two swapped */
    const wrong = R.curves.map((c, i) => i).filter(i => !(as[i] && as[i][1] === R.curves[i][1]));
    const near = wrong.length === 2 && as[wrong[0]][1] === R.curves[wrong[1]][1] && as[wrong[1]][1] === R.curves[wrong[0]][1];
    score += pts; base += hits * PER; okd.push(hits === 4); last = {h, near, pts};
    log.push([R.curves.map(c => c[0]).join(', '), `${hits} of 4`, '+' + pts]);
    render(true);
  }
  function finish() {
    const max = ARCADE.comboMax(4 * PER, rounds.length), r = base / (rounds.length * 4 * PER);
    const rank = r === 1 ? 'Curve whisperer' : r >= .75 ? 'Spike spotter' : r >= .5 ? 'Trend tourist' : 'Flatliner';
    PS.end($('body'), { id: 'curves', right: log.reduce((a, l) => a + +l[1][0], 0), of: 4 * rounds.length, total: score, max, rank, head: ['Terms', 'Matched', 'Points'], rows: log, share: log.map(l => ['⬜', '🟥', '🟧', '🟨', '🟩'][+l[1][0]]).join(''), again: start });
  }
  start();
};
