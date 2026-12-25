/* Rewards: answer feedback, combos, near misses, stars and badges, shared by every mini-game.
   CANONICAL COPY: games/shared/rewards.js. Each game ships its own copy at game/shared/rewards.js; after editing run
   sh games/shared/sync.sh   (the build also copies it to /rewards.js for the home page's trophy shelf).
   Load it after daily.js and before endscreen.js.

   No sound and no vibration, on purpose. Everything moves only when the player hasn't asked for reduced motion;
   with reduced motion the same information is still on screen as text. Nothing is sent anywhere: stars and badges
   live in this browser's localStorage (arcade_stars, arcade_badges, and arcade_run: right answers in a row across every game, for Unstoppable).

   In a game:
     const cb = ARCADE.combo();            // one per game; ARCADE.combo(hits) rebuilds it from saved answers
     const c = cb.hit(250);                 // a right answer worth 250 before the combo: {n, mult, pts, bonus}
     cb.miss();                             // a wrong answer resets the combo
     cb.tag()                               // "3 in a row ×1.5" with a drawn flame for the score bar ('' under 2)
     ARCADE.comboMax(250, 5)                // the best possible total of 5 answers worth 250 with a full combo
     ARCADE.fx.good(el, '+250', c)          // green glow on el, "+250" floats up, combo callout from 2 in a row
     ARCADE.fx.bad(el) / ARCADE.fx.near(el) // shake / amber glow
     ARCADE.nearHtml('Just 2 years off.')   // the amber "So close!" line
   The end screen (shared/endscreen.js) counts the score up, gives 1 to 3 stars and shows new badges. */
