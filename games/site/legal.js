/* Legal links (terms, credits, privacy) for every page of the live site. build.mjs adds this script to each page's <head>.
   - A page with an element marked data-legal (the home footer, the privacy page) keeps its own links;
     every other page gets a small "About us · Contact · Terms of use · Credits · Privacy policy · Cookie settings" bar at the bottom.
   - Any link or button marked data-cookie-settings reopens Google's consent message (AdSense Privacy & messaging),
     so visitors can withdraw or change consent at any time, as GDPR requires. Where that message doesn't run
     (outside the EEA, UK and Switzerland, or before it loads) the link just opens the privacy page. */
(function () {
  const fc = window.googlefc = window.googlefc || {};
  fc.callbackQueue = fc.callbackQueue || [];
  const settings = e => {
    if (typeof fc.showRevocationMessage === 'function') { e.preventDefault(); fc.showRevocationMessage(); }
  };
  function init() {
    if (!document.querySelector('[data-legal]')) {
      const s = document.createElement('style');
      s.textContent = '.ca-legal{display:flex;flex-wrap:wrap;gap:6px 20px;justify-content:center;padding:18px 16px 24px;font-size:13px;opacity:.8}.ca-legal a{color:inherit;padding:12px 0}';
      document.head.appendChild(s);
      const nav = document.createElement('nav');
      nav.className = 'ca-legal'; nav.setAttribute('aria-label', 'Legal');
      nav.innerHTML = '<a href="/about/">About us</a><a href="/contact/">Contact</a><a href="/terms/">Terms of use</a><a href="/credits/">Credits</a><a href="/privacy/">Privacy policy</a><a href="/privacy/#cookies" data-cookie-settings>Cookie settings</a>';
      document.body.appendChild(nav);
    }
    document.querySelectorAll('[data-cookie-settings]').forEach(a => a.addEventListener('click', settings));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
