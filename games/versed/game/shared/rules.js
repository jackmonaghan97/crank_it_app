/* Arcade rules screen: shown before the first question of every mini-game on the platform.
   CANONICAL COPY: games/shared/rules.js. Each game ships its own copy at game/shared/rules.js; after editing run
   sh games/shared/sync.sh
   Each game keeps its own rule text in game/rules.js:  XX.RULES = {gameId: {steps: ['...', ...], score: '...'}}
   and its router calls, instead of XX.G[id](app):
     ARCADE.rules(app, {brand, title, c, dark, rules: XX.RULES[id]}, () => XX.G[id](app));
   "Let's play" (or Enter) starts the game. No rules for an id = the game starts straight away. */
(function () {
  const A = window.ARCADE = window.ARCADE || {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const CSS = `
.ar-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.ar-top h1{margin:0;flex:1;font:800 clamp(28px,4.5vw,38px)/1.05 Montserrat,Sora,sans-serif;letter-spacing:-.02em}
.ar-top a{font-weight:600;font-size:15px;min-height:44px;display:inline-flex;align-items:center;text-decoration:none}
.ar{background:var(--c);color:#fff;border-radius:24px;padding:clamp(18px,3.4vw,30px);box-shadow:0 10px 0 color-mix(in srgb,var(--c) 45%,#000)}
.ar.dark{color:#14110f}
.ar-k{font-weight:700;font-size:14px;opacity:.9;margin:0}
.ar h2{font:800 clamp(30px,5.4vw,46px)/1.05 Montserrat,Sora,sans-serif;margin:2px 0 16px;letter-spacing:-.02em;text-wrap:balance}
.ar ol{list-style:none;margin:0;padding:0;display:grid;gap:10px;counter-reset:ar}
.ar li{counter-increment:ar;display:flex;gap:12px;align-items:flex-start;font-size:17px;line-height:1.45;background:color-mix(in srgb,currentColor 10%,transparent);border-radius:14px;padding:12px 14px}
.ar li::before{content:counter(ar);flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#fff;color:#14110f;font:800 16px/1 Montserrat,Sora,sans-serif}
.ar.dark li::before{background:#14110f;color:#fff}
.ar-score{margin:12px 0 0;background:#fff;color:#14110f;border-radius:14px;padding:12px 14px;font-size:16px}
.ar-score b{font-family:Montserrat,Sora,sans-serif}
.ar-go{display:block;width:100%;margin-top:16px;border:0;border-radius:14px;min-height:56px;background:#fff;color:#14110f;font:800 20px Montserrat,Sora,sans-serif;cursor:pointer;box-shadow:0 5px 0 rgb(0 0 0/.25)}
.ar.dark .ar-go{background:#14110f;color:#fff}
.ar-go:focus-visible{outline:3px solid #ff5a36;outline-offset:3px}
@media(prefers-reduced-motion:no-preference){.ar li{animation:ar-in .35s ease-out backwards}.ar li:nth-child(2){animation-delay:.06s}.ar li:nth-child(3){animation-delay:.12s}.ar li:nth-child(4){animation-delay:.18s}@keyframes ar-in{from{opacity:0;transform:translateY(8px)}}}`;
  function css() {
    if (document.getElementById('ar-css')) return;
    const s = document.createElement('style'); s.id = 'ar-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  A.rules = (app, o, start) => {
    const r = o.rules;
    if (!r || !r.steps || !r.steps.length) { start(); return; }
    css();
    app.innerHTML = `<div class="ar-top"><h1>${esc(o.title)}</h1><a href="#">← All games</a></div>
      <section class="ar${o.dark ? ' dark' : ''} pop" style="--c:${esc(o.c || '#14110f')}" aria-labelledby="ar-h">
        <p class="ar-k">How to play</p><h2 id="ar-h">${esc(r.headline || 'The rules')}</h2>
        <ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${r.score ? `<p class="ar-score"><b>Scoring:</b> ${esc(r.score)}</p>` : ''}
        <button class="ar-go" type="button">Let's play</button>
      </section>`;
    const go = app.querySelector('.ar-go');
    go.onclick = () => { start(); window.scrollTo(0, 0); };
    go.focus({preventScroll: true});
  };
})();
