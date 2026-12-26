/* Hushback: plays the how-to-play video (media/how-to-play.mp4) over the game. tools/film.py makes the video. */
(function () {
  const HB = window.HB, S = HB.scene, U = HB.ui, A = HB.audio;
  // Resolves when the video ends or is closed. The game underneath waits, and its music stops.
  HB.video = (label = 'Close') => new Promise(res => {
    const ov = U.stage(`<div class="ov video"><video src="media/how-to-play.mp4" controls playsinline preload="auto" aria-label="How to play Hushback"></video><div class="bad" hidden><h2>The video didn’t load</h2><p>Check the internet connection, or read the written rules instead.</p><div class="acts"><button class="btn go" id="vr">Try again</button><button class="btn plain" id="vn">${label}</button></div></div><button class="btn plain x">${label}</button></div>`);
    const v = ov.querySelector('video'), bad = ov.querySelector('.bad'), was = S.paused; let done = false; S.paused = true; A.duck(true);
    const end = () => { if (done) return; done = true; removeEventListener('keydown', key, true); v.pause(); v.removeAttribute('src'); v.load(); ov.remove(); S.paused = was; A.duck(false); res(); };
    const play = () => { const p = v.play(); if (p) p.catch(() => { /* the browser wants a click first: its own play button is on the screen */ }); };
    const key = e => { if (e.key === ' ' && e.target !== v) { e.preventDefault(); e.stopPropagation(); if (v.paused) play(); else v.pause(); } };
    addEventListener('keydown', key, true); v.onended = end; v.onerror = () => { if (!done) { bad.hidden = false; v.hidden = true; } };
    ov.querySelector('.x').onclick = ov.querySelector('#vn').onclick = end; ov.querySelector('#vr').onclick = () => { bad.hidden = true; v.hidden = false; v.load(); play(); }; play();
  });
})();
