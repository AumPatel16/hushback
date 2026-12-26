/* Hushback: board data. The board is a turtle's shell seen from above.
   Nodes 0-23 are the rim (0 = Tail Gate, clockwise). 24-32 are the roads over the top. */
(function (G) {
  const HB = G.HB = G.HB || {};

  HB.DISTRICTS = [
    { name: 'Lantern Row',   cost: 6,  pay: [2, 5, 9],  toll: [4, 9, 16],  color: '#f2a541', rim: true },
    { name: 'Kettle Street', cost: 6,  pay: [2, 5, 9],  toll: [4, 9, 16],  color: '#e4604e', rim: true },
    { name: 'Moss Gardens',  cost: 8,  pay: [3, 6, 11], toll: [5, 11, 20], color: '#7fb24a', rim: true },
    { name: 'Snail Yard',    cost: 8,  pay: [3, 6, 11], toll: [5, 11, 20], color: '#4fa9c9', rim: true },
    { name: 'High Steps',    cost: 10, pay: [4, 8, 14], toll: [6, 14, 25], color: '#a77bd6', rim: false },
    { name: 'Bell Court',    cost: 10, pay: [4, 8, 14], toll: [6, 14, 25], color: '#e87fae', rim: false }
  ];

  const N = HB.NODES = [];
  const stall = (d, num, name) => ({ type: 'stall', d, num, name });
  const sp = (type, name) => ({ type, name });
  const list = [
    sp('gate', 'Tail Gate'),
    stall(0, 1, 'Wick & Wax'), sp('curio', 'Curio Cart'), stall(0, 3, 'Glowworm Jars'), sp('geyser', 'Blowhole'), stall(0, 5, 'Paper Moons'),
    sp('hollow', 'West Hollow'),
    stall(1, 2, 'Nettle Tea'), sp('crab', 'Customs Crab'), stall(1, 4, 'Onion Pies'), sp('curio', 'Curio Cart'), stall(1, 6, 'Hot Chestnuts'),
    sp('lullaby', 'Lullaby Stone'),
    stall(2, 3, 'Mushroom Hats'), sp('curio', 'Curio Cart'), stall(2, 6, 'Fern & Jam'), sp('geyser', 'Blowhole'), stall(2, 1, 'Pocket Ponds'),
    sp('hollow', 'East Hollow'),
    stall(3, 5, 'Snail Saddles'), sp('crab', 'Customs Crab'), stall(3, 2, 'Shell Polish'), sp('curio', 'Curio Cart'), stall(3, 4, 'Slow Post'),
    /* 24 */ stall(4, 6, 'Bottled Wind'), stall(4, 1, 'Star Maps'),
    /* 26 */ sp('curio', 'Curio Cart'), stall(4, 4, 'Cloud Umbrellas'),
    /* 28 */ sp('summit', 'The Summit'),
    /* 29 */ stall(5, 2, 'Moth Silk'), stall(5, 5, 'Velvet Clocks'),
    /* 31 */ stall(5, 3, 'Hushed Bells'), sp('geyser', 'Blowhole')
  ];
  list.forEach((o, i) => { o.id = i; N.push(o); });

  const nx = HB.NEXT = N.map(() => []);
  for (let i = 0; i < 24; i++) nx[i].push((i + 1) % 24);
  const road = (...r) => { for (let i = 0; i + 1 < r.length; i++) nx[r[i]].push(r[i + 1]); };
  road(6, 24, 25, 28); road(12, 26, 27, 28); road(28, 29, 30, 18); road(28, 31, 32, 0);
  const pv = HB.PREV = N.map(() => []);
  nx.forEach((l, i) => l.forEach(j => pv[j].push(i)));

  // Shell-space coordinates: x right, y toward the head, unit disc.
  HB.POS = N.map((_, i) => {
    if (i < 24) { const t = -Math.PI / 2 - i * Math.PI / 12; return [Math.cos(t), Math.sin(t)]; }
    const m = { 24: [-.70, 0], 25: [-.38, 0], 26: [0, .70], 27: [0, .38], 28: [0, 0], 29: [.38, 0], 30: [.70, 0], 31: [0, -.38], 32: [0, -.70] };
    return m[i];
  });

  HB.SUMMIT = 28; HB.GATE = 0;
  HB.STALLS = N.filter(n => n.type === 'stall').map(n => n.id);

  HB.CHARS = [
    { id: 'pip',     name: 'Pip',     kind: 'mouse',  power: 'Featherfoot',    text: 'Your stomps make 1 less noise.' },
    { id: 'bruna',   name: 'Bruna',   kind: 'badger', power: 'Master builder', text: 'Stalls and upgrades cost you 3 less.' },
    { id: 'rook',    name: 'Rook',    kind: 'raven',  power: 'Light fingers',  text: 'Start with a curio. Curio Carts give you 2, not 1.' },
    { id: 'fennel',  name: 'Fennel',  kind: 'fox',    power: 'Smooth talker',  text: 'The Pale Moth charges you 4 less for a pearl.' },
    { id: 'otto',    name: 'Otto',    kind: 'otter',  power: 'Deep lungs',     text: 'If the Hollow caves in, you keep the glim and make no noise.' },
    { id: 'juniper', name: 'Juniper', kind: 'hare',   power: 'Long legs',      text: 'When you stomp, you may go 1 step further.' },
    { id: 'olive',   name: 'Olive',   kind: 'frog',   power: 'Good for trade', text: 'Your stalls earn 1 extra at every bell.' },
    { id: 'saffron', name: 'Saffron', kind: 'cat',    power: 'Scrapper',       text: 'Add 1 in scuffles, and win 7 glim, not 5.' }
  ];
  HB.COLORS = ['#ff6b5e', '#ffc145', '#5fd38d', '#4cc3ff', '#b18cff', '#ff8fcf', '#f4f1e6', '#ff9a4d'];

  HB.CURIOS = {
    boots:    { name: 'Feather Boots',   text: 'This turn, your stomp makes no noise.', w: 3 },
    loaded:   { name: 'Loaded Die',      text: 'Choose what one of your dice will show.', w: 3 },
    whistle:  { name: 'Swap Whistle',    text: 'Swap places with any player.', w: 2 },
    fingers:  { name: 'Sticky Fingers',  text: 'Steal 6 glim from any player.', w: 3 },
    goat:     { name: 'Scapegoat',       text: 'Hand up to 3 of your noise to any player.', w: 3 },
    cake:     { name: 'Honey Cake',      text: 'Feed Hushback. All of your noise is gone.', w: 2 },
    lamp:     { name: 'Moth Lamp',       text: 'Call the Moth to the space 3 steps ahead of you.', w: 2 },
    umbrella: { name: 'Umbrella',        text: 'Keep it. The next toll or fine you owe is cancelled.', w: 3, passive: true },
    deed:     { name: 'Crooked Deed',    text: 'Force a player to sell you a level 1 stall at cost.', w: 2 },
    espresso: { name: 'Double Espresso', text: 'Take another turn after this one.', w: 2 },
    cracker:  { name: 'Firecracker',     text: 'Throw it at a player. They get 3 noise.', w: 3 },
    hammer:   { name: 'Velvet Hammer',   text: 'Raise any one of your stalls a level, free and silent.', w: 2 },
    hook:     { name: 'Hat Hook',        text: 'Steal the Keeper’s Hat from wherever it is.', w: 2 }
  };

  HB.OMENS = {
    backwards: { name: 'Backwards Tide', text: 'Everyone now walks the other way round.' },
    greedy:    { name: 'Greedy Night',   text: 'All tolls are doubled.' },
    golden:    { name: 'Golden Bells',   text: 'Every stall earns 2 extra when the bell rings.' },
    light:     { name: 'Light Sleeper',  text: 'Every stomp makes 1 extra noise.' },
    moons:     { name: 'Two Moons',      text: 'Pearls cost 5 less.' },
    rowdy:     { name: 'Rowdy Streets',  text: 'Scuffles win double the glim.' },
    builders:  { name: 'Builders’ Moon', text: 'Stalls and upgrades cost 3 less.' },
    curious:   { name: 'Curious Winds',  text: 'Everyone draws a curio at the start of each hour.' }
  };

  HB.EVENTS = {
    derby:   { name: 'The Snail Derby',   short: 'Bet on a snail',        min: 0, max: 5 },
    auction: { name: 'The Hush Auction',  short: 'Silent finger auction', min: 0, max: 10 },
    dive:    { name: 'The Long Dive',     short: 'How deep do you dare?', min: 0, max: 5 },
    grab:    { name: 'Share or Grab',     short: 'Open hand or fist',     min: 0, max: 1 },
    trial:   { name: 'The Town Trial',    short: 'Point at the guilty',   point: true },
    toast:   { name: 'The Lantern Toast', short: 'Point at a friend',     point: true }
  };

  HB.AWARDS = {
    landlord: { name: 'Biggest Landlord',  text: 'Most stall levels at sunrise' },
    hush:     { name: 'Softest Feet',      text: 'Least noise made all night' },
    patron:   { name: 'Best Customer',     text: 'Most glim paid in tolls' },
    caver:    { name: 'Deepest Pockets',   text: 'Most glim brought up from the Hollow and the Dive' },
    brawler:  { name: 'Top Scrapper',      text: 'Most scuffles won' },
    lucky:    { name: 'Life of the Party', text: 'Most glim won in the hourly events' },
    walker:   { name: 'Sorest Feet',       text: 'Most spaces walked' }
  };

  HB.SNAILS = ['Lightning Lou', 'Gary Baldi', 'Slime Minister', 'Shellvis', 'Escar-Go'];
})(typeof globalThis !== 'undefined' ? globalThis : this);
