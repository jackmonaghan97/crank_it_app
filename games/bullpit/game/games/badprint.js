window.BP = window.BP || {}; BP.G = BP.G || {};
BP.G.badprint = function (app) {
  const N = 5, $ = id => app.querySelector('#' + id);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const tc = s => s.toLowerCase().replace(/\b[a-z]/g, m => m.toUpperCase()).replace(/\/[A-Z][a-z]+\/?$/, '').trim();
  const norm = s => s.toLowerCase().replace(/[^a-z]/g, '').replace(/(inc|corp|corporation|co|ltd|plc|holdings?|company)$/g, '');
  BP.CO.forEach(c => { c.fnx = (c.fn || []).map(tc).filter(f => norm(f) !== norm(c.n) && !norm(c.n).startsWith(norm(f))); });
  const rnd = (a, b) => a + Math.random() * (b - a), pickOther = (vals, real) => BP.shuffle(vals.filter(v => v && v !== real))[0];
  const scale = v => v * (Math.random() < .5 ? rnd(.4, .65) : rnd(1.6, 2.5));
  const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
  /* fact types. easy = relatable for people who don't follow every company */
  const F = {
    ceo: { cat: () => 'Run by', easy: 1, has: c => c.ceo, real: c => c.ceo, fake: c => pickOther(BP.CO.map(o => o.ceo), c.ceo), txt: v => v, src: 'Company leadership, late 2026' },
    known: { cat: () => 'Famous for', easy: 1, has: c => c.known && c.known.length, real: c => list(c.known.slice(0, 2)), fake: c => pickOther(BP.CO.filter(o => o.sector !== c.sector && o.known && o.known.length).map(o => list(o.known.slice(0, 2))), list(c.known.slice(0, 2))), txt: v => v, src: 'Best-known products and brands' },
    mkt: { cat: () => 'Most of its money comes from', easy: 1, has: c => c.mkt, real: c => c.mkt, fake: c => pickOther(BP.CO.filter(o => o.sector !== c.sector).map(o => o.mkt), c.mkt), txt: v => v, src: 'Largest business line or market' },
    hq: { cat: () => 'Headquarters', easy: 1, has: c => c.city && c.hq, real: c => `${c.city}, ${c.hq}`, fake: c => pickOther(BP.CO.map(o => o.city && o.hq ? `${o.city}, ${o.hq}` : null), `${c.city}, ${c.hq}`), txt: v => v, src: 'Business address on SEC filings' },
    fn: { cat: () => 'Once called', easy: 1, has: c => c.fnx.length, real: c => c.fnx[0], fake: c => pickOther(BP.CO.flatMap(o => o === c ? [] : o.fnx), c.fnx[0]), txt: v => `"${v}"`, src: 'Former names, SEC EDGAR' },
    pay: { cat: c => `CEO's total pay for ${c.payy}`, has: c => c.pay, real: c => c.pay, fake: c => scale(c.pay), txt: v => `$${v >= 10 ? v.toFixed(0) : v.toFixed(1)} million`, src: 'Pay-versus-performance table in the proxy statement, SEC EDGAR' },
    rev: { cat: c => `Revenue, fiscal ${c.fy}`, has: c => c.rev > .05, real: c => c.rev, fake: c => scale(c.rev), txt: v => BP.money(v), src: 'Annual report, SEC EDGAR' },
    rev5: { cat: c => `Revenue five years earlier, fiscal ${c.fy - 5}`, has: c => c.rev5 > .05, real: c => c.rev5, fake: c => scale(c.rev5), txt: v => BP.money(v), src: 'Annual report from five years earlier, SEC EDGAR' },
    mc: { cat: () => 'Stock-market value', has: c => c.mc, real: c => c.mc, fake: c => scale(c.mc), txt: v => `about ${BP.money(v)}`, src: 'Shares outstanding (SEC EDGAR) × latest price' },
    mv: { cat: () => 'Stock price, last six months', has: c => c.mv !== null && c.mv !== undefined, real: c => c.mv, fake: c => Math.abs(c.mv) > 8 && Math.random() < .5 ? -c.mv : c.mv + (Math.random() < .5 ? -1 : 1) * rnd(18, 35), txt: v => `${v >= 0 ? 'up' : 'down'} ${Math.abs(v).toFixed(0)}%`, src: 'Closing prices, SEC fails-to-deliver data' },
    fye: { cat: () => 'Financial year ends in', has: c => c.fye, real: c => MONTHS[+c.fye.slice(0, 2) - 1], fake: c => pickOther(MONTHS, MONTHS[+c.fye.slice(0, 2) - 1]), txt: v => v, src: 'Fiscal year end, SEC EDGAR' }
  };
  const CHEERS = ['Sharp eye!', 'Nailed it.', 'The desk is impressed.', 'Auditor instincts.', 'Caught red-handed.', 'Nothing gets past you.'];
  const SOFT = ['So close.', 'Sneaky one.', 'That fake was well hidden.', 'Even the pros miss that one.'];
  /* no company twice for the same player on the same day */
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const seenGet = () => { const s = BP.store.get('bp_badprint_seen'); return s && s.day === today() ? s.t : []; };
  const seenAdd = t => BP.store.set('bp_badprint_seen', { day: today(), t: [...seenGet(), t] });
  app.innerHTML = BP.head('badprint', `Four facts about a Nasdaq-100 company: its boss, what it's famous for, where it makes its money, and a few numbers from its filings. Three are true. <b>One is a bad print.</b> Find it.`) + `
  <section class="stage" style="--c:#7a3fd0" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Trust your gut</b><p>Does that boss, product or market really fit this company? Fakes are borrowed from other companies.</p></div><div><b>Numbers lie loudly</b><p>A fake number is usually off by half or double.</p></div><div><b>Score</b><p>200 for each catch. Catches in a row multiply it: ×1.25, ×1.5, up to ×2 at five. New companies every game, all day.</p></div></div>`;
  let rounds, t, score, log, cb, fresh;
  function make(c) {
    const keys = Object.keys(F).filter(k => F[k].has(c));
    const easy = BP.shuffle(keys.filter(k => F[k].easy)), hard = BP.shuffle(keys.filter(k => !F[k].easy));
    const ne = Math.min(easy.length, 2 + (Math.random() < .5));
    let pick = [...easy.slice(0, ne), ...hard].slice(0, 4);
    if (pick.length < 4) pick = pick.concat(easy.slice(ne)).slice(0, 4);
    pick = BP.shuffle(pick);
    const fakeable = pick.filter(k => F[k].fake(c) !== undefined), pool = fakeable.filter(k => F[k].easy);
    const fk = (pool.length && Math.random() < .65 ? BP.shuffle(pool) : BP.shuffle(fakeable))[0];
    return { c, fk, facts: pick.map(k => { const v = k === fk ? F[k].fake(c) : F[k].real(c); return { k, fake: k === fk, text: F[k].txt(v, c), truth: F[k].txt(F[k].real(c), c) }; }) };
  }
  function start() {
    const ok = BP.CO.filter(c => Object.keys(F).filter(k => F[k].has(c)).length >= 5);
    let pool = ok.filter(c => !seenGet().includes(c.t)); fresh = false;
    if (pool.length < N) { BP.store.set('bp_badprint_seen', { day: today(), t: [] }); pool = ok; fresh = true; }
    rounds = BP.shuffle(pool).slice(0, N).map(make); t = 0; score = 0; log = []; cb = ARCADE.combo(); draw();
  }
  function draw() {
    const r = rounds[t];
    $('body').innerHTML = `<div class="bar"><span>Company ${t + 1} of ${N}</span><div class="dots">${BP.dots(N, t)}</div><span class="mono">Score ${score}${cb.tag()}</span></div>
      ${fresh && !t ? `<p class="msg" style="font-size:14px;opacity:.9">You've met every company today. Shuffling a fresh deck.</p>` : ''}
      <p class="ctitle">${BP.esc(r.c.n)} <span style="opacity:.75;font-size:.6em">${BP.esc(r.c.t)}</span></p>
      <div class="panel"><p style="margin:0;font-weight:600">Tap the bad print.</p>
      <div class="facts">${r.facts.map((f, k) => `<button class="fact" data-o="${k}"><span class="cat">${BP.esc(F[f.k].cat(r.c))}</span><span class="ft">${BP.esc(f.text)}</span></button>`).join('')}</div></div>`;
    app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => answer(+b.dataset.o));
  }
  function answer(k) {
    const r = rounds[t], ok = r.facts[k].fake, f = r.facts.find(x => x.fake);
    const h = ok ? cb.hit(200) : (cb.miss(), null), pts = h ? h.pts : 0; score += pts; seenAdd(r.c.t);
    log.push([r.c.n, ok ? (h.n > 1 ? `Caught it (${h.n} in a row)` : 'Caught it') : 'Missed', String(pts)]);
    app.querySelectorAll('[data-o]').forEach(b => { const x = r.facts[+b.dataset.o]; b.disabled = true; b.classList.add(x.fake ? 'no' : 'ok'); b.insertAdjacentHTML('beforeend', `<span class="stamp">${x.fake ? 'BAD PRINT' : 'TRUE'}</span>`); });
    const extra = r.c.known && r.c.known.length && !r.facts.some(x => x.k === 'known') ? `<p class="msg" style="font-size:15px">Also good to know: ${BP.esc(r.c.n)} is famous for ${BP.esc(list(r.c.known.slice(0, 3)))}.</p>` : '';
    $('body').querySelector('.panel').insertAdjacentHTML('beforeend', `<p class="cheer${ok ? ' yay' : ''}">${ok ? `${BP.shuffle(CHEERS)[0]} +${pts}` : BP.shuffle(SOFT)[0]}</p>
      <p class="msg">${ok ? 'You spotted the fake.' : 'The fake was the one in red.'} The real story: <b>${BP.esc(F[f.k].cat(r.c))}: ${BP.esc(f.truth)}</b>.</p>${extra}
      <p class="src">Source: ${F[f.k].src}.</p><button class="go" id="nx">${t + 1 < N ? 'Next company' : 'See final score'}</button>`);
    const mine = app.querySelector(`[data-o="${k}"]`); if (h) ARCADE.fx.good(mine, '+' + pts, h); else ARCADE.fx.bad(mine);
    $('nx').onclick = () => { t++; t < N ? draw() : finish(); }; $('nx').focus();
  }
  function finish() {
    const max = ARCADE.comboMax(200, N), caught = log.filter(l => l[2] !== '0').length;
    const rank = caught === N ? 'Forensic accountant' : caught >= 3 ? 'Sharp-eyed auditor' : caught >= 1 ? 'Reads the footnotes' : 'Fresh off the trading floor';
    BP.end($('body'), { id: 'badprint', right: caught, of: N, total: score, max, rank, head: ['Company', 'Result', 'Points'], rows: log, share: log.map(l => l[2] !== '0' ? '🟩' : '🟥').join(''), again: start });
  }
  start();
};
