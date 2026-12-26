/* Hushback: every sound is synthesised here with Web Audio. No audio files. */
(function () {
  const HB = window.HB; let C = null, master, mus, sfx, verb, tension = 0, playing = false, next = 0, beat = 0, noiseBuf;
  const A = HB.audio = { music: true, sound: true, voice: true };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  A.start = () => {
    if (C) { if (C.state === 'suspended') C.resume(); return; }
    const X = window.AudioContext || window.webkitAudioContext; if (!X) return;
    C = new X(); master = C.createDynamicsCompressor(); master.connect(C.destination);
    mus = C.createGain(); sfx = C.createGain(); mus.gain.value = A.music ? .30 : 0; sfx.gain.value = A.sound ? .6 : 0;
    verb = C.createConvolver(); const len = C.sampleRate * 2.2, b = C.createBuffer(2, len, C.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); } verb.buffer = b;
    const wet = C.createGain(); wet.gain.value = .32; mus.connect(master); sfx.connect(master); mus.connect(verb); sfx.connect(verb); verb.connect(wet); wet.connect(master);
    noiseBuf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = C.currentTime + .1; setInterval(schedule, 90);
  };
  A.set = (k, on) => { A[k] = on; if (!C) return; if (k === 'music') mus.gain.setTargetAtTime(on ? .30 : 0, C.currentTime, .1); if (k === 'sound') sfx.gain.setTargetAtTime(on ? .6 : 0, C.currentTime, .05); };
  A.tension = t => { tension = t; };
  A.play = on => { playing = on; if (C) next = Math.max(next, C.currentTime + .05); };

  const tone = (o, t, f, dur, vol, type, to, out) => { const g = C.createGain(), s = C.createOscillator(); s.type = type || 'sine'; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (o || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(g); g.connect(out || sfx); s.start(t); s.stop(t + dur + .05); };
  const hiss = (t, dur, vol, f, q, to, type, out) => { const s = C.createBufferSource(), g = C.createGain(), b = C.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true; b.type = type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); b.Q.value = q || 1; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(out || sfx); s.start(t, Math.random()); s.stop(t + dur + .05); };
  const pluck = (t, m, v, out) => { tone(.004, t, hz(m), .9, v, 'sine', 0, out); tone(.002, t, hz(m) * 3.01, .16, v * .35, 'sine', 0, out); tone(.002, t, hz(m) * 6.2, .05, v * .18, 'triangle', 0, out); };
  const bell = (t, m, v, d) => { for (const [r, a, k] of [[1, 1, 1], [2.0, .6, .8], [2.76, .45, .6], [5.4, .25, .3]]) tone(.003, t, hz(m) * r, (d || 1.6) * k, v * a, 'sine'); };

  // Music: a sleepy thumb-piano waltz in D dorian that grows a heartbeat as Hushback stirs.
  const chords = [[50, 57, 62, 65, 69, 72], [48, 55, 60, 64, 67, 72], [46, 53, 58, 62, 65, 69], [48, 55, 60, 64, 67, 71], [50, 57, 62, 65, 69, 74], [43, 55, 59, 62, 65, 71], [46, 53, 58, 62, 65, 69], [45, 52, 57, 61, 64, 69]];
  let mel = 4;
  const schedule = () => {
    if (!C || C.state !== 'running') return; if (!playing || !A.music) { next = Math.max(next, C.currentTime + .05); return; }
    while (next < C.currentTime + .3) {
      const step = beat % 6, bar = Math.floor(beat / 6), ch = chords[bar % 8], t = next + (step % 2 ? .015 : 0);
      if (step === 0) { tone(.02, t, hz(ch[0] - 12), 1.5, .5, 'triangle', 0, mus); for (const m of ch.slice(1, 4)) tone(.5, t, hz(m), 2.3, .055, 'sawtooth' === '' ? 'sine' : 'triangle', 0, mus); }
      if (step === 2 || step === 4) pluck(t, ch[2 + (step === 4 ? 1 : 0)], .14, mus);
      if (Math.random() < (bar % 4 === 3 ? .35 : .62)) { mel = Math.max(2, Math.min(5, mel + [-1, 0, 1, 1, -1][Math.floor(Math.random() * 5)])); pluck(t, ch[mel] + 12, .22 + Math.random() * .08, mus); }
      if (step % 2 === 0) hiss(t, .05, .05, 7000, 1, 0, 'highpass', mus);
      if (tension > .45 && (step === 0 || step === 1)) tone(.005, t, 62, .25, .6 * (tension - .3), 'sine', 40, mus);
      if (tension > .75 && step === 3) for (const m of [ch[0] + 13, ch[0] + 12]) tone(.2, t, hz(m), .7, .05, 'sawtooth', 0, mus);
      next += .27 - tension * .05; beat++;
    }
  };

  const S = {
    click: t => tone(.002, t, 520, .07, .2, 'triangle', 700),
    hop: (t, k) => { tone(.004, t, hz(62 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][k % 13]), .14, .28, 'triangle'); hiss(t, .05, .12, 900, 1); },
    dice: t => { for (let i = 0; i < 9; i++) hiss(t + i * .055 + Math.random() * .02, .04, .5 * (1 - i / 14), 1800 + Math.random() * 1500, 5); },
    land: t => { hiss(t, .09, .6, 700, 2); tone(.003, t, 160, .12, .4, 'sine', 90); },
    coin: (t, k) => { const m = 84 + (k || 0) % 5; tone(.002, t, hz(m), .09, .2, 'square'); tone(.002, t + .07, hz(m + 5), .28, .18, 'square'); },
    pay: t => { tone(.004, t, 330, .16, .25, 'triangle', 280); tone(.004, t + .13, 260, .3, .25, 'triangle', 170); },
    bell: t => { bell(t, 74, .32); bell(t + .32, 78, .26); },
    stomp: t => { for (const d of [0, .26]) { tone(.004, t + d, 110, .32, 1, 'sine', 36); hiss(t + d, .16, .7, 240, 1, 90, 'lowpass'); } },
    build: t => { for (const d of [0, .14, .28]) { hiss(t + d, .05, .6, 1400, 4); tone(.002, t + d, 420, .06, .25, 'square', 300); } for (const [i, m] of [69, 73, 76, 81].entries()) pluck(t + .42 + i * .05, m, .25); },
    pearl: t => [74, 78, 81, 86, 90, 93, 98].forEach((m, i) => bell(t + i * .075, m, .16, 1.4)),
    moth: t => { hiss(t, .9, .12, 2400, 3, 5200); [86, 93, 90].forEach((m, i) => tone(.05, t + i * .12, hz(m), .7, .09)); },
    card: t => { hiss(t, .12, .3, 3000, 1, 6000); pluck(t + .08, 81, .25); pluck(t + .16, 88, .2); },
    whoosh: t => hiss(t, .5, .4, 400, 1.5, 3200),
    geyser: t => { hiss(t, 1.4, .8, 500, .7, 5200); tone(.05, t, 180, 1.2, .3, 'sine', 900); },
    bad: t => { tone(.01, t, 220, .3, .3, 'sawtooth', 170); tone(.01, t + .2, 175, .5, .3, 'sawtooth', 110); },
    crack: t => { hiss(t, .1, .9, 2600, 1.5); hiss(t + .06, .2, .5, 900, 1); tone(.002, t, 190, .2, .5, 'square', 60); },
    collapse: t => { hiss(t, 1.5, 1, 300, .6, 60, 'lowpass'); for (let i = 0; i < 8; i++) hiss(t + Math.random() * .9, .12, .6, 300 + Math.random() * 900, 2); tone(.01, t, 90, 1.2, .8, 'sine', 30); },
    gem: (t, k) => { pluck(t, 76 + (k || 0) * 2, .35); pluck(t + .07, 83 + (k || 0) * 2, .25); },
    hit: t => { hiss(t, .08, .8, 500, 1); tone(.002, t, 240, .12, .5, 'square', 80); },
    hat: t => [67, 71, 74, 79].forEach((m, i) => pluck(t + i * .08, m, .32)),
    gong: t => { bell(t, 50, .5, 3); bell(t + .02, 57, .25, 2.5); },
    tick: t => { tone(.002, t, hz(76), .12, .35, 'triangle'); },
    show: t => { [69, 73, 76, 81].forEach(m => tone(.01, t, hz(m), .6, .18, 'triangle')); hiss(t, .4, .2, 5000, 1, 9000); },
    wake: t => { tone(.3, t, 48, 2.8, 1, 'sawtooth', 70); tone(.3, t + .1, 72, 2.4, .6, 'sawtooth', 44); hiss(t, 2.8, .9, 180, .8, 520, 'lowpass'); hiss(t + 1.1, 1.8, .7, 700, .5, 3500); },
    splash: t => { hiss(t, 1.3, .8, 1200, .5, 300); hiss(t + .1, .9, .4, 5000, 1, 1500); },
    drum: (t, k) => { for (let i = 0; i < (k || 10); i++) tone(.002, t + i * .07, 150 + (i % 2) * 20, .1, .2 + i * .02, 'triangle', 90); },
    cheer: t => { for (let i = 0; i < 14; i++) hiss(t + Math.random() * .8, .4, .08, 900 + Math.random() * 1800, 2); [74, 78, 81, 86].forEach((m, i) => pluck(t + i * .06, m, .3)); },
    win: t => { const n = [62, 66, 69, 74, 69, 74, 78, 81, 86]; n.forEach((m, i) => { pluck(t + i * .15, m, .4); bell(t + i * .15, m + 12, .1, 1.5); }); [50, 57, 62, 66, 69].forEach(m => tone(.2, t + 1.35, hz(m), 3, .14, 'triangle')); }
  };
  A.sfx = (n, k) => { if (!C || !A.sound || C.state !== 'running' || !S[n]) return; try { S[n](C.currentTime + .005, k); } catch (e) { /* a sound must never stop the game */ } };

  // Narration with the browser's own voice.
  const syn = window.speechSynthesis; let voice = null;
  const choose = () => { if (!syn) return; const v = syn.getVoices().filter(x => /^en/i.test(x.lang)); const like = [/natural/i, /google uk english female/i, /google us english/i, /samantha|serena|daniel|karen|moira/i, /premium|enhanced/i]; for (const r of like) { voice = v.find(x => r.test(x.name)); if (voice) return; } voice = v.find(x => x.default) || v[0] || null; };
  if (syn) { choose(); try { syn.addEventListener('voiceschanged', choose); } catch (e) { syn.onvoiceschanged = choose; } }
  A.canSpeak = () => !!(syn && syn.getVoices().length);
  A.speak = txt => new Promise(res => {
    if (!syn || !A.voice || !syn.getVoices().length) return res(false);
    const u = new SpeechSynthesisUtterance(txt); if (voice) u.voice = voice; u.rate = 1.02; u.pitch = 1; let done = false; const end = () => { if (!done) { done = true; res(true); } };
    let began = false; u.onstart = () => { began = true; }; u.onend = end; u.onerror = end; A._u = u; syn.cancel(); syn.speak(u); setTimeout(() => { if (!began) end(); }, 1200); setTimeout(end, 1500 + txt.length * 95); // some browsers never report the end
  });
  A.hush = () => { if (syn) syn.cancel(); };
  A.pauseVoice = p => { if (syn) p ? syn.pause() : syn.resume(); };
})();
