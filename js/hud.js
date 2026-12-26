/* Hushback: the interface around the board. Scoreboard, top bar, action panel, labels, announcements. */
(function () {
  const HB = window.HB, S = HB.scene, U = HB.ui = {}, $ = U.$ = q => document.querySelector(q), ic = HB.icon;
  const esc = U.esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const G = () => HB.game;
  U.pic = [];                                             // portraits by character
  U.color = i => { const p = G().players[i]; return HB.COLORS[p ? p.color : 0]; };
  U.name = i => { const p = G().players[i]; return p ? esc(p.name) : 'nobody'; };
  U.face = (i, cls = '') => `<img class="${cls}" alt="" src="${U.pic[G().players[i].char]}" style="background-color:${U.color(i)}">`;
  U.el = h => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
  U.list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const glim = n => `<b>${n}</b>&nbsp;glim`;

  // ---------- scoreboard ----------
  const view = U.view = { c: [], p: [], n: [], turn: -1 };
  U.build = () => {
    const g = G(); $('#hud').hidden = $('#tools').hidden = false; $('#players').className = g.players.length > 6 ? 'many' : '';
    $('#players').innerHTML = g.players.map((p, i) => `<div class="pc" style="--c:${U.color(i)}"><img alt="" src="${U.pic[p.char]}"><div class="nm">${esc(p.name)}<span class="pw">${HB.CHARS[p.char].power}</span></div><div class="pe">${ic('pearl')}<span></span></div><div class="gl">${ic('glim')}<span></span></div><div class="mt"></div></div>`).join('');
    $('#top').innerHTML = `<div class="hr"><span id="hrt"></span><span class="dots"></span><span class="nx"></span></div><div class="meter"><div class="bar"></div><span class="lb"></span><span class="eye"></span></div><div class="chips"></div>`;
    $('#log').innerHTML = ''; view.c = g.players.map(p => p.coins); view.p = g.players.map(p => p.pearls); view.n = g.players.map(p => p.noise); view.turn = g.turn; U.sync(); layout();
  };
  const put = (e, v) => { if (e.textContent !== String(v)) { e.textContent = v; e.parentNode.classList.remove('bump'); void e.offsetWidth; e.parentNode.classList.add('bump'); } };
  U.nums = s => { if (!s) return; view.c = s.c; view.p = s.p; view.n = s.n; paint(); };
  let shown = -1;
  const paint = () => {
    const g = G(), hi = Math.max(...view.n), tot = view.n.reduce((a, b) => a + b, 0);
    document.querySelectorAll('.pc').forEach((e, i) => {
      const p = g.players[i]; put(e.querySelector('.pe span'), view.p[i]); put(e.querySelector('.gl span'), view.c[i]); e.classList.toggle('on', i === view.turn);
      const h = `${view.n[i] ? ic('noise') + `<b>${view.n[i]}</b>` : ic('quiet')}${p.cards.length ? '&nbsp;' + ic('curio') + `<b>${p.cards.length}</b>` : ''}`, m = e.querySelector('.mt'); if (m._h !== h) { m._h = h; m.innerHTML = h; }
      const hb = e.querySelector('.hb'); if (g.hat === i && !hb) e.insertAdjacentHTML('beforeend', `<span class="hb">${ic('hat')}</span>`); else if (g.hat !== i && hb) hb.remove();
      const loud = view.n[i] === hi && hi >= 2; let t = e.querySelector('.tag'); if (loud && !t) e.insertAdjacentHTML('beforeend', '<span class="tag">Loudest</span>'); else if (!loud && t) t.remove();
    });
    if (view.turn !== shown) { shown = view.turn; const a = $('.pc.on'); if (a && $('#players').scrollWidth > $('#players').clientWidth + 9) $('#players').scrollTo({ left: a.offsetLeft - 40, behavior: 'smooth' }); }
    const k = tot / g.wakeAt; $('.meter .bar').innerHTML = view.n.map((n, i) => n ? `<i style="width:${n / Math.max(g.wakeAt, tot) * 100}%;background:${U.color(i)}"></i>` : '').join(''); $('.meter .lb').textContent = `Noise ${tot} of ${g.wakeAt}`; $('.meter .eye').innerHTML = ic(k > .7 ? 'eye' : 'eyeshut'); $('.meter').classList.toggle('hot', k > .7); S.stir(k); HB.audio.tension(k);
  };
  // During playback the rules are already ahead of the screen, so only show what has been announced so far.
  U.live = () => paint();
  U.chips = () => { const g = G(); $('.chips').innerHTML = (g.omen ? `<span class="chip">${ic('eye')}<span><b>${HB.OMENS[g.omen].name}.</b> ${HB.OMENS[g.omen].text}</span></span>` : '') + (g.flood >= 0 ? `<span class="chip w">${ic('flood')}<span><b>${HB.DISTRICTS[g.flood].name}</b> is underwater</span></span>` : ''); };
  U.sync = () => {
    const g = G(); view.c = g.players.map(p => p.coins); view.p = g.players.map(p => p.pearls); view.n = g.players.map(p => p.noise); view.turn = g.phase === 'hands' || g.phase === 'over' ? -1 : g.turn; paint();
    $('#hrt').textContent = g.lastHour ? 'Last hour!' : g.hour >= g.hours ? 'Final hour' : `Hour ${Math.max(1, g.hour)} of ${g.hours}`; $('.dots').innerHTML = Array.from({ length: g.hours }, (_, i) => `<i class="${i + 1 < g.hour ? 'd' : i + 1 === g.hour ? 'n' : ''}"></i>`).join('');
    const n = g.phase === 'hands' ? null : HB.nextEvent(g); $('.nx').innerHTML = n ? `then ${ic(n)} ${HB.EVENTS[n].name}` : g.phase === 'hands' ? '' : 'then sunrise';
    U.chips();
    $('#goals').innerHTML = `<h3>One bonus pearl each at sunrise</h3>` + g.awards.map(k => { const w = g.hour > 1 || g.turn ? HB.awardNow(g, k) : []; return `<div>${ic({ landlord: 'stall', hush: 'quiet', patron: 'glim', caver: 'hollow', brawler: 'scuffle', lucky: 'trophy', walker: 'foot' }[k])}<span><b>${HB.AWARDS[k].name}</b><small>${HB.AWARDS[k].text}</small></span><span class="ld">${w.length <= 3 ? w.map(i => U.face(i)).join('') : ''}</span></div>`; }).join('');
  };
  U.log = h => { const l = $('#log'); l.insertAdjacentHTML('beforeend', `<div>${h}</div>`); while (l.children.length > 14) l.firstChild.remove(); };

  // Tell the 3D view which part of the window is free for the board.
  const layout = U.layout = () => { const w = innerWidth, h = innerHeight, rem = parseFloat(getComputedStyle(document.documentElement).fontSize); if ($('#hud').hidden) S.frame(0, 0, w, h); else if (w / h <= 1.2) S.frame(0, 20 * rem, w, h * .62); else S.frame(37.5 * rem, 11 * rem, w - 47 * rem, h - 2.5 * rem); };
  addEventListener('resize', () => setTimeout(layout, 0));

  // ---------- action panel ----------
  let answer = null;
  // When there is a lot to choose from, give the panel the whole side, and then two columns.
  const fit = () => { const p = $('#panel'), s = $('#side'); p.classList.remove('used'); const over = () => p.lastElementChild && p.lastElementChild.getBoundingClientRect().bottom > p.getBoundingClientRect().bottom - 6; s.className = ''; p.scrollTop = 0; for (const c of ['full', 'tight', 'scroll']) { if (!over()) break; s.classList.add(c); } };
  U.ask = (html, o = {}) => new Promise(res => {
    const p = $('#panel'); p.innerHTML = html; p.dataset.ask = 1; fit();
    answer = v => { if (!answer) return; answer = null; delete p.dataset.ask; p.classList.add('used'); HB.audio.sfx('click'); if (o.done) o.done(); res(v); };
    p.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { if (!b.disabled && answer) answer(b.dataset.v); }; if (o.hover) { b.onpointerenter = () => o.hover(b.dataset.v, true); b.onpointerleave = () => o.hover(b.dataset.v, false); } });
  });
  U.answer = v => answer && answer(v);
  U.asking = () => !!answer;
  U.who = (i, title, sub) => `<div class="who">${U.face(i)}<div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
  U.say = (i, title, sub) => { if (answer) return; $('#panel').innerHTML = U.who(i, title, sub); fit(); };
  U.note = (title, sub) => { if (answer) return; $('#panel').innerHTML = `<h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}`; fit(); };
  U.think = (i, what) => { if (answer) return; $('#panel').innerHTML = U.who(i, U.name(i), '') + `<div class="think">${what || 'is thinking'}<i></i><i></i><i></i></div>`; fit(); };
  U.btn = (v, label, small, cls = '', dis) => `<button class="btn ${cls}" data-v="${v}" ${dis ? 'disabled' : ''}><span>${label}${small ? `<small>${small}</small>` : ''}</span></button>`;

  // ---------- labels pinned to the board ----------
  let tags = [], topY = 0; const tb = $('#tags');
  U.tags = (list, small) => { tb.classList.toggle('few', !!small); topY = $('#hud').hidden ? 0 : $('#top').getBoundingClientRect().bottom; tags.forEach(t => t.e.remove()); tags = list.map(o => { const e = U.el(`<button class="tg ${o.bad ? 'bad' : ''}" style="--k:${o.color}" tabindex="-1">${ic(o.icon)}<span>${o.text}</span></button>`); tb.append(e); if (o.click) { e.onclick = o.click; e.onpointerenter = () => o.over(true); e.onpointerleave = () => o.over(false); } else e.style.pointerEvents = 'none'; return { e, node: o.node, up: o.up || 0, id: o.id }; }); place(); };
  U.tagHover = (id, on) => tags.forEach(t => t.e.classList.toggle('hv', on && t.id === id));
  const place = () => { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), box = [], wide = innerWidth / innerHeight > 1.2, lo = (wide ? 37 : 1) * rem, hi = innerWidth - (wide ? 47.5 : 1) * rem;
    for (const t of tags) { const q = S.tiles[t.node].pos.clone(); q.y += 1.2; const [x, y] = S.screen(q); t.x = x; t.y = y; t.w = t.w || t.e.offsetWidth; t.h = t.h || t.e.offsetHeight; }
    for (const t of tags.slice().sort((a, b) => a.y - b.y)) { let x = t.x - t.w / 2, y = Math.min(innerHeight - t.h - 10 * rem, Math.max(topY + rem, t.y - t.h - 1.6 * rem)); x = Math.max(lo, Math.min(hi - t.w, x)); for (let k = 0; k < 8; k++) { const hit = box.find(b => x < b[0] + b[2] + 6 && b[0] < x + t.w + 6 && y < b[1] + b[3] + 6 && b[1] < y + t.h + 6); if (!hit) break; y = hit[1] + hit[3] + 1.2 * rem; } box.push([x, y, t.w, t.h]); t.e.style.transform = `translate(${x}px,${y}px)`; } };
  S.onFrame = () => { if (tags.length) place(); };
  U.pop = (pos, text, cls = '') => { if (S.instant) return; const [x, y] = S.screen(pos), e = U.el(`<div class="pop ${cls}">${text}</div>`); tb.append(e); e.style.left = x + (Math.random() - .5) * 30 + 'px'; e.style.top = y - 50 + 'px'; e.style.translate = '-50% 0'; setTimeout(() => e.remove(), 1500); };

  // point at any stall to see what it earns
  const tip = U.el('<div class="tip" hidden></div>'); tb.append(tip); let tipOn = -1;
  const showTip = (x, y) => { const i = S.pick(x, y); if (i === tipOn) return; tipOn = i; if (i < 0 || !G() || tags.length) { tip.hidden = true; return; } const n = HB.NODES[i], g = G(), INFO = { gate: `Collect ${HB.RULES.gatePay} glim whenever you pass.`, curio: 'Draw a curio card.', geyser: 'Get launched to the Gate, the Summit or the Moth.', hollow: 'Push your luck in the caves.', crab: `Pay ${HB.RULES.crab} glim, or argue and make ${HB.RULES.crabNoise} noise.`, lullaby: 'Drop all of your noise. If you have none, take 5 glim.', summit: 'Take the Keeper’s Hat.' };
    if (n.type === 'stall') { const d = HB.DISTRICTS[n.d], s = g.stalls[i]; tip.innerHTML = `<h3 style="color:${HB.models.shade(d.color, .6)}">${n.name}</h3><div>${d.name}, bell number ${n.num}. ${s ? `Owned by <b>${U.name(s.owner)}</b>.` : `For sale at ${glim(HB.buyCost(g, i))}.`}</div><table><tr><th></th><th>Bell</th><th>Toll</th></tr>${[1, 2, 3].map(l => `<tr class="${s && s.level === l ? 'me' : ''}"><th>Level ${l}</th><td>${d.pay[l - 1]}</td><td>${d.toll[l - 1]}</td></tr>`).join('')}</table>`; } else tip.innerHTML = `<h3>${n.name}</h3><div>${INFO[n.type]}</div>`;
    tip.hidden = false; const r = parseFloat(getComputedStyle(document.documentElement).fontSize); tip.style.transform = `translate(${Math.min(innerWidth - 36 * r, x + 24)}px,${Math.min(innerHeight - 26 * r, y + 16)}px)`; };
  let tipT = 0; $('#cv').addEventListener('pointermove', e => { if (e.timeStamp - tipT < 60) return; tipT = e.timeStamp; if (!$('#hud').hidden) showTip(e.clientX, e.clientY); }); $('#cv').addEventListener('pointerleave', () => { tip.hidden = true; tipOn = -1; });
  $('#cv').addEventListener('click', e => { const i = S.pick(e.clientX, e.clientY); if (i >= 0 && U.onTile) U.onTile(i); });

  // ---------- announcements ----------
  let skip = null;
  U.flash = async (html, ms = 1800, cls = '', style = '') => { const f = $('#flash'); f.innerHTML = `<div class="fl ${cls}" style="${style}">${html}</div>`; const e = f.firstChild; await Promise.race([S.wait(ms), new Promise(r => { skip = r; e.onclick = r; })]); skip = null; e.classList.add('out'); setTimeout(() => e.remove(), S.instant ? 0 : 220); };
  U.skip = () => { if (skip) { skip(); return true; } return false; };

  // ---------- keyboard ----------
  addEventListener('keydown', e => {
    if (e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey) return; const root = $('#stage').lastElementChild || (answer ? $('#panel') : null);
    if (e.key === 'f' || e.key === 'F') { U.full(); return; }
    if (e.key === 'Escape' && $('#stage .x')) { $('#stage .x').click(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { if (document.activeElement && document.activeElement.matches('button:not(.tg)') && document.activeElement !== document.body && root && root.contains(document.activeElement)) return; e.preventDefault(); if (!$('#stage').children.length && U.skip()) return; const b = root && (root.querySelector('.btn.go:not([disabled])')); if (b) b.click(); return; }
    if (/^[1-9]$/.test(e.key) && root && root.id === 'panel') { const b = root.querySelectorAll('[data-v]:not([disabled])')[+e.key - 1]; if (b) b.click(); }
  });
  U.full = () => { const d = document; try { d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen().catch(() => { }); } catch (e) { /* not allowed here */ } };

  U.stage = html => { const e = U.el(html); $('#stage').append(e); return e; };
})();
