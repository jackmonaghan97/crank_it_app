/* "Back to Crank it!" bar for every page of the live site except the home page. build.mjs adds this script to the
   <head> of each page other than dist/index.html.
   - A slim bar sticks to the top of the screen with one big link back to the Crank it! home page (/).
   - If the player is in the middle of a game (a game is open in #app and it is not on its How to play screen or its
     end screen), tapping the link opens a popup first: "Keep playing" or "Quit to home page". The page behind it
     steps back (shrinks a little, blurs and darkens), so only the popup stays bright.
   The check is generic: the games route by #hash, the shared rules screen renders .ar and the shared end screen
   renders .ae (games/shared/rules.js, endscreen.js), so new games get the popup without changes here. */
(function () {
  if (location.pathname === '/' || location.pathname === '/index.html') return;
  const HOME = '/';
  /* The bar takes the colour of the game you are in (the same colour as its screen on the home page):
     background, text and the darker shadow under the popup button. Other pages keep the Crank it! orange. */
  const GAME_COLOURS = {
    '/yearth/': ['#1d2bd8', '#fff', '#121c8f'],
    '/stock-jock/': ['#0b7d56', '#fff', '#07563b'],
    '/popularity-contest/': ['#ffc629', '#14110f', '#c99400']
  };
  const gc = Object.keys(GAME_COLOURS).find(p => location.pathname.startsWith(p));
  if (gc) ['--ckb', '--ckt', '--cks'].forEach((v, i) => document.documentElement.style.setProperty(v, GAME_COLOURS[gc][i]));
  const CSS = `
:root{--ckb:#ca4407;--ckt:#fff;--cks:#952c00}
.ck-bar{position:sticky;top:0;z-index:9000;display:flex;align-items:center;padding:0 max(3vw,8px);background:var(--ckb);color:var(--ckt);
  padding-top:env(safe-area-inset-top);font-family:Montserrat,system-ui,sans-serif}
.ck-home{display:inline-flex;align-items:center;gap:10px;min-height:48px;padding:0 14px 0 6px;color:var(--ckt);text-decoration:none;
  font-weight:700;font-size:15px;border-radius:12px;-webkit-tap-highlight-color:transparent}
.ck-home:hover{background:rgb(255 255 255/.16)}
.ck-home:focus-visible{outline:3px solid var(--ckt);outline-offset:-3px}
.ck-home svg{flex:none;width:26px;height:26px}
.ck-home b{font-weight:800}
.ck-dim{position:fixed;inset:0;z-index:9500;background:rgb(10 8 6/.78);display:flex;align-items:center;justify-content:center;padding:16px;
  font-family:Montserrat,system-ui,sans-serif}
.ck-dlg{background:#fffaf2;color:#14110f;border-radius:22px;padding:24px 20px 20px;width:100%;max-width:400px;text-align:center;
  box-shadow:0 18px 50px rgb(0 0 0/.35)}
.ck-dlg h2{margin:0 0 8px;font:800 24px/1.15 Montserrat,system-ui,sans-serif;letter-spacing:-.01em}
.ck-dlg p{margin:0 0 18px;font-size:16px;line-height:1.45;color:#4a4440}
.ck-dlg button{display:block;width:100%;min-height:54px;border:0;border-radius:14px;font:800 18px Montserrat,system-ui,sans-serif;cursor:pointer}
.ck-dlg button+button{margin-top:10px}
.ck-keep{background:var(--ckb);color:var(--ckt);box-shadow:0 4px 0 var(--cks)}
.ck-quit{background:#f1ece8;color:#14110f}
.ck-dlg button:focus-visible{outline:3px solid #14110f;outline-offset:3px}
html.ck-away{overflow:hidden}
html.ck-away body>:not(.ck-dim){transform:scale(.94);filter:blur(3px) brightness(.7);transform-origin:50% 30vh;pointer-events:none}
@media(prefers-reduced-motion:no-preference){.ck-dlg{animation:ck-in .2s ease-out}@keyframes ck-in{from{opacity:0;transform:translateY(12px) scale(.97)}}
  .ck-dim{animation:ck-fade .2s ease-out}@keyframes ck-fade{from{opacity:0}}
  body>:not(.ck-dim){transition:transform .25s ease-out,filter .25s ease-out}}
/* game pages: the game's own header (logo, name and mini-game links) joins the bar, on its right */
.ck-bar .logo{margin-left:auto;display:flex;align-items:center;gap:8px;min-height:48px;color:var(--ckt);text-decoration:none;
  font:800 20px/1 Montserrat,system-ui,sans-serif;letter-spacing:-.02em;white-space:nowrap}
.ck-bar .logo svg{flex:none;width:30px;height:30px;padding:4px;box-sizing:border-box;border-radius:50%;background:#fffaf2}
.ck-bar .logo:focus-visible,.ck-bar nav a:focus-visible{outline:3px solid var(--ckt);outline-offset:-3px;border-radius:12px}
.ck-bar nav{display:flex;gap:2px;margin-left:12px;overflow-x:auto}
.ck-bar nav a{flex:none;color:var(--ckt);text-decoration:none;font-weight:600;font-size:15px;padding:8px 10px;border-radius:999px;opacity:.85}
.ck-bar nav a:hover,.ck-bar nav a.on{opacity:1;background:color-mix(in srgb,var(--ckt) 16%,transparent)}
@media(max-width:760px){.ck-bar nav{display:none}}
@media(max-width:420px){.ck-home .ck-back{display:none}.ck-bar .logo{font-size:17px}}
@media print{.ck-bar{display:none}}`;
  const ICON = '<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="13" fill="var(--ckt)"/><path d="M15.5 7.5 10 13l5.5 5.5" fill="none" stroke="var(--ckb)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* true while a round is being played: a game is open, past How to play and not finished */
  function midGame() {
    const app = document.getElementById('app');
    if (!app || !location.hash.slice(1) || !app.firstElementChild) return false;
    return !app.querySelector('.ar, .ae');
  }

  let dim = null, opener = null;
  function close() {
    if (!dim) return;
    dim.remove(); dim = null;
    document.documentElement.classList.remove('ck-away'); /* the page steps forward again */
    window.removeEventListener('keydown', onKey, true);
    if (opener) opener.focus({preventScroll: true});
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') { /* keep focus inside the popup */
      const b = dim.querySelectorAll('button'), first = b[0], last = b[b.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    e.stopPropagation(); /* games listen for keys (Enter, numbers); don't let them act behind the popup */
  }
  function ask(link) {
    opener = link;
    dim = document.createElement('div');
    dim.className = 'ck-dim';
    dim.innerHTML = `<div class="ck-dlg" role="alertdialog" aria-modal="true" aria-labelledby="ck-h" aria-describedby="ck-p">
      <h2 id="ck-h">Quit this game?</h2><p id="ck-p">You're in the middle of a game. If you go to the home page now, this round won't be saved.</p>
      <button class="ck-keep" type="button">Keep playing</button><button class="ck-quit" type="button">Quit and go home</button></div>`;
    dim.querySelector('.ck-keep').onclick = close;
    dim.querySelector('.ck-quit').onclick = () => { location.href = HOME; };
    dim.addEventListener('click', e => { if (e.target === dim) close(); });
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(dim);
    document.documentElement.classList.add('ck-away'); /* the page steps back and darkens, so only the popup stays bright */
    dim.querySelector('.ck-keep').focus({preventScroll: true});
  }

  function init() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    const bar = document.createElement('nav');
    bar.className = 'ck-bar'; bar.setAttribute('aria-label', 'Crank it!');
    bar.innerHTML = `<a class="ck-home" href="${HOME}" aria-label="Back to Crank it!">${ICON}<span><span class="ck-back">Back to </span><b>Crank it!</b></span></a>`;
    const link = bar.firstChild;
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; /* opening in a new tab doesn't leave the game */
      if (midGame()) { e.preventDefault(); ask(link); }
    });
    document.body.prepend(bar);
    /* on a game page, move the game's header (logo, name, mini-game links) into the bar: one row, Crank it! on the left */
    const top = gc && document.querySelector('header.top');
    if (top) { bar.append(...top.children); top.remove(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
