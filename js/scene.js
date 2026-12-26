/* Hushback: the 3D world. Knows how things look and move; knows nothing about the rules. */
(function () {
  const HB = window.HB, M = HB.models, S = HB.scene = {}, V = (x, y, z) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
  const RX = 10.6, RZ = 11.4, EDGE = 1.22, H = 3.7;
  let R, scene, cam, root, sea, sky, sun, hemi, clock = 0, low = false;
  const { part, mesh, bake, sph, cyl, cone, box, lathe, tor } = M;

  // ---------- time, tweens ----------
  const E = S.ease = { io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out: t => 1 - Math.pow(1 - t, 3), lin: t => t, back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2), bounce: t => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; } };
  const tw = new Set(); S.speed = 1; S.paused = false; S.instant = false;
  S.tween = (ms, fn, ease) => new Promise(res => { if (S.instant) { fn(1); return res(); } tw.add({ t: 0, d: Math.max(1, ms) / 1000, fn, ease: ease || E.io, res }); });
  S.wait = ms => S.tween(ms, () => { }, E.lin);
  const runTweens = dt => { for (const k of [...tw]) { k.t += dt; const p = Math.min(1, k.t / k.d); let ok = true; try { k.fn(k.ease(p)); } catch (e) { ok = false; console.error(e); } if (p >= 1 || !ok) { tw.delete(k); k.res(); } } };
  S.flush = () => { for (const k of [...tw]) { tw.delete(k); try { k.fn(1); } catch (e) { /* its game is gone */ } k.res(); } };

  // ---------- the shell ----------
  const surfY = r => H * Math.sqrt(Math.max(0, 1 - (r / EDGE) * (r / EDGE)));
  const onShell = (u, v, up = 0) => V(u * RX, surfY(Math.hypot(u, v)) + up, v * RZ);
  const normal = (u, v) => { const e = .01, a = onShell(u + e, v), b = onShell(u - e, v), c = onShell(u, v + e), d = onShell(u, v - e); return c.sub(d).cross(a.sub(b)).normalize(); };
  const uv = i => { const [x, y] = HB.POS[i]; return [-x, y]; };  // head points at the camera
  const T = S.tiles = [];

  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const tex = c => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };

  const shellTexture = () => canvas(2048, 2048, (g, W) => {
    const X = (u, v) => [(u / EDGE + 1) / 2 * W, (v / EDGE + 1) / 2 * W];
    const bg = g.createRadialGradient(W / 2, W / 2, 80, W / 2, W / 2, W / 2); bg.addColorStop(0, '#87a855'); bg.addColorStop(.55, '#6d9450'); bg.addColorStop(.8, '#587f4c'); bg.addColorStop(1, '#4b5a42'); g.fillStyle = bg; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 5200; i++) { const x = Math.random() * W, y = Math.random() * W, r = rand(5, 34); g.fillStyle = ['rgba(160,190,90,.10)', 'rgba(50,85,55,.10)', 'rgba(205,190,110,.07)', 'rgba(40,70,60,.09)'][i % 4]; g.beginPath(); g.ellipse(x, y, r, r * rand(.4, 1), Math.random() * 3, 0, 7); g.fill(); }
    // scutes: the plates of the shell
    const seam = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => { const q = X(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); };
    const lines = []; for (let i = 0; i < 24; i++) { const a = (i + .5) * Math.PI / 12; lines.push([[Math.cos(a) * .84, Math.sin(a) * .84], [Math.cos(a) * 1.22, Math.sin(a) * 1.22]]); }
    const ring = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.2832; ring.push([Math.cos(a) * .84, Math.sin(a) * .84]); } lines.push(ring);
    const vx = .27; for (const k of [-1, 1]) { const col = []; [-.8, -.5, -.18, .18, .5, .8].forEach((y, i) => col.push([k * (i % 2 ? vx + .07 : vx - .05), y])); lines.push(col); [-.5, -.18, .18, .5].forEach((y, i) => lines.push([[k * (vx + (i % 2 ? -.05 : .07)), y], [k * Math.sqrt(.84 * .84 - y * y * 1.1), y * 1.05]])); }
    [-.5, -.18, .18, .5].forEach((y, i) => lines.push([[-(vx + (i % 2 ? -.05 : .07)), y], [vx + (i % 2 ? -.05 : .07), y]]));
    for (const l of lines) { seam(l, 34, 'rgba(38,58,44,.38)'); seam(l, 14, 'rgba(28,42,38,.55)'); }
    // cobbled roads between spaces
    const road = (w, c, dash) => { g.lineCap = 'round'; g.setLineDash(dash || []); g.strokeStyle = c; g.lineWidth = w; HB.NEXT.forEach((l, i) => l.forEach(j => { const a = uv(i), b = uv(j); g.beginPath(); if (i < 24 && j < 24) { const a0 = Math.atan2(a[1], a[0]), b0 = Math.atan2(b[1], b[0]); let d = b0 - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; for (let k = 0; k <= 8; k++) { const q = X(Math.cos(a0 + d * k / 8), Math.sin(a0 + d * k / 8)); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } } else { const p = X(a[0], a[1]), q = X(b[0], b[1]); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.stroke(); })); g.setLineDash([]); };
    road(104, 'rgba(48,60,44,.5)'); road(88, '#b39b72'); road(74, '#cdb58a'); road(60, 'rgba(120,96,64,.28)', [3, 26]); road(34, 'rgba(255,240,200,.25)', [2, 31]);
  });

  const tileTexture = n => tex(canvas(256, 256, (g, W) => {
    g.save(); g.beginPath(); g.arc(128, 128, 126, 0, 7); g.clip();
    if (n.type === 'stall') {
      const c = HB.DISTRICTS[n.d].color; g.fillStyle = c; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI); g.fill();
      g.fillStyle = '#fff6df'; g.beginPath(); g.arc(128, 128, 98, 0, 7); g.fill();
      g.fillStyle = '#17303a'; g.font = '900 168px "Sansita", "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.num, 128, 137);
    } else { const bg = { gate: '#ffd98a', curio: '#d9cbff', geyser: '#bfe3ea', hollow: '#54445e', crab: '#bcdde0', lullaby: '#2f6f78', summit: '#ffe39a' }[n.type]; g.fillStyle = '#17303a'; g.fillRect(0, 0, W, W); g.fillStyle = bg; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.fill(); HB.drawIcon(g, n.type, 46, 44, 164); }
    g.restore();
  }));

  const basis = (n) => { const back = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), right = V().crossVectors(n, back); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, n, back)); };

  const buildShell = () => {
    const rings = 46, seg = 120, P = [], U = [], I = [];
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const r = Math.min(1, i / (rings - 4)) * EDGE, a = j / seg * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r, over = Math.max(0, i - (rings - 4)); const w = 1 - over * .025; P.push(u * RX * w, surfY(r) - over * .55 + (r > .1 && r < 1.15 ? Math.sin(a * 12 + 1.57) * .035 * r : 0), v * RZ * w); U.push((u / EDGE + 1) / 2, 1 - (v / EDGE + 1) / 2); }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex(shellTexture()), roughness: .95 })); m.receiveShadow = true; m.castShadow = true; root.add(m); S.shell = m;
    // bark-like rim where shell meets water, with barnacles
    const rim = []; for (let i = 0; i < 48; i++) { const a = (i + .5) / 48 * Math.PI * 2; rim.push(part(sph(1, 7, 6), i % 2 ? '#5b5a45' : '#4c4f40', { p: [Math.cos(a) * RX * 1.215, -.1, Math.sin(a) * RZ * 1.215], s: [.95, .62, .95], flat: true, j: .1 })); if (i % 5 === 0) rim.push(part(cone(.24, .34, 6), '#d8cfb8', { p: [Math.cos(a) * RX * 1.27, .35, Math.sin(a) * RZ * 1.27], flat: true }), part(cone(.16, .26, 6), '#cbbfa4', { p: [Math.cos(a + .04) * RX * 1.27, .3, Math.sin(a + .04) * RZ * 1.27], flat: true })); } root.add(mesh(rim));
  };

  const buildTiles = () => {
    const plate = new THREE.CylinderGeometry(1.12, 1.24, .26, 8); plate.rotateY(Math.PI / 8);
    HB.NODES.forEach((n, i) => {
      const [u, v] = uv(i), pos = onShell(u, v, .05), nm = normal(u, v), g = new THREE.Group(); g.position.copy(pos); g.quaternion.copy(basis(nm));
      const stone = mesh([part(plate, n.type === 'stall' ? '#e8dcbc' : '#c9bea2', { flat: true })]); g.add(stone);
      const top = new THREE.Mesh(new THREE.CircleGeometry(.94, 40), new THREE.MeshStandardMaterial({ map: tileTexture(n), roughness: .8, emissive: '#ffffff', emissiveIntensity: .13 })); top.material.emissiveMap = top.material.map; top.rotation.x = -Math.PI / 2; top.position.y = .142; top.receiveShadow = true; g.add(top);
      const ring = new THREE.Mesh(tor(1.1, .085, 8, 40), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.y = .13; ring.visible = false; g.add(ring);
      root.add(g);
      // the lot: where this space's building or landmark stands, always clear of the tile face
      let du, dv; const r = Math.hypot(u, v);
      if (i < 24) { const s = v > .3 ? -1 : 1; du = u / r * s; dv = v / r * s; if (Math.abs(v) <= .3) { du = Math.sign(u); dv = 0; } }
      else if (i === 28) { du = -.9; dv = -.75; } else if (v === 0) { du = 0; dv = -1; } else { du = Math.sign(i === 26 || i === 27 ? 1 : -1); dv = 0; }
      const k = i === 28 ? 2.35 : i === 0 ? 0 : 2.02, lu = u + du * k / RX, lv = v + dv * k / RZ, lot = new THREE.Group(); lot.position.copy(onShell(lu, lv, 0)); lot.quaternion.copy(new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), basis(normal(lu, lv)), .45));
      root.add(lot); T.push({ g, top, ring, stone, lot, pos, n: nm, u, v, lu, lv, i, def: n });
      if (n.type !== 'stall') { const p = M.prop(n.type); if (n.type === 'gate') { p.position.set(0, -.1, -.2); g.add(p); } else { const sc = { summit: 1.12, crab: .92, curio: .85, geyser: 1, hollow: .95, lullaby: 1 }[n.type]; p.scale.setScalar(sc); lot.add(p); } T[i].prop = p; }
      else { const d = mesh([part(cyl(.78, .86, .1, 9), '#9a8560', { flat: true }), ...[0, 1, 2, 3].map(q => part(cyl(.05, .05, .4, 5), '#6d4429', { p: [Math.cos(q * 1.57 + .78) * .66, .2, Math.sin(q * 1.57 + .78) * .66] }))]); lot.add(d); T[i].empty = d; }
    });
    // direction chevrons
    const cg = new THREE.ShapeGeometry(new THREE.Shape([[-.26, -.2], [0, .06], [.26, -.2], [.26, .04], [0, .3], [-.26, .04]].map(p => new THREE.Vector2(...p)))); const list = [];
    HB.NEXT.forEach((l, i) => l.forEach(j => { if (i < 24 && j < 24 && i % 3 !== 1) return; list.push([i, j]); }));
    const im = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: '#7a5a34', transparent: true, opacity: .85, side: THREE.DoubleSide }), list.length); root.add(im);
    S.arrows = back => { list.forEach(([i, j], k) => { const a = uv(i), b = uv(j); let u = (a[0] + b[0]) / 2, v = (a[1] + b[1]) / 2; if (i < 24 && j < 24) { const q = Math.hypot(u, v); u /= q; v /= q; } const p = onShell(u, v, .07), n = normal(u, v), d = onShell(b[0], b[1]).sub(onShell(a[0], a[1])); if (back) d.negate(); d.addScaledVector(n, -d.dot(n)).normalize(); const m = new THREE.Matrix4().makeBasis(V().crossVectors(d, n), d, n); m.setPosition(p); im.setMatrixAt(k, m); }); im.instanceMatrix.needsUpdate = true; };
    S.arrows(false);
  };

  const clearOf = (u, v, d) => { const p = V(u * RX, 0, v * RZ); for (const t of T) { if (Math.hypot(p.x - t.pos.x, p.z - t.pos.z) < d + .75) return false; if (Math.hypot(p.x - t.lot.position.x, p.z - t.lot.position.z) < d + .55) return false; } for (const t of T) { // keep roads and the view of each tile clear: nothing tall just in front of a tile
      const dz = p.z - t.pos.z; if (dz > 0 && dz < 2.1 + d && Math.abs(p.x - t.pos.x) < 1.0) return false; } const onRoad = Math.abs(p.x) < 1 || Math.abs(p.z) < 1; return !onRoad; };
  const buildTown = () => {
    const spots = [], put = (d, n, rmin, rmax) => { const out = []; let guard = 0; while (out.length < n && guard++ < 4000) { const a = Math.random() * 6.283, r = Math.sqrt(rand(rmin * rmin, rmax * rmax)), u = Math.cos(a) * r, v = Math.sin(a) * r; if (!clearOf(u, v, d) || spots.some(q => Math.hypot((q[0] - u) * RX, (q[1] - v) * RZ) < d + q[2])) continue; const s = [u, v, d]; spots.push(s); out.push(s); } return out; };
    let sd = 5; const sr = Math.random; Math.random = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const solid = [], lit = [], add = (parts, dst, u, v, s, ry) => { const p = onShell(u, v, -.04), q = new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), basis(normal(u, v)), .5).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry)), m = new THREE.Matrix4().compose(p, q, V(s, s, s)); for (const k of parts) dst.push({ g: k.g, color: k.color, m: m.clone().multiply(k.m), flat: k.flat, j: k.j }); };
    const lamps = [];
    put(.82, 30, .16, .84).forEach(([u, v], i) => { const k = i % 7, s = rand(.82, 1.08), ry = rand(-.5, .5); add(M.houseParts(k), solid, u, v, s, ry); add(M.windowParts(k), lit, u, v, s, ry); lamps.push(onShell(u, v, .7)); });
    put(.5, 60, .14, 1.13).forEach(([u, v], i) => add(M.treeParts(i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2), solid, u, v, rand(.75, 1.15), rand(0, 6)));
    put(.22, 90, .1, 1.16).forEach(([u, v], i) => add(i % 3 ? M.treeParts(2) : [part(cyl(.05, .07, .2, 6), '#fff3dc', { p: [0, .1, 0] }), part(sph(.17, 9, 6), ['#e4604e', '#e8a04a', '#c9b6f2'][i % 9 / 3 | 0], { p: [0, .22, 0], s: [1, .7, 1] })], solid, u, v, rand(.8, 1.4), rand(0, 6)));
    root.add(mesh(solid)); root.add(new THREE.Mesh(bake(lit), M.litMat));
    // strings of paper lanterns around the market
    const poles = [], bulbs = [], colors = ['#ffb45a', '#ff7f6b', '#ffe39a', '#8fe0d4', '#d9b8ff'], lp = [];
    for (let i = 0; i < 24; i++) { const a = (i + .5) * Math.PI / 12, r = 1.12, p = onShell(Math.cos(a) * r, Math.sin(a) * r), h = 1.75; poles.push(part(cyl(.05, .07, h, 6), '#5a3f2c', { p: [p.x, p.y + h / 2, p.z] })); lp.push(V(p.x, p.y + h, p.z)); }
    const line = [], col = new THREE.Color(); const pts = [];
    lp.forEach((a, i) => { const b = lp[(i + 1) % 24]; let prev = a; for (let k = 1; k <= 8; k++) { const t = k / 8, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * .42; line.push(prev, p); prev = p; if (k % 2 && k < 8) { const c = colors[(i * 4 + (k >> 1)) % 5]; bulbs.push(part(sph(.13, 8, 7), c, { p: [p.x, p.y - .15, p.z], s: [1, 1.25, 1] })); pts.push([p.x, p.y - .15, p.z, c]); } } });
    root.add(mesh(poles)); root.add(new THREE.Mesh(bake(bulbs), M.litMat)); root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(line), new THREE.LineBasicMaterial({ color: '#3a2c22' })));
    // soft halos, all in one draw call
    lamps.forEach(p => pts.push([p.x, p.y, p.z + .3, '#ffc36b'])); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => p.slice(0, 3)), 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(p => { col.set(p[3]); return [col.r, col.g, col.b]; }), 3));
    S.halos = new THREE.Points(pg, new THREE.PointsMaterial({ size: 1.7, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 })); root.add(S.halos);
    Math.random = sr;
  };
  let dotT; const dot = () => dotT || (dotT = tex(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); })));
  const glowSprite = (c, s, o = .7) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); m.scale.setScalar(s); return m; };

  // ---------- the turtle ----------
  const SK = '#6fa08a', SK2 = '#5a8a78', SK3 = '#a9c9a0';
  const buildTurtle = () => {
    const tt = S.turtle = { fl: [] };
    const flip = (x, z, s, ry, k) => { const g = new THREE.Group(); g.position.set(x, -.25, z); g.rotation.y = ry; const sp = [part(sph(1, 16, 10), SK, { p: [2.6 * s, 0, 0], s: [3.4 * s, .42 * s, 1.35 * s] }), part(sph(1, 12, 8), SK2, { p: [4.7 * s, -.02, .55 * s], s: [1.7 * s, .3 * s, .85 * s], r: [0, -.5, 0] })]; for (let i = 0; i < 9; i++) sp.push(part(sph(1, 8, 6), i % 2 ? SK3 : SK2, { p: [(1.1 + i * .42) * s, .36 * s - Math.abs(i - 3) * .02 * s, Math.sin(i * 2.4) * .62 * s], s: [.26 * s, .1 * s, .22 * s] })); g.add(mesh(sp)); root.add(g); tt.fl.push([g, k, ry]); };
    flip(10.6, 9.0, 1.35, -.62, 1); flip(-10.6, 9.0, 1.35, Math.PI + .62, -1); flip(8.6, -11.6, .8, .75, 1); flip(-8.6, -11.6, .8, Math.PI - .75, -1);
    root.add(mesh([part(cone(1.15, 3.6, 9), SK, { p: [0, .1, -15], r: [-1.5, 0, 0], s: [1, 1, .6] })]));
    const neck = mesh([part(cyl(2.0, 2.7, 4.6, 18), SK, { p: [0, .4, 14.0], r: [1.42, 0, 0] }), ...[0, 1, 2].map(i => part(tor(2.18 - i * .13, .2, 8, 26), SK2, { p: [0, .5 + i * .1, 13.2 + i * .8], r: [-.15, 0, 0] }))]); root.add(neck);
    const h = tt.head = new THREE.Group(); h.position.set(0, 1.5, 16.5); root.add(h);
    const spots = []; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .35 + (i % 5) * .28; const x = Math.cos(a) * r * 1.5, z = Math.sin(a) * r * 1.35 - .3; spots.push(part(sph(1, 8, 6), i % 2 ? SK3 : SK2, { p: [x, Math.sqrt(Math.max(.05, 1 - (x / 2.62) ** 2 - (z / 2.95) ** 2)) * 2.0 + .12, z], s: [.24 + (i % 3) * .07, .08, .22 + (i % 2) * .08] })); }
    const top = mesh([part(sph(1, 34, 26), SK, { s: [2.62, 2.05, 2.95], p: [0, .1, 0] }), part(sph(1, 24, 18), SK, { s: [1.85, 1.2, 1.45], p: [0, -.12, 1.95] }), part(sph(1, 18, 14), SK3, { s: [1.45, .5, .9], p: [0, -.62, 2.5] }), ...[-1, 1].flatMap(k => [part(sph(.13, 10, 8), '#33564c', { p: [k * .42, .36, 3.27], s: [1, .75, .6] }), part(sph(1, 14, 10), '#e59a8a', { p: [k * 1.72, -.28, 1.85], s: [.52, .34, .3] }), part(sph(1, 18, 14), SK, { p: [k * 1.34, 1.02, 1.5], s: [.98, .9, .86] })]), ...spots]); h.add(top);
    const jaw = tt.jaw = new THREE.Group(); jaw.position.set(0, -.62, .4); jaw.add(mesh([part(sph(1, 24, 16), SK3, { s: [1.75, .62, 2.3], p: [0, -.3, .95] })])); h.add(jaw);
    const mouth = new THREE.Mesh(sph(1, 18, 12), new THREE.MeshStandardMaterial({ color: '#7a2f3a', roughness: .7 })); mouth.scale.set(1.42, .62, 1.75); mouth.position.set(0, -.86, 1.5); h.add(mouth);
    tt.eyes = [-1, 1].map(k => { const g = new THREE.Group(); g.position.set(k * 1.44, 1.16, 1.98); g.rotation.set(-.42, k * .3, 0); const ball = new THREE.Mesh(sph(.66, 24, 18), new THREE.MeshStandardMaterial({ color: '#ffd66b', roughness: .25, emissive: '#ff9f2e', emissiveIntensity: .35 })); const pup = new THREE.Mesh(sph(.4, 16, 12), new THREE.MeshBasicMaterial({ color: '#15161d' })); pup.position.z = .4; pup.scale.set(.42, 1, .72); const hl = new THREE.Mesh(sph(.11, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' })); hl.position.set(.17, .24, .565); g.add(ball, pup, hl); const lidM = new THREE.MeshStandardMaterial({ color: '#7fb09a', roughness: .8 }); const lid = new THREE.Group(), lm = new THREE.Mesh(new THREE.SphereGeometry(.74, 26, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidM); lid.add(lm); const lash = new THREE.Mesh(tor(.735, .05, 6, 30, Math.PI), new THREE.MeshBasicMaterial({ color: '#23413a' })); lash.rotation.x = Math.PI / 2; lid.add(lash); const low = new THREE.Mesh(new THREE.SphereGeometry(.725, 26, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidM); g.add(lid, low); h.add(g); return { g, lid, low, pup, k, ball }; });
    // the nightcap the town knitted for him
    const cap = new THREE.Group(); cap.position.set(-.35, 1.78, -.5); cap.rotation.set(-.28, 0, .3); const cp = []; const curve = t => V(-Math.sin(t * 1.9) * 2.6 * t, 2.5 * Math.sin(t * 2.2) * .8 + (t > .8 ? -(t - .8) * 1.6 : 0), -t * .5); const nseg = 9; for (let i = 0; i < nseg; i++) { const a = curve(i / nseg), b = curve((i + 1) / nseg), d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), r0 = 1.42 * (1 - i / nseg * .86), r1 = 1.42 * (1 - (i + 1) / nseg * .86), e = new THREE.Euler().setFromQuaternion(q), c = a.clone().add(b).multiplyScalar(.5); cp.push(part(cyl(r1, r0, d.length() * 1.12, 22), i % 2 ? '#fff1d6' : '#d9503f', { p: [c.x, c.y, c.z], r: [e.x, e.y, e.z] })); }
    const end = curve(1); cp.push(part(new THREE.IcosahedronGeometry(.46, 1), '#ffe9b8', { p: [end.x, end.y, end.z], flat: true, j: .12 }), part(tor(1.42, .3, 10, 30), '#fff1d6', { r: [Math.PI / 2, 0, 0] })); cap.add(mesh(cp)); h.add(cap); tt.cap = cap;
    tt.bubble = new THREE.Mesh(sph(1, 22, 16), new THREE.MeshStandardMaterial({ color: '#dff6ff', transparent: true, opacity: .42, roughness: .08, emissive: '#8fd6e8', emissiveIntensity: .35 })); tt.bubble.position.set(.52, .3, 3.35); h.add(tt.bubble);
    tt.open = 0; tt.want = 0; tt.mouth = 0; tt.lift = 0; tt.awake = false;
  };
  S.stir = k => { S.turtle.want = k <= .35 ? 0 : (k - .35) * .42; };   // eyelids lift as the noise grows
  const moveTurtle = (t, dt) => {
    const k = S.turtle; k.open += (k.want - k.open) * Math.min(1, dt * (k.awake ? 14 : 3)); const br = Math.sin(t * .9);
    for (const e of k.eyes) { const tw = !k.awake && k.open > .05 ? Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 7.1)) * .12 : 0; const o = Math.min(1, k.open); e.lid.rotation.x = .62 - 1.35 * o - tw * 2; e.low.rotation.x = .62 + .5 * o; e.lid.rotation.z = k.awake ? -e.k * .16 : 0; e.pup.position.x = k.awake ? Math.sin(t * 1.4) * .08 : 0; }
    k.head.position.y = 1.5 + br * .13 + k.lift * 2.1; k.head.rotation.x = -.66 + br * .02 + k.lift * .34; k.head.rotation.z = Math.sin(t * .45) * .025; k.jaw.rotation.x = k.mouth * .5 + Math.max(0, br) * .025; k.cap.rotation.z = .3 + Math.sin(t * .9 - .6) * .04;
    const b = k.awake ? 0 : .28 + .34 * (br * .5 + .5); k.bubble.scale.setScalar(Math.max(.001, b)); k.bubble.position.y = .3 - b * .1; k.bubble.position.z = 3.32 + b * .8;
    k.fl.forEach(([g, s, ry], i) => { const p = t * (k.awake ? 2.4 : .55) + (i > 1 ? 1.4 : 0); g.rotation.z = s * (Math.sin(p) * .13 - .05); g.rotation.y = ry + s * Math.cos(p) * .12; });
    root.position.y = Math.sin(t * .5) * .16 + (S.shake ? (Math.random() - .5) * S.shake * .3 : 0) - (S.dip || 0); root.rotation.z = Math.sin(t * .37) * .008 + (S.shake ? (Math.random() - .5) * S.shake * .02 : 0); root.rotation.x = Math.cos(t * .31) * .006;
  };

  // ---------- sea and sky ----------
  const SKY = [ // t, zenith, horizon, sea deep, sea light, key light, key power, sky fill, ground fill, fill power
    [0, '#27406f', '#f0936b', '#175a72', '#3aa1a4', '#ffc79a', .95, '#9db9e6', '#4a5a52', .78],
    [.18, '#142b52', '#7d6a93', '#0f4560', '#2a8791', '#d3d6ff', .72, '#8fb0e0', '#3c4f52', .72],
    [.5, '#0b1c38', '#28526e', '#0b3650', '#207486', '#c4dcff', .72, '#86aada', '#35494f', .68],
    [.82, '#18305a', '#5f6f98', '#114760', '#2c8a96', '#d6d8ff', .74, '#93b0e0', '#3d5054', .72],
    [1, '#4f86b8', '#ffc28f', '#227f94', '#6cc6bd', '#ffd9a8', 1.18, '#c3dcf2', '#6d7a62', .92]];
  const buildSky = () => {
    sky = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, st: { value: 1 }, t: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 a,b;uniform float st,t;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 n=normalize(d);float y=max(0.,n.y);vec3 c=mix(b,a,pow(y,.45));vec3 g=floor(n*90.);float s=step(.988,h(g));vec3 f=fract(n*90.)-.5;s*=smoothstep(.34,.0,length(f))*(.6+.4*sin(t*2.+h(g+3.)*40.));c+=s*st*smoothstep(.02,.25,n.y);gl_FragColor=vec4(c,1.);
      #include <encodings_fragment>
      }` })); scene.add(sky);
    const mo = S.moon = new THREE.Group(); mo.position.set(-62, 33, -120); mo.add(new THREE.Mesh(sph(11, 32, 24), new THREE.MeshBasicMaterial({ color: '#fff4d8', fog: false }))); [[3, 4, 9, 1.9], [-4, -1, 9.4, 2.6], [2, -5, 8.6, 1.5]].forEach(q => { const m = new THREE.Mesh(sph(q[3], 14, 10), new THREE.MeshBasicMaterial({ color: '#ecdcb4', fog: false })); m.position.set(q[0], q[1], q[2]); m.scale.z = .3; mo.add(m); }); const gl = glowSprite('#ffe9bd', 62, .5); mo.add(gl); scene.add(mo);
    sea = new THREE.Mesh(new THREE.PlaneGeometry(380, 380, 1, 1), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, deep: { value: new THREE.Color() }, lite: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sp: { value: new THREE.Color() }, warm: { value: 1 }, ld: { value: V(-.4, .55, -.75).normalize() }, churn: { value: 0 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 w;uniform float t,warm,churn;uniform vec3 deep,lite,hor,sp,ld;
      vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float vor(vec2 p,float s){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);o=.5+.42*sin(s+6.283*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
      float wv(vec2 p){return sin(p.x*.35+t*.7)*.5+sin(p.y*.42-t*.6+p.x*.2)*.45+sin((p.x+p.y)*.9+t*1.1)*.2+sin((p.x-p.y*.6)*1.7-t*1.5)*.1;}
      void main(){vec2 p=w.xz;float e=.12;float h=wv(p);vec3 n=normalize(vec3(h-wv(p+vec2(e,0.)),e*3.2,h-wv(p+vec2(0.,e))));vec3 v=normalize(cameraPosition-w);
      float D=length(p/vec2(13.2,14.4))*13.8-13.8;vec2 q=p+vec2(h,-h)*.5;float c=vor(q*.24,t*.55),c2=vor(q*.55+4.,t*.8);
      vec3 col=mix(deep,lite,.22+.2*h*.5+.38*exp(-max(D,0.)*.13));col=mix(col,lite*1.25,(1.-smoothstep(.02,.09,c))*.34);col=mix(col,lite,(1.-smoothstep(.0,.07,c2))*.13);
      float ring=0.;for(int i=0;i<3;i++){float k=fract(t*.1+float(i)/3.)*7.;ring+=smoothstep(.34,.0,abs(D-k-.5+h*.35))*(1.-k/7.);}float foam=smoothstep(1.2,.1,D+h*.4+(c2-.2)*1.6);
      col=mix(col,vec3(.86,.97,.95)*(.45+.55*sp),clamp(ring*.5+foam*.85+churn*smoothstep(9.,0.,D)*step(c2,.22),0.,.9));
      col+=vec3(1.,.55,.2)*warm*exp(-max(D,0.)*.22)*(.10+.12*(1.-smoothstep(.02,.2,c)));
      vec3 r=reflect(-ld,n);float s=pow(max(dot(r,v),0.),140.);col+=sp*s*.12;float fr=pow(1.-max(dot(n,v),0.),4.);col=mix(col,hor,fr*.55);
      col=mix(col,hor,smoothstep(55.,165.,length(w-cameraPosition)*.8));gl_FragColor=vec4(col,1.);
      #include <encodings_fragment>
      }` })); sea.rotation.x = -Math.PI / 2; sea.position.y = .02; scene.add(sea);
  };
  let hour = 0, hourWant = 0; const ca = new THREE.Color(), cb = new THREE.Color();
  S.time = (t, now) => { hourWant = t; if (now) hour = t; };
  const applyTime = () => { let i = 0; while (i < SKY.length - 2 && hour > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], k = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0]))), mx = (n, o) => o.set(a[n]).lerp(cb.set(b[n]), k), nm = n => a[n] + (b[n] - a[n]) * k;
    mx(1, sky.material.uniforms.a.value); mx(2, sky.material.uniforms.b.value); mx(3, sea.material.uniforms.deep.value); mx(4, sea.material.uniforms.lite.value); sea.material.uniforms.hor.value.copy(sky.material.uniforms.b.value); mx(5, sun.color); sun.intensity = nm(6) * 1.12; mx(7, hemi.color); mx(8, hemi.groundColor); hemi.intensity = nm(9) * 1.18; sea.material.uniforms.sp.value.copy(sun.color).multiplyScalar(.9); const day = Math.max(0, (hour - .8) / .2); sky.material.uniforms.st.value = hour < .12 ? hour / .12 : 1 - day; sea.material.uniforms.warm.value = 1 - day * .75; S.moon.position.set(-62 + hour * 60, 46 - Math.abs(hour - .5) * 26, -120); if (S.halos) S.halos.material.opacity = .55 - day * .35; };

  // ---------- pawns ----------
  const P = S.pawns = [];
  S.setPlayers = list => { P.forEach(p => root.remove(p.g)); P.length = 0; list.forEach((q, i) => { const g = M.pawn(HB.CHARS[q.char].kind, HB.COLORS[q.color]); g.scale.setScalar(.8); const ring = new THREE.Mesh(tor(.98, .07, 8, 34), new THREE.MeshBasicMaterial({ color: '#fff' })); ring.rotation.x = Math.PI / 2; ring.position.y = .06; ring.visible = false; g.add(ring); root.add(g); P.push({ g, node: 0, ring, color: HB.COLORS[q.color], hop: 0 }); }); hat.visible = false; S.arrange(true); };
  let hat; const seats = m => m === 1 ? [[0, 0]] : m === 2 ? [[-.5, 0], [.5, 0]] : m === 3 ? [[-.55, .3], [.55, .3], [0, -.5]] : m === 4 ? [[-.55, .42], [.55, .42], [-.55, -.5], [.55, -.5]] : Array.from({ length: m }, (_, i) => [Math.cos(i / m * 6.283 + 1.57) * 1.12, Math.sin(i / m * 6.283 + 1.57) * 1.0]);
  const seatPos = (i, node) => { const l = P.map((p, k) => k).filter(k => P[k].node === node || k === i), s = seats(l.length)[l.indexOf(i)], t = T[node]; return { p: t.pos.clone().add(V(s[0], .13, s[1]).applyQuaternion(t.g.quaternion)), s: l.length > 1 ? (l.length > 4 ? .56 : .64) : .8 }; };
  S.arrange = now => Promise.all(P.map((p, i) => { const q = seatPos(i, p.node), a = p.g.position.clone(), s0 = p.g.scale.x; if (now) { p.g.position.copy(q.p); p.g.scale.setScalar(q.s); return; } if (a.distanceTo(q.p) < .02 && Math.abs(s0 - q.s) < .01) return; return S.tween(260, k => { p.g.position.lerpVectors(a, q.p, k); p.g.scale.setScalar(s0 + (q.s - s0) * k); }); }));
  S.hop = async (i, node, h = 1.1, ms = 235) => { const p = P[i], a = p.g.position.clone(), s0 = p.g.scale.x; p.node = node; const q = { p: T[node].pos.clone().add(V(0, .13, 0)) }, dir = q.p.clone().sub(a), ry = Math.atan2(dir.x, dir.z), r0 = p.g.rotation.y; let d = ry - r0; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; await S.tween(ms, k => { p.g.position.lerpVectors(a, q.p, k); p.g.position.y += Math.sin(k * Math.PI) * h; p.g.rotation.y = r0 + d * Math.min(1, k * 2); const sq = 1 + Math.sin(k * Math.PI) * .13; p.g.scale.set((s0 + (.8 - s0) * k) / Math.sqrt(sq), (s0 + (.8 - s0) * k) * sq, (s0 + (.8 - s0) * k) / Math.sqrt(sq)); }, E.lin); T[node].press = 1; };
  S.settle = async i => { const p = P[i], r = p.g.rotation.y; await Promise.all([S.arrange(), S.tween(200, k => { p.g.rotation.y = r * (1 - k); })]); };
  S.fly = async (i, node, h = 9, ms = 1300) => { const p = P[i], a = p.g.position.clone(); p.node = node; const b = seatPos(i, node).p; await S.tween(ms, k => { p.g.position.lerpVectors(a, b, k); p.g.position.y += Math.sin(k * Math.PI) * h; p.g.rotation.x = k * Math.PI * 4; }, E.io); p.g.rotation.x = 0; burst(b, '#fff3d0', 14); await S.arrange(); };
  S.swap = async (a, b, pa, pb) => { P[a].node = pa; P[b].node = pb; burst(P[a].g.position, '#c9b6f2', 18); burst(P[b].g.position, '#c9b6f2', 18); await S.tween(260, k => { P[a].g.scale.setScalar(.8 * (1 - k) + .001); P[b].g.scale.setScalar(.8 * (1 - k) + .001); }); [a, b].forEach(i => P[i].g.position.copy(seatPos(i, P[i].node).p)); await S.arrange(); };
  S.active = i => P.forEach((p, k) => { p.ring.visible = k === i; p.on = k === i; });
  S.hatOn = i => { if (i < 0) { hat.visible = false; return; } hat.visible = true; const tall = { hare: .95, fox: .28, frog: .22, cat: .22, mouse: .18 }[HB.CHARS[HB.game ? HB.game.players[i].char : 0].kind] || .08; hat.position.set(0, 2.06 + tall * .35, 0); P[i].g.add(hat); hat.scale.setScalar(.01); S.tween(500, k => hat.scale.setScalar(Math.max(.01, .92 * k)), E.back); };

  // ---------- stalls ----------
  S.stall = (id, owner, level, now) => { const t = T[id]; if (t.b) { t.lot.remove(t.b); t.b = null; } t.empty.visible = !owner && owner !== 0; t.ring.visible = owner != null; if (owner == null) return; const col = P[owner].color; t.ring.material.color.set(col); const b = t.b = M.stall(level, col); b.scale.setScalar(1.12); t.lot.add(b); if (!now) { burst(worldless(t.lot), col, 20); return S.tween(520, k => b.scale.set(1.12 * k, 1.12 * Math.max(.01, k), 1.12 * k), E.back); } };
  const worldless = o => o.position.clone().add(V(0, .8, 0));
  S.bounce = id => { const b = T[id].b; if (b) S.tween(480, k => { const q = Math.sin(k * Math.PI * 3) * (1 - k) * .2; b.scale.set(1.12 - q * .6, 1.12 + q, 1.12 - q * .6); }, E.lin); };

  // ---------- flood ----------
  S.flood = d => { T.forEach(t => { const on = t.def.type === 'stall' && t.def.d === d; if (on && !t.w) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 10, 0, 6.2832, 0, 1.2), new THREE.MeshStandardMaterial({ color: '#4fc3dc', transparent: true, opacity: 0, roughness: .12, emissive: '#1f7f9a', emissiveIntensity: .45, depthWrite: false })); m.scale.set(1.75, .55, 2.1); m.position.copy(t.pos).lerp(t.lot.position, .5); m.position.y -= .05; m.quaternion.copy(t.g.quaternion); root.add(m); t.w = m; S.tween(1200, k => { m.material.opacity = .62 * k; }); } if (!on && t.w) { const m = t.w; t.w = null; S.tween(700, k => { m.material.opacity = .62 * (1 - k); }).then(() => root.remove(m)); } if (t.b) t.b.lit.visible = !on; }); };

  // ---------- moth ----------
  let moth; S.mothAt = 0;
  S.moth = async (node, now) => { const a = moth.position.clone(), b = T[node].pos.clone().add(V(0, 3.2, -.9)); S.mothAt = node; S.beam.visible = false; if (!now) await S.tween(1500, k => { moth.position.lerpVectors(a, b, k); moth.position.y += Math.sin(k * Math.PI) * 5; }); moth.position.copy(b); moth.base = b.clone(); S.beam.position.copy(T[node].pos).add(V(0, 1.3, 0)); S.beam.visible = true; };

  // ---------- particles ----------
  const MAXP = 900, pp = []; let pgeo;
  const burst = S.burst = (p, color, n = 16, o = {}) => { if (S.instant) return; const c = new THREE.Color(color); for (let i = 0; i < n; i++) { if (pp.length >= MAXP) pp.shift(); const a = Math.random() * 6.283, s = rand(.6, 2.6) * (o.v || 1); pp.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s, vy: rand(1.5, 5) * (o.up || 1), vz: Math.sin(a) * s, g: o.g == null ? 7 : o.g, l: 0, d: rand(.6, 1.3) * (o.life || 1), c, s: rand(.5, 1.1) * (o.size || 1) }); } };
  S.steam = (id, n = 90) => { const p = T[id].lot.position; for (let i = 0; i < n; i++) setTimeout(() => burst(p.clone().add(V(0, .7, 0)), '#d8f4ff', 2, { v: .35, up: 3.2, g: 5, life: 1.5, size: 1.6 }), i * 11); };
  const buildParticles = () => {
    pgeo = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['color', 3], ['size', 1]]) pgeo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(MAXP * n), n));
    const m = new THREE.Points(pgeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: dot() }, k: { value: 1 } }, vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float k;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*k/-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D map;varying vec3 c;void main(){gl_FragColor=vec4(c,1.)*texture2D(map,gl_PointCoord);}' })); m.frustumCulled = false; root.add(m); S.pts = m;
    const n = 110, a = new Float32Array(n * 3), q = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()) * 1.35, t = Math.random() * 6.283; a.set([Math.cos(t) * r * RX, rand(2.6, 7), Math.sin(t) * r * RZ], i * 3); q[i] = Math.random() * 100; } const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(a, 3)); fg.setAttribute('q', new THREE.BufferAttribute(q, 1));
    S.flies = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: dot() }, t: { value: 0 }, k: { value: 1 } }, vertexShader: 'attribute float q;uniform float t,k;varying float o;void main(){vec3 p=position+vec3(sin(t*.4+q)*.9,sin(t*.6+q*2.)*.5,cos(t*.35+q*1.3)*.9);o=pow(.5+.5*sin(t*1.6+q*5.),3.);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=.42*k/-m.z;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform sampler2D map;varying float o;void main(){gl_FragColor=vec4(1.,.9,.5,1.)*texture2D(map,gl_PointCoord)*o;}' })); S.flies.frustumCulled = false; root.add(S.flies);
  };
  const stepParticles = dt => { const A = pgeo.attributes; let n = 0; for (let i = pp.length - 1; i >= 0; i--) { const p = pp[i]; p.l += dt; if (p.l > p.d) { pp.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const f = 1 - p.l / p.d; A.position.setXYZ(n, p.x, p.y, p.z); A.color.setXYZ(n, p.c.r * f, p.c.g * f, p.c.b * f); A.size.setX(n, p.s * .62); n++; } pgeo.setDrawRange(0, n); for (const k in A) A[k].needsUpdate = true; };
  const coinG = new THREE.CylinderGeometry(.24, .24, .07, 16), coinM = () => S._cm || (S._cm = new THREE.MeshStandardMaterial({ color: '#ffc94a', emissive: '#c97a10', emissiveIntensity: .5, metalness: .3, roughness: .35 }));
  S.coins = async (from, to, n) => { if (S.instant) return; n = Math.max(1, Math.min(9, n)); await Promise.all(Array.from({ length: n }, async (_, i) => { const m = new THREE.Mesh(coinG, coinM()), a = from.clone().add(V(rand(-.4, .4), .4, rand(-.4, .4))), b = to.clone().add(V(0, 1.2, 0)); m.visible = false; root.add(m); await S.wait(i * 45); m.visible = true; const sp = rand(6, 12); await S.tween(620, k => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * 2.6; m.rotation.set(k * sp, k * 4, 0); }, E.io); root.remove(m); })); };
  S.at = { pawn: i => P[i].g.position.clone(), lot: i => T[i].lot.position.clone(), tile: i => T[i].pos.clone(), sky: () => V(0, 9, 0), sea: () => V(0, 1, 15) };

  // ---------- dice ----------
  let dg; const DICE = [], dcol = ['#ffc145', '#38c0b4'];
  const FACE = [[0, 0, 0], [0, 0, 0], [-Math.PI / 2, 0, 0], [0, -Math.PI / 2, 0], [0, Math.PI / 2, 0], [Math.PI / 2, 0, 0], [Math.PI, 0, 0]]; // turn face n toward +Z
  const buildDice = () => {
    dg = new THREE.Group(); cam.add(dg); const pips = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
    const face = (n, c) => new THREE.MeshBasicMaterial({ map: tex(canvas(256, 256, g => { g.fillStyle = c; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 14; g.strokeRect(9, 9, 238, 238); g.fillStyle = '#17303a'; for (const [x, y] of pips[n]) { g.beginPath(); g.arc(128 + x * 62, 128 + y * 62, 27, 0, 7); g.fill(); } })) });
    dcol.forEach((c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [3, 4, 5, 2, 1, 6].map(n => face(n, c))); m.visible = false; dg.add(m); DICE.push(m); });
  };
  S.dieFace = k => { const m = DICE[k], best = [0, -9], v = V(); const nn = { 3: [1, 0, 0], 4: [-1, 0, 0], 5: [0, 1, 0], 2: [0, -1, 0], 1: [0, 0, 1], 6: [0, 0, -1] }; for (const n in nn) { v.set(...nn[n]).applyQuaternion(m.quaternion); if (v.z > best[1]) { best[0] = +n; best[1] = v.z; } } return best[0]; }; // which number faces the players (used by the tests)
  let aside = 0;
  S.roll = async (a, b) => { aside = 0; [a, b].forEach((n, k) => { const m = DICE[k]; m.visible = true; m.material.forEach(x => { x.opacity = 1; x.transparent = false; }); }); const q1 = [a, b].map(n => new THREE.Quaternion().setFromEuler(new THREE.Euler(.0, 0, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE[n])))); const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(.3, -.32, .04)), sp = [V(rand(9, 14), rand(6, 11), rand(3, 7)), V(-rand(9, 14), rand(6, 11), -rand(3, 7))]; await Promise.all(DICE.map((m, k) => S.tween(1050 + k * 130, t => { const u = E.bounce(t), rem = Math.pow(1 - t, 1.6); m.position.set((k ? 1 : -1) * (.92 + (1 - t) * 2.2), (1 - u) * 5, 0); m.scale.setScalar(1.18); m.quaternion.setFromEuler(new THREE.Euler(sp[k].x * rem, sp[k].y * rem, sp[k].z * rem)).multiply(tilt).multiply(q1[k]); }, E.lin))); S.wait(260).then(() => S.tween(420, t => { aside = t; })); };
  S.diceUse = k => { if (k === 'none') return Promise.all(DICE.map(m => m.visible && S.tween(220, t => m.scale.setScalar(1.18 * (1 - t) + .001)).then(() => { m.visible = false; }))); };
  S.dicePick = k => DICE.forEach((m, i) => S.tween(180, () => { }).then(() => { }) && (m.scale.setScalar(k == null || k === 2 || k === i ? 1.24 : .86)));

  // ---------- destination markers ----------
  const marks = [];
  S.mark = list => { S.unmark(); list.forEach(({ node, color, off = 0 }) => { const g = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(1.28 + off * .22, .1, 8, 40), new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false })); r.rotation.x = Math.PI / 2; const b = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 2.6, 30, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;uniform vec3 c;void main(){gl_FragColor=vec4(c,1.)*pow(1.-y,2.)*.65;}' })); b.position.y = 1.3; g.add(r, b); g.position.copy(T[node].pos); g.position.y += .12; g.quaternion.copy(T[node].g.quaternion); root.add(g); marks.push({ g, r, node }); }); };
  S.unmark = () => { marks.forEach(m => root.remove(m.g)); marks.length = 0; S.trail(null); };
  let tr = []; S.trail = (path, color) => { tr.forEach(m => root.remove(m)); tr = []; if (!path) return; path.forEach((n, i) => { const m = new THREE.Mesh(sph(i === path.length - 1 ? .3 : .19, 10, 8), new THREE.MeshBasicMaterial({ color, toneMapped: false })); m.position.copy(T[n].pos).add(V(0, .55, 0)); root.add(m); tr.push(m); }); };

  // ---------- camera ----------
  const rig = { p: V(0, 33, 32), t: V(0, 0, 2), f: 34 }, want = { p: rig.p.clone(), t: rig.t.clone(), f: 34 }; let camBusy = 0, box4 = [0, 0, 1, 1];
  const SHOT = S.SHOT = { board: [[0, 34.5, 32.5], [0, -.6, 3.7], 35], title: [[9, 7.2, 41], [-9.4, 5.4, 0], 40], face: [[4.5, 4.6, 31], [0, 2.6, 16], 36], low: [[-24, 10, 22], [0, 2, 0], 38], top: [[0, 46, 6], [0, 0, 0], 34] };
  S.view = (name, ms = 1200, ease) => { const q = Array.isArray(name) ? name : SHOT[name], id = ++camBusy; const p0 = rig.p.clone(), t0 = rig.t.clone(), f0 = rig.f, p1 = V(...q[0]), t1 = V(...q[1]); if (!ms || S.instant) { rig.p.copy(p1); rig.t.copy(t1); rig.f = q[2]; return Promise.resolve(); } return S.tween(ms, k => { if (id !== camBusy) return; rig.p.lerpVectors(p0, p1, k); rig.t.lerpVectors(t0, t1, k); rig.f = f0 + (q[2] - f0) * k; }, ease || E.io); };
  S.lookAtNode = (node, z = .72, ms = 700) => { const b = SHOT.board, c = T[node].pos, t = V(...b[1]).lerp(c, .42), p = t.clone().add(V(...b[0]).sub(V(...b[1])).multiplyScalar(z)); return S.view([[p.x, p.y, p.z], [t.x, t.y, t.z], b[2]], ms); };
  S.frame = (l, t, r, b) => { box4 = [l, t, r, b]; size(); };   // the part of the window that the board should be centred in
  const size = S.size = () => { const w = innerWidth, h = innerHeight; if (!w || !h || !R) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1 : 1.6)); R.setSize(w, h, false); const bw = Math.max(80, box4[2] - box4[0]), bh = Math.max(80, box4[3] - box4[1]), cx = (box4[0] + box4[2]) / 2, cy = (box4[1] + box4[3]) / 2; cam.aspect = w / h; S.fit = { bw, bh, w, h }; cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); const px = R.getPixelRatio() * h; S.pts.material.uniforms.k.value = S.flies.material.uniforms.k.value = px * 1.6; };
  const applyCam = t => { const f = S.fit || { bw: innerWidth, bh: innerHeight, h: innerHeight }; // widen the lens when the free area is small, so the whole turtle always fits
    const need = Math.max(f.h / f.bh, f.h / f.bw * 1.02), fov = 2 * Math.atan(Math.tan(rig.f * Math.PI / 360) * need) * 180 / Math.PI; cam.fov = Math.min(100, fov); cam.position.copy(rig.p); cam.position.x += Math.sin(t * .13) * .35; cam.position.y += Math.sin(t * .17) * .2; if (S.shake) cam.position.add(V(rand(-1, 1), rand(-1, 1), 0).multiplyScalar(S.shake * .14)); cam.lookAt(rig.t); cam.updateProjectionMatrix(); const s = Math.tan(cam.fov * Math.PI / 360) / Math.tan(17 * Math.PI / 180) * f.bh / f.h, th = 13 * Math.tan(cam.fov * Math.PI / 360) / f.h, hw = th * f.bw, hh = th * f.bh, k = Math.min(1, f.bw / f.bh), big = s * .92 * Math.min(1, k + .1), small = big * .62; dg.scale.setScalar(big + (small - big) * aside); dg.position.set(aside * (-hw + small * 2.75), .5 * s + ((hh - small * 1.7) - .5 * s) * aside, -13); const ox = (f.w / 2 - (box4[0] + box4[2]) / 2) * -2 * th, oy = (f.h / 2 - (box4[1] + box4[3]) / 2) * 2 * th; dg.rotation.set(Math.atan2(dg.position.y + oy, 13) * aside, Math.atan2(-(dg.position.x), 13) * aside, 0); };
  S.draw = () => R.render(scene, cam);

  const tmp = V(); S.screen = p => { tmp.copy(p); root.localToWorld(tmp); tmp.project(cam); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight, tmp.z < 1]; };
  const ray = () => S._ray || (S._ray = new THREE.Raycaster()); S.pick = (x, y) => { ray().setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); let best = null, bd = 1e9; const o = T.map(t => t.top); T.forEach(t => o.push(t.stone)); const h = ray().intersectObjects(o, false)[0]; if (h) { best = T.find(t => t.top === h.object || t.stone === h.object); bd = h.distance; } return best ? best.i : -1; };

  // ---------- portraits ----------
  S.portrait = (kind, color, px = 220) => { const sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, .1, 30), g = M.pawn(kind, color); g.rotation.y = -.34; sc.add(g, new THREE.HemisphereLight('#fff4e0', '#5a6a80', .85)); const l = new THREE.DirectionalLight('#fff0d0', .85); l.position.set(-2, 4, 5); sc.add(l); const y = kind === 'hare' ? 1.95 : 1.66; c.position.set(0, y + .35, kind === 'hare' ? 5.6 : 4.5); c.lookAt(0, y, 0); const rt = new THREE.WebGLRenderTarget(px, px, { samples: 4 }); rt.texture.encoding = THREE.sRGBEncoding; const old = R.getClearAlpha(); R.setClearAlpha(0); R.setRenderTarget(rt); R.clear(); const sh = R.shadowMap.enabled; R.render(sc, c); const b = new Uint8Array(px * px * 4); R.readRenderTargetPixels(rt, 0, 0, px, px, b); R.setRenderTarget(null); R.setClearAlpha(old); R.shadowMap.enabled = sh; rt.dispose(); return canvas(px, px, x => { const im = x.createImageData(px, px); for (let r = 0; r < px; r++) im.data.set(b.subarray((px - 1 - r) * px * 4, (px - r) * px * 4), r * px * 4); x.putImageData(im, 0, 0); }).toDataURL('image/png'); };

  // ---------- wake ----------
  S.wake = async dive => { const k = S.turtle; HB.audio.play(false); await S.view('face', 900); k.want = .2; await S.wait(420); k.awake = true; k.want = 1.05; HB.audio.sfx('wake'); burst(k.head.position.clone().add(V(.5, .5, 3.6)), '#dff6ff', 40, { v: 1.6 }); S.tween(700, t => { k.lift = t; k.mouth = t; S.shake = t; }, E.out); await S.wait(1500); HB.audio.sfx('splash'); S.churn = 1; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; burst(V(Math.cos(a) * RX * 1.25, .3, Math.sin(a) * RZ * 1.25), '#d8f7ff', 10, { up: 1.9, v: 1.1, size: 1.8, life: 1.3 }); } if (dive) S.tween(1200, t => { S.dip = t * .8; }); await S.wait(900); };
  S.sleep = async () => { const k = S.turtle; S.tween(900, t => { k.lift = 1 - t; k.mouth = 1 - t; S.shake = 1 - t; }).then(() => { S.shake = 0; }); k.want = 0; await S.view('board', 1300); k.awake = false; S.churn = 0; HB.audio.play(true); };

  // ---------- start-up ----------
  S.init = cv => {
    THREE.ColorManagement.legacyMode = false;
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.outputEncoding = THREE.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; S.renderer = R;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, 1, .5, 420); scene.add(cam); root = new THREE.Group(); scene.add(root);
    hemi = new THREE.HemisphereLight('#fff', '#444', 1); scene.add(hemi); sun = new THREE.DirectionalLight('#fff', 1); sun.position.set(-14, 26, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const q = sun.shadow.camera; q.left = -18; q.right = 18; q.top = 20; q.bottom = -20; q.near = 5; q.far = 60; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun);
    for (const [x, y, z, c, i, d] of [[-2, 7.2, -1.8, '#ffb866', 1.5, 13], [6, 5.4, 5, '#ff9d54', .9, 11], [-6, 5.4, 5, '#ff9d54', .9, 11], [6, 5.4, -6, '#ff9d54', .9, 11], [-6, 5.4, -6, '#ff9d54', .9, 11]]) { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); root.add(l); (S.lamps = S.lamps || []).push([l, i]); }
    buildSky(); M.litMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); buildShell(); buildTiles(); buildTown(); buildTurtle(); buildParticles(); buildDice();
    hat = M.hat(); hat.visible = false; root.add(hat); moth = M.moth(); moth.scale.setScalar(.8); const mg = glowSprite('#cdb8ff', 7, .6); moth.add(mg); root.add(moth); S.mothObj = moth;
    S.beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.35, 3.2, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#cdb8ff', transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); root.add(S.beam); moth.base = V(0, 6, 0); S.lamp = glowSprite('#ffe9a8', 7, .75); const top = T[28].lot; S.lamp.position.copy(top.position).add(V(0, 4.0, 0)); root.add(S.lamp);
    addEventListener('resize', size); size(); loop();
  };
  let last = 0, lastReal = 0, slow = 0, frames = 0;
  const update = now => { let el = Math.min(1.2, (now - last) / 1000 || 0); last = now; do { const d = Math.min(.05, el); el -= d; step(d); } while (el > .001); applyCam(clock); };
  const step = S.step = dt => { if (S.paused) dt = 0; runTweens(dt * S.speed); clock += dt; const t = clock; hour += (hourWant - hour) * Math.min(1, dt * .7); applyTime();
    moveTurtle(t, dt); stepParticles(dt); sea.material.uniforms.t.value = t; sea.material.uniforms.churn.value += ((S.churn || 0) - sea.material.uniforms.churn.value) * Math.min(1, dt * 3); sky.material.uniforms.t.value = t; S.flies.material.uniforms.t.value = t;
    if (moth.base) { const f = Math.sin(t * 9) * .75; moth.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (.25 + f); }); if (S.beam.visible) moth.position.set(moth.base.x + Math.sin(t * .8) * .18, moth.base.y + Math.sin(t * 1.5) * .22, moth.base.z); moth.rotation.y = Math.sin(t * .5) * .35; moth.rotation.x = .35; S.beam.material.opacity = .16 + Math.sin(t * 3) * .05; }
    marks.forEach((m, i) => { m.r.position.y = .1 + Math.sin(t * 4 + i) * .1; m.r.scale.setScalar(1 + Math.sin(t * 4 + i) * .035); });
    P.forEach((p, i) => { p.g.body.position.y = p.on ? Math.abs(Math.sin(t * 3.4)) * .16 : 0; p.g.body.rotation.z = Math.sin(t * 1.3 + i * 1.7) * .03; if (p.on) p.ring.scale.setScalar(1 + Math.sin(t * 5) * .06); });
    T.forEach(q => { if (q.press) { q.press = Math.max(0, q.press - dt * 4); q.stone.position.y = q.top.position.y - .142 - Math.sin(q.press * Math.PI) * .1; } });
    S.lamps.forEach(([l, i], k) => { l.intensity = i * (1 + Math.sin(t * 7 + k * 2) * .05) * (1 - Math.max(0, (hour - .8) / .2) * .7); }); S.lamp.material.opacity = .65 + Math.sin(t * 2) * .12; };
  const loop = () => { requestAnimationFrame(loop); const now = performance.now(); const gap = now - lastReal; lastReal = now; update(now); R.render(scene, cam); if (S.onFrame) S.onFrame(now); // drop quality by itself on slow computers
    if (!low && document.visibilityState === 'visible' && ++frames > 90 && gap < 400) { slow = slow * .97 + (gap > 34 ? .03 : 0); if (slow > .75) S.quality(false); } };
  setInterval(() => { if (R && performance.now() - lastReal > 400) { update(performance.now()); if (S.onFrame) S.onFrame(performance.now()); } }, 180); // keeps the game going in a hidden tab
  S.quality = hi => { low = !hi; R.shadowMap.enabled = hi; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); size(); S.low = low; };
  S.sync = g => { g.players.forEach((p, i) => { P[i].node = p.pos; }); S.arrange(true); HB.STALLS.forEach(i => { const s = g.stalls[i]; S.stall(i, s ? s.owner : null, s ? s.level : 0, true); }); S.flood(g.flood); S.moth(g.moth.pos, true); S.hatOn(g.hat); S.arrows(g.omen === 'backwards'); S.stir(HB.noiseTotal(g) / g.wakeAt); S.time((g.hour - 1) / g.hours * .86, true); };
})();
