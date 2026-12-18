/* Jet Lap: name every country before the clock runs out. Each country you name lights up on the map, and a plane flies
   there from the last one; a short flight (border to border) earns a short flight bonus. World: 196 countries in 20 minutes.
   Continents: 10 minutes each. Map and distances: jetlap-map.js (data-tools/jetlap-map.mjs). */
window.SC = window.SC || {}; SC.G = SC.G || {};
SC.JET = (() => {
  const J = SC.JL;
  /* other names players type, beyond the name shown (matching ignores case, accents, spaces and punctuation) */
  const ALSO = {
    USA: 'usa,us,america,united states of america', GBR: 'uk,great britain,britain,england,scotland,wales', ARE: 'uae,emirates',
    CAF: 'car', COD: 'drc,democratic republic of the congo,congo kinshasa,zaire', COG: 'congo brazzaville,congo republic',
    CIV: "cote d'ivoire", CZE: 'czech republic', TUR: 'turkey', MMR: 'burma', SWZ: 'swaziland', MKD: 'macedonia',
    TLS: 'east timor', CPV: 'cabo verde', VAT: 'vatican,holy see', PRK: 'dprk', BIH: 'bosnia,bosnia herzegovina',
    NLD: 'holland', VCT: 'saint vincent,st vincent', KNA: 'saint kitts,st kitts,st kitts and nevis', LCA: 'st lucia',
    STP: 'sao tome', ATG: 'antigua', TTO: 'trinidad', PNG: 'png', NZL: 'nz', FSM: 'federated states of micronesia',
    SLB: 'solomons', GNQ: 'eq guinea', LAO: 'lao', RUS: 'russian federation', VNM: 'viet nam', PSE: 'state of palestine,palestinian territories',
    GMB: 'the gambia', BHS: 'the bahamas', KOR: 'republic of korea', SAU: 'ksa', DOM: 'dominican rep'
  };
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, 'and').replace(/\bst\.?\s/g, 'saint ').replace(/^the\s+/, '').replace(/[^a-z]/g, '');
  const KEYS = {}; // normalised name -> [ISO codes]
  const add = (k, c) => { k = norm(k); if (k) (KEYS[k] = KEYS[k] || []).includes(c) || KEYS[k].push(c); };
  for (const c of J.ORDER) { add(J.C[c].n, c); (ALSO[c] || '').split(',').forEach(a => add(a, c)); }
  KEYS.congo = ['COG', 'COD']; // "Congo" counts for both Congos
  /* edit distance with swapped neighbours (Damerau-Levenshtein, optimal string alignment) */
  const dist = (a, b) => {
    const d = Array.from({length: a.length + 1}, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  };
  const slack = n => n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0;
  /* what a typed answer names: {exact, codes} or null. Close misspellings count when one country is clearly meant. */
  const match = typed => {
    const t = norm(typed); if (!t) return null;
    if (KEYS[t]) return {exact: true, codes: KEYS[t]};
    let best = Infinity, codes = new Set();
    for (const [k, cs] of Object.entries(KEYS)) {
      const s = Math.min(slack(k.length), slack(t.length)); if (!s || Math.abs(k.length - t.length) > s) continue;
      const e = dist(t, k); if (e > s) continue;
      if (e < best) { best = e; codes = new Set(cs); } else if (e === best) cs.forEach(c => codes.add(c));
    }
    return codes.size === 1 ? {exact: false, codes: [...codes]} : null;
  };
  /* how far a typed answer is from a country's closest name */
  const gap = (typed, c) => Math.min(...Object.entries(KEYS).filter(([, cs]) => cs.includes(c)).map(([k]) => dist(norm(typed), k)));
  /* border-to-border distance in km (0 for neighbours) */
  const N = J.ORDER.length, IDX = Object.fromEntries(J.ORDER.map((c, i) => [c, i]));
  const km = (a, b) => {
    let i = IDX[a], j = IDX[b]; if (i === j) return 0; if (i > j) [i, j] = [j, i];
    const k = i * N - i * (i + 1) / 2 + (j - i - 1);
    return parseInt(J.D.substr(2 * k, 2), 36) * 10;
  };
  const BONUS = [[500, 100], [1500, 50], [3000, 25], [6000, 10]];
  const bonus = k => (BONUS.find(b => k < b[0]) || [0, 0])[1];
  return {norm, match, gap, km, bonus, BONUS, KEYS};
})();

