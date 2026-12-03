/* Ad slots for the public site (crank it games). CANONICAL COPY: games/shared/ads.js, copied into every game by
   sh games/shared/sync.sh, and to /ads.js for the home page by build.mjs.

   Does nothing unless the build has switched ads on. build.mjs reads site.config.json and, when adsenseClient is set,
   adds the AdSense script and window.CRANK_ADS = {client, slots} to every page. So local copies, the claude.ai
   artifact versions and builds without a publisher ID never show ads.

   Usage: ARCADE.ad(el, 'end')   // el is an empty box; 'end' or 'home' names a slot in site.config.json adSlots
   Ads only go where nobody is mid-game: the home page and the end screen. The EU/UK consent banner comes from
   AdSense's own Privacy & messaging tool, which the AdSense script loads by itself. */
(function () {
  const A = window.ARCADE = window.ARCADE || {};
  const CSS = `.ca-ad{margin:18px auto;max-width:728px;text-align:center}
.ca-ad small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.6;margin-bottom:4px}
.ca-ad:has(ins[data-ad-status=unfilled]){display:none}`;
  A.ad = (el, name) => {
    const cfg = window.CRANK_ADS, slot = cfg && cfg.slots && cfg.slots[name];
    if (!el || !cfg || !cfg.client || !slot) return false;
    if (!document.getElementById('ca-ad-css')) {
      const s = document.createElement('style'); s.id = 'ca-ad-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    el.classList.add('ca-ad');
    el.innerHTML = '<small>Advertisement</small><ins class="adsbygoogle" style="display:block" data-ad-format="auto" data-full-width-responsive="true"></ins>';
    const ins = el.querySelector('ins');
    ins.setAttribute('data-ad-client', cfg.client);
    ins.setAttribute('data-ad-slot', slot);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { el.innerHTML = ''; return false; }
    return true;
  };
})();
