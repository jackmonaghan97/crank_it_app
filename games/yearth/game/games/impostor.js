window.SC = window.SC || {}; SC.G = SC.G || {};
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
    d:  iso => SC.FACT[iso].d === 'L' ? 'Right' : 'Left',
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
  app.innerHTML = SC.head('impostor', 'Four facts about one country: numbers, flag, language, driving side, independence. Three are true. One was made up by the game. Tap the fake.') + `
  <section class="stage" style="--c:#6b3fd6" aria-live="polite"><div id="body"></div></section>
  <div class="tips"><div><b>Look for the misfit</b><p>Rich countries usually have low infant deaths and high internet use. A fact that breaks the pattern is suspicious.</p></div><div><b>The fakes are honest fakes</b><p>The game makes each one up on the spot and always shows you the truth afterwards.</p></div><div><b>Score</b><p>1,000 points for catching the impostor. You get one tap. Catches in a row multiply your points, up to ×2 at five.</p></div></div>`;
  let set, r, res, cb;
  function start() { set = SC.shuffle(SC.SNAP).slice(0, N); r = 0; res = []; cb = ARCADE.combo(); round(); }
  function round() {
    const d = set[r], f = SC.FACT[d.i];
    let txt = SC.shuffle(TXT.filter(k => k !== 'x' || f.x)).slice(0, 2);
    if (!txt.includes('fl') && Math.random() < 0.6) txt[0] = 'fl';
    const num = SC.shuffle(NUM.filter(k => d[k] !== null)).slice(0, 2);
    const ks = SC.shuffle([...txt, ...num]), fk = ks[Math.floor(Math.random() * 4)];
    const fv = TXT.includes(fk) ? FAKE[fk](d.i) : SC.IND[fk].fmt(FAKE[fk](d[fk]));
    const shown = k => k === fk ? fv : real(d, k), tot = res.reduce((a, x) => a + x.pts, 0);
    $('body').innerHTML = `<div class="bar"><span>Case ${r + 1} of ${N}</span><span class="dots">${SC.dots(N, r)}</span><span>${tot.toLocaleString('en-US')} pts${cb.tag()}</span></div>
      <h2 class="ctitle">${SC.esc(d.c)}</h2>
      <div id="cards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px">${ks.map(k => {
        const long = k !== 'fl' && shown(k).length > 18;
        return `<button data-k="${k}" style="text-align:left;background:#fff;color:#14110f;border:4px solid #fff;border-radius:16px;padding:14px;min-height:112px;width:100%">
        <div style="font-size:14px;color:#5d6078">${label(k)}</div>
        <div style="font:800 ${long ? 'clamp(17px,2.6vw,21px)' : 'clamp(22px,4vw,28px)'}/1.2 Montserrat,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;margin:2px 0">${disp(k, shown(k), 60)}</div>
        <div style="font-size:13px;color:#5d6078">${unit(k)}</div><div class="tag"></div></button>`;
      }).join('')}</div><div id="out"></div>`;
    $('cards').onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b || $('cards').dataset.done) return;
      $('cards').dataset.done = 1;
      const pick = b.dataset.k, ok = pick === fk, h = ok ? cb.hit(1000) : (cb.miss(), null), pts = h ? h.pts : 0;
      res.push({c: d.c, fk, ok, pts, fv: fk === 'fl' ? 'flag of ' + nameOf(fakeIso) : fv, rv: fk === 'fl' ? 'flag of ' + d.c : real(d, fk)});
      $('cards').querySelectorAll('[data-k]').forEach(c => {
        const k = c.dataset.k, isF = k === fk;
        c.style.borderColor = isF ? '#e8452c' : k === pick ? '#5d6078' : '#fff';
        c.querySelector('.tag').innerHTML = isF ? `<div style="margin-top:6px;font-weight:700;color:#e8452c;overflow-wrap:anywhere">FAKE. The truth: ${disp(k, real(d, k), 30)}${k === 'fl' ? ` (that was the flag of ${SC.esc(nameOf(fakeIso))})` : ''}</div>` : `<div style="margin-top:6px;font-weight:600;color:#1f9d55">True ✓</div>`;
      });
      $('out').innerHTML = `<div class="panel pop"><div class="big" style="color:${ok ? '#1f9d55' : '#e8452c'}">${ok ? 'Caught it! +' + pts.toLocaleString('en-US') : 'It got away'}</div>
        <p class="msg">${ok ? 'Good eye.' : `The impostor was "${label(fk)}".`} The fake said ${disp(fk, fv, 26)}; the truth is ${disp(fk, real(d, fk), 26)}.</p>
        <p class="src">True facts from: ${SC.esc(ks.filter(k => k !== fk).map(source).join('; '))}.</p>
        <button class="go" id="nx">${r === N - 1 ? 'See my score' : 'Next case'}</button></div>`;
      if (h) ARCADE.fx.good(b, '+' + pts.toLocaleString('en-US'), h); else ARCADE.fx.bad(b);
      $('nx').onclick = () => { r++; r >= N ? finish() : round(); }; $('nx').focus();
    };
  }
  function finish() {
    const t = res.reduce((a, x) => a + x.pts, 0), c = res.filter(x => x.ok).length;
    SC.end($('body'), {id: 'impostor', right: c, of: N, label: `${c} of ${N} impostors caught`, total: t, max: ARCADE.comboMax(1000, N),
      rank: c === 5 ? 'Master detective' : c >= 4 ? 'Sharp-eyed fact-checker' : c >= 2 ? 'Junior detective' : 'The fakes fooled you',
      head: ['Country', 'Fake was', 'Fake vs truth', 'Points'], rows: res.map(x => [x.c, label(x.fk), `${x.fv} vs ${x.rv}`, x.pts]),
      share: res.map(x => x.ok ? '🕵️' : '❌').join(''), again: start});
  }
  start();
};
