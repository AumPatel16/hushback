/* Hushback: the opening film. It is played live by the game's own world and cast, with narration and captions,
   so it stays sharp on any screen and always matches the real rules. */
(function () {
  const HB = window.HB, S = HB.scene, U = HB.ui, A = HB.audio, ic = HB.icon, R = HB.RULES;
  HB.film = async (g, from = 0) => {
    let stop = false, art; const D = HB.DISTRICTS, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const big = (h, low) => { art.innerHTML = h ? `<div class="big ${low ? 'low' : ''}">${h}</div>` : ''; }, card = (i, t, s) => `<div class="fc">${ic(i)}<span>${t}${s ? `<br><small>${s}</small>` : ''}</span></div>`;
    const go = async (i, path, ms = 260) => { for (const [k, n] of path.entries()) { if (stop) return; A.sfx('hop', k); await S.hop(i, n, 1.1, ms); } await S.settle(i); };
    const pay = (from, i, n) => { A.sfx('coin', n); U.pop(S.at.pawn(i), '+' + n, 'g'); return S.coins(from, S.at.pawn(i), n); };
    const last = g.players.length - 1, place = l => { l.forEach((n, i) => { if (S.pawns[i]) S.pawns[i].node = n; }); S.arrange(true); };

    const SCENES = [
      [['Long ago, the sea swallowed the land. Only one town was left, because it was built on a turtle.', async () => { S.time(.03, true); S.view([[34, 7, 46], [0, 3, 0], 34], 0); await S.view([[13, 6.4, 38], [0, 3, 4], 34], 7200, S.ease.io); }],
       ['His name is Hushback. He has been asleep for three hundred years.', () => S.view([[3, 5.4, 32], [0, 2.4, 15], 34], 4200)]],
      [['Tonight the town of Lull holds its Night Market, and you are its merchants.', async () => { S.time(.3); await S.view([[-13, 8, 15], [0, 2.8, 0], 36], 3600); for (let i = 0; i <= last && !stop; i++) { S.hop(i, S.pawns[i].node, 1.4, 420); A.sfx('hop', i * 2); await S.wait(170); } }],
       ['Whoever holds the most moon pearls at sunrise becomes the new Lantern Keeper.', async () => { big(card('pearl', 'Most moon pearls', 'at sunrise wins')); A.sfx('pearl'); await S.view([[-9, 9, 13], [-2.5, 5, -2], 34], 4000); }]],
      [['On your turn, roll two dice. Then make a choice.', async () => { big(''); await S.view('board', 1300); S.active(0); A.sfx('dice'); await S.roll(4, 2); A.sfx('land'); S.mark([{ node: 4, color: '#ffc145' }, { node: 2, color: '#38c0b4' }, { node: 6, color: '#ff6a55', off: 1 }]); }],
       ['You can tiptoe, moving just one of them.', async () => { big(card('foot', 'Tiptoe', 'move one die')); S.dicePick(0); await S.wait(1100); S.unmark(); await go(0, [1, 2, 3, 4]); }],
       ['The other die rings the market bell, and every stall with that number pays its owner.', async () => { S.dicePick(1); big(card('bell', 'The 2 bell rings', 'every number 2 stall pays')); A.sfx('bell'); for (const [id, i] of [[7, 1], [21, 2], [29, Math.min(3, last)]]) { S.bounce(id); pay(S.at.lot(id), i, id === 29 ? 4 : id === 21 ? 3 : 2); await S.wait(420); } }]],
      [['Or you can stomp, and move both together. You get further, but no bell rings, and you make noise.', async () => { place([0, 5, 15, 27, 21, 11, 9, 17]); big(card('stomp', 'Stomp', 'move both, make noise')); S.dicePick(2); await S.wait(900); A.sfx('stomp'); S.shake = .5; S.tween(700, k => { S.shake = .5 * (1 - k); }).then(() => { S.shake = 0; }); U.pop(S.at.pawn(0), '+2 noise', 'r'); S.diceUse('none'); await go(0, [1, 2, 3, 4, 5, 6], 230); }]],
      [['Land on an empty stall and you can buy it. Land on someone else’s and you pay a toll.', async () => { big(''); place([1, 5, 15, 27, 21, 11, 9, 17]); S.lookAtNode(3, .5, 1100); await S.wait(1200); A.sfx('build'); await S.stall(1, 0, 1); await S.wait(1200); await go(1, [1], 420); U.pop(S.at.pawn(1), '−' + D[0].toll[0], 'r'); A.sfx('pay'); await S.coins(S.at.pawn(1), S.at.pawn(0), 4); }],
       ['Own all three stalls of one colour, and that’s two extra pearls at sunrise.', async () => { place([1, 9, 15, 27, 21, 11, 9, 17]); A.sfx('build'); await S.stall(3, 0, 1); await S.wait(250); A.sfx('build'); await S.stall(5, 0, 2); big(card('pearl', 'All three', '2 extra pearls')); A.sfx('pearl'); for (const i of [1, 3, 5]) S.burst(S.at.lot(i), D[0].color, 26); }]],
      [['Pearls come from the Pale Moth. Reach her with the money, buy one, and off she flies to somewhere new.', async () => { big(''); place([8, 5, 15, 27, 21, 0, 3, 17]); S.moth(10, true); S.view('board', 900); await S.wait(900); await go(0, [9, 10]); A.sfx('pearl'); big(card('moth', `${R.pearlPrice} glim`, 'buys one moon pearl')); U.pop(S.at.pawn(0), '+1 pearl', 'v'); S.burst(S.at.pawn(0).add(V3(0, 2, 0)), '#dccbff', 40, { g: 2 }); await S.wait(1300); A.sfx('moth'); await S.moth(19); }]],
      [['Now, about that noise. When the bar fills up, Hushback wakes.', async () => { big(''); await S.wake(); }],
       ['The loudest player pays the quietest. Part of the town goes underwater. And one rule changes for everybody.', async () => { big(card('noise', 'Loudest pays', 'the quietest collects') + card('flood', 'One district floods', 'its stalls close') + card('eye', 'New rule', 'until he wakes again'), 1); await S.wait(2600); S.flood(2); await S.sleep(); }]],
      [['Along the way, dig for treasure in the Hollow, ride a blowhole, or argue with the Customs Crab.', async () => { big(card('hollow', 'The Hollow', 'dig deeper or get out') + card('geyser', 'Blowhole', 'get launched') + card('crab', 'Customs Crab', 'pay, or argue loudly')); S.flood(-1); S.lookAtNode(4, .6, 1000); place([4, 9, 15, 27, 21, 11, 9, 17]); await S.wait(900); S.steam(4); A.sfx('geyser'); await S.wait(300); await S.fly(0, 28, 11, 1700); }],
       ['Draw curios, and scuffle for the Keeper’s Hat. It’s worth a pearl if you’re wearing it at sunrise.', async () => { big(card('curio', 'Curios', 'one-shot tricks') + card('hat', 'The Keeper’s Hat', 'tips every turn, 1 pearl at sunrise'), 1); S.view([[0, 11, 15], [0, 4, 0], 32], 1200); A.sfx('hat'); S.hatOn(0); }]],
      [['After every hour, the whole town plays at once. Decide in secret, count to three, and show your hands.', async () => { S.view('board', 1200); big(card('derby', 'Snail Derby') + card('auction', 'Hush Auction') + card('grab', 'Share or Grab')); await S.wait(3300); for (const n of ['3', '2', '1', 'Show!']) { if (stop) return; art.innerHTML = `<div class="hush">${n}</div>`; A.sfx(n === 'Show!' ? 'show' : 'tick'); await S.wait(800); } }]],
      [['That’s everything. The most pearls at sunrise wins.', async () => { art.innerHTML = ''; S.time(.9); await S.view([[9, 7.2, 40], [0, 4.2, 0], 36], 3400); }],
       ['And please, keep it down.', async () => { S.time(.05); art.innerHTML = '<div class="hush">Shhh…</div>'; await S.view('face', 2600); }]]
    ];

    const ov = U.stage(`<div class="ov film"><div class="art"></div><div class="cap"><p></p><div class="ctl"><button class="btn plain" id="fp">Pause</button><button class="btn plain" id="fv"></button><div class="bar">${SCENES.map(() => '<i></i>').join('')}</div><button class="btn go" id="fs">Skip the film</button></div></div></div>`); art = ov.querySelector('.art');
    const cap = ov.querySelector('.cap p'), bars = ov.querySelectorAll('.bar i'), fv = ov.querySelector('#fv'); const vl = () => { fv.textContent = A.voice ? 'Voice on' : 'Voice off'; }; vl();
    let done; const skipped = new Promise(r => { done = r; });
    ov.querySelector('#fs').onclick = () => { stop = true; S.paused = false; A.hush(); done(); };
    ov.querySelector('#fp').onclick = e => { S.paused = !S.paused; A.pauseVoice(S.paused); e.target.textContent = S.paused ? 'Resume' : 'Pause'; };
    fv.onclick = () => { A.voice = !A.voice; if (!A.voice) A.hush(); vl(); HB.savePrefs(); };
    S.frame(0, innerHeight * .08, innerWidth, innerHeight * .78);
    // set the stage: a few stalls already open, so the bells have someone to pay
    const set = () => { HB.STALLS.forEach(i => S.stall(i, null, 0, true)); [[7, 1, 1], [21, 2, 1], [29, Math.min(3, last), 1], [15, 2, 2], [27, 1, 3], [19, last, 2]].forEach(([id, o, l]) => S.stall(id, o, l, true)); S.moth(11, true); S.flood(-1); S.hatOn(-1); S.stir(0); S.arrows(false); };
    set(); place([0, 5, 15, 27, 21, 11, 9, 17]); S.view([[34, 7, 46], [0, 3, 0], 34], 0); A.play(true);
    const play = async () => { for (const [k, sc] of SCENES.entries()) { if (k < from) continue; for (const [j, [txt, act]] of sc.entries()) { if (stop) return; cap.textContent = txt; await Promise.all([S.tween(txt.length * 56 + 900, q => bars[k].style.setProperty('--p', (j + q) / sc.length), S.ease.lin), A.speak(txt), Promise.resolve(act()).catch(() => { })]); } } };
    await Promise.race([play(), skipped]);
    stop = true; A.hush(); S.flush(); await new Promise(r => setTimeout(r, 30)); S.flush(); S.paused = false; ov.remove(); S.unmark(); S.diceUse('none'); S.flush();
    Object.assign(S.turtle, { lift: 0, mouth: 0, awake: false, want: 0 }); S.shake = 0; S.dip = 0; S.churn = 0; S.pawns.forEach(p => { p.g.rotation.set(0, 0, 0); }); A.play(true);
  };
})();
