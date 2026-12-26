/* Puts one odd player at a table of normal bots, to look for a cheap trick that beats good play. */
(function () {
  const G = +((typeof ARGS !== 'undefined' ? ARGS : [])[0] || 2500), N = HB.NODES;
  let seed = 11; HB.bot.rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const R = () => HB.bot.rand(), best = (s, f) => { let b = 0, v = -1e9; s.moves.forEach((m, i) => { const x = f(m); if (x > v) { v = x; b = i; } }); return { t: 'move', i: b }; };
  const legalRandom = s => { const l = HB.legal(s); return l[Math.floor(R() * l.length)]; };
  const S = {
    'plays normally': s => HB.bot.act(s),
    'random clicks': s => legalRandom(s),
    'always stomps': s => s.phase === 'choose' ? best(s, m => (m.mode === 'stomp' ? 100 : 0) + HB.bot.moveScore(s, m)) : HB.bot.act(s),
    'never stomps': s => s.phase === 'choose' ? best(s, m => (m.mode === 'stomp' ? -100 : 0) + HB.bot.moveScore(s, m)) : HB.bot.act(s),
    'never buys stalls': s => s.phase === 'buy' ? { t: 'pass' } : HB.bot.act(s),
    'buys everything': s => ['buy', 'upgrade'].includes(s.phase) ? { t: 'buy' } : HB.bot.act(s),
    'stalls, never pearls': s => s.phase === 'moth' ? { t: 'pass' } : ['buy', 'upgrade'].includes(s.phase) ? { t: 'buy' } : HB.bot.act(s),
    'never upgrades': s => s.phase === 'upgrade' ? { t: 'pass' } : HB.bot.act(s),
    'always fights': s => s.phase === 'scuffle' ? { t: 'fight', q: s.targets[0] } : HB.bot.act(s),
    'never fights': s => s.phase === 'scuffle' ? { t: 'pass' } : HB.bot.act(s),
    'Hollow: grabs 3 and runs': s => s.phase === 'delve' ? { t: s.delve.found.length >= 3 ? 'leave' : 'deeper' } : HB.bot.act(s),
    'Hollow: never stops': s => s.phase === 'delve' ? { t: 'deeper' } : HB.bot.act(s),
    'takes first option': s => s.phase === 'choose' ? { t: 'move', i: 0 } : HB.bot.act(s)
  };
  const hands = { 'always grabs': { grab: () => 1 }, 'always shares': { grab: () => 0 }, 'dives to 5': { dive: () => 5 }, 'dives to 3': { dive: () => 3 }, 'dives to 1': { dive: () => 1 }, 'backs longshot': { derby: () => 5 }, 'backs favourite': { derby: () => 1 }, 'bids maximum': { auction: (s, i) => HB.maxHand(s, i) }, 'never bids': { auction: () => 0 } };
  const only = +((typeof ARGS !== 'undefined' ? ARGS : [])[1]); for (const n of only ? [only] : [4, 6, 8]) {
    print(n + ' players: win rate, as a multiple of a fair share');
    const run = (act, hand) => { let w = 0; for (let g = 0; g < G; g++) { const cs = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => R() - .5).slice(0, n), me = g % n, s = HB.newGame({ seed: g * 31 + 5, players: cs.map(c => ({ name: 'x', char: c })) });
      while (s.phase !== 'over') HB.step(s, s.phase === 'hands' ? { t: 'hands', v: s.players.map((_, i) => i === me && hand && hand[s.event.type] ? hand[s.event.type](s, i) : HB.bot.hand(s, i)) } : s.turn === me && act ? act(s) : HB.bot.act(s));
      const t = s.result.rank.filter(r => r.place === 1); if (t.some(r => r.p === me)) w += 1 / t.length; } return (w / G * n).toFixed(2); };
    print('  ' + Object.keys(S).map(k => k + ' ' + run(S[k])).join(' | '));
    print('  ' + Object.keys(hands).map(k => k + ' ' + run(null, hands[k])).join(' | '));
  }
})();
