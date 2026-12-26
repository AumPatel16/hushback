/* Hushback: the hourly events. Everyone decides in secret, shows hands on "Show!", and one person taps in what they see. */
(function () {
  const HB = window.HB, S = HB.scene, U = HB.ui, X = HB.mini = {}, ic = HB.icon, R = HB.RULES, A = HB.audio;
  const SNC = ['#e4604e', '#4fa9c9', '#ffc145', '#a77bd6', '#7fb24a'];
  const TXT = {
    derby: () => `Pick a snail and hold up <b>that many fingers</b>, 1 to 5. A fist means you sit out. A bet costs ${R.derbyStake} glim. If you have none, the snails let you bet free.`,
    auction: e => `Hold up <b>0 to 10 fingers</b>. Each finger is ${R.finger} glim. Highest bid wins and pays. But <b>matching bids cancel out</b>, so the highest <b>unique</b> bid wins.`,
    dive: () => `Hold up <b>0 to 5 fingers</b> for how deep you dive. Deeper pays more. If the cave gives way above you, you get nothing but ${R.bustNoise} noise. The deepest diver who makes it back gets ${R.diveDeepest} extra.`,
    grab: e => `There are <b>${e.pot} glim</b> on the table. <b>Open hand</b> to share, <b>fist</b> to grab. One grabber takes it all. If two or more grab, they get nothing but ${R.grabNoise} noise each, and the sharers split it.`,
    trial: () => `Somebody has been noisy, and the town wants a name. On “show”, <b>point at a player</b>. Whoever gets the most fingers pays ${R.trial} glim to each accuser. If it’s a tie, everyone shouts and makes 1 noise.`,
    toast: () => `Raise a lantern to a neighbour. On “show”, <b>point at a player</b>. Each finger earns them ${R.toast} glim. If two of you point <b>at each other</b>, you both get ${R.toastMutual} more.`
  };
  const lot = e => ({ pearl: `${ic('pearl')} <b>a moon pearl</b>`, curios: `${ic('curio')} <b>three curios</b>`, hat: `${ic('hat')} <b>the Keeper’s Hat</b>`, stall: `${ic('stall')} <b>${HB.NODES[e.stall || 1].name}</b>, a stall in ${HB.DISTRICTS[HB.NODES[e.stall || 1].d].name}` }[e.lot]);
  const click = (root, sel) => new Promise(r => { const b = root.querySelector(sel); b.onclick = () => { A.sfx('click'); r(); }; });

  X.collect = async g => {
    const e = g.event, D = HB.EVENTS[e.type], humans = g.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0), v = g.players.map((p, i) => p.bot ? HB.bot.hand(g, i) : null);
    A.sfx('gong');
    const extra = e.type === 'derby' ? `<div class="odds">${e.names.map((n, k) => `<div style="box-shadow:inset 0 1.2rem 0 ${SNC[n]}"><b>${k + 1}</b>${HB.SNAILS[n]}<span class="pay">pays ${R.derbyPay[k]}</span></div>`).join('')}</div>` : e.type === 'dive' ? `<div class="odds">${[1, 2, 3, 4, 5].map(k => `<div><b>${k}</b>${Math.round(R.diveSafe[k] * 100)}% safe<span class="pay">pays ${R.dive[k]}</span></div>`).join('')}</div>` : e.type === 'auction' ? `<p class="lead">Tonight’s lot is ${lot(e)}.</p>` : '';
    const ov = U.stage(`<div class="ov sheet"><div class="card"><div class="top">${ic(e.type)}<div><h2>${D.name}</h2><p class="lead">${TXT[e.type](e)}</p></div></div>${extra}<div class="acts"><span class="nt">${humans.length ? 'Decide in secret. Everyone shows at the same moment.' : 'The computer players are choosing.'}</span><button class="btn go big" id="cnt">${humans.length ? 'Ready? Count us in' : 'Watch'}</button></div></div></div>`);
    if (humans.length) await click(ov, '#cnt'); else await S.wait(2600);
    if (humans.length) {
      ov.innerHTML = '<div class="count"></div>'; const c = ov.firstChild;
      for (const n of ['3', '2', '1']) { c.innerHTML = `<div><b>${n}</b></div>`; A.sfx('tick'); await S.wait(800); } c.innerHTML = `<div><b>Show!</b><br><span>${D.point ? 'Keep pointing' : 'Hold them up'}</span></div>`; A.sfx('show'); await S.wait(1300); if (HB.game !== g) return { t: 'hands', v };
      const max = i => HB.maxHand(g, i), opts = i => D.point ? g.players.map((q, k) => `<button data-i="${i}" data-n="${k}" ${k === i ? 'disabled' : ''} aria-label="${U.name(k)}">${U.face(k)}</button>`).join('') : e.type === 'grab' ? `<button data-i="${i}" data-n="0">Open hand</button><button data-i="${i}" data-n="1">Fist</button>` : Array.from({ length: D.max + 1 }, (_, k) => `<button data-i="${i}" data-n="${k}" ${k > max(i) ? 'disabled' : ''}>${k}</button>`).join('');
      ov.innerHTML = `<div class="card wide"><div class="top">${ic(e.type)}<div><h2>${D.point ? 'Who did everyone point at?' : e.type === 'grab' ? 'Open hand or fist?' : 'How many fingers?'}</h2><p class="lead">Tap in what each player is showing.</p></div></div><div class="hands ${humans.length < 4 || e.type === 'auction' ? 'one' : ''}">${humans.map(i => `<div class="hr1">${U.face(i)}<span class="nm">${U.name(i)}${e.type === 'auction' ? `<small>has ${g.players[i].coins} glim</small>` : ''}</span><span class="ch ${D.point ? 'pt' : ''}">${opts(i)}</span></div>`).join('')}</div><div class="acts"><span class="nt">${humans.length < g.players.length ? 'The computer players have already locked in.' : ''}</span><button class="btn go big" id="ok" disabled>Lock it in</button></div></div>`;
      await new Promise(r => { ov.onclick = ev => { const b = ev.target.closest('[data-n]'); if (b && !b.disabled) { v[+b.dataset.i] = +b.dataset.n; b.parentNode.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)); A.sfx('click'); ov.querySelector('#ok').disabled = v.some(x => x == null); } else if (ev.target.closest('#ok') && v.every(x => x != null)) { ov.onclick = null; r(); } }; });
    }
    X.ov = ov; return { t: 'hands', v };
  };

  const tile = (i, val, am = '') => `<div class="sh" data-p="${i}">${U.face(i)}${U.name(i)}<span class="v">${val}</span><span class="am">${am}</span></div>`;
  const sign = n => n ? (n > 0 ? '+' : '−') + Math.abs(n) : '';
  // Show what happened. net[i] = glim won or lost, noise[i] = noise gained.
  X.reveal = async (g, ev, net, noise) => {
    const ov = X.ov || U.stage('<div class="ov sheet"></div>'), n = g.players.length, P = g.players.map((_, i) => i), auto = g.players.every(p => p.bot); X.ov = null;
    const frame = (body, title) => { ov.innerHTML = `<div class="card"><div class="top">${ic(ev.t)}<h2>${title || HB.EVENTS[ev.t].name}</h2></div>${body}<div class="out"></div><div class="acts" style="visibility:hidden"><button class="btn go big" id="on">Carry on</button></div></div>`; return ov.firstChild; };
    const q = s => ov.querySelector(s), sh = i => ov.querySelector(`.sh[data-p="${i}"]`), out = t => { q('.out').innerHTML = t; }, amt = () => P.forEach(i => { const e = sh(i); if (e) e.querySelector('.am').innerHTML = [net[i] ? `${sign(net[i])} glim` : '', noise[i] ? `+${noise[i]} noise` : ''].filter(Boolean).join('<br>'); });
    if (ev.t === 'derby') {
      frame(`<canvas class="race"></canvas>`); await race(q('canvas'), g, ev); const w = P.filter(i => ev.v[i] === ev.win + 1); A.sfx('cheer'); out(`${HB.SNAILS[ev.names[ev.win]]} wins! ${w.length ? U.list(w.map(U.name)) + ` ${w.length > 1 ? 'collect' : 'collects'} ${R.derbyPay[ev.win]} glim${w.length > 1 ? ' each' : ''}.` : 'Nobody backed that one.'}`);
    } else if (ev.t === 'dive') {
      const cols = ['', '#2f8fa8', '#26779a', '#1d5f86', '#164a70', '#0f3557']; frame(`<div class="shaft">${[1, 2, 3, 4, 5].map(k => `<div class="lv" data-k="${k}" style="background:${cols[k]}">Level ${k}<span class="ds">${P.filter(i => ev.v[i] === k).map(i => U.face(i)).join(' ')}</span><span class="g">${R.dive[k]} glim</span></div>`).join('')}</div>`);
      const stay = P.filter(i => !ev.v[i]), deep = Math.max(...ev.v); await S.wait(900);
      for (let k = 1; k <= Math.max(1, deep); k++) { const l = q(`.lv[data-k="${k}"]`); if (k <= ev.depth) { A.sfx('gem', k); l.style.background = '#2c8a5b'; l.querySelector('.g').textContent = 'Holds!'; await S.wait(700 + k * 170); } else { A.sfx('collapse'); ov.querySelectorAll('.lv').forEach(x => { if (+x.dataset.k >= k) { x.classList.add('bad'); x.querySelector('.g').textContent = 'Caved in'; } }); break; } }
      const ok = P.filter(i => net[i] > 0), lost = P.filter(i => ev.v[i] > ev.depth); await S.wait(500); out([ok.length ? U.list(ok.map(i => `${U.name(i)} +${net[i]}`)) : '', lost.length ? `${U.list(lost.map(U.name))} ${lost.length > 1 ? 'come' : 'comes'} up empty, loudly` : ok.length ? 'Everyone made it out' : stay.length === n ? 'Nobody went in' : ''].filter(Boolean).join('. ') + '.');
    } else if (ev.t === 'auction') {
      frame(`<div class="show">${P.map(i => tile(i, '?')).join('')}</div>`, `Bidding for ${lot(ev).replace(/<svg.*?<\/svg>\s*/, '').replace(/<\/?b>/g, '')}`); await S.wait(500);
      for (const i of P.slice().sort((a, b) => ev.v[a] - ev.v[b])) { sh(i).querySelector('.v').textContent = ev.v[i]; A.sfx('hop', ev.v[i]); await S.wait(330); } await S.wait(400);
      P.forEach(i => { if (ev.v.filter(x => x === ev.v[i]).length > 1 || !ev.v[i]) sh(i).classList.add('dud'); }); if (ev.v.some((x, i) => x && ev.v.indexOf(x) !== i)) A.sfx('bad'); await S.wait(800); if (ev.win >= 0) { sh(ev.win).classList.add('win'); A.sfx('hat'); } out(ev.win < 0 ? 'Every bid cancelled out. No sale!' : `${U.name(ev.win)} wins it for ${ev.pay} glim.`);
    } else if (ev.t === 'grab') {
      frame(`<div class="show">${P.map(i => tile(i, '?')).join('')}</div>`, `${ev.pot} glim on the table`); await S.wait(500); for (const i of P) { sh(i).querySelector('.v').innerHTML = ev.v[i] ? ic('grab') : ic('fingers'); A.sfx(ev.v[i] ? 'hit' : 'hop', 4); await S.wait(260); } await S.wait(500);
      P.forEach(i => { if (net[i] > 0) sh(i).classList.add('win'); else if (noise[i]) sh(i).classList.add('dud'); }); amt(); A.sfx(ev.kind === 'clash' ? 'bad' : 'cheer'); out(ev.kind === 'share' ? 'Nobody grabbed. The town shares it, a bit surprised.' : ev.kind === 'solo' ? `${U.name(ev.v.indexOf(1))} grabs the lot!` : 'Too many hands. The grabbers get nothing but noise.');
    } else {
      const tr = ev.t === 'trial', votes = P.map(k => ev.v.filter(x => x === k).length); frame(`<div class="show">${P.map(i => tile(i, '?')).join('')}</div>`, tr ? 'The town points' : 'Lanterns up'); await S.wait(500);
      for (const i of P) { sh(i).querySelector('.v').innerHTML = U.face(ev.v[i]); A.sfx('hop', i); await S.wait(300); } await S.wait(600); amt();
      if (tr) { if (ev.guilty >= 0) sh(ev.guilty).classList.add('win'); A.sfx(ev.guilty >= 0 ? 'gong' : 'bad'); out(ev.guilty < 0 ? 'A hung jury! Everyone shouts: 1 noise each.' : `Guilty: ${U.name(ev.guilty)}, with ${votes[ev.guilty]} fingers.${net[ev.guilty] ? '' : ' No money changes hands.'}`); }
      else { ev.pairs.flat().forEach(i => sh(i).classList.add('win')); A.sfx('cheer'); out(ev.pairs.length ? U.list(ev.pairs.map(p => `${U.name(p[0])} and ${U.name(p[1])}`)) + ' picked each other!' : 'No matching pairs, but plenty of goodwill.'); }
    }
    q('.acts').style.visibility = ''; if (auto) await S.wait(2600); else await click(ov, '#on'); ov.remove();
  };

  // ---------- the snail race ----------
  const race = (cv, g, ev) => new Promise(res => {
    if (S.instant) return res(); const d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; cv.width = W * d; cv.height = H * d; const c = cv.getContext('2d'); c.scale(d, d); let sd = ev.runSeed; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const T = 9.5, lane = H / 5, left = W * .2, right = W * .93, sz = lane * .4, pics = g.players.map((_, i) => { const m = new Image(); m.src = U.pic[g.players[i].char]; return m; });
    const run = [0, 1, 2, 3, 4].map(k => { const fin = k === ev.win ? 1 : .8 + rnd() * .17, a = [rnd(), rnd(), rnd()], f = [2 + rnd() * 2, 4 + rnd() * 3, 1 + rnd()]; return t => { const u = t / T, w = Math.sin(Math.PI * Math.min(1, u)) * (.075 * Math.sin(u * f[0] * 3 + a[0] * 6) + .035 * Math.sin(u * f[1] * 4 + a[1] * 6) + (k === ev.win ? -.07 : .05) * a[2]); return Math.max(0, fin * u + w); }; });
    const t0 = { t: 0 }; let last = 0, tick = 0; A.sfx('drum', 14);
    S.tween(T * 1000 + 900, k => { const t = Math.min(T, k * (T + .9)), pos = run.map(f => Math.min(1, f(t)));
      const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3c8063'); bg.addColorStop(1, '#2a6350'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffffff0f' : '#0000000d'; c.fillRect(0, i * lane, W, lane); } for (let y = 0, q = 0; y < H; y += lane / 5, q++) for (const x of [0, 1]) { c.fillStyle = (q + x) % 2 ? '#fff' : '#17303a'; c.fillRect(right + x * lane / 5, y, lane / 5, lane / 5); }
      const lead = pos.indexOf(Math.max(...pos));
      for (let i = 0; i < 5; i++) { const y = i * lane + lane * .5, n = ev.names[i], x = left + (right - left - sz * .4) * pos[i], wob = Math.sin(t * 9 + i) * .06, col = SNC[n];
        c.fillStyle = '#fff'; c.font = `800 ${lane * .24}px Sansita, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(`${i + 1}  ${HB.SNAILS[n]}`, W * .012, y - lane * .2); g.players.map((_, p) => p).filter(p => ev.v[p] === i + 1).forEach((p, j) => { const r = lane * .17, X0 = W * .012 + r + j * r * 2.1; c.fillStyle = U.color(p); c.beginPath(); c.arc(X0, y + lane * .2, r, 0, 7); c.fill(); if (pics[p].complete) c.drawImage(pics[p], X0 - r, y + lane * .2 - r, r * 2, r * 2); });
        c.strokeStyle = '#d9f7e055'; c.lineWidth = sz * .22; c.lineCap = 'round'; c.beginPath(); c.moveTo(left - sz, y + sz * .78); c.lineTo(x - sz * .5, y + sz * .78); c.stroke();
        c.save(); c.translate(x, y); c.scale(1 + wob, 1 - wob); c.fillStyle = '#c9dd8c'; c.beginPath(); c.moveTo(-sz * 1.25, sz * .8); c.quadraticCurveTo(0, sz * .35, sz * .7, sz * .1); c.quadraticCurveTo(sz * .75, -sz * .55, sz * 1.15, -sz * .4); c.quadraticCurveTo(sz * 1.55, -sz * .1, sz * 1.25, sz * .4); c.quadraticCurveTo(sz, sz * .85, sz * .4, sz * .85); c.closePath(); c.fill(); c.strokeStyle = '#c9dd8c'; c.lineWidth = sz * .1; for (const o of [0, .22]) { c.beginPath(); c.moveTo(sz * (1.05 + o * .7), -sz * .3); c.lineTo(sz * (1.05 + o * 1.5), -sz * .85); c.stroke(); c.fillStyle = '#17303a'; c.beginPath(); c.arc(sz * (1.05 + o * 1.5), -sz * .88, sz * .09, 0, 7); c.fill(); }
        c.fillStyle = col; c.beginPath(); c.arc(-sz * .15, -sz * .08, sz * .82, 0, 7); c.fill(); c.fillStyle = '#ffffff30'; c.beginPath(); c.arc(-sz * .35, -sz * .33, sz * .42, 0, 7); c.fill(); c.strokeStyle = '#17303a88'; c.lineWidth = sz * .11; c.beginPath(); for (let a = 0; a < 13; a += .2) { const r = sz * .7 * (1 - a / 13.5); c.lineTo(-sz * .15 + Math.cos(a + 2) * r, -sz * .08 + Math.sin(a + 2) * r); } c.stroke(); c.restore(); }
      if (t - tick > .34) { tick = t; A.sfx('hop', lead * 2 + Math.floor(t)); }
    }, S.ease.lin).then(res);
  });
})();
