/* Descent: push your luck down 10 levels. Each correct answer adds the level's value to your pot.
   After a correct answer: Bank (pot moves to your safe score) or Go deeper (pot keeps growing).
   A wrong answer empties the pot and snuffs one of three lamps. The Scales at level 5: no mistakes so far doubles the pot.
   Reaching the bottom banks whatever is left. */
window.VS = window.VS || {}; VS.G = VS.G || {};
VS.G.descent = function (app) {
  const LV = [
    {n: 'The Threshold', d: 1, v: 100}, {n: 'The Porch', d: 1, v: 150}, {n: 'The Nave', d: 1, v: 200},
    {n: 'The Stair', d: 2, v: 300}, {n: 'The Scales', d: 2, v: 400}, {n: 'The Crypt', d: 2, v: 500},
    {n: 'The Scriptorium', d: 3, v: 700}, {n: 'The Catacomb', d: 3, v: 900}, {n: 'The Cistern', d: 3, v: 1200}, {n: 'The Deep', d: 3, v: 1500}
  ];
  const LAMPS = 3;
  let S;
  const col = VS.meta('descent').c;

  function start() {
    const pool = VS.shuffle(VS.pool());
    S = {lv: 0, pot: 0, bank: 0, lamps: LAMPS, clean: true, used: new Set(), log: [], share: '', pool};
  }
  function draw(d) {
    let q = S.pool.find(x => x.d === d && !S.used.has(x.id)) || S.pool.find(x => !S.used.has(x.id));
    S.used.add(q.id); return q;
  }
  const lamp = on => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 3c2.4 2.6 2.8 4.7 1.5 6.2c-.5.6-.9.8-1.5.8s-1-.2-1.5-.8C9.2 7.7 9.6 5.6 12 3Z" fill="${on ? '#e8b54a' : 'rgba(255,255,255,.25)'}"/><path d="M5 13h14l-2 5H7Z" fill="${on ? '#f3e9d2' : 'rgba(255,255,255,.25)'}"/><path d="M9 18h6v2H9Z" fill="${on ? '#f3e9d2' : 'rgba(255,255,255,.25)'}"/></svg>`;
  const shaft = () => `<ol style="list-style:none;margin:10px 0 0;padding:0;display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px" aria-label="Levels">${LV.map((l, k) =>
    `<li title="${l.n}" style="height:10px;border-radius:999px;background:${k < S.lv ? '#e8b54a' : k === S.lv ? '#fff' : 'rgba(255,255,255,.22)'}"></li>`).join('')}</ol>`;
  const bar = () => `<div class="bar"><span>Level ${S.lv + 1} of ${LV.length}: ${LV[S.lv].n}</span><span style="display:flex;align-items:center;gap:2px" aria-label="${S.lamps} lamps left">${Array.from({length: LAMPS}, (_, k) => lamp(k < S.lamps)).join('')}</span></div>${shaft()}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;text-align:center"><div style="background:rgba(0,0,0,.2);border-radius:14px;padding:8px"><div style="font-size:13px;font-weight:600">Pot (at risk)</div><div style="font:800 28px Montserrat,sans-serif">${S.pot.toLocaleString('en-US')}</div></div><div style="background:rgba(0,0,0,.2);border-radius:14px;padding:8px"><div style="font-size:13px;font-weight:600">Banked (safe)</div><div style="font:800 28px Montserrat,sans-serif">${S.bank.toLocaleString('en-US')}</div></div></div>`;

  function intro() {
    app.innerHTML = VS.head('descent', 'Ten levels down, each harder and worth more. After every right answer, bank your pot or risk it on the next level. A wrong answer loses the pot and one of your three lamps. At The Scales, a clean run so far doubles your pot.') +
      `<div class="stage" style="--c:${col}"><div id="shelf"></div><div class="panel"><b>How deep will you go?</b><p style="margin:4px 0 0">Levels 1 to 3 are easy (100 to 200 points), 4 to 6 medium (300 to 500), 7 to 10 hard (700 to 1,500).</p></div><button class="go" id="go">Begin the descent</button></div>`;
    VS.shelfPicker(VS.$('shelf'));
    VS.$('go').onclick = () => { start(); level(); };
  }

  function level(note) {
    const L = LV[S.lv], q = draw(L.d);
    app.innerHTML = VS.head('descent', '') + `<div class="stage" style="--c:${col}">${bar()}${note ? `<p class="msg">${note}</p>` : ''}<div id="qa"></div></div>`;
    VS.ask(VS.$('qa'), q, ok => {
      const panel = VS.$('qa').querySelector('.panel');
      if (ok) {
        S.pot += L.v; let extra = '';
        if (S.lv === 4 && S.clean) { S.pot *= 2; extra = ' The Scales balance: a clean run so far, so your pot doubles!'; }
        S.log.push([S.lv + 1, L.n, VS.T[q.t].n, `+${L.v}${extra ? ' ×2' : ''}`]); S.share += '🟩';
        const last = S.lv === LV.length - 1;
        panel.insertAdjacentHTML('beforeend', `<p style="text-align:center;font-weight:700;margin:10px 0 0">+${L.v.toLocaleString('en-US')} to the pot.${extra} Pot: ${S.pot.toLocaleString('en-US')}</p>` +
          (last ? `<button class="go" id="fin">You reached the bottom. Bank it all</button>` : `<div class="btns"><button class="go alt" id="bk" style="border:2px solid #14112a">Bank ${S.pot.toLocaleString('en-US')}</button><button class="go" id="dp">Go deeper</button></div>`));
        if (last) { VS.$('fin').onclick = () => { S.bank += S.pot; S.pot = 0; finish(true); }; VS.$('fin').focus({preventScroll: true}); return; }
        VS.$('bk').onclick = () => { S.bank += S.pot; S.pot = 0; S.lv++; S.share += '🏦'; level('Banked. Your pot starts again from zero.'); };
        VS.$('dp').onclick = () => { S.lv++; level(); };
        VS.$('dp').focus({preventScroll: true});
      } else {
        const lost = S.pot; S.pot = 0; S.lamps--; S.clean = false;
        S.log.push([S.lv + 1, L.n, VS.T[q.t].n, lost ? `−${lost} pot` : 'missed']); S.share += '🟥';
        const out = S.lamps === 0;
        panel.insertAdjacentHTML('beforeend', `<p style="text-align:center;font-weight:700;margin:10px 0 0">${lost ? `The pot of ${lost.toLocaleString('en-US')} is lost. ` : ''}${out ? 'Your last lamp goes out.' : `A lamp goes out. ${S.lamps} left. Try this level again.`}</p><button class="go" id="nx">${out ? 'See your score' : 'Try again'}</button>`);
        VS.$('nx').onclick = () => out ? finish(false) : level();
        VS.$('nx').focus({preventScroll: true});
      }
    });
  }

  function finish(bottom) {
    const deepest = S.lv + 1;
    app.innerHTML = VS.head('descent', '') + `<div class="stage" style="--c:${col}" id="end"></div>`;
    VS.end(VS.$('end'), {id: 'descent', label: bottom ? 'You reached The Deep.' : `Your lamps went out at level ${deepest}, ${LV[S.lv].n}.`, total: S.bank,
      rank: bottom ? 'Keeper of the Deep' : deepest >= 7 ? 'Scriptorium scholar' : deepest >= 4 ? 'Seeker on the stair' : 'Novice at the threshold',
      head: ['Level', 'Name', 'Tradition', 'Result'], rows: S.log, share: S.share, again: () => { start(); level(); }});
  }
  intro();
};
