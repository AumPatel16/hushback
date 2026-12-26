/* Hushback: the how-to-play video, acted out by the game's own world and cast.
   tools/film.py renders it frame by frame, so the picture follows the recorded voice exactly. */
(function () {
  const HB = window.HB, S = HB.scene, R = HB.RULES, D = HB.DISTRICTS, ic = HB.icon, FPS = 30, GAP = [.7, .6, .55, .45, .6, .6, .6, .6, .75, .6, .6, .7], F = window.FILM = { FPS }, L = window.LINES, CAST = [2, 1, 0, 3, 4, 5, 6, 7], COL = CAST.map(i => HB.COLORS[i]); // Rook leads: no talent of Rook's changes a number we show
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = x => Math.max(0, Math.min(1, x)), $ = q => document.querySelector(q), set = $('#set');
  const acts = [], els = [], cues = []; let next = 0, frame = 0, face = [];
  const at = (t, fn) => acts.push({ t, fn }), sfx = (t, n, k) => at(t, () => HB.audio.sfx(n, k));
  const put = (html, cls, a, b, o = {}) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; if (o.c) e.style.setProperty('--c', o.c); if (o.k) e.style.setProperty('--k', o.k); set.append(e); els.push({ e, a, b, dx: 0, dy: 0, ...o }); return e; };
  const card = (i, t, s, row) => [`${ic(i)}<span>${t}</span>${s ? `<small>${s}</small>` : ''}`, row ? 'k row' : 'k'];
  const NEAR = [[0, 25.4, 24.6], [0, -.4, 3.3], 35]; let right = 1; // NEAR: the whole board, larger. shift: leave room for cards on the right
  const shift = (t, to) => at(t, () => { const a = right; S.tween(900, k => { right = a + (to - a) * k; S.frame(0, innerHeight * .02, innerWidth * right, innerHeight * .86); }); });
  const place = l => { l.forEach((n, i) => { S.pawns[i].node = n; }); S.arrange(true); };
  const go = async (i, path, ms) => { for (const [k, n] of path.entries()) { HB.audio.sfx('hop', k); await S.hop(i, n, 1.1, ms); } await S.settle(i); };
  const pawn = (i, h = 2.7) => () => S.at.pawn(i).add(V3(0, h, 0)), lot = (i, h = 2.6) => () => S.at.lot(i).add(V3(0, h, 0)), tile = (i, h = .9) => () => S.at.tile(i).add(V3(0, h, 0));

  F.prepare = marks => { // marks: for each line, [letter, second] pairs taken from the recording
    const dur = marks.map(m => m[m.length - 1][1]), c = []; let t = 0; dur.forEach((d, i) => { t += GAP[i]; c.push(t); t += d; }); const END = t + 2.6;
    const when = (i, n) => { const m = marks[i]; let k = 1; while (k < m.length - 1 && m[k][0] <= n) k++; const a = m[k - 1], b = m[k]; return c[i] + a[1] + (b[1] - a[1]) * clamp((n - a[0]) / Math.max(1, b[0] - a[0])); };
    const said = (i, w) => { const n = L[i].join(' ').indexOf(w); if (n < 0) throw new Error('not in line ' + i + ': ' + w); return when(i, n); }, part = (i, k) => when(i, k ? L[i].slice(0, k).join(' ').length + 1 : 0);
    L.forEach((ps, i) => ps.forEach((p, k) => put(p, 'cap', part(i, k) - .06, k + 1 < ps.length ? part(i, k + 1) - .06 : c[i] + dur[i] + .3, { cap: 1 })));

    // the stage: eight merchants and a market that is already open
    const g = HB.newGame({ seed: 5, players: CAST.map(i => ({ name: HB.CHARS[i].name, char: i, color: i, bot: true })) }); HB.game = g; S.init($('#cv')); S.setPlayers(g.players); face = CAST.map(i => S.portrait(HB.CHARS[i].kind, HB.COLORS[i]));
    S.frame(0, innerHeight * .02, innerWidth, innerHeight * .86); HB.STALLS.forEach(i => S.stall(i, null, 0, true)); [[7, 1, 1], [21, 2, 1], [29, 3, 1], [27, 1, 3], [19, 4, 2], [11, 5, 1], [24, 6, 2]].forEach(([id, o, l]) => S.stall(id, o, l, true)); S.moth(11, true); S.flood(-1); S.hatOn(-1); S.stir(0); S.arrows(false); place([13, 11, 27, 14, 10, 28, 15, 9]);
    put('', 'black', 0, .5, { f: t => 1 - t / .5 });

    // 0. the hook
    at(0, () => { S.time(.04, true); S.view([[27, 7, 47], [0, 4.4, 0], 36], 0); S.view([[8, 6.4, 43], [0, 5.2, 0], 36], 6200, S.ease.io); }); put('Hushback', 'logo', .35, c[1] - .3, { dy: -33 }); sfx(.35, 'hat');
    // 1. the goal
    at(c[1] - .35, () => { S.time(.3); S.view([[-9, 9, 13], [-2.5, 5, -2], 34], 1500); }); put(...card('pearl', 'Most moon pearls', 'at sunrise wins'), said(1, 'the most') - .1, c[2] - .3, { dx: 48, dy: -10 }); sfx(said(1, 'the most') - .1, 'pearl');
    // 2. the dice, and the two moves
    const c2 = c[2], two = part(2, 1); shift(c2 - .5, .72); at(c2 - .5, () => { S.moth(23, true); place([8, 11, 27, 14, 6, 28, 16, 25]); S.view(NEAR, 1100); S.active(0); }); at(c2 + .55, () => { HB.audio.sfx('dice'); S.roll(4, 2); }); sfx(c2 + 1.55, 'land');
    const c3 = c[3], c4 = c[4], bl = part(3, 1) + .1, move = (i, name, sub, dy, a, b) => { put(...card(i, name, sub, 1), a, b, { dx: 65, dy }); sfx(a, 'card'); };
    move('foot', 'Tiptoe', 'Move one die', -32, two + .15, c4 - .15); move('stomp', 'Stomp', 'Move both dice', -13, two + .6, c3 - .1);
    // 3. tiptoe, and the bell
    at(c3 - .1, () => { S.dicePick(0); S.mark([{ node: 12, color: '#ffc145' }]); S.lookAtNode(11, .56, 1000); }); at(said(3, 'move just'), () => go(0, [9, 10, 11, 12], 300)); at(bl - .2, () => { S.unmark(); S.view(NEAR, 900); });
    const py = part(3, 2) + .15; at(bl, () => { S.dicePick(1); HB.audio.sfx('bell'); }); put(...card('bell', 'The 2 rings', 'Every 2 pays', 1), bl, c4 - .15, { dx: 65, dy: -13 });
    [[7, 1, 2], [21, 2, 3], [29, 3, 4]].forEach(([id, i, n], k) => { const x = py + k * .5; put('Number 2', 't', bl + .25 + k * .12, x + .1, { at: lot(id), k: COL[i], sc: .8 }); at(x, () => { S.bounce(id); HB.audio.sfx('coin', n); S.coins(S.at.lot(id), S.at.pawn(i), n); }); put('+' + n, 'p', x + .65, c[4] - .3, { at: pawn(i) }); });
    at(part(3, 3) + .1, () => { [1, 2, 3].forEach(i => S.hop(i, S.pawns[i].node, 1.3, 420).then(() => S.settle(i))); HB.audio.sfx('cheer'); });
    // 4. stomp, and noise
    const nz = part(4, 2) + .75; at(c4 - .25, () => { place([8, 11, 27, 13, 6, 28, 16, 25]); S.dicePick(2); S.mark([{ node: 14, color: '#ff6a55' }]); S.lookAtNode(12, .62, 1000); }); move('stomp', 'Stomp', 'Move both dice', -32, c4 - .1, c[5] - .4); at(part(4, 1) + .1, () => { S.unmark(); go(0, [9, 10, 11, 12, 13, 14], 250); }); [0, .5, 1].forEach(d => sfx(part(4, 1) + .1 + d, 'stomp'));
    at(part(4, 2) - .1, () => S.diceUse('none')); put(...card('noise', '+2 noise', 'And no bell', 1), nz - .1, c[5] - .4, { dx: 65, dy: -13 }); at(nz, () => { HB.audio.sfx('stomp'); S.tween(600, k => { S.shake = .6 * (1 - k); }).then(() => { S.shake = 0; }); }); put('+2 noise', 'p r', nz, c[5] - .4, { at: pawn(0) });
    // the noise bar: who made how much, and when
    const seg = [[nz + .15, 0, 2]], n1 = part(7, 1), n2 = said(7, 'full') - .1; [[1, 3], [4, 2], [2, 3], [6, 2], [1, 2], [5, 3], [7, 3]].forEach(([i, n], k) => seg.push([n1 + .1 + (n2 - n1 - .2) * k / 6.4, i, n]));
    const bar = put(COL.map(x => `<i style="background:${x}"></i>`).join('') + '<b>Noise</b>', 'nb', nz - .1, c[5] - .4, { dx: -26, dy: -47.5, sc: .86 }), bi = bar.querySelectorAll('i'), fill = t => { bi.forEach((e, i) => { let w = 0; for (const [s, p, n] of seg) if (p === i) w += n * clamp((t - s) / .25); e.style.width = w * 5 + '%'; }); };
    els.push({ e: bar, a: c[7] + .2, b: c[8] + .3, dx: 0, dy: -47.5, f: t => { bar.style.boxShadow = t > n2 ? '0 0 0 .8rem #d9402f,0 0 6rem 1rem #ff6a55' : ''; return 1; }, hide: 1 }); els.push({ tick: fill });
    // 5. stalls, tolls and full colors
    const c5 = c[5], own = said(5, 'buy it') - .15, v = part(5, 1), a3 = part(5, 2); at(c5 - .45, () => { place([13, 11, 27, 9, 6, 28, 19, 25]); S.active(-1); S.lookAtNode(15, .5, 1100); }); at(own, () => { HB.audio.sfx('build'); S.stall(13, 0, 1); }); put('Your stall', 't', own + .15, v - .1, { at: lot(13, 3), k: COL[0] });
    at(v - .75, () => go(0, [14, 15], 260)); const pay = said(5, 'they pay') - .1; at(pay - .6, () => go(1, [12, 13], 300)); at(pay, () => { HB.audio.sfx('pay'); HB.audio.sfx('coin', 2); S.coins(S.at.pawn(1), S.at.pawn(0), D[2].toll[0]); }); put('−' + D[2].toll[0], 'p r', pay, a3 - .1, { at: pawn(1) }); put('+' + D[2].toll[0], 'p', pay + .6, a3 - .1, { at: pawn(0) });
    [15, 17].forEach((id, k) => at(a3 + .1 + k * .55, () => { HB.audio.sfx('build'); S.stall(id, 0, 1); })); at(said(5, 'one color'), () => { for (const i of [13, 15, 17]) S.burst(S.at.lot(i).add(V3(0, 1, 0)), D[2].color, 34); }); put(...card('pearl', 'All three', '+2 pearls'), said(5, 'two extra') - .1, c[6] - .35, { dx: 65, dy: -14 }); sfx(said(5, 'two extra') - .1, 'pearl');
    // 6. the Pale Moth
    const c6 = c[6], buy = said(6, 'sells you') + .1, off = said(6, 'then flies') + .1; at(c6 - .4, () => { place([8, 13, 27, 14, 6, 28, 19, 25]); S.moth(10, true); S.active(0); S.lookAtNode(10, .55, 1200); }); put(...card('glim', 'About 20 glim', 'buys one pearl'), said(6, 'twenty') - .1, off + .2, { dx: 65, dy: -14 }); sfx(said(6, 'twenty') - .1, 'coin', 3);
    at(part(6, 2) + .1, () => go(0, [9, 10], 420)); at(buy, () => { HB.audio.sfx('pearl'); S.burst(S.at.pawn(0).add(V3(0, 2, 0)), '#dccbff', 44, { g: 2 }); }); put('+1 pearl', 'p v', buy, off + .35, { at: pawn(0, 2.9), sc: 1.15 }); at(off, () => { HB.audio.sfx('moth'); S.moth(20); S.view(NEAR, 1300); });
    // 7. the noise, and the turtle
    const c7 = c[7], wk = said(7, 'he wakes'); shift(c7 - .45, 1); at(c7 - .45, () => { S.active(-1); S.time(.5); S.view([[4.2, 7.4, 31], [0, 3.9, 8], 36], 1500); }); at(c7 + .2, () => S.stir(.4)); seg.slice(1).forEach(([s, i, n], k) => { at(s, () => { HB.audio.sfx('stomp'); S.stir(.45 + k * .07); S.hop(i, S.pawns[i].node, 1.5, 380).then(() => S.settle(i)); }); put('+' + n, 'p r', s, s + .8, { at: pawn(i) }); }); at(wk - 1.2, () => S.wake());
    // 8. what waking does
    const c8 = c[8], fl = part(8, 1), ru = part(8, 2); put(`<div class="duo"><img src="${face[1]}" style="--c:${COL[1]}">${ic('noise')}${ic('glim')}<b>→</b>${ic('quiet')}<img src="${face[3]}" style="--c:${COL[3]}"></div><span>Loudest pays quietest</span>`, 'k', c8 - .05, fl - .3, { dx: 55, dy: -28 }); sfx(c8, 'pay'); sfx(c8 + .5, 'coin', 2);
    shift(fl - .3, .72); at(fl - .35, () => { S.sleep(); S.view(NEAR, 1300); S.stir(0); }); at(fl + .1, () => { S.flood(2); HB.audio.sfx('splash'); }); put(...card('flood', 'One district floods', 'its stalls close'), fl + .15, ru, { dx: 65, dy: -14 }); at(ru, () => S.arrows(true)); put(...card('eye', 'A new rule', '“Everyone walks backwards”'), ru + .05, c[9] - .35, { dx: 65, dy: -14 }); sfx(ru + .05, 'card'); at(ru + .5, () => { [[0, 9], [1, 12], [3, 13], [6, 18], [4, 5]].forEach(([i, n]) => S.hop(i, n, 1.1, 420).then(() => S.settle(i))); });
    // 9. the hourly games
    const c9 = c[9], sh = said(9, 'show your'), ct = said(9, 'count'); shift(c9 - .3, 1); at(c9 - .2, () => { S.arrows(false); S.flood(-1); S.time(.7); }); for (let i = 0; i < 8; i++) at(c9 + i * .27, () => { S.active(i); HB.audio.sfx('hop', i); S.hop(i, S.pawns[i].node, 1.4, 360).then(() => S.settle(i)); }); at(c9 + 2.4, () => S.active(-1)); sfx(said(9, 'an hour'), 'gong');
    [0, .55].forEach((d, k) => at(part(9, 1) + .15 + d, () => { HB.audio.sfx(k ? 'hop' : 'cheer', 7); for (let i = 0; i < 8; i++) S.hop(i, S.pawns[i].node, 1.7, 440).then(() => S.settle(i)); })); put('', 'shade', said(9, 'Bet on a') - .35, c[10] - .1, { plain: 1 }); [['derby', 'Snail Derby', 'Bet on a'], ['auction', 'Hush Auction', 'Bid in'], ['trial', 'Town Trial', 'Point at']].forEach(([i, n, w], k) => { put(...card(i, n), said(9, w) - .1, part(9, 3) - .1, { dx: (k - 1) * 60, dy: -10, sc: 1.4 }); sfx(said(9, w) - .1, 'card'); });
    ['1', '2', '3'].forEach((n, k) => { const a = ct + (sh - ct) * k / 3; put(n, 'num', a, ct + (sh - ct) * (k + 1) / 3, { dy: -14, pop: 1, cut: 1 }); sfx(a, 'tick'); }); sfx(sh, 'show'); [3, 1, 5, 0, 2, 4].forEach((n, k) => put(`<img src="${face[k]}">${n}`, 'h', sh + k * .03, c[10] - .1, { dx: (k - 2.5) * 25, dy: -14, c: COL[k], pop: 1 }));
    // 10. the real screen
    const c10 = c[10], ch = said(10, 'your choices') - .1; put('', 'ui', c10 - .15, c[11] - .25, { plain: 1, z: [c10, c[11]] }); put('', 'box', ch, c[11] - .25, { rect: [145.6, 1.8, 44.8, 52.6], pop: 1, z: [c10, c[11]] }); sfx(ch, 'click');
    // 11. sunrise
    const c11 = c[11]; at(c11 - .45, () => { place([13, 11, 27, 14, 10, 28, 15, 9]); S.time(.93, true); S.view([[12, 7.2, 44], [0, 5.2, 0], 36], 0); S.view([[5, 6, 36], [0, 6.1, 3], 36], 6000); }); at(c11, () => HB.audio.sfx('win')); put('Hushback', 'logo', c11 + .1, END, { dy: -33 }); at(said(11, 'Good luck'), () => { for (let i = 0; i < 8; i++) S.hop(i, S.pawns[i].node, 1.6, 460).then(() => S.settle(i)); });
    put('', 'black', END - .7, END + 9, { f: t => clamp((t - END + .7) / .6) });
    acts.sort((a, b) => a.t - b.t); F.length = END; F.frames = Math.round(END * FPS); F.cues = c; F.log = []; return { frames: F.frames, length: END, cues: c };
  };

  const layout = t => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), seen = new Set();
    for (const o of els) {
      if (o.tick) { o.tick(t); continue; } if (t < o.a || t >= o.b) { if (!seen.has(o.e)) o.e.style.opacity = 0; continue; } seen.add(o.e);
      const i = clamp((t - o.a) / (o.cap ? .14 : .34)), out = clamp((o.b - t) / (o.cut ? .01 : .18)), s = (o.cap || o.plain ? 1 : o.pop ? 1 + .4 * Math.pow(1 - i, 2) : .72 + .28 * S.ease.back(i)) * (o.sc || 1); let op = Math.min(1, i * 1.6) * out;
      if (o.f) op *= o.f(t); o.e.style.opacity = op; const z = o.z ? 1 + .32 * S.ease.io(clamp((t - o.z[0]) / (o.z[1] - o.z[0]) * 1.5)) : 1;
      if (o.at) { const [x, y] = S.screen(o.at()); o.e.style.left = x + 'px'; o.e.style.top = Math.max(y, 4.6 * rem) + 'px'; o.e.style.transform = `translate(-50%,-50%) scale(${s})`; }
      else if (o.rect) { const [x, y, w, h] = o.rect, X = 192, Y = 0; Object.assign(o.e.style, { left: (X + (x - X) * z) * rem + 'px', top: (Y + (y - Y) * z) * rem + 'px', width: w * z * rem + 'px', height: h * z * rem + 'px', transform: `scale(${s})` }); }
      else if (o.z) o.e.style.transform = `scale(${z})`; else if (!o.plain && !/black|shade/.test(o.e.className)) o.e.style.transform = `translate(-50%,${o.cap ? 0 : '-50%'}) translate(${o.dx * rem}px,${o.dy * rem}px) scale(${s})`;
    }
  };

  F.step = async show => { // one thirtieth of a second
    const t = frame / FPS; VT.now += 1000 / FPS; while (next < acts.length && acts[next].t <= t + 1e-6) acts[next++].fn();
    for (let k = 0; k < VT.q.length;) { if (VT.q[k][0] <= VT.now) VT.q.splice(k, 1)[0][1](); else k++; }
    S.renderer.render = show ? F.render : () => { }; if (VT.raf) VT.raf(); for (let i = 0; i < 16; i++) await null; if (show) layout(t); return ++frame;
  };
  F.wind = async to => { while (frame < to) await F.step(false); };
  F.ready = async () => { const i = new Image(); i.src = 'ui.jpg'; await i.decode(); await Promise.all(['800 50px "Sansita Swashed"', '400 40px Sansita', '700 40px Sansita', '800 40px Sansita', '900 40px Sansita'].map(f => document.fonts.load(f))); return document.fonts.size; };
  const pre = F.prepare; F.prepare = m => { const r = pre(m); F.render = S.renderer.render; return r; };

  // ---------- sound: the game's own music and effects, played along the same timeline, under the voice ----------
  const stem = async (cuesOf, kind) => { // a fresh copy of the sound engine, writing into a file instead of the speakers
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '../js/audio.js'; s.onload = ok; s.onerror = no; document.body.append(s); });
    const A = HB.audio, rate = 48000, C = new OfflineAudioContext(2, Math.ceil(F.length * rate), rate); let T = 0; for (const [k, f] of [['currentTime', () => T], ['state', () => 'running']]) Object.defineProperty(C, k, { get: f });
    window.AudioContext = function () { return C; }; A.music = kind === 'music'; A.sound = kind === 'fx'; VT.every.length = 0; A.start(); A.play(true); const sched = VT.every[0];
    for (const [t, n, k] of cuesOf) { while (T < t - .09) { T += .09; sched(); } T = Math.max(T, t); if (n === 'play') A.play(k); else A.sfx(n, k); } while (T < F.length - 1.2) { T += .09; sched(); } return C.startRendering();
  };
  F.mix = async voices => {
    // a first run through the film, without drawing, notes every sound it asks for
    const log = [], a = HB.audio; a.sfx = (n, k) => { log.push([frame / FPS, n, k]); }; a.play = on => { log.push([frame / FPS, 'play', on]); }; await F.wind(F.frames);
    const music = await stem(log, 'music'), fx = await stem(log, 'fx'), rate = 48000, c = new OfflineAudioContext(2, Math.ceil(F.length * rate), rate), out = c.createDynamicsCompressor(); out.threshold.value = -8; out.ratio.value = 6; out.connect(c.destination);
    const MU = 1.05, DU = .34, FX = .62, DF = .34, gain = v => { const g = c.createGain(); g.gain.value = v; return g; }, mu = gain(MU), fg = gain(FX), vo = gain(2.1), src = (b, to) => { const s = c.createBufferSource(); s.buffer = b; s.connect(to); return s; }; mu.connect(out); fg.connect(out); src(music, mu).start(0); src(fx, fg).start(0); mu.gain.setTargetAtTime(0, F.length - 1.1, .3);
    const eq = (type, f, g, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (g) b.gain.value = g; if (q) b.Q.value = q; return b; }, cp = c.createDynamicsCompressor(); cp.threshold.value = -20; cp.ratio.value = 2.5; [vo, eq('highpass', 75), eq('peaking', 3200, 1.5, .8), eq('lowpass', 11500), cp, out].reduce((x, y) => { x.connect(y); return y; });
    for (const [i, v] of voices.entries()) { const b = await c.decodeAudioData(Uint8Array.from(atob(v), x => x.charCodeAt(0)).buffer), x = b.getChannelData(0); let e = 0, k = 0; x.forEach(q => { if (Math.abs(q) > .01) { e += q * q; k++; } }); const even = gain(.11 / Math.sqrt(e / k)); even.connect(vo); src(b, even).start(F.cues[i]); // every line equally loud
      const s = F.cues[i], q = s + b.duration; mu.gain.setTargetAtTime(MU * DU, s - .15, .08); fg.gain.setTargetAtTime(FX * DF, s - .1, .08); fg.gain.setTargetAtTime(FX, q - .05, .05); if (i < voices.length - 1) mu.gain.setTargetAtTime(MU, q, .12); else mu.gain.setTargetAtTime(MU, q, .2); }
    const r = await c.startRendering(), n = r.length, l = r.getChannelData(0), q = r.getChannelData(1), dv = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, x) => { for (let i = 0; i < x.length; i++) dv.setUint8(o + i, x.charCodeAt(i)); }; let peak = 0;
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, rate, true); dv.setUint32(28, rate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(q[i])); const g = .89 / peak; for (let i = 0; i < n; i++) { dv.setInt16(44 + i * 4, l[i] * g * 32767, true); dv.setInt16(46 + i * 4, q[i] * g * 32767, true); }
    F.sounds = log.length; const u = new Uint8Array(dv.buffer); let o = ''; for (let i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(o);
  };
})();
