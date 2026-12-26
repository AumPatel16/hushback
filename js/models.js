/* Hushback: procedural 3D models. Everything is built from simple shapes in code; there are no model files. */
(function () {
  const HB = window.HB, M = HB.models = {}, V = (x, y, z) => new THREE.Vector3(x, y, z);

  // part(geometry, colour, {p, r, s}) then bake([...parts]) merges them into one vertex-coloured geometry.
  const part = M.part = (g, color, o = {}) => ({ g, color, m: new THREE.Matrix4().compose(V(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), typeof o.s === 'number' ? V(o.s, o.s, o.s) : V(...(o.s || [1, 1, 1]))), flat: o.flat, j: o.j || 0 });
  const bake = M.bake = parts => {
    const P = [], Nn = [], Cc = [], c = new THREE.Color();
    for (const q of parts) {
      let g = q.g.index ? q.g.toNonIndexed() : q.g.clone(); g.applyMatrix4(q.m); if (q.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
      const flip = q.m.determinant() < 0, p = g.attributes.position.array, n = g.attributes.normal.array; c.set(q.color);
      for (let i = 0; i < p.length; i += 9) { const k = 1 + (Math.random() - .5) * q.j; for (const v of flip ? [0, 2, 1] : [0, 1, 2]) { const a = i + v * 3; P.push(p[a], p[a + 1], p[a + 2]); Nn.push(n[a], n[a + 1], n[a + 2]); Cc.push(c.r * k, c.g * k, c.b * k); } }
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); return G;
  };
  M.mat = null; const mat = () => M.mat || (M.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }));
  const mesh = M.mesh = (parts, m) => { const o = new THREE.Mesh(bake(parts), m || mat()); o.castShadow = o.receiveShadow = true; return o; };
  const glowMat = {}; const glow = M.glow = c => glowMat[c] || (glowMat[c] = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  const sph = (r, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), lathe = (pts, n = 22) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), tor = (r, t, a = 8, b = 26, arc) => new THREE.TorusGeometry(r, t, a, b, arc);
  Object.assign(M, { sph, cyl, cone, box, lathe, tor });
  const shade = (c, k) => { const x = new THREE.Color(c); const h = {}; x.getHSL(h); return '#' + new THREE.Color().setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l * k))).getHexString(); };
  M.shade = shade;

  // ---- the eight merchants ----
  const eyes = (y, z, dx, r = .085) => [-1, 1].flatMap(k => [part(sph(r, 12, 10), '#141a22', { p: [k * dx, y, z] }), part(sph(r * .36, 8, 6), '#ffffff', { p: [k * dx + .03, y + .035, z + r * .82] })]);
  const HEAD = {
    mouse: ['#b79c8a', () => [...[-1, 1].flatMap(k => [part(sph(.3), '#a58876', { p: [k * .46, 2.02, -.05], s: [1, 1, .35] }), part(sph(.21), '#f0b3ae', { p: [k * .46, 2.02, .04], s: [1, 1, .3] })]), part(cone(.26, .4), '#c9b2a2', { p: [0, 1.46, .55], r: [1.5, 0, 0] }), part(sph(.085), '#e88a92', { p: [0, 1.48, .76] }), part(tor(.4, .05, 6, 18, 3.6), '#d99a94', { p: [0, .35, -.75], r: [1.3, 0, .6] }), ...eyes(1.66, .46, .2)]],
    badger: ['#e9e6dc', () => [part(sph(.565), '#30343c', { p: [-.17, 1.58, -.02], s: [.62, .96, .98] }), part(sph(.565), '#30343c', { p: [.17, 1.58, -.02], s: [.62, .96, .98] }), part(sph(.3), '#f4f1e8', { p: [0, 1.62, .33], s: [.42, 1.35, .9] }), part(cone(.24, .42), '#f4f1e8', { p: [0, 1.46, .58], r: [1.5, 0, 0] }), part(sph(.105), '#15181e', { p: [0, 1.49, .8] }), ...[-1, 1].flatMap(k => [part(sph(.16), '#30343c', { p: [k * .4, 1.99, -.02], s: [1, 1, .6] }), part(sph(.09), '#f4f1e8', { p: [k * .4, 2.01, .06], s: [1, 1, .6] })]), ...eyes(1.66, .5, .235, .08)]],
    raven: ['#2c3350', () => [part(cone(.17, .62, 8), '#f0a838', { p: [0, 1.52, .74], r: [1.62, 0, 0], s: [1, 1, .8] }), ...[[-.12, 2.06, -.1, .35], [0, 2.14, -.16, .1], [.12, 2.06, -.1, -.35]].map(a => part(cone(.1, .46, 6), '#3d4670', { p: [a[0], a[1], a[2]], r: [-.7, 0, a[3]] })), ...[-1, 1].map(k => part(sph(.42), '#262c46', { p: [k * .5, .72, -.06], s: [.32, 1.1, .8], r: [0, 0, k * .25] })), ...[-1, 1].map(k => part(sph(.17), '#f6efd9', { p: [k * .23, 1.68, .4], s: [1, 1, .6] })), ...eyes(1.68, .5, .22, .09)]],
    fox: ['#d9622b', () => [...[-1, 1].flatMap(k => [part(cone(.24, .56, 4), '#d9622b', { p: [k * .33, 2.14, 0], r: [0, .78, -k * .16] }), part(cone(.11, .24, 4), '#2b2326', { p: [k * .365, 2.33, .0], r: [0, .78, -k * .16] }), part(sph(.27), '#fdf0dc', { p: [k * .25, 1.42, .3], s: [1, .8, .8] })]), part(cone(.22, .52), '#fdf0dc', { p: [0, 1.45, .62], r: [1.52, 0, 0] }), part(sph(.095), '#1d1a1f', { p: [0, 1.48, .88] }), part(sph(.34), '#d9622b', { p: [.52, .5, -.62], s: [.8, 1.5, .8], r: [-.3, 0, -.5] }), part(sph(.2), '#fdf0dc', { p: [.72, .94, -.74] }), ...eyes(1.68, .48, .21)]],
    otter: ['#8a5f43', () => [part(sph(.36), '#ecd5b3', { p: [0, 1.42, .34], s: [1.15, .74, .75] }), part(sph(.12), '#2a1d1a', { p: [0, 1.56, .64], s: [1.25, .8, .8] }), ...[-1, 1].map(k => part(sph(.13), '#74492f', { p: [k * .47, 1.93, -.02], s: [1, 1, .6] })), ...[-1, 1].flatMap(k => [0, 1].map(j => part(cyl(.012, .012, .5, 4), '#f7ead2', { p: [k * .5, 1.44 - j * .09, .48], r: [0, 0, 1.5708 + k * (.12 - j * .22)] }))), part(sph(.3), '#74492f', { p: [0, .16, -.85], s: [.6, .35, 1.8] }), ...eyes(1.72, .47, .22)]],
    hare: ['#cdb08a', () => [...[-1, 1].flatMap(k => [part(sph(.17), '#cdb08a', { p: [k * .2, 2.52, -.06], s: [1, 3.6, .6], r: [-.12, 0, -k * .16] }), part(sph(.1), '#f1c3b4', { p: [k * .205, 2.5, .03], s: [1, 4, .5], r: [-.12, 0, -k * .16] })]), part(sph(.27), '#f5e7cf', { p: [0, 1.42, .38], s: [1.15, .8, .8] }), part(sph(.075), '#d8737b', { p: [0, 1.54, .61] }), part(box(.13, .13, .03), '#ffffff', { p: [0, 1.31, .6] }), part(sph(.22), '#fff', { p: [0, .35, -.74] }), ...eyes(1.7, .47, .22)]],
    frog: ['#6fbf4b', () => [...[-1, 1].flatMap(k => [part(sph(.24), '#6fbf4b', { p: [k * .3, 2.02, .1] }), part(sph(.185), '#fff7d6', { p: [k * .31, 2.05, .2] }), part(sph(.1), '#16211a', { p: [k * .315, 2.06, .33], s: [1.2, .8, 1] })]), part(sph(.5), '#dff0a8', { p: [0, 1.34, .12], s: [1.04, .58, .98] }), part(tor(.4, .028, 6, 24, 2.7), '#2f6b2a', { p: [0, 1.52, .17], r: [2.1, 0, .22 + Math.PI] }), ...[-1, 1].map(k => part(sph(.075), '#f29a8a', { p: [k * .42, 1.45, .42] }))]],
    cat: ['#efb243', () => [...[-1, 1].flatMap(k => [part(cone(.22, .42, 4), '#efb243', { p: [k * .34, 2.08, 0], r: [0, .78, -k * .22] }), part(cone(.12, .26, 4), '#f7b9b0', { p: [k * .33, 2.05, .09], r: [0, .78, -k * .22] })]), ...[-.2, 0, .2].map(x => part(box(.07, .34, .1), '#b86f1c', { p: [x, 2.03 - Math.abs(x) * .3, .22], r: [-.75, 0, -x] })), part(sph(.24), '#fff3dc', { p: [0, 1.44, .38], s: [1.25, .72, .8] }), part(sph(.065), '#d8606a', { p: [0, 1.54, .59] }), part(tor(.42, .085, 8, 20, 3.4), '#efb243', { p: [.45, .55, -.6], r: [0, .7, -.6] }), ...eyes(1.7, .47, .22), ...[-1, 1].map(k => part(sph(.12), '#8fd14f', { p: [k * .22, 1.7, .41], s: [1, 1.1, .7] }))]]
  };
  M.pawn = (kind, color) => {
    const [skin, extra] = HEAD[kind], dark = shade(color, .62), g = new THREE.Group();
    const body = mesh([
      part(cyl(.86, .92, .16, 28), dark, { p: [0, .08, 0] }), part(cyl(.8, .86, .07, 28), color, { p: [0, .19, 0] }),
      part(lathe([[.0, .2], [.66, .2], [.68, .32], [.56, .62], [.4, .98], [.3, 1.18], [0, 1.22]]), color, {}),
      part(lathe([[.665, .2], [.71, .2], [.71, .34], [.66, .36]]), '#fff1cf', {}),
      part(tor(.32, .11, 8, 20), '#fff1cf', { p: [0, 1.12, 0], r: [1.57, 0, 0] }), part(sph(.1), '#ffc145', { p: [0, 1.0, .42] }),
      ...[-1, 1].map(k => part(sph(.17), skin, { p: [k * .5, .74, .24] })),
      part(sph(.58, 22, 18), skin, { p: [0, 1.62, 0], s: [1, .92, .95] }), ...extra()]);
    g.add(body); g.body = body; return g;
  };
  M.hat = () => {
    const g = new THREE.Group(); g.add(mesh([part(cyl(.8, .86, .09, 26), '#24465a', {}), part(lathe([[.5, .02], [.53, .5], [.62, 1.0], [.6, 1.1], [0, 1.16]], 24), '#2e5a72', { r: [0, 0, .08] }), part(cyl(.535, .52, .2, 24), '#e4604e', { p: [0, .16, 0] }), part(box(.3, .42, .16), '#ffc145', { p: [0, .3, .53] })]));
    const l = new THREE.Mesh(box(.2, .3, .06), glow('#fff2b8')); l.position.set(0, .3, .6); g.add(l); return g;
  };

  M.moth = () => {
    const g = new THREE.Group(), body = mesh([part(sph(.42), '#fff8ea', { s: [.85, .85, 1.5] }), part(sph(.36), '#fffdf6', { p: [0, .12, .66] }), part(sph(.3), '#efe4d6', { p: [0, -.05, -.62], s: [.8, .8, 1.3] }), ...[-1, 1].flatMap(k => [part(sph(.13), '#241c3a', { p: [k * .2, .18, .92] }), part(sph(.045), '#fff', { p: [k * .2 + .04, .24, 1.03] }), part(cyl(.02, .03, .7, 5), '#c9b6f2', { p: [k * .22, .58, .85], r: [.5, 0, -k * .4] }), part(sph(.09), '#ffe39a', { p: [k * .36, .88, 1.0] })]), part(sph(.36), '#9a7a58', { p: [0, -.72, .1], s: [1, 1.1, 1] }), part(cone(.2, .3, 8), '#b08d67', { p: [0, -.36, .1] }), part(tor(.13, .05), '#ffc145', { p: [0, -.38, .1], r: [1.57, 0, 0] })]);
    const s = new THREE.Shape(); s.moveTo(0, .3); s.bezierCurveTo(.5, 1.5, 2.3, 1.7, 2.5, .8); s.bezierCurveTo(2.6, .1, 1.6, -.1, 1.1, -.2); s.bezierCurveTo(1.7, -.5, 1.8, -1.5, 1.1, -1.5); s.bezierCurveTo(.5, -1.5, .1, -.8, 0, -.4);
    const wg = new THREE.ShapeGeometry(s, 14), wm = new THREE.MeshStandardMaterial({ color: '#dccbff', emissive: '#a78cf0', emissiveIntensity: .75, side: THREE.DoubleSide, roughness: .6 }), sm = new THREE.MeshBasicMaterial({ color: '#fff3d0', side: THREE.DoubleSide }), rm = new THREE.MeshBasicMaterial({ color: '#7a5fc4', side: THREE.DoubleSide });
    g.wings = [-1, 1].map(k => { const w = new THREE.Group(), m = new THREE.Mesh(wg, wm); w.add(m); for (const [x, y, r] of [[1.55, .75, .34], [1.0, -.9, .22]]) { const a = new THREE.Mesh(new THREE.CircleGeometry(r, 20), rm), b = new THREE.Mesh(new THREE.CircleGeometry(r * .58, 18), sm); a.position.set(x, y, .012); b.position.set(x, y, .024); m.add(a, b); } m.rotation.x = -Math.PI / 2; w.scale.x = k; w.position.set(k * .25, .15, .1); g.add(w); return w; });
    g.add(body); return g;
  };

  // ---- market stalls, three levels, awning in the owner's colour ----
  M.stall = (level, color) => {
    const g = new THREE.Group(), dark = shade(color, .7), wood = '#8a5a3a', wood2 = '#6d4429', P = [], st = [];
    const awning = (y, w, d, n) => { for (let i = 0; i < n; i++) st.push(part(box(w / n + .005, .07, d), i % 2 ? '#fff3d8' : color, { p: [-w / 2 + w / n * (i + .5), y, 0], r: [.26, 0, 0] }), part(cyl(w / n / 2, w / n / 2, .06, 10), i % 2 ? '#fff3d8' : color, { p: [-w / 2 + w / n * (i + .5), y - d * .13, d / 2 * .97], r: [1.57 + .1, 0, 0] })); };
    P.push(part(box(1.35, .1, 1.15), '#a08a6a', { p: [0, .05, 0] }));
    for (const x of [-.56, .56]) for (const z of [-.42, .42]) P.push(part(cyl(.045, .05, 1.15, 7), wood2, { p: [x, .65, z] }));
    P.push(part(box(1.2, .42, .34), wood, { p: [0, .32, .32] }), part(box(1.28, .07, .46), '#c98a5a', { p: [0, .56, .32] }));
    ['#ffc145', '#e4604e', '#7fb24a', '#c9b6f2'].forEach((c, i) => P.push(part(sph(.1, 10, 8), c, { p: [-.42 + i * .28, .68, .34] })));
    awning(1.27, 1.5, 1.25, 5);
    if (level >= 2) { P.push(part(box(1.1, .9, .7), '#f0dcb0', { p: [0, .62, -.28] }), part(box(1.16, .7, .8), '#e8cd96', { p: [0, 1.62, -.22] }), part(cone(.98, .62, 4), dark, { p: [0, 2.26, -.22], r: [0, .785, 0], s: [1, 1, .8], flat: true })); }
    if (level >= 3) { P.push(part(cyl(.42, .5, 1.1, 8), '#f0dcb0', { p: [0, 2.7, -.22], flat: true }), part(cone(.74, .85, 8), color, { p: [0, 3.62, -.22], flat: true }), part(cyl(.025, .025, .8, 5), wood2, { p: [0, 4.3, -.22] }), part(box(.5, .3, .03), '#ffc145', { p: [.27, 4.52, -.22] })); }
    g.add(mesh(P.concat(st)));
    const L = []; const win = (x, y, z, w, h) => L.push(part(box(w, h, .04), '#ffd982', { p: [x, y, z] }));
    if (level >= 2) { win(-.3, 1.62, .19, .24, .34); win(.3, 1.62, .19, .24, .34); } if (level >= 3) win(0, 2.75, .25, .2, .4);
    for (const x of [-.62, .62]) L.push(part(sph(.1, 8, 8), '#ffd982', { p: [x, 1.0, .56] }));
    const lm = new THREE.Mesh(bake(L), M.litMat || (M.litMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))); g.add(lm); g.lit = lm; return g;
  };

  // ---- props that mark the special spaces ----
  M.prop = type => {
    const g = new THREE.Group(), lit = (parts) => { const m = new THREE.Mesh(bake(parts), M.litMat || (M.litMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))); g.add(m); return m; };
    if (type === 'gate') { g.add(mesh([-1.35, 1.35].flatMap(x => [part(cyl(.17, .21, 3, 10), '#d9503f', { p: [x, 1.5, 0], r: [0, 0, -x * .03] }), part(cyl(.3, .34, .3, 10), '#4a4f58', { p: [x, .15, 0] })]).concat([part(box(3.7, .24, .4), '#d9503f', { p: [0, 2.95, 0] }), part(box(4.2, .2, .55), '#2d3b46', { p: [0, 3.18, 0] }), part(box(3, .2, .26), '#d9503f', { p: [0, 2.35, 0] })]))); lit([-1.1, 0, 1.1].map(x => part(sph(.2, 10, 8), x ? '#ffb45a' : '#ffe39a', { p: [x, 2.05, 0], s: [1, 1.25, 1] }))); }
    if (type === 'curio') { g.add(mesh([part(box(1.5, .62, .9), '#7a5fb0', { p: [0, .72, 0] }), part(box(1.6, .1, 1), '#ffc145', { p: [0, 1.05, 0] }), part(lathe([[.0, .62], [.4, .55], [.72, .3], [.86, 0]], 12), '#e4604e', { p: [0, 1.62, 0], flat: true }), ...[-.62, .62].map(x => part(cyl(.05, .05, .7, 6), '#6d4429', { p: [x, 1.36, 0] })), ...[-.5, .5].flatMap(x => [part(cyl(.34, .34, .1, 16), '#6d4429', { p: [x, .36, .5], r: [1.57, 0, 0] }), part(cyl(.1, .1, .14, 10), '#ffc145', { p: [x, .36, .5], r: [1.57, 0, 0] })]), part(box(.34, .34, .34), '#5fc6bd', { p: [-.38, 1.27, .1], r: [0, .4, 0] }), part(sph(.2), '#ff8fcf', { p: [.12, 1.27, .1] }), part(cone(.16, .4, 8), '#7fb24a', { p: [.5, 1.3, .1] })])); lit([part(sph(.13, 8, 8), '#ffe39a', { p: [0, 1.5, .55] })]); }
    if (type === 'geyser') g.add(mesh([part(lathe([[1.0, 0], [.72, .42], [.5, .72], [.36, .7], [.3, .3], [0, .25]], 11), '#7d8f86', { flat: true, j: .16 }), ...[0, 1, 2, 3].map(i => part(sph(.2, 7, 6), '#93a59a', { p: [Math.cos(i * 1.7) * 1.02, .1, Math.sin(i * 1.7) * 1.02], flat: true }))]));
    if (type === 'hollow') { g.add(mesh([part(sph(1.15, 9, 7), '#7d6d5b', { p: [0, .3, -.2], s: [1.15, 1.2, .9], flat: true, j: .15 }), part(sph(.72, 14, 12), '#15131c', { p: [0, .42, .42], s: [1, 1.15, .72] }), part(sph(.5, 7, 6), '#6b8f5a', { p: [-.5, 1.35, -.2], s: [1.4, .5, 1], flat: true }), ...[-.4, 0, .38].map((x, i) => part(cone(.1, .34, 5), '#5c4e42', { p: [x, .98 - Math.abs(x) * .3, .86], r: [Math.PI, 0, 0] }))])); lit([part(sph(.075, 8, 6), '#ffd36b', { p: [-.17, .45, .95] }), part(sph(.075, 8, 6), '#ffd36b', { p: [.17, .45, .95] })]); }
    if (type === 'crab') { g.add(mesh([part(sph(.62, 16, 12), '#e4604e', { p: [0, .55, 0], s: [1.25, .75, .95] }), ...[-1, 1].flatMap(k => [part(sph(.32, 12, 10), '#ee7462', { p: [k * 1.05, 1.0, .28], s: [.8, 1, .7] }), part(cone(.13, .4, 6), '#ee7462', { p: [k * .95, 1.36, .28], r: [0, 0, k * .3] }), part(cone(.1, .34, 6), '#ee7462', { p: [k * 1.2, 1.32, .28], r: [0, 0, -k * .3] }), part(cyl(.08, .1, .5, 6), '#c94c3c', { p: [k * .85, .68, .18], r: [0, 0, -k * .7] }), part(cyl(.05, .05, .34, 6), '#c94c3c', { p: [k * .22, 1.08, .3] }), part(sph(.15), '#fff7e0', { p: [k * .22, 1.3, .32] }), part(sph(.08), '#141a22', { p: [k * .21, 1.31, .44] }), ...[0, 1, 2].map(j => part(cyl(.05, .03, .6, 5), '#c94c3c', { p: [k * (.78 + j * .06), .25, -.3 + j * .28], r: [0, 0, k * .9] }))]), part(cyl(.4, .4, .06, 16), '#24465a', { p: [0, 1.02, -.08] }), part(cyl(.27, .3, .26, 16), '#24465a', { p: [0, 1.15, -.08] }), part(box(.14, .14, .03), '#ffc145', { p: [0, 1.15, .2] })])); }
    if (type === 'lullaby') { g.add(mesh([part(lathe([[.75, 0], [.72, .8], [.5, 1.7], [.2, 2.15], [0, 2.2]], 7), '#93a7ab', { flat: true, j: .1 }), part(sph(.5, 7, 6), '#6b8f5a', { p: [.3, .15, .5], s: [1.5, .5, .8], flat: true })])); const n = lit([part(sph(.14, 8, 8), '#bff3ea', { p: [-.14, .95, .72], s: [1.2, .9, .5] }), part(box(.06, .72, .06), '#bff3ea', { p: [-.02, 1.3, .62], r: [-.2, 0, 0] }), part(box(.34, .1, .06), '#bff3ea', { p: [.13, 1.62, .55], r: [-.2, 0, -.3] })]); g.note = n; }
    if (type === 'summit') { // the lighthouse at the top of town
      g.add(mesh([part(cyl(.72, .98, 2.9, 12), '#f3e4c2', { p: [0, 1.45, 0], flat: true }), part(cyl(.8, .86, .42, 12), '#e4604e', { p: [0, 1.0, 0], flat: true }), part(cyl(.74, .78, .36, 12), '#e4604e', { p: [0, 2.1, 0], flat: true }), part(cyl(1.0, .8, .2, 12), '#4a4f58', { p: [0, 2.98, 0] }), part(cone(.86, .8, 12), '#2e5a72', { p: [0, 4.3, 0], flat: true }), part(sph(.14), '#ffc145', { p: [0, 4.76, 0] }), ...[0, 1, 2, 3, 4, 5].map(i => part(cyl(.035, .035, .8, 5), '#4a4f58', { p: [Math.cos(i * 1.047) * .66, 3.5, Math.sin(i * 1.047) * .66] })), part(box(.5, .8, .1), '#6d4429', { p: [0, .4, .95] })])); lit([part(sph(.5, 14, 12), '#fff0b0', { p: [0, 3.5, 0] }), part(box(.2, .3, .05), '#ffd982', { p: [0, 1.55, .84] })]); }
    return g;
  };

  // ---- town dressing ----
  M.houseParts = v => {
    const cap = ['#e4604e', '#e8a04a', '#a77bd6', '#4fa9c9', '#e87fae'][v % 5];
    if (v < 5) return [part(cyl(.42, .5, .8, 12), '#f3e4c2', { p: [0, .4, 0] }), part(sph(.86, 18, 9), cap, { p: [0, .72, 0], s: [1, .78, 1] }), part(cyl(.84, .5, .14, 18), '#f6d9b0', { p: [0, .7, 0] }), ...[[.35, 1.24, .4], [-.42, 1.18, .3], [.05, 1.38, -.1], [-.1, 1.1, .68], [.62, 1.0, .1]].map(q => part(sph(.13, 8, 6), '#fff3dc', { p: q, s: [1, .6, 1] })), part(box(.24, .42, .08), '#6d4429', { p: [0, .24, .46] })];
    return [part(box(1, .85, .85), '#ecd5a6', { p: [0, .42, 0] }), part(cyl(.001, .82, .72, 4), cap, { p: [0, 1.2, 0], r: [0, .785, 0], flat: true }), part(box(.17, .5, .17), '#8d7a6a', { p: [.27, 1.35, -.1] }), part(box(.24, .46, .06), '#6d4429', { p: [-.22, .24, .44] })];
  };
  M.windowParts = v => v < 5 ? [part(sph(.1, 8, 8), '#ffd982', { p: [.27, .5, .4] }), part(sph(.1, 8, 8), '#ffd982', { p: [-.27, .5, .4] })] : [part(box(.24, .24, .05), '#ffd982', { p: [.22, .5, .43] })];
  M.treeParts = v => v === 0 ? [part(cyl(.09, .13, .7, 6), '#7a5236', { p: [0, .35, 0] }), part(new THREE.IcosahedronGeometry(.56, 1), '#6fa04a', { p: [0, 1.05, 0], flat: true, j: .2 }), part(new THREE.IcosahedronGeometry(.36, 1), '#8dbb55', { p: [.28, 1.4, .1], flat: true, j: .2 })]
    : v === 1 ? [part(cyl(.08, .12, .5, 6), '#6b4830', { p: [0, .25, 0] }), ...[0, 1, 2].map(i => part(cone(.58 - i * .14, .66, 8), ['#3f7a5a', '#4b8c64', '#5c9f70'][i], { p: [0, .7 + i * .38, 0], flat: true, j: .1 }))]
      : [0, 1, 2, 3, 4, 5].map(i => part(sph(.12, 6, 5), i % 2 ? '#8dbb55' : '#a5cc62', { p: [Math.cos(i * 1.047) * .22, .24, Math.sin(i * 1.047) * .22], s: [.6, 2.4, .6], r: [Math.sin(i * 1.047) * .7, 0, -Math.cos(i * 1.047) * .7] }));
})();
