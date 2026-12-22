// ---------- The Thistlebridge dragon (Quentin 12-22: "the dragon still looks quite pixelated, like a blobby structure") ----------
// Built in code. One smooth skin runs from the tail tip to the head along a spine, and the spine bends every frame, so
// the neck, body and tail curve instead of being a row of balls. Bat wings have an arm, a wrist and four fingers with
// skin stretched between them: the beat travels out to the tips, and they fold when it lands.
//   dragonBuild() -> { g, head, mouth, glow, jaw, pose }
//   pose(t, { fly 0..1, beat (wing beats, radians), power 0..1 (how hard it beats), fold 0..1, yaw, rear 0..1, open 0..1, look })
// 28-thistle.js decides where it is and what it is doing. The group is scaled up by the kit (1.5), sizes here are in its own units.
TUNING.dragon = { flap: 3.4, amp: 0.62, whip: 0.62, tail: 0.16 };
TUNING_RANGES.dragon = {
  flap: [1, 8, 0.1, 'Dragon: wing beat speed'], amp: [0.1, 1.1, 0.02, 'Dragon: how far the wings swing'],
  whip: [0, 1.2, 0.02, 'Dragon: how much the wing tips lag'], tail: [0, 0.5, 0.01, 'Dragon: tail swing'],
};
// a smooth curve through [x, value] pairs
function dgCurve(tab) {
  const n = tab.length, m = tab.map((p, i) => { const a = tab[Math.max(0, i - 1)], b = tab[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / ((b[0] - a[0]) || 1); });
  return x => {
    if (x <= tab[0][0]) return tab[0][1]; if (x >= tab[n - 1][0]) return tab[n - 1][1];
    let i = 0; while (x > tab[i + 1][0]) i++;
    const h = tab[i + 1][0] - tab[i][0], u = (x - tab[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * tab[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * tab[i + 1][1] + (u3 - u2) * h * m[i + 1];
  };
}
// overlapping scales: a colour picture (multiplies the skin colour) and a bump direction picture, both tiling
let dgTex = null;
function dgTextures() {
  if (dgTex) return dgTex;
  const N0 = 256, H = new Float32Array(N0 * N0), rows = 8, cols = 8, rh = N0 / rows, cw = N0 / cols;
  for (let y = 0; y < N0; y++) for (let x = 0; x < N0; x++) {
    let best = 0; // the highest scale over this spot: each is a shield that rises towards its rounded lower edge
    for (let r = -1; r <= 1; r++) {
      const row = Math.floor(y / rh) + r, off = (((row % 2) + 2) % 2) * 0.5, u = x / cw - off, dx = (u - Math.floor(u) - 0.5) * 2, v = y / rh - row; // v 0 at the scale's root
      const len = 1.75 * (1 - 0.62 * dx * dx); if (v < 0 || v > len) continue;
      const q = v / len, h = 0.35 + 0.65 * q - 0.35 * dx * dx - (q > 0.86 ? (q - 0.86) * 4.6 : 0); if (h > best) best = h;
    }
    H[y * N0 + x] = best;
  }
  const mk = (fill, srgb) => { const c = document.createElement('canvas'); c.width = c.height = N0; const g = c.getContext('2d'), im = g.createImageData(N0, N0); for (let y = 0; y < N0; y++) for (let x = 0; x < N0; x++) { const o = (y * N0 + x) * 4, p = fill(x, y); im.data[o] = p[0]; im.data[o + 1] = p[1]; im.data[o + 2] = p[2]; im.data[o + 3] = 255; } g.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const at = (x, y) => H[((y + N0) % N0) * N0 + ((x + N0) % N0)];
  dgTex = {
    map: mk((x, y) => { const v = 150 + 105 * Math.min(1, at(x, y) * 1.15); return [v, v * 0.985, v * 0.97]; }, true),
    nor: mk((x, y) => { const a = (at(x - 1, y) - at(x + 1, y)) * 2.2, b = (at(x, y - 1) - at(x, y + 1)) * 2.2, l = Math.hypot(a, b, 1); return [127.5 + a / l * 127, 127.5 + b / l * 127, 127.5 + 127 / l]; }),
  };
  return dgTex;
}
// a tapering tube through points, as plain arrays: { pos, idx, uv, n: rings, seg }
function dgTube(pts, rad, seg = 8, rings = 10, flat = 1) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), R = dgCurve(rad.map((r, i) => [i / (rad.length - 1), r])), pos = [], idx = [], uv = [];
  const fr = c.computeFrenetFrames(rings), len = c.getLength();
  for (let i = 0; i <= rings; i++) {
    const u = i / rings, p = c.getPointAt(u), r = Math.max(0.004, R(u)), a0 = fr.normals[i], b0 = fr.binormals[i];
    for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r * flat; pos.push(p.x + a0.x * x + b0.x * y, p.y + a0.y * x + b0.y * y, p.z + a0.z * x + b0.z * y); uv.push(j / seg * 2, u * len / 3); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + 1, d = a + seg + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
  return { pos, idx, uv };
}
function dgGeo(o) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx); g.computeVertexNormals(); return g; }

function dragonBuild() {
  const V3 = T.Vector3, tex = dgTextures(), g = new T.Group();
  const C = { back: new T.Color(0x4a0b0d), side: new T.Color(0xb3201a), belly: new T.Color(0xe0a045), horn: new T.Color(0xe9dcbc), tip: new T.Color(0x3a2a20), skin: new T.Color(0xc8481c), vein: new T.Color(0x7a1712) };
  const scales = new T.MeshStandardMaterial({ vertexColors: true, map: tex.map, normalMap: tex.nor, normalScale: new T.Vector2(0.9, 0.9), roughness: 0.46, metalness: 0.05, emissive: 0x4a0c08, emissiveIntensity: 0.5 });
  const hornM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, emissive: 0x2a2015, emissiveIntensity: 0.3 });
  const wingM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide, emissive: 0x8a2a0c, emissiveIntensity: 0.4 }); // (a little of its own light: thin skin with the sky behind it)
  const mouthM = new T.MeshStandardMaterial({ color: 0x6b1220, roughness: 0.6 }), black = new T.MeshBasicMaterial({ color: 0x120604 }), eyeM = new T.MeshBasicMaterial({ color: 0xffc21a });
  const add = (parent, geo, m) => { const o = new T.Mesh(geo, m); o.castShadow = true; parent.add(o); return o; };
  const paint = (geo, f) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color(); for (let i = 0; i < p.count; i++) { f(col, p.getX(i), p.getY(i), p.getZ(i), i); col.toArray(c, i * 3); } geo.setAttribute('color', new T.BufferAttribute(c, 3)); return geo; };
  const near = (geo, r = 60) => { geo.boundingSphere = new T.Sphere(new V3(0, 8, 0), r); return geo; };

  // ----- the skin: rings along the spine, s = metres from the shoulders (+ to the head, - to the tail) -----
  const S0 = -30, S1 = 12.4, DS = 0.3, NR = Math.round((S1 - S0) / DS) + 1, SEG = 24, K0 = Math.round(-S0 / DS); // K0: the ring at the shoulders
  const wT = dgCurve([[-30, 0.08], [-25, 0.32], [-20, 0.6], [-15, 0.95], [-11, 1.4], [-8.5, 1.95], [-6.5, 2.2], [-4, 2.25], [-1.5, 2.7], [1, 2.55], [3, 1.85], [5, 1.35], [8, 1.05], [11, 0.95], [12.4, 1.05]]);
  const hT = dgCurve([[-30, 0.08], [-25, 0.34], [-20, 0.66], [-15, 1.05], [-11, 1.55], [-8.5, 2.05], [-6.5, 2.3], [-4, 2.4], [-1.5, 3.1], [1, 3.0], [3, 2.15], [5, 1.55], [8, 1.2], [11, 1.05], [12.4, 1.1]]);
  const nV = NR * (SEG + 1), loc = new Float32Array(nV * 2), ln = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), col = new Float32Array(nV * 3), idx = [], cc = new T.Color();
  for (let i = 0; i < NR; i++) {
    const s = S0 + i * DS, w = wT(s), h = hT(s), dw = (wT(s + 0.1) - wT(s - 0.1)) / 0.2, ph = ((s / 0.9) % 1 + 1) % 1; // ph: where along a belly plate
    for (let j = 0; j <= SEG; j++) {
      const a = j / SEG * Math.PI * 2, o = i * (SEG + 1) + j, sn = Math.sin(a), cs = Math.cos(a), under = Math.max(0, Math.min(1, (-cs - 0.6) / 0.08)); // under: the belly's plates
      const k = 1 + under * (0.07 * ph - 0.02), ridge = Math.pow(Math.max(0, cs), 14) * 0.12;
      loc[o * 2] = sn * w * k; loc[o * 2 + 1] = cs * h * (cs < 0 ? 0.93 : 1) * k + ridge * h;
      const nx = sn / w, ny = cs / h, l = Math.hypot(nx, ny), nz = -dw - under * 0.3; ln[o * 3] = nx / l; ln[o * 3 + 1] = ny / l; ln[o * 3 + 2] = nz;
      uv[o * 2] = j / SEG * 4; uv[o * 2 + 1] = -s / 3.2;
      cc.copy(C.side).lerp(C.back, Math.max(0, Math.min(1, (cs - 0.05) / 0.75))).lerp(C.belly, under); if (under > 0.5) cc.multiplyScalar(0.68 + 0.42 * ph);
      const band = Math.sin(s * 1.9 + Math.sin(a * 2) * 0.8); if (cs > -0.45) cc.multiplyScalar(1 + band * 0.1); // faint stripes
      cc.toArray(col, o * 3);
      if (i < NR - 1 && j < SEG) { const b = o + 1, d = o + SEG + 1, e = d + 1; idx.push(o, d, b, b, d, e); }
    }
  }
  const skin = new T.BufferGeometry(); skin.setAttribute('position', new T.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(T.DynamicDrawUsage)); skin.setAttribute('normal', new T.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(T.DynamicDrawUsage));
  skin.setAttribute('uv', new T.BufferAttribute(uv, 2)); skin.setAttribute('color', new T.BufferAttribute(col, 3)); skin.setIndex(idx); add(g, near(skin), scales);
  // ----- the crest: swept-back blades down the neck, back and tail, and the spade on the tail's end; each rides on one ring -----
  const cr = { ring: [], loc: [], ln: [], col: [], idx: [] };
  const blade = (s, H0, L, W, side = 0) => { // side: 0 up, +-1 sideways (the spade)
    const ring = Math.max(0, Math.min(NR - 1, Math.round((s - S0) / DS))), y0 = side ? 0 : hT(s) * 1.02, P0 = [[0, y0 - 0.15, L * 0.55], [W, y0 - 0.2, 0], [0, y0 - 0.15, -L * 0.45], [-W, y0 - 0.2, 0], [0, y0 + H0, -L * 0.95], [0, y0 + H0 * 0.62, -L * 0.12]];
    const Q = side ? P0.map(([x, y, z]) => [side * y, x, z]) : P0;
    for (const [a, b, c] of [[0, 1, 5], [1, 4, 5], [1, 2, 4], [2, 3, 4], [3, 5, 4], [3, 0, 5]]) {
      const A = new V3(...Q[a]), B = new V3(...Q[b]), D = new V3(...Q[c]), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), mid = A.clone().add(B).add(D).divideScalar(3); let tri = [A, B, D], hi = [a, b, c];
      if ((side ? n.y * mid.y : n.x * mid.x) < 0) { n.negate(); tri = [A, D, B]; hi = [a, c, b]; }
      tri.forEach((p, i) => { cr.idx.push(cr.ring.length); cr.ring.push(ring); cr.loc.push(p.x, p.y, p.z); cr.ln.push(n.x, n.y, n.z); cc.copy(hi[i] >= 4 ? C.horn : C.back).multiplyScalar(hi[i] === 5 ? 0.7 : 1); cr.col.push(cc.r, cc.g, cc.b); });
    }
  };
  const bh = dgCurve([[-28, 0.3], [-20, 0.55], [-10, 1.0], [-3, 1.5], [1, 1.55], [5, 1.05], [11, 0.65]]);
  for (let s = 11.2; s > -27.5; s -= 0.75 + bh(s) * 0.45) blade(s, bh(s), 0.75 + bh(s) * 0.75, 0.1 + bh(s) * 0.09);
  for (const sd of [-1, 1]) { blade(-28.6, 1.9, 3.4, 0.16, sd); blade(-26.9, 0.8, 1.5, 0.12, sd); }
  const crest = new T.BufferGeometry(), nC = cr.ring.length; crest.setAttribute('position', new T.BufferAttribute(new Float32Array(nC * 3), 3).setUsage(T.DynamicDrawUsage)); crest.setAttribute('normal', new T.BufferAttribute(new Float32Array(nC * 3), 3).setUsage(T.DynamicDrawUsage)); crest.setAttribute('color', new T.Float32BufferAttribute(cr.col, 3)); crest.setIndex(cr.idx); add(g, near(crest), hornM);

  // ----- the head: skull and a jaw that opens -----
  const head = new T.Group(), jaw = new T.Group(); g.add(head); jaw.position.set(0, -0.5, 0.1); head.add(jaw);
  const lump = (rows, seg = 20, rings = 26) => { // rows: [z, half width, top, bottom]
    const f = [1, 2, 3].map(k => dgCurve(rows.map(r => [r[0], r[k]]))), a0 = rows[0][0], a1 = rows[rows.length - 1][0], pos = [], ix = [], u2 = [];
    for (let i = 0; i <= rings; i++) { const z = a0 + (a1 - a0) * i / rings, w = f[0](z), t = f[1](z), b = f[2](z), m = (t + b) / 2, h = (t - b) / 2;
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a), sq = v => Math.sign(v) * Math.pow(Math.abs(v), 0.72); pos.push(sq(sn) * w * (cs > 0 ? 1 - 0.18 * cs : 1), m + sq(cs) * h, z); u2.push(j / seg * 3, -z / 3); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const o = i * (seg + 1) + j, b = o + 1, d = o + seg + 1; ix.push(o, d, b, b, d, d + 1); }
    for (const [i, flip] of [[0, 1], [rings, 0]]) { const c = pos.length / 3; pos.push(0, (f[1](i ? a1 : a0) + f[2](i ? a1 : a0)) / 2, i ? a1 : a0); u2.push(0, 0); for (let j = 0; j < seg; j++) { const o = i * (seg + 1) + j; if (flip) ix.push(c, o, o + 1); else ix.push(c, o + 1, o); } }
    return dgGeo({ pos, idx: ix, uv: u2 });
  };
  const skull = lump([[-1.5, 0.95, 0.95, -1.05], [-0.6, 1.4, 1.35, -0.85], [0.4, 1.55, 1.5, -0.5], [1.1, 1.3, 1.3, -0.42], [1.9, 0.95, 0.72, -0.4], [2.9, 0.82, 0.52, -0.4], [3.8, 0.86, 0.62, -0.42], [4.5, 0.62, 0.42, -0.4], [4.8, 0.3, 0.12, -0.3]]);
  add(head, paint(skull, (c, x, y, z) => { c.copy(C.side).lerp(C.back, Math.max(0, Math.min(1, (y - 0.1) / 0.9))); if (y < -0.32 && z > 0.5) c.copy(C.vein); }), scales);
  add(jaw, paint(lump([[-0.9, 0.95, 0.1, -0.75], [0, 1.2, 0.08, -0.85], [1, 1.0, 0.06, -0.72], [2.2, 0.76, 0.05, -0.52], [3.4, 0.68, 0.06, -0.45], [4.1, 0.46, 0.1, -0.32], [4.4, 0.2, 0.08, -0.1]]), (c, x, y) => { c.copy(y < -0.2 ? C.belly : C.side); if (y > 0.02) c.copy(C.vein); }), scales);
  const tongue = add(jaw, dgGeo(dgTube([[0, 0.12, 0.2], [0, 0.3, 1.6], [0, 0.16, 2.9], [0, 0.34, 3.7]], [0.4, 0.36, 0.26, 0.04], 8, 10, 1)), mouthM); tongue.castShadow = false;
  // horns, cheek spikes, brows, teeth, claws: bone, darker towards the tip
  const bone = (parent, pts, rad, seg = 8, rings = 10) => { const n = (rings + 1) * (seg + 1); return add(parent, paint(dgGeo(dgTube(pts, rad, seg, rings)), (c, x, y, z, i) => { const u = i / n; c.copy(C.horn).lerp(C.tip, u * u * 0.85).multiplyScalar(0.86 + 0.14 * Math.cos(u * 60)); }), hornM); };
  const plain = (parent, pts, rad, c0, seg = 8, rings = 10) => add(parent, paint(dgGeo(dgTube(pts, rad, seg, rings)), c => c.copy(c0)), scales);
  for (const x of [-1, 1]) {
    bone(head, [[x * 0.75, 1.1, -0.3], [x * 1.15, 1.9, -1.6], [x * 1.55, 2.35, -3.2], [x * 1.5, 3.1, -4.9]], [0.42, 0.36, 0.24, 0.02], 10, 16);
    bone(head, [[x * 1.25, 0.35, -0.7], [x * 1.75, 0.45, -1.6], [x * 2.05, 0.8, -2.6]], [0.27, 0.2, 0.02]);
    bone(head, [[x * 1.2, -0.45, -0.7], [x * 1.65, -0.65, -1.4], [x * 1.8, -0.6, -2.2]], [0.22, 0.15, 0.02]);
    plain(head, [[x * 1.05, 0.95, -0.5], [x * 1.18, 1.18, 0.4], [x * 1.04, 1.02, 1.25], [x * 0.7, 0.6, 2.1]], [0.12, 0.25, 0.22, 0.04], C.back, 8, 12); // brow
    const eye = new T.Mesh(new T.SphereGeometry(0.34, 14, 10), eyeM); eye.position.set(x * 1.12, 0.78, 0.98); eye.scale.set(0.62, 0.8, 1.15); eye.rotation.y = x * -0.35; head.add(eye);
    const slit = new T.Mesh(new T.SphereGeometry(0.3, 8, 8), black); slit.position.set(x * 1.3, 0.78, 1.04); slit.scale.set(0.22, 0.82, 0.26); head.add(slit);
    const nos = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), black); nos.position.set(x * 0.44, 0.4, 4.3); nos.scale.set(0.55, 0.5, 0.9); head.add(nos);
    plain(head, [[x * 0.56, 0.3, 3.2], [x * 0.58, 0.46, 3.9], [x * 0.4, 0.34, 4.5]], [0.06, 0.18, 0.08], C.side, 7, 8);
    for (let k = 0; k < 7; k++) { const z = 1.3 + k * 0.5, w = z < 2 ? 0.98 : z < 4 ? 0.76 : 0.56, l = [0.5, 0.42, 0.46, 0.38, 0.5, 0.85, 0.5][k]; bone(head, [[x * w, -0.32, z], [x * w * 1.02, -0.36 - l * 0.6, z + 0.03], [x * w * 0.95, -0.38 - l, z - 0.06]], [0.13, 0.09, 0.01], 6, 4); }
    for (let k = 0; k < 6; k++) { const z = 1.2 + k * 0.5, w = z < 2 ? 0.8 : 0.56, l = [0.34, 0.3, 0.34, 0.3, 0.36, 0.7][k]; bone(jaw, [[x * w, 0.02, z], [x * w * 1.03, l * 0.6, z], [x * w, 0.04 + l, z - 0.05]], [0.11, 0.08, 0.01], 6, 4); }
  }
  bone(jaw, [[0, -0.42, 3.4], [0, -0.85, 3.2], [0, -1.25, 2.7]], [0.2, 0.13, 0.01]); // chin spike
  const mouth = new T.Object3D(); mouth.position.set(0, -0.5, 4.1); head.add(mouth);
  const glow = new T.Mesh(new T.SphereGeometry(1, 14, 10), new T.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); glow.position.set(0, -0.45, 3.1); glow.scale.setScalar(0.01); head.add(glow);

  // ----- legs: thigh, shin and a clawed foot -----
  const legs = [];
  for (const x of [-1, 1]) for (const hind of [0, 1]) {
    const a = new T.Group(), b = new T.Group(), f = new T.Group(), L1 = hind ? 3.7 : 3.4, L2 = hind ? 3.4 : 3.2, B = hind ? 1.75 : 1.3; g.add(a); a.add(b); b.add(f); b.position.y = -L1; f.position.y = -L2;
    const lp = (geo, m0) => paint(geo, (c, px, py) => c.copy(C.side).lerp(C.back, m0 + 0.35 * Math.min(1, Math.max(0, -py / L1))));
    add(a, lp(dgGeo(dgTube([[-x * 0.3, 1.5, hind ? 0.1 : 0], [0, 0.4, hind ? 0.15 : 0], [0, -L1 * 0.55, 0], [0, -L1, 0], [0, -L1 - 0.25, 0]], [B * 0.55, B, B * 0.78, B * 0.46, B * 0.3], 14, 14)), 0.1), scales);
    add(b, lp(dgGeo(dgTube([[0, 0.35, 0], [0, -0.1, 0], [0, -L2 * 0.4, hind ? -0.2 : -0.1], [0, -L2, 0]], [B * 0.32, B * 0.5, B * 0.42, B * 0.25], 12, 12)), 0.25), scales);
    if (hind) bone(b, [[0, -0.6, -0.4], [0, -0.7, -1.1], [0, -0.4, -1.6]], [0.2, 0.13, 0.01], 6, 6);
    for (const k of [-1, 0, 1, 2]) { // three toes forward, one back
      const an = k === 2 ? Math.PI : k * 0.48, ux = Math.sin(an), uz = Math.cos(an), l = k === 2 ? 0.9 : 1.45;
      add(f, lp(dgGeo(dgTube([[0, 0.25, 0], [ux * l * 0.45, 0.2, uz * l * 0.45], [ux * l, -0.18, uz * l]], [B * 0.27, 0.32, 0.2], 8, 8)), 0.4), scales);
      bone(f, [[ux * l * 0.93, -0.1, uz * l * 0.93], [ux * l * 1.25, 0.02, uz * l * 1.25], [ux * l * 1.62, -0.38, uz * l * 1.62]], [0.2, 0.16, 0.01], 7, 6);
    }
    legs.push({ a, b, f, x, hind });
  }

  // ----- wings, laid out flat twice (spread and folded) and blended, then bent by the beat -----
  // right wing: x out from the shoulder, y up, z forward
  const SPREAD = { S: [0, 0, 0], E: [6.2, 0.5, -1.7], W: [12.4, 0.7, 1.9], F1: [25.5, 0, -2.4], F2: [23, 0, -9.6], F3: [17.4, 0, -13.6], F4: [10.6, 0, -13.4], M: [5.2, -0.3, -11.6], B: [0.35, -1.3, -9.2], bow: 1.5 };
  const FOLDED = { S: [0, 0, 0], E: [2.3, 2.3, -5.2], W: [3.5, 5.6, 0.6], F1: [4.2, 3.0, -16.8], F2: [4.0, 1.5, -15.6], F3: [3.5, 0.3, -13.8], F4: [2.9, -0.6, -12.0], M: [1.7, -1.0, -10.2], B: [0.35, -1.3, -8.6], bow: 0.7 };
  const wing = L => { // the same list of points for either layout
    const v = a => new V3(...a), P1 = Object.fromEntries(Object.entries(L).filter(([k]) => k !== 'bow').map(([k, a]) => [k, v(a)])), out = [], tris = [], cols = [];
    const strut = (a, b, bow) => u => { const p = a.clone().lerp(b, u); p.z += Math.sin(u * Math.PI) * bow; p.x += Math.sin(u * Math.PI) * bow * 0.35; return p; };
    const F = [strut(P1.W, P1.F1, L.bow), strut(P1.W, P1.F2, L.bow), strut(P1.W, P1.F3, L.bow * 0.8), strut(P1.W, P1.F4, L.bow * 0.5)], eM = strut(P1.E, P1.M, 0), sB = strut(P1.S, P1.B, 0);
    const sheet = (e0, e1, scal, sag, nu = 12, nv = 10) => { const o = out.length;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const vv = j / nv, uu = i / nu * (1 - scal * Math.sin(vv * Math.PI)), p = e0(uu).lerp(e1(uu), vv); p.y -= sag * Math.sin(vv * Math.PI) * Math.sin(Math.min(1, uu * 1.1) * Math.PI * 0.8); out.push(p);
        const edge = Math.pow(Math.abs(vv * 2 - 1), 3), vein = Math.pow(Math.max(0, Math.sin(vv * 18 + uu * 5)), 10) * 0.35; cc.copy(C.skin).lerp(C.vein, Math.min(1, edge * 0.75 + vein + (i === nu ? 0.55 : 0))).multiplyScalar(0.72 + 0.4 * uu); cols.push(cc.r, cc.g, cc.b); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, d = a + nu + 1; tris.push(a, d, b, b, d, d + 1); } };
    sheet(F[0], F[1], 0.17, 0.8); sheet(F[1], F[2], 0.17, 0.8); sheet(F[2], F[3], 0.17, 0.8); sheet(F[3], eM, 0.13, 0.7); sheet(eM, sB, 0.1, 0.5);
    const lead = u => (u < 0.5 ? P1.S.clone().lerp(P1.E, u * 2) : P1.E.clone().lerp(P1.W, u * 2 - 1)); sheet(u => lead(u), u => P1.S.clone().lerp(P1.W, u).add(new V3(0, 0, Math.sin(u * Math.PI) * -0.5)), 0, 0.2, 12, 3);
    // the bones (after the skin, so they can carry their own colour)
    const rod = (pts, rad, c0, seg = 8, rings = 12) => { const o = out.length, t = dgTube(pts.map(p => p.toArray()), rad, seg, rings); for (let i = 0; i < t.pos.length; i += 3) { out.push(new V3(t.pos[i], t.pos[i + 1], t.pos[i + 2])); cc.copy(c0); cols.push(cc.r, cc.g, cc.b); } for (const k of t.idx) tris.push(k + o); };
    rod([P1.S.clone().add(new V3(-0.6, -0.3, 0)), P1.S.clone().lerp(P1.E, 0.35), P1.E], [1.0, 0.95, 0.5], C.back, 10); rod([P1.E, P1.E.clone().lerp(P1.W, 0.4).add(new V3(0, 0.1, 0)), P1.W], [0.52, 0.6, 0.42], C.back, 10);
    F.forEach((f, i) => rod([0, 0.2, 0.4, 0.6, 0.8, 1.015].map(f), [0.36, 0.27, 0.22, 0.2, 0.13, 0.03].map(r => r * (1 - i * 0.08)), i ? C.back : C.side, 7, 14));
    rod([P1.W, P1.W.clone().add(new V3(0.3, 0.7, 1.2)), P1.W.clone().add(new V3(0.9, 0.3, 2.3))], [0.36, 0.24, 0.02], C.horn, 7, 6); // the thumb claw
    return { out, tris, cols };
  };
  const wA = wing(SPREAD), wB = wing(FOLDED), nW = wA.out.length, wings = [];
  for (const sx of [-1, 1]) {
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(nW * 3), 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute('color', new T.Float32BufferAttribute(wA.cols, 3));
    const tr = sx > 0 ? wA.tris : wA.tris.slice(); if (sx < 0) for (let i = 0; i < tr.length; i += 3) { const k = tr[i]; tr[i] = tr[i + 1]; tr[i + 1] = k; } geo.setIndex(tr);
    const hinge = new T.Group(); hinge.position.set(sx * 1.7, 0, 0); g.add(hinge); add(hinge, near(geo), wingM); wings.push({ hinge, geo, sx });
  }

  // the still pieces of each part become one mesh per material (about 90 pieces down to 25)
  for (const grp of [head, jaw, ...legs.flatMap(l => [l.a, l.b, l.f])]) for (const m of [scales, hornM]) {
    const list = grp.children.filter(o => o.isMesh && o.material === m); if (list.length < 2) continue;
    const o = { position: [], normal: [], uv: [], color: [] }, ix = []; let n = 0;
    for (const q of list) { const a = q.geometry.attributes; for (const k in o) for (const v of a[k].array) o[k].push(v); for (const i of q.geometry.index.array) ix.push(i + n); n += a.position.count; grp.remove(q); q.geometry.dispose(); }
    const geo = new T.BufferGeometry(); for (const k in o) geo.setAttribute(k, new T.Float32BufferAttribute(o[k], k === 'uv' ? 2 : 3)); geo.setIndex(ix); add(grp, geo, m);
  }

  // ----- the pose -----
  const RP = Array.from({ length: NR }, () => ({ p: new V3(), f: new V3(), u: new V3(), r: new V3() })), M4 = new T.Matrix4(), hq = new T.Quaternion(), ax = new V3(1, 0, 0);
  const neckStand = dgCurve([[0, 0.1], [2, 0.42], [4, 0.85], [6.5, 1.05], [9, 0.7], [11, 0.1], [12.4, -0.1]]), neckFly = dgCurve([[0, 0.02], [3, 0.2], [6, 0.34], [9, 0.2], [12.4, -0.06]]);
  const tailStand = dgCurve([[-30, -0.35], [-22, -0.05], [-15, 0.12], [-10, 0.5], [-6, 0.12], [0, 0.03]]); // (nose-up angle of the spine there: + means the tail goes down as it goes back)
  const TX = new Float32Array(29), TY = new Float32Array(29), TH = new Float32Array(29), mix = (a, b, u) => a + (b - a) * u;
  const pose = (t, o = {}) => {
    const K = TUNING.dragon, fly = o.fly || 0, beat = o.beat || 0, pw = o.power == null ? fly : o.power, fold = o.fold || 0, yaw = o.yaw || 0, rear = o.rear || 0, open = o.open || 0;
    const rootY = mix(7.6, 7.2, fly) - Math.sin(beat - 0.5) * 0.75 * pw + Math.sin(t * 1.3) * 0.06 * (1 - fly), root = RP[K0];
    const frame = (i, pit, yw) => { const q = RP[i], cp = Math.cos(pit), sp = Math.sin(pit), cy = Math.cos(yw), sy = Math.sin(yw); q.f.set(sy * cp, sp, cy * cp); q.r.set(cy, 0, -sy); q.u.set(-sy * sp, cp, -cy * sp); };
    root.p.set(0, rootY, 3); const lift = 0.05 * fly + Math.sin(beat + 0.4) * 0.05 * pw; frame(K0, lift, 0);
    for (let i = K0 + 1; i < NR; i++) { const s = (i - K0) * DS, u = s / S1; frame(i, lift + mix(neckStand(s), neckFly(s), fly) + rear * 0.3 * Math.sin(u * Math.PI) + Math.sin(t * 1.3 + u * 2) * 0.035 + Math.sin(beat - u * 2) * 0.07 * pw, yaw * smooth01(u * 1.15) + Math.sin(t * 0.9 + u) * 0.04); RP[i].p.copy(RP[i - 1].p).addScaledVector(RP[i].f, DS); }
    for (let i = K0 - 1; i >= 0; i--) { const s = (i - K0) * DS, u = Math.max(0, (-s - 7) / 23); frame(i, lift + mix(tailStand(s), 0.1 * u - 0.02, fly) + Math.sin(beat - u * 3.2) * 0.13 * u * pw, (Math.sin(t * 1.5 - u * 3.4) * K.tail * 3.2 + (1 - fly) * 0.5) * u); RP[i].p.copy(RP[i + 1].p).addScaledVector(RP[i].f, -DS); }
    { const pa = skin.attributes.position.array, na = skin.attributes.normal.array;
      for (let i = 0; i < NR; i++) { const q = RP[i]; for (let j = 0; j <= SEG; j++) { const k = i * (SEG + 1) + j, x = loc[k * 2], y = loc[k * 2 + 1], a = ln[k * 3], b = ln[k * 3 + 1], c = ln[k * 3 + 2], w = k * 3;
        pa[w] = q.p.x + q.r.x * x + q.u.x * y; pa[w + 1] = q.p.y + q.r.y * x + q.u.y * y; pa[w + 2] = q.p.z + q.r.z * x + q.u.z * y; na[w] = q.r.x * a + q.u.x * b + q.f.x * c; na[w + 1] = q.r.y * a + q.u.y * b + q.f.y * c; na[w + 2] = q.r.z * a + q.u.z * b + q.f.z * c; } }
      skin.attributes.position.needsUpdate = skin.attributes.normal.needsUpdate = true; }
    { const pa = crest.attributes.position.array, na = crest.attributes.normal.array;
      for (let k = 0; k < nC; k++) { const q = RP[cr.ring[k]], w = k * 3, x = cr.loc[w], y = cr.loc[w + 1], z = cr.loc[w + 2], a = cr.ln[w], b = cr.ln[w + 1], c = cr.ln[w + 2];
        pa[w] = q.p.x + q.r.x * x + q.u.x * y + q.f.x * z; pa[w + 1] = q.p.y + q.r.y * x + q.u.y * y + q.f.y * z; pa[w + 2] = q.p.z + q.r.z * x + q.u.z * y + q.f.z * z; na[w] = q.r.x * a + q.u.x * b + q.f.x * c; na[w + 1] = q.r.y * a + q.u.y * b + q.f.y * c; na[w + 2] = q.r.z * a + q.u.z * b + q.f.z * c; }
      crest.attributes.position.needsUpdate = crest.attributes.normal.needsUpdate = true; }
    const E = RP[NR - 1]; head.position.copy(E.p).addScaledVector(E.f, 0.9); M4.makeBasis(E.r, E.u, E.f); head.quaternion.setFromRotationMatrix(M4).multiply(hq.setFromAxisAngle(ax, (o.look == null ? 0.12 : o.look) - rear * 0.35)); // (look: nose down, radians)
    jaw.rotation.x = 0.06 + open * 0.62;
    // legs: standing, or tucked up and trailing
    const sway = Math.sin(beat - 0.8) * 0.12 * pw;
    for (const l of legs) { l.a.position.set(l.x * (l.hind ? 1.75 : 1.95), rootY - (l.hind ? 0.9 : 1.1), l.hind ? -4.2 : 3.2); l.a.rotation.set(l.hind ? mix(-0.62, 1.18, fly) + sway : mix(0.42, 0.95, fly) + sway, 0, l.x * mix(0.12, 0.16, fly)); l.b.rotation.x = l.hind ? mix(1.05, 0.42, fly) : mix(-0.62, -2.05, fly) - sway; l.f.rotation.x = l.hind ? mix(-0.43, 0.75, fly) : mix(0.2, 0.9, fly); }
    // wings
    const swing = mix(0.1, 0.16, fly) + Math.sin(beat) * K.amp * pw + (1 - fly) * (1 - fold) * 0.25 + Math.sin(t * 1.3) * 0.03 * (1 - pw), whip = Math.sin(beat - 1.15) * K.whip * pw - 0.1 * fly, twist = Math.cos(beat - 0.3) * 0.13 * pw, puff = Math.cos(beat) * 0.9 * pw;
    TX[0] = TY[0] = 0; TH[0] = swing; for (let i = 1; i < 29; i++) { const a = swing + whip * Math.pow(i / 26, 1.3); TX[i] = TX[i - 1] + Math.cos(a); TY[i] = TY[i - 1] + Math.sin(a); TH[i] = a; }
    for (const w of wings) { w.hinge.position.y = rootY + 1.9;  w.hinge.position.z = 2.6; const pa = w.geo.attributes.position.array;
      for (let i = 0; i < nW; i++) { const A = wA.out[i], B = wB.out[i], x = A.x + (B.x - A.x) * fold, z = A.z + (B.z - A.z) * fold; let y = A.y + (B.y - A.y) * fold;
        const xs = Math.max(0, Math.min(27.99, x)), k = xs | 0, f = xs - k, back = Math.min(0, z), th = TH[k] + (TH[k + 1] - TH[k]) * f, side = Math.min(1, xs / 14); y += back * twist * side + puff * side * Math.min(1, -back / 8) * 0.8;
        pa[i * 3] = w.sx * (TX[k] + (TX[k + 1] - TX[k]) * f + (x - xs) - Math.sin(th) * y); pa[i * 3 + 1] = TY[k] + (TY[k + 1] - TY[k]) * f + Math.cos(th) * y; pa[i * 3 + 2] = z; }
      w.geo.attributes.position.needsUpdate = true; w.geo.computeVertexNormals(); }
  };
  pose(0, { fly: 1 });
  return { g, head, mouth, glow, jaw, pose };
}
