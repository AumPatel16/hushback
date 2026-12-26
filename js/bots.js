/* Hushback: computer players. They see only what is on the board, the same as people do. */
(function (G) {
  const HB = G.HB, N = HB.NODES, R = HB.RULES;
  const B = HB.bot = { rand: Math.random };

  const turnsLeft = s => Math.max(0, (s.lastHour ? s.hour : s.hours) - s.hour);   // full hours still to come
  const pearlWorth = s => R.pearlPrice + 6;
  const noiseCost = (s, p, d) => {
    if (d <= 0) return 0; const P = s.players, mine = P[p].noise + d, hi = Math.max(...P.map((q, i) => i === p ? 0 : q.noise)), close = (HB.noiseTotal(s) + d) / s.wakeAt;
    return d * .5 + (mine >= hi ? close * Math.min(R.fine, P[p].coins) * .8 : close * 1.0);
  };
  const stallWorth = (s, p, id) => {
    const d = HB.DISTRICTS[N[id].d], n = s.players.length, t = turnsLeft(s) * n + (n - s.turn);
    const have = HB.districtCount(s, p, N[id].d), taken = HB.STALLS.some(k => N[k].d === N[id].d && s.stalls[k] && s.stalls[k].owner !== p);
    return t * (.12 * d.pay[0] + .022 * d.toll[0]) + (have === 2 ? 2 * R.pearlPrice : have === 1 && !taken ? 6 : 0);
  };
  const upgradeWorth = (s, p, id) => { const d = HB.DISTRICTS[N[id].d], l = s.stalls[id].level, n = s.players.length, t = turnsLeft(s) * n + (n - s.turn); return t * (.12 * (d.pay[l] - d.pay[l - 1]) + .022 * (d.toll[l] - d.toll[l - 1])); };

  B.moveScore = (s, m) => {
    const i = s.turn, p = s.players[i], n = s.players.length; let v = 0, coins = p.coins;
    if (m.mode === 'tip') for (const k of HB.STALLS) if (N[k].num === m.bell) { const a = HB.bellPay(s, k); if (a) { if (s.stalls[k].owner === i) { v += a; coins += a; } else v -= a * 1.2 / n; } }
    v -= noiseCost(s, i, m.noise);
    if (m.path.includes(HB.GATE)) { v += R.gatePay; coins += R.gatePay; }
    const cost = HB.pearlCost(s, i); let bought = false;
    if (m.path.includes(s.moth.pos) && coins >= cost) { v += pearlWorth(s) - cost + 6; coins -= cost; bought = true; }
    const d = N[m.dest], st = s.stalls[m.dest];
    if (d.type === 'stall') {
      if (HB.flooded(s, d.id)) v += 0;
      else if (!st) { const c = HB.buyCost(s, d.id); if (coins >= c) v += Math.max(0, stallWorth(s, i, d.id) - c); }
      else if (st.owner === i) { if (st.level < 3 && coins >= HB.upgradeCost(s, d.id)) v += Math.max(0, upgradeWorth(s, i, d.id) - HB.upgradeCost(s, d.id)); }
      else v -= p.cards.includes('umbrella') ? 1 : Math.min(coins, HB.toll(s, d.id, i));
    } else v += { curio: 4, hollow: 7, geyser: 6, crab: -3, lullaby: p.noise ? noiseCost(s, i, p.noise) : R.lullabyPay, gate: 0, summit: s.hat === i ? R.hatTips : Math.min(4, turnsLeft(s)) * R.hatTips + 6 }[d.type];
    const here = s.players.filter((q, k) => k !== i && q.pos === m.dest); if (here.length && m.dest) v += here.some(q => s.players.indexOf(q) === s.hat) ? 4 : 1;
    return v;
  };

  const richest = (s, not) => { let b = -1; s.players.forEach((q, k) => { if (k !== not && (b < 0 || q.pearls * 25 + q.coins > s.players[b].pearls * 25 + s.players[b].coins)) b = k; }); return b; };
  const most = (l, f) => l.reduce((a, b) => f(b) > f(a) ? b : a);

  B.act = s => {
    const i = s.turn, p = s.players[i], r = B.rand;
    switch (s.phase) {
      case 'intro': return { t: 'begin' };
      case 'start': {
        if (!s.cardUsed) for (const c of p.cards) {
          const l = HB.cardTargets(s, c); if (!l) continue;
          if (c === 'fingers') { const q = most(l, k => s.players[k].coins); if (s.players[q].coins >= 5) return { t: 'card', card: c, x: q }; }
          if (c === 'cracker') { const near = (HB.noiseTotal(s) + 3) / s.wakeAt; if (near > .6 || r() < .15) { const q = most(l, k => s.players[k].noise + s.players[k].pearls * .6); if (s.players[q].noise + 3 > p.noise) return { t: 'card', card: c, x: q }; } }
          if (c === 'goat' && p.noise >= 3) return { t: 'card', card: c, x: most(l, k => s.players[k].noise + s.players[k].pearls * .5) };
          if (c === 'cake' && p.noise >= 3 && HB.noiseTotal(s) / s.wakeAt > .5) return { t: 'card', card: c, x: null };
          if (c === 'espresso' || c === 'hook') return { t: 'card', card: c, x: null };
          if (c === 'hammer') return { t: 'card', card: c, x: most(l, k => upgradeWorth(s, i, k)) };
          if (c === 'deed') { const q = most(l, k => stallWorth(s, i, k)); if (stallWorth(s, i, q) > HB.DISTRICTS[N[q].d].cost + 6) return { t: 'card', card: c, x: q }; }
          if (c === 'lamp' && p.coins >= HB.pearlCost(s, i)) return { t: 'card', card: c, x: null };
          if (c === 'boots' && r() < .6) return { t: 'card', card: c, x: null };
          if (c === 'loaded') { if (p.coins + 4 >= HB.pearlCost(s, i)) for (let k = 1; k <= 6; k++) if (HB.routes(s, p.pos, k).some(q => q[q.length - 1] === s.moth.pos)) return { t: 'card', card: c, x: k }; }
          if (c === 'whistle' && p.coins >= HB.pearlCost(s, i)) { const dist = f => { for (let k = 1; k <= 12; k++) if (HB.routes(s, f, k).some(q => q[q.length - 1] === s.moth.pos)) return k; return 99; }; const q = most(l, k => -dist(s.players[k].pos)); if (dist(s.players[q].pos) + 4 < dist(p.pos)) return { t: 'card', card: c, x: q }; }
        }
        return { t: 'roll' };
      }
      case 'choose': { let b = 0, bv = -1e9; s.moves.forEach((m, k) => { const v = B.moveScore(s, m) + r() * 2; if (v > bv) { bv = v; b = k; } }); return { t: 'move', i: b }; }
      case 'moth': return { t: 'buy' };
      case 'buy': { const c = HB.buyCost(s, p.pos), w = stallWorth(s, i, p.pos); return { t: w > c ? 'buy' : 'pass' }; }
      case 'upgrade': return { t: upgradeWorth(s, i, p.pos) > HB.upgradeCost(s, p.pos) + 1 ? 'buy' : 'pass' };
      case 'scuffle': { const h = s.targets.find(q => q === s.hat); if (h != null) return { t: 'fight', q: h }; const q = most(s.targets, k => s.players[k].coins); if (noiseCost(s, i, 1) < 2 && s.players[q].coins >= 4 && (HB.charId(p) === 'saffron' || p.coins < s.players[q].coins + 3 || r() < .3)) return { t: 'fight', q }; return { t: 'pass' }; }
      case 'crab': return { t: noiseCost(s, i, R.crabNoise) < Math.min(R.crab, p.coins) && !p.cards.includes('umbrella') ? 'argue' : 'pay' };
      case 'delve': { const d = s.delve, left = d.bag.length, x = d.bag.filter(c => c === 'crack').length, risk = d.cracks + 1 >= d.limit ? x / left : 0, have = d.loot * (HB.charId(p) === 'otto' ? 0 : 1) + d.pearls * pearlWorth(s); return { t: risk * (have + 3) > (1 - risk) * 4.6 ? 'leave' : 'deeper' }; }
    }
    return null;
  };

  // Secret choice for an hourly event.
  B.hand = (s, i) => {
    const e = s.event, p = s.players[i], n = s.players.length, r = B.rand, cap = HB.maxHand(s, i), clamp = v => Math.max(0, Math.min(cap, Math.round(v)));
    switch (e.type) {
      case 'derby': { const x = r(); return x < .32 ? 1 : x < .58 ? 2 : x < .78 ? 3 : x < .9 ? 4 : 5; }
      case 'auction': { const worth = e.lot === 'pearl' ? pearlWorth(s) - 4 : e.lot === 'curios' ? 9 : e.lot === 'hat' ? (s.hat === i ? 6 : 10) : Math.min(30, stallWorth(s, i, e.stall)); return clamp(worth / R.finger * (.55 + r() * .5)); }
      case 'dive': { const x = r(); return clamp(x < .12 ? 1 : x < .4 ? 2 : x < .72 ? 3 : x < .9 ? 4 : 5); }
      case 'grab': return r() < .43 - .025 * n ? 1 : 0;
      case 'trial': { const q = richest(s, i); if (r() < .6) return q; }
      // falls through to a random other player
      default: { let q; do q = Math.floor(r() * n); while (q === i); return q; }
    }
  };

  // Would this computer player shake on the deal?
  B.accepts = (s, a) => {
    const q = a.with, val = (x, who) => { const d = N[x].d, l = s.stalls[x].level; let v = stallWorth(s, who, x) + (l > 1 ? HB.DISTRICTS[d].cost * (l - 1) : 0); if (s.stalls[x].owner === who && HB.ownsDistrict(s, d) === who) v += 2 * R.pearlPrice; return v; };
    let gain = a.give.coins - a.get.coins; a.give.stalls.forEach(x => gain += val(x, q)); a.get.stalls.forEach(x => { gain -= Math.max(val(x, q), HB.DISTRICTS[N[x].d].cost + 2); if (HB.districtCount(s, s.turn, N[x].d) === 2) gain -= 14; });
    return gain >= 1;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