SC.G.jetlap = function (app) {
  const J = SC.JL, X = SC.JET, $ = id => app.querySelector('#' + id), f = n => n.toLocaleString('en-US');
  const CONTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
  const MODES = [{id: 'World', min: 20}, ...CONTS.map(c => ({id: c, min: 10}))];
  const list = m => J.ORDER.filter(c => m === 'World' || J.C[c].ct === m);
  const byName = cs => cs.slice().sort((a, b) => J.C[a].n.localeCompare(J.C[b].n, 'en'));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const dayKey = 'sc_jetlap_today';
  const bestToday = m => { const s = SC.store.get(dayKey); return s && s.d === today() && s.m && s.m[m] ? s.m[m] : null; };
  const saveToday = (m, r) => {
    let s = SC.store.get(dayKey); if (!s || s.d !== today()) s = {d: today(), m: {}};
    const p = s.m[m]; if (!p || r.total > p.total) s.m[m] = r; SC.store.set(dayKey, s);
  };
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const PLANE = 'M0,-10 L2,-3 L10,2 L10,4 L2,1 L1.5,7 L4,9 L4,10.5 L0,9.5 L-4,10.5 L-4,9 L-1.5,7 L-2,1 L-10,4 L-10,2 L-2,-3 Z';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = null, idle = null;
  addEventListener('hashchange', stop, {once: true}); // leaving the game stops the clock

  app.innerHTML = SC.head('jetlap', 'Name every country. Short flights score a bonus.') + '<div id="jl"></div>';
  const host = $('jl');

  function picker() {
    stop();
    host.innerHTML = `<div class="jl-pick">${MODES.map(m => {
      const n = list(m.id).length, b = bestToday(m.id);
      return `<button class="jl-mode${m.id === 'World' ? ' jl-world' : ''}" data-m="${m.id}">
        <svg viewBox="${J.V[m.id].join(' ')}" aria-hidden="true">${list(m.id).map(c => `<path d="${J.C[c].d}"/>`).join('')}</svg>
        <b>${m.id}</b><span>${n} countries · ${m.min} min</span>${b ? `<span class="jl-best">Best today: ${b.found}/${n}</span>` : ''}</button>`;
    }).join('')}</div>`;
    host.querySelector('.jl-pick').onclick = e => { const b = e.target.closest('[data-m]'); if (b) play(b.dataset.m); };
  }

  function stop() { clearInterval(timer); clearTimeout(idle); timer = idle = null; }

  function play(mode) {
    const all = list(mode), want = new Set(all), found = [], seen = new Set(), M = MODES.find(m => m.id === mode);
    const vb = J.V[mode].slice(), home = vb.slice(), dotR = vb[2] / 1000 * 3.2;
    let left = M.min * 60, bonusPts = 0, done = false, last = null;
    const hops = []; // the last three flights, oldest first
    const tables = (mode === 'World' ? CONTS : [mode]).map(ct => `<div class="jl-t" data-ct="${ct}"><div class="jl-th"><b>${ct}</b><span data-n="${ct}">0/${list(ct).length}</span></div>
      <ol>${byName(list(ct)).map(c => `<li data-c="${c}"></li>`).join('')}</ol></div>`).join('');
    host.innerHTML = `<div id="jlend"></div><section class="stage jl-stage" style="--c:${SC.meta('jetlap').c}">
      <div class="jl-hud"><b class="jl-tag">${mode}</b><span class="jl-s"><small>Time</small><b id="jltime">${clock(left)}</b></span>
        <span class="jl-s"><small>Found</small><b><span id="jlfound">0</span><i>/${all.length}</i></b></span><span class="jl-s"><small>✈ Short flight bonus</small><b id="jlbonus">+0</b></span></div>
      <div class="jl-map"><svg id="jlsvg" viewBox="${vb.join(' ')}" role="img" aria-label="Map of ${mode === 'World' ? 'the world' : mode}">
        <path class="jl-other" d="${J.O}"/>${J.ORDER.map(c => `<path class="jl-c${want.has(c) ? '' : ' jl-out'}" data-c="${c}" d="${J.C[c].d}"/>`).join('')}
        ${all.filter(c => J.C[c].dot).map(c => `<circle class="jl-dot" data-c="${c}" cx="${Math.min(J.C[c].p[0], J.W - dotR)}" cy="${J.C[c].p[1]}" r="${dotR}"/>`).join('')}
        <g id="jlroutes"></g></svg>
        <div class="jl-zoom"><button id="jlin" aria-label="Zoom in">+</button><button id="jlout" aria-label="Zoom out">−</button></div>
        <div class="jl-pop" id="jlpop" aria-live="polite"></div></div>
      <div class="jl-in"><input id="jlinput" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Type a country" placeholder="Type a country">
        <button class="jl-give" id="jlgive">Give up</button></div></section>
      <div class="jl-tables${mode === 'World' ? '' : ' jl-one'}">${tables}</div>`;
    const svg = $('jlsvg'), input = $('jlinput'), routes = $('jlroutes');
    const shapes = c => svg.querySelectorAll(`[data-c="${c}"]`);
    const plane = svgEl('g', {class: 'jl-plane'}); plane.innerHTML = `<circle r="13"/><path d="${PLANE}"/>`;
    const ps = vb[2] / 1000 * 0.9;

    /* zoom: buttons and dragging */
    const setVb = () => svg.setAttribute('viewBox', vb.join(' '));
    const zoom = k => {
      const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, w = Math.min(home[2], Math.max(home[2] / 8, vb[2] * k)), h = w * home[3] / home[2];
      vb[0] = cx - w / 2; vb[1] = cy - h / 2; vb[2] = w; vb[3] = h; if (w === home[2]) vb.splice(0, 4, ...home); setVb();
    };
    $('jlin').onclick = () => zoom(0.6); $('jlout').onclick = () => zoom(1 / 0.6);
    let drag = null;
    svg.addEventListener('pointerdown', e => { if (vb[2] < home[2]) { drag = {x: e.clientX, y: e.clientY, v: vb.slice()}; svg.setPointerCapture(e.pointerId); } });
    svg.addEventListener('pointermove', e => {
      if (!drag) return; const s = vb[2] / svg.clientWidth;
      vb[0] = drag.v[0] - (e.clientX - drag.x) * s; vb[1] = drag.v[1] - (e.clientY - drag.y) * s; setVb();
    });
    svg.addEventListener('pointerup', () => { drag = null; });

    function fly(from, to) {
      const a = J.C[from].p, b = J.C[to].p;
      hops.push(svgEl('line', {x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'jl-route', 'stroke-width': ps * 2.2, 'stroke-dasharray': `${ps * 6} ${ps * 5}`}));
      if (hops.length > 3) hops.shift();
      routes.replaceChildren(...hops.map((l, i) => { l.style.opacity = [0.35, 0.65, 1].slice(3 - hops.length)[i]; return l; }), plane);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI + 90, t0 = performance.now(), T = still ? 0 : 700;
      const step = now => {
        const p = T ? Math.min(1, (now - t0) / T) : 1, e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
        plane.setAttribute('transform', `translate(${a[0] + (b[0] - a[0]) * e},${a[1] + (b[1] - a[1]) * e}) rotate(${ang}) scale(${ps})`);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    function land(c) {
      routes.replaceChildren(...hops, plane);
      plane.setAttribute('transform', `translate(${J.C[c].p[0]},${J.C[c].p[1]}) scale(${ps})`);
    }

    function take(c) {
      if (seen.has(c)) return;
      seen.add(c); found.push(c);
      svg.querySelectorAll('.jl-just').forEach(e => e.classList.remove('jl-just'));
      shapes(c).forEach(e => e.classList.add('jl-on', 'jl-just'));
      const li = host.querySelector(`li[data-c="${c}"]`); li.textContent = J.C[c].n;
      host.querySelectorAll('li.jl-just').forEach(e => e.classList.remove('jl-just')); li.classList.add('jl-hit', 'jl-just');
      const ct = J.C[c].ct; host.querySelector(`[data-n="${ct}"]`).textContent = `${list(ct).filter(x => seen.has(x)).length}/${list(ct).length}`;
      let msg = J.C[c].n;
      if (last) {
        const k = X.km(last, c), b = X.bonus(k); bonusPts += b; fly(last, c);
        msg += ` <em>${b ? '+' + b : f(k) + ' km'}</em>`;
      } else land(c);
      last = c;
      $('jlfound').textContent = found.length; $('jlbonus').textContent = '+' + f(bonusPts);
      const pop = $('jlpop'); pop.innerHTML = msg; pop.classList.remove('jl-show'); void pop.offsetWidth; pop.classList.add('jl-show');
    }

    /* answers go in as soon as they're spelled, with no Enter. A misspelling waits while it could still be the start
       of a name to find (Austra... for Australia, not Austria). After a name goes in, the next letters are checked
       against it: typing on from Niger to Nigeria brings the word back, and the rest of a name that already counted
       (the "a" of USA after US, the "n" of Kazakstan) is dropped instead of starting the next answer. */
    let after = null; // {text, codes, gap} of the answer that just went in
    const openKey = t => Object.entries(X.KEYS).some(([k, cs]) => k !== t && k.startsWith(t) && cs.some(c => want.has(c) && !seen.has(c)));
    function check(final) {
      clearTimeout(idle);
      let v = input.value;
      if (after && v) {
        const joined = after.text + v, jt = X.norm(joined), g = Math.min(...after.codes.map(c => X.gap(joined, c)));
        const sameName = Object.entries(X.KEYS).some(([k, cs]) => k.startsWith(jt) && cs.some(c => after.codes.includes(c)));
        if (openKey(jt) || (X.match(joined) || {codes: []}).codes.some(c => want.has(c) && !seen.has(c))) { input.value = v = joined; after = null; }
        else if (sameName || g <= after.gap) { after = {...after, text: joined, gap: g}; input.value = ''; return; }
        else after = null;
      }
      const m = X.match(v); if (!m) { if (final && v.trim()) nope(); return; }
      const open = m.codes.filter(c => want.has(c) && !seen.has(c));
      const longer = openKey(X.norm(v));
      if (!open.length) { if (final) { nope(m.codes.some(c => seen.has(c)) ? 'Already found' : `Not in ${mode}`); input.value = ''; } else if (!longer) idle = setTimeout(() => check(true), 900); return; }
      if (!final && !m.exact && longer) { idle = setTimeout(() => check(true), 900); return; }
      open.forEach(take); input.value = '';
      after = {text: v, codes: open, gap: Math.min(...open.map(c => X.gap(v, c)))};
      if (seen.size === all.length) finish('all');
    }
    function nope(txt) {
      input.classList.remove('jl-shake'); void input.offsetWidth; input.classList.add('jl-shake');
      if (txt) { const pop = $('jlpop'); pop.textContent = txt; pop.classList.remove('jl-show'); void pop.offsetWidth; pop.classList.add('jl-show'); }
    }
    input.addEventListener('input', () => check(false));
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(true); } });
    $('jlgive').onclick = () => finish('gave up');
    input.focus({preventScroll: true});
    timer = setInterval(() => { left--; $('jltime').textContent = clock(Math.max(0, left)); if (left <= 0) finish('time'); }, 1000);

    function finish(why) {
      if (done) return; done = true; stop();
      input.disabled = true; $('jlgive').disabled = true;
      for (const c of all) if (!seen.has(c)) {
        shapes(c).forEach(e => e.classList.add('jl-miss'));
        const li = host.querySelector(`li[data-c="${c}"]`); li.textContent = J.C[c].n; li.classList.add('jl-missed');
      }
      const n = found.length, total = n * 100 + bonusPts, max = all.length * 100 + (all.length - 1) * 100;
      const used = M.min * 60 - Math.max(0, left);
      saveToday(mode, {found: n, total, time: used});
      const rows = (mode === 'World' ? CONTS : [mode]).map(ct => [ct, `${list(ct).filter(c => seen.has(c)).length} of ${list(ct).length}`]);
      rows.push(['Short flight bonus', '+' + f(bonusPts)], ['Time', clock(used)]);
      ARCADE.end($('jlend'), {brand: 'Yearth', key: 'sc_best_jetlap_' + mode.replace(/\s/g, '').toLowerCase(), title: `Jet Lap: ${mode}`, mode: 'score',
        right: n, of: all.length, detail: `${n} of ${all.length} countries${why === 'all' ? ', every one!' : why === 'time' ? ' before time ran out' : ''}`,
        total, max, rank: n === all.length ? 'World traveller' : n >= all.length * 0.75 ? 'Frequent flyer' : n >= all.length * 0.4 ? 'Weekend tripper' : 'Still at the gate',
        head: ['', ''], rows, share: `✈ ${n}/${all.length} countries`, again: () => play(mode), id: 'jetlap', games: SC.GAMES});
      const pick = document.createElement('button'); pick.className = 'btn jl-other-mode'; pick.textContent = 'Pick another map';
      pick.onclick = picker; $('jlend').appendChild(pick);
      $('jlend').scrollIntoView({block: 'start', behavior: still ? 'auto' : 'smooth'});
    }
  }
  picker();
};
