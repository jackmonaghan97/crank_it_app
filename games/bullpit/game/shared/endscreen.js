/* Arcade end screen: one shared finish screen for every mini-game on the platform.
   CANONICAL COPY: games/shared/endscreen.js. Each game ships its own copy at game/shared/endscreen.js
   (artifacts publish one folder), so after editing this file run:  sh games/shared/sync.sh

   Two kinds of game:
   - mode 'match': there is a winner. Shows "Congratulations!" on a win, "Try again" on a loss or draw.
   - mode 'score': no winner. Shows the player's best score, and "Congratulations! New personal best"
     when they beat it.

   Usage:
   ARCADE.end(el, {
     brand: 'Yearth',            // site name, used in share text
     key: 'sc_best_duel',        // localStorage key for the personal best (kept from the old screens)
     title: 'Data Duel',         // game name
     mode: 'match' | 'score',
     result: 'win'|'lose'|'draw',// match mode only
     detail: 'You 5 · Computer 3', // optional line under the headline
     right: 3, of: 5,            // answers right out of how many: half or more says "Congratulations!" with the celebration,
                                 // some right "Keep going", none "Better luck next time"
     total, max,                 // score; max optional
     fmt: v => '$' + v,          // optional number format
     rank: 'Card shark',         // optional flavour title
     head: [...], rows: [[...]], // optional round-by-round table
     share: '🟩🟥🟩',             // emoji line for "Copy my result"
     again: fn,                  // "Play again"
     id: 'duel',                 // this mini-game's id, and
     games: SC.GAMES,            // this game's mini-games [{id,t,c,d}]: powers the "Keep playing" loop
     daily: {id: 'yearth', grid: '🟩🟨🟥', yesterday: {n, items: [...], fact}, revisit}  // only for the daily puzzle
   });
   Daily puzzle (needs shared/daily.js): records today's finish and streak, shows the streak, the emoji grid, a live
   countdown to tomorrow's puzzle and yesterday's answers; "Share my result" opens the phone share sheet or copies
   spoiler-free text. Other finishes link to today's daily if it isn't done yet.
   Every finish also plays a 2-second celebration of the game's own icons (A.CELEBRATE: globes for Yearth, arrows
   and coins for Stock Jock, magnifiers for Popularity Contest; light beams on a win or new best, a lighter burst otherwise; skipped under prefers-reduced-motion), and offers the next mini-game
   in this game plus a different game on the site (ARCADE.SITE below: add new games there).
   On the live site an ad sits under "Keep playing" (shared/ads.js; load it before this file).
   With shared/rewards.js loaded (before this file) the score counts up, the finish earns 1 to 3 stars (best kept per
   mini-game), badges are checked and new ones listed, and a daily shows streak milestones and streak freezes.
   Returns {best, prevBest, newBest}. */
