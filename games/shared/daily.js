/* Daily puzzles, streaks, share text and the countdown to tomorrow's puzzle.
   CANONICAL COPY: games/shared/daily.js. Each game ships its own copy at game/shared/daily.js; after editing run
   sh games/shared/sync.sh   (the build also copies it to /daily.js for the home page).

   How the day works (like Wordle): the puzzle is picked from the date, so everyone gets the same puzzle on the same
   calendar date, and it resets at the player's own local midnight. Puzzle #1 was 3 Dec 2026 (EPOCH below).
   Each game deals its rounds with A.deal (no repeats until the pool is used up); tools/daily-check/check.mjs tests it.
   Nothing is sent anywhere: today's progress, the result and the streak live in this browser's localStorage:
     arcade_daily_<id>   today's puzzle: {key, n, res (the game's own progress), done, total, max, grid}
     arcade_streak_<id>  {last: 'YYYY-MM-DD' of the last finished daily, count, best, frz (streak freezes banked),
                          saved / earned (day a freeze was last used / earned)}
   One attempt a day: games save progress after every answer, so reloading resumes instead of restarting.

   ARCADE.DAILY lists each game's daily (id -> brand, mini-game, page path). Games use:
     ARCADE.day(offset)       {key:'2026-12-03', n:1, label:'Thu 3 Dec'}; offset -1 = yesterday
     ARCADE.rng(seed)         seeded random numbers 0..1 (same seed, same numbers)
     ARCADE.deal(seed, n, lanes, clash)  puzzle #n's picks from the pools, no repeats until a pool is used up
     ARCADE.daily.load(id)    today's saved state or null      ARCADE.daily.save(id, {res})
     ARCADE.daily.streak(id)  {count, best, today}             ARCADE.daily.status(id)
   and pass `daily: {id, grid, yesterday}` to ARCADE.end, which records the finish, the streak, and shows the
   share button and countdown. */
