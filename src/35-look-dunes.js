// ---------- Sunfall Dunes look pass (Quentin 12-18: "render" it, with "so much more parts and pieces") ----------
// Dresses the desert after its kit (03-x-kit-dunes.js) has built it: nothing here touches the roads, heights,
// banks or anything a car can hit, only what you see. Built from merged, instanced props (34-look.js) so a
// few thousand pieces cost a few dozen draw calls, and the kit's own plain scenery is baked into a handful
// of meshes at the end (bakeColours), which more than pays for the new pieces on the TV box.
//   Hero sets: the start gate (two temple pylons and a lintel framing the SUNFALL DUNES banner) with a royal
//   viewing pavilion full of spectators; an avenue of sphinxes up to the pyramid, which gets carved stone,
//   gold, braziers and a gate; two seated colossi cut into a cliff at Temple bend; a pair of giant stone
//   legs by the Statue leap; a rock arch and stacked rock towers on the climb; reeds, lily pads, flamingos
//   and a jetty at the oasis; three great pyramids on the horizon; hot-air balloons, circling vultures
//   and a flying carpet in the sky.
//   Everywhere: palms, shrubs, grass tufts, rocks, pots, crates, barrels, bones, wells, watchtowers.
//   The sand gets soft wind ripples in its shading (no extra geometry).
const LOOK_DUNES = { mats: [], glowMats: [], sky: [], birds: [], carpet: null, built: false };
const lookDunesBaseKit = KITS.dunes;
KITS.dunes = function (def) {
  lookDunesBaseKit(def);
  try { lookDunesDress(def); } catch (e) { console.warn('dunes look pass:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); lookDunesTick(dt, t); };
};
// the day's night factor drives windows, lamps and braziers on the new props
function lookDunesNight() {
  const D = DUNES, n = D.skyU ? D.skyU.night.value : 0, st = D.skyU ? D.skyU.storm.value : 0, k = Math.max(n, st * 0.5);
  for (const m of LOOK_DUNES.glowMats) m.userData.glow.value = k;
  if (LOOK_DUNES.fire) LOOK_DUNES.fire.material.opacity = 0.25 + 0.75 * k;
  if (LOOK_DUNES.lamps) LOOK_DUNES.lamps.material.opacity = dsm(0.15, 0.7, k);
}
function lookDunesTick(dt, t) {
  if (!curTrack || curTrack.id !== 'dunes' || !LOOK_DUNES.built) return;
  lookDunesNight();
  const L = LOOK_DUNES;
  for (const b of L.sky) { b.a += dt * b.v; b.g.position.set(b.cx + Math.cos(b.a) * b.r, b.y + Math.sin(t * 0.3 + b.ph) * 3, b.cz + Math.sin(b.a) * b.r); }
  for (const b of L.birds) { b.a += dt * b.v; const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r; b.g.position.set(x, b.y + Math.sin(t * 0.7 + b.ph) * 4, z); b.g.rotation.set(0, -b.a + (b.v > 0 ? 0 : Math.PI), b.v > 0 ? 0.35 : -0.35);
    const f = Math.sin(t * 2.2 + b.ph) * 0.35; b.wl.rotation.z = 0.15 + f; b.wr.rotation.z = -0.15 - f; }
  if (L.carpet) { const c = L.carpet; c.a += dt * 0.16; const x = c.cx + Math.cos(c.a) * c.r, z = c.cz + Math.sin(c.a) * c.r * 0.6;
    c.g.position.set(x, c.y + Math.sin(t * 1.3) * 2.5, z); c.g.rotation.set(Math.sin(t * 2) * 0.05, -c.a - Math.PI / 2, Math.sin(t * 1.3) * 0.12, 'YXZ');
    const a = c.g.userData.wave; if (a) { const p = a.attributes.position, b = a.userData.base; for (let i = 0; i < p.count; i++) p.setY(i, b[i * 3 + 1] + Math.sin(t * 5 + b[i * 3 + 2] * 0.9) * 0.25); p.needsUpdate = true; } }
  if (L.flags) for (const f of L.flags) f.rotation.y = f.userData.ry + Math.sin(t * 3 + f.userData.ph) * 0.25;
}

function lookDunesDress(def) {
  const D = DUNES, L = LOOK_DUNES, rnd = lookRand('dunes-look');
  L.hero = {}; L.mesas = []; L.horizon = null; L.sky = []; L.birds = []; L.carpet = null; L.glowMats = []; L.flags = []; L.built = false;
  const root = new T.Group(); root.name = 'dunesLook'; trackGroup.add(root);           // big static pieces (always shown)
  const clutter = new T.Group(); clutter.userData.detail = true; trackGroup.add(clutter); // small pieces (hidden on Low)
  const gH = D.gH, kAt = d => ((Math.round(d / SPACING) % N) + N) % N, S = n => D.S[n];
  const at = (name, x, lat) => { const s = S(name), k = kAt(s.from + x); return { k, x: P[k].x + NRM[k].x * lat, z: P[k].z + NRM[k].z * lat, ry: Math.atan2(TAN[k].x, TAN[k].z) }; };
  const faceRoad = (x, z, k) => Math.atan2(P[k].x - x, P[k].z - z);
  const pool = D.pool, pyr = D.pyr;
  // ---- is a spot clear of every road, bank, the camel short cut, the pool, the pyramid and the statue? ----
  const taken = new Map(), CELL = 6, tkey = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
  const claim = (x, z, r) => { for (let a = -r; a <= r; a += CELL) for (let b = -r; b <= r; b += CELL) taken.set(tkey(x + a, z + b), 1); };
  const stHead = (() => { const s = S('Statue leap'), k = kAt(s.from + D.armTo + 22); return { x: P[k].x, z: P[k].z }; })();
  const free = (x, z, m = 5, r = 0) => {
    if (taken.has(tkey(x, z))) return false;
    const n = nearestOnTrack(x, z); if (n.d > 600) return true;
    const k = n.i, lat = dunesLat(x, z, k);
    for (const [lo, hi] of dunesLanes(k)) if (lat > lo - m - r && lat < hi + m + r) return false;
    const lim = DUNES_LIM[k]; if (lim) for (const [lo, hi] of lim) if (lat > lo - m - r && lat < hi + m + r) return false;
    // (the nearest sample can be a section away from the road a spot is really beside: check a few more)
    for (let j = -6; j <= 6; j += 3) { const kk = ((k + j) % N + N) % N, l2 = dunesLat(x, z, kk), a = (x - P[kk].x) * TAN[kk].x + (z - P[kk].z) * TAN[kk].z; if (Math.abs(a) < SPACING * 2.5) for (const [lo, hi] of dunesLanes(kk)) if (l2 > lo - m - r && l2 < hi + m + r) return false; }
    if (Math.hypot(x - pool.x, z - pool.z) < pool.r + 4 + r) return false;
    if (pyr && Math.hypot(x - pyr.x, z - pyr.z) < 150 + r) return false;
    if (Math.hypot(x - stHead.x, z - stHead.z) < 30 + r) return false;
    return true;
  };

  // ---------- materials (34b-look-hd.js: every part gets a real surface: stone, plaster, wood, cloth, gold, leaves) ----------
  const mat = lookMatHD({ roughness: 0.9 }), matGlow = lookMatHD({ roughness: 0.85 }), metalM = lookMatHD({ roughness: 0.35, metalness: 0.6 });
  const matBig = lookMatHD({ roughness: 0.9, ao: 0 }); // (big single sets: no ground darkening, their own feet are far below)
  L.glowMats.push(matGlow, mat, matBig); L.hdMats = [mat, matGlow, metalM, matBig];
  // the old primitive pieces, smoother (the hero sets below are built from these): softly bevelled boxes, rounder
  // cylinders and spheres, lumpy rocks instead of dice
  const B = hdRBox(1, 1, 1, 0.035, 1), C8 = new T.CylinderGeometry(1, 1, 1, 12), C12 = new T.CylinderGeometry(1, 1, 1, 18), CN4 = new T.ConeGeometry(1, 1, 4), CN6 = new T.ConeGeometry(1, 1, 12);
  const SPH = new T.SphereGeometry(1, 14, 10), DOD = hdRock(2, 2, 2, 5, 1, 0).translate(0, -0.9, 0);
  // which surface a part gets when it doesn't say: by its colour (gold shines, browns are wood, greens leaves,
  // bright colours and creams are cloth or paint, the rest is stone)
  const surfOf = (c) => { const k = new T.Color(c), h = {}; k.getHSL(h); const H = h.h * 360;
    if ((c === 0xffc93c || c === 0xe8a92a || c === 0xffd27a) || (H > 38 && H < 52 && h.s > 0.7 && h.l > 0.45)) return LOOK_SURF.metal;
    if (H > 15 && H < 40 && h.l < 0.36) return LOOK_SURF.wood;
    if (H > 65 && H < 170 && h.s > 0.2) return LOOK_SURF.leaf;
    if (h.l > 0.86 || h.s > 0.55 && !(H > 15 && H < 45)) return LOOK_SURF.cloth;
    if (h.l < 0.12) return LOOK_SURF.paint;
    return LOOK_SURF.stone; };
  const lookGeo = parts => lookGeoBase(parts.map(p => { const q = p.slice(); while (q.length < 6) q.push(q.length === 2 ? [0, 0, 0] : q.length === 3 ? [1, 1, 1] : q.length === 4 ? [0, 0, 0] : 0); if (q.length < 7) q.push(surfOf(q[1])); return q; }));
  const S_ = LOOK_SURF, I3 = [1, 1, 1], Z3 = [0, 0, 0];
  const col = {
    sand: 0xe7b878, stone: 0xd8bf94, stoneL: 0xe8d3a8, stoneD: 0xb19470, stoneDD: 0x8c7254, red: 0xb52a18, gold: 0xffc93c, gold2: 0xe8a92a,
    blue: 0x2f6f8f, teal: 0x2a8d80, cream: 0xefdcb6, orange: 0xd9822a, wood: 0x7a4e28, woodD: 0x45291a, palmT: 0x7d5a38, palmT2: 0x5e4128,
    leaf: 0x4c7a2a, leaf2: 0x6a9233, leaf3: 0x355f22, olive: 0x6f7d38, dry: 0xa28a4a, pot: 0xb05e36, pot2: 0xc48452, camel: 0xc0905c, camelD: 0x8f6235,
    lapis: 0x2a4a9a, turq: 0x3fb8b0, pink: 0xf07a9e, white: 0xf4efe4, black: 0x1d1510, purple: 0x6e3a92, green: 0x3f8a46, plaster: 0xdcb487, plaster2: 0xe8c79a, plaster3: 0xc99a68,
  };
  const P_ = (geo, c, surf, p = Z3, r = Z3, g = 0) => [geo, c, p, I3, r, g, surf];
  // ---------- prop geometries ----------
  const G = {};
  // palms: a curving ringed trunk, a collar of old frond bases, drooping fronds with leaflets, coconuts
  const pc = { trunk: col.palmT, trunk2: col.palmT2, leaf: col.leaf, leaf2: col.leaf2, leaf3: col.leaf3 };
  G.palmA = lookGeo(hdPalmParts(11, 0.35, 11, 1, pc)); G.palmB = lookGeo(hdPalmParts(14, 0.18, 12, 2, pc)); G.palmC = lookGeo(hdPalmParts(8, 0.5, 10, 3, pc));
  G.shrub = lookGeo([P_(hdBush(2.4, 1.5, 1, 3), col.olive, S_.leaf)]);
  G.dryShrub = lookGeo([P_(hdBush(2.0, 1.1, 3, 2), col.dry, S_.leaf)]);
  // grass tufts: curved blades fanning out (two triangles each)
  { const pos = [], r = lookRand('tuft');
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + r() * 0.5, l = 0.9 + r() * 0.8, lean = 0.35 + r() * 0.4, dx = Math.cos(a), dz = Math.sin(a), w = 0.07;
      const tx = dx * lean * l, tz = dz * lean * l, mx = tx * 0.4, mz = tz * 0.4;
      pos.push(-dz * w, 0, dx * w, dz * w, 0, -dx * w, mx + dz * w * 0.6, l * 0.55, mz - dx * w * 0.6, -dz * w, 0, dx * w, mx + dz * w * 0.6, l * 0.55, mz - dx * w * 0.6, tx, l, tz); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * 0.3, 1, nn.getZ(i) * 0.3);
    G.tuft = lookGeo([P_(g, 0xbfa95e, S_.leaf)]); }
  G.rocks = lookGeo([P_(hdRock(3.2, 1.8, 2.6, 11, 1), col.stoneD, S_.stone), P_(hdRock(1.8, 1.2, 1.6, 12, 1), col.stone, S_.stone, [1.6, 0, 0.7], [0, 0.7, 0]), P_(hdRock(1.3, 0.8, 1.1, 13, 1), col.stoneDD, S_.stone, [-1.3, 0, -0.5])]);
  G.boulder = lookGeo([P_(hdRock(6.4, 4.2, 5.6, 21, 2), 0xb98b62, S_.stone), P_(hdRock(3.2, 2.2, 2.8, 22, 1), 0xc49a6c, S_.stone, [3.0, 0, 1.6], [0, 1.1, 0])]);
  // pots and jars, thrown on a wheel: a lathed body, a lip, painted bands
  const potGeo = (h, w, neck) => hdLathe([[0.01, 0], [w * 0.45, 0.02], [w * 0.85, h * 0.25], [w, h * 0.5], [w * 0.8, h * 0.78], [neck, h * 0.9], [neck * 0.95, h], [neck * 1.25, h * 1.04], [neck * 1.1, h * 1.08]], 9);
  G.pots = lookGeo([P_(potGeo(1.4, 0.6, 0.25), col.pot, S_.clay), P_(potGeo(1.0, 0.45, 0.2), col.pot2, S_.clay, [0.95, 0, 0.3]), P_(potGeo(0.75, 0.42, 0.22), 0x8f4a2a, S_.clay, [-0.6, 0, 0.7])]);
  // trade crates: rounded planked boxes with battens
  const crate = (s, c) => [P_(hdRBox(s, s, s, 0.05, 1), c, S_.wood, [0, s / 2, 0]), P_(new T.BoxGeometry(s + 0.04, 0.12, 0.14), col.woodD, S_.wood, [0, s * 0.2, s / 2]), P_(new T.BoxGeometry(s + 0.04, 0.12, 0.14), col.woodD, S_.wood, [0, s * 0.8, s / 2]), P_(new T.BoxGeometry(0.14, 0.12, s + 0.04), col.woodD, S_.wood, [s / 2, s * 0.5, 0], [0, 0, 0.9])];
  G.crates = lookGeo([...crate(1.2, col.wood), ...crate(1.1, 0x8b5d33).map(p => (p[2] = [p[2][0] + 1.3, p[2][1], p[2][2] + 0.2], p)), ...crate(1.0, 0x6d4628).map(p => (p[2] = [p[2][0] + 0.5, p[2][1] + 1.2, p[2][2] + 0.1], p))]);
  // barrels: staves bulge in the middle, iron hoops
  const barrel = hdLathe([[0.01, 0], [0.46, 0], [0.56, 0.35], [0.6, 0.7], [0.56, 1.05], [0.46, 1.4], [0.01, 1.4]], 14);
  const hoop = y => hdLathe([[0.6 * (1 - Math.abs(y - 0.7) * 0.32) + 0.02, y - 0.05], [0.6 * (1 - Math.abs(y - 0.7) * 0.32) + 0.03, y], [0.6 * (1 - Math.abs(y - 0.7) * 0.32) + 0.02, y + 0.05]], 14);
  G.barrels = lookGeo([P_(barrel, 0x7a4a26, S_.wood), P_(hoop(0.2), 0x3b3530, S_.metal), P_(hoop(1.2), 0x3b3530, S_.metal), P_(barrel, 0x8a5a2e, S_.wood, [1.1, 0.55, 0.3], [Math.PI / 2, 0.4, 0])]);
  G.bones = lookGeo([[B, col.white, [0, 0.35, 0], [0.9, 0.6, 1.1]], [CN4, col.white, [0.75, 0.75, 0.1], [0.2, 1, 0.2], [0, 0, -0.9]], [CN4, col.white, [-0.75, 0.75, 0.1], [0.2, 1, 0.2], [0, 0, 0.9]], [B, col.black, [0.22, 0.4, 0.56], [0.2, 0.18, 0.02]], [B, col.black, [-0.22, 0.4, 0.56], [0.2, 0.18, 0.02]], [C8, 0xe8e0cc, [1.6, 0.12, -1.2], [0.1, 1.8, 0.1], [Math.PI / 2, 0.6, 0]], [C8, 0xe8e0cc, [-1.3, 0.12, -1.6], [0.1, 1.4, 0.1], [Math.PI / 2, -0.4, 0]]]);
  // camels: a deep barrel body with one big hump, an S-shaped neck, a long head with a soft muzzle, legs with
  // knobbly knees and splayed pads, a tasselled blanket. Lying ones fold their legs under.
  const camelGeo = (lying, blanket) => {
    const y = lying ? -1.55 : 0, f = S_.fur, p = [];
    p.push(P_(hdRock(2.3, 1.9, 4.2, 31, 2, 0), col.camel, f, [0, 1.95 + y, 0]));                 // body
    p.push(P_(hdLathe([[1.1, 0], [1.05, 0.4], [0.75, 0.95], [0.3, 1.25], [0.01, 1.3]], 14), col.camel, f, [0, 3.35 + y, -0.25], [0, 0, 0]));   // hump
    p.push(P_(hdTube([[0, 3.1 + y, 1.5], [0, 3.9 + y, 2.3], [0, 4.6 + y, 2.75], [0, 5.5 + y, 2.85], [0, 6.1 + y, 3.05]], [0.55, 0.45, 0.36, 0.3, 0.3], 10), col.camel, f));   // neck
    p.push(P_(hdRock(0.62, 0.62, 1.4, 32, 1, 0), col.camel, f, [0, 5.95 + y, 3.5], [0, 0, 0]));   // head
    p.push(P_(hdRock(0.5, 0.45, 0.6, 33, 1, 0), col.camelD, f, [0, 5.88 + y, 4.15]));               // muzzle
    for (const sx of [-1, 1]) p.push(P_(new T.ConeGeometry(0.09, 0.3, 6), col.camelD, f, [sx * 0.25, 6.5 + y, 3.2], [0, 0, sx * 0.4]), P_(new T.SphereGeometry(0.07, 6, 5), col.black, S_.paint, [sx * 0.3, 6.1 + y, 3.75]));
    p.push(P_(hdTube([[0, 3.0 + y, -1.9], [0, 2.4 + y, -2.2], [0, 1.7 + y, -2.25]], [0.12, 0.08, 0.05], 6), col.camelD, f));   // tail
    // blanket over the hump, gold border, tassels
    p.push(P_(hdCloth(2.7, 2.0, -0.55, 4, 6), blanket, S_.cloth, [0, 3.62 + y, -0.35]), P_(hdCloth(2.75, 2.05, -0.55, 2, 4), col.gold2, S_.cloth, [0, 3.55 + y, -0.35]));
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) p.push(P_(new T.SphereGeometry(0.1, 6, 5), i % 2 ? col.red : col.gold, S_.cloth, [sx * 1.3, 3.15 + y, -1.1 + i * 0.4], Z3));
    const leg = (x, z, front) => lying
      ? [P_(hdTube([[x, 0.3, z - 0.8], [x * 1.05, 0.25, z], [x, 0.3, z + 0.8]], [0.26, 0.3, 0.22], 8), col.camel, f)]
      : [P_(hdTube([[x, 2.3, z], [x, 1.6, z + (front ? 0.05 : -0.1)], [x, 1.15, z], [x, 0.4, z + 0.05], [x, 0.12, z + 0.1]], [0.34, 0.22, 0.2, 0.14, 0.15], 8), col.camel, f),
         P_(new T.SphereGeometry(0.22, 8, 6), col.camelD, f, [x, 1.15, z]), P_(hdRock(0.42, 0.22, 0.55, 34, 1, 0.5), col.camelD, f, [x, 0, z + 0.12])];
    for (const [a, b, fr] of [[-0.6, -1.4, 0], [0.6, -1.4, 0], [-0.6, 1.35, 1], [0.6, 1.35, 1]]) p.push(...leg(a, b, fr));
    return lookGeo(p);
  };
  G.camelLie = camelGeo(true, col.lapis); G.camelStand = camelGeo(false, col.red);
  // sphinx: plinth, lion body, paws, head in a striped headdress
  const sphinxGeo = () => {
    const p = [[B, col.stoneD, [0, 0.6, 0], [3.4, 1.2, 7.4]], [B, col.stoneL, [0, 1.25, 0], [3.5, 0.12, 7.5]], [hdRock(2.7, 2.2, 5.2, 41, 2, 0), col.stone, [0, 1.25, -0.8]],
      [hdRBox(0.7, 0.55, 2.6, 0.2, 2), col.stone, [-0.75, 1.65, 2.2]], [hdRBox(0.7, 0.55, 2.6, 0.2, 2), col.stone, [0.75, 1.65, 2.2]], [SPH, col.stone, [0, 3.1, 1.0], [1.05, 1.25, 1.0]],
      // (12-21: a modelled face and striped headdress; the box head with a painted face read as a placeholder)
      [new T.SphereGeometry(1, 16, 12), col.stoneL, [0, 4.3, 1.5], [0.56, 0.68, 0.55]],
      [new T.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, 1.75), col.gold2, [0, 4.42, 1.35], [0.72, 0.62, 0.72]],
      ...[0, 1, 2].map(i => [new T.TorusGeometry(0.7, 0.045, 4, 18, Math.PI), col.lapis, [0, 4.55 + i * 0.16, 1.35], [1, 0.9 - i * 0.2, 1.02]]),
      ...[-1, 1].flatMap(sx => [[hdRBox(0.32, 1.5, 0.62, 0.14, 2), col.gold2, [sx * 0.62, 3.75, 1.5], I3, [0.05, 0, sx * 0.06]], ...[0, 1, 2, 3].map(i => [hdRBox(0.33, 0.1, 0.63, 0.04, 1), col.lapis, [sx * 0.625, 4.25 - i * 0.32, 1.5], I3, [0.05, 0, sx * 0.06]])]),
      [new T.SphereGeometry(0.075, 8, 6), col.black, [-0.2, 4.42, 2.0]], [new T.SphereGeometry(0.075, 8, 6), col.black, [0.2, 4.42, 2.0]],
      [hdRBox(0.16, 0.32, 0.2, 0.06, 1), col.stone, [0, 4.2, 2.04], I3, [-0.2, 0, 0]], [hdRBox(0.28, 0.07, 0.08, 0.03, 1), col.stoneDD, [0, 3.98, 2.0]],
      [hdTube([[0, 3.8, 1.85], [0, 3.45, 1.95], [0, 3.2, 1.9]], [0.09, 0.08, 0.06], 6), col.gold2, Z3], [hdTube([[0, 1.9, -3.2], [0.3, 1.5, -3.8], [0.8, 1.3, -3.9]], 0.18, 6), col.stone, Z3]];
    return lookGeo(p.map(q => q.length === 3 ? [q[0], q[1], q[2], I3] : q));
  };
  G.sphinx = sphinxGeo();
  G.obelisk = lookGeo([[B, col.stoneD, [0, 0.8, 0], [3.2, 1.6, 3.2]], [B, col.stoneL, [0, 1.75, 0], [2.6, 0.3, 2.6]], [CN4, col.stone, [0, 8.5, 0], [2.1, 26, 2.1], [0, Math.PI / 4, 0]], [CN4, col.gold, [0, 16.2, 0], [0.85, 2.0, 0.85], [0, Math.PI / 4, 0]],
    [B, col.stoneDD, [0, 7, 1.05], [0.25, 7, 0.05]], [B, col.stoneDD, [0, 7, -1.05], [0.25, 7, 0.05]], [B, col.stoneDD, [1.05, 7, 0], [0.05, 7, 0.25]], [B, col.stoneDD, [-1.05, 7, 0], [0.05, 7, 0.25]]]);
  // (the obelisk's cone is 26 tall centred at 8.5: it pokes below the plinth, a cheap way to taper only the top)
  // a temple column: base, a fluted shaft with painted bands, a papyrus-bud capital, an abacus
  const flute = (() => { const g = new T.CylinderGeometry(1, 1.06, 11, 24, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), k = 1 - 0.05 * Math.max(0, Math.cos(a * 12)); if (r > 0.5) p.setXYZ(i, x * k, p.getY(i), z * k); } g.computeVertexNormals(); return g; })();
  G.column = lookGeo([P_(hdLathe([[1.7, 0], [1.7, 0.5], [1.35, 0.8], [1.25, 0.9]], 20), col.stoneD, S_.stone), P_(flute, col.stone, S_.stone, [0, 6.3, 0]),
    P_(hdLathe([[1.19, 2.4], [1.22, 2.45], [1.22, 2.75], [1.19, 2.8]], 20), col.lapis, S_.paint), P_(hdLathe([[1.19, 3.0], [1.21, 3.05], [1.21, 3.2], [1.19, 3.25]], 20), col.red, S_.paint),
    P_(hdLathe([[1.1, 11.7], [1.6, 12.4], [2.1, 13.3], [2.0, 13.8], [1.6, 13.9]], 20), col.stoneL, S_.stone), P_(hdLathe([[1.18, 10.5], [1.22, 10.55], [1.22, 10.85], [1.18, 10.9]], 20), col.teal, S_.paint), [B, col.stoneD, [0, 14.2, 0], [3.4, 0.7, 3.4]]]);
  G.brazier = lookGeo([P_(hdTube([[0.55, 0, 0], [0.32, 1.3, 0], [0.42, 2.3, 0]], 0.07, 6), col.woodD, S_.metal), P_(hdTube([[-0.27, 0, 0.48], [-0.16, 1.3, 0.28], [-0.21, 2.3, 0.36]], 0.07, 6), col.woodD, S_.metal), P_(hdTube([[-0.27, 0, -0.48], [-0.16, 1.3, -0.28], [-0.21, 2.3, -0.36]], 0.07, 6), col.woodD, S_.metal),
    P_(hdLathe([[0.3, 2.2], [0.55, 2.3], [0.85, 2.55], [0.95, 2.8], [0.9, 2.85], [0.8, 2.6], [0.3, 2.45]], 16), col.gold2, S_.metal), P_(hdRock(1.4, 0.4, 1.4, 51, 1, 0.5), 0xff8a2a, S_.paint, [0, 2.6, 0], Z3, 1)]);
  G.well = lookGeo([P_(hdLathe([[2.2, 0], [2.25, 0.6], [2.2, 1.2], [1.85, 1.2], [1.8, 0.2]], 20), col.stone, S_.stone), P_(new T.CircleGeometry(1.8, 20).rotateX(-Math.PI / 2), 0x203040, S_.paint, [0, 1.0, 0]),
    P_(hdRBox(0.3, 3.4, 0.3, 0.06, 1), col.wood, S_.wood, [-2, 2.2, 0]), P_(hdRBox(0.3, 3.4, 0.3, 0.06, 1), col.wood, S_.wood, [2, 2.2, 0]), P_(hdTube([[-2.1, 3.6, 0], [2.1, 3.6, 0]], 0.12, 8), col.woodD, S_.wood),
    P_(hdCloth(5, 3, -0.25, 3, 5), col.red, S_.cloth, [0, 4.3, 0], [0.3, 0, 0]), P_(potGeo(0.6, 0.35, 0.18), col.wood, S_.wood, [0.6, 2.0, 0]), P_(barrel, 0x7a4a26, S_.wood, [-2.8, 0, 0.6], Z3)]);
  // a mud-brick watchtower: soft plastered walls, a crenellated top, roof beams poking through, a banner
  G.tower = lookGeo([P_(hdRBox(6, 12, 6, 0.5, 2), col.plaster, S_.plaster, [0, 6, 0]), P_(hdRBox(7, 1, 7, 0.3, 1), col.plaster2, S_.plaster, [0, 12.5, 0]), ...[-1, 1].flatMap(a => [-1, 1].map(b => P_(hdRBox(1.3, 1.5, 1.3, 0.3, 1), col.plaster, S_.plaster, [a * 2.9, 13.6, b * 2.9]))),
    ...[-2, -1, 0, 1, 2].map(i => P_(hdTube([[i * 1.1, 11.4, 2.6], [i * 1.1, 11.5, 3.9]], 0.16, 6), col.woodD, S_.wood)),
    [B, 0x2a180c, [0, 9, 3.02], [1.2, 1.8, 0.1], [0, 0, 0], 1], [B, 0x2a180c, [0, 5, 3.02], [1.2, 1.8, 0.1], [0, 0, 0], 1], [B, 0x2a180c, [3.02, 9, 0], [0.1, 1.8, 1.2], [0, 0, 0], 1], P_(hdRBox(1.9, 2.8, 0.3, 0.08, 1), col.woodD, S_.wood, [0, 1.4, 3.0]),
    P_(hdTube([[0, 13, 0], [0, 19.5, 0]], 0.1, 6), col.woodD, S_.wood), P_(hdCloth(2.4, 1.4, 0.15, 2, 4), col.red, S_.cloth, [1.2, 18.6, 0], [Math.PI / 2, 0, 0])]);
  // a big Bedouin tent: a striped woven roof sagging between poles, side walls, a rug and cushions out front
  const bigTentGeo = (c1, c2) => {
    const p = [];
    for (let i = 0; i < 6; i++) p.push(P_(hdCloth(2.05, 7.2, 0.25, 4, 2, 0), i % 2 ? c1 : c2, S_.cloth, [-5 + i * 2, 3.6 + (i === 2 || i === 3 ? 0.6 : i === 1 || i === 4 ? 0.3 : 0), 0], [0, 0, i < 3 ? 0.18 : -0.18]));
    p.push(P_(hdCloth(12, 3.6, 0.2, 3, 8).rotateX(Math.PI / 2), c2, S_.cloth, [0, 2.0, -3.4]), P_(hdCloth(6.6, 3.4, 0.25, 3, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 2), c1, S_.cloth, [-6, 2.0, -0.2]), P_(hdCloth(6.6, 3.4, 0.25, 3, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 2), c1, S_.cloth, [6, 2.0, -0.2]));
    for (const [a, b] of [[-5.8, 3.3], [5.8, 3.3], [-2, 3.3], [2, 3.3], [0, -1]]) p.push(P_(hdTube([[a, 0, b], [a, 4.3 + (a === 0 ? 0.8 : 0), b]], 0.11, 6), col.woodD, S_.wood));
    for (const [a, b] of [[-5.8, 3.3], [5.8, 3.3]]) p.push(P_(hdTube([[a, 4.2, b], [a * 1.3, 0, b + 2]], 0.02, 3, false), 0x8a7a5a, S_.cloth)); // guy ropes
    p.push(P_(hdRBox(7, 0.06, 3.6, 0.02, 1), col.red, S_.cloth, [0, 0.04, 5.0]), P_(hdRBox(6, 0.065, 2.8, 0.02, 1), col.gold, S_.cloth, [0, 0.05, 5.0]), P_(hdRBox(4.6, 0.07, 1.6, 0.02, 1), col.lapis, S_.cloth, [0, 0.06, 5.0]));
    for (let i = 0; i < 4; i++) p.push(P_(hdRBox(1.5, 0.6, 1.1, 0.25, 2), [col.teal, col.orange, col.purple, col.red][i], S_.cloth, [-3 + i * 2, 0.35, 1.6 + (i % 2) * 0.5], [0, i * 0.3, 0]));
    p.push([B, 0x3a2414, [0, 1.5, -3.3], [3, 2.6, 0.05], [0, 0, 0], 1]);
    return lookGeo(p);
  };
  G.tentA = bigTentGeo(col.red, col.cream); G.tentB = bigTentGeo(col.blue, col.cream); G.tentC = bigTentGeo(col.orange, 0x5a2a1a);
  // a market stall: a timber counter, a sagging striped awning, hanging carpets, baskets of spice, pots, fruit
  const stallGeo = (aw, aw2) => lookGeo([P_(hdRBox(4.2, 1.2, 1.4, 0.08, 1), col.wood, S_.wood, [0, 0.6, 0.6]), P_(hdRBox(4.4, 0.1, 1.6, 0.03, 1), col.woodD, S_.wood, [0, 1.22, 0.6]),
    ...[[-2, -1], [2, -1], [-2, 1.4], [2, 1.4]].map(([a, b]) => P_(hdTube([[a, 0, b], [a, 3.7, b]], 0.09, 6), col.woodD, S_.wood)),
    ...[0, 1, 2, 3, 4, 5].map(i => P_(hdCloth(0.82, 3.5, 0.18, 4, 1), i % 2 ? aw : aw2, S_.cloth, [-2.05 + i * 0.82, 3.75, 0.2], [0.15, 0, 0])),
    P_(hdCloth(1.6, 2.6, 0.1, 4, 2).rotateX(Math.PI / 2), col.red, S_.cloth, [-1.2, 2.3, -1.05]), P_(hdCloth(1.4, 2.4, 0.1, 4, 2).rotateX(Math.PI / 2), col.lapis, S_.cloth, [0.6, 2.4, -1.05]),
    P_(potGeo(0.7, 0.4, 0.2), col.pot, S_.clay, [-1.4, 1.25, 0.6]), P_(potGeo(0.55, 0.33, 0.16), col.pot2, S_.clay, [-0.55, 1.25, 0.6]),
    P_(hdLathe([[0.45, 0], [0.5, 0.35], [0.5, 0.4]], 12), 0xb99550, S_.wood, [0.45, 1.25, 0.6]), P_(hdRock(0.85, 0.3, 0.85, 61, 1, 0.5), 0xd8721e, S_.sand, [0.45, 1.55, 0.6]),
    P_(hdLathe([[0.45, 0], [0.5, 0.35], [0.5, 0.4]], 12), 0xb99550, S_.wood, [1.4, 1.25, 0.6]), P_(hdRock(0.85, 0.3, 0.85, 62, 1, 0.5), 0xb8301c, S_.sand, [1.4, 1.55, 0.6]),
    ...[0, 1, 2, 3].map(i => P_(new T.SphereGeometry(0.16, 8, 6), i % 2 ? 0xe8a020 : 0x7aa03a, S_.paint, [1.0 + (i % 2) * 0.3, 1.38, 1.05 + (i > 1 ? 0.2 : 0)]))]);
  G.stall = stallGeo(col.teal, col.cream); G.stall2 = stallGeo(col.red, col.cream); G.stall3 = stallGeo(0x3f7a3a, 0xe8c070);
  G.jars = lookGeo([P_(potGeo(2.0, 0.8, 0.32), col.pot, S_.clay), P_(hdLathe([[0.82, 1.0], [0.84, 1.05], [0.84, 1.2], [0.82, 1.25]], 12), col.lapis, S_.paint), P_(potGeo(1.5, 0.6, 0.25), col.pot2, S_.clay, [1.4, 0, 0.2])]);
  // a crumbling mud-brick wall: soft plaster, a broken top, fallen bricks
  G.wall = lookGeo([P_(hdRBox(6, 2.2, 0.8, 0.25, 1), col.plaster, S_.plaster, [0, 1.1, 0]), P_(hdRBox(2.4, 0.7, 0.85, 0.2, 1), col.plaster2, S_.plaster, [-1.8, 2.45, 0]), P_(hdRBox(1.6, 1.4, 0.8, 0.25, 1), col.plaster3, S_.plaster, [3.8, 0.7, 0.1], [0, 0.2, 0]),
    P_(hdRBox(0.8, 0.45, 0.55, 0.12, 1), col.plaster, S_.plaster, [4.6, 0.22, 0.9], [0.3, 0.6, 0]), P_(hdRBox(0.7, 0.5, 0.5, 0.12, 1), col.plaster3, S_.plaster, [-3.6, 0.25, 0.7], [0, 0.4, 0.3])]);
  G.cart = lookGeo([P_(hdRBox(2.4, 0.3, 4, 0.06, 1), col.wood, S_.wood, [0, 1.3, 0]), P_(hdRBox(0.12, 0.9, 4, 0.03, 1), 0x6d4628, S_.wood, [-1.15, 1.8, 0]), P_(hdRBox(0.12, 0.9, 4, 0.03, 1), 0x6d4628, S_.wood, [1.15, 1.8, 0]),
    ...[-1, 1].map(sd => P_(new T.TorusGeometry(0.85, 0.09, 6, 18), col.woodD, S_.wood, [sd * 1.3, 0.9, -1], [0, Math.PI / 2, 0])), ...[-1, 1].map(sd => P_(new T.CylinderGeometry(0.2, 0.2, 0.25, 8), col.woodD, S_.wood, [sd * 1.3, 0.9, -1], [0, 0, Math.PI / 2])),
    ...[-1, 1].flatMap(sd => [0, 1, 2, 3].map(i => P_(hdRBox(0.07, 1.6, 0.07, 0.02, 1), col.woodD, S_.wood, [sd * 1.3, 0.9, -1], [i * Math.PI / 4, 0, 0]))),
    P_(hdTube([[0, 1.3, 2], [0, 0.4, 4.3]], 0.08, 6), col.wood, S_.wood), P_(hdRock(2.0, 1.2, 2.8, 71, 1, 0.5), col.dry, S_.cloth, [0, 1.45, -0.5]), P_(hdRBox(1.8, 0.4, 1, 0.15, 2), col.red, S_.cloth, [0, 1.65, 1])]);
  // a wooden jetty and a little felucca for the oasis
  G.boat = lookGeo([P_(hdRock(2.4, 1.1, 6.4, 81, 2, 0.4), 0x7a4e28, S_.wood, [0, -0.35, 0]), P_(hdRBox(2.0, 0.1, 5.4, 0.03, 1), 0x5a3a1e, S_.wood, [0, 0.45, 0]), P_(hdTube([[0, 0.4, 0.4], [0, 6.2, 0.4]], 0.1, 6), col.woodD, S_.wood),
    P_(hdTube([[0, 6.0, 0.5], [0, 0.9, -2.4]], 0.05, 5), col.woodD, S_.wood), P_(new T.ShapeGeometry(new T.Shape([new T.Vector2(0, 0), new T.Vector2(2.8, -0.6), new T.Vector2(0.1, 5.2)])).rotateY(Math.PI / 2), col.white, S_.cloth, [0.02, 0.9, 0.4])]);
  // people: a flowing robe over shoulders and arms, a face, a headscarf with a band, in a few colours
  const fan = c => lookGeo([P_(hdLathe([[0.48, 0], [0.42, 0.5], [0.33, 1.05], [0.3, 1.35], [0.24, 1.5], [0.08, 1.56]], 12), c, S_.cloth),
    P_(hdTube([[0.26, 1.42, 0], [0.42, 1.75, 0.05], [0.4, 2.1, 0.1]], [0.09, 0.08, 0.07], 6), c, S_.cloth), P_(hdTube([[-0.26, 1.42, 0], [-0.42, 1.75, 0.05], [-0.4, 2.1, 0.1]], [0.09, 0.08, 0.07], 6), c, S_.cloth),
    P_(new T.SphereGeometry(0.07, 6, 5), 0x8a5a36, S_.fur, [0.4, 2.17, 0.1]), P_(new T.SphereGeometry(0.07, 6, 5), 0x8a5a36, S_.fur, [-0.4, 2.17, 0.1]),
    P_(new T.SphereGeometry(0.2, 12, 9), 0x8a5a36, S_.fur, [0, 1.75, 0.02]), P_(new T.SphereGeometry(0.235, 12, 9, 0, Math.PI * 2, 0, 1.9), c === col.white ? col.red : col.white, S_.cloth, [0, 1.78, -0.02]),
    P_(hdLathe([[0.24, -0.03], [0.245, 0], [0.245, 0.04], [0.24, 0.07]], 12), 0x2a1d14, S_.cloth, [0, 1.86, -0.02])]);
  G.fans = [col.red, col.blue, col.white, col.gold2, col.teal, col.purple].map(fan);
  L.G = G; L.col = col; L.free = free; L.claim = claim; L.lookGeo = lookGeo; // (35b-look-dunes-more.js builds on these)
  // ---- for the kit's own props (03-x-kit-dunes.js: huts, stalls, ruins, tents, palms), modelled versions ----
  // a mud-brick house, 1 x 1 x 1 (scaled to the kit's size): soft plaster walls, a parapet, roof beams out the
  // front, a timber door frame and a curtain, little windows with shutters, steps up one side, a water jar
  const hutGeo = (c, dome, steps) => { const p = [P_(hdRBox(1, 1, 1, 0.06, 2), c, S_.plaster, [0, 0.5, 0]), P_(hdRBox(1.06, 0.08, 1.06, 0.03, 1), col.plaster2, S_.plaster, [0, 1.03, 0])];
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.push(P_(hdRBox(a ? 0.06 : 1.06, 0.12, b ? 0.06 : 1.06, 0.02, 1), c, S_.plaster, [a * 0.5, 1.12, b * 0.5]));
    for (let i = 0; i < 5; i++) p.push(P_(hdTube([[-0.38 + i * 0.19, 0.93, 0.45], [-0.38 + i * 0.19, 0.94, 0.6]], 0.022, 5), col.woodD, S_.wood));
    p.push(P_(hdRBox(0.26, 0.46, 0.04, 0.01, 1), 0x2a180c, S_.paint, [0, 0.23, 0.5], Z3, 1), P_(hdRBox(0.32, 0.05, 0.06, 0.01, 1), col.wood, S_.wood, [0, 0.48, 0.51]),
      P_(hdRBox(0.04, 0.48, 0.05, 0.01, 1), col.wood, S_.wood, [-0.15, 0.24, 0.51]), P_(hdRBox(0.04, 0.48, 0.05, 0.01, 1), col.wood, S_.wood, [0.15, 0.24, 0.51]),
      P_(hdCloth(0.24, 0.4, 0.03, 3, 2).rotateX(Math.PI / 2), [col.red, col.lapis, col.teal][(c >> 3) % 3], S_.cloth, [0, 0.25, 0.53]));
    for (const sx of [-0.3, 0.3]) p.push(P_(hdRBox(0.14, 0.14, 0.03, 0.01, 1), 0x2a180c, S_.paint, [sx, 0.68, 0.5], Z3, 1), P_(hdRBox(0.05, 0.16, 0.03, 0.01, 1), 0x3f7a8a, S_.wood, [sx - 0.1, 0.68, 0.51]), P_(hdRBox(0.05, 0.16, 0.03, 0.01, 1), 0x3f7a8a, S_.wood, [sx + 0.1, 0.68, 0.51]));
    p.push(P_(hdRBox(0.03, 0.15, 0.14, 0.01, 1), 0x2a180c, S_.paint, [0.5, 0.62, -0.1], Z3, 1));
    if (steps) for (let i = 0; i < 5; i++) p.push(P_(hdRBox(0.22, 0.2 * (i + 1), 0.13, 0.03, 1), c, S_.plaster, [0.61, 0.1 * (i + 1), -0.38 + i * 0.15]));
    if (dome) p.push(P_(new T.SphereGeometry(0.36, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), col.white, S_.plaster, [0, 1.02, -0.05]), P_(new T.ConeGeometry(0.03, 0.14, 6), col.gold, S_.metal, [0, 1.42, -0.05]));
    return lookGeo(p); };
  G.huts = [hutGeo(col.plaster, false, true), hutGeo(col.plaster2, true, false), hutGeo(col.plaster3, false, false), hutGeo(0xd6a77a, true, true)];
  G.hutJar = lookGeo([P_(potGeo(1.1, 0.42, 0.18), col.pot, S_.clay)]);
  // ruins: broken fluted columns on a cracked platform, fallen drums
  G.ruinCol = lookGeo([P_(hdLathe([[1.25, 0], [1.25, 0.35], [1.05, 0.5]], 18), col.stoneD, S_.stone), P_(flute, col.stone, S_.stone, [0, 5.5, 0])]);
  G.ruinBase = lookGeo([P_(hdRBox(16, 1.2, 4, 0.2, 2), col.stoneD, S_.stone, [0, 0.6, 0]), P_(hdRBox(5, 0.4, 3.6, 0.1, 1), col.stone, S_.stone, [-4, 1.3, 0.1], [0, 0, 0.03]),
    P_(new T.CylinderGeometry(1.05, 1.05, 2.2, 18), col.stone, S_.stone, [5.5, 1.05, 2.6], [0, 0.5, Math.PI / 2]), P_(new T.CylinderGeometry(1.05, 1.05, 1.8, 18), col.stoneL, S_.stone, [2.6, 0.9, 3.2], [0, -0.4, Math.PI / 2]), P_(hdRock(1.5, 0.8, 1.2, 91, 1), col.stoneD, S_.stone, [-7, 0, 2.5])]);
  // a Bedouin bell tent for the kit's camps: a pegged canvas cone with a sagging skirt, an open lit doorway
  const tentHD = c => lookGeo([P_(hdLathe([[6.1, 0], [5.95, 1.5], [5.5, 2.0], [4.2, 3.3], [2.4, 5.0], [0.9, 6.5], [0.2, 7.2], [0.01, 7.3]], 18), c, S_.cloth),
    P_(hdTube([[0, 7.0, 0], [0, 8.4, 0]], 0.08, 5), col.woodD, S_.wood), P_(new T.SphereGeometry(0.16, 8, 6), col.gold, S_.metal, [0, 8.4, 0]),
    P_(hdRBox(2.0, 2.8, 0.3, 0.05, 1), 0xffcf6a, S_.paint, [0, 1.4, 5.0], [-0.3, 0, 0], 1), P_(hdCloth(1.4, 2.8, -0.2, 4, 2).rotateX(Math.PI / 2), c, S_.cloth, [-1.6, 1.5, 5.25], [-0.3, 0.6, 0]),
    ...[0, 1, 2, 3, 4, 5].map(i => P_(hdTube([[Math.cos(i * 1.05) * 5.9, 0.4, Math.sin(i * 1.05) * 5.9], [Math.cos(i * 1.05) * 7.4, 0, Math.sin(i * 1.05) * 7.4]], 0.04, 3, false), 0x8a7a5a, S_.cloth))]);
  G.tentHD = [0xc0301c, 0xf3e2c0, 0x2f6f8f, 0xe0892c].map(tentHD);

  // ---------- placing ----------
  const lists = {}; const add = (kind, x, z, ry, s, yOff = 0, sy) => { (lists[kind] || (lists[kind] = [])).push(sy != null ? [x, gH(x, z) + yOff, z, ry, s, sy, s] : [x, gH(x, z) + yOff, z, ry, s]); };
  const addAt = (kind, x, y, z, ry, s) => (lists[kind] || (lists[kind] = [])).push([x, y, z, ry, s]);
  const fires = [], lamps = [];
  // scatter: n tries in a band d0..d1 metres out from the road edges, all round the lap
  const scatter = (kind, n, d0, d1, s0, s1, m = 4, r = 1) => {
    for (let i = 0; i < n; i++) {
      const k = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, lanes = dunesLanes(k), e = sd > 0 ? lanes[lanes.length - 1][1] + d0 + rnd() * (d1 - d0) : lanes[0][0] - d0 - rnd() * (d1 - d0);
      const x = P[k].x + NRM[k].x * e + TAN[k].x * (rnd() - 0.5) * 10, z = P[k].z + NRM[k].z * e + TAN[k].z * (rnd() - 0.5) * 10;
      if (!free(x, z, m, r)) continue;
      add(kind, x, z, rnd() * 6.28, s0 + rnd() * (s1 - s0));
    }
  };

  // ---- 1 the start gate: two temple pylons framing the start banner, a lintel with a winged sun, flags ----
  {
    const k = 0, p = P[k], ry = Math.atan2(TAN[k].x, TAN[k].z), parts = [];
    for (const sd of [-1, 1]) {
      const cx = sd * 25; // pylon towers just past the banks
      parts.push([B, col.stone, [cx, 9, 0], [16, 18, 7]], [B, col.stoneL, [cx, 18.4, 0], [17, 1, 7.6]], [B, col.stoneD, [cx, 0.6, 0], [17.5, 1.2, 8]]);
      parts.push([B, col.red, [cx, 12, 3.55], [10, 4, 0.1]], [B, col.gold, [cx, 12, 3.6], [8, 0.6, 0.1]], [SPH, col.gold, [cx, 12, 3.56], [1.6, 1.6, 0.1]], [B, col.lapis, [cx, 6, 3.55], [12, 1.2, 0.1]], [B, col.turq, [cx, 4.4, 3.55], [12, 0.5, 0.1]]);
      parts.push([B, col.red, [cx, 12, -3.55], [10, 4, 0.1]], [SPH, col.gold, [cx, 12, -3.56], [1.6, 1.6, 0.1]]);
      for (const f of [-5.5, 5.5]) parts.push([C8, col.woodD, [cx + f, 14, 3.8], [0.2, 28, 0.2]]);
      parts.push([B, 0x3a2414, [cx - sd * 4, 2.2, 3.52], [3, 4.4, 0.1], [0, 0, 0], 1]);
    }
    parts.push([B, col.stone, [0, 22.5, 0], [62, 3, 5]], [B, col.stoneL, [0, 24.3, 0], [63, 0.6, 5.6]], [B, col.lapis, [0, 22.5, 2.55], [40, 1.4, 0.1]], [B, col.lapis, [0, 22.5, -2.55], [40, 1.4, 0.1]]);
    parts.push([SPH, col.gold, [0, 22.5, 2.7], [2.2, 2.2, 0.3]], [B, col.gold2, [-6, 22.8, 2.65], [8, 1.0, 0.1], [0, 0, 0.12]], [B, col.gold2, [6, 22.8, 2.65], [8, 1.0, 0.1], [0, 0, -0.12]]);
    parts.push([SPH, col.gold, [0, 22.5, -2.7], [2.2, 2.2, 0.3]]);
    const geo = lookGeo(parts), base = Math.min(gH(p.x + NRM[k].x * 25, p.z + NRM[k].z * 25), gH(p.x - NRM[k].x * 25, p.z - NRM[k].z * 25)) - 0.4;
    lookBatch(root, geo, matGlow, [[p.x, base, p.z, ry, 1]]);
    // flags on top of the pylon poles
    const fm = new T.MeshStandardMaterial({ color: col.red, side: T.DoubleSide, roughness: 0.8 }), fg = new T.PlaneGeometry(3.6, 1.8).translate(1.8, 0, 0);
    for (const sd of [-1, 1]) for (const f of [-5.5, 5.5]) {
      const lx = sd * 25 + f, x = p.x + NRM[k].x * -lx + TAN[k].x * 3.8, z = p.z + NRM[k].z * -lx + TAN[k].z * 3.8; // (the gate's +x is the road's right)
      const m = new T.Mesh(fg, fm); m.position.set(x, base + 27, z); m.userData.ry = ry + Math.PI / 2; m.userData.ph = sd * 2 + f; m.userData.dynamic = true; root.add(m); L.flags.push(m);
    }
    claim(p.x, p.z, 30);
  }
  // ---- 1b the royal viewing pavilion beside the start, packed with spectators ----
  {
    const s = S('Caravan camp'), k = kAt(s.from + 60), side = -1, off = 30;
    const cx = P[k].x + NRM[k].x * side * off, cz = P[k].z + NRM[k].z * side * off, y0 = gH(cx, cz) - 0.3, parts = [];
    // tiered stands (local +x along the road, local -z away from it): four steps, a striped canopy on gilded columns
    for (let i = 0; i < 4; i++) parts.push([B, i % 2 ? col.stone : col.stoneL, [0, 0.6 + i * 1.2, -i * 2], [40, 1.2 + i * 2.4, 2], [0, 0, 0]]);
    for (let i = 0; i < 10; i++) parts.push([B, i % 2 ? col.red : col.cream, [-18 + i * 4, 10.2, -3.5], [4.02, 0.2, 10], [0.12, 0, 0]]);
    for (let i = 0; i < 6; i++) for (const zz of [1, -8]) parts.push([C12, col.gold2, [-19 + i * 7.6, 5, zz], [0.35, 10, 0.35]]);
    parts.push([B, col.lapis, [0, 9.6, 1.5], [40, 0.8, 0.2]], [B, col.gold, [0, 9.0, 1.5], [40, 0.25, 0.22]]);
    for (let i = 0; i < 8; i++) parts.push([B, i % 2 ? col.gold : col.red, [-17.5 + i * 5, 7.8, 1.55], [1.6, 2.4, 0.05]]); // hanging pennants
    const geo = lookGeo(parts);
    // (the pavilion's local frame: +x along the road, +z towards it)
    const rot = Math.atan2(-NRM[k].x * side, -NRM[k].z * side);
    lookBatch(root, geo, mat, [[cx, y0, cz, rot, 1]]);
    // the crowd on the tiers
    const c = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 28; j++) {
      if (rnd() < 0.12) continue;
      const lx = -18.5 + j * 1.37 + (rnd() - 0.5) * 0.3, lz = -i * 2 + 0.2;
      const x = cx + lx * c + lz * sn, z = cz - lx * sn + lz * c;
      const kind = 'fan' + Math.floor(rnd() * 6); addAt(kind, x, y0 + (i + 1) * 2.4 - 1.2 + 0.05, z, rot + (rnd() - 0.5) * 0.4, 0.95 + rnd() * 0.2);
    }
    claim(cx, cz, 26);
  }
  // ---- camp: big tents, carts, stacked goods, resting camels, wells, lanterns ----
  for (const [name, a, b] of [['Caravan camp', 100, 125], ['Caravan camp ', 20, 290], ['Camp return', 0, 100]]) {
    if (!S(name)) continue;
    for (let x = a; x < b; x += 16) for (const sd of [-1, 1]) {
      const lat = sd * (D.verge + 14 + rnd() * 30), q = at(name, x + rnd() * 8, lat);
      if (!free(q.x, q.z, 6, 5)) continue;
      const r = rnd(), ry = faceRoad(q.x, q.z, q.k);
      if (r < 0.35) { add(['tentA', 'tentB', 'tentC'][Math.floor(rnd() * 3)], q.x, q.z, ry, 0.9 + rnd() * 0.25); fires.push(q.x + Math.sin(ry) * 7, gH(q.x, q.z) + 1.2, q.z + Math.cos(ry) * 7); }
      else if (r < 0.5) add(['stall', 'stall2', 'stall3'][Math.floor(rnd() * 3)], q.x, q.z, ry, 1);
      else if (r < 0.62) add(rnd() < 0.6 ? 'camelLie' : 'camelStand', q.x, q.z, rnd() * 6.28, 0.9 + rnd() * 0.15);
      else if (r < 0.72) add('cart', q.x, q.z, ry + 1.2, 1);
      else if (r < 0.8) add('well', q.x, q.z, rnd() * 6.28, 1);
      else if (r < 0.9) add('jars', q.x, q.z, rnd() * 6.28, 1);
      else add('crates', q.x, q.z, rnd() * 6.28, 1.2);
      claim(q.x, q.z, 6);
    }
  }
  // ---- whoops, climb, oasis bend: villages of watchtowers, wells, carts, jars ----
  for (const [name, n0] of [['Dune whoops', 8], ['Camel corner', 4], ['Dune climb', 5], ['Oasis bend', 4], ['Camp return', 4]]) {
    const s = S(name); if (!s) continue; let n = n0;
    for (let i = 0; i < n0 * 3 && n > 0; i++) {
      const x = rnd() * (s.to - s.from), sd = rnd() < 0.5 ? -1 : 1, q = at(name, x, sd * (D.verge + 20 + rnd() * 45));
      if (!free(q.x, q.z, 10, 6)) continue;
      const ry = faceRoad(q.x, q.z, q.k), r = rnd();
      add(r < 0.3 ? 'tower' : r < 0.5 ? 'well' : r < 0.7 ? 'cart' : r < 0.85 ? 'jars' : ['stall', 'stall2', 'stall3'][Math.floor(rnd() * 3)], q.x, q.z, ry, 1); claim(q.x, q.z, 8); n--;
    }
  }
  // ---- the avenue of sphinxes up to the pyramid (High plateau), braziers between them ----
  {
    const s = S('High plateau'), ps = S('The pyramid'), from = s.from + 20, to = ps.from + 40;
    for (let d = from; d < to; d += 16) for (const sd of [-1, 1]) {
      const k = kAt(d), lanes = dunesLanes(k), e = sd > 0 ? lanes[lanes.length - 1][1] + 6 : lanes[0][0] - 6;
      const x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e, ry = Math.atan2(-NRM[k].x * sd, -NRM[k].z * sd);
      { let lo = gH(x, z); for (const f of [-1, 1]) lo = Math.min(lo, gH(x + Math.sin(ry) * f * 6, z + Math.cos(ry) * f * 6)); add('sphinx', x, z, ry, 1.6, lo - gH(x, z) - 0.25); } // (sunk to its lowest corner: on the slope its plinth floated)
      const k2 = kAt(d + 8), e2 = sd > 0 ? dunesLanes(k2)[dunesLanes(k2).length - 1][1] + 4 : dunesLanes(k2)[0][0] - 4, x2 = P[k2].x + NRM[k2].x * e2, z2 = P[k2].z + NRM[k2].z * e2;
      add('brazier', x2, z2, 0, 1.1); fires.push(x2, gH(x2, z2) + 3.3, z2);
      claim(x, z, 6);
    }
  }
  // ---- the pyramid: carved stone faces, gold trims, a gate at the foot of the ramp, obelisks, braziers ----
  if (pyr) {
    const s = S('The pyramid'), len = pyr.len, uc = (D.rampTo + D.slotTo) / 2, kc = kAt(s.from + uc * len), ry = Math.atan2(TAN[kc].x, TAN[kc].z);
    const blockTex = lookTex(128, 128, (g, w, h) => { g.fillStyle = '#e9cf98'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,85,45,.55)'; g.lineWidth = 2;
      for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 16) % 2 * 16; x < w; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } }
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,200' : '150,105,60'},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }, true);
    blockTex.repeat.set(6, 1);
    // the kit's step layers get a carved stone-block texture (the same stepped boxes, just dressed)
    const layerMat = new T.MeshStandardMaterial({ map: blockTex, color: 0xffffff, roughness: 0.9 });
    const layerMat2 = new T.MeshStandardMaterial({ map: blockTex, color: 0xe6d2b0, roughness: 0.9 });
    L.pyrMats = [layerMat, layerMat2];
    trackGroup.traverse(o => { if (o.isMesh && o.geometry === boxGeo && o.parent && o.parent.isGroup && o.parent !== trackGroup && Math.abs(o.parent.position.x - pyr.x) < 1 && Math.abs(o.parent.position.z - pyr.z) < 1 && o.scale.x > 20) o.material = o.material.color.getHex() === 0xf3d79a ? layerMat : layerMat2; });
    // trims, braziers on every other step's corners, a gold band round the summit, hieroglyph banners on the near face
    const g = new T.Group(); g.position.set(pyr.x, pyr.y - 0.4, pyr.z); g.rotation.y = ry; root.add(g);
    const parts = [];
    for (const [i, Ly] of pyr.layers.entries()) {
      const y = Ly.y - (pyr.y - 0.4), w = Ly.w;
      parts.push([B, i % 2 ? col.gold2 : col.lapis, [-w + 0.3, y - 0.2, (Ly.a0 + Ly.a1) / 2], [0.5, 0.3, Ly.a1 - Ly.a0], [0, 0, 0]], [B, i % 2 ? col.gold2 : col.lapis, [w - 0.3, y - 0.2, (Ly.a0 + Ly.a1) / 2], [0.5, 0.3, Ly.a1 - Ly.a0]]);
      if (i % 2 === 0) for (const sx of [-1, 1]) for (const zz of [Ly.a0 + 1.5, Ly.a1 - 1.5]) { parts.push([C8, col.gold2, [sx * (w - 1.5), y + 0.4, zz], [0.6, 0.8, 0.6]]); const v = new T.Vector3(sx * (w - 1.5), y + 1.2, zz).applyAxisAngle(new T.Vector3(0, 1, 0), ry); fires.push(pyr.x + v.x, pyr.y - 0.4 + v.y, pyr.z + v.z); }
    }
    const L0 = pyr.layers[0];
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) parts.push([B, [col.red, col.lapis, col.gold, col.turq, col.red][i], [sx * (D.midW + 3 + i * 5), 4, L0.a0 - 0.1], [3.2, 7, 0.15]]); // hieroglyph banners on the face
    lookBatch(g, lookGeo(parts), matGlow, [[0, 0, 0, 0, 1]]);
    // the gate the middle road climbs through: two pylons and a lintel well above the cars, a gold sun disc on it
    const kg = kAt(s.from + (D.rampFrom - 0.06) * len), gp = P[kg], gry = Math.atan2(TAN[kg].x, TAN[kg].z), gate = [];
    for (const sd of [-1, 1]) gate.push([B, col.stone, [sd * 11.5, 7, 0], [7, 14, 4]], [B, col.stoneL, [sd * 11.5, 14.3, 0], [7.6, 0.7, 4.6]], [B, col.lapis, [sd * 11.5, 10.5, 2.05], [5, 0.9, 0.1]], [B, col.red, [sd * 11.5, 7, 2.05], [4, 3.6, 0.1]], [SPH, col.gold, [sd * 11.5, 7, 2.1], [1, 1, 0.1]], [CN4, col.gold, [sd * 11.5, 15.6, 0], [1.2, 2.2, 1.2], [0, Math.PI / 4, 0]]);
    lookBatch(root, lookGeo(gate), mat, [[gp.x, gp.y - 0.3, gp.z, gry, 1]]);
    for (const sd of [-1, 1]) { const x = gp.x + Math.cos(gry) * sd * 11.5 + Math.sin(gry) * 2.4, z = gp.z - Math.sin(gry) * sd * 11.5 + Math.cos(gry) * 2.4; fires.push(x, gp.y + 9.5, z); }
    // obelisks and sphinx guards at the split and the join, out past the side roads
    for (const u of [0.1, 0.9]) for (const sd of [-1, 1]) {
      const k = kAt(s.from + u * len), e = sd * (dunesSideOff(u) + D.sideW + 8), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
      add('obelisk', x, z, 0.3, 1.1, -0.2); claim(x, z, 6);
    }
    for (const u of [0.22, 0.5, 0.78]) for (const sd of [-1, 1]) {
      const k = kAt(s.from + u * len), e = sd * (dunesSideOff(u) + D.sideW + 7), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
      add('sphinx', x, z, Math.atan2(-NRM[k].x * sd, -NRM[k].z * sd), 1.7, -0.2);
      const k2 = kAt(s.from + u * len + 10), e2 = sd * (dunesSideOff(u) + D.sideW + 4), x2 = P[k2].x + NRM[k2].x * e2, z2 = P[k2].z + NRM[k2].z * e2;
      add('brazier', x2, z2, 0, 1.1); fires.push(x2, gH(x2, z2) + 3.3, z2);
    }
    // two smaller pyramids behind the big one, out past the far side roads
    const small = lookGeo([[CN4, 0xe7c78c, [0, 0.5, 0], [1, 1, 1], [0, Math.PI / 4, 0]], [CN4, col.gold, [0, 0.93, 0], [0.12, 0.14, 0.12], [0, Math.PI / 4, 0]]]);
    const sm = [];
    for (const [u, sd, sc] of [[0.55, 1, 46], [0.75, -1, 38], [0.3, -1, 30]]) { const k = kAt(s.from + u * len), e = sd * (D.side + D.sideW + 18 + sc * 0.7), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e; sm.push([x, gH(x, z) - 1, z, ry, sc * 1.4, sc, sc * 1.4]); }
    lookBatch(root, small, mat, sm);
  }
  // ---- Temple bend: two seated colossi carved into a sandstone cliff on the outside of the bend ----
  {
    const s = S('Temple bend'), mid = (s.to - s.from) / 2, k = kAt(s.from + mid), lanes = dunesLanes(k), e = lanes[0][0] - 30;
    const cx = P[k].x + NRM[k].x * e, cz = P[k].z + NRM[k].z * e, rot = Math.atan2(NRM[k].x, NRM[k].z), y0 = gH(cx, cz) + 1, parts = []; L.hero.temple = [cx, y0, cz];
    // the cliff (local +z faces the road)
    parts.push([B, 0xc98a5a, [0, 18, -10], [96, 36, 18]], [B, 0xb57848, [0, 37, -12], [100, 4, 22]], [B, 0xd9a06a, [-44, 14, -4], [14, 28, 10]], [B, 0xd9a06a, [44, 14, -4], [14, 28, 10]]);
    for (let i = 0; i < 6; i++) parts.push([B, i % 2 ? 0xbf7f4e : 0xd39563, [0, 3 + i * 6, -0.9], [96, 0.8, 0.4]]); // strata lines
    for (const sx of [-16, 16]) { // a seated giant: throne, legs, torso, arms on the knees, head in a striped headdress, a crown
      parts.push([B, col.stoneD, [sx, 9, -2], [14, 18, 6]], [B, col.stone, [sx - 2.6, 4.5, 3.4], [3.4, 9, 3.4]], [B, col.stone, [sx + 2.6, 4.5, 3.4], [3.4, 9, 3.4]], [B, col.stone, [sx, 10, 1.6], [9, 3, 7.2]],
        [B, col.stone, [sx, 16.5, -0.2], [8, 11, 4.6]], [B, col.stone, [sx - 4.6, 12.5, 2.6], [1.8, 1.8, 6]], [B, col.stone, [sx + 4.6, 12.5, 2.6], [1.8, 1.8, 6]],
        [B, col.stone, [sx, 25, 0.4], [4.6, 5.6, 4.2]], [CN4, col.stoneL, [sx, 26, 0], [5.6, 8, 4.6], [0, Math.PI / 4, 0]], [B, col.lapis, [sx, 24.5, 2.55], [4.4, 0.4, 0.1]], [B, col.lapis, [sx, 23.4, 2.55], [4.4, 0.3, 0.1]],
        [B, col.black, [sx - 1, 25.5, 2.53], [0.9, 0.35, 0.1]], [B, col.black, [sx + 1, 25.5, 2.53], [0.9, 0.35, 0.1]], [B, col.stoneD, [sx, 22, 2.4], [1, 1.6, 0.8]], [C8, col.gold2, [sx, 31.5, -0.2], [1.6, 4, 1.6]]);
    }
    parts.push([B, 0x1a120c, [0, 7, -1.05], [8, 14, 0.2], [0, 0, 0], 1], [B, col.stoneL, [0, 14.8, -0.8], [11, 1.6, 1]], [SPH, col.gold, [0, 17.6, -0.7], [2, 2, 0.3]]); // the doorway, lit at night
    lookBatch(root, lookGeo(parts), matGlow, [[cx, y0, cz, rot, 1]]);
    for (const sx of [-30, -6, 6, 30]) { const x = cx + Math.cos(rot) * sx + Math.sin(rot) * 6, z = cz - Math.sin(rot) * sx + Math.cos(rot) * 6; add('brazier', x, z, 0, 1.3); fires.push(x, gH(x, z) + 3.6, z); }
    claim(cx, cz, 52);
    // a colonnade along the inside of the bend
    const lanesI = k2 => dunesLanes(k2)[dunesLanes(k2).length - 1][1];
    for (let x = 10; x < s.to - s.from - 6; x += 12) { const k2 = kAt(s.from + x), ee = lanesI(k2) + 8, px = P[k2].x + NRM[k2].x * ee, pz = P[k2].z + NRM[k2].z * ee; if (free(px, pz, 6)) { add('column', px, pz, 0, 1, -0.3); claim(px, pz, 4); } }
  }
  // ---- Statue leap: the giant's two legs still standing on their plinth, out past the landing ----
  {
    const s = S('Statue leap'), k = kAt(s.from + D.armTo + 120), e = dunesLanes(k)[dunesLanes(k).length - 1][1] + 40, x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
    const legs = lookGeo([[B, col.stoneD, [0, 2, 0], [22, 4, 14]], [B, col.stoneL, [0, 4.2, 0], [22.6, 0.6, 14.6]], [B, col.stone, [-4, 6, 2.5], [5.5, 3.6, 9]], [B, col.stone, [4, 6, 2.5], [5.5, 3.6, 9]],
      [C12, col.stone, [-4, 13, 0], [2.4, 11, 2.6]], [C12, col.stone, [4, 13, 0], [2.4, 11, 2.6]], [SPH, col.stone, [-4, 18.8, 0], [2.6, 1.6, 2.8]], [SPH, col.stone, [4, 18.8, 0], [2.6, 1.6, 2.8]],
      [C12, col.stone, [-4, 24, 0], [3, 9, 3.2]], [C12, col.stone, [4, 24, 0], [3, 9, 3.2]], [B, col.stoneD, [0, 29, 0], [12, 2.4, 6], [0.1, 0, 0.15]], [B, col.stoneDD, [-1, 30.2, 0], [7, 1.2, 4], [0.3, 0.3, 0.5]]]);
    lookBatch(root, legs, mat, [[x, gH(x, z) - 0.5, z, faceRoad(x, z, k), 1]]); L.hero.legs = [x, gH(x, z), z]; claim(x, z, 16);
  }
  // ---- Dune climb: a natural rock arch and stacked rock towers ----
  {
    const s = S('Dune climb'), k = kAt(s.from + 160), e = dunesLanes(k)[0][0] - 46, x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
    const arch = lookGeo([[new T.TorusGeometry(16, 4.5, 8, 18, Math.PI), 0xc98a5a, [0, 0, 0], [1, 1.15, 1.2]], [DOD, 0xb57848, [-16, 2, 0], [6, 5, 6]], [DOD, 0xb57848, [16, 2, 0], [6, 5, 6]], [DOD, 0xd9a06a, [-6, 18.5, 0], [4, 2.4, 4.4]]]);
    lookBatch(root, arch, mat, [[x, gH(x, z) - 1, z, faceRoad(x, z, k) + Math.PI / 2, 1]]); L.hero.arch = [x, gH(x, z), z]; claim(x, z, 22);
    const stack = lookGeo([[C8, 0xc98a5a, [0, 3, 0], [3.2, 6, 3.2]], [C8, 0xe0a46c, [0, 6.4, 0], [3.4, 0.8, 3.4]], [C8, 0xb57848, [0.4, 9.5, 0], [2.6, 5.6, 2.6]], [C8, 0xe0a46c, [0.4, 12.6, 0], [2.9, 0.7, 2.9]], [DOD, 0xa86a3c, [0.6, 14.4, 0], [3.2, 2.4, 3.2]]]);
    const st = [];
    for (let i = 0; i < 60; i++) { const kk = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, ls = dunesLanes(kk), ee = sd > 0 ? ls[ls.length - 1][1] + 40 + rnd() * 120 : ls[0][0] - 40 - rnd() * 120, px = P[kk].x + NRM[kk].x * ee, pz = P[kk].z + NRM[kk].z * ee;
      if (!free(px, pz, 30, 6)) continue; const sc = 0.8 + rnd() * 1.4; st.push([px, gH(px, pz) - 1, pz, rnd() * 6, sc, sc * (0.8 + rnd() * 0.8), sc]); claim(px, pz, 8); }
    lookBatch(root, stack, mat, st);
  }
  // ---- the oasis: reeds, lily pads, flamingos, a jetty with a boat, rocks round the water, palms ----
  {
    const reed = lookGeo([[C8, 0x5a8a34, [0, 1.6, 0], [0.06, 3.2, 0.06]], [C8, 0x4a7a2a, [0.3, 1.3, 0.2], [0.05, 2.6, 0.05], [0.15, 0, 0.1]], [C8, 0x6a9a3c, [-0.25, 1.4, 0.15], [0.05, 2.8, 0.05], [-0.1, 0, -0.15]], [C8, 0x6b3a1a, [0, 3.3, 0], [0.13, 0.6, 0.13]], [C8, 0x6b3a1a, [0.33, 2.7, 0.25], [0.12, 0.5, 0.12]]]);
    const pad = lookGeo([[C12, 0x3f8a3a, [0, 0, 0], [1, 0.04, 1]], [SPH, 0xff9ac8, [0.3, 0.18, 0.2], [0.28, 0.18, 0.28]]]);
    const flamingo = lookGeo([[SPH, col.pink, [0, 2.4, 0], [0.55, 0.42, 0.85]], [C8, col.pink, [0, 3.1, 0.6], [0.09, 1.2, 0.09], [0.4, 0, 0]], [C8, col.pink, [0, 3.65, 0.95], [0.08, 0.6, 0.08], [-0.5, 0, 0]], [SPH, col.pink, [0, 3.9, 0.95], [0.17, 0.17, 0.24]], [CN4, col.black, [0, 3.8, 1.25], [0.08, 0.35, 0.08], [2.2, 0, 0]],
      [C8, 0xd86a8a, [0.05, 1.1, 0], [0.04, 2.2, 0.04]], [C8, 0xd86a8a, [-0.1, 1.7, 0.1], [0.04, 1.0, 0.04], [0.9, 0, 0]], [B, 0xc0406a, [0, 2.45, -0.6], [0.9, 0.2, 0.6]]]);
    const R = [], Pd = [], F = [], Rk = [];
    for (let i = 0; i < 140; i++) { const a = rnd() * 6.28, r = pool.r - 2 + rnd() * 7, x = pool.x + Math.cos(a) * r, z = pool.z + Math.sin(a) * r, n = nearestOnTrack(x, z); if (Math.abs(dunesLat(x, z, n.i)) < D.verge + 2) continue; R.push([x, D.waterY - 0.4, z, rnd() * 6, 0.8 + rnd() * 0.6]); }
    for (let i = 0; i < 50; i++) { const a = rnd() * 6.28, r = 6 + rnd() * (pool.r - 4), x = pool.x + Math.cos(a) * r, z = pool.z + Math.sin(a) * r, n = nearestOnTrack(x, z); if (Math.abs(dunesLat(x, z, n.i)) < D.road + 3) continue; Pd.push([x, D.waterY + 0.05, z, rnd() * 6, 0.6 + rnd() * 0.8]); }
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, r = pool.r - 6 + rnd() * 3, x = pool.x + Math.cos(a) * r, z = pool.z + Math.sin(a) * r, n = nearestOnTrack(x, z); if (Math.abs(dunesLat(x, z, n.i)) < D.verge + 4) continue; F.push([x, D.waterY - 0.6, z, rnd() * 6, 1]); }
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.28, r = pool.r + 3 + rnd() * 6, x = pool.x + Math.cos(a) * r, z = pool.z + Math.sin(a) * r; if (!free(x, z, 3)) continue; Rk.push([x, gH(x, z), z, rnd() * 6, 0.5 + rnd() * 0.7]); }
    lookBatch(clutter, reed, mat, R, { shadow: false }); lookBatch(clutter, pad, mat, Pd, { shadow: false }); lookBatch(root, flamingo, mat, F); lookBatch(clutter, G.rocks, mat, Rk);
    // a jetty and a moored boat on the far side of the pool from the road
    const kp = pool.k, sd = 1, e = pool.r - 2, jx = pool.x + NRM[kp].x * sd * e, jz = pool.z + NRM[kp].z * sd * e, jry = Math.atan2(-NRM[kp].x * sd, -NRM[kp].z * sd);
    if (Math.abs(dunesLat(jx, jz, nearestOnTrack(jx, jz).i)) > D.verge + 4) {
      const jetty = lookGeo([[B, col.wood, [0, 0.3, 0], [3, 0.25, 12]], ...[-5, -1, 3].flatMap(zz => [[C8, col.woodD, [-1.4, -0.4, zz], [0.15, 2, 0.15]], [C8, col.woodD, [1.4, -0.4, zz], [0.15, 2, 0.15]]])]);
      lookBatch(root, jetty, mat, [[jx + Math.sin(jry) * 4, D.waterY + 0.1, jz + Math.cos(jry) * 4, jry, 1]]);
      L.hero.jetty = [jx, D.waterY, jz]; lookBatch(root, G.boat, mat, [[jx + Math.sin(jry) * 6 + Math.cos(jry) * 3, D.waterY - 0.05, jz + Math.cos(jry) * 6 - Math.sin(jry) * 3, jry, 1]]);
    }
  }
  // ---- palms: groves along the road and round the oasis (on top of the kit's own) ----
  {
    const pl = { palmA: [], palmB: [], palmC: [] }, kinds = ['palmA', 'palmB', 'palmC'];
    const one = (x, z) => { if (!free(x, z, 4)) return; pl[kinds[Math.floor(rnd() * 3)]].push([x, gH(x, z) - 0.2, z, rnd() * 6.28, 0.8 + rnd() * 0.5]); };
    for (let i = 0; i < 110; i++) { const k = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, ls = dunesLanes(k), e = sd > 0 ? ls[ls.length - 1][1] + 6 + rnd() * 40 : ls[0][0] - 8 - rnd() * 40, cx = P[k].x + NRM[k].x * e, cz = P[k].z + NRM[k].z * e;
      const n = 2 + Math.floor(rnd() * 4); for (let j = 0; j < n; j++) one(cx + (rnd() - 0.5) * 14, cz + (rnd() - 0.5) * 14); }
    for (let i = 0; i < 30; i++) { const a = rnd() * 6.28, r = pool.r + 6 + rnd() * 22; one(pool.x + Math.cos(a) * r, pool.z + Math.sin(a) * r); }
    for (const kd of kinds) lookBatch(root, G[kd], mat, pl[kd]);
  }
  // ---- strings of lanterns on poles along both sides of the camp straights and the market stretches ----
  {
    const pole = lookGeo([[C8, col.woodD, [0, 3.5, 0], [0.14, 7, 0.14]], [SPH, col.gold2, [0, 7.1, 0], [0.22, 0.22, 0.22]]]), poles = [];
    // (12-21: the lanterns and their rope are real now; by day the poles stood bare, like black sticks)
    const ropes = [], lanterns = [[], [], []], lanternGeo = c => lookGeo([P_(hdLathe([[0.05, -0.42], [0.2, -0.3], [0.26, -0.05], [0.2, 0.18], [0.06, 0.26]], 8), c, S_.cloth, Z3, Z3, 1), P_(hdLathe([[0.12, 0.24], [0.14, 0.3], [0.03, 0.38]], 8), col.gold2, S_.metal), P_(new T.CylinderGeometry(0.01, 0.01, 0.2, 3), 0x3a2a1a, S_.cloth, [0, 0.45, 0])]);
    for (const [name, a, b] of [['Caravan camp', 15, 125], ['Caravan camp ', 10, 290], ['Camp return', 0, 100], ['Oasis bend', 0, 70]]) {
      const s = S(name); if (!s) continue;
      for (const sd of [-1, 1]) {
        let prev = null;
        for (let x = a; x <= Math.min(b, s.to - s.from); x += 14) {
          const q = at(name, x, sd * (D.verge + 3.5)); 
          const y = gH(q.x, q.z); poles.push([q.x, y, q.z, 0, 1]);
          if (prev) { const rp = []; for (let i = 0; i <= 7; i++) { const t = i / 7, lx = prev[0] + (q.x - prev[0]) * t, ly = prev[1] + (y - prev[1]) * t + 6.95 - Math.sin(t * Math.PI) * 1.3, lz = prev[2] + (q.z - prev[2]) * t; rp.push([lx, ly, lz]); if (i > 0 && i < 7) { lamps.push(lx, ly - 0.15, lz); lanterns[i % 3].push([lx, ly - 0.05, lz, i, 1]); } } ropes.push([hdTube(rp, 0.035, 3, false), 0x3a2a1a, Z3, I3, Z3, 0, S_.cloth]); }
          prev = [q.x, y, q.z];
        }
      }
    }
    lookBatch(root, pole, mat, poles, { shadow: false });
    if (ropes.length) { const rm = new T.Mesh(lookGeo(ropes), mat); rm.frustumCulled = true; root.add(rm); }
    [col.red, col.gold, col.turq].forEach((c, i) => lookBatch(root, lanternGeo(c), matGlow, lanterns[i], { shadow: false }));
  }
  // ---- the kit's own huts, stalls, ruins, tents and palms: swapped for the modelled ones, same spots and sizes ----
  {
    const gone = [], push = (kind, q) => (lists[kind] || (lists[kind] = [])).push(q);
    for (const o of trackGroup.children) { const kp = o.userData.kitProp; if (!kp) continue; if (kp.kind === 'mesa') { (L.mesas || (L.mesas = [])).push(o); continue; } gone.push(o); const { x, z } = kp, y = gH(x, z);
      if (kp.kind === 'hut') { const v = (kp.dome ? 1 : 0) + (rnd() < 0.5 ? 2 : 0), ry = kp.ry; push('hut' + v, [x, y - 0.15, z, ry, kp.w, kp.h, kp.d]);
        if (rnd() < 0.6) { const sd = rnd() < 0.5 ? -1 : 1, lx = sd * (kp.w / 2 - 0.6), lz = kp.d / 2 + 0.8; push('hutJar', [x + Math.cos(ry) * lx + Math.sin(ry) * lz, y, z - Math.sin(ry) * lx + Math.cos(ry) * lz, rnd() * 6, 0.8 + rnd() * 0.3]); } }
      else if (kp.kind === 'stall') push(['stall', 'stall2', 'stall3'][Math.floor(rnd() * 3)], [x, y, z, kp.ry, 1]);
      else if (kp.kind === 'ruin') { const n = Math.max(3, kp.n - 1), c = Math.cos(kp.ry), sn = Math.sin(kp.ry); push('ruinBase', [x, y - 0.1, z, kp.ry, 1]);
        for (let i = 0; i < n; i++) { const lx = (i - 2) * 4, h = 3 + rnd() * 9; push('ruinCol', [x + lx * c, y + 1.1, z - lx * sn, rnd() * 6, 1, h / 11, 1]); } }
      else if (kp.kind === 'tent') push('tentHD' + ['c0301c', 'f3e2c0', '2f6f8f', 'e0892c'].indexOf(kp.c.toString(16)), [x, y - 0.05, z, kp.ry, kp.s]);
      else if (kp.kind === 'palm') push(['palmA', 'palmB', 'palmC'][Math.floor(rnd() * 3)], [x, y - 0.2, z, kp.ry, kp.s * 1.05]);
    }
    // the kit's faceted stones (campfire rings, the rubble by the statue): lumpy modelled rocks in their places
    for (const o of trackGroup.children) if (o.isMesh && o.geometry && o.geometry.type === 'DodecahedronGeometry' && !o.userData.dynamic) {
      const r = o.geometry.parameters.radius * o.scale.x; push('kitRock', [o.position.x, o.position.y - r * 0.55, o.position.z, o.rotation.y, r]); gone.push(o); }
    G.kitRock = lookGeo([P_(hdRock(2.1, 1.5, 1.9, 101, 1), col.stoneD, S_.stone)]);
    for (const o of gone) trackGroup.remove(o);
    G.tentHD.forEach((g, i) => (G['tentHD' + i] = g)); G.huts.forEach((g, i) => (G['hut' + i] = g));
    L.kitSwapped = gone.length;
  }
  // ---- small stuff everywhere (hidden on Low graphics) ----
  scatter('wall', 260, 4, 22, 0.8, 1.3, 4, 3);
  scatter('shrub', 650, 3, 70, 0.6, 1.3, 3, 1);
  scatter('shrub', 650, 1.5, 18, 0.7, 1.4, 1.5, 1);
  scatter('dryShrub', 500, 3, 90, 0.6, 1.4, 3, 1);
  scatter('dryShrub', 450, 1.5, 18, 0.7, 1.4, 1.5, 1);
  scatter('tuft', 1600, 1.5, 50, 0.7, 1.4, 1.5, 0);
  scatter('tuft', 1800, 0.5, 12, 0.8, 1.5, 0.5, 0);
  scatter('rocks', 500, 3, 80, 0.5, 1.4, 3, 1);
  scatter('rocks', 500, 1, 14, 0.5, 1.2, 1, 1);
  scatter('boulder', 120, 15, 140, 0.8, 2.2, 8, 4);
  scatter('bones', 40, 4, 40, 0.8, 1.2, 3, 1);
  scatter('pots', 300, 2, 30, 0.8, 1.2, 2, 1);
  scatter('crates', 220, 3, 30, 0.9, 1.3, 2, 1);
  scatter('barrels', 220, 3, 30, 0.9, 1.2, 2, 1);
  scatter('jars', 120, 3, 30, 0.8, 1.1, 2, 1);
  const small = { wall: 1, jars: 1, shrub: 1, dryShrub: 1, tuft: 1, rocks: 1, bones: 1, pots: 1, crates: 1, barrels: 1 };
  for (const kd in lists) {
    const g = kd.startsWith('fan') ? G.fans[+kd.slice(3)] : G[kd]; if (!g) continue;
    lookBatch(small[kd] ? clutter : root, g, kd === 'tower' || kd === 'brazier' || kd.startsWith('tent') || kd.startsWith('hut') ? matGlow : mat, lists[kd], { shadow: kd !== 'tuft', detail: !!small[kd] });
  }
  L.fire = lookGlowPts(root, fires, 5, 0xffa040, { opacity: 0.3 });
  L.lamps = lookGlowPts(root, lamps, 2.4, 0xffd27a, { opacity: 0 });

  // ---------- on the horizon: three great pyramids ----------
  {
    const cx = (D.box.x0 + D.box.x1) / 2, cz = (D.box.z0 + D.box.z1) / 2, g = lookGeo([[CN4, 0xe2b77a, [0, 0.5, 0], [1, 1, 1], [0, Math.PI / 4, 0]], [CN4, col.gold, [0, 0.965, 0], [0.07, 0.07, 0.07], [0, Math.PI / 4, 0]]]);
    // (out past the farthest road in that direction: at 520 m the biggest one's base sat right over the end of the pyramid section and hid the track)
    const far = a => { let m = 0; for (const p of P) m = Math.max(m, (p.x - cx) * Math.cos(a) + (p.z - cz) * Math.sin(a)); return m; };
    const list = [[0, 140, 150], [0.09, 220, 120], [-0.08, 260, 95]].map(([da, r, h]) => { const a = 2.4 + da, rr = far(a) + r + h * 1.45, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; return [x, -2, z, a, h * 1.45, h, h * 1.45]; });
    const m = lookMat({ roughness: 1 }); L.horizon = lookBatch(root, g, m, list, { shadow: false, cell: 1e6 }); // (39-dunes-sky.js hides these when the rendered sky has its own)
  }
  // ---------- in the sky: hot-air balloons, circling vultures, a flying carpet ----------
  {
    const cx = (D.box.x0 + D.box.x1) / 2, cz = (D.box.z0 + D.box.z1) / 2;
    const balloon = (c1, c2) => {
      const p = [];
      for (let i = 0; i < 10; i++) p.push([new T.SphereGeometry(1, 3, 12, i / 10 * Math.PI * 2, Math.PI * 2 / 10), i % 2 ? c1 : c2, [0, 0, 0], [8, 10, 8]]);
      p.push([new T.CylinderGeometry(1, 0.35, 1, 10, 1, true), c1, [0, -10.5, 0], [4.8, 4, 4.8]], [B, col.wood, [0, -15.5, 0], [2.2, 1.6, 2.2]]);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push([C8, col.woodD, [a * 1.4, -13.3, b * 1.4], [0.04, 3.4, 0.04], [b * 0.2, 0, -a * 0.2]]);
      return lookGeo(p);
    };
    const bals = [[col.red, col.gold], [col.blue, col.white], [col.green, col.gold], [col.purple, col.orange], [col.teal, col.cream]];
    bals.forEach(([a, b], i) => {
      const g = new T.Group(); g.userData.dynamic = true; root.add(g);
      const m = new T.Mesh(balloon(a, b), mat); m.castShadow = false; g.add(m); g.scale.setScalar(1.4);
      L.sky.push({ g, cx: cx + (rnd() - 0.5) * 500, cz: cz + (rnd() - 0.5) * 500, r: 120 + rnd() * 200, a: rnd() * 6.28, v: (rnd() < 0.5 ? -1 : 1) * (0.008 + rnd() * 0.01), y: 90 + rnd() * 70, ph: rnd() * 6 });
    });
    const wingG = new T.BoxGeometry(3.2, 0.12, 1.1).translate(1.6, 0, 0), bodyG = lookGeo([[SPH, 0x2a1d14, [0, 0, 0], [0.45, 0.4, 1.3]], [SPH, 0xd9b8a0, [0, 0.1, 1.2], [0.28, 0.28, 0.3]]]);
    const birdM = new T.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.9 });
    for (let i = 0; i < 7; i++) {
      const g = new T.Group(); g.userData.dynamic = true; root.add(g);
      g.add(new T.Mesh(bodyG, mat)); const wl = new T.Mesh(wingG, birdM), wr = new T.Mesh(wingG, birdM); wr.scale.x = -1; g.add(wl, wr);
      const grp = i < 4 ? 0 : 1, k = grp ? kAt(S('Statue leap').from + 150) : kAt(S('Dune whoops').from + 100);
      L.birds.push({ g, wl, wr, cx: P[k].x + (rnd() - 0.5) * 30, cz: P[k].z + (rnd() - 0.5) * 30, r: 25 + rnd() * 30, a: rnd() * 6.28, v: 0.25 + rnd() * 0.15, y: 45 + rnd() * 25, ph: rnd() * 6 });
    }
    // the flying carpet: a waving rug with tassels and a rider in a turban, looping over the camp
    {
      const g = new T.Group(); g.userData.dynamic = true; root.add(g);
      const rugG = new T.PlaneGeometry(3.2, 5, 4, 10); rugG.rotateX(-Math.PI / 2); rugG.userData.base = Float32Array.from(rugG.attributes.position.array);
      const rugTex = lookTex(64, 100, (c, w, h) => { c.fillStyle = '#9a2a2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffc93c'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#2a4a8a'; c.beginPath(); c.moveTo(w / 2, 18); c.lineTo(w - 14, h / 2); c.lineTo(w / 2, h - 18); c.lineTo(14, h / 2); c.fill(); c.fillStyle = '#ffc93c'; c.fillRect(w / 2 - 4, h / 2 - 4, 8, 8); });
      const rug = new T.Mesh(rugG, new T.MeshStandardMaterial({ map: rugTex, side: T.DoubleSide, roughness: 0.9 })); g.add(rug); g.userData.wave = rugG;
      const rider = new T.Mesh(lookGeo([[SPH, col.teal, [0, 0.8, 0], [0.75, 0.6, 0.75]], [CN6, col.teal, [0, 1.3, 0], [0.6, 1.1, 0.6]], [SPH, 0x8a5a36, [0, 2.15, 0], [0.32, 0.36, 0.32]], [SPH, col.white, [0, 2.4, 0], [0.4, 0.25, 0.4]], [SPH, col.red, [0, 2.65, 0], [0.12, 0.12, 0.12]]]), mat);
      g.add(rider);
      const ck = kAt(S('Caravan camp ').from + 150);
      L.carpet = { g, cx: P[ck].x, cz: P[ck].z, r: 70, a: 0, y: 32 };
    }
  }
  // ---------- the sand: soft wind ripples in the shading of the big ground mesh ----------
  trackGroup.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.vertexColors || !o.material.map || o.material.userData.rippled) return;
    if (o.geometry.attributes.position.count < 20000) return; // (only the desert floor)
    const m = o.material; m.userData.rippled = true; m.userData.keep = true;
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRipW;').replace('#include <project_vertex>', '#include <project_vertex>\nvRipW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRipW;
        float sh2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float sn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh2(i), sh2(i + vec2(1, 0)), f.x), mix(sh2(i + vec2(0, 1)), sh2(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // real sand: big drifts of paler and deeper sand, darker grit in patches, a fine grain up close; a little less candy-orange
          vec2 q = vRipW.xz; float d = length(vViewPosition);
          float big = sn2(q * 0.012) * 0.6 + sn2(q * 0.04) * 0.4, grit = smoothstep(0.55, 0.8, sn2(q * 0.09 + 7.0)) * 0.5 + smoothstep(0.6, 0.9, sn2(q * 0.6)) * 0.5, grain = sn2(q * 3.1) * (1.0 - smoothstep(10.0, 45.0, d));
          vec3 c = diffuseColor.rgb; c *= 0.86 + 0.26 * big - 0.12 * grit + 0.08 * (grain - 0.5);
          float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 0.86);
          diffuseColor.rgb = c;
        }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 q = vRipW.xz; float w1 = sin(dot(q, vec2(0.62, 0.38)) * 1.1 + sin(q.y * 0.05 + q.x * 0.02) * 4.0);
          float w2 = sin(dot(q, vec2(-0.3, 0.9)) * 0.55 + sin(q.x * 0.031) * 3.0);
          float fade = 1.0 - smoothstep(25.0, 140.0, length(vViewPosition));
          vec3 pw = vec3((0.62 * w1 * 0.16 - 0.3 * w2 * 0.1), 0.0, (0.38 * w1 * 0.16 + 0.9 * w2 * 0.1)) * fade;
          normal = normalize(normal + (viewMatrix * vec4(pw, 0.0)).xyz);
        }`);
    };
    m.customProgramCacheKey = () => 'dunesRipple';
    m.needsUpdate = true;
  });
  // ---------- bake the kit's plain scenery into a few big meshes (hundreds of palms, huts and stones were one
  // draw call each); the props above are instanced already ----------
  if (typeof bakeColours === 'function') bakeColours(trackGroup, 160);
  L.built = true;
  lookDunesNight();
  window.__lookDunes = { swapped: L.kitSwapped, tris: Object.fromEntries(Object.entries(lists).map(([k, v]) => { const g = k.startsWith('fan') ? G.fans[+k.slice(3)] : G[k]; return [k, g ? Math.round(g.attributes.position.count / 3 * v.length / 1000) : -1]; })), hero: L.hero, pool: [pool.x, pool.z], lists: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])), fires: fires.length / 3 };
}
