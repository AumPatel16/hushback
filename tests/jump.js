/* Development helper: jump the real screens to a moment you want to look at.
     await import('./tests/jump.js'); jump('delve', { players: 6, seed: 3 })                                             */
window.jump = (phase, { players = 6, seed = 1, when = () => true, bots = [], length = 'standard' } = {}) => {
  const HB = window.HB; for (let k = 0; k < 400; k++) {
    const g = HB.newGame({ seed: seed + k * 101, length, players: Array.from({ length: players }, (_, i) => ({ name: HB.CHARS[i].name, char: i, color: i, bot: true })) });
    for (let c = 0; c < 700 && g.phase !== 'over'; c++) { if (g.phase === phase && when(g)) { g.players.forEach((p, i) => { p.bot = bots.includes(i); }); document.querySelector('#stage').innerHTML = ''; HB.loop(g); return `game ${k}, hour ${g.hour}, player ${g.turn}`; } HB.step(g, HB.bot.act(g) || { t: 'hands', v: g.players.map((_, i) => HB.bot.hand(g, i)) }); }
  } return 'not found';
};
