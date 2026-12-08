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
   Every finish also plays a 2-second celebration (confetti and light beams on a win or new best,
   a lighter shower otherwise; skipped under prefers-reduced-motion), and offers the next mini-game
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
    {brand: 'Stock Jock', path: '/stock-jock/', url: 'https://claude.ai/artifact/5yfruMxCP6x26opaLsAcFf', c: '#0c8a5f', d: 'Six months of Nasdaq in four quick trades.'},
    {brand: 'Search Party', path: '/search-party/', url: 'https://claude.ai/artifact/RZFVWV39smCg4kxL6N71n3', c: '#2f49ff', d: 'What did the world search more? Real Google Trends data.'}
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
.ae-hero{position:relative;overflow:hidden;border-radius:20px;padding:22px 14px 18px;margin-bottom:14px}
.ae-hero.win{background:#fff;color:#14110f}
.ae-hero.lose{background:color-mix(in srgb,currentColor 12%,transparent);border:2px solid color-mix(in srgb,currentColor 28%,transparent)}
.ae-badge{width:64px;height:64px;margin:0 auto 6px;display:block}
.ae-h{font:800 clamp(34px,7vw,56px)/1.02 Montserrat,sans-serif;margin:0;letter-spacing:-.02em;text-wrap:balance}
.ae-hero.win .ae-h{color:#e0402a}
.ae-sub{margin:6px 0 0;font-weight:600;font-size:17px;opacity:.92}
.ae-game{font-weight:600;opacity:.9;font-size:15px}
.ae-score{font:800 clamp(52px,10vw,84px)/1 Montserrat,sans-serif;font-variant-numeric:tabular-nums}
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
.ae-up b,.ae-site b{display:block;font:800 clamp(20px,3.6vw,26px)/1.15 Montserrat,Sora,sans-serif}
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
  /* 2-second celebration over the whole page: confetti cannons from both bottom corners, a shower from the top
     and (big wins) sweeping light beams. Canvas, no library; removes itself. */
  A.celebrate = (big) => {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const old = document.querySelector('.ae-fx'); if (old) old.remove();
    const cv = document.createElement('canvas'); cv.className = 'ae-fx'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, x = cv.getContext('2d');
    if (!x) { cv.remove(); return; }
    cv.width = W * dpr; cv.height = H * dpr; x.scale(dpr, dpr);
    const COL = ['#ff5a36', '#ffc629', '#1d2bd8', '#19c37d', '#6b3fd6', '#ff4fa3', '#36c5f0'], R = Math.random, P = [];
    const add = (px, py, ang, spd) => P.push({x: px, y: py, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: R() * 6.28, vr: (R() - .5) * .4,
      w: 6 + R() * 6, h: 8 + R() * 8, c: COL[(R() * COL.length) | 0], round: R() < .25});
    const n = big ? 90 : 40;
    for (let k = 0; k < n; k++) {
      add(0, H, -Math.PI / 2 + .25 + R() * .55, (.9 + R() * .9) * H / 55);
      add(W, H, -Math.PI / 2 - .25 - R() * .55, (.9 + R() * .9) * H / 55);
    }
    for (let k = 0; k < (big ? 70 : 30); k++) add(R() * W, -20 - R() * H * .4, Math.PI / 2, 1 + R() * 3);
    const T = 2000, t0 = performance.now();
    function frame(now) {
      const t = now - t0, fade = t > T - 500 ? Math.max(0, (T - t) / 500) : 1;
      x.clearRect(0, 0, W, H);
      if (big) { /* light show: four rotating beams from the bottom centre, pulsing */
        const a0 = t / 600, pulse = .5 + .5 * Math.sin(t / 120);
        x.save(); x.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 4; k++) {
          const a = -Math.PI / 2 + Math.sin(a0 + k * 1.6) * .9, g = x.createLinearGradient(W / 2, H, W / 2 + Math.cos(a) * H, H + Math.sin(a) * H);
          g.addColorStop(0, `rgba(255,${200 - k * 30},${60 + k * 50},${.28 * fade * (.6 + .4 * pulse)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g; x.beginPath(); x.moveTo(W / 2, H);
          x.lineTo(W / 2 + Math.cos(a - .12) * H * 1.6, H + Math.sin(a - .12) * H * 1.6); x.lineTo(W / 2 + Math.cos(a + .12) * H * 1.6, H + Math.sin(a + .12) * H * 1.6);
          x.closePath(); x.fill();
        }
        x.restore();
      }
      x.globalAlpha = fade;
      for (const p of P) {
        p.vy += .25; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c;
        if (p.round) { x.beginPath(); x.arc(0, 0, p.w / 2, 0, 6.29); x.fill(); } else x.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(p.r * 2)), p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
        x.restore();
      }
      x.globalAlpha = 1;
      if (t < T) requestAnimationFrame(frame); else cv.remove();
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
      ${dg ? `<a class="ae-up" href="#daily" style="--c:${esc(dg.c)}"><span class="t"><small>Today's daily puzzle · #${A.day().n}</small><b>${esc(dg.title)}</b><span class="d">Same puzzle for everyone today. Keep your streak going.</span></span><span class="go2">Play daily</span></a>` : ''}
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
    if (dy && dy.revisit) { win = false; h = `Daily #${dy.n} done`; sub = "You've played today's puzzle. A new one unlocks at midnight."; }
    const k = dy ? A.daily.streak(dy.id) : null;
    /* stars (shared/rewards.js): 1 to 3 per mini-game, the best kept; then any badges this game unlocked */
    const R = !!(A.stars && A.starsFor), nStars = R ? A.starsFor(o.total, o.max) : 0;
    const st = R && !(dy && dy.revisit) ? A.stars.record(o.brand, o.id, nStars) : R ? {n: nStars, prev: A.stars.get(o.brand, o.id), up: false} : null;
    if (R && !(dy && dy.revisit)) A.badges.onFinish({total: o.total, max: o.max, stars: nStars, mode: o.mode, result: o.result});
    const fresh = R ? A.badges.drain() : [];
    if (R) A.rewardsCss();
    const starBox = st ? `${A.starsHtml(st.n, true)}<p class="ax-snote">${st.up ? `${st.n} star${st.n > 1 ? 's' : ''}<span class="ae-tag">NEW</span>` : st.prev !== null && st.prev > st.n ? `Your best: ${st.prev} star${st.prev > 1 ? 's' : ''}` : `${st.n} of 3 stars`}${A.starsNeed(st.n, o.max, f) ? ` · ${esc(A.starsNeed(st.n, o.max, f))}` : ''}</p>` : '';
    const badgeBox = fresh.length ? `<div class="ax-new"><h3>${fresh.length > 1 ? `${fresh.length} badges unlocked` : 'Badge unlocked'}</h3><ul>${fresh.map(x => `<li><i aria-hidden="true">${x.i}</i><span><b>${esc(x.t)}</b>${esc(x.d)}</span></li>`).join('')}</ul><a href="${esc(A.HOME)}#badges" target="_blank" rel="noopener">See all your badges</a></div>` : '';
    const dayBox = dy ? `<div class="ae-day"><span class="k">${esc((A.DAILY[dy.id] || {}).brand || o.brand)} daily #${dy.n}</span><span class="g" aria-label="Your result">${esc(dy.grid)}</span>
      ${k.milestone ? `<span class="ax-ms">🏅 ${k.count}-day milestone!</span>` : ''}
      ${k.count ? `<span class="s">${esc(A.streakText(k.count))}</span>` : ''}${k.best > k.count ? `<span class="s none">Best streak: ${k.best} days</span>` : ''}
      ${k.saved ? '<span class="ax-frz">🧊 A streak freeze covered the day you missed.</span>' : ''}${k.earned ? `<span class="ax-frz">🧊 7 days in a row earns a streak freeze: it covers one missed day.</span>` : k.frz && !k.saved ? `<span class="ax-frz">🧊 ${k.frz} streak freeze${k.frz > 1 ? 's' : ''} banked</span>` : ''}
      <span class="cd">Next puzzle in <b data-cd></b></span></div>` : '';
    const y = dy && dy.yesterday;
    const yBox = y && (y.items && y.items.length || y.fact) ? `<div class="ae-yd"><h3>Yesterday's answers${y.n ? ` (#${y.n})` : ''}</h3>${y.items && y.items.length ? `<ol>${y.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${y.fact ? `<p><b>Fun fact:</b> ${esc(y.fact)}</p>` : ''}</div>` : '';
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
      const verdict = o.mode === 'match' ? (win ? 'Won' : o.result === 'draw' ? 'Drew' : 'Lost') : b.newBest ? 'New best!' : '';
      const site = A.SITE.find(x => x.brand === o.brand), p = el.querySelector('.ae-copied');
      const txt = dy ? A.dailyShare(dy.id, {n: dy.n, grid: dy.grid, total: o.total, max: o.max, fmt: o.fmt})
        : `${o.title} on ${o.brand}\n${o.share || ''} ${f(o.total)}${o.max !== undefined ? '/' + f(o.max) : ''}${verdict ? ' · ' + verdict : ''}${site && site.path ? '\n' + (A.SITE_HOST || 'crankit-game.com') + site.path + '#' + o.id : ''}`;
      if (A.share) A.share(txt, p);
      else try { navigator.clipboard.writeText(txt).then(() => p.textContent = 'Copied! Paste it anywhere.', () => p.textContent = txt); } catch (e) { p.textContent = txt; }
    };
    const first = el.querySelector(dy ? '[data-a=share]' : '[data-a=again]'); if (first) first.focus({preventScroll: true});
    if (dy) A.dailyMount(el);
    el.querySelectorAll('a[href="#daily"]').forEach(x => x.addEventListener('click', e => { /* already on #daily (after a practice round): reload the route */
      if (location.hash === '#daily') { e.preventDefault(); window.dispatchEvent(new HashChangeEvent('hashchange')); } }));
    if (A.ad) A.ad(el.querySelector('[data-a=ad]'), 'end'); /* shared/ads.js: an ad under "Keep playing", only on the live site */
    if (A.countUp && !(dy && dy.revisit)) A.countUp(el.querySelector('.ae-score'), o.total, f);
    if (!(dy && dy.revisit)) A.celebrate(win || (st && st.up && st.n === 3) || (k && k.milestone));
    return b;
  };
})();