(function () {
  const A = window.ARCADE = window.ARCADE || {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /* every game on the platform; the end screen suggests a different one after each finish */
  A.HOME = 'https://claude.ai/artifact/H4BnMfnfhPKo4oXBbiaBhY';
  A.SITE = [
    {brand: 'Yearth', path: '/yearth/', url: 'https://claude.ai/artifact/CmXVeMzk2CUzkGaAxMaAXS', c: '#1d2bd8', d: 'Guess years, sort history and battle with country cards.'},
    {brand: 'Stock Jock', path: '/stock-jock/', url: 'https://claude.ai/artifact/5yfruMxCP6x26opaLsAcFf', c: '#0c8a5f', d: 'Five years of stocks in three quick games.'},
    {brand: 'Popularity Contest', path: '/popularity-contest/', url: 'https://claude.ai/artifact/RZFVWV39smCg4kxL6N71n3', c: '#2f49ff', d: 'What did the world search more? Real Google Trends data.'}
  ];

  /* personal best; null means no score recorded yet */
  A.best = (key, score) => {
    const prev = get(key), has = typeof prev === 'number';
    const newBest = score !== undefined && (!has || score > prev);
    if (newBest) set(key, score);
    return {prevBest: has ? prev : null, best: newBest ? score : has ? prev : null, newBest: newBest && has, first: !has && score !== undefined};
  };

  const CSS = `
.ae{text-align:center}
.ae{scroll-margin-top:72px}
.ae-hero{position:relative;overflow:hidden;border-radius:20px;padding:22px 14px 18px;margin-bottom:14px}
.ae-hero.win{background:#fff;color:#14110f}
.ae-hero.lose{background:color-mix(in srgb,currentColor 12%,transparent);border:2px solid color-mix(in srgb,currentColor 28%,transparent)}
.ae-badge{width:64px;height:64px;margin:0 auto 6px;display:block}
.ae-h{font:800 clamp(34px,7vw,56px)/1.02 Unbounded,Montserrat,sans-serif;margin:0;letter-spacing:-.02em;text-wrap:balance}
.ae-hero.win .ae-h{color:#e0402a}
.ae-sub{margin:6px 0 0;font-weight:600;font-size:17px;opacity:.92}
.ae-game{font-weight:600;opacity:.9;font-size:15px}
.ae-score{font:800 clamp(52px,10vw,84px)/1 Unbounded,Montserrat,sans-serif;font-variant-numeric:tabular-nums}
.ae-of{opacity:.9}
.ae-best{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;margin:12px auto 0;background:#fff;color:#14110f;border-radius:999px;padding:8px 18px;font-weight:600}
.ae-best b{font:800 20px Montserrat,sans-serif;font-variant-numeric:tabular-nums}
.ae-best .ae-tag{background:#ffc629;color:#14110f;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700}
.ae-rank{font:700 clamp(20px,4vw,26px)/1.2 Montserrat,sans-serif;margin:10px 0 0}
.ae table{width:100%;border-collapse:collapse;margin:14px 0;color:#14110f;background:#fff;border-radius:14px;overflow:hidden;font-size:15px}
.ae th,.ae td{padding:9px 10px;border-bottom:1px solid #e2e5f0;text-align:left;overflow-wrap:break-word;hyphens:auto}
.ae .n{text-align:right;font-variant-numeric:tabular-nums}
.ae-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px}
.ae-copied{min-height:1.5em;font-size:14px;margin:8px 0 0;white-space:pre-line}
.ae-next{margin:18px 0 4px;text-align:left}
.ae-next h3{font:800 20px/1.2 Montserrat,Sora,sans-serif;margin:0 0 8px;text-align:center}
.ae-up,.ae-site{display:flex;align-items:center;gap:14px;text-decoration:none;border-radius:18px;padding:14px 16px;min-height:64px;color:#fff;background:var(--c);box-shadow:0 5px 0 color-mix(in srgb,var(--c) 55%,#000);border:2px solid rgb(255 255 255/.85)}
.ae-up{margin-bottom:12px}
.ae-up .t,.ae-site .t{flex:1;min-width:0}
.ae-up small,.ae-site small{display:block;font-size:13px;font-weight:600;opacity:.9}
.ae-up b,.ae-site b{display:block;font:800 clamp(20px,3.6vw,26px)/1.15 Unbounded,Montserrat,Sora,sans-serif}
.ae-up span.d,.ae-site span.d{display:block;font-size:14px;opacity:.92;margin-top:2px}
.ae-up .go2,.ae-site .go2{flex:none;background:#fff;color:#14110f;border-radius:999px;padding:9px 18px;font-weight:700}
.ae-more{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:0 0 12px}
.ae-more a{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 14px;border-radius:999px;background:#fff;color:#14110f;text-decoration:none;font-weight:600;font-size:15px}
.ae-more a i{width:12px;height:12px;border-radius:50%;background:var(--c);flex:none}
.ae-all{display:block;text-align:center;margin-top:4px;padding:12px 0;font-weight:600;color:inherit}
.ae-day{margin:14px auto 0;max-width:460px;background:#fff;color:#14110f;border-radius:18px;padding:14px 16px;display:grid;gap:6px;justify-items:center}
.ae-day .k{font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#5d6078}
.ae-day .g{font-size:28px;letter-spacing:2px;line-height:1.2;font-family:'Noto Color Emoji','Apple Color Emoji','Segoe UI Emoji',sans-serif}
.ae-day .s{font:800 20px/1.2 Montserrat,sans-serif}
.ae-day .s.none{font:600 15px/1.3 Montserrat,sans-serif;color:#5d6078}
.ae-day .cd{font-size:15px;font-weight:600}.ae-day .cd b{font:800 18px Montserrat,sans-serif;font-variant-numeric:tabular-nums}
.ae-yd{margin:16px 0 0;text-align:left;background:#fff;color:#14110f;border-radius:18px;padding:14px 16px}
.ae-yd h3{margin:0 0 6px;font:800 18px/1.2 Montserrat,sans-serif}
.ae-yd ol{margin:0 0 8px;padding-left:22px;font-size:15px}
.ae-yd li{margin:2px 0}
.ae-yd p{margin:0;font-size:15px;background:#fff6d6;border-radius:12px;padding:10px 12px}
.ae-fx{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999}
@media(max-width:520px){.ae-up,.ae-site{flex-wrap:wrap}.ae-up .go2,.ae-site .go2{width:100%;text-align:center}.ae table{font-size:13px}.ae th,.ae td{padding:8px 6px}}
@media(prefers-reduced-motion:no-preference){
 .ae-hero.win .ae-h{animation:ae-pop .5s cubic-bezier(.2,1.6,.4,1)}
 @keyframes ae-pop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
}`;
  function css() {
    if (document.getElementById('ae-css')) return;
    const s = document.createElement('style'); s.id = 'ae-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const TROPHY = '<svg class="ae-badge" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 8h24v14c0 8-6 14-12 14s-12-6-12-14Z" fill="#ffc629"/><path d="M20 12h-8c0 8 4 12 8 12M44 12h8c0 8-4 12-8 12" stroke="#e0a800" stroke-width="3" fill="none"/><rect x="29" y="36" width="6" height="10" fill="#e0a800"/><rect x="20" y="46" width="24" height="8" rx="2" fill="#14110f"/></svg>';
  const RETRY = '<svg class="ae-badge" viewBox="0 0 64 64" aria-hidden="true"><path d="M46 20a18 18 0 1 0 4 16" stroke="currentColor" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M50 8v14H36" stroke="currentColor" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  /* 2-second celebration over the whole page, themed per game: icon cannons from both bottom corners, a burst from
     the middle, a shower from the top, a flash and shockwave, and (big wins) sweeping light beams.
     Yearth: globes and clocks. Stock Jock: green up-arrows and gold coins. Popularity Contest: magnifiers and question marks.
     Haystack: straw bales and needles.
     Each icon pops in, pulses and spins. Canvas, no library; removes itself. Skipped under prefers-reduced-motion. */
  const TAU = Math.PI * 2;
  const ICON = {
    globe(x, r) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fillStyle = '#2f7bff'; x.fill(); x.save(); x.clip(); x.fillStyle = '#19c37d';
      x.beginPath(); x.ellipse(-r * .35, -r * .25, r * .42, r * .3, .5, 0, TAU); x.fill(); x.beginPath(); x.ellipse(r * .4, r * .35, r * .35, r * .42, -.3, 0, TAU); x.fill(); x.restore();
      x.strokeStyle = 'rgb(255 255 255/.7)'; x.lineWidth = Math.max(1, r * .08); x.beginPath(); x.ellipse(0, 0, r * .45, r, 0, 0, TAU); x.moveTo(-r, 0); x.lineTo(r, 0); x.stroke();
      x.beginPath(); x.arc(0, 0, r, 0, TAU); x.strokeStyle = '#14110f'; x.lineWidth = Math.max(1.5, r * .1); x.stroke(); },
    clock(x, r) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fillStyle = '#fff'; x.fill(); x.lineWidth = r * .16; x.strokeStyle = '#1d2bd8'; x.stroke();
      x.strokeStyle = '#14110f'; x.lineWidth = r * .12; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r * .6); x.moveTo(0, 0); x.lineTo(r * .45, 0); x.stroke(); },
    arrow(x, r) { x.beginPath(); x.moveTo(0, -r); x.lineTo(r * .8, 0); x.lineTo(r * .32, 0); x.lineTo(r * .32, r); x.lineTo(-r * .32, r); x.lineTo(-r * .32, 0); x.lineTo(-r * .8, 0); x.closePath();
      x.fillStyle = '#19c37d'; x.fill(); x.strokeStyle = '#14110f'; x.lineWidth = Math.max(1.5, r * .12); x.stroke(); },
    coin(x, r, p) { const s = Math.cos(p.age * .3), w = Math.max(.08, Math.abs(s)); x.scale(w, 1);
      x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fillStyle = s > 0 ? '#e0a800' : '#c88f00'; x.fill(); x.beginPath(); x.arc(0, 0, r * .8, 0, TAU); x.fillStyle = s > 0 ? '#ffd23f' : '#f2b705'; x.fill();
      if (w > .4) { x.fillStyle = '#b07d00'; x.font = `800 ${r * 1.1}px Montserrat,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('$', 0, r * .06); } },
    lens(x, r) { x.lineCap = 'round'; x.strokeStyle = '#14110f'; x.lineWidth = r * .34; x.beginPath(); x.moveTo(r * .45, r * .45); x.lineTo(r * 1.05, r * 1.05); x.stroke();
      x.beginPath(); x.arc(-r * .1, -r * .1, r * .7, 0, TAU); x.fillStyle = '#fff'; x.fill(); x.lineWidth = r * .2; x.strokeStyle = '#2f49ff'; x.stroke(); },
    query(x, r, p) { x.font = `800 ${r * 2}px Montserrat,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = r * .3; x.lineJoin = 'round'; x.strokeStyle = '#14110f';
      x.strokeText('?', 0, 0); x.fillStyle = p.k % 2 ? '#ff5a36' : '#ffc629'; x.fillText('?', 0, 0); },
    hay(x, r) { x.beginPath(); x.moveTo(-r, r * .7); x.quadraticCurveTo(-r, -r, 0, -r); x.quadraticCurveTo(r, -r, r, r * .7); x.closePath(); x.fillStyle = '#ffc629'; x.fill();
      x.strokeStyle = '#d99a00'; x.lineWidth = Math.max(1, r * .1); x.lineCap = 'round'; x.beginPath(); for (const k of [-.5, 0, .5]) { x.moveTo(k * r, r * .6); x.lineTo(k * r * .6, -r * .5); } x.stroke();
      x.strokeStyle = '#14110f'; x.lineWidth = Math.max(1.5, r * .12); x.beginPath(); x.moveTo(-r, r * .7); x.quadraticCurveTo(-r, -r, 0, -r); x.quadraticCurveTo(r, -r, r, r * .7); x.closePath(); x.stroke(); },
    needle(x, r) { x.lineCap = 'round'; x.strokeStyle = '#14110f'; x.lineWidth = r * .32; x.beginPath(); x.moveTo(-r, r); x.lineTo(r, -r); x.stroke();
      x.strokeStyle = '#d9dbe6'; x.lineWidth = r * .2; x.beginPath(); x.moveTo(-r, r); x.lineTo(r, -r); x.stroke();
      x.strokeStyle = '#ff5a36'; x.lineWidth = r * .14; x.beginPath(); x.moveTo(r * .8, -r * .8); x.quadraticCurveTo(r * 1.2, r * .2, r * .2, r * .4); x.stroke(); },
    spark(x, r) { x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * .3 : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fillStyle = '#ffc629'; x.fill(); }
  };
  A.CELEBRATE = {'Yearth': ['globe', 'clock'], 'Stock Jock': ['arrow', 'coin'], 'Popularity Contest': ['lens', 'query'], 'Haystack': ['hay', 'needle']};
  A.celebrate = (big, brand, canvas) => {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cv = canvas;
    if (!cv) { const old = document.querySelector('.ae-fx'); if (old) old.remove(); cv = document.createElement('canvas'); cv.className = 'ae-fx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); }
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight, x = cv.getContext('2d');
    if (!x) { if (!canvas) cv.remove(); return; }
    cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const kinds = A.CELEBRATE[brand] || ['globe', 'arrow', 'lens'], R = Math.random, P = [], S = Math.min(W, H), phone = W < 600, sz = (S * .032 + 7) * (phone ? .6 : 1);  /* smaller pieces on phones */
    const add = (px, py, ang, spd, o) => P.push(Object.assign({x: px, y: py, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: R() * TAU, vr: (R() - .5) * .35,
      s: sz * (.75 + R() * .7), kind: kinds[P.length % kinds.length], k: P.length, age: 0, g: .28, ph: R() * 6}, o || {}));
    const n = big ? 34 : 18;
    for (let k = 0; k < n; k++) {  /* two cannons, in three quick volleys */
      const d = -Math.floor(k / n * 3) * 7;
      add(0, H, -Math.PI / 2 + .2 + R() * .6, (1 + R() * .85) * H / 48, {age: d});
      add(W, H, -Math.PI / 2 - .2 - R() * .6, (1 + R() * .85) * H / 48, {age: d});
    }
    const cx = W / 2, cy = H * .42;
    for (let k = 0; k < (big ? 26 : 12); k++) { const a = R() * TAU; add(cx, cy, a, (5 + R() * 9) * S / 700, {g: .18, age: -4}); }      /* burst from the middle */
    for (let k = 0; k < (big ? 24 : 10); k++) add(R() * W, -30 - R() * H * .3, Math.PI / 2, 2 + R() * 3, {g: .2});                 /* shower from the top */
    for (let k = 0; k < (big ? 30 : 14); k++) { const a = R() * TAU; add(cx, cy, a, (8 + R() * 10) * S / 700, {kind: 'spark', s: (4 + R() * 7) * (phone ? .6 : 1), g: .05, age: -4}); }
    const T = 2000, t0 = performance.now();
    function frame(now) {
      if (!cv.isConnected) return;
      const t = now - t0, fade = t > T - 450 ? Math.max(0, (T - t) / 450) : 1;
      x.clearRect(0, 0, W, H);
      if (t < 260) { x.fillStyle = `rgba(255,255,255,${.35 * (1 - t / 260)})`; x.fillRect(0, 0, W, H); }   /* flash */
      for (const d of [60, 260]) { const p = (t - d) / 650; if (p > 0 && p < 1) { x.save(); x.globalAlpha = 1 - p; x.strokeStyle = d > 100 ? '#fff' : '#ffc629';
        x.lineWidth = 14 * (1 - p) + 2; x.beginPath(); x.arc(cx, cy, (1 - Math.pow(1 - p, 3)) * Math.max(W, H) * .6, 0, TAU); x.stroke(); x.restore(); } }   /* shockwaves */
      if (big) { /* light show: four rotating beams from the bottom centre, pulsing */
        const a0 = t / 500, pulse = .5 + .5 * Math.sin(t / 90);
        x.save(); x.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 4; k++) {
          const a = -Math.PI / 2 + Math.sin(a0 + k * 1.6) * .9, g = x.createLinearGradient(W / 2, H, W / 2 + Math.cos(a) * H, H + Math.sin(a) * H);
          g.addColorStop(0, `rgba(255,${200 - k * 30},${60 + k * 50},${.3 * fade * (.6 + .4 * pulse)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g; x.beginPath(); x.moveTo(W / 2, H);
          x.lineTo(W / 2 + Math.cos(a - .12) * H * 1.6, H + Math.sin(a - .12) * H * 1.6); x.lineTo(W / 2 + Math.cos(a + .12) * H * 1.6, H + Math.sin(a + .12) * H * 1.6);
          x.closePath(); x.fill();
        }
        x.restore();
      }
      for (const p of P) {
        p.age++; if (p.age < 0) continue;
        p.vy += p.g; p.vx *= .982; p.vy *= .982; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        const pop = p.age < 8 ? .3 + .9 * p.age / 8 : 1 + .14 * Math.sin(p.age * .45 + p.ph);   /* pops in, then pulses */
        x.save(); x.globalAlpha = fade; x.translate(p.x, p.y); x.rotate(p.kind === 'coin' ? p.r * .2 : p.r); x.scale(pop, pop); ICON[p.kind](x, p.s, p); x.restore();
      }
      if (t < T) requestAnimationFrame(frame); else if (canvas) x.clearRect(0, 0, W, H); else cv.remove();
    }
    requestAnimationFrame(frame);
  };

  /* "Keep playing": next mini-game in this game, the rest as chips, then a different game on the site (rotates) */
  function nextBlock(o) {
    const g = (o.games || []).filter(x => x && x.id), i = g.findIndex(x => x.id === o.id);
    const others = i < 0 ? g : g.slice(i + 1).concat(g.slice(0, i));
    const up = others[0], rest = others.slice(1);
    const sites = A.SITE.filter(x => x.brand !== o.brand);
    let site = null;
    if (sites.length) { const k = (get('arcade_site_rot') || 0) % sites.length; site = sites[k]; set('arcade_site_rot', k + 1); }
    const did = !o.daily && A.dailyFor ? A.dailyFor(o.brand) : null, dg = did && !A.daily.status(did).done ? A.DAILY[did] : null;
    if (!up && !site && !dg) return '';
    return `<div class="ae-next"><h3>Keep playing</h3>
      ${dg ? `<a class="ae-up" href="#daily" style="--c:${esc(dg.c)}"><span class="t"><small>Today's daily puzzle</small><b>${esc(dg.title)}</b><span class="d">Same puzzle for everyone today. Keep your streak going.</span></span><span class="go2">Play daily</span></a>` : ''}
      ${up ? `<a class="ae-up" href="#${esc(up.id)}" style="--c:${esc(up.c || '#14110f')}"><span class="t"><small>Up next in ${esc(o.brand)}</small><b>${esc(up.t)}</b>${up.d ? `<span class="d">${esc(up.d)}</span>` : ''}</span><span class="go2">Play now</span></a>` : ''}
      ${rest.length ? `<div class="ae-more">${rest.map(x => `<a href="#${esc(x.id)}" style="--c:${esc(x.c || '#14110f')}"><i></i>${esc(x.t)}</a>`).join('')}</div>` : ''}
      ${site ? `<a class="ae-site" href="${esc(site.url)}" target="_blank" rel="noopener" style="--c:${esc(site.c)}"><span class="t"><small>Try another game</small><b>${esc(site.brand)}</b><span class="d">${esc(site.d)}</span></span><span class="go2">Play</span></a>` : ''}
      <a class="ae-all" href="${esc(A.HOME)}" target="_blank" rel="noopener">See all our games</a></div>`;
  }

  A.end = (el, o) => {
    css();
    const f = o.fmt || (v => v.toLocaleString('en-US'));
    const dy = o.daily && A.daily ? Object.assign({n: A.day().n}, o.daily) : null;
    if (dy && !dy.revisit) A.daily.finish(dy.id, {total: o.total, max: o.max, grid: dy.grid});
    const b = dy && dy.revisit ? A.best(o.key) : A.best(o.key, o.total);
    let win, h, sub;
    if (o.mode === 'match') {
      win = o.result === 'win';
      h = win ? 'Congratulations!' : 'Try again';
      sub = o.detail || (win ? 'You beat the computer.' : o.result === 'draw' ? 'A draw. So close.' : 'The computer won this time.');
    } else {
      win = b.newBest;
      h = win ? 'Congratulations!' : b.first ? 'Score on the board' : 'Try again';
      sub = win ? `New personal best, up from ${f(b.prevBest)}.` : b.first ? 'That is your first personal best. Come back and beat it.'
        : b.best === o.total ? 'You matched your personal best. One more point next time.' : `${f(b.best - o.total)} short of your personal best.`;
      if (o.detail) sub = o.detail + ' · ' + sub;
    }
    /* the headline goes by the share of answers right (o.right of o.of): half or more is a win, with the celebration */
    let good = win;
    if (o.of > 0 && o.right !== undefined) {
      good = o.right / o.of >= 0.5;
      h = good ? 'Congratulations!' : o.right > 0 ? 'Keep going' : 'Better luck next time';
      if (!good && o.mode !== 'match') sub = (o.detail ? o.detail + ' · ' : '') + `${o.right} of ${o.of} right. ` + (o.right > 0 ? 'Half right earns the celebration.' : 'Every round is a fresh chance.');
    }
    const big = win; win = good;
    if (dy && dy.revisit) { win = false; h = 'Daily done'; sub = "You've played today's puzzle. A new one unlocks at midnight."; }
    const k = dy ? A.daily.streak(dy.id) : null;
    /* stars (shared/rewards.js): 1 to 3 per mini-game, the best kept; then any badges this game unlocked */
    const R = !!(A.stars && A.starsFor), nStars = R ? A.starsFor(o.total, o.max) : 0;
    const st = R && !(dy && dy.revisit) ? A.stars.record(o.brand, o.id, nStars) : R ? {n: nStars, prev: A.stars.get(o.brand, o.id), up: false} : null;
    if (R && !(dy && dy.revisit)) A.badges.onFinish({total: o.total, max: o.max, stars: nStars, mode: o.mode, result: o.result});
    const fresh = R ? A.badges.drain() : [];
    if (R) A.rewardsCss();
    const starBox = st ? `${A.starsHtml(st.n, true)}<p class="ax-snote">${st.up ? `${st.n} star${st.n > 1 ? 's' : ''}<span class="ae-tag">NEW</span>` : st.prev !== null && st.prev > st.n ? `Your best: ${st.prev} star${st.prev > 1 ? 's' : ''}` : `${st.n} of 3 stars`}${A.starsNeed(st.n, o.max, f) ? ` · ${esc(A.starsNeed(st.n, o.max, f))}` : ''}</p>` : '';
    const badgeBox = fresh.length ? `<div class="ax-new"><h3>${fresh.length > 1 ? `${fresh.length} badges unlocked` : 'Badge unlocked'}</h3><ul>${fresh.map(x => `<li>${A.medal(x)}<span><b>${esc(x.t)}</b>${esc(x.d)}</span></li>`).join('')}</ul><a href="${esc(A.HOME)}#badges" target="_blank" rel="noopener">See all your badges</a></div>` : '';
    const dayBox = dy ? `<div class="ae-day"><span class="k">${esc((A.DAILY[dy.id] || {}).brand || o.brand)} daily</span><span class="g" aria-label="Your result">${esc(dy.grid)}</span>
      ${k.milestone ? `<span class="ax-ms">${A.ico('medal')}${k.count}-day milestone!</span>` : ''}
      ${k.count ? `<span class="s">${A.ico('flame')}${esc(A.streakText(k.count))}</span>` : ''}${k.best > k.count ? `<span class="s none">Best streak: ${k.best} days</span>` : ''}
      ${k.saved ? '<span class="ax-frz">' + A.ico('ice') + 'A streak freeze covered the day you missed.</span>' : ''}${k.earned ? `<span class="ax-frz">${A.ico('ice')}7 days in a row earns a streak freeze: it covers one missed day.</span>` : k.frz && !k.saved ? `<span class="ax-frz">${A.ico('ice')}${k.frz} streak freeze${k.frz > 1 ? 's' : ''} banked</span>` : ''}
      <span class="cd">Next puzzle in <b data-cd></b></span></div>` : '';
    const y = dy && dy.yesterday;
    const yBox = y && (y.items && y.items.length || y.fact) ? `<div class="ae-yd"><h3>Yesterday's answers</h3>${y.items && y.items.length ? `<ol>${y.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${y.fact ? `<p><b>Fun fact:</b> ${esc(y.fact)}</p>` : ''}</div>` : '';
    const tag = (b.newBest || b.first) && (win || o.mode !== 'match') ? '<span class="ae-tag">NEW</span>' : '';
    el.innerHTML = `<div class="ae pop">
      <div class="ae-hero ${win ? 'win' : 'lose'}" role="status">${win ? TROPHY : RETRY}<p class="ae-h">${esc(h)}</p><p class="ae-sub">${esc(sub)}</p></div>
      <div class="ae-game">${esc(o.title)}</div>
      <div class="ae-score" aria-label="${esc(f(o.total))}">${f(o.total)}</div>
      ${o.max !== undefined ? `<div class="ae-of">out of ${f(o.max)}</div>` : ''}
      ${starBox}
      <div class="ae-best">Your best <b>${b.best === null ? '–' : f(b.best)}</b>${tag}</div>
      ${o.rank ? `<p class="ae-rank">${esc(o.rank)}</p>` : ''}
      ${dayBox}
      ${badgeBox}
      ${dy ? `<div class="ae-row"><button class="btn t" data-a="share">Share my result</button><button class="btn" data-a="again">Play a practice round</button></div>`
        : `<div class="ae-row"><button class="btn t" data-a="again">${win ? 'Play again' : 'Try again'}</button><button class="btn" data-a="share">Share my result</button></div>`}<p class="ae-copied"></p>
      ${yBox}
      ${nextBlock(o)}
      <div data-a="ad"></div>
      ${o.rows ? `<table><thead><tr>${o.head.map((x, k) => `<th class="${k ? 'n' : ''}">${esc(x)}</th>`).join('')}</tr></thead><tbody>${o.rows.map(r => `<tr>${r.map((c, k) => `<td class="${k ? 'n' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}</div>`;
    el.querySelector('[data-a=again]').onclick = o.again;
    el.querySelector('[data-a=share]').onclick = () => {
      const verdict = o.mode === 'match' ? (o.result === 'win' ? 'Won' : o.result === 'draw' ? 'Drew' : 'Lost') : b.newBest ? 'New best!' : '';
      const site = A.SITE.find(x => x.brand === o.brand), p = el.querySelector('.ae-copied');
      const txt = dy ? A.dailyShare(dy.id, {n: dy.n, grid: dy.grid, total: o.total, max: o.max, fmt: o.fmt})
        : `${o.title} on ${o.brand}\n${o.share || ''} ${f(o.total)}${o.max !== undefined ? '/' + f(o.max) : ''}${verdict ? ' · ' + verdict : ''}${site && site.path ? '\n' + (A.SITE_HOST || 'crankit-game.com') + site.path + '#' + o.id : ''}`;
      if (A.share) A.share(txt, p);
      else try { navigator.clipboard.writeText(txt).then(() => p.textContent = 'Copied! Paste it anywhere.', () => p.textContent = txt); } catch (e) { p.textContent = txt; }
    };
    const first = el.querySelector(dy ? '[data-a=share]' : '[data-a=again]'); if (first) first.focus({preventScroll: true});
    /* bring the result to the top of the screen, so nobody has to scroll up from the last question to see it */
    const box = el.querySelector('.ae'), top = box ? box.getBoundingClientRect().top : 0;
    if (box && (top < 0 || top > innerHeight / 3)) box.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    if (dy) A.dailyMount(el);
    el.querySelectorAll('a[href="#daily"]').forEach(x => x.addEventListener('click', e => { /* already on #daily (after a practice round): reload the route */
      if (location.hash === '#daily') { e.preventDefault(); window.dispatchEvent(new HashChangeEvent('hashchange')); } }));
    if (A.ad) A.ad(el.querySelector('[data-a=ad]'), 'end'); /* shared/ads.js: an ad under "Keep playing", only on the live site */
    if (A.countUp && !(dy && dy.revisit)) A.countUp(el.querySelector('.ae-score'), o.total, f);
    if (!(dy && dy.revisit) && win) A.celebrate(big || (st && st.up && st.n === 3) || (k && k.milestone), o.brand);
    return b;
  };
})();
