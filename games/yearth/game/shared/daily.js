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
    yearth: {brand: 'Yearth', game: 'duel', title: 'Data Duel', path: '/yearth/', c: '#0076cc', d: 'Five country cards against your opponent. Pick the stat that wins.'},
    stockjock: {brand: 'Stock Jock', game: 'duel', title: 'Stock Duel', path: '/stock-jock/', c: '#005e4a', d: 'Eight company cards against your opponent. Pick the stat that wins, then bet double or not.'},
    searchparty: {brand: 'Popularity Contest', game: 'versus', title: 'Search Off', path: '/popularity-contest/', c: '#8247e0', d: 'Eight head-to-heads. Which did the world search more?'}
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
  A.streakText = c => c >= 2 ? `${c} days in a row` : c === 1 ? 'Day 1 of your streak' : '';

  /* the share text: mini-game, puzzle number, right answers, emoji grid, streak and a link straight to today's puzzle.
     No answers. Leads with "6/8" (right answers) rather than points, which readers can't judge; o.right / o.of come
     from the game's end screen. Without them it falls back to the score. */
  A.dailyShare = (id, o) => {
    const g = A.DAILY[id], k = A.daily.streak(id), f = o.fmt || (v => v.toLocaleString('en-US'));
    const res = o.of ? `${o.right}/${o.of}` : `${f(o.total)}${o.max !== undefined ? '/' + f(o.max) : ''}`;
    return [`${g.title} #${o.n} · ${g.brand}`, `${res} ${o.grid}`,
      k.count >= 2 ? `🔥 ${k.count} days in a row` : '', `Beat ${res} → ${A.SITE_HOST}${g.path}#daily`].filter(Boolean).join('\n');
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
.dy small{display:block;font-size:14px;font-weight:700;opacity:.92}
.dy b{display:block;font:800 clamp(21px,3.6vw,27px)/1.15 Unbounded,Montserrat,sans-serif}
.dy .dd{display:block;font-size:15px;opacity:.95;margin-top:2px}
.dy .ds{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:14px;font-weight:600;margin-top:6px}
.dy .dg{flex:none;background:#fffaf2;color:#14110f;border-radius:999px;padding:11px 20px;font-weight:800;font-size:16px}
.dy.done{background:color-mix(in srgb,var(--c) 14%,transparent);color:inherit;box-shadow:none;border:2px solid var(--c)}
.dy.done .dg{background:var(--c);color:#fff}
.dy .tm{font-variant-numeric:tabular-nums}
@media(max-width:520px){.dy .dg{width:100%;text-align:center}}
.today{position:relative;outline:3px solid rgb(255 255 255/.9);outline-offset:-8px}
.today-go::after{content:"";position:absolute;inset:0;border-radius:inherit;z-index:1}
.today-go{color:inherit;text-decoration:none}
.today-go:focus-visible{outline:none}.today:has(.today-go:focus-visible){outline:3px solid #14110f;outline-offset:3px}
.today-tag{align-self:flex-start;justify-self:start;margin-top:4px;background:#fffaf2;color:#14110f;font:800 13px/1.2 Montserrat,sans-serif;padding:5px 10px;border-radius:999px}
.today .today-note{flex:0 0 auto;margin:0;display:flex;flex-wrap:wrap;gap:4px 12px;font-size:14px;font-weight:600}.today .today-note:empty{display:none}
.today .free{position:relative;z-index:2;color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:3px;min-height:44px;display:inline-flex;align-items:center}
.today .tm{font-variant-numeric:tabular-nums}
.today .play{flex-wrap:wrap;gap:4px 12px}.today .play>span:last-child{white-space:nowrap}`;
  A.dailyCss = () => { if (document.getElementById('dy-css')) return; const s = document.createElement('style'); s.id = 'dy-css'; s.textContent = CSS; document.head.appendChild(s); };
  /* today's puzzle in a few words, for the cards that offer it: the home page TVs, each game's daily mini-game card and
     A.dailyCard. tag: "Daily #14, Wed 16 Dec"; cta: the button's words; note: streak, progress or countdown (HTML, may be '') */
  A.dailyInfo = id => {
    const st = A.daily.status(id), k = A.daily.streak(id), d = A.day();
    const bits = [];
    if (k.count) bits.push(`<span>${(A.ico ? A.ico('flame') : '')}${esc(A.streakText(k.count))}</span>`);
    if (k.count && k.atRisk && !st.done) bits.push('<span>' + (A.ico ? A.ico('ice') : '') + 'You missed yesterday. Play today and a streak freeze saves your streak.</span>');
    else if (k.count && k.frz) bits.push(`<span title="Each streak freeze covers one missed day">${(A.ico ? A.ico('ice') : '')}${k.frz} streak freeze${k.frz > 1 ? 's' : ''}</span>`);
    if (st.done) bits.push('<span>Next puzzle in <span class="tm" data-cd></span></span>');
    else if (st.started) bits.push('<span>Half done. Pick up where you left off.</span>');
    return {n: d.n, done: st.done, started: st.started, grid: st.grid || '',
      tag: st.done ? `Daily done ✓` : `Daily · ${d.label}`,
      cta: st.done ? 'See result' : st.started ? 'Keep going' : "Play today's puzzle", note: bits.join('')};
  };
  /* the "Today's daily puzzle" card. href: where to play it. */
  A.dailyCard = (id, href) => {
    A.dailyCss();
    const g = A.DAILY[id], t = A.dailyInfo(id);
    return `<a class="dy${t.done ? ' done' : ''}" href="${esc(href)}" style="--c:${g.c}"><span class="dt"><small>${esc(g.brand)} ${esc(t.tag.replace('Daily', 'daily'))}</small><b>${esc(g.title)}${t.done && t.grid ? ': ' + esc(t.grid) : ''}</b>${t.done ? '' : `<span class="dd">${esc(g.d)}</span>`}${t.note ? `<span class="ds">${t.note}</span>` : ''}</span><span class="dg">${t.cta}</span></a>`;
  };
  /* the daily mini-game's own card on a game's landing page, so today's puzzle isn't shown twice. The whole card opens
     #daily (a stretched link on the title); "Free play" opens the mini-game itself. o: {cls, style, icon (HTML before the title), after (HTML after it), h2 (title class), btn (button class), free (#id)}
     cls/style are the game's usual card class and colours; its footer must be .play with the button as the last span. */
  A.dailyCab = (id, o) => {
    A.dailyCss();
    const g = A.DAILY[id], t = A.dailyInfo(id);
    return `<div class="${o.cls} today" style="${esc(o.style || '')}">${o.icon || ''}<span class="today-tag">${esc(t.tag)}</span><h2${o.h2 ? ` class="${o.h2}"` : ''}><a class="today-go" href="#daily" aria-label="${esc(t.cta + ': ' + g.title)}">${esc(g.title)}</a></h2>${o.after || ''}<p>${t.done && t.grid ? esc(t.grid) : esc(g.d)}</p><p class="today-note">${t.note}</p><div class="play"><a class="free" href="${esc(o.free)}">Free play</a><span${o.btn ? ` class="${o.btn}"` : ''}>${t.cta}</span></div></div>`;
  };
  /* a small "Daily puzzle · Thu 3 Dec" label above the game while the daily is being played */
  A.dailyTag = (el) => { const d = A.day(); el.insertAdjacentHTML('afterbegin', `<p class="dy-tag" style="margin:0 0 4px;font:700 14px Montserrat,sans-serif;opacity:.85">Daily puzzle · ${esc(d.label)}</p>`); };
  /* start the countdowns inside a freshly rendered card */
  A.dailyMount = root => root.querySelectorAll('[data-cd]').forEach(el => A.countdown(el, () => location.reload()));
})();