(function () {
  const A = window.ARCADE = window.ARCADE || {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const CSS = `
.ax-float{position:fixed;z-index:9998;pointer-events:none;font:800 clamp(30px,6vw,44px)/1 Unbounded,Montserrat,sans-serif;color:#19c37d;
 text-shadow:0 2px 0 #fff,0 0 0 #fff,0 4px 14px rgb(0 0 0/.25);-webkit-text-stroke:1.5px #fff;paint-order:stroke fill;white-space:nowrap;transform:translate(-50%,-50%)}
.ax-call{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));z-index:9998;pointer-events:none;transform:translateX(-50%);
 display:flex;align-items:center;gap:8px;background:#14110f;color:#fff;border:2px solid #ffc629;border-radius:999px;padding:9px 18px;
 font:800 17px/1.2 Montserrat,sans-serif;box-shadow:0 8px 24px rgb(0 0 0/.3);white-space:nowrap;max-width:92vw}
.ax-call b{color:#ffc629}.ax-call.badge{border-color:#fff;background:#6b3fd6}
.ax-cb{display:inline-block;margin-left:8px;background:#ffc629;color:#14110f;border-radius:999px;padding:1px 9px;font-weight:800;font-size:13px;white-space:nowrap}
.ax-near{display:block;width:fit-content;max-width:100%;margin:8px auto 0;background:#fff1c2;color:#6b4a00;border:2px solid #ffc629;border-radius:12px;padding:6px 12px;font-weight:700;font-size:15px;text-align:center}
.ax-stars{display:flex;justify-content:center;gap:6px;margin:10px 0 2px}
.ax-star{width:44px;height:44px}.ax-star path{fill:color-mix(in srgb,currentColor 18%,transparent);stroke:color-mix(in srgb,currentColor 35%,transparent);stroke-width:2}
.ax-star.on path{fill:#ffc629;stroke:#e0a800}
.ax-snote{font-size:14px;font-weight:600;opacity:.92;margin:2px 0 0}
.ax-snote .ae-tag{background:#ffc629;color:#14110f;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700;margin-left:6px}
.ax-new{margin:14px auto 0;max-width:460px;background:#6b3fd6;color:#fff;border-radius:18px;padding:12px 16px}
.ax-new h3{margin:0 0 8px;font:800 18px/1.2 Montserrat,sans-serif}
.ax-new ul{list-style:none;margin:0;padding:0;display:grid;gap:6px;text-align:left}
.ax-new li{display:flex;gap:10px;align-items:center;background:rgb(255 255 255/.12);border-radius:12px;padding:6px 10px}
.ax-ico{width:1.2em;height:1.2em;vertical-align:-.25em;margin-right:.3em;flex:none}
.ax-medal{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--c);border:3px solid #14110f;box-shadow:inset 0 0 0 3px var(--r)}.ax-medal svg{width:24px;height:24px}
.ax-new li span{font-size:14px;opacity:.92}.ax-new li b{display:block;font:800 16px/1.2 Montserrat,sans-serif;opacity:1}
.ax-new a{display:inline-flex;align-items:center;min-height:44px;margin-top:4px;color:#fff;font-weight:700}
.ax-ms{font:800 18px/1.25 Montserrat,sans-serif;background:#ffc629;color:#14110f;border-radius:999px;padding:4px 14px}
.ax-frz{font-size:14px;font-weight:600;color:#1d5fa8}
@media(prefers-reduced-motion:no-preference){
 .ax-stars .ax-star.on{animation:ax-star .5s cubic-bezier(.2,1.6,.4,1) both}
 .ax-stars .ax-star.on:nth-child(1){animation-delay:.75s}.ax-stars .ax-star.on:nth-child(2){animation-delay:1s}.ax-stars .ax-star.on:nth-child(3){animation-delay:1.25s}
 @keyframes ax-star{from{transform:scale(0) rotate(-40deg);opacity:0}to{transform:none;opacity:1}}
 .ax-ms{animation:ax-star .6s cubic-bezier(.2,1.6,.4,1) both .4s}
}
.ax-mini{display:inline-flex;gap:1px;vertical-align:-2px;color:inherit}
.ax-mini svg{width:15px;height:15px}`;
  A.rewardsCss = () => { if (document.getElementById('ax-css')) return; const s = document.createElement('style'); s.id = 'ax-css'; s.textContent = CSS; document.head.appendChild(s); };

  /* ---------- combos: every right answer in a row adds ×0.25, up to ×2 at five in a row ---------- */
  A.comboMult = n => n <= 1 ? 1 : Math.min(2, 1 + 0.25 * (n - 1));
  A.comboMax = (base, rounds) => { let s = 0; for (let k = 1; k <= rounds; k++) s += Math.round(base * A.comboMult(k)); return s; };
  A.comboTag = n => n >= 2 ? `<span class="ax-cb">${A.ico('flame')}${n} in a row ×${A.comboMult(n)}</span>` : '';
  A.combo = (hits) => {
    const c = {n: 0, best: 0};
    (hits || []).forEach(h => { c.n = h ? c.n + 1 : 0; c.best = Math.max(c.best, c.n); });
    c.hit = base => {
      c.n++; c.best = Math.max(c.best, c.n);
      const mult = A.comboMult(c.n), pts = Math.round((base || 0) * mult);
      const n = c.n, run = (get('arcade_run') || 0) + 1; set('arcade_run', run);
      setTimeout(() => { if (n >= 3) A.badges.award('combo3'); if (n >= 5) A.badges.award('combo5'); if (run >= 8) A.badges.award('combo8'); }); /* after the combo callout */
      return {n: c.n, mult, pts, bonus: pts - Math.round(base || 0)};
    };
    c.miss = () => { c.n = 0; set('arcade_run', 0); };
    c.tag = () => A.comboTag(c.n);
    return c;
  };

  /* ---------- answer feedback ---------- */
  const glow = (el, col) => { if (!el || still() || !el.animate) return;
    el.animate([{boxShadow: `0 0 0 0 ${col}`}, {boxShadow: `0 0 0 6px ${col}`, offset: .25}, {boxShadow: '0 0 0 14px transparent'}], {duration: 650, easing: 'ease-out'}); };
  const centre = el => { const r = el.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 80)}; };
  A.fx = {
    /* a right answer: green glow, the points float up, and a combo callout from two in a row */
    good(el, text, c) {
      A.rewardsCss(); glow(el, 'rgb(25 195 125/.75)');
      if (el && text && !still()) {
        const p = centre(el), f = document.createElement('div');
        f.className = 'ax-float'; f.setAttribute('aria-hidden', 'true'); f.textContent = text;
        f.style.left = Math.min(innerWidth - 60, Math.max(60, p.x)) + 'px'; f.style.top = Math.max(60, p.y) + 'px';
        document.body.appendChild(f);
        const a = f.animate ? f.animate([{opacity: 0, transform: 'translate(-50%,-30%) scale(.5)'}, {opacity: 1, transform: 'translate(-50%,-60%) scale(1.15)', offset: .2},
          {opacity: 1, transform: 'translate(-50%,-90%) scale(1)', offset: .6}, {opacity: 0, transform: 'translate(-50%,-160%) scale(.95)'}], {duration: 1100, easing: 'ease-out'}) : null;
        if (a) a.onfinish = () => f.remove(); else setTimeout(() => f.remove(), 1100);
      }
      if (c && c.n >= 2) A.fx.callout(`${A.ico('flame')}<b>${c.n} in a row</b> · ×${c.mult} points`);
    },
    /* a wrong answer: a short shake */
    bad(el) { if (!el || still() || !el.animate) return;
      el.animate([{transform: 'none'}, {transform: 'translateX(-9px)'}, {transform: 'translateX(8px)'}, {transform: 'translateX(-6px)'}, {transform: 'translateX(4px)'}, {transform: 'none'}], {duration: 380, easing: 'ease-out'}); },
    /* a near miss: amber glow and a small nudge */
    near(el) { glow(el, 'rgb(255 198 41/.9)'); if (el && !still() && el.animate) el.animate([{transform: 'none'}, {transform: 'scale(1.02)'}, {transform: 'none'}], {duration: 360}); },
    /* a pill at the top of the screen for a moment (combos, badges), one after another. Also read out by screen readers. */
    callout(html, kind) { queue.push([html, kind]); if (queue.length === 1) show(); }
  };
  const queue = [];
  function show() {
    if (!queue.length) return;
    const [html, kind] = queue[0]; A.rewardsCss();
    const d = document.createElement('div'); d.className = 'ax-call' + (kind ? ' ' + kind : ''); d.setAttribute('role', 'status'); d.innerHTML = html;
    document.body.appendChild(d);
    const T = still() ? 2200 : 1600;
    if (!still() && d.animate) d.animate([{opacity: 0, transform: 'translate(-50%,-20px) scale(.8)'}, {opacity: 1, transform: 'translate(-50%,0) scale(1.06)', offset: .12},
      {opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: .2}, {opacity: 1, transform: 'translate(-50%,0)', offset: .85}, {opacity: 0, transform: 'translate(-50%,-12px)'}], {duration: T, easing: 'ease-out'});
    setTimeout(() => { d.remove(); queue.shift(); show(); }, T);
  }
  /* counts a number up from 0 (about 0.9 s, easing out); shows it straight away under reduced motion */
  A.countUp = (el, to, fmt) => {
    const f = fmt || (v => v.toLocaleString('en-US'));
    if (!el || still() || !(to > 0) || !window.requestAnimationFrame) { if (el) el.textContent = f(to); return; }
    const t0 = performance.now(), D = 900;
    const step = now => { const p = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = f(p < 1 ? Math.round(to * e) : to); if (p < 1) requestAnimationFrame(step); };
    el.textContent = f(0); requestAnimationFrame(step);
  };
  A.nearHtml = text => (A.rewardsCss(), `<span class="ax-near">${A.ico('near')}So close! ${esc(text)}</span>`);

  /* ---------- stars: 1 to 3 per mini-game, by share of the best possible score ---------- */
  A.STAR_AT = [0.3, 0.55, 0.8];
  A.GAME_COUNT = {'Yearth': 6, 'Stock Jock': 3, 'Popularity Contest': 2};
  A.starsFor = (total, max) => !max || max <= 0 || total <= 0 ? 0 : A.STAR_AT.filter(x => total / max >= x - 1e-9).length;
  A.starsNeed = (n, max, fmt) => n >= 3 || !max ? '' : `${(fmt || (v => v.toLocaleString('en-US')))(Math.ceil(A.STAR_AT[n] * max))} for ${n + 1} star${n ? 's' : ''}`;
  A.stars = {
    /* Popularity Contest was called Search Party until Dec 2026: move its stars to the new name once.
       Stock Jock's Bad Print was removed in Dec 2026: drop its stars so the totals fit the 3 games left */
    all() {
      const a = get('arcade_stars') || {}; let moved = false;
      if ('Stock Jock:badprint' in a) { delete a['Stock Jock:badprint']; moved = true; }
      for (const k of Object.keys(a)) if (k.startsWith('Search Party:')) {
        const n = 'Popularity Contest:' + k.slice(13);
        if (typeof a[n] !== 'number' || a[k] > a[n]) a[n] = a[k];
        delete a[k]; moved = true;
      }
      if (moved) set('arcade_stars', a);
      return a;
    },
    get(brand, id) { const s = A.stars.all()[brand + ':' + id]; return typeof s === 'number' ? s : null; },
    /* keeps the best stars per mini-game; returns {n, prev, up} */
    record(brand, id, n) {
      const all = A.stars.all(), k = brand + ':' + id, prev = typeof all[k] === 'number' ? all[k] : null;
      if (prev === null || n > prev) { all[k] = n; set('arcade_stars', all); }
      return {n, prev, up: prev !== null ? n > prev : n > 0};
    },
    brand(b) { const all = A.stars.all(); let s = 0, played = 0; for (const k in all) if (k.startsWith(b + ':')) { s += all[k]; played++; } return {stars: s, played, max: (A.GAME_COUNT[b] || 0) * 3}; },
    total() { return Object.values(A.stars.all()).reduce((a, b) => a + b, 0); }
  };
  const STAR = '<path d="M24 4l5.9 12.6 13.8 1.6-10.2 9.4 2.8 13.6L24 34.4 11.7 41.2l2.8-13.6L4.3 18.2l13.8-1.6Z"/>';
  A.starsHtml = (n, big) => big ? `<div class="ax-stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(k => `<svg class="ax-star${k < n ? ' on' : ''}" viewBox="0 0 48 48" aria-hidden="true">${STAR}</svg>`).join('')}</div>`
    : (A.rewardsCss(), `<span class="ax-mini" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(k => `<svg class="ax-star${k < n ? ' on' : ''}" viewBox="0 0 48 48" aria-hidden="true">${STAR}</svg>`).join('')}</span>`);

  /* ---------- streak milestones ---------- */
  A.MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];

  /* ---------- badges ---------- */
  A.BADGES = [
    {id: 'first', t: 'First finish', d: 'Finish any game.'},
    {id: 'combo3', t: 'Heating up', d: 'Get 3 right in a row.'},
    {id: 'combo5', t: 'On fire', d: 'Get 5 right in a row for the full ×2 combo.'},
    {id: 'combo8', t: 'Unstoppable', d: 'Get 8 right in a row, across any games.'},
    {id: 'stars3', t: 'Three stars', d: 'Earn 3 stars in any game.'},
    {id: 'perfect', t: 'Flawless', d: 'Score the maximum in any game.'},
    {id: 'victory', t: 'Beat the opponent', d: 'Win a card battle against your opponent.'},
    {id: 'stars10', t: 'Star collector', d: 'Collect 10 stars in total.'},
    {id: 'stars33', t: 'Constellation', d: 'Earn all 3 stars in every game on the site.'},
    {id: 'explorer', t: 'Explorer', d: 'Play Yearth, Stock Jock and Popularity Contest.'},
    {id: 'complete', t: 'Completionist', d: 'Finish every game on the site at least once.'},
    {id: 'hattrick', t: 'Hat trick', d: 'Finish every daily puzzle on the same day.'},
    {id: 'streak3', t: '3-day streak', d: 'Finish a daily puzzle 3 days in a row.'},
    {id: 'streak7', t: 'Week warrior', d: 'Finish a daily puzzle 7 days in a row. Earns a streak freeze too.'},
    {id: 'streak30', t: 'Monthly regular', d: 'Finish a daily puzzle 30 days in a row.'},
    {id: 'streak100', t: 'Centurion', d: 'Finish a daily puzzle 100 days in a row.'},
    {id: 'freeze', t: 'Saved by the ice', d: 'Miss a day and have a streak freeze keep your streak alive.'}
  ];
  let fresh = [];
  A.badges = {
    all() { return get('arcade_badges') || {}; },
    has(id) { return !!A.badges.all()[id]; },
    /* gives a badge once; shows a callout the first time; the end screen lists the new ones */
    award(id) {
      const all = A.badges.all(); if (all[id]) return false;
      const b = A.BADGES.find(x => x.id === id); if (!b) return false;
      all[id] = A.day ? A.day().key : new Date().toISOString().slice(0, 10); set('arcade_badges', all); fresh.push(b);
      try { A.fx.callout(`${A.ico('medal')}Badge unlocked: <b>${esc(b.t)}</b>`, 'badge'); } catch (e) {}
      return true;
    },
    /* the badges won since the last call (the end screen shows them) */
    drain() { const f = fresh; fresh = []; return f; }
  };
  /* everything checked when a game finishes (called by the end screen) */
  A.badges.onFinish = o => {
    A.badges.award('first');
    if (o.max && o.total >= o.max) A.badges.award('perfect');
    if (o.stars >= 3) A.badges.award('stars3');
    if (o.mode === 'match' && o.result === 'win') A.badges.award('victory');
    const tot = A.stars.total(); if (tot >= 10) A.badges.award('stars10');
    const all = A.stars.all(), brands = Object.keys(A.GAME_COUNT);
    if (brands.every(b => Object.keys(all).some(k => k.startsWith(b + ':')))) A.badges.award('explorer');
    if (brands.every(b => A.stars.brand(b).played >= A.GAME_COUNT[b])) A.badges.award('complete');
    if (brands.every(b => { const s = A.stars.brand(b); return s.stars >= s.max; })) A.badges.award('stars33');
    if (A.DAILY && A.daily && Object.keys(A.DAILY).every(id => A.daily.status(id).done)) A.badges.award('hattrick');
  };
  A.badges.onStreak = k => {
    if (k.count >= 3) A.badges.award('streak3'); if (k.count >= 7) A.badges.award('streak7');
    if (k.count >= 30) A.badges.award('streak30'); if (k.count >= 100) A.badges.award('streak100');
    if (k.saved) A.badges.award('freeze');
  };

  /* ---------- drawn art: one medal per badge and a few small icons, on a 48 by 48 grid ----------
     Badges and messages are drawn, never emoji, so they look the same on every device.
     A.medal(b, cls): the badge's drawing on a medal of colour c with ring r. A.ico(name): a small inline icon
     (flame, ice, medal, near) that sits in a line of text. Shared by the home page's trophy shelf and the end screens. */
  const K='#14110f',SW=`stroke="${K}" stroke-width="2.6" stroke-linejoin="round"`;
  const star=(x,y,r,f)=>{let p='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;p+=`${(x+q*Math.cos(a)).toFixed(1)},${(y+q*Math.sin(a)).toFixed(1)} `}return `<polygon points="${p}" fill="${f}" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/>`};
  const flame=(t,o,i)=>`<g transform="${t}"><path d="M24 4c2 8 12 12 12 24a12 12 0 0 1-24 0c0-6 4-10 6-12 0 4 2 6 4 6 0-8-2-12 2-18z" fill="${o}" ${SW}/><path d="M24 26c2 4 6 6 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10z" fill="${i}"/></g>`;
  const big=(t,y,s)=>`<text x="24" y="${y}" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-weight="800" font-size="${s}" fill="${K}">${t}</text>`;
  let chk='';for(let r=0;r<3;r++)for(let c=0;c<4;c++)if((r+c)%2===0)chk+=`<rect x="${16+c*5.5}" y="${9+r*5.5}" width="5.5" height="5.5" fill="${K}"/>`;
  A.BADGE_ART = {
   first:['#ffc629','#fff3c4',`<path d="M13 7v35M8 42h12" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/><rect x="16" y="9" width="22" height="16.5" fill="#fff" ${SW}/>${chk}`],
   combo3:['#ffd2bf','#fff1ea',`<rect x="19" y="5" width="10" height="28" rx="5" fill="#fff" ${SW}/><rect x="22" y="15" width="4" height="20" fill="#ff5a36"/><circle cx="24" cy="36" r="7.5" fill="#ff5a36" ${SW}/><path d="M34 10c3 2-1 5 2 7M38 20c3 2-1 5 2 7" fill="none" stroke="#ff5a36" stroke-width="2.6" stroke-linecap="round"/>`],
   combo5:['#ffc629','#fff3c4',flame('translate(0 2)','#ff5a36','#fff3c4')],
   combo8:['#1769c2','#b9c3ff',`<path d="M24 4c7 5 10 13 9 24H15C14 17 17 9 24 4z" fill="#fff" ${SW}/><circle cx="24" cy="18" r="4" fill="#2f49ff" ${SW}/><path d="M15 22l-6 8v6l7-4M33 22l6 8v6l-7-4" fill="#ff5a36" ${SW}/><path d="M18 32l2 10 4-5 4 5 2-10z" fill="#ffc629" ${SW}/>`],
   stars3:['#2f49ff','#b9c3ff',star(24,17,11,'#ffc629')+star(12,33,8,'#ffc629')+star(36,33,8,'#ffc629')],
   perfect:['#b9f0ff','#e6fbff',`<path d="M10 18l7-10h14l7 10-14 22z" fill="#fff" ${SW}/><path d="M10 18h28M17 8l3 10 4 22 4-22 3-10M20 18h8" fill="none" ${SW}/>`],
   victory:['#e8452c','#ffc3b3',`<path d="M24 4v5" stroke="${K}" stroke-width="2.6"/><circle cx="24" cy="4" r="2.5" fill="#ffc629" ${SW}/><rect x="9" y="10" width="30" height="26" rx="6" fill="#fff" ${SW}/><path d="M15 17l5 5m0-5l-5 5M28 17l5 5m0-5l-5 5" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/><rect x="16" y="27" width="16" height="4" rx="2" fill="${K}"/><path d="M14 36v6h20v-6" fill="#e8e2d3" ${SW}/>`],
   stars10:['#0f7f6f','#a9e3cd',`<path d="M14 12h20v4l3 4v20a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V20l3-4z" fill="#fff" ${SW}/><rect x="13" y="7" width="22" height="6" rx="2" fill="#ffc629" ${SW}/>`+star(19,28,5,'#ffc629')+star(29,27,5,'#ffc629')+star(24,37,5,'#ffc629')],
   stars33:['#14110f','#4a4d63',`<path d="M8 34l10-12 9 6 13-16M27 28l5 12" stroke="#fff" stroke-width="2" stroke-dasharray="3 2" fill="none"/>`+star(8,34,4,'#ffc629')+star(18,22,4,'#ffc629')+star(27,28,4,'#ffc629')+star(40,12,5,'#ffc629')+star(32,40,4,'#ffc629')],
   explorer:['#0c8a5f','#a9e3cd',`<circle cx="24" cy="24" r="18" fill="#fff" ${SW}/><path d="M24 8v3M24 37v3M8 24h3M37 24h3" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/><path d="M24 12l5 12h-10z" fill="#ff5a36" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M24 36l5-12h-10z" fill="#e8e2d3" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="24" r="2.4" fill="${K}"/>`],
   complete:['#ffc629','#fff3c4',`<path d="M6 12l12-4 12 4 12-4v28l-12 4-12-4-12 4z" fill="#fff" ${SW}/><path d="M18 8v28M30 12v28" stroke="${K}" stroke-width="2"/><path d="M15 26l6 6 13-14" fill="none" stroke="#0c8a5f" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`],
   hattrick:['#6b3fd6','#d6c7ff',`<circle cx="13" cy="9" r="4" fill="#ff5a36" stroke="${K}" stroke-width="2"/><circle cx="24" cy="6" r="4" fill="#ffc629" stroke="${K}" stroke-width="2"/><circle cx="35" cy="9" r="4" fill="#2f49ff" stroke="${K}" stroke-width="2"/><rect x="14" y="16" width="20" height="20" rx="2" fill="${K}"/><rect x="14" y="28" width="20" height="4" fill="#ff5a36"/><rect x="7" y="35" width="34" height="6" rx="3" fill="${K}"/>`],
   streak3:['#ff5a36','#ffc3b3',flame('translate(-11 6) scale(.62)','#ffc629','#fff')+flame('translate(13 6) scale(.62)','#ffc629','#fff')+flame('translate(3.5 -1) scale(.8)','#ffc629','#fff')],
   streak7:['#ffc629','#fff3c4',`<path d="M24 5l16 6v12c0 10-7 17-16 21-9-4-16-11-16-21V11z" fill="#2f49ff" ${SW}/>`+big('7',33,20).replace(`fill="${K}"`,'fill="#fff"')],
   streak30:['#2f49ff','#b9c3ff',`<rect x="7" y="10" width="34" height="32" rx="4" fill="#fff" ${SW}/><path d="M7 14a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v6H7z" fill="#ff5a36" ${SW}/><path d="M16 6v8M32 6v8" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`+big('30',38,15)],
   streak100:['#ffc629','#fff3c4',`<path d="M7 34l-2-20 10 8 9-14 9 14 10-8-2 20z" fill="#ffc629" ${SW}/><rect x="7" y="34" width="34" height="7" rx="2" fill="#ff5a36" ${SW}/>`+big('100',30,11)],
   freeze:['#b9f0ff','#e6fbff',`<path d="M12 14l12-6 12 6v18l-12 8-12-8z" fill="#e6fbff" ${SW}/><path d="M12 14l12 6 12-6M24 20v20" fill="none" ${SW}/><path d="M16 18l3 1.5M17 24l2 1" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`],
  };
  A.medal = (b, cls) => {
    const a = A.BADGE_ART[b.id] || ['#ffc629', '#fff3c4', big('?', 31, 20)];
    return `<span class="${cls || 'ax-medal'}" style="--c:${a[0]};--r:${a[1]}" aria-hidden="true"><svg viewBox="0 0 48 48">${a[2]}</svg></span>`;
  };
  const ICONS = {
    flame: flame('', '#ff5a36', '#ffc629'),
    ice: A.BADGE_ART.freeze[2],
    medal: `<path d="M16 4l8 14 8-14" fill="none" stroke="#2f49ff" stroke-width="6"/><circle cx="24" cy="30" r="13" fill="#ffc629" ${SW}/>` + star(24, 30, 7, '#fff3c4'),
    near: `<circle cx="24" cy="24" r="19" fill="#fff" ${SW}/><circle cx="24" cy="24" r="11" fill="none" ${SW}/><circle cx="24" cy="24" r="3.5" fill="#ff5a36"/><path d="M38 8l-9 10" stroke="${K}" stroke-width="3" stroke-linecap="round"/><circle cx="29" cy="17" r="2.6" fill="${K}"/>`
  };
  A.ico = name => `<svg class="ax-ico" viewBox="0 0 48 48" aria-hidden="true">${ICONS[name] || ''}</svg>`;

})();