(function () {
  const A = window.ARCADE = window.ARCADE || {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  A.SITE_HOST = 'crankit-game.com';
  A.DAILY = {
    yearth: {brand: 'Yearth', game: 'rewind', title: 'Data Rewind', path: '/yearth/', c: '#1d2bd8', d: 'Five countries, five hidden years. Guess each year.'},
    yearthmisprint: {brand: 'Yearth', game: 'misprint', title: 'Misprint', path: '/yearth/', c: '#c2185b', d: 'Five countries in five years, three facts each. Spot the misprint.'},
    stockjock: {brand: 'Stock Jock', game: 'ghost', title: 'Ghost Chart', path: '/stock-jock/', c: '#0c8a5f', d: 'Five charts, two stocks on each. Tell them apart.'},
    searchparty: {brand: 'Popularity Contest', game: 'versus', title: 'Search Off', path: '/popularity-contest/', c: '#ff5a36', d: 'Eight head-to-heads. Which did the world search more?'}
  };
  A.dailyFor = brand => Object.keys(A.DAILY).find(k => A.DAILY[k].brand === brand) || null;

  const pad = n => String(n).padStart(2, '0');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const EPOCH = Date.UTC(2026, 11, 3);
  A.day = (offset = 0) => {
    const t = new Date(), d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + offset);
    return {key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      n: Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5) + 1,
      label: `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`};
  };
  A.rng = seed => { let h = 2166136261; for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; };

  /* A.deal(seed, n, lanes, clash): what daily puzzle #n uses, dealt like cards so nothing repeats too soon.
     lanes: [{pool, count}] (one lane per difficulty, or just one). Returns one array of picks per lane.
     Each lane's pool is shuffled into a deck (seeded, so it's the same for everyone) and each day takes the next cards.
     A card comes back only once the rest of its deck has been dealt (and a whole puzzle never comes back). clash(a, b) (default: same item) says two cards
     can't be on the same day, or on two days in a row; e.g. two rounds about the same country. If a pool is too
     small for that, the "not yesterday" rule is dropped, never the "not twice today" one.
     The deal is replayed from puzzle #1, so it depends only on the pools: keep them in a fixed order (the data files
     do). Adding items to a pool re-deals the days after the change, which is fine; it never repeats sooner. */
  const DEALS = {};
  const mix = (a, rand) => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  A.deal = (seed, n, lanes, clash = (a, b) => a === b) => {
    const id = seed + '|' + lanes.map(l => l.pool.length + 'x' + l.count).join(',');
    const st = DEALS[id] = DEALS[id] || {days: [], seen: new Set(), bags: lanes.map(() => []), decks: lanes.map(() => 0), used: lanes.map(() => new Map())};
    const total = lanes.reduce((s, l) => s + l.count, 0), key = (li, x) => li + ':' + lanes[li].pool.indexOf(x);
    while (st.days.length < Math.max(1, n)) {
      const day = st.days.length, prev = day ? st.days[day - 1].flat() : [], today = [], keys = [];
      st.days.push(lanes.map((ln, li) => {
        const bag = st.bags[li], got = [], used = st.used[li];
        /* a new deck: cards dealt in the last half-deck's worth of days go to its end, so they don't come straight back */
        const refill = () => {
          const fresh = mix(ln.pool.filter(x => !bag.includes(x)), A.rng(seed + ':' + li + ':' + st.decks[li]++)), gap = ln.pool.length / ln.count / 2;
          const recent = x => used.has(x) && day - used.get(x) < gap;
          bag.push(...fresh.filter(x => !recent(x)), ...fresh.filter(recent));
        };
        for (const strict of [true, false]) {
          for (let pass = 0; pass < 2 && got.length < ln.count; pass++) {
            if (pass || !bag.length) refill();
            for (let i = 0; i < bag.length && got.length < ln.count;) {
              const x = bag[i], k = key(li, x);
              const last = today.length === total - 1 && st.seen.has([...keys, k].sort().join());   /* never a whole puzzle twice */
              if (!today.some(y => clash(x, y)) && !(strict && (prev.some(y => clash(x, y)) || last))) { bag.splice(i, 1); got.push(x); today.push(x); keys.push(k); used.set(x, day); } else i++;
            }
          }
          if (got.length >= ln.count) break;
        }
        return got;
      }));
      st.seen.add(keys.sort().join());
    }
    return st.days[Math.max(1, n) - 1];
  };

  const ON = {};   /* the day each daily was opened on */
  A.daily = {
    load(id) { const k = A.day().key, s = get('arcade_daily_' + id); ON[id] = k; return s && s.key === k ? s : null; },
    /* if midnight passed while the puzzle was open, the answer belongs to yesterday's puzzle: don't save it under
       today's, just reload so the player gets today's puzzle */
    save(id, part) {
      const d = A.day();
      if (ON[id] && ON[id] !== d.key) { try { location.reload(); } catch (e) {} return null; }
      const s = A.daily.load(id) || {key: d.key, n: d.n}; Object.assign(s, part); set('arcade_daily_' + id, s); return s;
    },
    /* marks today's puzzle finished and moves the streak on (only once a day) */
    finish(id, part) {
      const s = A.daily.save(id, Object.assign({done: true}, part)), t = A.day().key, y = A.day(-1).key;
      if (!s) return null;
      const k = get('arcade_streak_' + id) || {last: null, count: 0, best: 0};
      if (k.last !== t) {
        /* a streak freeze covers one missed day: earned at every 7 days in a row, at most 2 banked */
        const frz = k.frz || 0, saved = k.last === A.day(-2).key && frz > 0 && k.count > 0;
        if (saved) { k.frz = frz - 1; k.saved = t; }
        k.count = k.last === y || saved ? k.count + 1 : 1; k.best = Math.max(k.best || 0, k.count); k.last = t;
        if (k.count % 7 === 0) { k.frz = Math.min(2, (k.frz || 0) + 1); k.earned = t; }
        set('arcade_streak_' + id, k);
      }
      if (A.badges) A.badges.onStreak(A.daily.streak(id));
      return s;
    },
    /* current streak: still alive if the last finish was today or yesterday, or the day before with a streak freeze
       banked (finishing today uses it). frz: freezes banked; saved/earned: a freeze was used/earned today;
       milestone: today's finish reached one of ARCADE.MILESTONES */
    streak(id) {
      const k = get('arcade_streak_' + id), t = A.day().key, y = A.day(-1).key;
      if (!k) return {count: 0, best: 0, today: false, frz: 0};
      const alive = k.last === t || k.last === y || (k.last === A.day(-2).key && (k.frz || 0) > 0);
      return {count: alive ? k.count : 0, best: k.best || 0, today: k.last === t, frz: alive ? k.frz || 0 : 0, saved: k.saved === t, earned: k.earned === t,
        atRisk: alive && k.last === A.day(-2).key, milestone: k.last === t && (A.MILESTONES || []).includes(k.count)};
    },
    status(id) { const s = A.daily.load(id); return {n: A.day().n, done: !!(s && s.done), started: !!s, total: s && s.total, max: s && s.max, grid: s && s.grid}; }
  };
  A.streakText = c => c >= 2 ? `🔥 ${c} days in a row` : c === 1 ? '🔥 Day 1 of your streak' : '';

  /* the share text: game, puzzle number, emoji grid, score, streak and the link. No answers. */
  A.dailyShare = (id, o) => {
    const g = A.DAILY[id], k = A.daily.streak(id), f = o.fmt || (v => v.toLocaleString('en-US'));
    return [`${g.brand} Daily #${o.n || A.day().n} · ${g.title}`, `${o.grid} ${f(o.total)}${o.max !== undefined ? '/' + f(o.max) : ''}`,
      k.count >= 2 ? `🔥 ${k.count} days in a row` : '', `${A.SITE_HOST}${g.path}`].filter(Boolean).join('\n');
  };
  /* phones: the system share sheet; elsewhere (or if it fails): copy to the clipboard */
  A.share = (text, out) => {
    const copy = () => { try { navigator.clipboard.writeText(text).then(() => out.textContent = 'Copied! Paste it in your group chat.', () => out.textContent = text); } catch (e) { out.textContent = text; } };
    const phone = window.matchMedia && matchMedia('(pointer:coarse)').matches;
    if (phone && navigator.share) navigator.share({text}).catch(e => { if (!e || e.name !== 'AbortError') copy(); });
    else copy();
  };

  /* live "07:12:33" until the next local midnight; when it passes, shows "now" and calls onZero */
  A.countdown = (el, onZero) => {
    const tick = () => {
      if (!el.isConnected) { clearInterval(iv); return; }
      const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), s = Math.max(0, Math.round((next - now) / 1000));
      if (el.dataset.key && el.dataset.key !== A.day().key) { el.textContent = 'now'; clearInterval(iv); if (onZero) onZero(); return; }
      el.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    };
    el.dataset.key = A.day().key;
    const iv = setInterval(tick, 1000); tick();
  };

  const CSS = `
.dy{display:flex;align-items:center;gap:14px;flex-wrap:wrap;text-decoration:none;color:#fff;background:var(--c);border-radius:20px;padding:16px 18px;margin:0 0 18px;
 box-shadow:0 6px 0 color-mix(in srgb,var(--c) 55%,#000);border:2px solid rgb(255 255 255/.85);font-family:Montserrat,system-ui,sans-serif}
.dy .dt{flex:1 1 220px;min-width:0}
.dy small{display:block;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;opacity:.92}
.dy b{display:block;font:800 clamp(21px,3.6vw,27px)/1.15 Montserrat,sans-serif}
.dy .dd{display:block;font-size:15px;opacity:.95;margin-top:2px}
.dy .ds{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:14px;font-weight:600;margin-top:6px}
.dy .dg{flex:none;background:#fff;color:#14110f;border-radius:999px;padding:11px 20px;font-weight:800;font-size:16px}
.dy.done{background:color-mix(in srgb,var(--c) 14%,transparent);color:inherit;box-shadow:none;border:2px solid var(--c)}
.dy.done .dg{background:var(--c);color:#fff}
.dy .tm{font-variant-numeric:tabular-nums}
@media(max-width:520px){.dy .dg{width:100%;text-align:center}}`;
  A.dailyCss = () => { if (document.getElementById('dy-css')) return; const s = document.createElement('style'); s.id = 'dy-css'; s.textContent = CSS; document.head.appendChild(s); };
  /* the "Today's daily puzzle" card on each game's landing page and the home page. href: where to play it. */
  A.dailyCard = (id, href) => {
    A.dailyCss();
    const g = A.DAILY[id], st = A.daily.status(id), k = A.daily.streak(id), d = A.day();
    const streak = k.count ? `<span>${esc(A.streakText(k.count))}</span>${k.atRisk && !st.done ? '<span>🧊 You missed yesterday. Play today and a streak freeze saves your streak.</span>' : k.frz ? `<span title="Each streak freeze covers one missed day">🧊 ${k.frz} streak freeze${k.frz > 1 ? 's' : ''}</span>` : ''}` : '';
    if (st.done) return `<a class="dy done" href="${esc(href)}" style="--c:${g.c}"><span class="dt"><small>${esc(g.brand)} daily #${d.n} · done ✓</small><b>${esc(g.title)}: ${esc(st.grid || '')}</b><span class="ds">${streak}<span>Next puzzle in <span class="tm" data-cd></span></span></span></span><span class="dg">See result</span></a>`;
    return `<a class="dy" href="${esc(href)}" style="--c:${g.c}"><span class="dt"><small>${esc(g.brand)} daily #${d.n} · ${esc(d.label)}</small><b>${esc(g.title)}</b><span class="dd">${esc(g.d)}</span>${streak || st.started ? `<span class="ds">${streak}${st.started ? '<span>Half done. Pick up where you left off.</span>' : ''}</span>` : ''}</span><span class="dg">${st.started ? 'Keep going' : "Play today's puzzle"}</span></a>`;
  };
  /* a small "Daily puzzle #N" label above the game while the daily is being played */
  A.dailyTag = (el) => { const d = A.day(); el.insertAdjacentHTML('afterbegin', `<p class="dy-tag" style="margin:0 0 4px;font:700 14px Montserrat,sans-serif;letter-spacing:.04em;text-transform:uppercase;opacity:.85">Daily puzzle #${d.n} · ${esc(d.label)}</p>`); };
  /* start the countdowns inside a freshly rendered card */
  A.dailyMount = root => root.querySelectorAll('[data-cd]').forEach(el => A.countdown(el, () => location.reload()));
})();
