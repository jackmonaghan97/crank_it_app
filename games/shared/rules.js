/* Arcade rules screen: shown before the first question of every mini-game on the platform.
   CANONICAL COPY: games/shared/rules.js. Each game ships its own copy at game/shared/rules.js; after editing run
   sh games/shared/sync.sh
   Each game keeps its own rule text in game/rules.js:  XX.RULES = {gameId: {steps: ['...', ...], score: '...'}}
   and its router calls, instead of XX.G[id](app):
     ARCADE.rules(app, {brand, title, c, dark, rules: XX.RULES[id]}, () => XX.G[id](app));
   First visit to a mini-game: the full How to play screen, "Let's play" (or Enter) starts the game.
   After that (remembered in localStorage arcade_rules_seen) the game starts straight away, with a "How to play"
   button at the top that opens the same rules in a popup at any time. No rules for an id = the game starts straight away. */
(function () {
  const A = window.ARCADE = window.ARCADE || {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const CSS = `
.ar-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.ar-top h1{margin:0;flex:1;font:800 clamp(28px,4.5vw,38px)/1.05 Unbounded,Montserrat,Sora,sans-serif;letter-spacing:-.02em}
.ar-top a{font-weight:600;font-size:15px;min-height:44px;display:inline-flex;align-items:center;text-decoration:none}
.ar{background:var(--c);color:#fff;border-radius:24px;padding:clamp(18px,3.4vw,30px);box-shadow:0 10px 0 color-mix(in srgb,var(--c) 45%,#000)}
.ar.dark{color:#14110f}
.ar-k{font-weight:700;font-size:14px;opacity:.9;margin:0}
.ar h2{font:800 clamp(30px,5.4vw,46px)/1.05 Unbounded,Montserrat,Sora,sans-serif;margin:2px 0 16px;letter-spacing:-.02em;text-wrap:balance}
.ar ol{list-style:none;margin:0;padding:0;display:grid;gap:10px;counter-reset:ar}
.ar li{counter-increment:ar;display:flex;gap:12px;align-items:flex-start;font-size:17px;line-height:1.45;background:color-mix(in srgb,currentColor 10%,transparent);border-radius:14px;padding:12px 14px}
.ar li::before{content:counter(ar);flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#fffaf2;color:#14110f;font:800 16px/1 Montserrat,Sora,sans-serif}
.ar.dark li::before{background:#14110f;color:#fff}
.ar-score{margin:12px 0 0;background:#fffaf2;color:#14110f;border-radius:14px;padding:12px 14px;font-size:16px}
.ar-score b{font-family:Montserrat,Sora,sans-serif}
.ar-go{display:block;width:100%;margin-top:16px;border:0;border-radius:14px;min-height:56px;background:#fffaf2;color:#14110f;font:800 20px Montserrat,Sora,sans-serif;cursor:pointer;box-shadow:0 5px 0 rgb(0 0 0/.25)}
.ar.dark .ar-go{background:#14110f;color:#fff}
.ar-help{display:flex;align-items:center;gap:8px;margin:0 0 10px auto;min-height:44px;padding:6px 16px 6px 8px;border-radius:999px;border:2px solid var(--c);background:transparent;color:inherit;font:700 15px Montserrat,Sora,sans-serif;cursor:pointer}
.ar-help i{width:28px;height:28px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center;font:800 16px/1 Montserrat,sans-serif;font-style:normal}
.ar-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 6px}.ar-row>h1,.ar-row>h2{margin:0}.ar-row .ar-help{margin:0;flex:none}
@media(max-width:370px){.ar-row{flex-wrap:nowrap;gap:8px}.ar-row>h1,.ar-row>h2{font-size:22px;white-space:nowrap}.ar-row .ar-help{font-size:13px;padding:4px 10px 4px 6px;gap:6px}.ar-row .ar-help i{width:24px;height:24px;font-size:14px}}
/* phones: title, How to play (icon only) and All games stay on one line */
@media(max-width:480px){.ghead:has(>.ar-help){gap:8px;flex-wrap:nowrap}.ghead:has(>.ar-help)>h1{font-size:24px;white-space:nowrap;min-width:0}.ghead:has(>.ar-help)>.back{font-size:13px;white-space:nowrap}.ghead>.ar-help{flex:none;min-height:40px;padding:4px}.ghead>.ar-help i{width:30px;height:30px}.ghead>.ar-help span{display:none}}
@media(max-width:400px){.ghead:has(>.ar-help)>h1{font-size:22px}}
@media(max-width:340px){.ghead:has(>.ar-help)>h1{font-size:19px}}
.ar-help:focus-visible{outline:3px solid #f06414;outline-offset:2px}
.ar-dim{position:fixed;inset:0;z-index:9400;background:rgb(10 8 6/.6);display:flex;align-items:flex-start;justify-content:center;padding:max(16px,5vh) 14px;overflow-y:auto}
.ar-dim .ar{width:100%;max-width:640px}
.ar-go:focus-visible{outline:3px solid #f06414;outline-offset:3px}
#app [tabindex="-1"]:focus{outline:none}
@media(prefers-reduced-motion:no-preference){.ar li{animation:ar-in .35s ease-out backwards}.ar li:nth-child(2){animation-delay:.06s}.ar li:nth-child(3){animation-delay:.12s}.ar li:nth-child(4){animation-delay:.18s}@keyframes ar-in{from{opacity:0;transform:translateY(8px)}}}`;
  function css() {
    if (document.getElementById('ar-css')) return;
    const s = document.createElement('style'); s.id = 'ar-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const SEEN = 'arcade_rules_seen';
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || {}; } catch (e) { return {}; } };
  const markSeen = t => { const s = seen(); s[t] = 1; try { localStorage.setItem(SEEN, JSON.stringify(s)); } catch (e) {} };
  const panel = (o, r, btn) => `<section class="ar${o.dark ? ' dark' : ''} pop" style="--c:${esc(o.c || '#14110f')}" aria-labelledby="ar-h">
        <p class="ar-k">How to play</p><h2 id="ar-h">${esc(r.headline || 'The rules')}</h2>
        <ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${r.score ? `<p class="ar-score"><b>Scoring:</b> ${esc(r.score)}</p>` : ''}
        <button class="ar-go" type="button">${btn}</button>
      </section>`;
  /* the rules again, in a popup over the game (the game keeps going underneath) */
  A.howTo = (o) => {
    const r = o.rules; if (!r) return;
    css();
    const opener = document.activeElement, dim = document.createElement('div');
    dim.className = 'ar-dim'; dim.setAttribute('role', 'dialog'); dim.setAttribute('aria-modal', 'true'); dim.setAttribute('aria-labelledby', 'ar-h');
    dim.innerHTML = panel(o, r, 'Got it');
    const close = () => { dim.remove(); window.removeEventListener('keydown', key, true); if (opener && opener.focus) opener.focus({preventScroll: true}); };
    const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); } e.stopPropagation(); };
    dim.querySelector('.ar-go').onclick = close;
    dim.addEventListener('click', e => { if (e.target === dim) close(); });
    window.addEventListener('keydown', key, true);
    document.body.appendChild(dim);
    dim.querySelector('.ar-go').focus({preventScroll: true});
  };
  A.rules = (app, o, start) => {
    const r = o.rules;
    if (!r || !r.steps || !r.steps.length) { start(); return; }
    css();
    if (seen()[o.title]) {
      start();
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ar-help'; b.style.setProperty('--c', o.c || '#14110f');
      b.innerHTML = '<i aria-hidden="true">?</i><span>How to play</span>'; b.setAttribute('aria-label', 'How to play');
      b.onclick = () => A.howTo(o);
      /* the button sits on the title's line, to its right; a game that opens with a bare title (Popularity Contest) gets a row for it */
      const t = app.firstElementChild;
      const head = t && t.classList.contains('ghead') && t.querySelector('h1');
      if (head) { b.style.margin = '0'; head.after(b); } /* a title row with a back link: next to the title */
      else if (t && /^H[12]$/.test(t.tagName)) {
        const row = document.createElement('div');
        row.className = 'ar-row';
        t.replaceWith(row);
        row.append(t, b);
      } else app.prepend(b);
      return;
    }
    app.innerHTML = `<div class="ar-top"><h1>${esc(o.title)}</h1><a href="#">← All games</a></div>
      ${panel(o, r, "Let's play")}`;
    const go = app.querySelector('.ar-go');
    go.onclick = () => { markSeen(o.title); A.rules(app, o, start); window.scrollTo(0, 0); };
    go.focus({preventScroll: true});
  };

  /* Keyboard play: rounds redraw their buttons, which would drop focus back to the top of the page. After a press
     (mouse, Enter or Space) on a game button that got redrawn, focus moves to the same button in the new markup
     (matched by its data-* key), or, for a new round, to the round itself, so the next Tab lands on its first choice. */
  const keyOf = el => [...el.attributes].filter(a => a.name.startsWith('data-'))
    .map(a => `[${a.name}="${window.CSS.escape(a.value)}"]`).join('');
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#app button');
    if (!b) return;
    const app = b.closest('#app'), key = keyOf(b);
    setTimeout(() => {
      if (b.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
      let t = key && app.querySelector(`button${key}:not([disabled])`);
      if (!t) {
        t = app.querySelector('[aria-live]') || app;
        if (!t.hasAttribute('tabindex')) t.tabIndex = -1;
      }
      t.focus({preventScroll: true});
    });
  }, true); /* capture: read the button's place before the game's own handler redraws it */

  /* Phones: "Next" (#nx in every mini-game) sits under the answer, so the new question is drawn with the page still
     scrolled down to it. Bring the top of the round (its progress bar and question) back up under the site bar.
     The end screen after the last question scrolls itself. */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#app #nx');
    if (!b) return;
    const app = b.closest('#app');
    setTimeout(() => {
      const round = app.querySelector('.stage, [aria-live]');
      if (!round || app.querySelector('.ae')) return;
      const bar = document.querySelector('.ck-bar'), gap = (bar ? bar.offsetHeight : 0) + 8, top = round.getBoundingClientRect().top;
      if (top < gap) window.scrollTo({top: scrollY + top - gap, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    });
  }, true);
})();
