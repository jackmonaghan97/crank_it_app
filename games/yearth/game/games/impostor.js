window.SC = window.SC || {}; SC.G = SC.G || {};
/* Impostor: four facts about a country, one made up. Find it (1,000, streaks multiply it), then fix it: pick the
   truth from three choices (+500). The fix step is the old Misprint game, folded in here in Dec 2026. */
/* Three choices to fix a fake number: the real figure and two decoys, all different from each other and from the
   fake once formatted. The real figure lands low, middle or high at random, so its position gives nothing away. */
SC.misprintOptions = (k, v, shown, rand) => {
  const fmt = SC.IND[k].fmt, R = (a, b) => a + rand() * (b - a), one = a => a[Math.floor(rand() * a.length)];
  const ratio = {p: 1, g: 1, im: 1, f: 0.4}[k], step = {le: 8, n: 15}[k];
  const clamp = x => k === 'le' ? Math.min(85, Math.max(30, x)) : k === 'n' ? Math.min(99, Math.max(0.5, x)) : Math.max(0.05, x);
  for (let tries = 0; tries < 12; tries++) {
    const pattern = one([[-1, 1], [1, 2], [-2, -1]]), j = () => R(0.85, 1.15);
    const dec = pattern.map(m => clamp(step ? v + m * step * j() : v * Math.exp(m * Math.log(1 + ratio) * j())));
    const all = [v, ...dec], seen = new Set(all.map(fmt));
    if (seen.size === 3 && !seen.has(fmt(shown))) return all.map(x => [rand(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  return [v, clamp(step ? v + 3 * step : v * 3.7), clamp(step ? v - 3 * step : v / 3.7)];
};
SC.G.impostor = function (app) {
  const N = 5, $ = id => app.querySelector('#' + id);
  const R = (a, b) => a + Math.random() * (b - a);
  const NUM = ['p', 'a', 'le', 'f', 'im', 'g', 'n'], TXT = ['d', 'l', 'x', 'fl'];
  const FAKE = {
    p:  v => v * SC.shuffle([0.35, 0.45, 2.3, 2.8])[0],
    a:  v => v > 500000 ? v * R(0.25, 0.4) : v * R(2.5, 4),
    le: v => v > 72 ? v - R(9, 14) : v + R(9, 14),
    f:  v => v > 2.5 ? v * R(0.38, 0.5) : v * R(1.9, 2.6),
    im: v => v > 20 ? v * R(0.2, 0.35) : v * R(3, 5),
    g:  v => v > 20000 ? v * R(0.2, 0.35) : v * R(3, 4.5),
    n:  v => Math.min(99, Math.max(1, v > 55 ? v - R(35, 45) : v + R(35, 45))),
    l:  iso => SC.shuffle(Object.values(SC.FACT).map(f => f.l)).find(l => !SC.overlap(l, SC.FACT[iso].l)),
    x:  iso => `${SC.FACT[iso].x[0]}, from ${SC.shuffle(SC.POWERS).find(p => !SC.overlap(p, SC.FACT[iso].x[1]))}`,
    fl: iso => { fakeIso = SC.flagOpts(iso, 1)[0]; return SC.flagChar(fakeIso); }
  };
  let fakeIso = null;
  const disp = (k, v, size) => k === 'fl' ? `<span class="flag" role="img" aria-label="A national flag" style="font-size:${size}px">${v}</span>` : SC.esc(v);
  const nameOf = iso => SC.SNAP.find(x => x.i === iso).c;
  const label = k => TXT.includes(k) ? SC.FK[k].k : SC.IND[k].k;
  const unit = k => TXT.includes(k) ? '' : SC.IND[k].u;
  const real = (d, k) => TXT.includes(k) ? SC.factText(d.i, k) : SC.IND[k].fmt(d[k]);
  const source = k => TXT.includes(k) ? SC.FK[k].src : `World Bank WDI, ${SC.IND[k].code}, ${SC.SNAP_YEAR}`;
  app.innerHTML = SC.head('impostor', 'Four facts about a country. One is fake. <b>Find it, then fix it.</b>') + `
  <section class="stage" style="--c:#233d8c" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Look for the misfit</b><p>Rich countries have low infant deaths and high internet use.</p></div><div><b>Honest fakes</b><p>You see the truth after every round.</p></div><div><b>Score</b><p>1,000 per catch, streaks multiply it. +500 for each fix.</p></div></div>`;
  const FIX = 500, MAX = ARCADE.comboMax(1000, N) + FIX * N;
  /* the fix step's choices, as shown text: the truth and two other plausible answers (never the fake itself, which is
     already marked), shuffled. Driving side is never the fake, as its fix would have only one answer left. */
  const fixOpts = (d, k, fv) => {
    const tru = real(d, k), out = [tru], add = v => { if (v && v !== fv && !out.includes(v)) out.push(v); };
    if (NUM.includes(k)) SC.shuffle(SC.misprintOptions(k, d[k], d[k] * 4, Math.random)).forEach(v => add(SC.IND[k].fmt(v)));
    else if (k === 'fl') SC.flagOpts(d.i, 3).filter(i => i !== fakeIso).forEach(i => add(SC.flagChar(i)));
    else for (let tries = 0; tries < 12 && out.length < 3; tries++) add(FAKE[k](d.i));
    return SC.shuffle(out.slice(0, 3));
  };
  let set, r, res, cb;
  function start() { set = SC.shuffle(SC.SNAP).slice(0, N); r = 0; res = []; cb = ARCADE.combo(); round(); }
  function round() {
    const d = set[r], f = SC.FACT[d.i];
    let txt = SC.shuffle(TXT.filter(k => k !== 'x' || f.x)).slice(0, 2);
    if (!txt.includes('fl') && Math.random() < 0.6) txt[0] = 'fl';
    const num = SC.shuffle(NUM.filter(k => d[k] !== null)).slice(0, 2);
    const ks = SC.shuffle([...txt, ...num]), can = ks.filter(k => k !== 'd'), fk = can[Math.floor(Math.random() * can.length)];
    const fv = TXT.includes(fk) ? FAKE[fk](d.i) : SC.IND[fk].fmt(FAKE[fk](d[fk]));
    const shown = k => k === fk ? fv : real(d, k), tot = res.reduce((a, x) => a + x.pts, 0);
    $('body').innerHTML = `<div class="bar"><span>Case ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
      <h2 class="ctitle">${SC.esc(d.c)}</h2>
      <div id="cards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px">${ks.map(k => {
        const long = k !== 'fl' && shown(k).length > 18;
        return `<button data-k="${k}" style="text-align:left;background:#fffaf2;color:#14110f;border:4px solid #fff;border-radius:16px;padding:14px;min-height:112px;width:100%">
        <div style="font-size:14px;color:#5d6078">${label(k)}</div>
        <div style="font:800 ${long ? 'clamp(17px,2.6vw,21px)' : 'clamp(22px,4vw,28px)'}/1.2 Montserrat,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;margin:2px 0">${disp(k, shown(k), 60)}</div>
        <div style="font-size:13px;color:#5d6078">${unit(k)}</div><div class="tag"></div></button>`;
      }).join('')}</div><div id="out"></div>`;
    $('cards').onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b || $('cards').dataset.done) return;
      $('cards').dataset.done = 1;
      const pick = b.dataset.k, ok = pick === fk, h = ok ? cb.hit(1000) : (cb.miss(), null), pts = h ? h.pts : 0;
      const row = {c: d.c, fk, ok, fixed: false, pts, fv: fk === 'fl' ? 'flag of ' + nameOf(fakeIso) : fv, rv: fk === 'fl' ? 'flag of ' + d.c : real(d, fk)};
      res.push(row);
      $('cards').querySelectorAll('[data-k]').forEach(c => {
        const k = c.dataset.k, isF = k === fk;
        c.style.borderColor = isF ? '#e8452c' : k === pick ? '#5d6078' : '#fff';
        c.querySelector('.tag').innerHTML = isF ? '<div style="margin-top:6px;font-weight:700;color:#e8452c">FAKE</div>' : '<div style="margin-top:6px;font-weight:600;color:#1f9d55">True ✓</div>';
      });
      const opts = fixOpts(d, fk, fv);
      $('out').innerHTML = `<div class="panel pop"><div class="big" style="color:${ok ? '#1f9d55' : '#e8452c'}">${ok ? 'Caught it! +' + pts.toLocaleString('en-US') : 'It got away'}</div>
        <p class="msg">${ok ? 'Good eye.' : `The impostor was "${label(fk)}".`} Now fix it: what's the real ${SC.esc(label(fk).toLowerCase())}? <b>+${FIX}</b> if you get it.</p>
        <div id="fix" style="display:grid;grid-template-columns:repeat(${opts.length},minmax(0,1fr));gap:8px">${opts.map((v, o) =>
          `<button data-o="${o}" style="background:#fffaf2;color:#14110f;border:4px solid #fff;border-radius:14px;padding:10px 6px;min-height:56px;font:800 clamp(15px,3.4vw,20px)/1.2 Montserrat,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere">${disp(fk, v, 34)}</button>`).join('')}</div>
        <div id="after"></div></div>`;
      if (h) ARCADE.fx.good(b, '+' + pts.toLocaleString('en-US'), h); else ARCADE.fx.bad(b);
      $('fix').querySelector('button').focus({preventScroll: true});
      $('fix').onclick = ev => {
        const x = ev.target.closest('[data-o]'); if (!x || $('fix').dataset.done) return;
        $('fix').dataset.done = 1;
        const fixed = opts[+x.dataset.o] === real(d, fk); row.fixed = fixed; if (fixed) row.pts += FIX;
        $('fix').querySelectorAll('[data-o]').forEach(y => { const right = opts[+y.dataset.o] === real(d, fk);
          y.style.borderColor = right ? '#1f9d55' : y === x ? '#e8452c' : '#fff'; if (!right && y !== x) y.style.opacity = '.55'; });
        $('cards').querySelector(`[data-k="${fk}"] .tag`).innerHTML = `<div style="margin-top:6px;font-weight:700;color:#e8452c;overflow-wrap:anywhere">FAKE. The truth: ${disp(fk, real(d, fk), 30)}${fk === 'fl' ? ` (that was the flag of ${SC.esc(nameOf(fakeIso))})` : ''}</div>`;
        $('after').innerHTML = `<p class="msg"><b>${fixed ? `Fixed, +${FIX}.` : 'Not that one.'}</b> The fake said ${disp(fk, fv, 26)}; the truth is ${disp(fk, real(d, fk), 26)}.</p>
          <p class="src">True facts from: ${SC.esc(ks.map(source).join('; '))}.</p>
          <button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next case'}</button>`;
        if (fixed) ARCADE.fx.good(x, '+' + FIX); else ARCADE.fx.bad(x);
        $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
      };
    };
  }
  function finish() {
    const t = res.reduce((a, x) => a + x.pts, 0), c = res.filter(x => x.ok).length, f = res.filter(x => x.fixed).length;
    SC.end($('body'), {id: 'impostor', right: c, of: N, label: `${c} of ${N} impostors caught · ${f} fixed`, total: t, max: MAX,
      rank: c === 5 ? 'Master detective' : c >= 4 ? 'Sharp-eyed fact-checker' : c >= 2 ? 'Junior detective' : 'The fakes fooled you',
      head: ['Country', 'Fake was', 'Fake vs truth', 'Fixed', 'Points'], rows: res.map(x => [x.c, label(x.fk), `${x.fv} vs ${x.rv}`, x.fixed ? 'Yes' : 'No', x.pts]),
      share: res.map(x => x.ok && x.fixed ? '🟩' : x.ok || x.fixed ? '🟨' : '🟥').join(''), again: start});
  }
  start();
};
