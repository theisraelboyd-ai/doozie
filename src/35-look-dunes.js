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
  L.hero = {}; L.sky = []; L.birds = []; L.carpet = null; L.glowMats = []; L.flags = []; L.built = false;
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

  // ---------- materials ----------
  const mat = lookMat({ roughness: 0.9 }), matGlow = lookMat({ roughness: 0.85 }), metalM = lookMat({ roughness: 0.35, metalness: 0.6 });
  L.glowMats.push(matGlow, mat);
  const B = new T.BoxGeometry(1, 1, 1), C8 = new T.CylinderGeometry(1, 1, 1, 6), C12 = new T.CylinderGeometry(1, 1, 1, 10), CN4 = new T.ConeGeometry(1, 1, 4), CN6 = new T.ConeGeometry(1, 1, 6);
  const SPH = new T.SphereGeometry(1, 7, 5), ICO = new T.IcosahedronGeometry(1, 0), DOD = new T.DodecahedronGeometry(1, 0);
  const col = {
    sand: 0xe7b878, stone: 0xd8bf94, stoneL: 0xe8d3a8, stoneD: 0xb19470, stoneDD: 0x8c7254, red: 0xc0301c, gold: 0xffc93c, gold2: 0xe8a92a,
    blue: 0x2f6f8f, teal: 0x2a9d8f, cream: 0xf3e2c0, orange: 0xe0892c, wood: 0x8a5a2e, woodD: 0x4a2c14, palmT: 0x8a6238, palmT2: 0x6e4a28,
    leaf: 0x3f7d2c, leaf2: 0x5a9a34, leaf3: 0x2f6a24, olive: 0x7d8a3c, dry: 0xa8904c, pot: 0xb5623a, pot2: 0xc98a52, camel: 0xb98450, camelD: 0x8f6235,
    lapis: 0x2a4a9a, turq: 0x3fb8b0, pink: 0xff7aa8, white: 0xf7f2e8, black: 0x1d1510, purple: 0x7a3fa0, green: 0x3f9a4a,
  };
  // ---------- prop geometries ----------
  const G = {};
  // palms: a curving ringed trunk, drooping fronds in two layers, coconuts
  const palmGeo = (hgt, lean, fr) => {
    const parts = []; let x = 0, y = 0; const n = 7;
    for (let i = 0; i < n; i++) { const a = lean * i / n, r0 = 0.5 - i * 0.035; parts.push([C8, i % 2 ? col.palmT : col.palmT2, [x, y + hgt / n / 2, 0], [r0, hgt / n + 0.05, r0], [0, 0, -a]]); x += Math.sin(a) * hgt / n; y += Math.cos(a) * hgt / n; }
    for (let i = 0; i < fr; i++) { const ry = i / fr * Math.PI * 2 + (i % 2) * 0.2, c = i % 3 === 0 ? col.leaf2 : i % 3 === 1 ? col.leaf : col.leaf3, dx = Math.sin(ry), dz = Math.cos(ry);
      parts.push([B, c, [x + dx * 1.6, y + 0.35, dz * 1.6], [1.1, 0.12, 3.4], [-0.35, ry, 0]]);
      parts.push([B, c, [x + dx * 4.4, y - 0.95, dz * 4.4], [0.8, 0.1, 3.2], [0.6, ry, 0]]);
      }
    for (let i = 0; i < 3; i++) parts.push([SPH, 0x6b4a22, [x + Math.cos(i * 1.6) * 0.5, y - 0.5, Math.sin(i * 1.6) * 0.5], [0.32, 0.36, 0.32]]);
    parts.push([SPH, col.leaf3, [x, y + 0.2, 0], [0.7, 0.4, 0.7]]);
    return lookGeo(parts);
  };
  G.palmA = palmGeo(11, 0.35, 9); G.palmB = palmGeo(14, 0.18, 10); G.palmC = palmGeo(8, 0.5, 8);
  G.shrub = lookGeo([[ICO, col.olive, [0, 0.55, 0], [1.2, 0.8, 1.1]], [ICO, 0x6a7a30, [0.8, 0.4, 0.3], [0.8, 0.6, 0.8]], [ICO, 0x8f9a48, [-0.6, 0.35, -0.4], [0.7, 0.5, 0.7]]]);
  G.dryShrub = lookGeo([[ICO, col.dry, [0, 0.5, 0], [1, 0.7, 1]], [ICO, 0x96803e, [0.7, 0.35, 0.2], [0.65, 0.5, 0.6]]]);
  { const p = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; p.push([CN4, i % 2 ? 0xc9b46a : 0xb09a50, [Math.cos(a) * 0.25, 0.7, Math.sin(a) * 0.25], [0.12, 1.4, 0.12], [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35]]); } G.tuft = lookGeo(p); }
  G.rocks = lookGeo([[DOD, col.stoneD, [0, 0.6, 0], [1.6, 1.1, 1.3]], [DOD, col.stone, [1.4, 0.4, 0.6], [0.9, 0.7, 0.9]], [DOD, col.stoneDD, [-1.1, 0.3, -0.5], [0.7, 0.5, 0.6]]]);
  G.boulder = lookGeo([[DOD, col.stoneD, [0, 1.6, 0], [3.2, 2.4, 2.8]], [DOD, 0xc49a6c, [2.2, 0.8, 1.4], [1.6, 1.2, 1.4]]]);
  G.pots = lookGeo([[SPH, col.pot, [0, 0.7, 0], [0.6, 0.75, 0.6]], [C8, col.pot, [0, 1.35, 0], [0.25, 0.3, 0.25]], [SPH, col.pot2, [0.9, 0.5, 0.3], [0.45, 0.55, 0.45]], [C8, col.pot2, [0.9, 0.98, 0.3], [0.2, 0.2, 0.2]], [SPH, 0x8f4a2a, [-0.6, 0.4, 0.7], [0.4, 0.42, 0.4]]]);
  G.crates = lookGeo([[B, col.wood, [0, 0.6, 0], [1.2, 1.2, 1.2]], [B, 0x9b6a3a, [1.3, 0.55, 0.2], [1.1, 1.1, 1.1], [0, 0.3, 0]], [B, 0x7d5030, [0.5, 1.75, 0.1], [1, 1, 1], [0, 0.6, 0]], [B, col.woodD, [0, 0.6, 0.61], [1.24, 0.12, 0.02]]]);
  G.barrels = lookGeo([[C12, 0x7a4a26, [0, 0.7, 0], [0.55, 1.4, 0.55]], [C12, 0x3b3b3b, [0, 0.35, 0], [0.57, 0.08, 0.57]], [C12, 0x3b3b3b, [0, 1.05, 0], [0.57, 0.08, 0.57]], [C12, 0x8a5a2e, [1.1, 0.55, 0.3], [0.5, 1.1, 0.5], [Math.PI / 2, 0.4, 0]]]);
  G.bones = lookGeo([[B, col.white, [0, 0.35, 0], [0.9, 0.6, 1.1]], [CN4, col.white, [0.75, 0.75, 0.1], [0.2, 1, 0.2], [0, 0, -0.9]], [CN4, col.white, [-0.75, 0.75, 0.1], [0.2, 1, 0.2], [0, 0, 0.9]], [B, col.black, [0.22, 0.4, 0.56], [0.2, 0.18, 0.02]], [B, col.black, [-0.22, 0.4, 0.56], [0.2, 0.18, 0.02]], [C8, 0xe8e0cc, [1.6, 0.12, -1.2], [0.1, 1.8, 0.1], [Math.PI / 2, 0.6, 0]], [C8, 0xe8e0cc, [-1.3, 0.12, -1.6], [0.1, 1.4, 0.1], [Math.PI / 2, -0.4, 0]]]);
  // camels at rest (lying down) and standing: rounded body, hump, two-part neck, saddle blanket with tassels
  const camelGeo = (lying, blanket) => {
    const y = lying ? -1.5 : 0, p = [[SPH, col.camel, [0, 3.4 + y, 0], [1.1, 1.0, 2.0]], [SPH, col.camel, [0, 4.4 + y, -0.3], [0.85, 0.85, 1.0]],
      [C8, col.camel, [0, 4.4 + y, 1.9], [0.38, 1.9, 0.42], [-0.8, 0, 0]], [C8, col.camel, [0, 5.6 + y, 2.6], [0.33, 1.3, 0.35], [0.35, 0, 0]],
      [B, col.camel, [0, 6.15 + y, 3.1], [0.55, 0.55, 1.2]], [B, col.camelD, [0, 6.0 + y, 3.72], [0.45, 0.42, 0.3]], [SPH, col.camelD, [0.25, 6.5 + y, 2.6], [0.12, 0.2, 0.12]], [SPH, col.camelD, [-0.25, 6.5 + y, 2.6], [0.12, 0.2, 0.12]],
      [B, blanket, [0, 4.6 + y, -0.6], [2.3, 0.18, 1.7]], [B, col.gold, [0, 4.0 + y, -0.6], [2.32, 0.18, 1.72]], [C8, col.camelD, [0, 3.2 + y, -2.0], [0.1, 1.4, 0.1], [0.4, 0, 0]]];
    for (let i = 0; i < 5; i++) p.push([SPH, i % 2 ? col.red : col.gold, [-1.18, 3.6 + y, -1.3 + i * 0.35], [0.1, 0.16, 0.1]], [SPH, i % 2 ? col.red : col.gold, [1.18, 3.6 + y, -1.3 + i * 0.35], [0.1, 0.16, 0.1]]);
    if (lying) for (const [a, b] of [[-0.8, -1.3], [0.8, -1.3], [-0.8, 1.2], [0.8, 1.2]]) p.push([C8, col.camel, [a, 0.35, b], [0.28, 1.6, 0.28], [Math.PI / 2, 0, 0]]);
    else for (const [a, b] of [[-0.6, -1.5], [0.6, -1.5], [-0.6, 1.5], [0.6, 1.5]]) p.push([C8, col.camel, [a, 2.0, b], [0.26, 1.4, 0.26]], [C8, col.camelD, [a, 0.65, b], [0.2, 1.3, 0.2]], [SPH, col.camelD, [a, 1.35, b], [0.24, 0.24, 0.24]]);
    return lookGeo(p);
  };
  G.camelLie = camelGeo(true, col.lapis); G.camelStand = camelGeo(false, col.red);
  // sphinx: plinth, lion body, paws, head in a striped headdress
  const sphinxGeo = () => {
    const p = [[B, col.stoneD, [0, 0.6, 0], [3.4, 1.2, 7.4]], [B, col.stoneL, [0, 1.25, 0], [3.5, 0.12, 7.5]], [SPH, col.stone, [0, 2.35, -0.8], [1.35, 1.1, 2.6]],
      [B, col.stone, [-0.75, 1.65, 2.2], [0.7, 0.55, 2.6]], [B, col.stone, [0.75, 1.65, 2.2], [0.7, 0.55, 2.6]], [SPH, col.stone, [0, 3.1, 1.0], [1.05, 1.25, 1.0]],
      [B, col.stone, [0, 4.35, 1.35], [1.05, 1.25, 0.95]], [CN4, col.gold2, [0, 4.55, 1.15], [1.25, 1.9, 1.05], [0, Math.PI / 4, 0]], [B, col.lapis, [0, 4.25, 1.85], [1.0, 0.18, 0.05]], [B, col.lapis, [0, 3.95, 1.85], [1.0, 0.12, 0.05]],
      [B, col.stoneL, [0, 4.25, 1.88], [0.82, 1.0, 0.1]], [B, col.black, [-0.2, 4.45, 1.94], [0.18, 0.08, 0.02]], [B, col.black, [0.2, 4.45, 1.94], [0.18, 0.08, 0.02]], [B, col.stoneD, [0, 4.1, 2.0], [0.16, 0.3, 0.12]],
      [B, col.gold2, [-0.85, 3.6, 1.35], [0.3, 1.6, 0.7]], [B, col.gold2, [0.85, 3.6, 1.35], [0.3, 1.6, 0.7]], [C8, col.stone, [0, 2.2, -3.6], [0.2, 1.6, 0.2], [1.2, 0, 0]]];
    return lookGeo(p);
  };
  G.sphinx = sphinxGeo();
  G.obelisk = lookGeo([[B, col.stoneD, [0, 0.8, 0], [3.2, 1.6, 3.2]], [B, col.stoneL, [0, 1.75, 0], [2.6, 0.3, 2.6]], [CN4, col.stone, [0, 8.5, 0], [2.1, 26, 2.1], [0, Math.PI / 4, 0]], [CN4, col.gold, [0, 16.2, 0], [0.85, 2.0, 0.85], [0, Math.PI / 4, 0]],
    [B, col.stoneDD, [0, 7, 1.05], [0.25, 7, 0.05]], [B, col.stoneDD, [0, 7, -1.05], [0.25, 7, 0.05]], [B, col.stoneDD, [1.05, 7, 0], [0.05, 7, 0.25]], [B, col.stoneDD, [-1.05, 7, 0], [0.05, 7, 0.25]]]);
  // (the obelisk's cone is 26 tall centred at 8.5: it pokes below the plinth, a cheap way to taper only the top)
  G.column = lookGeo([[C12, col.stoneD, [0, 0.4, 0], [1.6, 0.8, 1.6]], [C12, col.stone, [0, 6.3, 0], [1.15, 11, 1.15]], [C12, col.lapis, [0, 2.6, 0], [1.18, 0.35, 1.18]], [C12, col.red, [0, 3.1, 0], [1.18, 0.2, 1.18]],
    [C12, col.teal, [0, 10.6, 0], [1.2, 0.3, 1.2]], [CN6, col.stoneL, [0, 12.6, 0], [2.2, 2.6, 2.2], [Math.PI, 0, 0]], [B, col.stoneD, [0, 14.2, 0], [3.4, 0.7, 3.4]]]);
  G.brazier = lookGeo([[C8, col.woodD, [0.5, 1.2, 0], [0.08, 2.5, 0.08], [0, 0, 0.25]], [C8, col.woodD, [-0.25, 1.2, 0.45], [0.08, 2.5, 0.08], [-0.22, 0, -0.12]], [C8, col.woodD, [-0.25, 1.2, -0.45], [0.08, 2.5, 0.08], [0.22, 0, -0.12]],
    [C12, col.gold2, [0, 2.5, 0], [0.9, 0.5, 0.9]], [SPH, 0xff9a3a, [0, 2.75, 0], [0.75, 0.25, 0.75], [0, 0, 0], 1]]);
  G.well = lookGeo([[C12, col.stone, [0, 0.6, 0], [2.2, 1.2, 2.2]], [C12, 0x203040, [0, 1.15, 0], [1.8, 0.08, 1.8]], [B, col.wood, [-2, 2.2, 0], [0.3, 3.4, 0.3]], [B, col.wood, [2, 2.2, 0], [0.3, 3.4, 0.3]], [C8, col.woodD, [0, 3.6, 0], [0.12, 4.2, 0.12], [0, 0, Math.PI / 2]],
    [B, col.red, [0, 4.25, 0], [5, 0.15, 3], [0.3, 0, 0]], [C8, col.wood, [0.6, 2.4, 0], [0.35, 0.5, 0.35]], [C8, 0x7a4a26, [-2.8, 0.4, 0.6], [0.8, 0.8, 0.5]]]);
  G.tower = lookGeo([[B, 0xd9a066, [0, 6, 0], [6, 12, 6]], [B, 0xe8b27a, [0, 12.5, 0], [7, 1, 7]], ...[-1, 1].flatMap(a => [-1, 1].map(b => [B, 0xd9a066, [a * 2.9, 13.6, b * 2.9], [1.2, 1.4, 1.2]])),
    [B, 0x3a2414, [0, 9, 3.02], [1.2, 1.8, 0.1], [0, 0, 0], 1], [B, 0x3a2414, [0, 5, 3.02], [1.2, 1.8, 0.1], [0, 0, 0], 1], [B, 0x3a2414, [3.02, 9, 0], [0.1, 1.8, 1.2], [0, 0, 0], 1], [B, 0x3a2414, [0, 1.3, 3.02], [1.8, 2.6, 0.1]],
    [C8, col.woodD, [0, 16.5, 0], [0.1, 6, 0.1]], [B, col.red, [1.2, 18.6, 0], [2.4, 1.4, 0.06]], [C8, col.woodD, [3.2, 10, 0], [0.12, 0.12, 2.2], [Math.PI / 2, 0, 0]]]);
  // a big Bedouin tent: striped fabric roof on poles, a back wall, rug and cushions out front
  const bigTentGeo = (c1, c2) => {
    const p = [];
    for (let i = 0; i < 6; i++) p.push([B, i % 2 ? c1 : c2, [-5 + i * 2 + 1, 3.6 + (i === 2 || i === 3 ? 0.6 : i === 1 || i === 4 ? 0.3 : 0), 0], [2.02, 0.12, 7], [0, 0, (i < 3 ? 0.18 : -0.18)]]);
    p.push([B, c2, [0, 2.0, -3.4], [12, 3.6, 0.12]], [B, c1, [-6, 2.0, -0.2], [0.12, 3.4, 6.6]], [B, c1, [6, 2.0, -0.2], [0.12, 3.4, 6.6]]);
    for (const [a, b] of [[-5.8, 3.3], [5.8, 3.3], [-2, 3.3], [2, 3.3], [0, -1]]) p.push([C8, col.woodD, [a, 2.1, b], [0.12, 4.4 + (a === 0 ? 0.8 : 0), 0.12]]);
    p.push([B, col.red, [0, 0.04, 5.0], [7, 0.06, 3.6]], [B, col.gold, [0, 0.05, 5.0], [6, 0.065, 2.8]], [B, col.lapis, [0, 0.06, 5.0], [4.6, 0.07, 1.6]]);
    for (let i = 0; i < 4; i++) p.push([SPH, [col.teal, col.orange, col.purple, col.red][i], [-3 + i * 2, 0.4, 1.6 + (i % 2) * 0.5], [0.8, 0.4, 0.6]]);
    p.push([B, 0x3a2414, [0, 1.5, -3.33], [3, 2.6, 0.05], [0, 0, 0], 1]);
    return lookGeo(p);
  };
  G.tentA = bigTentGeo(col.red, col.cream); G.tentB = bigTentGeo(col.blue, col.cream); G.tentC = bigTentGeo(col.orange, 0x5a2a1a);
  // a market stall with hanging carpets, baskets and pots
  G.stall = lookGeo([[B, col.wood, [0, 0.6, 0.6], [4.2, 1.2, 1.4]], ...[[-2, -1], [2, -1], [-2, 1.4], [2, 1.4]].map(([a, b]) => [C8, col.woodD, [a, 1.8, b], [0.1, 3.6, 0.1]]),
    [B, col.teal, [0, 3.7, 0.2], [4.8, 0.14, 3.4], [0.15, 0, 0]], [B, col.red, [-1.2, 2.3, -1.05], [1.6, 2.6, 0.05]], [B, col.lapis, [0.6, 2.4, -1.05], [1.4, 2.4, 0.05]], [B, col.gold, [-1.2, 2.3, -1.03], [1.2, 0.2, 0.05]],
    [SPH, col.pot, [-1.2, 1.5, 0.6], [0.4, 0.45, 0.4]], [SPH, col.pot2, [-0.3, 1.45, 0.6], [0.35, 0.4, 0.35]], [C8, 0xc9a050, [0.8, 1.45, 0.6], [0.5, 0.5, 0.5]], [SPH, 0xff8a2a, [0.8, 1.75, 0.6], [0.4, 0.15, 0.4]], [SPH, col.green, [1.6, 1.5, 0.6], [0.35, 0.3, 0.35]]]);
  G.jars = lookGeo([[SPH, col.pot, [0, 0.9, 0], [0.8, 1.0, 0.8]], [C8, col.pot, [0, 1.95, 0], [0.32, 0.35, 0.32]], [B, col.lapis, [0, 1.1, 0], [1.65, 0.15, 1.65], [0, 0.785, 0]], [SPH, col.pot2, [1.4, 0.7, 0.2], [0.6, 0.75, 0.6]], [C8, col.pot2, [1.4, 1.5, 0.2], [0.25, 0.25, 0.25]]]);
  G.wall = lookGeo([[B, 0xd9a066, [0, 1.1, 0], [6, 2.2, 0.8]], [B, 0xe8b27a, [-1.8, 2.5, 0], [2.4, 0.6, 0.85]], [B, 0xc98f58, [3.8, 0.7, 0.1], [1.6, 1.4, 0.8], [0, 0.2, 0]], [B, 0xd9a066, [4.6, 0.25, 0.9], [0.8, 0.5, 0.6], [0.3, 0.6, 0]], [B, 0xc98f58, [-3.6, 0.3, 0.7], [0.7, 0.6, 0.6], [0, 0.4, 0.3]]]);
  G.cart = lookGeo([[B, col.wood, [0, 1.3, 0], [2.4, 0.3, 4]], [B, 0x7d5030, [-1.15, 1.8, 0], [0.12, 0.9, 4]], [B, 0x7d5030, [1.15, 1.8, 0], [0.12, 0.9, 4]], [C12, col.woodD, [1.3, 0.9, -1], [0.9, 0.15, 0.9], [0, 0, Math.PI / 2]], [C12, col.woodD, [-1.3, 0.9, -1], [0.9, 0.15, 0.9], [0, 0, Math.PI / 2]],
    [C8, col.wood, [0, 1.1, 2.9], [0.08, 2.6, 0.08], [Math.PI / 2 - 0.25, 0, 0]], [SPH, col.dry, [0, 2.0, -0.5], [1, 0.6, 1.4]], [B, col.red, [0, 1.9, 1], [1.8, 0.4, 1]]]);
  // a wooden jetty and a little felucca for the oasis
  G.boat = lookGeo([[SPH, 0x8a5a2e, [0, 0.2, 0], [1.2, 0.55, 3.2]], [B, 0x5a3a1e, [0, 0.45, 0], [2.0, 0.1, 5.4]], [C8, col.woodD, [0, 3.2, 0.4], [0.1, 6, 0.1]], [CN4, col.white, [0, 3.6, -0.2], [0.1, 5.6, 2.2], [0, 0, 0]]]);
  // spectators: a robe and a head, arms up, in a few colours
  const fan = c => lookGeo([[CN6, c, [0, 0.75, 0], [0.42, 1.5, 0.42]], [SPH, 0x8a5a36, [0, 1.7, 0], [0.24, 0.26, 0.24]], [SPH, c === col.white ? col.red : col.white, [0, 1.85, 0], [0.27, 0.15, 0.27]], [C8, c, [0.3, 1.8, 0], [0.06, 0.7, 0.06], [0, 0, -0.4]], [C8, c, [-0.3, 1.8, 0], [0.06, 0.7, 0.06], [0, 0, 0.4]]]);
  G.fans = [col.red, col.blue, col.white, col.gold, col.teal, col.purple].map(fan);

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
    const s = S('Caravan camp'), k = kAt(s.from + 60), ry = Math.atan2(TAN[k].x, TAN[k].z), side = -1, off = 30;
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
      const lx = -18.5 + j * 1.37 + (rnd() - 0.5) * 0.3, lz = -i * 2 + 0.2, ly = 1.2 + i * 1.2 + i * 1.2;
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
      else if (r < 0.5) add('stall', q.x, q.z, ry, 1);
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
      add(r < 0.3 ? 'tower' : r < 0.5 ? 'well' : r < 0.7 ? 'cart' : r < 0.85 ? 'jars' : 'stall', q.x, q.z, ry, 1); claim(q.x, q.z, 8); n--;
    }
  }
  // ---- the avenue of sphinxes up to the pyramid (High plateau), braziers between them ----
  {
    const s = S('High plateau'), ps = S('The pyramid'), from = s.from + 20, to = ps.from + 40;
    for (let d = from; d < to; d += 16) for (const sd of [-1, 1]) {
      const k = kAt(d), lanes = dunesLanes(k), e = sd > 0 ? lanes[lanes.length - 1][1] + 6 : lanes[0][0] - 6;
      const x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e, ry = Math.atan2(-NRM[k].x * sd, -NRM[k].z * sd);
      add('sphinx', x, z, ry, 1.6, -0.2);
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
    for (const [name, a, b] of [['Caravan camp', 15, 125], ['Caravan camp ', 10, 290], ['Camp return', 0, 100], ['Oasis bend', 0, 70]]) {
      const s = S(name); if (!s) continue;
      for (const sd of [-1, 1]) {
        let prev = null;
        for (let x = a; x <= Math.min(b, s.to - s.from); x += 14) {
          const q = at(name, x, sd * (D.verge + 3.5)); 
          const y = gH(q.x, q.z); poles.push([q.x, y, q.z, 0, 1]);
          if (prev) for (let i = 1; i < 7; i++) { const t = i / 7; lamps.push(prev[0] + (q.x - prev[0]) * t, prev[1] + (y - prev[1]) * t + 6.8 - Math.sin(t * Math.PI) * 1.3, prev[2] + (q.z - prev[2]) * t); }
          prev = [q.x, y, q.z];
        }
      }
    }
    lookBatch(root, pole, mat, poles, { shadow: false });
  }
  // ---- small stuff everywhere (hidden on Low graphics) ----
  scatter('wall', 260, 4, 22, 0.8, 1.3, 4, 3);
  scatter('shrub', 900, 3, 70, 0.6, 1.3, 3, 1);
  scatter('shrub', 900, 1.5, 18, 0.7, 1.4, 1.5, 1);
  scatter('dryShrub', 700, 3, 90, 0.6, 1.4, 3, 1);
  scatter('dryShrub', 600, 1.5, 18, 0.7, 1.4, 1.5, 1);
  scatter('tuft', 1600, 1.5, 50, 0.7, 1.4, 1.5, 0);
  scatter('tuft', 1800, 0.5, 12, 0.8, 1.5, 0.5, 0);
  scatter('rocks', 500, 3, 80, 0.5, 1.4, 3, 1);
  scatter('rocks', 500, 1, 14, 0.5, 1.2, 1, 1);
  scatter('boulder', 120, 15, 140, 0.8, 2.2, 8, 4);
  scatter('bones', 40, 4, 40, 0.8, 1.2, 3, 1);
  scatter('pots', 400, 2, 30, 0.8, 1.2, 2, 1);
  scatter('crates', 220, 3, 30, 0.9, 1.3, 2, 1);
  scatter('barrels', 220, 3, 30, 0.9, 1.2, 2, 1);
  scatter('jars', 120, 3, 30, 0.8, 1.1, 2, 1);
  const small = { wall: 1, jars: 1, shrub: 1, dryShrub: 1, tuft: 1, rocks: 1, bones: 1, pots: 1, crates: 1, barrels: 1 };
  for (const kd in lists) {
    const g = kd.startsWith('fan') ? G.fans[+kd.slice(3)] : G[kd]; if (!g) continue;
    lookBatch(small[kd] ? clutter : root, g, kd === 'tower' || kd === 'brazier' || kd.startsWith('tent') ? matGlow : mat, lists[kd], { shadow: kd !== 'tuft', detail: !!small[kd] });
  }
  L.fire = lookGlowPts(root, fires, 5, 0xffa040, { opacity: 0.3 });
  L.lamps = lookGlowPts(root, lamps, 2.4, 0xffd27a, { opacity: 0 });

  // ---------- on the horizon: three great pyramids ----------
  {
    const cx = (D.box.x0 + D.box.x1) / 2, cz = (D.box.z0 + D.box.z1) / 2, g = lookGeo([[CN4, 0xe2b77a, [0, 0.5, 0], [1, 1, 1], [0, Math.PI / 4, 0]], [CN4, col.gold, [0, 0.965, 0], [0.07, 0.07, 0.07], [0, Math.PI / 4, 0]]]);
    // (out past the farthest road in that direction: at 520 m the biggest one's base sat right over the end of the pyramid section and hid the track)
    const far = a => { let m = 0; for (const p of P) m = Math.max(m, (p.x - cx) * Math.cos(a) + (p.z - cz) * Math.sin(a)); return m; };
    const list = [[0, 140, 150], [0.09, 220, 120], [-0.08, 260, 95]].map(([da, r, h]) => { const a = 2.4 + da, rr = far(a) + r + h * 1.45, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; return [x, -2, z, a, h * 1.45, h, h * 1.45]; });
    const m = lookMat({ roughness: 1 }); lookBatch(root, g, m, list, { shadow: false });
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
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRipW;')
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
  window.__lookDunes = { hero: L.hero, pool: [pool.x, pool.z], lists: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])), fires: fires.length / 3 };
}
