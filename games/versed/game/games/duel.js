/* Quiz Duel: you vs the computer, 6 rounds.
   Every round ONE question is asked and BOTH players answer it. A right answer scores the card's points (easy 1, medium 2, hard 3).
   You and the computer take turns choosing the question from your own hand of 3 cards. Each card shows its topic and difficulty.
   The computer's hand is face up, and its good and bad topics are shown, so you can pick questions it will likely miss. */
window.VS = window.VS || {}; VS.G = VS.G || {};
VS.G.quizduel = function (app) {
  const HAND = 3, ROUNDS = HAND * 2, BASE = {1: .85, 2: .62, 3: .42}, GOOD = .12, BAD = -.32;
  const LV = {1: 'Easy', 2: 'Medium', 3: 'Hard'};
  const col = VS.meta('quizduel').c;
  let S;
  const nm = t => VS.T[t].n;
  const chance = q => Math.max(.08, Math.min(.95, BASE[q.d] + (S.good.includes(q.t) ? GOOD : S.bad.includes(q.t) ? BAD : 0)));
  const pts = d => d === 1 ? '1 point' : d + ' points';

  function deal() {
    const pool = VS.shuffle(VS.pool());
    const trads = VS.shuffle([...new Set(pool.map(q => q.t))]);
    const good = trads.slice(0, 2), bad = trads.slice(2, 4), used = new Set();
    const take = (f, n) => { const out = []; for (const q of pool) { if (out.length >= n) break; if (!used.has(q.id) && f(q)) { used.add(q.id); out.push(q); } } return out; };
    /* your hand always has a card on a topic the computer is bad at; its hand leans to its good topics */
    const mine = VS.shuffle([...take(q => bad.includes(q.t), 1), ...take(() => true, HAND - 1)]);
    const its = VS.shuffle([...take(q => good.includes(q.t), 2), ...take(() => true, 1)]);
    S = {good, bad, mine, its, you: 0, cpu: 0, round: 0, log: [], share: ''};
  }

  const tag = q => `<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${VS.tag(q.t)}<span style="font-weight:700">${LV[q.d]} · ${pts(q.d)}</span></span>`;
  const note = q => S.bad.includes(q.t) ? '<small style="color:#0f8a52;font-weight:700">The computer is bad at this</small>'
    : S.good.includes(q.t) ? '<small style="color:#c62f3a;font-weight:700">The computer is good at this</small>' : '<small>&nbsp;</small>';
  const score = () => `<div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;text-align:center;background:rgba(0,0,0,.22);border-radius:18px;padding:10px">
      <div><div style="font-weight:700">You</div><div style="font:800 clamp(36px,8vw,52px)/1 Montserrat,sans-serif">${S.you}</div></div>
      <div style="font-weight:700;opacity:.85">Question ${Math.min(S.round + 1, ROUNDS)} of ${ROUNDS}</div>
      <div><div style="font-weight:700">Computer</div><div style="font:800 clamp(36px,8vw,52px)/1 Montserrat,sans-serif">${S.cpu}</div></div></div>`;
  const cpuInfo = () => `<p style="margin:12px 0 0;font-size:15px"><b>The computer is good at</b> ${S.good.map(nm).join(' and ')}. <b>It is bad at</b> ${S.bad.map(nm).join(' and ')}.<br><b>Its cards:</b> ${S.its.map(x => `${nm(x.t)} (${LV[x.d].toLowerCase()})`).join(', ') || 'none left'}.</p>`;

  function intro() {
    app.innerHTML = VS.head('quizduel', 'A quiz match against the computer.') +
      `<div class="stage" style="--c:${col}"><div id="shelf"></div>
      <div class="panel"><b style="font-size:20px">How to play</b>
        <ol style="margin:8px 0 0;padding-left:22px;display:grid;gap:6px">
          <li>There are <b>${ROUNDS} questions</b>. You and the computer <b>both answer every one</b>.</li>
          <li>A right answer scores points: <b>easy 1, medium 2, hard 3</b>.</li>
          <li>You <b>take turns choosing the question</b>. Each of you holds ${HAND} cards that show a topic and a difficulty, not the question itself.</li>
          <li>You can see the computer's cards and which topics it is good and bad at. <b>Choose questions it will probably get wrong.</b></li>
          <li>Most points after ${ROUNDS} questions wins.</li>
        </ol></div>
      <button class="go" id="go">Start the match</button></div>`;
    VS.shelfPicker(VS.$('shelf'), deal); deal();
    VS.$('go').onclick = () => round();
  }

  function round() {
    const yours = S.round % 2 === 0;
    app.innerHTML = VS.head('quizduel', yours ? 'Your turn to choose the question.' : 'The computer chooses the question this time.') +
      `<div class="stage" style="--c:${col}">${score()}<div id="area"></div></div>`;
    const area = VS.$('area');
    if (yours) {
      area.innerHTML = `<div class="panel pop"><b style="font-size:19px">Choose a question card</b><p style="margin:2px 0 0">You both answer it. Hard cards score more, but they're harder for you too.</p>
        <div class="opts" id="hand">${S.mine.map((q, k) => `<button data-k="${k}">${tag(q)}${note(q)}</button>`).join('')}</div>${cpuInfo()}</div>`;
      area.querySelectorAll('#hand button').forEach(b => b.onclick = () => play(S.mine.splice(+b.dataset.k, 1)[0], 'You'));
      area.querySelector('#hand button').focus({preventScroll: true});
    } else {
      /* the computer picks the card it is most likely to score on, weighted by points */
      const q = S.its.slice().sort((a, b) => chance(b) * b.d - chance(a) * a.d)[0];
      S.its = S.its.filter(x => x !== q);
      area.innerHTML = `<div class="panel pop"><b style="font-size:19px">The computer chose this card:</b><div style="margin:8px 0;display:grid;gap:4px">${tag(q)}${note(q)}</div>
        <button class="go" id="ok">Show me the question</button></div>`;
      VS.$('ok').onclick = () => play(q, 'Computer'); VS.$('ok').focus({preventScroll: true});
    }
  }

  function play(q, chooser) {
    const area = VS.$('area');
    const cpuRight = Math.random() < chance(q);
    VS.ask(area, q, ok => {
      if (ok) S.you += q.d;
      if (cpuRight) S.cpu += q.d;
      S.log.push([S.round + 1, chooser, `${nm(q.t)}, ${LV[q.d].toLowerCase()}`, ok ? `+${q.d}` : '0', cpuRight ? `+${q.d}` : '0']);
      S.share += ok ? (cpuRight ? '🟨' : '🟩') : '🟥';
      const p = area.querySelector('.panel');
      p.insertAdjacentHTML('beforeend', `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;text-align:center">
        <div style="border-radius:12px;padding:8px;background:${ok ? '#e1f8ee' : '#ffe6e9'}"><b>You</b><br>${ok ? `Right, +${q.d}` : 'Wrong, +0'}</div>
        <div style="border-radius:12px;padding:8px;background:${cpuRight ? '#e1f8ee' : '#ffe6e9'}"><b>Computer</b><br>${cpuRight ? `Right, +${q.d}` : 'Wrong, +0'}</div></div>
        <button class="go" id="nx">${S.round + 1 < ROUNDS ? 'Next question' : 'See who won'}</button>`);
      VS.$('nx').onclick = () => { S.round++; S.round < ROUNDS ? round() : finish(); };
      VS.$('nx').focus({preventScroll: true});
    }, {note: chooser === 'You' ? 'You chose this card' : 'The computer chose this card'});
  }

  function finish() {
    const result = S.you > S.cpu ? 'win' : S.you < S.cpu ? 'lose' : 'draw';
    app.innerHTML = VS.head('quizduel', '') + `<div class="stage" style="--c:${col}" id="end"></div>`;
    VS.end(VS.$('end'), {id: 'quizduel', mode: 'match', result, label: `You ${S.you} · Computer ${S.cpu}`, total: S.you,
      rank: result === 'win' ? 'You out-read the computer' : result === 'draw' ? 'Dead level' : 'Back to the books',
      head: ['Q', 'Chosen by', 'Card', 'You', 'Computer'], rows: S.log, share: S.share, again: () => { deal(); intro(); }});
  }
  intro();
};
