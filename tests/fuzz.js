/* Plays games with completely random legal inputs, including deals and extreme hands, and checks after
   every single input that nothing impossible has happened.  usage: tests/run.sh fuzz [games] [players] */
(function () {
  const A = typeof ARGS !== 'undefined' ? ARGS : [], G = +(A[0] || 3000), only = +A[1];
  let seed = 99 + (only || 0); const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, ri = n => Math.floor(R() * n), pick = a => a[ri(a.length)];
  const fail = (m, s) => { throw Error(m + '  state=' + JSON.stringify(s).slice(0, 900)); };
  const seen = {}, mark = k => seen[k] = (seen[k] || 0) + 1;
  const check = s => {
    const n = s.players.length;
    s.players.forEach((p, i) => {
      if (!Number.isInteger(p.coins) || p.coins < 0) fail('bad coins', s);
      if (!Number.isInteger(p.pearls) || p.pearls < 0) fail('bad pearls', s);
      if (!Number.isInteger(p.noise) || p.noise < 0) fail('bad noise', s);
      if (!HB.NODES[p.pos]) fail('off the board', s);
      if (p.cards.length > HB.RULES.handMax || p.cards.some(c => !HB.CURIOS[c])) fail('bad hand', s);
    });
    for (const k in s.stalls) { const t = s.stalls[k]; if (HB.NODES[k].type !== 'stall' || !(t.owner >= 0 && t.owner < n) || !(t.level >= 1 && t.level <= 3)) fail('bad stall', s); }
    if (!HB.NODES[s.moth.pos] || !(s.moth.price >= HB.RULES.pearlFloor && s.moth.price <= HB.RULES.pearlPrice)) fail('bad moth', s);
    if (!(s.hat >= -1 && s.hat < n) || !(s.turn >= 0 && s.turn < n)) fail('bad hat or turn', s);
    if (s.phase === 'start' && HB.noiseTotal(s) >= s.wakeAt + 3 * n + 3) fail('noise never cleared', s);
    if (s.phase !== 'hands' && s.phase !== 'over' && !HB.legal(s).length) fail('dead end in ' + s.phase, s);
    if (s.phase === 'choose' && new Set(s.moves.map(m => m.mode + m.steps + '>' + m.dest)).size !== s.moves.length) fail('duplicate moves', s);
  };
  let inputs = 0, longest = 0, illegal = 0;
  for (let g = 0; g < G; g++) {
    const n = only || 4 + g % 5, len = pick(['short', 'standard', 'long']), cs = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => R() - .5).slice(0, n);
    const opts = { seed: ri(1e9), length: len, players: cs.map(c => ({ name: 'p' + c, char: c })) };
    let s = HB.newGame(opts), k = 0; const log = [], style = R();     // some games lean toward hoarding, noise or being broke
    if (style < .15) s.players.forEach(p => p.coins = 0); else if (style < .3) s.players.forEach(p => p.coins = 400);
    const start = JSON.stringify(s);
    while (s.phase !== 'over') {
      let a;
      if (s.phase === 'hands') { mark('event ' + s.event.type + (s.event.lot ? ' ' + s.event.lot : '')); const ext = R(); a = { t: 'hands', v: s.players.map((_, i) => { const m = HB.maxHand(s, i); let v; do v = HB.EVENTS[s.event.type].point ? (ext < .3 && i ? 0 : ri(n)) : ext < .2 ? m : ext < .4 ? 0 : ri(m + 1); while (!HB.validHand(s, i, v)); return v; }) }; }
      else {
        const l = HB.legal(s); a = pick(l); if (s.phase === 'start' && style > .85 && R() < .5) a = l[l.length - 1];
        if (s.phase === 'start' && R() < .15) { const q = ri(n), own = i => HB.STALLS.filter(x => s.stalls[x] && s.stalls[x].owner === i && R() < .5), c = R() < .5, d = { t: 'deal', with: q, give: { coins: c ? ri(s.players[s.turn].coins + 1) : 0, stalls: own(s.turn) }, get: { coins: c ? 0 : ri(s.players[q].coins + 1), stalls: own(q) } }; if (HB.dealOk(s, d)) { a = d; mark('deal'); } }
      }
      if (R() < .02) { // an illegal input must be refused and must change nothing
        const before = JSON.stringify(s); for (const b of [{ t: 'nope' }, { t: 'move', i: 99 }, { t: 'hands', v: [-1] }, { t: 'card', card: 'umbrella' }, { t: 'fight', q: 77 }, { t: 'deal', with: s.turn, give: { coins: 1, stalls: [] }, get: { coins: 0, stalls: [] } }]) { let ok = false; try { HB.step(s, b); } catch (e) { ok = true; } if (!ok) fail('accepted illegal ' + JSON.stringify(b), s); if (JSON.stringify(s) !== before) fail('illegal input changed state', s); } illegal++;
      }
      if (R() < .03) s = JSON.parse(JSON.stringify(s)); // save and reload mid-game
      const total = s.players.reduce((x, p) => x + p.coins, 0); let delta = 0, ph = s.phase;
      const ev = HB.step(s, a); log.push(a); ev.forEach(e => { mark(e.t === 'note' ? 'note ' + e.k : e.t === 'play' ? 'card ' + e.card : e.t === 'wake' ? 'omen ' + e.omen : e.t); if (e.t === 'coins') delta += e.d; });
      if (s.players.reduce((x, p) => x + p.coins, 0) !== total + delta) fail('glim appeared or vanished in ' + ph, s);
      check(s); if (++k > 6000) fail('game does not end', s);
    }
    const r = s.result.rank; if (r.length !== n || r[0].place !== 1 || r.some((x, i) => i && x.total > r[i - 1].total)) fail('bad ranking', s);
    if (s.hour > s.hours) fail('too many hours', s);
    if (g % 20 === 0) { const t = JSON.parse(start); log.forEach(a => HB.step(t, a)); if (JSON.stringify(t.result) !== JSON.stringify(s.result)) fail('replay differs', s); mark('replay ok'); }
    inputs += k; longest = Math.max(longest, k);
  }
  const want = [...Object.keys(HB.CURIOS).filter(c => c !== 'umbrella').map(c => 'card ' + c), ...Object.keys(HB.OMENS).map(o => 'omen ' + o), 'umbrella', 'charter', 'geyser', 'lullaby', 'crab', 'delveOut', 'scuffle', 'swap', 'deal', 'note flooded', 'note cantBuy', 'note cantUpgrade', 'note topLevel', 'note crabPity', 'note hatAlready', 'mothPoor'];
  const missing = want.filter(k => !seen[k]);
  print(`${only || '4-8'}p: ${G} random games, ${inputs} inputs, longest ${longest}. No dead ends or broken rules. ${illegal * 6} illegal inputs refused. ${missing.length ? 'NOT REACHED: ' + missing.join(', ') : 'Every card, omen, space and event was exercised.'}`);
})();
