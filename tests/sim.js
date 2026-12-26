/* Plays complete bot games and reports balance.  usage: jsc js/board.js js/engine.js js/bots.js tests/sim.js -- [games] */
(function () {
  const G = +(arguments_()[0] || 2000); function arguments_() { return typeof ARGS !== 'undefined' ? ARGS : []; }
  let seed = 7; HB.bot.rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const f = (x, d = 2) => x.toFixed(d), pc = x => (100 * x).toFixed(1) + '%';
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(HB.bot.rand() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cw = Array(8).fill(0), cn = Array(8).fill(0);
  const only = +arguments_()[1]; for (const n of only ? [only] : [4, 5, 6, 7, 8]) {
    const seat = Array(n).fill(0); let hrs = 0, wakes = 0, dives = 0, win = 0, last = 0, avg = 0, stomp = 0, turns = 0, gap = 0, inputs = 0, lead = 0, leadN = 0, shared = 0, base = 0, charters = 0, broke = 0, sold = 0, ups = 0, src = {};
    for (let g = 0; g < G; g++) {
      const cs = shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, n), s = HB.newGame({ seed: g * 7919 + n, players: cs.map(c => ({ name: 'x', char: c, bot: true })) });
      let mid = -1, k = 0;
      while (s.phase !== 'over') {
        const a = s.phase === 'hands' ? { t: 'hands', v: s.players.map((_, i) => HB.bot.hand(s, i)) } : HB.bot.act(s);
        if (s.phase === 'start' && s.turn === 0 && s.hour === Math.ceil(s.hours * .6) && mid < 0) { const m = s.players.map((p, i) => p.pearls * 25 + p.coins); mid = m.indexOf(Math.max(...m)); }
        for (const e of HB.step(s, a)) { if (e.t === 'choose') { turns++; if (e.m.mode === 'stomp') stomp++; } if (e.t === 'upgrade') ups++; if (e.t === 'toll' && e.paid < e.owed) broke++; if (e.t === 'coins' && e.d > 0) src[e.why] = (src[e.why] || 0) + e.d; if (e.t === 'pearl') src['P:' + e.why] = (src['P:' + e.why] || 0) + 1; }
        if (++k > 5000) throw Error('runaway game');
      }
      inputs += k; hrs += s.hour; wakes += s.wakes; if (s.lastHour) dives++;
      const r = s.result.rank, w = r.filter(x => x.place === 1); if (w.length > 1) shared++;
      w.forEach(x => { seat[x.p] += 1 / w.length; cw[cs[x.p]] += 1 / w.length; }); cs.forEach(c => cn[c] += 1 / n);
      if (mid >= 0) { leadN++; if (w.some(x => x.p === mid)) lead++; }
      win += r[0].total; last += r[n - 1].total; gap += r[0].total - r[1].total; avg += r.reduce((a, x) => a + x.total, 0) / n; charters += r.reduce((a, x) => a + x.charters.length, 0); sold += Object.keys(s.stalls).length;
    }
    print(`${n}p  hours ${f(hrs / G, 1)}  wakes ${f(wakes / G)}  early dive ${pc(dives / G)}  stomp ${pc(stomp / turns)}  winner ${f(win / G, 1)} avg ${f(avg / G, 1)} last ${f(last / G, 1)} gap ${f(gap / G)}  60%-leader wins ${pc(lead / leadN)}  shared ${pc(shared / G)}  charters ${f(charters / G)} stalls ${f(sold / G, 1)} upgrades ${f(ups / G, 1)} inputs ${f(inputs / G, 0)}`);
    print('    seats ' + seat.map(x => pc(x / G)).join(' ') + `  (even = ${pc(1 / n)})`);
    const t = G * n * hrs / G; print('    glim per player-turn: ' + Object.entries(src).filter(([k]) => k[0] !== 'P').sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + f(v / t)).join(', ') + '   pearls/game: ' + Object.entries(src).filter(([k]) => k[0] === 'P').map(([k, v]) => k.slice(2) + ' ' + f(v / G)).join(', '));
  }
  print('characters (1.00 = perfectly fair): ' + HB.CHARS.map((c, i) => c.name + ' ' + f(cw[i] / cn[i])).join('  '));
})();
