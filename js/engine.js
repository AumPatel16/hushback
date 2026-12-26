/* Hushback: rules engine. Pure and deterministic: no DOM, no clock, no Math.random.
   HB.newGame(opts) -> state (plain JSON).  HB.step(state, action) -> list of events (state changes in place).
   The TV game, the bots and the simulations in /tests all run through this one file. */
(function (G) {
  const HB = G.HB = G.HB || {};
  const N = HB.NODES;

  const R = HB.RULES = {
    startCoins: 16, gatePay: 7, hatTips: 2,
    stompNoise: 2, scuffleNoise: 1, buildNoise: 1, bustNoise: 2, grabNoise: 3,
    pearlPrice: 20, pearlDrop: 2, pearlFloor: 12,
    upgradeExtra: [0, -1, 1],         // level 2 = stall cost - 1, level 3 = stall cost + 1
    scuffle: 5, crab: 5, crabNoise: 2, lullabyPay: 5,
    fine: 10, wakesToDive: 4, handMax: 3, sellCurio: 4,
    charterPearls: 2, coinsPerPearl: 25,
    wakeAt: { 4: 18, 5: 20, 6: 22, 7: 24, 8: 25 },
    seatBonus: { 4: [0, 1, 1, 1], 5: [0, 1, 1, 2, 2], 6: [0, 1, 1, 2, 2, 2], 7: [0, 1, 2, 2, 2, 2, 2], 8: [0, 1, 1, 2, 2, 2, 2, 2] },
    hours: { short: { 4: 7, 5: 6, 6: 5, 7: 5, 8: 4 }, standard: { 4: 11, 5: 10, 6: 9, 7: 8, 8: 7 }, long: { 4: 15, 5: 13, 6: 12, 7: 11, 8: 10 } },
    derbyStake: 3, derbyPay: [9, 12, 17, 25, 36], derbyP: [.36, .26, .18, .12, .08],
    finger: 2,
    dive: [0, 3, 6, 10, 15, 22], diveSafe: [1, .95, .80, .60, .42, .27], diveDeepest: 4,
    grabPot: 4, trial: 3, toast: 3, toastMutual: 6
  };

  let EV = null;
  const emit = (s, t, o) => { const e = Object.assign({ t }, o); if (s.trace) e.s = { c: s.players.map(p => p.coins), p: s.players.map(p => p.pearls), n: s.players.map(p => p.noise) }; EV.push(e); return e; };

  // ---- random numbers (mulberry32, state kept in the save) ----
  const rnd = s => { let t = s.rng = (s.rng + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const d6 = s => 1 + Math.floor(rnd(s) * 6);
  const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
  const shuffle = (s, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const weighted = (s, w) => { let t = 0; for (const x of w) t += x; let r = rnd(s) * t; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; } return w.length - 1; };

  // ---- helpers shared with the interface and bots ----
  const char = p => HB.CHARS[p.char].id;
  HB.charId = char;
  HB.noiseTotal = s => s.players.reduce((a, p) => a + p.noise, 0);
  HB.noiseMax = s => s.wakeAt;
  HB.flooded = (s, id) => N[id].type === 'stall' && N[id].d === s.flood;
  HB.ownsDistrict = (s, d) => { const l = HB.STALLS.filter(i => N[i].d === d); const o = s.stalls[l[0]] && s.stalls[l[0]].owner; return o != null && l.every(i => s.stalls[i] && s.stalls[i].owner === o) ? o : -1; };
  HB.districtCount = (s, p, d) => HB.STALLS.filter(i => N[i].d === d && s.stalls[i] && s.stalls[i].owner === p).length;
  const builder = s => (s.omen === 'builders' ? 3 : 0) + (char(s.players[s.turn]) === 'bruna' ? 3 : 0);
  HB.buyCost = (s, id) => Math.max(1, HB.DISTRICTS[N[id].d].cost - builder(s));
  HB.upgradeCost = (s, id) => { const l = s.stalls[id].level; return Math.max(1, HB.DISTRICTS[N[id].d].cost + R.upgradeExtra[l] - builder(s)); };
  HB.bellPay = (s, id) => { const st = s.stalls[id]; if (!st || HB.flooded(s, id)) return 0; return HB.DISTRICTS[N[id].d].pay[st.level - 1] + (s.omen === 'golden' ? 2 : 0) + (char(s.players[st.owner]) === 'olive' ? 1 : 0); };
  HB.toll = (s, id, p) => {
    const st = s.stalls[id]; if (!st || st.owner === p || HB.flooded(s, id)) return 0;
    let t = HB.DISTRICTS[N[id].d].toll[st.level - 1];
    if (HB.ownsDistrict(s, N[id].d) >= 0) t *= 2;
    if (s.omen === 'greedy') t *= 2;
    return t;
  };
  HB.pearlCost = (s, p) => Math.max(5, s.moth.price - (s.omen === 'moons' ? 5 : 0) - (p != null && char(s.players[p]) === 'fennel' ? 4 : 0));
  HB.stompNoise = (s, p) => s.mods.boots ? 0 : Math.max(0, R.stompNoise + (s.omen === 'light' ? 1 : 0) - (char(s.players[p]) === 'pip' ? 1 : 0));
  const ahead = (s, n) => (s.omen === 'backwards' ? HB.PREV : HB.NEXT)[n];
  HB.ahead = ahead;

  // Every route of exactly k steps from a node.
  HB.routes = (s, from, k) => { let l = [[from]]; for (let i = 0; i < k; i++) { const m = []; for (const r of l) for (const n of ahead(s, r[r.length - 1])) m.push(r.concat(n)); l = m; } return l.map(r => r.slice(1)); };

  HB.moves = s => {
    const p = s.players[s.turn], [a, b] = s.dice, out = [];
    const add = (mode, steps, bell, long) => {
      const seen = {};
      for (const path of HB.routes(s, p.pos, steps)) {
        const dest = path[path.length - 1], moth = path.includes(s.moth.pos);
        if (seen[dest] != null) { if (moth && !out[seen[dest]].moth) { out[seen[dest]].path = path; out[seen[dest]].moth = true; } continue; }
        seen[dest] = out.length;
        out.push({ mode, steps, bell, path, dest, moth, long: !!long, noise: mode === 'stomp' ? HB.stompNoise(s, s.turn) : 0 });
      }
    };
    add('tip', a, b); if (a !== b) add('tip', b, a);
    add('stomp', a + b, 0); if (char(p) === 'juniper') add('stomp', a + b + 1, 0, true);
    return out;
  };

  // ---- small state changes ----
  const coins = (s, i, d, why, x) => { const p = s.players[i]; d = Math.max(d, -p.coins); if (!d) return 0; p.coins += d; emit(s, 'coins', Object.assign({ p: i, d, why }, x)); return d; };
  const noise = (s, i, d, why) => { const p = s.players[i]; d = Math.max(d, -p.noise); if (!d) return; p.noise += d; if (d > 0) p.st.noise += d; emit(s, 'noise', { p: i, d, why, total: HB.noiseTotal(s) }); };
  const useUmbrella = (s, i, why) => { const p = s.players[i], k = p.cards.indexOf('umbrella'); if (k < 0) return false; p.cards.splice(k, 1); emit(s, 'umbrella', { p: i, why }); return true; };
  const giveHat = (s, i, why) => { if (s.hat === i) return; const from = s.hat; s.hat = i; emit(s, 'hat', { p: i, from, why }); };
  const draw = (s, i) => {
    const ids = Object.keys(HB.CURIOS), c = ids[weighted(s, ids.map(k => HB.CURIOS[k].w))], p = s.players[i];
    if (p.cards.length >= R.handMax) { emit(s, 'curio', { p: i, card: c, sold: true }); coins(s, i, R.sellCurio, 'sold'); return; }
    p.cards.push(c); emit(s, 'curio', { p: i, card: c });
  };
  const flyMoth = (s, avoid) => {
    // Somewhere empty, not where it was, and out of the buyer's next few steps.
    const near = new Set(); let fr = [avoid]; for (let k = 0; k < 4; k++) { const m = []; for (const n of fr) { near.add(n); m.push(...HB.NEXT[n], ...HB.PREV[n]); } fr = m; }
    const occ = new Set(s.players.map(p => p.pos));
    let c = N.map(n => n.id).filter(i => i !== s.moth.pos && !near.has(i) && !occ.has(i));
    if (!c.length) c = N.map(n => n.id).filter(i => i !== s.moth.pos && !occ.has(i));
    s.moth.pos = pick(s, c); emit(s, 'moth', { to: s.moth.pos, price: HB.pearlCost(s) });
  };

  // ---- new game ----
  HB.newGame = o => {
    const n = o.players.length;
    if (n < 4 || n > 8) throw Error('Hushback needs 4 to 8 players');
    if (new Set(o.players.map(p => p.char)).size !== n) throw Error('Each character can be used once');
    const s = { v: 1, rng: (o.seed == null ? 1 : o.seed) | 0, trace: !!o.trace, length: o.length || 'standard', hours: R.hours[o.length || 'standard'][n], hour: 0, turn: 0, phase: 'intro', wakeAt: R.wakeAt[n],
      players: o.players.map((p, i) => ({ name: p.name, char: p.char, color: p.color == null ? i : p.color, bot: !!p.bot, coins: R.startCoins + R.seatBonus[n][i], pearls: 0, noise: 0, pos: 0, cards: [], st: { noise: 0, tolls: 0, hollow: 0, wins: 0, events: 0, steps: 0 } })),
      stalls: {}, hat: -1, omen: null, flood: -1, wakes: 0, lastHour: false, dice: null, moves: null, mods: {}, moth: { pos: 0, price: R.pearlPrice, sold: false }, deck: [], awards: [], cardUsed: false, dealUsed: false, bought: false };
    s.awards = shuffle(s, Object.keys(HB.AWARDS)).slice(0, 3);
    s.deck = shuffle(s, Object.keys(HB.EVENTS));
    s.moth.pos = pick(s, [9, 10, 11, 14, 15]);
    s.players.forEach(p => { if (char(p) === 'rook') { const ids = Object.keys(HB.CURIOS); p.cards.push(ids[weighted(s, ids.map(k => HB.CURIOS[k].w))]); } });
    return s;
  };
  HB.nextEvent = s => (s.hour >= s.hours || s.lastHour) ? null : s.deck[0];

  // ---- flow ----
  const beginHour = s => { s.hour++; s.turn = 0; s.moth.sold = false; emit(s, 'hour', { hour: s.hour, of: s.hours, last: s.hour >= s.hours }); if (s.omen === 'curious') s.players.forEach((_, i) => draw(s, i)); beginTurn(s); };
  const beginTurn = (s, again) => {
    s.cardUsed = s.dealUsed = s.bought = false; s.mods = {}; s.dice = s.moves = s.walk = null; s.phase = 'start';
    emit(s, 'turn', { p: s.turn, again: !!again });
    if (s.hat === s.turn && !again) coins(s, s.turn, R.hatTips, 'tips');
  };
  const endTurn = s => {
    s.walk = s.delve = s.targets = s.here = null; s.dice = s.moves = null;
    const again = s.mods.again; s.mods = {};
    wakeCheck(s);
    if (again) return beginTurn(s, true);
    if (s.turn + 1 < s.players.length) { s.turn++; return beginTurn(s); }
    endHour(s);
  };
  const endHour = s => {
    if (s.hour >= s.hours || s.lastHour) return finish(s);
    if (!s.moth.sold && s.moth.price > R.pearlFloor) { s.moth.price = Math.max(R.pearlFloor, s.moth.price - R.pearlDrop); emit(s, 'price', { price: HB.pearlCost(s) }); }
    const type = s.deck.shift();
    if (!s.deck.length) { let d = shuffle(s, Object.keys(HB.EVENTS)); if (d[0] === type) d.push(d.shift()); s.deck = d; }
    const e = s.event = { type };
    if (type === 'derby') { e.names = shuffle(s, [0, 1, 2, 3, 4]); }   // e.names[k] = snail in lane k; lane order = favourite first
    if (type === 'auction') {
      const free = HB.STALLS.filter(i => !s.stalls[i]);
      const lots = ['pearl', 'curios']; if (free.length) lots.push('stall', 'stall'); if (s.hat !== -1) lots.push('hat');
      e.lot = pick(s, lots); if (e.lot === 'stall') e.stall = pick(s, free);
    }
    if (type === 'grab') e.pot = R.grabPot * s.players.length;
    s.phase = 'hands'; emit(s, 'event', { type, data: e });
  };

  HB.maxHand = (s, i) => { const t = s.event.type; return t === 'auction' ? Math.min(10, Math.floor(s.players[i].coins / R.finger)) : HB.EVENTS[t].point ? s.players.length - 1 : HB.EVENTS[t].max; };
  HB.validHand = (s, i, v) => Number.isInteger(v) && v >= 0 && v <= HB.maxHand(s, i) && !(HB.EVENTS[s.event.type].point && v === i);

  const resolveHands = (s, v) => {
    const e = s.event, P = s.players, n = P.length, won = (i, d, why) => { const g = coins(s, i, d, why); if (g > 0) P[i].st.events += g; };
    if (e.type === 'derby') {
      const w = weighted(s, R.derbyP), stake = v.map((x, i) => x ? Math.min(R.derbyStake, P[i].coins) : 0);
      stake.forEach((k, i) => k && coins(s, i, -k, 'bet'));
      emit(s, 'derby', { win: w, names: e.names, v, runSeed: Math.floor(rnd(s) * 1e9) });
      v.forEach((x, i) => { if (x === w + 1) won(i, R.derbyPay[w], 'derby'); });
    } else if (e.type === 'auction') {
      const cnt = {}; v.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
      let win = -1; v.forEach((x, i) => { if (x > 0 && cnt[x] === 1 && (win < 0 || x > v[win])) win = i; });
      emit(s, 'auction', { v, win, lot: e.lot, stall: e.stall, pay: win < 0 ? 0 : v[win] * R.finger });
      if (win >= 0) {
        coins(s, win, -v[win] * R.finger, 'auction');
        if (e.lot === 'pearl') { P[win].pearls++; emit(s, 'pearl', { p: win, d: 1, why: 'auction' }); }
        if (e.lot === 'curios') { draw(s, win); draw(s, win); draw(s, win); }
        if (e.lot === 'stall') { s.stalls[e.stall] = { owner: win, level: 1 }; emit(s, 'buy', { p: win, id: e.stall, won: true }); charter(s, win, e.stall); }
        if (e.lot === 'hat') giveHat(s, win, 'auction');
      }
    } else if (e.type === 'dive') {
      let depth = 5; const r = rnd(s); for (let k = 1; k <= 5; k++) if (r >= R.diveSafe[k]) { depth = k - 1; break; }
      const alive = v.map(x => x > 0 && x <= depth), best = Math.max(0, ...v.filter((x, i) => alive[i]));
      emit(s, 'dive', { v, depth, best });
      v.forEach((x, i) => { if (alive[i]) { const g = R.dive[x] + (x === best ? R.diveDeepest : 0); won(i, g, 'dive'); P[i].st.hollow += g; } });
      v.forEach((x, i) => { if (x > depth) noise(s, i, R.bustNoise, 'dive'); });
    } else if (e.type === 'grab') {
      const g = v.map((x, i) => x ? i : -1).filter(i => i >= 0), sh = v.map((x, i) => x ? -1 : i).filter(i => i >= 0);
      const kind = !g.length ? 'share' : g.length === 1 ? 'solo' : 'clash';
      emit(s, 'grab', { v, kind, pot: e.pot });
      if (kind === 'share') sh.forEach(i => won(i, Math.floor(e.pot / n), 'grab'));
      if (kind === 'solo') won(g[0], e.pot, 'grab');
      if (kind === 'clash') { sh.forEach(i => won(i, Math.floor(e.pot / sh.length), 'grab')); g.forEach(i => noise(s, i, R.grabNoise, 'grab')); }
    } else if (e.type === 'trial') {
      const c = P.map((_, i) => v.filter(x => x === i).length), m = Math.max(...c), top = c.map((x, i) => x === m ? i : -1).filter(i => i >= 0);
      const guilty = top.length === 1 ? top[0] : -1;
      emit(s, 'trial', { v, votes: c, guilty });
      if (guilty < 0) P.forEach((_, i) => noise(s, i, 1, 'trial'));
      else if (!useUmbrella(s, guilty, 'trial')) v.forEach((x, i) => { if (x === guilty) { const d = -coins(s, guilty, -R.trial, 'trial', { to: i }); won(i, d, 'trial'); } });
    } else if (e.type === 'toast') {
      const pairs = []; v.forEach((x, i) => { if (v[x] === i && i < x) pairs.push([i, x]); });
      emit(s, 'toast', { v, pairs });
      P.forEach((_, i) => won(i, R.toast * v.filter(x => x === i).length, 'toast'));
      pairs.forEach(q => q.forEach(i => won(i, R.toastMutual, 'friends')));
    }
    s.event = null;
    wakeCheck(s);
    beginHour(s);
  };

  const wakeCheck = s => {
    if (HB.noiseTotal(s) < s.wakeAt) return;
    const P = s.players, hi = Math.max(...P.map(p => p.noise)), lo = Math.min(...P.map(p => p.noise));
    const loud = P.map((p, i) => p.noise === hi ? i : -1).filter(i => i >= 0), quiet = hi === lo ? [] : P.map((p, i) => p.noise === lo ? i : -1).filter(i => i >= 0);
    s.wakes++;
    s.omen = pick(s, Object.keys(HB.OMENS).filter(o => o !== s.omen));
    const f = [0, 1, 2, 3].filter(d => d !== s.flood); s.flood = pick(s, f);
    const dive = s.wakes >= R.wakesToDive && !s.lastHour; if (dive) s.lastHour = true;
    emit(s, 'wake', { n: s.wakes, loud: hi === lo ? [] : loud, quiet, omen: s.omen, flood: s.flood, dive });
    let pot = 0;
    if (hi !== lo) loud.forEach(i => { if (!useUmbrella(s, i, 'wake')) pot -= coins(s, i, -R.fine, 'fine'); });
    if (pot && quiet.length) { const q = Math.floor(pot / quiet.length); quiet.forEach(i => coins(s, i, q, 'hush')); }
    P.forEach(p => p.noise = 0); emit(s, 'calm', {});
  };

  const charter = (s, p, id) => { const d = N[id].d; if (HB.ownsDistrict(s, d) === p) emit(s, 'charter', { p, d }); };
  const canPearl = s => !s.bought && s.players[s.turn].coins >= HB.pearlCost(s, s.turn);

  const walk = s => {
    const p = s.players[s.turn], w = s.walk;
    while (w.i < w.path.length) {
      p.pos = w.path[w.i++]; p.st.steps++; emit(s, 'step', { p: s.turn, to: p.pos });
      if (p.pos === HB.GATE) coins(s, s.turn, R.gatePay, 'gate');
      if (p.pos === s.moth.pos && !s.bought) { if (canPearl(s)) { s.phase = 'moth'; return; } emit(s, 'mothPoor', { p: s.turn, price: HB.pearlCost(s, s.turn) }); }
    }
    s.walk = null; land(s);
  };
  const land = s => {
    const p = s.players[s.turn]; emit(s, 'land', { p: s.turn, id: p.pos });
    const t = s.players.map((q, i) => i !== s.turn && q.pos === p.pos ? i : -1).filter(i => i >= 0);
    if (t.length && p.pos !== HB.GATE) { s.targets = t; s.phase = 'scuffle'; return; }
    effect(s);
  };
  const effect = s => {
    const i = s.turn, p = s.players[i], n = N[p.pos]; s.targets = null;
    if (n.type === 'stall') {
      const st = s.stalls[n.id];
      if (HB.flooded(s, n.id)) { emit(s, 'note', { p: i, k: 'flooded' }); return endTurn(s); }
      if (!st) { if (p.coins >= HB.buyCost(s, n.id)) { s.phase = 'buy'; return; } emit(s, 'note', { p: i, k: 'cantBuy', cost: HB.buyCost(s, n.id) }); return endTurn(s); }
      if (st.owner === i) { if (st.level >= 3) { emit(s, 'note', { p: i, k: 'topLevel' }); return endTurn(s); } if (p.coins >= HB.upgradeCost(s, n.id)) { s.phase = 'upgrade'; return; } emit(s, 'note', { p: i, k: 'cantUpgrade', cost: HB.upgradeCost(s, n.id) }); return endTurn(s); }
      const t = HB.toll(s, n.id, i);
      if (!useUmbrella(s, i, 'toll')) { const d = -coins(s, i, -t, 'toll', { to: st.owner }); p.st.tolls += d; coins(s, st.owner, d, 'toll', { from: i }); emit(s, 'toll', { p: i, to: st.owner, id: n.id, owed: t, paid: d }); }
      return endTurn(s);
    }
    if (n.type === 'curio') { draw(s, i); if (char(p) === 'rook') draw(s, i); return endTurn(s); }
    if (n.type === 'crab') { if (!p.coins) { emit(s, 'note', { p: i, k: 'crabPity' }); return endTurn(s); } s.phase = 'crab'; return; }
    if (n.type === 'lullaby') { if (p.noise) { noise(s, i, -p.noise, 'lullaby'); emit(s, 'lullaby', { p: i }); } else { emit(s, 'lullaby', { p: i, pay: true }); coins(s, i, R.lullabyPay, 'lullaby'); } return endTurn(s); }
    if (n.type === 'summit') { if (s.hat === i) { emit(s, 'note', { p: i, k: 'hatAlready' }); coins(s, i, R.hatTips, 'tips'); } else giveHat(s, i, 'summit'); return endTurn(s); }
    if (n.type === 'hollow') { s.delve = { bag: shuffle(s, [2, 2, 3, 3, 4, 4, 5, 5, 6, 'pearl', 'crack', 'crack', 'crack', 'crack', 'crack']), loot: 2, pearls: 0, cracks: 0, limit: 2, found: [] }; s.phase = 'delve'; emit(s, 'delveStart', { p: i }); return; }
    if (n.type === 'geyser') {
      const r = d6(s), to = r <= 2 ? HB.GATE : r <= 4 ? HB.SUMMIT : s.moth.pos;
      p.pos = to; emit(s, 'geyser', { p: i, r, to });
      if (to === HB.GATE) coins(s, i, R.gatePay, 'gate');
      else if (to === HB.SUMMIT && r <= 4) giveHat(s, i, 'summit');
      if (r > 4 && !s.bought) { if (canPearl(s)) { s.phase = 'moth'; return; } emit(s, 'mothPoor', { p: i, price: HB.pearlCost(s, i) }); }
      return endTurn(s);
    }
    endTurn(s); // Tail Gate: already paid on arrival
  };

  const scuffle = (s, q) => {
    const i = s.turn, bonus = k => char(s.players[k]) === 'saffron' ? 1 : 0;
    const a = d6(s), b = d6(s), win = a + bonus(i) >= b + bonus(q) ? i : q, lose = win === i ? q : i;
    emit(s, 'scuffle', { a: i, b: q, ra: a, rb: b, ba: bonus(i), bb: bonus(q), win });
    noise(s, i, R.scuffleNoise, 'scuffle');
    s.players[win].st.wins++;
    if (s.hat === lose) giveHat(s, win, 'scuffle');
    else { const d = -coins(s, lose, -(char(s.players[win]) === 'saffron' ? 7 : R.scuffle) * (s.omen === 'rowdy' ? 2 : 1), 'scuffle', { to: win }); coins(s, win, d, 'scuffle', { from: lose }); }
  };

  // ---- curios ----
  // HB.cardTargets(state, card) -> list of legal parameters (null = card cannot be played now)
  HB.cardTargets = (s, c) => {
    const i = s.turn, P = s.players, others = P.map((_, k) => k).filter(k => k !== i);
    switch (c) {
      case 'boots': return s.mods.boots ? null : [null];
      case 'espresso': return s.mods.again ? null : [null];
      case 'loaded': return [1, 2, 3, 4, 5, 6];
      case 'whistle': { const l = others.filter(k => P[k].pos !== P[i].pos); return l.length ? l : null; }
      case 'fingers': { const l = others.filter(k => P[k].coins > 0); return l.length ? l : null; }
      case 'goat': return P[i].noise ? others : null;
      case 'cake': return P[i].noise ? [null] : null;
      case 'lamp': return [null];
      case 'deed': { const l = HB.STALLS.filter(k => s.stalls[k] && s.stalls[k].owner !== i && s.stalls[k].level === 1 && !HB.flooded(s, k) && P[i].coins >= HB.DISTRICTS[N[k].d].cost); return l.length ? l : null; }
      case 'cracker': return others;
      case 'hammer': { const l = HB.STALLS.filter(k => s.stalls[k] && s.stalls[k].owner === i && s.stalls[k].level < 3); return l.length ? l : null; }
      case 'hook': return s.hat === i ? null : [null];
      default: return null; // umbrella works by itself
    }
  };
  const playCard = (s, c, x) => {
    const i = s.turn, p = s.players[i], l = HB.cardTargets(s, c);
    if (s.cardUsed || !p.cards.includes(c) || !l || !l.some(k => k === (x == null ? null : x))) throw Error('illegal card');
    p.cards.splice(p.cards.indexOf(c), 1); s.cardUsed = true; emit(s, 'play', { p: i, card: c, x });
    if (c === 'boots') s.mods.boots = true;
    if (c === 'espresso') s.mods.again = true;
    if (c === 'loaded') s.mods.loaded = x;
    if (c === 'whistle') { const q = s.players[x]; [p.pos, q.pos] = [q.pos, p.pos]; emit(s, 'swap', { a: i, b: x, pa: p.pos, pb: q.pos }); }
    if (c === 'fingers') { const d = -coins(s, x, -6, 'fingers', { to: i }); coins(s, i, d, 'fingers', { from: x }); }
    if (c === 'goat') { const d = Math.min(3, p.noise); noise(s, i, -d, 'goat'); noise(s, x, d, 'goat'); }
    if (c === 'cake') noise(s, i, -p.noise, 'cake');
    if (c === 'cracker') noise(s, x, 3, 'cracker');
    if (c === 'lamp') { let n = p.pos; for (let k = 0; k < 3; k++) n = ahead(s, n)[0]; s.moth.pos = n; emit(s, 'moth', { to: n, price: HB.pearlCost(s), called: true }); }
    if (c === 'deed') { const st = s.stalls[x], q = st.owner, cost = HB.DISTRICTS[N[x].d].cost; coins(s, i, -cost, 'deed', { to: q }); coins(s, q, cost, 'deed', { from: i }); st.owner = i; emit(s, 'buy', { p: i, id: x, from: q }); charter(s, i, x); }
    if (c === 'hammer') { s.stalls[x].level++; emit(s, 'upgrade', { p: i, id: x, level: s.stalls[x].level }); }
    if (c === 'hook') giveHat(s, i, 'hook');
  };

  // ---- deals: { t:'deal', with, give:{coins,stalls}, get:{coins,stalls} } ----
  HB.dealOk = (s, a) => {
    const i = s.turn, q = a.with, P = s.players; if (s.phase !== 'start' || s.dealUsed || !P[q] || q === i) return false;
    const side = (o, k) => o && Number.isInteger(o.coins) && o.coins >= 0 && o.coins <= P[k].coins && Array.isArray(o.stalls) && new Set(o.stalls).size === o.stalls.length && o.stalls.every(x => s.stalls[x] && s.stalls[x].owner === k);
    if (!side(a.give, i) || !side(a.get, q)) return false;
    return (a.give.coins || a.give.stalls.length || a.get.coins || a.get.stalls.length) ? !(a.give.coins && a.get.coins) : false;
  };

  // ---- the end ----
  const finish = s => {
    const P = s.players, metric = {
      landlord: i => HB.STALLS.reduce((a, k) => a + (s.stalls[k] && s.stalls[k].owner === i ? s.stalls[k].level : 0), 0),
      hush: i => -P[i].st.noise, patron: i => P[i].st.tolls, caver: i => P[i].st.hollow, brawler: i => P[i].st.wins, lucky: i => P[i].st.events, walker: i => P[i].st.steps };
    const rows = P.map((p, i) => ({ p: i, base: p.pearls, hat: s.hat === i ? 1 : 0, charters: [], awards: [], change: Math.floor(p.coins / R.coinsPerPearl), left: p.coins % R.coinsPerPearl, coins: p.coins }));
    for (let d = 0; d < 6; d++) { const o = HB.ownsDistrict(s, d); if (o >= 0) rows[o].charters.push(d); }
    const aw = s.awards.map(k => { const m = P.map((_, i) => metric[k](i)), b = Math.max(...m), w = (k !== 'hush' && b <= 0) ? [] : m.map((x, i) => x === b ? i : -1).filter(i => i >= 0); w.forEach(i => rows[i].awards.push(k)); return { k, win: w, best: Math.abs(b) }; });
    rows.forEach(r => r.total = r.base + r.hat + r.change + r.awards.length + r.charters.length * R.charterPearls);
    const cmp = (a, b) => b.total - a.total || b.left - a.left || P[a.p].st.noise - P[b.p].st.noise;
    const rank = rows.slice().sort(cmp); rank.forEach((r, k) => r.place = k && cmp(rank[k - 1], r) === 0 ? rank[k - 1].place : k + 1);
    s.phase = 'over'; s.result = { rank, awards: aw, dive: s.lastHour }; emit(s, 'over', s.result);
  };
  HB.awardNow = (s, k) => { // who is ahead for an award right now, for the scoreboard
    const P = s.players, f = { landlord: i => HB.STALLS.reduce((a, x) => a + (s.stalls[x] && s.stalls[x].owner === i ? s.stalls[x].level : 0), 0), hush: i => -P[i].st.noise, patron: i => P[i].st.tolls, caver: i => P[i].st.hollow, brawler: i => P[i].st.wins, lucky: i => P[i].st.events, walker: i => P[i].st.steps }[k];
    const m = P.map((_, i) => f(i)), b = Math.max(...m); if (k !== 'hush' && b <= 0) return []; const w = m.map((x, i) => x === b ? i : -1).filter(i => i >= 0); return w.length === P.length ? [] : w;
  };

  // ---- one input ----
  const bad = () => { throw Error('illegal action'); };
  HB.step = (s, a) => {
    EV = []; const i = s.turn, p = s.players[i];
    switch (s.phase) {
      case 'intro': if (a.t !== 'begin') bad(); beginHour(s); break;
      case 'start':
        if (a.t === 'card') playCard(s, a.card, a.x);
        else if (a.t === 'deal') { if (!HB.dealOk(s, a)) bad(); s.dealUsed = true; const q = a.with; if (a.give.coins) { coins(s, i, -a.give.coins, 'deal', { to: q }); coins(s, q, a.give.coins, 'deal', { from: i }); } if (a.get.coins) { coins(s, q, -a.get.coins, 'deal', { to: i }); coins(s, i, a.get.coins, 'deal', { from: q }); } a.give.stalls.forEach(x => s.stalls[x].owner = q); a.get.stalls.forEach(x => s.stalls[x].owner = i); emit(s, 'deal', { a: i, b: q, give: a.give, get: a.get }); a.give.stalls.forEach(x => charter(s, q, x)); a.get.stalls.forEach(x => charter(s, i, x)); }
        else if (a.t === 'roll') { s.dice = [s.mods.loaded || d6(s), d6(s)]; emit(s, 'roll', { p: i, dice: s.dice.slice(), loaded: !!s.mods.loaded }); if (s.dice[0] === s.dice[1]) { emit(s, 'doubles', { p: i }); draw(s, i); } s.moves = HB.moves(s); s.phase = 'choose'; }
        else bad(); break;
      case 'choose': {
        const m = s.moves[a.i]; if (a.t !== 'move' || !m) bad();
        emit(s, 'choose', { p: i, m });
        if (m.mode === 'tip') { const pays = HB.STALLS.filter(k => N[k].num === m.bell && HB.bellPay(s, k)).map(k => ({ id: k, p: s.stalls[k].owner, amt: HB.bellPay(s, k) })); emit(s, 'bell', { num: m.bell, pays }); pays.forEach(y => coins(s, y.p, y.amt, 'bell', { id: y.id })); }
        else { emit(s, 'stomp', { p: i, noise: m.noise }); noise(s, i, m.noise, 'stomp'); }
        s.walk = { path: m.path, i: 0 }; s.moves = null; walk(s); break;
      }
      case 'moth':
        if (a.t === 'buy') { const c = HB.pearlCost(s, i); coins(s, i, -c, 'pearl'); p.pearls++; s.bought = s.moth.sold = true; s.moth.price = R.pearlPrice; emit(s, 'pearl', { p: i, d: 1, why: 'moth' }); flyMoth(s, p.pos); }
        else if (a.t !== 'pass') bad();
        if (s.walk) walk(s); else endTurn(s); break;
      case 'scuffle': if (a.t === 'fight') { if (!s.targets.includes(a.q)) bad(); scuffle(s, a.q); } else if (a.t !== 'pass') bad(); effect(s); break;
      case 'buy': if (a.t === 'buy') { coins(s, i, -HB.buyCost(s, p.pos), 'stall'); s.stalls[p.pos] = { owner: i, level: 1 }; emit(s, 'buy', { p: i, id: p.pos }); charter(s, i, p.pos); } else if (a.t !== 'pass') bad(); endTurn(s); break;
      case 'upgrade': if (a.t === 'buy') { coins(s, i, -HB.upgradeCost(s, p.pos), 'upgrade'); s.stalls[p.pos].level++; emit(s, 'upgrade', { p: i, id: p.pos, level: s.stalls[p.pos].level }); noise(s, i, R.buildNoise, 'build'); } else if (a.t !== 'pass') bad(); endTurn(s); break;
      case 'crab': if (a.t === 'pay') { if (!useUmbrella(s, i, 'crab')) coins(s, i, -R.crab, 'crab'); emit(s, 'crab', { p: i, paid: true }); } else if (a.t === 'argue') { emit(s, 'crab', { p: i, paid: false }); noise(s, i, R.crabNoise, 'crab'); } else bad(); endTurn(s); break;
      case 'delve': {
        const d = s.delve;
        if (a.t === 'leave') { emit(s, 'delveOut', { p: i, loot: d.loot, pearls: d.pearls }); p.st.hollow += coins(s, i, d.loot, 'hollow'); if (d.pearls) { p.pearls += d.pearls; emit(s, 'pearl', { p: i, d: d.pearls, why: 'hollow' }); } endTurn(s); }
        else if (a.t === 'deeper') {
          const c = d.bag.shift(); d.found.push(c);
          if (c === 'crack') d.cracks++; else if (c === 'pearl') d.pearls++; else d.loot += c;
          const bust = d.cracks >= d.limit; emit(s, 'delve', { p: i, card: c, loot: d.loot, pearls: d.pearls, cracks: d.cracks, limit: d.limit, bust });
          if (bust) { if (char(p) === 'otto') p.st.hollow += coins(s, i, d.loot, 'hollow'); else noise(s, i, R.bustNoise, 'hollow'); endTurn(s); }
        } else bad(); break;
      }
      case 'hands': if (a.t !== 'hands' || !Array.isArray(a.v) || a.v.length !== s.players.length || !a.v.every((x, k) => HB.validHand(s, k, x))) bad(); resolveHands(s, a.v); break;
      default: bad();
    }
    const out = EV; EV = null; return out;
  };

  // Every legal input right now (deals and hands are open-ended, so those are sampled by the tests).
  HB.legal = s => {
    switch (s.phase) {
      case 'intro': return [{ t: 'begin' }];
      case 'start': { const l = [{ t: 'roll' }]; if (!s.cardUsed) for (const c of new Set(s.players[s.turn].cards)) for (const x of HB.cardTargets(s, c) || []) l.push({ t: 'card', card: c, x }); return l; }
      case 'choose': return s.moves.map((_, i) => ({ t: 'move', i }));
      case 'moth': case 'buy': case 'upgrade': return [{ t: 'buy' }, { t: 'pass' }];
      case 'scuffle': return s.targets.map(q => ({ t: 'fight', q })).concat({ t: 'pass' });
      case 'crab': return [{ t: 'pay' }, { t: 'argue' }];
      case 'delve': return [{ t: 'deeper' }, { t: 'leave' }];
      default: return [];
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
