/* Hushback: ties the rules, the world and the interface together. */
(function () {
  const HB = window.HB, S = HB.scene, U = HB.ui, A = HB.audio, R = HB.RULES, N = HB.NODES, ic = HB.icon, $ = U.$, name = i => U.name(i);
  const KEY = 'hushback.save.1', PREF = 'hushback.prefs.1', store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window: play on without saving */ } } };
  const pref = Object.assign({ music: true, sound: true, fast: false, seats: null, length: 'standard', film: true }, store.get(PREF) || {});
  HB.savePrefs = () => { pref.music = A.music; pref.sound = A.sound; store.set(PREF, pref); };
  A.music = pref.music; A.sound = pref.sound;
  const speed = () => { S.speed = pref.fast ? 1.8 : 1; };
  const C = { a: '#ffc145', b: '#38c0b4', s: '#ff6a55' };
  let run = 0;                                   // changes when a game is abandoned, so old loops stop

  // ---------- describing a move before it is made ----------
  const key = (g, m) => m.mode === 'stomp' ? 's' : m.bell === g.dice[1] && (m.steps === g.dice[0]) ? 'a' : 'b';
  const bellGain = (g, n) => { const by = {}; HB.STALLS.forEach(k => { if (N[k].num === n) { const a = HB.bellPay(g, k); if (a) by[g.stalls[k].owner] = (by[g.stalls[k].owner] || 0) + a; } }); return by; };
  const describe = (g, m) => {
    const i = g.turn, p = g.players[i], n = N[m.dest], s = g.stalls[m.dest], cost = HB.pearlCost(g, i), gate = m.path.includes(HB.GATE);
    let c = p.coins + (m.bell ? bellGain(g, m.bell)[i] || 0 : 0) + (gate ? R.gatePay : 0), t, icon = n.type, cls = '';
    const moth = m.moth ? (c >= cost ? `Moth on the way: a pearl for ${cost}` : `Moth on the way, but a pearl costs ${cost}`) : ''; if (m.moth && c >= cost && m.dest !== g.moth.pos) c -= 0;
    if (n.type === 'stall') { icon = 'stall';
      if (HB.flooded(g, n.id)) { t = 'Underwater, nothing happens'; icon = 'flood'; }
      else if (!s) { const b = HB.buyCost(g, n.id); t = c >= b ? `Buy ${n.name} for ${b}` : `${n.name} costs ${b}, too much`; }
      else if (s.owner === i) t = s.level < 3 ? `Your ${n.name}: upgrade for ${HB.upgradeCost(g, n.id)}` : `Your ${n.name}, fully built`;
      else { t = p.cards.includes('umbrella') ? `${name(s.owner)}’s stall, your Umbrella pays` : `Pay ${name(s.owner)} ${HB.toll(g, n.id, i)}`; cls = 'bad'; } }
    else t = { gate: `Tail Gate`, curio: 'Draw a curio', geyser: 'Ride the blowhole', hollow: 'Explore the Hollow', crab: 'Face the Customs Crab', lullaby: p.noise ? `Drop your ${p.noise} noise` : `Rest and take ${R.lullabyPay} glim`, summit: g.hat === i ? 'The Summit' : 'Take the Keeper’s Hat' }[n.type];
    const here = g.players.map((q, k) => k !== i && q.pos === m.dest && m.dest ? k : -1).filter(k => k >= 0);
    const extra = [moth, gate ? `+${R.gatePay} at the Gate` : '', here.length ? `Scuffle with ${U.list(here.map(name))}?` : ''].filter(Boolean);
    return { t, icon, cls, extra, short: (m.moth && c >= cost ? 'Pearl! ' : '') + shortOf(g, m, n, s, i, c), good: m.moth && c >= cost };
  };
  const shortOf = (g, m, n, s, i, c) => { if (n.type === 'stall') { if (HB.flooded(g, n.id)) return 'Underwater'; if (!s) return c >= HB.buyCost(g, n.id) ? `Buy, ${HB.buyCost(g, n.id)}` : 'Too dear'; if (s.owner === i) return s.level < 3 ? `Upgrade, ${HB.upgradeCost(g, n.id)}` : 'Yours'; return `Pay ${HB.toll(g, n.id, i)}`; } return { gate: 'Gate', curio: 'Curio', geyser: 'Blowhole', hollow: 'Hollow', crab: 'Crab', lullaby: 'Hush', summit: g.hat === i ? 'Summit' : 'The Hat' }[n.type]; };

  // ---------- asking a person, or a bot, what to do ----------
  const decide = async g => {
    const i = g.turn, p = g.players[i];
    if (g.phase === 'intro') return { t: 'begin' };
    if (g.phase === 'hands') { S.active(-1); return HB.mini.collect(g); }
    if (p.bot || HB.auto) return botTurn(g, i);
    if (g.phase === 'start') return askStart(g, i, p);
    if (g.phase === 'choose') return askMove(g, i);
    if (g.phase === 'moth') { const c = HB.pearlCost(g, i); S.view('board', 500); return { t: await U.ask(U.who(i, 'The Pale Moth', `She’s selling a moon pearl for <b>${c}</b>. You have ${p.coins} glim.`) + `<div style="text-align:center">${ic('pearl', 'xl')}</div>` + U.btn('buy', `Buy the pearl`, `${c} glim`, 'go big') + U.btn('pass', 'Not now', '', 'plain')) }; }
    if (g.phase === 'buy') { const n = N[p.pos], d = HB.DISTRICTS[n.d], c = HB.buyCost(g, n.id), have = HB.districtCount(g, i, n.d); return { t: await U.ask(U.who(i, n.name, `${d.name}. Pays you <b>${d.pay[0]}</b> on every ${n.num} bell, and charges visitors <b>${d.toll[0]}</b>.${have ? ` You own ${have} of the 3 here${have === 2 ? '. <b>This one completes the set!</b>' : '.'}` : ''}`) + U.btn('buy', 'Buy it', `${c} of your ${p.coins} glim`, 'go big') + U.btn('pass', 'Leave it', '', 'plain')) }; }
    if (g.phase === 'upgrade') { const n = N[p.pos], d = HB.DISTRICTS[n.d], l = g.stalls[n.id].level; return { t: await U.ask(U.who(i, `Upgrade ${n.name}?`, `Bell pay goes from ${d.pay[l - 1]} to <b>${d.pay[l]}</b>, and the toll from ${d.toll[l - 1]} to <b>${d.toll[l]}</b>. Hammering makes ${R.buildNoise} noise.`) + U.btn('buy', 'Upgrade', `${HB.upgradeCost(g, n.id)} of your ${p.coins} glim`, 'go big') + U.btn('pass', 'Not now', '', 'plain')) }; }
    if (g.phase === 'crab') return { t: await U.ask(U.who(i, 'Customs Crab', '“Papers, please. No? Then there’s a fee.”') + U.btn('pay', 'Pay up', `${Math.min(R.crab, p.coins)} glim`, 'go') + U.btn('argue', 'Argue with the crab', `make ${R.crabNoise} noise`)) };
    if (g.phase === 'scuffle') { const v = await U.ask(U.who(i, 'It’s crowded here', `Scuffle? Both roll a die, and you win ties. The winner takes <b>${R.scuffle * (g.omen === 'rowdy' ? 2 : 1)} glim</b>, or the <b>Hat</b> if the loser is wearing it. It makes ${R.scuffleNoise} noise.`) + g.targets.map(q => U.btn(q, `Scuffle with ${name(q)}`, g.hat === q ? 'wearing the Hat!' : `has ${g.players[q].coins} glim`, g.hat === q ? 'go' : '')).join('') + U.btn('pass', 'Nod politely', '', 'plain')); return v === 'pass' ? { t: 'pass' } : { t: 'fight', q: +v }; }
    if (g.phase === 'delve') { const d = g.delve; return { t: await U.ask(delvePanel(g, i) + U.btn('deeper', d.found.length ? 'Dig deeper' : 'Go in', d.cracks ? 'one more crack and it caves in' : 'two cracks and it caves in', 'go big') + U.btn('leave', `Leave with ${d.loot} glim${d.pearls ? ` and ${d.pearls > 1 ? d.pearls + ' pearls' : 'a pearl'}` : ''}`, '', 'plain')) }; }
  };
  const delvePanel = (g, i) => { const d = g.delve, x = d.bag.filter(c => c === 'crack').length; return U.who(i, 'The Hollow', `You’re holding <b>${d.loot} glim</b>${d.pearls ? ` and <b>${d.pearls} pearl</b>` : ''}. ${x} of the ${d.bag.length} things left down there are cracks.`) + `<div class="tunnel">${d.found.map(c => c === 'crack' ? '<span class="x">Crack!</span>' : `<span>${c === 'pearl' ? ic('pearl') : c}</span>`).join('')}</div>`; };

  const askStart = async (g, i, p) => {
    const cards = p.cards.map((c, k) => { const K = HB.CURIOS[c], ok = !g.cardUsed && HB.cardTargets(g, c); return `<button class="cc" data-v="c${k}" ${ok ? '' : 'disabled'}>${ic(c)}<div><b>${K.name}</b><span>${K.text}</span></div></button>`; }).join('');
    const canDeal = !g.dealUsed && Object.keys(g.stalls).length > 0;
    const v = await U.ask(U.who(i, `${name(i)}, you’re up`, g.mods.again ? 'You have another turn after this one.' : g.mods.boots ? 'Your boots are silent this turn.' : '') + U.btn('roll', 'Roll the dice', '', 'go big') + (cards ? `<div class="grp">Your curios <span>${g.cardUsed ? 'one per turn, already played' : 'play one before you roll'}</span></div><div class="cur">${cards}</div>` : '') + (canDeal ? U.btn('deal', 'Make a deal', '', 'plain') : ''));
    if (v === 'roll') return { t: 'roll' };
    if (v === 'deal') { const d = await dealScreen(g, i); return d || askStart(g, i, p); }
    const c = p.cards[+v.slice(1)], l = HB.cardTargets(g, c); if (l.length === 1 && l[0] === null) return { t: 'card', card: c, x: null };
    const x = await askTarget(g, i, c, l); return x === null ? askStart(g, i, p) : { t: 'card', card: c, x };
  };
  const askTarget = async (g, i, c, l) => {
    const K = HB.CURIOS[c], back = U.btn('back', 'Back', '', 'plain'); let h;
    if (c === 'loaded') h = `<div class="pick" style="grid-template-columns:repeat(3,1fr)">${l.map(n => `<button data-v="${n}"><span class="big-n">${n}</span></button>`).join('')}</div>`;
    else if (c === 'deed' || c === 'hammer') { h = l.map(n => `<button class="opt" data-v="${n}" style="--k:${HB.DISTRICTS[N[n].d].color}"><span class="kn">${N[n].num}</span><span class="tx"><b>${N[n].name}</b><span>${c === 'deed' ? `${name(g.stalls[n].owner)}’s, for ${HB.DISTRICTS[N[n].d].cost} glim` : `level ${g.stalls[n].level} to ${g.stalls[n].level + 1}`}</span></span></button>`).join(''); h = `<div class="ops">${h}</div>`; S.mark(l.map(n => ({ node: n, color: '#c9b6f2' }))); U.onTile = n => l.includes(n) && U.answer(String(n)); }
    else h = `<div class="pick">${l.map(q => `<button data-v="${q}">${U.face(q)}${name(q)}</button>`).join('')}</div>`;
    const v = await U.ask(U.who(i, K.name, K.text) + h + back); S.unmark(); U.onTile = null; return v === 'back' ? null : +v;
  };

  const askMove = async (g, i) => {
    S.view('board', 500);
    const ms = g.moves.map((m, k) => ({ m, k, c: key(g, m), d: describe(g, m) })), grp = { a: [], b: [], s: [] }; ms.forEach(o => grp[o.c].push(o));
    const head = c => { const o = grp[c][0]; if (!o) return ''; const m = grp[c].find(q => !q.m.long).m; if (c === 's') return `<div class="grp">Stomp ${m.steps} <span>${m.noise ? `makes ${m.noise} noise` : 'silent this time'}, no bell</span></div>`; const by = bellGain(g, m.bell), l = Object.entries(by).map(([q, a]) => +q === i ? `<b>you +${a}</b>` : `${name(+q)} +${a}`); return `<div class="grp">Tiptoe ${m.steps} <span>rings the ${m.bell} bell: ${l.length ? l.join(', ') : 'pays nobody'}</span></div>`; };
    const opt = o => `<button class="opt" data-v="${o.k}" style="--k:${C[o.c]}"><span class="kn ${o.c === 's' ? 's' : ''}">${o.m.steps}</span><span class="tx"><b class="${o.d.cls}">${o.d.t}</b>${o.d.extra.map(x => `<span class="${/^\+|a pearl for/.test(x) ? 'gd' : ''}">${x}</span>`).join('<br>')}</span></button>`;
    S.mark(ms.map(o => ({ node: o.m.dest, color: C[o.c], off: o.c === 's' ? 1 : 0 })));
    const hov = (k, on) => { const o = ms[+k]; if (!o) return; S.trail(on ? o.m.path : null, C[o.c]); U.tagHover(+k, on); document.querySelectorAll('#panel .opt').forEach(b => b.classList.toggle('hv', on && b.dataset.v === String(k))); S.dicePick(on ? { a: 0, b: 1, s: 2 }[o.c] : null); };
    U.tags(ms.map(o => ({ node: o.m.dest, id: o.k, color: C[o.c], icon: o.d.good ? 'pearl' : o.d.icon, text: o.d.short, bad: o.d.cls === 'bad', click: () => U.answer(String(o.k)), over: on => hov(o.k, on) })), ms.length > 8);
    U.onTile = n => { const o = ms.filter(q => q.m.dest === n); if (o.length) U.answer(String(o[0].k)); };
    const v = await U.ask(U.who(i, 'Where to?', '') + ['a', 'b', 's'].map(c => head(c) + (grp[c].length ? `<div class="ops">${grp[c].map(opt).join('')}</div>` : '')).join(''), { hover: hov, done: () => { S.unmark(); U.tags([]); U.onTile = null; } });
    return { t: 'move', i: +v };
  };

  const botTurn = async (g, i) => {
    const a = HB.bot.act(g);
    if (g.phase === 'choose') { const m = g.moves[a.i], c = key(g, m); U.think(i, 'is choosing'); S.dicePick({ a: 0, b: 1, s: 2 }[c]); S.mark([{ node: m.dest, color: C[c] }]); S.trail(m.path, C[c]); U.tags([{ node: m.dest, color: C[c], icon: describe(g, m).icon, text: m.mode === 'stomp' ? `Stomps ${m.steps}` : `Tiptoes ${m.steps}` }]); await S.wait(1050); S.unmark(); U.tags([]); }
    else if (g.phase === 'delve') { U.think(i, ''); $('#panel').innerHTML = delvePanel(g, i) + '<div class="think">deciding<i></i><i></i><i></i></div>'; await S.wait(850); }
    else { U.think(i); await S.wait(g.phase === 'start' ? 550 : 480); }
    return a;
  };

  // ---------- deals ----------
  const dealScreen = async (g, i) => {
    const others = g.players.map((_, k) => k).filter(k => k !== i);
    const w = await U.ask(U.who(i, 'Deal with whom?', 'Swap stalls and glim any way you both like.') + `<div class="pick">${others.map(q => `<button data-v="${q}">${U.face(q)}${name(q)}</button>`).join('')}</div>` + U.btn('back', 'Back', '', 'plain')); if (w === 'back') return null; const q = +w;
    return new Promise(res => {
      const d = { t: 'deal', with: q, give: { coins: 0, stalls: [] }, get: { coins: 0, stalls: [] } }, own = k => HB.STALLS.filter(x => g.stalls[x] && g.stalls[x].owner === k), bot = g.players[q].bot;
      const ov = U.stage('<div class="ov sheet"><div class="card"></div></div>'), side = (k, o, t) => `<div><h3>${U.face(k)}${name(k)} gives</h3><div class="step"><button data-s="${t}" data-d="-1" aria-label="less">−</button><span>${o.coins}</span><button data-s="${t}" data-d="1" aria-label="more">+</button>${ic('glim')} <span style="font-size:2rem;font-weight:400;text-align:left">of ${g.players[k].coins}</span></div><div class="st">${own(k).map(x => `<button data-x="${x}" data-s="${t}" class="${o.stalls.includes(x) ? 'on' : ''}" style="--k:${HB.DISTRICTS[N[x].d].color}">${N[x].name}, level ${g.stalls[x].level}</button>`).join('') || 'No stalls to trade yet.'}</div></div>`;
      const draw = msg => { const ok = HB.dealOk(g, d); ov.firstChild.innerHTML = `<div class="top">${ic('deal')}<div><h2>Make a deal</h2><p class="lead">Talk it over out loud, then set it up here. One deal per turn.</p></div></div><div class="dl">${side(i, d.give, 'give')}${side(q, d.get, 'get')}</div><div class="acts"><span class="nt">${msg || (d.give.coins && d.get.coins ? 'Only one side can add glim.' : bot ? '' : ok ? `${name(q)}, tap the red button only if you agree.` : '')}</span><button class="btn plain" data-a="no">Cancel</button><button class="btn go" data-a="ok" ${ok ? '' : 'disabled'}>${bot ? 'Offer it' : `${name(q)} agrees, shake on it`}</button></div>`; };
      draw(); ov.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const o = b.dataset.s && d[b.dataset.s], k = b.dataset.s === 'give' ? i : q; A.sfx('click');
        if (b.dataset.d) { o.coins = Math.max(0, Math.min(g.players[k].coins, o.coins + +b.dataset.d)); draw(); } else if (b.dataset.x) { const x = +b.dataset.x, n = o.stalls.indexOf(x); n < 0 ? o.stalls.push(x) : o.stalls.splice(n, 1); draw(); }
        else if (b.dataset.a === 'no') { ov.remove(); res(null); } else if (b.dataset.a === 'ok' && HB.dealOk(g, d)) { if (bot && !HB.bot.accepts(g, d)) { A.sfx('bad'); return draw(`${name(q)} shakes their head. Sweeten it?`); } ov.remove(); res(d); } };
    });
  };

  // ---------- playing back what happened ----------
  const MINI = ['derby', 'auction', 'dive', 'grab', 'trial', 'toast']; let hops = 0, wakeInfo = null;
  const pawnTop = i => { const p = S.at.pawn(i); p.y += 1.8; return p; };
  const play = async (g, evs, id) => {
    for (let k = 0; k < evs.length; k++) {
      if (id !== run) return; const e = evs[k], bot = e.p != null && g.players[e.p] && g.players[e.p].bot;
      if (e.shown) { U.nums(e.s); continue; }
      switch (e.t) {
        case 'hour': S.time((e.hour - 1) / e.of * .86); U.sync(); U.view.turn = -1; U.nums(e.s); A.sfx('gong'); S.active(-1); U.note(e.last ? 'The final hour' : `Hour ${e.hour}`, `A pearl costs ${g.moth.price} glim right now.`); await U.flash(`${ic(e.last ? 'summit' : 'lamp')}<h2>${e.last ? 'The final hour' : `Hour ${e.hour}`}</h2><p>${e.last ? 'One last turn each before sunrise.' : g.lastHour ? 'Hushback is diving. This is the last hour!' : `${HB.nextEvent(g) ? `Next up at the end of the hour: ${HB.EVENTS[HB.nextEvent(g)].name}.` : ''}`}</p>`, 1900, 'night'); break;
        case 'turn': hops = 0; U.sync(); U.view.turn = e.p; U.nums(e.s); S.active(e.p); S.view('board', 700); U.say(e.p, name(e.p), ''); await U.flash(`${U.face(e.p)}<h2>${e.again ? `${name(e.p)} goes again` : `${name(e.p)}’s turn`}</h2>`, bot ? 650 : 900, 'turn', `--c:${U.color(e.p)}`); break;
        case 'coins': await money(g, e); break;
        case 'noise': U.nums(e.s); if (e.why === 'lullaby') break; U.pop(pawnTop(e.p), `${e.d > 0 ? '+' : '−'}${Math.abs(e.d)} noise`, e.d > 0 ? 'r' : ''); if (e.d > 0) S.burst(pawnTop(e.p), '#ff6a55', 10); await S.wait(240); break;
        case 'roll': A.sfx('dice'); U.say(e.p, name(e.p), e.loaded ? 'rolls a very honest die' : 'rolls the dice'); await S.roll(e.dice[0], e.dice[1]); A.sfx('land'); await S.wait(160); break;
        case 'doubles': U.log(`${name(e.p)} rolls doubles and finds a curio.`); await U.flash(`${ic('dice')}<h2>Doubles!</h2><p>Hushback snorts, and a curio rolls out.</p>`, 1150); break;
        case 'choose': S.diceUse('none'); U.say(e.p, name(e.p), e.m.mode === 'stomp' ? `stomps ${e.m.steps}` : `tiptoes ${e.m.steps}, and the ${e.m.bell} bell rings`); break;
        case 'bell': A.sfx('bell'); if (!e.pays.length) U.log(`The ${e.num} bell rings for nobody.`); else { const by = {}; e.pays.forEach(y => { by[y.p] = (by[y.p] || 0) + y.amt; }); U.log(`The ${e.num} bell pays ${U.list(Object.entries(by).map(([q, a]) => `${name(+q)} ${a}`))}.`); } await S.wait(260); break;
        case 'stomp': A.sfx('stomp'); S.shake = .4; S.tween(600, q => { S.shake = .4 * (1 - q); }).then(() => { S.shake = 0; }); await S.wait(260); break;
        case 'step': A.sfx('hop', hops++); await S.hop(e.p, e.to, 1.05, e.to === HB.GATE ? 260 : 225); break;
        case 'land': hops = 0; await S.settle(e.p); break;
        case 'mothPoor': U.pop(pawnTop(e.p), `Pearl costs ${e.price}`, 'v'); U.log(`${name(e.p)} meets the Moth but can’t afford ${e.price}.`); await S.wait(320); break;
        case 'pearl': U.nums(e.s); A.sfx('pearl'); S.burst(pawnTop(e.p), '#dccbff', 46, { g: 2, life: 1.5 }); U.log(`${name(e.p)} gets ${e.d > 1 ? e.d + ' moon pearls' : 'a moon pearl'}.`); await U.flash(`${ic('pearl')}<h2>${name(e.p)} has ${e.d > 1 ? e.d + ' new pearls' : 'a new pearl'}!</h2>`, 1450); break;
        case 'moth': A.sfx('moth'); if (e.called) U.log('The Moth follows the lamp.'); await S.moth(e.to); break;
        case 'price': U.log(`Nobody bought from the Moth, so a pearl now costs ${e.price}.`); break;
        case 'buy': U.nums(e.s); A.sfx('build'); U.log(e.from != null ? `${name(e.p)} forces ${name(e.from)} to sell ${N[e.id].name}.` : `${name(e.p)} opens ${N[e.id].name}.`); await S.stall(e.id, e.p, 1); break;
        case 'upgrade': U.nums(e.s); A.sfx('build'); U.log(`${name(e.p)} raises ${N[e.id].name} to level ${e.level}.`); await S.stall(e.id, e.p, e.level); break;
        case 'charter': { const d = HB.DISTRICTS[e.d]; A.sfx('hat'); HB.STALLS.filter(x => N[x].d === e.d).forEach(x => S.burst(S.at.lot(x), d.color, 24)); U.log(`${name(e.p)} owns all of ${d.name}.`); await U.flash(`${U.face(e.p)}<h2>${name(e.p)} owns ${d.name}</h2><p>Tolls there are doubled. Keep all three until sunrise for ${R.charterPearls} pearls.</p>`, 2500); break; }
        case 'curio': { const K = HB.CURIOS[e.card]; A.sfx('card'); U.nums(e.s); U.log(`${name(e.p)} ${e.sold ? `has no room for the ${K.name} and sells it` : `draws ${K.name}`}.`); await U.flash(`${ic(e.card)}<h2>${K.name}</h2><p>${e.sold ? `${name(e.p)}’s pockets are full, so it’s sold for ${R.sellCurio}.` : K.text}</p>`, bot ? 1500 : 2300); break; }
        case 'play': { const K = HB.CURIOS[e.card], who = ['whistle', 'fingers', 'goat', 'cracker'].includes(e.card) ? ` on ${name(e.x)}` : ''; A.sfx(e.card === 'cracker' ? 'hit' : 'card'); U.nums(e.s); U.log(`${name(e.p)} plays ${K.name}${who}.`); await U.flash(`${ic(e.card)}<h2>${name(e.p)} plays ${K.name}${who}</h2>`, bot ? 1700 : 1100); break; }
        case 'umbrella': U.nums(e.s); U.log(`${name(e.p)}’s Umbrella covers it.`); A.sfx('card'); await U.flash(`${ic('umbrella')}<h2>Not today!</h2><p>${name(e.p)}’s Umbrella cancels it.</p>`, 1500); break;
        case 'hat': A.sfx('hat'); S.hatOn(e.p); U.nums(e.s); U.log(`${name(e.p)} is wearing the Keeper’s Hat.`); await U.flash(`${ic('hat')}<h2>${name(e.p)} takes the Hat</h2><p>${R.hatTips} glim every turn, and a pearl if it’s still theirs at sunrise.</p>`, 1700); break;
        case 'scuffle': await duel(g, e); break;
        case 'toll': U.log(e.paid < e.owed ? `${name(e.p)} owes ${name(e.to)} ${e.owed} but only has ${e.paid}. The rest is forgiven.` : `${name(e.p)} pays ${name(e.to)} ${e.paid}.`); break;
        case 'geyser': S.lookAtNode(S.pawns[e.p].node, .7, 500); await S.wait(500); S.steam(S.pawns[e.p].node); A.sfx('geyser'); U.log(`${name(e.p)} is launched to ${e.to === HB.GATE ? 'the Tail Gate' : e.r > 4 ? 'the Moth' : 'the Summit'}.`); S.view('board', 900); await S.fly(e.p, e.to, 10, 1500); break;
        case 'crab': if (!e.paid) { A.sfx('bad'); U.log(`${name(e.p)} argues with a crab.`); } else U.log(`${name(e.p)} pays the crab.`); break;
        case 'lullaby': U.nums(e.s); A.sfx('moth'); S.burst(S.at.lot(12), '#bff3ea', 26, { g: 1 }); U.log(e.pay ? `${name(e.p)} rests at the Lullaby Stone.` : `${name(e.p)} hums a lullaby. All noise gone.`); await S.wait(500); break;
        case 'note': { const T = { flooded: 'It’s underwater', cantBuy: `Costs ${e.cost}`, topLevel: 'Fully built', cantUpgrade: `Needs ${e.cost}`, crabPity: 'The crab pities you', hatAlready: 'Hat’s already yours' }[e.k]; U.pop(pawnTop(e.p), T); await S.wait(620); break; }
        case 'delveStart': A.sfx('whoosh'); U.log(`${name(e.p)} climbs into the Hollow.`); await S.lookAtNode(S.pawns[e.p].node, .55, 800); break;
        case 'delve': if (e.card === 'crack') { A.sfx(e.bust ? 'collapse' : 'crack'); S.shake = e.bust ? .8 : .35; S.tween(700, q => { S.shake = (1 - q) * .4; }).then(() => { S.shake = 0; }); S.burst(S.at.lot(S.pawns[e.p].node), '#b0a08a', 30); if (e.bust) { const keep = HB.charId(g.players[e.p]) === 'otto'; U.log(`The Hollow caves in on ${name(e.p)}.`); await U.flash(`${ic('hollow')}<h2>Cave-in!</h2><p>${keep ? `${name(e.p)} swims out with the glim anyway.` : e.loot > 2 ? `${name(e.p)} loses ${e.loot} glim${e.pearls ? ' and a pearl' : ''}.` : `${name(e.p)} scrambles out.`}</p>`, 1800); } else { U.pop(S.at.lot(S.pawns[e.p].node), 'Crack!', 'r'); await S.wait(520); } } else { A.sfx(e.card === 'pearl' ? 'pearl' : 'gem', e.loot % 8); S.burst(S.at.lot(S.pawns[e.p].node), e.card === 'pearl' ? '#dccbff' : '#ffc145', 18); U.pop(S.at.lot(S.pawns[e.p].node), e.card === 'pearl' ? 'A pearl!' : '+' + e.card, e.card === 'pearl' ? 'v' : 'g'); await S.wait(420); } break;
        case 'delveOut': U.log(`${name(e.p)} leaves the Hollow with ${e.loot} glim.`); S.view('board', 700); break;
        case 'swap': A.sfx('whoosh'); await S.swap(e.a, e.b, e.pa, e.pb); break;
        case 'deal': [...e.give.stalls, ...e.get.stalls].forEach(x => S.stall(x, g.stalls[x].owner, g.stalls[x].level)); A.sfx('hat'); U.nums(e.s); U.log(`${name(e.a)} and ${name(e.b)} shake on a deal.`); await U.flash(`${ic('deal')}<h2>It’s a deal</h2>`, 1200); break;
        case 'event': U.sync(); U.view.turn = -1; U.nums(e.s); if (g.event) U.note(HB.EVENTS[g.event.type].name, 'The hour is over, and everybody plays this one together.'); S.active(-1); S.view('board', 600); break;
        case 'wake': wakeInfo = e; U.view.turn = -1; U.nums(e.s); U.note('Shhh…', 'Everybody look innocent.'); S.active(-1); await S.wake(e.dive); A.sfx('bad'); U.log('Hushback wakes up!'); await U.flash(`${ic('eye')}<h2>Hushback is awake!</h2><p>${e.loud.length ? `${U.list(e.loud.map(name))} ${e.loud.length > 1 ? 'were' : 'was'} loudest. The fine is ${R.fine} glim${e.loud.length > 1 ? ' each' : ''}, paid to ${U.list(e.quiet.map(name))} for being quiet.` : 'Everyone was equally loud, so nobody pays.'}</p>`, 3600, 'night low'); break;
        case 'calm': { const w = wakeInfo; U.nums(e.s); U.chips(); S.flood(w.flood); S.arrows(w.omen === 'backwards'); A.sfx('splash'); await U.flash(`${ic('flood')}<h2>${HB.OMENS[w.omen].name}</h2><p><b>${HB.OMENS[w.omen].text}</b> ${HB.DISTRICTS[w.flood].name} is underwater, so its stalls are shut. Both last until he wakes again.</p>`, 5000, 'night low'); if (w.dive) await U.flash(`${ic('eye')}<h2>He’s had enough</h2><p>That’s the fourth time. Hushback is going to dive, so this hour is the last.</p>`, 3400, 'night low'); await S.sleep(); S.dip = 0; break; }
        case 'over': await finale(g); break;
        default: if (MINI.includes(e.t)) { // gather the pay-outs that belong to this event, and show them on its own screen
          const net = g.players.map(() => 0), noise = g.players.map(() => 0); let j = k + 1; for (; j < evs.length && ['coins', 'noise', 'umbrella'].includes(evs[j].t); j++) { const x = evs[j]; if (x.t === 'coins') net[x.p] += x.d; if (x.t === 'noise') noise[x.p] += x.d; if (x.t !== 'umbrella') x.shown = true; }
          for (let q = k - 1; q >= 0 && evs[q].t === 'coins'; q--) net[evs[q].p] += evs[q].d;
          await HB.mini.reveal(g, e, net, noise); U.log(`${HB.EVENTS[e.t].name}: ${U.list(net.map((x, q) => x > 0 ? `${name(q)} +${x}` : '').filter(Boolean)) || 'nobody profits'}.`); }
      }
    }
  };
  const money = async (g, e) => {
    if (e.why === 'bet') { U.nums(e.s); return; } const at = pawnTop(e.p);
    if (e.d < 0) { U.nums(e.s); U.pop(at, `−${-e.d}`, 'r'); A.sfx('pay'); await S.wait(e.to != null ? 120 : 260); return; }
    const from = e.why === 'bell' ? S.at.lot(e.id) : e.from != null ? S.at.pawn(e.from) : e.why === 'gate' ? S.at.tile(0) : e.why === 'hollow' ? S.at.lot(S.pawns[e.p].node) : null;
    if (e.why === 'bell') { S.bounce(e.id); S.coins(from, S.at.pawn(e.p), e.d); U.pop(S.at.lot(e.id), `+${e.d}`, 'g'); A.sfx('coin', e.d); U.nums(e.s); await S.wait(300); return; }
    if (from) await S.coins(from, S.at.pawn(e.p), e.d); else S.burst(at, '#ffc145', 12); A.sfx('coin', e.d); U.pop(at, `+${e.d}`, 'g'); U.nums(e.s); if (e.why === 'gate') U.log(`${name(e.p)} passes the Gate and collects ${e.d}.`); await S.wait(180);
  };
  const duel = async (g, e) => {
    const f = `<h2>Scuffle!</h2><div class="duel">${[[e.a, 'x'], [e.b, 'y']].map(([i, k]) => `<div class="${k}">${U.face(i)}${name(i)}<span class="die">?</span></div>`).join('')}</div><p>&nbsp;</p>`; const done = U.flash(f, 3300); A.sfx('drum', 9);
    const q = s => $('#flash ' + s); for (let k = 0; k < 9; k++) { for (const s of ['.x .die', '.y .die']) if (q(s)) q(s).textContent = 1 + Math.floor(Math.random() * 6); await S.wait(85); }
    if (q('.x')) { q('.x .die').textContent = e.ra + (e.ba ? '+1' : ''); q('.y .die').textContent = e.rb + (e.bb ? '+1' : ''); q('.x').classList.toggle('w', e.win === e.a); q('.y').classList.toggle('w', e.win === e.b); q('p').innerHTML = `<b>${name(e.win)} wins${e.ra + e.ba === e.rb + e.bb ? ' the tie' : ''}!</b>`; } A.sfx('hit'); U.log(`${name(e.win)} wins a scuffle with ${name(e.win === e.a ? e.b : e.a)}.`); await done;
  };

  // ---------- sunrise ----------
  const finale = async g => {
    store.set(KEY, null); const r = g.result, P = g.players, row = i => r.rank.find(x => x.p === i); S.active(-1); S.unmark(); S.diceUse('none'); $('#hud').hidden = true; U.tags([]); S.frame(0, 0, innerWidth, innerHeight * .5); S.time(1); A.sfx('gong'); S.view([[10, 9, 41], [0, 3.4, 0], 34], 3600);
    await U.flash(`${ic('lamp')}<h2>The sun is coming up</h2><p>${r.dive ? 'Hushback slips under the waves, and the market closes early.' : 'The Night Market is over.'} Time to count the pearls.</p>`, 3000, 'night');
    const ov = U.stage(`<div class="ov end"><h2>&nbsp;</h2><div class="say">&nbsp;</div><div class="rows">${P.map((p, i) => `<div class="er" style="--c:${U.color(i)}" data-p="${i}">${U.face(i)}<span class="nm">${name(i)}</span><span class="t">${ic('pearl')}<span>0</span></span><ul></ul></div>`).join('')}</div><div class="acts" style="display:flex;gap:2rem;visibility:hidden"><button class="btn go big" id="again">Play again</button><button class="btn plain" id="table">Change players</button></div></div>`);
    const sum = P.map(() => 0), q = i => ov.querySelector(`.er[data-p="${i}"]`), say = t => { ov.querySelector('.say').innerHTML = t; }, add = (i, n, why) => { sum[i] += n; q(i).querySelector('.t span').textContent = sum[i]; const t = q(i).querySelector('.t'); t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); if (why) q(i).querySelector('ul').insertAdjacentHTML('beforeend', `<li>+${n} ${why}</li>`); };
    say('Pearls collected tonight'); const mx = Math.max(...r.rank.map(x => x.base)); for (let k = 0; k < mx; k++) { P.forEach((_, i) => { if (row(i).base > k) add(i, 1); }); A.sfx('gem', k); await S.wait(260); } await S.wait(700);
    if (g.hat >= 0) { say(`${name(g.hat)} is wearing the Keeper’s Hat`); add(g.hat, 1, 'the Hat'); A.sfx('hat'); await S.wait(1500); }
    for (const x of r.rank) for (const d of x.charters) { say(`${name(x.p)} owns all of ${HB.DISTRICTS[d].name}`); add(x.p, R.charterPearls, HB.DISTRICTS[d].name); A.sfx('pearl'); await S.wait(1600); }
    for (const a of r.awards) { const w = HB.AWARDS[a.k]; say(a.win.length ? `${w.name}: ${U.list(a.win.map(name))}` : `${w.name}: nobody tonight`); a.win.forEach(i => add(i, 1, w.name.toLowerCase())); A.sfx(a.win.length ? 'pearl' : 'tick'); await S.wait(1900); }
    say(`Every ${R.coinsPerPearl} glim left over becomes a pearl`); let any = false; r.rank.forEach(x => { if (x.change) { add(x.p, x.change, 'spare glim'); any = true; } }); A.sfx(any ? 'coin' : 'tick', 3); await S.wait(1800);
    const w = r.rank.filter(x => x.place === 1); A.sfx('win'); ov.querySelector('h2').innerHTML = `${U.list(w.map(x => name(x.p)))} ${w.length > 1 ? 'share the lantern' : 'is the new Lantern Keeper'}!`; const tie = r.rank[1] && r.rank[1].total === r.rank[0].total && w.length === 1; say(tie ? 'Level on pearls, so the most leftover glim decides it.' : 'Lull is in good hands. Quiet ones, hopefully.');
    const rows = ov.querySelector('.rows'); r.rank.forEach(x => rows.append(q(x.p))); w.forEach(x => q(x.p).classList.add('win')); for (let k = 0; k < 14; k++) setTimeout(() => S.burst(new THREE.Vector3((Math.random() - .5) * 18, 8 + Math.random() * 5, (Math.random() - .5) * 10), U.color(w[k % w.length].p), 34, { g: 3, life: 1.7, v: 1.6 }), k * 330);
    const ac = ov.querySelector('.acts'); ac.style.visibility = ''; if (HB.auto) { HB.finished = (HB.finished || 0) + 1; ov.remove(); return; }
    const again = await new Promise(res => { ov.querySelector('#again').onclick = () => res(true); ov.querySelector('#table').onclick = () => res(false); }); ov.remove(); again ? begin(P.map(p => ({ name: p.name, char: p.char, color: p.color, bot: p.bot })), g.length, false) : setup();
  };

  // ---------- the game loop ----------
  const loop = async g => {
    const id = ++run; S.flush(); speed(); HB.game = g; g.trace = true; U.build(); S.setPlayers(g.players); S.sync(g); S.view('board', 1200); A.play(true); keepAwake();
    while (g.phase !== 'over' && id === run) {
      store.set(KEY, g); U.sync();
      let a; try { a = await decide(g); } catch (err) { console.error(err); a = HB.bot.act(g) || { t: 'hands', v: g.players.map((_, i) => HB.bot.hand(g, i)) }; }
      if (id !== run) return;
      // A slip in a prompt or an animation must never stop a game: fall back to a legal move, and redraw from the rules.
      let ev; try { ev = HB.step(g, a); } catch (err) { console.error(err); ev = HB.step(g, HB.bot.act(g) || HB.legal(g)[0]); }
      try { await play(g, ev, id); } catch (err) { console.error(err); if (id === run) { S.flush(); $('#stage').innerHTML = ''; HB.mini.ov = null; U.tags([]); S.unmark(); S.sync(g); U.sync(); if (g.phase === 'over') await finale(g); } }
    }
  };
  HB.loop = loop;
  let lock = null; const keepAwake = async () => { try { lock = lock || await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { /* not supported */ } }; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !$('#hud').hidden) keepAwake(); });

  const begin = async (players, length, film) => {
    const seed = (crypto.getRandomValues ? crypto.getRandomValues(new Int32Array(1))[0] : Date.now()) | 0, g = HB.newGame({ players, length, seed }); HB.game = g; run++; S.setPlayers(g.players);
    if (film) { $('#hud').hidden = $('#tools').hidden = true; await HB.video('Skip to the game'); if (HB.game !== g) return; } loop(g);
  };

  // ---------- title and table set-up ----------
  const demo = () => { const g = HB.newGame({ seed: 5, players: [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ name: HB.CHARS[i].name, char: i, bot: true })) }); g.hour = 1; g.phase = 'demo'; [13, 11, 27, 14, 10, 28, 15, 9].forEach((n, i) => { g.players[i].pos = n; }); g.stalls = { 13: { owner: 0, level: 1 }, 15: { owner: 3, level: 2 }, 17: { owner: 6, level: 3 }, 9: { owner: 7, level: 3 }, 11: { owner: 1, level: 2 }, 24: { owner: 5, level: 3 }, 29: { owner: 4, level: 2 }, 27: { owner: 2, level: 3 } }; g.hat = 0; HB.game = g; S.setPlayers(g.players); S.sync(g); S.time(.04, true); };
  const title = () => {
    run++; $('#stage').innerHTML = ''; $('#hud').hidden = $('#tools').hidden = true; U.tags([]); S.unmark(); S.diceUse('none'); demo(); S.frame(0, 0, innerWidth, innerHeight); S.view('title', 1600); const sv = store.get(KEY), ok = sv && sv.v === 1 && sv.players && sv.phase !== 'over';
    const ov = U.stage(`<div class="ov clear"><div class="title"><h1>Hushback</h1><p>Get rich in the night market. Just don’t wake the turtle it’s built on.</p><div class="acts"><button class="btn go big" id="new">${ok ? 'New game' : 'Play'}</button>${ok ? `<button class="btn big" id="res">Continue hour ${sv.hour}</button>` : ''}<button class="btn plain big" id="vid">${ic('play')}Watch how to play</button><button class="btn plain" id="how">Rules</button></div><p class="tv">4 to 8 players, one screen. Put it on the TV with AirPlay, HDMI or Cast, then press F for full screen.</p></div></div>`);
    ov.querySelector('#new').onclick = () => { A.start(); A.sfx('hat'); A.play(true); ov.remove(); setup(); }; ov.querySelector('#how').onclick = () => { A.start(); rules(); }; ov.querySelector('#vid').onclick = () => HB.video(); if (ok) ov.querySelector('#res').onclick = () => { A.start(); ov.remove(); loop(sv); };
  };
  const minutes = (n, len) => { const h = R.hours[len][n] || R.hours[len][4]; return Math.round((n * h * 34 + (h - 1) * 70 + 150) / 300) * 5; };
  const setup = () => {
    run++; $('#stage').innerHTML = ''; $('#hud').hidden = $('#tools').hidden = true; demo(); S.frame(0, 0, innerWidth, innerHeight); S.view('title', 1200);
    const seats = pref.seats && pref.seats.length === 8 ? pref.seats : HB.CHARS.map((c, i) => ({ name: c.name, st: i < 4 ? 1 : 0 })); let len = pref.length; // st: 0 empty, 1 person, 2 computer
    const ov = U.stage(`<div class="ov"><div class="setup"><div class="hd"><h2>Who’s at the market?</h2><p>Pick 4 to 8 merchants. Each has one small talent. Turn order is shuffled.</p></div><div class="seats"></div><div class="ft"><div class="seg" id="len"></div><p id="cnt"></p><label style="display:flex;gap:1rem;align-items:center;font-size:2.2rem"><input type="checkbox" id="film" style="width:3rem;height:3rem" ${pref.film ? 'checked' : ''}>Start with the how-to-play video</label><button class="btn go big" id="go">Open the market</button></div></div></div>`), box = ov.querySelector('.seats');
    box.innerHTML = HB.CHARS.map((c, i) => `<div class="seat" data-i="${i}" style="--c:${HB.COLORS[i]}"><img alt="" src="${U.pic[i]}"><div><div class="nmw"></div><div class="pw"><b>${c.power}.</b> ${c.text}</div></div><div class="seg">${['Empty', 'Player', 'Computer'].map((t, k) => `<button data-k="${k}">${t}</button>`).join('')}</div></div>`).join('');
    const draw = () => {
      const n = seats.filter(s => s.st).length, hu = seats.filter(s => s.st === 1).length; box.querySelectorAll('.seat').forEach((e, i) => { const s = seats[i]; e.classList.toggle('in', !!s.st); e.classList.toggle('off', !s.st); e.querySelectorAll('.seg button').forEach((b, k) => b.classList.toggle('on', k === s.st)); const w = e.querySelector('.nmw'), kind = s.st === 1 ? 'in' : 'tx'; if (w._k !== kind) { w._k = kind; w.innerHTML = kind === 'in' ? `<input id="seat${i}" maxlength="12" aria-label="Player name" value="${U.esc(s.name)}">` : `<div class="nm">${HB.CHARS[i].name}</div>`; const q = w.querySelector('input'); if (q) q.oninput = () => { s.name = q.value; pref.seats = seats; HB.savePrefs(); }; } });
      const nn = Math.max(4, Math.min(8, n)); ov.querySelector('#len').innerHTML = ['short', 'standard', 'long'].map(l => `<button data-l="${l}" class="${l === len ? 'on' : ''}">${l[0].toUpperCase() + l.slice(1)}<br><small>about ${minutes(nn, l)} min</small></button>`).join('');
      ov.querySelector('#cnt').textContent = n < 4 ? `Add ${4 - n} more ${n === 3 ? 'merchant' : 'merchants'}.` : `${hu} ${hu === 1 ? 'player' : 'players'}${n - hu ? `, ${n - hu} computer` : ''}, ${R.hours[len][n]} hours.`; ov.querySelector('#go').disabled = n < 4;
    }; draw();
    ov.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k != null) { seats[+b.closest('.seat').dataset.i].st = +b.dataset.k; A.sfx('click'); draw(); } else if (b.dataset.l) { len = b.dataset.l; A.sfx('click'); draw(); } else if (b.id === 'go' && !b.disabled) {
      const film = ov.querySelector('#film').checked; pref.seats = seats; pref.length = len; pref.film = film; HB.savePrefs(); const used = {}, l = seats.map((s, i) => ({ s, i })).filter(o => o.s.st).map(({ s, i }) => { let nm = (s.st === 1 ? s.name.trim() : '') || HB.CHARS[i].name; while (used[nm]) nm += '’'; used[nm] = 1; return { name: nm, char: i, color: i, bot: s.st === 2 }; }); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } A.start(); ov.remove(); begin(l, len, film); } };
  };

  // ---------- rules sheet, tools ----------
  const rules = () => {
    const I = (i, b, t) => `<div>${ic(i)}<span><b>${b}</b>${t}</span></div>`;
    const ov = U.stage(`<div class="ov sheet"><div class="card"><button class="btn plain x">Close</button><h2>How to play</h2><button class="btn go big" id="vid">${ic('play')}Watch the video<small>90 seconds</small></button><p class="lead">Have the most moon pearls at sunrise. Roll two dice each turn, then choose: <b>tiptoe</b> with one die and let the other ring the bell, or <b>stomp</b> with both and make noise.</p><div class="rules">${[
      I('foot', 'Tiptoe', 'Move one die. The other die rings the bell: every stall with that number pays its owner, whoever’s turn it is.'), I('stomp', 'Stomp', `Move both dice added together. No bell, and you make ${R.stompNoise} noise.`), I('dice', 'Doubles', 'You also draw a curio.'),
      I('stall', 'Stalls', 'Buy an empty one you land on. Others pay you a toll. Land on your own to upgrade it, up to level 3.'), I('pearl', 'A full color', `Own all three stalls of a color and tolls there double. Keep them until sunrise for ${R.charterPearls} pearls.`), I('moth', 'The Pale Moth', `Pass or reach her to buy a pearl for ${R.pearlPrice} glim. Then she flies off. Each hour nobody buys, her price drops by ${R.pearlDrop}.`),
      I('noise', 'Noise', `When the bar fills, Hushback wakes at the end of that turn. The loudest pays ${R.fine} glim to the quietest, one district floods, and a new rule takes over.`), I('eye', 'The fourth waking', 'He dives, and that hour becomes the last.'), I('hat', 'The Keeper’s Hat', `Found on the Summit. Earns ${R.hatTips} glim at the start of each of your turns, and 1 pearl at sunrise.`),
      I('scuffle', 'Scuffles', `Land on someone and you may roll off. Ties go to the challenger. Win ${R.scuffle} glim, or the Hat.`), I('hollow', 'The Hollow', `Dig for glim, and sometimes a pearl. Two cracks and it caves in: you lose the lot and make ${R.bustNoise} noise.`), I('geyser', 'Blowholes', 'Launch you to the Gate, the Summit or the Moth.'),
      I('crab', 'Customs Crab', `Pay ${R.crab} glim, or argue and make ${R.crabNoise} noise.`), I('lullaby', 'Lullaby Stone', `Drop all your noise. If you have none, take ${R.lullabyPay} glim.`), I('gate', 'Tail Gate', `Collect ${R.gatePay} glim every time you pass.`),
      I('curio', 'Curios', `Play one before you roll. You can hold ${R.handMax}. Extras sell for ${R.sellCurio}.`), I('deal', 'Deals', 'Before you roll, trade stalls and glim with anyone. One deal per turn.'), I('glim', 'Out of money?', 'Pay what you have and the rest is forgiven. Nobody is ever knocked out.')].join('')}</div>
      <h3>At the end of every hour</h3><div class="rules">${Object.keys(HB.EVENTS).map(k => I(k, HB.EVENTS[k].name, { derby: 'Back a snail with your fingers. Long shots pay more.', auction: 'Bid with your fingers. Matching bids cancel out.', dive: 'Choose a depth. Deeper pays more, if the cave holds.', grab: 'Share the pot, or be the only one to grab it.', trial: 'Point at someone. The most-accused pays up.', toast: 'Point at a friend. If they point back, you both win.' }[k])).join('')}</div><p class="lead">At sunrise you also get 1 pearl for each bonus you lead, and 1 for every ${R.coinsPerPearl} glim you have left.</p></div></div>`);
    ov.querySelector('.x').onclick = () => ov.remove(); ov.querySelector('#vid').onclick = () => { ov.remove(); HB.video(); }; ov.onclick = e => { if (e.target === ov) ov.remove(); };
  };
  const tools = () => {
    const t = $('#tools'), draw = () => { t.innerHTML = `<button data-a="rules">How to play</button><button data-a="snd">${A.sound ? (A.music ? 'Sound on' : 'Music off') : 'Muted'}</button><button data-a="spd">${pref.fast ? 'Fast' : 'Normal'} speed</button><button data-a="full">Full screen</button><button data-a="quit">Quit</button>`; }; draw();
    t.onclick = e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; b.blur(); if (a === 'rules') rules(); if (a === 'full') U.full(); if (a === 'spd') { pref.fast = !pref.fast; speed(); HB.savePrefs(); draw(); } if (a === 'snd') { const s = A.sound ? (A.music ? 1 : 2) : 0; A.set('music', s === 0); A.set('sound', s !== 2); HB.savePrefs(); draw(); }
      if (a === 'quit') { const ov = U.stage(`<div class="ov sheet"><div class="card" style="width:min(80rem,100%)"><h2>Leave the market?</h2><p class="lead">Your game is saved on this computer. You can continue it from the title screen.</p><div class="acts"><button class="btn plain" id="no">Keep playing</button><button class="btn go" id="yes">Leave</button></div></div></div>`); ov.querySelector('#no').onclick = () => ov.remove(); ov.querySelector('#yes').onclick = () => { ov.remove(); title(); }; } };
  };

  // ---------- start ----------
  const boot = async () => {
    try { await Promise.race([Promise.all([document.fonts.load('900 40px Sansita'), document.fonts.load('800 40px "Sansita Swashed"')]), new Promise(r => setTimeout(r, 2500))]); S.init($('#cv')); } catch (e) { console.error(e); $('#loadmsg').textContent = 'This browser can’t draw 3D graphics. Try an up-to-date Chrome, Edge, Safari or Firefox, with hardware acceleration turned on.'; return; }
    HB.CHARS.forEach((c, i) => { U.pic[i] = S.portrait(c.kind, HB.COLORS[i]); }); tools(); title(); const l = $('#load'); l.style.opacity = 0; setTimeout(() => l.remove(), 750);
  };
  HB.debug = { title, setup, begin, rules, store, KEY, pref }; boot();
})();
