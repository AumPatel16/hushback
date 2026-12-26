/* Plays Hushback through its real screens by pressing buttons at random, looking for errors, dead ends, and buttons
   nobody could reach. Open the game, then in the browser console:
     await import('./tests/monkey.js'); await monkey({ games: 5, players: 6 })                                          */
window.monkey = async ({ games = 1, players = 6, bots = 1, length = 'short', instant = true, speed = 12, meddle = .02, limit = 50 } = {}) => {
  const HB = window.HB, S = HB.scene, $ = q => document.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], pick = a => a[Math.floor(Math.random() * a.length)];
  const out = { games: 0, clicks: 0, screens: {}, problems: [], covered: {}, longest: 0 }, t0 = performance.now(); window.monkeyOut = out;
  const note = m => { if (out.problems.length < 30 && !out.problems.includes(m)) out.problems.push(m); };
  const onErr = e => note('error: ' + (e.message || (e.reason && e.reason.stack) || e.reason)), ce = console.error; console.error = (...a) => { note('console: ' + a.map(x => x && x.stack || x).join(' ')); ce(...a); };
  addEventListener('error', onErr); addEventListener('unhandledrejection', onErr);
  const nap = ms => new Promise(r => setTimeout(r, ms)), reach = (b, what) => {
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, e = document.elementFromPoint(x, y); if (!r.width) return;
    const ok = e && (e === b || b.contains(e)); if (!ok && !b.closest('.card')) out.covered[what] = `${Math.round(x)},${Math.round(y)} of ${innerWidth}x${innerHeight}, under ${e ? (e.id || e.className || e.tagName) : 'nothing'}`; };
  const start = () => { const l = HB.CHARS.map((c, i) => i).sort(() => Math.random() - .5).slice(0, players); $('#stage').innerHTML = ''; HB.debug.begin(l.map((c, k) => ({ name: HB.CHARS[c].name, char: c, color: c, bot: k < bots })), length, false); };
  const music = [HB.audio.music, HB.audio.sound, HB.audio.voice]; S.instant = instant; start(); let sig = '', since = performance.now();
  while (out.games < games && performance.now() - t0 < limit * 1000) {
    await nap(instant ? 0 : 1); S.speed = instant ? 50 : 1; if (!instant) for (let k = 0; k < speed; k++) { S.step(.05); await null; } const ov = $$('#stage .ov').pop(), g = HB.game;
    const now = [g.phase, g.hour, g.turn, JSON.stringify(g.players.map(p => [p.coins, p.pos])), ov ? ov.innerHTML.length : 0, $('#panel').innerHTML.length, out.clicks].join(); if (now !== sig) { sig = now; since = performance.now(); } else { out.longest = Math.max(out.longest, performance.now() - since); if (performance.now() - since > 12000) { note(`stuck: phase ${g.phase}, panel "${$('#panel').innerText.slice(0, 80)}", stage "${ov ? ov.innerText.slice(0, 80) : ''}"`); break; } }
    const txt = $('#panel').innerText + (ov ? ov.innerText : '') + $('#players').innerText + $('#top').innerText + $('#goals').innerText; if (/undefined|NaN|\[object|null/.test(txt)) note('bad text: ' + txt.match(/.{0,40}(undefined|NaN|\[object|null).{0,40}/)[0]);
    let l, what; if (ov) { what = (ov.querySelector('h2') || { innerText: ov.className }).innerText.slice(0, 26); l = $$('button', ov).filter(b => !b.disabled && getComputedStyle(b).visibility !== 'hidden'); const ok = l.find(b => b.id === 'ok'); if (ok && Math.random() < .5) l = [ok]; }
    else if ($('#panel').dataset.ask) { what = g.phase + ':' + (($('#panel h2') || {}).innerText || '').replace(/^\w+, you/, 'you'); l = $$('#panel [data-v]').filter(b => !b.disabled); const roll = l.find(b => b.dataset.v === 'roll'); if (g.phase === 'start' && $('#panel h2').innerText.includes('up') && !roll) note('no roll button'); if (g.phase === 'choose' && Math.random() < .3) { const t = $$('#tags .tg'); if (t.length) { l = t; what = 'label'; } }
      const c = $$('.pc').map(e => +e.querySelector('.gl span').textContent); g.players.forEach((p, i) => { if (c[i] !== p.coins) note(`scoreboard shows ${c[i]} for ${p.name}, rules say ${p.coins}`); }); }
    if (!l || !l.length) continue;
    if (Math.random() < meddle && !ov) { l = $$('#tools button').filter(b => b.dataset.a !== 'full'); what = 'tools'; }
    const b = pick(l); if (b.id === 'again' || b.id === 'table') { out.games++; if (out.games < games) { b.closest('.ov').querySelector('#again').click(); } since = performance.now(); await nap(30); continue; }
    if (what === 'tools' && b.dataset.a === 'quit') { b.click(); await nap(5); $('#yes').click(); await nap(30); const r = $('#res'); if (!r) { note('no saved game to continue after quitting in phase ' + g.phase); start(); } else r.click(); out.screens['quit and continue'] = (out.screens['quit and continue'] || 0) + 1; await nap(10); continue; }
    reach(b, what); out.screens[what] = (out.screens[what] || 0) + 1; out.clicks++; b.click();
  }
  removeEventListener('error', onErr); removeEventListener('unhandledrejection', onErr); console.error = ce; S.instant = false; S.speed = 1; [HB.audio.music, HB.audio.sound, HB.audio.voice] = music; out.seconds = Math.round((performance.now() - t0) / 1000); return out;
};
