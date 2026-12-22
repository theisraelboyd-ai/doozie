// ---------- Sunfall Dunes (desert track, approved as a mock-up by Quentin on 12-18) ----------
// "Really love the darkness and the lights as they come on, and the changing of the day to night.
// The pyramid jump, super fun." The race lives through a whole day: dawn, a hot midday, sunset (with a
// sandstorm) and a cold dark night lit by torches, campfires and lanterns (28-dunes.js runs the clock).
//
// One closed loop, about 2.6 km (the mock-up's lap was ~30 s, far too short):
//   1 Caravan camp   start/finish between striped tents, campfires and a camel train
//   2 Dune whoops    seven even bumps: flat out you hop crest to crest
//   3 Camel corner   a wide sweeping left with boost pads on the racing line; across its inside a
//                    rough short cut through a grazing camel herd that scatters when you drive at it
//   4 Dune climb     a long steady climb onto the high plateau, sand piles to burst
//   5 The pyramid    the road splits three ways round a giant stepped pyramid: two wide side roads
//                    peel off at about 15 degrees (boosters + weapons: rockets on the right, mines on the
//                    left); the middle climbs steeply up the pyramid's face and over its flat summit
//                    (one good weapon on top), then launches off the far face down a sand landing hill
//                    (Quentin 12-18 15:30: up and over, not through a passage). Every route lands back together on the far side.
//   6 Temple bend
//   7 Statue leap    up the arm of a toppled stone giant, off its open hand, over its head, down
//                    onto the sand far below (a ski-jump landing hill so nobody lands flat)
//   8 Oasis jump     a booster, a wooden kicker, clean over the oasis pool (miss the booster and you
//                    splash down in the water), a good weapon floating on the flight line
//   then back round into camp.
// There is no falling off: the desert is ringed by soft dune banks you bounce off (kids first).
// Good weapons are hidden inside themed props (pots, crates, sand piles) by the weapons lane's
// addHideout() when it is there (see 28-dunes.js).
const DUNES = {
  road: 8,            // half width of the packed-sand road (the game's ROAD_W)
  verge: 16,          // the dune banks sit this far either side of the centre line
  plateau: 14,        // height of the high ground (climb, pyramid, temple bend, top of the statue)
  // the pyramid: [u from, u to] are shares of the section
  side: 50,           // how far out the two side roads run, metres from the middle
  sideW: 8,           // half width of a side road
  midW: 6.5,          // half width of the middle causeway
  pyrH: 26,           // the middle road runs up and over the pyramid's flat summit, this high above the plateau
  splitTo: 0.33,      // side roads reach full spread by this share of the section ...
  joinFrom: 0.67,     // ... and start back in here
  rampFrom: 0.27, rampTo: 0.44, slotTo: 0.52, landTo: 0.86, lipLen: 8, lipH: 1.5, sidePads: [0.2, 0.42, 0.62, 0.8], // middle: steep climb up the face, summit, lip, landing hill
  // the statue: metres into its section
  armFrom: 30, armTo: 90, armH: 10, armW: 6,
  // the oasis: metres into its section
  padAt: 40, kickFrom: 60, kickTo: 75, kickH: 4.2, poolLen: 50, poolY: -0.9, waterY: -0.55,
  // the camel short cut: share of Camel corner where the inside opens up, and how far
  cutIn: 32,
  whoops: { at: 20, n: 7, len: 26, h: 1.7 },
  S: {},              // section start/end (metres) by name, filled by the kit
  L: 0,
};
TRACKS.push({
  id: 'dunes', name: 'Sunfall Dunes', theme: 'dunes', samples: 1300,
  path: [
    ['S', 130, { name: 'Caravan camp' }],
    ['S', 220, { name: 'Dune whoops' }],
    ['L', 120, 80, { name: 'Camel corner' }], ['S', 50],
    ['R', 30, 120, { name: 'Dune climb' }], ['S', 200, { y: DUNES.plateau }],
    ['L', 75, 85, { name: 'High plateau' }],
    ['S', 520, { name: 'The pyramid' }],
    ['L', 70, 80, { name: 'Temple bend' }],
    ['S', 270, { name: 'Statue leap', y: 0 }],
    ['L', 50, 90, { name: 'Oasis bend' }],
    ['S', 262, { name: 'Oasis jump' }],
    ['L', 75, 80, { name: 'Camp return' }],
    ['S', 297, { name: 'Caravan camp ' }], // (a trailing space: the same camp, its own section for the camera label)
  ],
  // weapon rows (lap fractions): after the line, on the 4th whoop crest, half way up the climb, the temple
  // bend run-in and before the oasis booster. None on the pyramid (its roads have their own) or the jumps.
  crates: [0.03, 0.098, 0.27, 0.565, 0.86],
  height(P, L) { dunesHeights(this, P, L); },
});
TRACKS[TRACKS.length - 1].points = expandPath(TRACKS[TRACKS.length - 1].path).pts.filter((p, i) => i % 10 === 0).map(p => [p[0], p[1], p[2]]);

const dsm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function dunesSections(def, L) {
  DUNES.L = L; DUNES.S = {};
  for (const s of def.sections) DUNES.S[s.name] = { from: s.from * L, to: s.to * L };
}
// --- the statue's landing hill: off the hand's lip, a steep stone face, then a long eased slope of sand ---
function dunesStatueY(x) { // x = metres into the Statue leap section
  const D = DUNES, top = D.plateau + D.armH;
  if (x < D.armFrom) return D.plateau;
  if (x < D.armTo) { const t = (x - D.armFrom) / (D.armTo - D.armFrom); return D.plateau + D.armH * Math.pow(t, 1.7); } // steepens to a lip
  const s = x - D.armTo;
  if (s < 10) return top - s * 1.0; // the hand's knuckles: a steep stone face under the lip
  const h0 = top - 10;
  if (s < 130) return h0 * (0.5 + 0.5 * Math.cos(Math.PI * (s - 10) / 120));
  return 0;
}
// --- the oasis: run-up, booster, kicker, the pool (water), far bank ---
function dunesOasisY(x) {
  const D = DUNES;
  if (x < D.kickFrom) return 0;
  if (x < D.kickTo) return D.kickH * Math.pow((x - D.kickFrom) / (D.kickTo - D.kickFrom), 1.5);
  const s = x - D.kickTo;
  if (s < 4) return D.kickH + (D.poolY - D.kickH) * s / 4;
  if (s < D.poolLen) return D.poolY;
  if (s < D.poolLen + 10) return D.poolY * (1 - dsm(0, 1, (s - D.poolLen) / 10));
  return 0;
}
function dunesHeights(def, P, L) {
  dunesSections(def, L);
  const D = DUNES, S = D.S, n = P.length, W = D.whoops;
  for (let i = 0; i < n; i++) {
    const d = i / n * L; let y = P[i].y;
    const w = S['Dune whoops'], st = S['Statue leap'], oa = S['Oasis jump'];
    if (w && d > w.from + W.at && d < w.from + W.at + W.n * W.len) y += W.h * (1 - Math.cos(2 * Math.PI * (d - w.from - W.at) / W.len)) / 2;
    if (st && d >= st.from && d < st.to) y = dunesStatueY(d - st.from);
    if (oa && d >= oa.from && d < oa.to) y = dunesOasisY(d - oa.from);
    P[i].y = y;
  }
}
// ---------- the pyramid's three roads ----------
// u: share of The pyramid section (0..1) at sample k, or -1 outside it
function dunesPyrU(k) {
  const s = DUNES.S['The pyramid']; if (!s) return -1;
  const d = k * SPACING;
  return d >= s.from && d < s.to ? (d - s.from) / (s.to - s.from) : -1;
}
function dunesSideOff(u) { // how far out the side roads are at u
  const D = DUNES; if (u < 0) return 0;
  return D.side * (u < 0.5 ? dsm(0, D.splitTo, u) : dsm(1, D.joinFrom, u));
}
function dunesMidH(u) { // the middle road's height above the plateau at u
  const D = DUNES; if (u < D.rampFrom || u > D.landTo) return 0;
  if (u < D.rampTo) { const t = (u - D.rampFrom) / (D.rampTo - D.rampFrom); return D.pyrH * (t - Math.sin(2 * Math.PI * t) / (2 * Math.PI)); } // steep up the face (about 60% at its steepest)
  const L = DUNES.S['The pyramid'].to - DUNES.S['The pyramid'].from, s = (u - D.slotTo) * L; // metres past the far face
  if (s < -D.lipLen) return D.pyrH;
  if (s < 0) return D.pyrH + D.lipH * Math.pow((s + D.lipLen) / D.lipLen, 1.5); // a kicker lip at the far edge of the summit
  const top = D.pyrH + D.lipH;
  if (s < 14) return top - s * 1.2; // the far face, steep under the lip
  const h0 = top - 16.8, len = (D.landTo - D.slotTo) * L - 14;
  return s - 14 < len ? h0 * (0.5 + 0.5 * Math.cos(Math.PI * (s - 14) / len)) : 0;
}
// the walls between the three roads stand where the roads are far enough apart
function dunesSplit(u) { const D = DUNES; return u >= 0 && dunesSideOff(u) > D.midW + D.sideW + 1; }
// drivable stretches across the road at sample k: [[lo, hi], ...] in metres left (+) of the centre line
const DUNES_OPEN = [[-16, 16]];
function dunesLanes(k) {
  const D = DUNES, u = dunesPyrU(k);
  if (u >= 0) {
    const o = dunesSideOff(u);
    if (dunesSplit(u)) return [[-o - D.sideW, -o + D.sideW], [-D.midW, D.midW], [o - D.sideW, o + D.sideW]];
    return [[-Math.max(D.verge, o + D.sideW), Math.max(D.verge, o + D.sideW)]];
  }
  return DUNES_LIM[k] || DUNES_OPEN;
}
let DUNES_LIM = [];
function dunesLat(x, z, k) { return (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z; }
// the ground hook: the middle causeway rises out of the plateau; everything else is the road height
function dunesGround(x, z, k) {
  // walk to the sample the point is really next to: a car's idx is only updated once a frame, and on a slow
  // frame a fast car is two or three samples past it, so the road height under it would freeze, then jump
  for (let n = 0; n < 6; n++) { const a = (x - P[k].x) * TAN[k].x + (z - P[k].z) * TAN[k].z; if (a > SPACING * 0.5) k = (k + 1) % N; else if (a < -SPACING * 0.5) k = (k + N - 1) % N; else break; }
  const p = P[k], t = TAN[k], along = (x - p.x) * t.x + (z - p.z) * t.z;
  const q = P[(k + (along >= 0 ? 1 : N - 1)) % N], f = Math.min(1, Math.abs(along) / Math.max(1e-6, SPACING));
  let y = p.y + (q.y - p.y) * f;
  const u0 = dunesPyrU(k);
  if (u0 >= 0) {
    // (u from the real position along the road, not the sample's: a per-sample height steps 0.5 m at a time,
    // and each step kicks a fast car into the sky)
    const ps = DUNES.S['The pyramid'], u = (k * SPACING + along - ps.from) / (ps.to - ps.from);
    const lat = dunesLat(x, z, k), h = dunesMidH(u);
    if (h > 0 && Math.abs(lat) < DUNES.midW + 0.8) y += h; // (+0.8: a car scraping the causeway wall stays on top)
  }
  return y;
}

// ---------- the kit: ground, roads, scenery ----------
KITS.dunes = function (def) {
  const D = DUNES;
  dunesSections(def, def.length);
  curTrack.fallText = 'was swallowed by the sand';
  curTrack.sky = { fancy: 0xf3b47a, simple: 0xf0b070, fogNear: 300, fogFar: 1100 };
  curTrack.light = { sun: 0xffd7a6, hemi: 0xa9c3ec, ground: 0xe2a05f, fancy: { sunI: 2.6, hemiI: 1.0, exposure: 1.0 }, simple: { sunI: 1.6, hemiI: 1.5 } };
  trackGroundHook = dunesGround;
  const kAt = d => ((Math.round(d / SPACING) % N) + N) % N;
  const sec = n => D.S[n];
  // per-sample banks: the camel short cut opens up the inside of Camel corner
  DUNES_LIM = [];
  const cc = sec('Camel corner');
  for (let k = 0; k < N; k++) {
    const d = k * SPACING; let lo = -D.verge, hi = D.verge;
    if (cc && d > cc.from - 20 && d < cc.to + 20) { const u = (d - cc.from) / (cc.to - cc.from); hi = D.verge + D.cutIn * Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, u)))); }
    const st = sec('Statue leap'), x = st ? d - st.from : -1;
    if (st && x > D.armFrom - 6 && x < D.armTo + 4) lo = -(hi = D.armW + (x < D.armFrom ? (D.armFrom - x) * 1.5 : 0)); // the arm: stone walls either side
    DUNES_LIM.push([[lo, hi]]);
  }
  const rnd2 = seededRand2('dunes');
  // ---------- materials ----------
  const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, ...o });
  const stoneM = std(0xcdb592), stoneD = std(0xa58d6b), woodM = std(0x8a5a2e), darkWood = std(0x4a2c14);
  stoneM.userData.keep = stoneD.userData.keep = true; D.stoneMats = [stoneM, stoneD]; // (35b-look-dunes-more.js carves these into weathered stone blocks, then merges them)
  D.nightMats = []; D.flames = []; D.fires = []; D.lants = []; D.anim = [];
  const cvTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  // soft wind ripples, faint: (a busy speckle read as grain on the TV, Quentin 12-18)
  const sandTex = cvTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) { g.strokeStyle = `rgba(170,115,60,${0.05 + rnd2() * 0.05})`; g.lineWidth = 4 + rnd2() * 4; g.beginPath(); const y = i * 25.6 + rnd2() * 6; for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.0245 * 2 + i) * 6); g.stroke(); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd2() < 0.5 ? '255,255,255' : '140,90,40'},${rnd2() * 0.08})`; g.fillRect(rnd2() * w, rnd2() * h, 2, 2); }
  });
  sandTex.wrapS = sandTex.wrapT = T.RepeatWrapping;
  const roadTex = cvTex(128, 256, (g, w, h) => {
    g.fillStyle = '#cf9a5f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd2() < 0.5 ? '255,240,210' : '90,55,25'},${rnd2() * 0.3})`; g.fillRect(rnd2() * w, rnd2() * h, 2, 2); }
    g.fillStyle = 'rgba(110,70,35,.28)'; [0.3, 0.38, 0.62, 0.7].forEach(u => g.fillRect(u * w - 4, 0, 8, h));
    g.fillStyle = '#8f5f35'; g.fillRect(0, 0, w * 0.06, h); g.fillRect(w * 0.94, 0, w * 0.06, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = (y / 16) % 2 ? '#f4e6cc' : '#b23a22'; g.fillRect(w * 0.06, y, w * 0.035, 16); g.fillRect(w * 0.905, y, w * 0.035, 16); }
  });
  roadTex.wrapS = roadTex.wrapT = T.RepeatWrapping; D.roadTex = roadTex;
  const stoneTex = cvTex(128, 256, (g, w, h) => {
    g.fillStyle = '#c9b28c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8d7a60'; g.lineWidth = 3;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 * 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(230,190,120,${rnd2() * 0.4})`; g.fillRect(rnd2() * w, rnd2() * h, 3, 3); }
  });
  stoneTex.wrapS = stoneTex.wrapT = T.RepeatWrapping;
  const plankTex = cvTex(128, 128, (g, w, h) => { for (let y = 0; y < h; y += 16) { g.fillStyle = (y / 16) % 2 ? '#93613a' : '#7d5030'; g.fillRect(0, y, w, 16); g.fillStyle = 'rgba(40,20,5,.5)'; g.fillRect(0, y, w, 2); } });
  plankTex.wrapS = plankTex.wrapT = T.RepeatWrapping;
  const flameTex = cvTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 36, 2, 32, 36, 30); r.addColorStop(0, 'rgba(255,250,210,1)'); r.addColorStop(0.3, 'rgba(255,170,50,.9)'); r.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  D.dustTex = cvTex(32, 32, (g, w) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,235,200,1)'); r.addColorStop(1, 'rgba(255,235,200,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

  const inSec = (k, name, a = 0, b = 1e9) => { const s = sec(name); if (!s) return false; const x = k * SPACING - s.from; return x >= a && x < Math.min(b, s.to - s.from); };
  const isArm = k => inSec(k, 'Statue leap', D.armFrom, D.armTo);
  const isKick = k => inSec(k, 'Oasis jump', D.kickFrom, D.kickTo);
  const isPool = k => inSec(k, 'Oasis jump', D.kickTo, D.kickTo + D.poolLen + 2);
  const isMid = k => { const u = dunesPyrU(k); return u >= 0 && dunesSplit(u); };
  // ---------- ground: dunes everywhere, flattened round the roads, banks rising past the edges ----------
  const lanesW = k => { const L2 = dunesLanes(k); return [L2[0][0], L2[L2.length - 1][1]]; };
  const cells = new Map(), CELL = 24, key = (a, b) => a * 10007 + b;
  for (let k = 0; k < N; k++) { const c = key(Math.floor(P[k].x / CELL), Math.floor(P[k].z / CELL)); (cells.get(c) || cells.set(c, []).get(c)).push(k); }
  const duneN = (x, z) => { const s = Math.sin(x * 0.019 + Math.sin(z * 0.011) * 1.7) * 0.6 + Math.sin(z * 0.024 + x * 0.008 + Math.sin(x * 0.006) * 2) * 0.4; return s > 0 ? s : s * 0.45; };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  D.box = { x0, x1, z0, z1 };
  const pool = (() => { const o = sec('Oasis jump'), k = kAt(o.from + D.kickTo + D.poolLen / 2); return { x: P[k].x, z: P[k].z, r: D.poolLen / 2 + 8, k }; })();
  D.pool = pool;
  const axis = (lo, hi, step, far) => { const a = []; for (let v = lo - far, st = 160; v < lo; ) { a.push(v); v += st; st = Math.max(step, st * 0.8); } for (let v = lo; v <= hi; v += step) a.push(v); for (let v = hi, st = step; v < hi + far; ) { st = Math.min(160, st * 1.25); v += st; a.push(v); } return a; };
  const XS = axis(x0 - 90, x1 + 90, 5, 1800), ZS = axis(z0 - 90, z1 + 90, 5, 1800);
  const nx = XS.length, nz = ZS.length, pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const cS = new T.Color(0xe3a359), cL = new T.Color(0xf4c47e), cT = new T.Color(0xc27a3c), cR = new T.Color(0xd9894f), cD = new T.Color(0xb98450), cG = new T.Color(0x7d9a3c), cW = new T.Color(0x8c6a43), c = new T.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = XS[i], z = ZS[j], r0 = Math.hypot(x - (x0 + x1) / 2, z - (z0 + z1) / 2);
    const dn = duneN(x, z);
    let wild = dn * (3 + Math.max(0, Math.min(40, (r0 - 520) * 0.05))), h, road = 0, edgeOut = 99;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let bd = 1e18, bk = -1;
    for (let a = -7; a <= 7; a++) for (let e = -7; e <= 7; e++) { const L2 = cells.get(key(cx + a, cz + e)); if (L2) for (const k of L2) { const dd = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; if (dd < bd) { bd = dd; bk = k; } } }
    h = wild;
    if (bk >= 0) {
      const lat = dunesLat(x, z, bk), raised = isArm(bk) || isKick(bk), [lo, hi] = raised ? [-D.verge, D.verge] : lanesW(bk), out = lat > hi ? lat - hi : lat < lo ? lo - lat : 0;
      edgeOut = out;
      // (the big dunes stand well back from the road, so none hides the track from the camera)
      wild = dn * (3 + Math.max(0, Math.min(40, (r0 - 520) * 0.05)) * dsm(60, 140, out));
      const ry = isArm(bk) ? D.plateau : isKick(bk) ? 0 : P[bk].y; // (the statue's arm and the kicker stand on the sand)
      // inside the banks: flat at road height. Past them: a soft bank rises 4 m in 10 m, then the dunes
      const bank = 4.2 * dsm(0, 10, out) + Math.max(0, wild) * dsm(8, 50, out);
      const base = ry - 0.35 + bank;
      const k2 = dsm(30, 90, out);
      h = base * (1 - k2) + Math.max(wild, base * 0.5) * k2;
      road = out <= 0 ? 1 : 0;
    }
    // the oasis pool: a hollow of water and green round it
    const dp = Math.hypot(x - pool.x, z - pool.z);
    if (dp < pool.r + 10) { const k3 = dsm(pool.r + 10, pool.r - 4, dp); h = h * (1 - k3) + (D.poolY - 1.6) * k3; }
    const n = j * nx + i; pos.set([x, h, z], n * 3); uv.set([x / 34, z / 34], n * 2);
    c.copy(cS).lerp(cL, Math.max(0, Math.min(1, dn)) * 0.7).lerp(cT, Math.max(0, Math.min(1, -dn * 2.2)) * 0.75).lerp(cR, 0.25 + 0.25 * Math.sin(x * 0.004 + z * 0.006)); // crests catch the light, troughs and big swathes go deep orange
    c.lerp(cG, dsm(pool.r + 26, pool.r + 4, dp) * (0.6 + 0.4 * Math.sin(x * 0.4) * Math.sin(z * 0.3))); c.lerp(cW, dsm(pool.r, pool.r - 8, dp));
    c.lerp(cD, road * 0.22 + dsm(0, 6, edgeOut) * dsm(14, 4, edgeOut) * 0.2);
    col.set([c.r, c.g, c.b], n * 3);
  }
  const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d2 = a + nx, e = d2 + 1; idx.push(a, d2, b, b, d2, e); }
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3)); gg.setAttribute('color', new T.BufferAttribute(col, 3)); gg.setAttribute('uv', new T.BufferAttribute(uv, 2)); gg.setIndex(idx); gg.computeVertexNormals();
  const ground = new T.Mesh(gg, new T.MeshStandardMaterial({ vertexColors: true, map: sandTex, roughness: 1, metalness: 0 })); ground.receiveShadow = true; addTo(ground);
  const gH = (x, z) => { // terrain height at any point (for props)
    let i = 0, j = 0; while (i < nx - 2 && XS[i + 1] <= x) i++; while (j < nz - 2 && ZS[j + 1] <= z) j++;
    const tx = Math.max(0, Math.min(1, (x - XS[i]) / (XS[i + 1] - XS[i]))), tz = Math.max(0, Math.min(1, (z - ZS[j]) / (ZS[j + 1] - ZS[j])));
    const a = pos[(j * nx + i) * 3 + 1], b = pos[(j * nx + i + 1) * 3 + 1], c2 = pos[((j + 1) * nx + i) * 3 + 1], d2 = pos[((j + 1) * nx + i + 1) * 3 + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c2 * (1 - tx) + d2 * tx) * tz;
  };
  D.gH = gH;

  // ---------- road ribbons ----------
  // strip(ks, lat(k), half(k), y(k), tex, color): a textured ribbon over a run of samples
  const strip = (ks, latF, halfF, yF, tex, color = 0xffffff, skirt = 0, skirtM = null) => {
    const ps = [], us = [], ix = []; let v = 0;
    ks.forEach((k, n) => {
      const p = P[k], nr = NRM[k], c0 = latF(k), h = halfF(k), y = yF(k) + 0.06, along = n * SPACING / 16;
      for (const [o, uu] of [[-h, 0], [h, 1]]) { ps.push(p.x + nr.x * (c0 + o), y, p.z + nr.z * (c0 + o)); us.push(uu, along); }
      if (n) ix.push(v - 2, v - 1, v, v - 1, v + 1, v);
      v += 2;
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(us, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, color, roughness: 0.95, metalness: 0, side: T.DoubleSide })); m.receiveShadow = true; addTo(m);
    if (skirt) for (const sgn of [-1, 1]) { // walls down to the ground under a raised road (causeway, kicker)
      const sp = [], si = []; let w = 0;
      ks.forEach((k, n) => { const p = P[k], nr = NRM[k], o = latF(k) + sgn * halfF(k), y = yF(k) + 0.05, gy = Math.min(y, P[k].y - 0.4); sp.push(p.x + nr.x * o, y, p.z + nr.z * o, p.x + nr.x * o, gy - skirt, p.z + nr.z * o); if (n) si.push(w - 2, w - 1, w, w - 1, w + 1, w); w += 2; });
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); g2.setIndex(si); g2.computeVertexNormals();
      const sm = new T.Mesh(g2, skirtM || stoneD); sm.material.side = T.DoubleSide; sm.castShadow = sm.receiveShadow = true; addTo(sm);
    }
    return m;
  };
  const runs = test => { const out = []; let cur = null; for (let k = 0; k <= N; k++) { const kk = k % N; if (k < N && test(kk)) { if (!cur) out.push(cur = []); cur.push(kk); } else if (cur) { cur.push(kk); cur = null; } } return out; };
  // the main road (not over the pool, not where the pyramid splits)
  const isFan = k => { const u = dunesPyrU(k); return u >= 0 && !dunesSplit(u) && dunesSideOff(u) > 0.5; };
  for (const r of runs(k => !isArm(k) && !isKick(k) && !isPool(k) && !isMid(k) && !isFan(k))) strip(r, () => 0, () => D.road, k => P[k].y, roadTex);
  for (const r of runs(isArm)) strip(r, () => 0, () => D.armW, k => P[k].y, stoneTex, 0xffffff, 3, stoneM);
  for (const r of runs(isKick)) strip(r, () => 0, () => D.road, k => P[k].y, plankTex, 0xffffff, 0.5, woodM);
  // the pyramid's three roads
  for (const r of runs(isMid)) {
    strip(r, () => 0, () => D.midW, k => P[k].y + dunesMidH(dunesPyrU(k)), stoneTex, 0xffffff, 1, stoneM);
    for (const sgn of [-1, 1]) strip(r, k => sgn * dunesSideOff(dunesPyrU(k)), () => D.sideW, k => P[k].y, roadTex);
  }
  // the split and the join: the side roads fan out of (and back into) the main road
  // (one road that widens into the fork, then divides: three ribbons laid over each other there showed every kerb crossing)
  // (12-21: the road texture stretched across the whole fan smeared into streaks: the fan is now packed sand tiled by
  // the metre, with the kerbs drawn only down its two outer edges, carrying on the side roads' outer kerbs)
  {
    const fanTex = cvTex(128, 128, (g, w, h) => {
      g.fillStyle = '#cf9a5f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${rnd2() < 0.5 ? '255,240,210' : '90,55,25'},${rnd2() * 0.3})`; g.fillRect(rnd2() * w, rnd2() * h, 2, 2); }
    });
    fanTex.wrapS = fanTex.wrapT = T.RepeatWrapping;
    const half = k => Math.max(D.road, dunesSideOff(dunesPyrU(k)) + D.sideW);
    for (const r of runs(isFan)) {
      const ps = [], us = [], ix = []; let v = 0; const nx = 8;
      r.forEach((k, n) => { const p = P[k], nr = NRM[k], h = half(k), y = P[k].y + 0.06, along = n * SPACING / 16;
        for (let i = 0; i <= nx; i++) { const e = -h + 2 * h * i / nx; ps.push(p.x + nr.x * e, y, p.z + nr.z * e); us.push(e / 16, along); }
        if (n) for (let i = 0; i < nx; i++) { const a = v - nx - 1 + i, b = v + i; ix.push(a, a + 1, b, a + 1, b + 1, b); }
        v += nx + 1; });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(us, 2)); g.setIndex(ix); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: fanTex, roughness: 0.95, metalness: 0, side: T.DoubleSide })); m.receiveShadow = true; addTo(m);
      // the kerbs: the edge and red-and-white band of the road picture, down each outer edge
      for (const sgn of [-1, 1]) {
        const kp = [], ku = [], ki = []; let w = 0;
        r.forEach((k, n) => { const p = P[k], nr = NRM[k], h = half(k), y = P[k].y + 0.075, along = n * SPACING / 16;
          for (const [o, uu] of [[0, 0], [1.6, 0.1]]) { const e = sgn * (h - o); kp.push(p.x + nr.x * e, y, p.z + nr.z * e); ku.push(sgn > 0 ? 1 - uu : uu, along); }
          if (n) ki.push(w - 2, w - 1, w, w - 1, w + 1, w); w += 2; });
        const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(kp, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(ku, 2)); g2.setIndex(ki); g2.computeVertexNormals();
        const km = new T.Mesh(g2, new T.MeshStandardMaterial({ map: roadTex, roughness: 0.95, metalness: 0, side: T.DoubleSide })); km.receiveShadow = true; addTo(km);
      }
    }
  }

  // ---------- markers along the banks: stones and red pennants ----------
  {
    const sg = new T.DodecahedronGeometry(1, 0), fg = new T.CylinderGeometry(0.12, 0.12, 4.5, 5), pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.Float32BufferAttribute([0, 4.4, 0, 0, 3.2, 0, 0, 3.8, 2], 3)); pg.computeVertexNormals();
    const S2 = [], F = [];
    for (let k = 0; k < N; k += 8) {
      if (isPool(k) || isKick(k)) continue;
      for (const [lo, hi] of dunesLanes(k)) for (const e of [lo - 0.8, hi + 0.8]) {
        const x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e, y = dunesGround(x, z, k);
        if (isMid(k) && Math.abs(e) < D.midW + 2) continue; // the causeway has its own walls
        if (isMid(k) && Math.abs(e) < dunesSideOff(dunesPyrU(k)) && dunesSideOff(dunesPyrU(k)) - D.sideW - D.midW < 6) continue; // (none in the narrow gaps where the roads part and meet)
        S2.push([x, y, z]); if (k % 32 === 0) F.push([x, y, z]);
      }
    }
    const mS = new T.InstancedMesh(sg, stoneD, S2.length), mF = new T.InstancedMesh(fg, darkWood, F.length), mP = new T.InstancedMesh(pg, std(0xc0301c, { side: T.DoubleSide }), F.length);
    const o = new T.Object3D();
    S2.forEach((p, i) => { o.position.set(...p); o.rotation.set(rnd2() * 3, rnd2() * 3, 0); o.scale.setScalar(0.7 + rnd2() * 0.6); o.updateMatrix(); mS.setMatrixAt(i, o.matrix); });
    F.forEach((p, i) => { o.position.set(...p); o.rotation.set(0, 0.6, 0); o.scale.setScalar(1); o.updateMatrix(); mF.setMatrixAt(i, o.matrix); mP.setMatrixAt(i, o.matrix); });
    for (const m of [mS, mF, mP]) { m.castShadow = true; addTo(m); }
  }

  // ---------- torches, campfires, lanterns: glowing points, bright at night ----------
  const torch = (x, z, y) => D.flames.push(x, (y == null ? gH(x, z) : y) + 3.9, z, x, (y == null ? gH(x, z) : y), z);
  for (let k = 0; k < N; k += 24) {
    if (isPool(k) || isKick(k)) continue;
    const lanes = dunesLanes(k), side = (k / 24) % 2 ? 1 : -1, e = side > 0 ? lanes[lanes.length - 1][1] + 2.4 : lanes[0][0] - 2.4;
    const x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
    torch(x, z, isArm(k) ? P[k].y : undefined);
  }
  // ---------- the camel short cut: a red Persian rug across the inside of Camel corner, signed and torch-lit ----------
  {
    const cutLen = cc.to - cc.from, cutU = k => (k * SPACING - cc.from) / cutLen, cutLat = k => 40 * Math.sin(Math.PI * cutU(k)) * 0.85;
    // a long red Persian rug laid across the sand (Quentin 12-18): border bands down both sides, medallions down the middle
    const cutTex = cvTex(256, 256, (g, w, h) => {
      g.fillStyle = '#9c1c1c'; g.fillRect(0, 0, w, h);
      // field pattern: small gold and cream lozenges on a lattice
      for (let y = 8; y < h; y += 32) for (let x = 56; x < w - 50; x += 24) { g.fillStyle = ((x + y) / 8) % 2 ? 'rgba(240,200,110,.55)' : 'rgba(250,236,210,.4)'; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4, y); g.lineTo(x, y + 5); g.lineTo(x - 4, y); g.fill(); }
      // the central medallion: stacked diamonds in navy, gold, cream and red
      const cx = w / 2, cy = h / 2, dia = (r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - r * 1.6); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r * 1.6); g.lineTo(cx - r, cy); g.fill(); };
      dia(64, '#1d2f5c'); dia(54, '#e8b54a'); dia(46, '#7a1212'); dia(36, '#f3e2c0'); dia(26, '#1d2f5c'); dia(14, '#e8b54a');
      for (const sy of [0, h]) { g.save(); g.translate(0, sy - cy); dia(40, '#1d2f5c'); dia(30, '#e8b54a'); dia(20, '#9c1c1c'); g.restore(); } // half medallions top and bottom join the next tile
      // border bands down both long sides
      for (const [x0, dir] of [[0, 1], [w, -1]]) {
        const band = (o, ww, c) => { g.fillStyle = c; g.fillRect(dir > 0 ? x0 + o : x0 - o - ww, 0, ww, h); };
        band(0, 6, '#f3e2c0'); band(6, 30, '#1d2f5c'); band(36, 4, '#e8b54a'); band(40, 6, '#5e0f0f');
        for (let y = 0; y < h; y += 16) { g.fillStyle = (y / 16) % 2 ? '#e8b54a' : '#c0301c'; const x = dir > 0 ? x0 + 21 : x0 - 21; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 8); g.lineTo(x, y + 16); g.lineTo(x - 8, y + 8); g.fill(); }
      }
      // a little wear from the camels
      for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(230,190,130,.10)'; g.fillRect(rnd2() * w, rnd2() * h, 2 + rnd2() * 6, 2 + rnd2() * 4); }
    });
    cutTex.wrapS = cutTex.wrapT = T.RepeatWrapping;
    // The rug runs from road edge to road edge (Quentin 12-21: its ends stopped square in the middle of the road,
    // with a torch on the road). Where it leaves and rejoins the road its inner side is cut along the road's edge,
    // over the kerb, so it peels off the main route and folds back into it; the pattern is clipped, not squeezed.
    const RUG = 5.5, edge = D.road - 1.7, rugIn = k => Math.max(cutLat(k) - RUG, edge), rugOut = k => cutLat(k) + RUG;
    const ks = []; for (let k = 0; k < N; k++) { const u = cutU(k); if (u > 0 && u < 1 && rugOut(k) > edge + 0.4) ks.push(k); }
    {
      const ps = [], us = [], ix = []; let v = 0;
      ks.forEach((k, n) => {
        const p = P[k], nr = NRM[k], y = P[k].y + 0.14, along = n * SPACING / 16, c = cutLat(k);
        for (const e of [rugIn(k), rugOut(k)]) { ps.push(p.x + nr.x * e, y, p.z + nr.z * e); us.push((e - (c - RUG)) / (RUG * 2), along); }
        if (n) ix.push(v - 2, v - 1, v, v - 1, v + 1, v);
        v += 2;
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(us, 2)); g.setIndex(ix); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: cutTex, roughness: 0.95, metalness: 0, side: T.DoubleSide })); m.receiveShadow = true; addTo(m);
      // a gold fringe along the cut edge where the rug meets the road (one strip at the way in, one at the way out)
      let run = [];
      const fringe = r => { if (r.length < 2) return; const fp = [], fi = []; r.forEach((k, n) => { const p = P[k], nr = NRM[k], y = P[k].y + 0.16; for (const e of [edge - 0.3, edge + 0.05]) fp.push(p.x + nr.x * e, y, p.z + nr.z * e); if (n) fi.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2); });
        const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); g2.setIndex(fi); g2.computeVertexNormals(); addTo(new T.Mesh(g2, std(0xe8b54a, { side: T.DoubleSide }))); };
      for (const k of ks) { if (cutLat(k) - RUG <= edge) run.push(k); else { fringe(run); run = []; } }
      fringe(run);
    }
    // torches both sides of the track (they come on at night with the rest)
    // (none on the road: the inner row only starts once the rug is clear of the road's edge)
    ks.forEach((k, n) => { if (n % 7) return; for (const sd of [-1, 1]) { const e = cutLat(k) + sd * 7.5; if (e < D.road + 2.5) continue; torch(P[k].x + NRM[k].x * e, P[k].z + NRM[k].z * e); } });
    // a big signpost at the way in, and a pennant arch over it
    // (the sign stands on the inside verge just before the turn-off, facing the cars coming up to it, clear of the rug)
    const k0 = kAt(cc.from - 6), e0 = D.road + 4.5, sx = P[k0].x + NRM[k0].x * e0, sz = P[k0].z + NRM[k0].z * e0, sy = gH(sx, sz);
    const post = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 7, 6), darkWood); post.position.set(sx, sy + 3.5, sz); post.castShadow = true; addTo(post);
    const sign = new T.Mesh(new T.PlaneGeometry(6, 3.8), new T.MeshStandardMaterial({ map: signTexture(['CAMEL', 'SHORT CUT'], '#ffc93c', '#2b1a0a'), side: T.DoubleSide, roughness: 0.7 }));
    sign.position.set(sx, sy + 6, sz); sign.rotation.y = Math.atan2(TAN[k0].x, TAN[k0].z) + Math.PI; sign.castShadow = true; addTo(sign);
    const k1 = ks.find(k => cutU(k) > 0.2) || ks[Math.round(ks.length * 0.2)]; // (the pennant arch where the rug is well clear of the road)
    for (const sd of [-1, 1]) { const e = cutLat(k1) + sd * 6.5, x = P[k1].x + NRM[k1].x * e, z = P[k1].z + NRM[k1].z * e, m = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 8, 6), darkWood); m.position.set(x, gH(x, z) + 4, z); addTo(m); }
    { const a = cutLat(k1) - 6.5, b = cutLat(k1) + 6.5, y0 = gH(P[k1].x, P[k1].z) + 7.6; for (let i = 0; i <= 10; i++) { const t = i / 10, e = a + (b - a) * t, f = new T.Mesh(new T.ConeGeometry(0.5, 1.2, 3), std([0xc0301c, 0xffc93c, 0x2f6f8f][i % 3], { side: T.DoubleSide })); f.position.set(P[k1].x + NRM[k1].x * e, y0 - Math.sin(t * Math.PI) * 1.2 - 0.6, P[k1].z + NRM[k1].z * e); f.rotation.x = Math.PI; addTo(f); } }
  }
  // (12-21: none where the gap to the side roads is narrow, as at the join, where they stood in the merged driving line)
  for (let k = 0; k < N; k += 10) if (isMid(k) && dunesSideOff(dunesPyrU(k)) - D.sideW - D.midW > 12) for (const sgn of [-1, 1]) { const e = sgn * (D.midW + 0.6), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e; torch(x, z, P[k].y + dunesMidH(dunesPyrU(k))); }
  {
    const fp = [], pp = []; for (let i = 0; i < D.flames.length; i += 6) { fp.push(D.flames[i], D.flames[i + 1], D.flames[i + 2]); pp.push([D.flames[i + 3], D.flames[i + 4], D.flames[i + 5]]); }
    const mp = new T.InstancedMesh(new T.CylinderGeometry(0.18, 0.25, 3.4, 6), darkWood, pp.length), o = new T.Object3D();
    pp.forEach((p, i) => { o.position.set(p[0], p[1] + 1.7, p[2]); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); mp.setMatrixAt(i, o.matrix); }); mp.castShadow = true; addTo(mp);
    D.flamePts = glowPts(fp, 3.2, flameTex, 0xffb060);
  }
  function glowPts(arr, size, tex, color) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
    const p = new T.Points(g, new T.PointsMaterial({ map: tex, size, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color, fog: false }));
    p.userData.dynamic = true; p.frustumCulled = false; addTo(p); return p;
  }
  const campfire = (x, z) => {
    const y = gH(x, z);
    for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 3, 6), darkWood); m.position.set(x, y + 0.3, z); m.rotation.set(0, i * 1.05, Math.PI / 2); m.castShadow = true; addTo(m); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, m = new T.Mesh(new T.DodecahedronGeometry(0.55, 0), stoneD); m.position.set(x + Math.cos(a) * 2, y + 0.2, z + Math.sin(a) * 2); addTo(m); }
    D.fires.push(x, y + 1.6, z);
  };
  const tentGeo = new T.ConeGeometry(6, 7, 4), tentCols = [0xc0301c, 0xf3e2c0, 0x2f6f8f, 0xe0892c];
  const tent = (x, z, i, s = 1) => {
    const y = gH(x, z), mt = std(tentCols[i % 4], { emissive: tentCols[i % 4], emissiveIntensity: 0 }); mt.userData.keep = true; D.nightMats.push(mt);
    const m = new T.Mesh(tentGeo, mt); m.position.set(x, y + 3.4 * s, z); m.rotation.y = 0.785 + rnd2() * 0.3; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; addTo(m);
    m.userData.kitProp = { kind: 'tent', x, z, ry: m.rotation.y - 0.785, s, c: tentCols[i % 4] }; // (35-look-dunes.js swaps these for modelled ones)
    const door = new T.Mesh(new T.BoxGeometry(2.2 * s, 3 * s, 0.4), new T.MeshBasicMaterial({ color: 0xffcf6a })); door.position.set(x + Math.sin(m.rotation.y - 0.785) * 4.3 * s, y + 1.5 * s, z + Math.cos(m.rotation.y - 0.785) * 4.3 * s); door.rotation.y = m.rotation.y - 0.785; addTo(door); door.userData.kitProp = { kind: 'skip' };
  };
  // a spot beside the road: metres into a section, lat metres left of the centre line (past the bank if far)
  const spot = (name, x, lat) => { const s = sec(name), k = kAt(s.from + x); return { k, x: P[k].x + NRM[k].x * lat, z: P[k].z + NRM[k].z * lat }; };

  // ---------- 1 Caravan camp ----------
  {
    const k = 0, p = P[k], ang = Math.atan2(TAN[k].x, TAN[k].z), h = D.road + 3;
    for (const sd of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 18.6, 8), darkWood); m.position.set(p.x + NRM[k].x * h * sd, p.y + 9.3, p.z + NRM[k].z * h * sd); m.castShadow = true; addTo(m); }
    const ban = cvTex(512, 96, (g, w, hh) => { g.fillStyle = '#c0301c'; g.fillRect(0, 0, w, hh); g.fillStyle = '#ffc93c'; g.fillRect(0, 8, w, 6); g.fillRect(0, hh - 14, w, 6); g.fillStyle = '#fff4e0'; g.font = 'bold 54px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('SUNFALL DUNES', w / 2, 68); });
    const bm = new T.Mesh(new T.PlaneGeometry(h * 2, 3.4), new T.MeshStandardMaterial({ map: ban, side: T.DoubleSide, roughness: 0.8 })); bm.position.set(p.x, p.y + 17, p.z); /* (just under the gate's lintel, 12-21: at 7.6 m it hid the cars from the chase camera) */ bm.rotation.y = ang + Math.PI; addTo(bm); // across the road, facing the oncoming cars
    // tents both sides of the camp straights (the start and the run home)
    let ti = 0;
    for (const [name, a, b] of [['Caravan camp', 10, 125], ['Caravan camp ', 40, 290]]) for (let x = a; x < b; x += 26) for (const sd of [-1, 1]) {
      const q = spot(name, x + rnd2() * 8, sd * (D.verge + 12 + rnd2() * 16)); tent(q.x, q.z, ti++, 0.8 + rnd2() * 0.35);
      if (rnd2() < 0.35) { const f = spot(name, x + 10, sd * (D.verge + 9)); campfire(f.x, f.z); }
    }
    // lantern strings across the start straight
    for (const x of [30, 70, 110]) {
      const a = spot('Caravan camp', x, D.verge + 2), b = spot('Caravan camp', x, -D.verge - 2), ya = gH(a.x, a.z), yb = gH(b.x, b.z);
      for (const q of [a, b]) { const m = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 8, 5), darkWood); m.position.set(q.x, gH(q.x, q.z) + 4, q.z); addTo(m); }
      for (let i = 0; i <= 14; i++) { const t = i / 14; D.lants.push(a.x + (b.x - a.x) * t, ya + (yb - ya) * t + 7.6 - Math.sin(t * Math.PI) * 1.6, a.z + (b.z - a.z) * t); }
    }
    // stacks of trade crates
    for (const x of [55, 160, 230]) { const q = spot(x < 130 ? 'Caravan camp' : 'Caravan camp ', x < 130 ? x : x - 100, -(D.verge + 5)), y = gH(q.x, q.z); for (let i = 0; i < 4; i++) box(q.x + (i % 2) * 2.6, y + 1.2 + (i > 2 ? 2.4 : 0), q.z + (i > 1 ? 2.6 : 0), 2.4, 2.4, 2.4, 0x8a5a2e); }
  }
  // camel train plodding round the camp (on the outside of the start straight)
  const camelMat = std(0xb07a45), camelGeo = { body: new T.BoxGeometry(1.8, 1.8, 4.2), hump: new T.SphereGeometry(1.1, 8, 6), neck: new T.BoxGeometry(0.8, 2.6, 0.8), head: new T.BoxGeometry(1, 1, 2), leg: new T.CylinderGeometry(0.25, 0.22, 2.8, 5), rug: new T.BoxGeometry(2.2, 0.8, 1.6) };
  const rugM = std(0xc0301c);
  const camel = (s = 1) => {
    const g = new T.Group(), legs = []; g.userData.dynamic = true; g.scale.setScalar(s);
    const part = (geo, m, x, y, z, rx = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
    part(camelGeo.body, camelMat, 0, 3.6, 0); part(camelGeo.hump, camelMat, 0, 4.8, -0.4); part(camelGeo.neck, camelMat, 0, 4.8, 2.3, 0.5); part(camelGeo.head, camelMat, 0, 6, 3.2); part(camelGeo.rug, rugM, 0, 4.7, -1.6);
    for (const [a, b] of [[-0.6, -1.6], [0.6, -1.6], [-0.6, 1.6], [0.6, 1.6]]) { const l = new T.Group(); l.position.set(a, 2.8, b); g.add(l); const o = new T.Mesh(camelGeo.leg, camelMat); o.position.y = -1.4; o.castShadow = true; l.add(o); legs.push(l); }
    addTo(g); return { g, legs };
  };
  {
    const c0 = spot('Caravan camp ', 150, -(D.verge + 40));
    D.train = { cx: c0.x, cz: c0.z, rx: 60, rz: 26, list: [0, 1, 2, 3, 4].map(i => ({ ...camel(), ph: i * 0.09 })), t: 0 };
  }

  // ---------- 2 Dune whoops: little pennants on every crest ----------
  for (let i = 0; i < D.whoops.n; i++) for (const sd of [-1, 1]) {
    const q = spot('Dune whoops', D.whoops.at + D.whoops.len * (i + 0.5), sd * (D.verge + 1.5)), y = gH(q.x, q.z);
    const m = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 5, 5), darkWood); m.position.set(q.x, y + 2.5, q.z); addTo(m);
    const f = new T.Mesh(new T.PlaneGeometry(1.8, 1), std(i % 2 ? 0xffc93c : 0xc0301c, { side: T.DoubleSide })); f.position.set(q.x, y + 4.4, q.z + 0.9); f.rotation.y = Math.PI / 2; addTo(f);
  }

  // ---------- 3 Camel corner: boost pads on the main road, the herd across the inside ----------
  D.pads = [];
  // pad(d metres round the lap, lat, length, big, y, half, latF): a road-wide boost strip (03-b-boost-strip.js)
  // that follows the road; latF(k) for a road that moves sideways (the pyramid's side roads)
  const pad = (d, lat, len = 18, big = false, y, half = D.road, latF) => {
    const k = kAt(d), p = P[k], hy = y != null ? y : p.y, n = Math.round(len / SPACING), k0 = ((k - Math.round(n / 2)) % N + N) % N;
    addTo(boostStrip({ k0, n, lat: latF || lat, half, color: big ? 0xffc040 : 0xffa020, point: y != null ? ((kk, l) => trackPoint(kk, l, hy - P[kk].y)) : undefined }));
    D.pads.push({ k0, len: n, lat, latF, w: half + 0.6, big, y: hy });
  };
  pad(cc.from + 0.28 * (cc.to - cc.from), 0); pad(cc.from + 0.62 * (cc.to - cc.from), 0);
  {
    // the herd stands across the chord of the corner, with two shepherds; they scatter outwards when a car comes
    const robeM = [std(0x2f6f8f), std(0xf3e2c0)], skin = std(0x8a5a36), cloth = std(0xf6efe2);
    const shepherd = i => { const g = new T.Group(); g.userData.dynamic = true; const add2 = (geo, m, y) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); }; add2(new T.ConeGeometry(1.1, 3.4, 8), robeM[i % 2], 1.7); add2(new T.SphereGeometry(0.55, 10, 8), skin, 3.8); add2(new T.SphereGeometry(0.62, 10, 8, 0, 6.3, 0, 1.6), cloth, 3.95); const st = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 4.6, 5), darkWood); st.position.set(0.9, 2.3, 0.3); st.rotation.z = -0.12; g.add(st); addTo(g); return { g, legs: [] }; };
    const H = D.herd = { t: 99, k: 0, list: [] };
    const mid = cc.from + 0.5 * (cc.to - cc.from), km = kAt(mid);
    // the chord's middle is the corner's sagitta in from the arc: 80 * (1 - cos 60) = 40 m
    H.x = P[km].x + NRM[km].x * 34; H.z = P[km].z + NRM[km].z * 34; H.k = km; H.kk = 0;
    for (let i = 0; i < 9; i++) {
      const u = 0.3 + i * 0.05, kk = kAt(cc.from + u * (cc.to - cc.from)), chord = 40 * Math.sin(Math.PI * u) * 0.92;
      const a = i > 6 ? shepherd(i) : camel(0.95 + rnd2() * 0.2), lat = chord - 6 + rnd2() * 12;
      const hx = P[kk].x + NRM[kk].x * lat, hz = P[kk].z + NRM[kk].z * lat, away = lat + (i % 2 ? 18 : -14) + rnd2() * 6;
      H.list.push({ ...a, hx, hz, ax: P[kk].x + NRM[kk].x * away + TAN[kk].x * (rnd2() - 0.5) * 14, az: P[kk].z + NRM[kk].z * away + TAN[kk].z * (rnd2() - 0.5) * 14, face: rnd2() * 6, ph: rnd2() * 6, r: i > 6 ? 1.2 : 2.4 });
    }
  }

  // ---------- 5 The pyramid ----------
  {
    const s = sec('The pyramid'), len = s.to - s.from, ku = u => kAt(s.from + u * len);
    const kc = ku((D.rampTo + D.slotTo) / 2), p = P[kc], ang = Math.atan2(TAN[kc].x, TAN[kc].z), uc = (D.rampTo + D.slotTo) / 2;
    const half = D.side - D.sideW - 2, steps = 10, top = D.midW + 2.5;
    const g = new T.Group(); g.position.set(p.x, p.y - 0.4, p.z); g.rotation.y = ang; addTo(g);
    const sandA = std(0xf3d79a), sandB = std(0xd9b27a), layers = [];
    // each step ends where the road over it gets up to (or comes back down from) its top, so the road always runs on it
    for (let i = 0; i < steps; i++) {
      const hh = D.pyrH / steps, yt = hh * (i + 1) - 0.25;
      let a0 = null, a1 = null;
      for (let u = D.rampFrom; u < D.landTo; u += 0.0005) if (dunesMidH(u) >= yt) { if (a0 == null) a0 = u; a1 = u; }
      if (a0 == null) continue;
      a0 = (a0 - uc) * len; a1 = Math.min((a1 - uc) * len, -a0); // (the far side mirrors the near one, cut back to the far face)
      const w = half + (top - half) * i / (steps - 1);
      const o = new T.Mesh(boxGeo, i % 2 ? sandB : sandA); o.scale.set(w * 2, hh, a1 - a0); o.position.set(0, hh * (i + 0.5), (a0 + a1) / 2); o.castShadow = o.receiveShadow = true; g.add(o);
      layers.push({ a0, a1, w, y: p.y - 0.4 + hh * (i + 1) });
    }
    // gold corner stones on the summit catch the sun
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const L0 = layers[layers.length - 1]; const c = new T.Mesh(new T.ConeGeometry(1.4, 4, 4), std(0xffd54f, { metalness: 0.7, roughness: 0.3 })); c.position.set(sx * (L0.w - 1), D.pyrH + 1.6, sz > 0 ? L0.a1 - 1 : L0.a0 + 1); c.rotation.y = Math.PI / 4; g.add(c); }
    // the causeway's landing hill is sand: a dune slope off the far face
    // obelisks marking the three roads
    for (const [u, lat0] of [[0.14, 0], [0.14, 1], [0.14, -1]]) {
      const lat = lat0 * (dunesSideOff(u) + D.sideW + 3.5); // (12-21: out past each side road's outer kerb; at 22 m they stood on the side roads)
      const k = ku(u), x = P[k].x + NRM[k].x * lat, z = P[k].z + NRM[k].z * lat, y = P[k].y;
      if (lat === 0) continue;
      const ob = new T.Mesh(new T.CylinderGeometry(0.6, 1.4, 12, 4), stoneM); ob.position.set(x, y + 6, z); ob.castShadow = true; addTo(ob);
    }
    // boost pads: the side roads get several (the middle is shorter, so the sides need the speed), one at the foot of the climb
    for (const sgn of [-1, 1]) for (const u of D.sidePads) pad(s.from + u * len, sgn * dunesSideOff(u), 18, false, undefined, D.sideW, kk => sgn * dunesSideOff(dunesPyrU(kk)));
    pad(s.from + (D.rampFrom - 0.03) * len, 0, 18, false, undefined, D.midW);
    D.pyr = { from: s.from, len, x: p.x, z: p.z, y: p.y, tx: TAN[kc].x, tz: TAN[kc].z, layers };
  }

  // ---------- 7 Statue leap: a toppled stone giant ----------
  {
    const s = sec('Statue leap'), k0 = kAt(s.from + D.armFrom), k1 = kAt(s.from + D.armTo);
    const A = new T.Vector3(P[k0].x, P[k0].y, P[k0].z), B = new T.Vector3(P[k1].x, P[k1].y, P[k1].z), len = A.distanceTo(B);
    const arm = new T.Group(); arm.position.copy(A).add(B).multiplyScalar(0.5); arm.lookAt(B); addTo(arm);
    const part = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0) => { const o = new T.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; arm.add(o); return o; };
    // the arm and its parapets are built in short pieces that follow the curved road up the arm,
    // always a little under the road surface (one straight cylinder poked up through the middle of the road)
    {
      const R = D.armW + 0.6, armGeo = new T.CylinderGeometry(R, R + 0.3, 1, 12), up = new T.Vector3(0, 1, 0);
      const seg = (geo, m, a, b, over, sx, sy) => { const o = new T.Mesh(geo, m), d = b.clone().sub(a), L = d.length() + over; o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(up, d.normalize()); o.scale.set(sx, L, sy); o.castShadow = o.receiveShadow = true; addTo(o); };
      const span = ((k1 - k0) % N + N) % N, step = 2;
      for (let i = 0; i < span; i += step) {
        const ka = (k0 + i) % N, kb = (k0 + Math.min(span, i + step)) % N;
        const a = trackPoint(ka, 0, -R - 0.35), b = trackPoint(kb, 0, -R - 0.35);
        seg(armGeo, stoneM, a, b, 0.6, 1, 1);
        for (const sd of [-1, 1]) seg(boxGeo, stoneD, trackPoint(ka, sd * (D.armW + 0.4), 0.6), trackPoint(kb, sd * (D.armW + 0.4), 0.6), 0.15, 0.8, 1.2); // parapets
      }
    }
    // the open hand at the lip: fingers either side, the palm under the road
    part(boxGeo, stoneD, 0, -1.6, len / 2 + 2, D.armW * 2 + 3, 3.4, 6);
    for (let f = 0; f < 4; f++) part(boxGeo, stoneM, -D.armW - 1.6 + (f < 2 ? 0 : D.armW * 2 + 3.2), 1.4, len / 2 + 1 + (f % 2) * 3.4, 2.2, 2.2 + (f % 2), 2.8, -0.3);
    // the head lies under the flight, face up; the shoulders and the body beyond, half buried
    const kh = kAt(s.from + D.armTo + 22), hx = P[kh].x, hz = P[kh].z, hy = dunesStatueY(D.armTo + 22) - 12.5;
    const head = new T.Group(); head.position.set(hx, hy, hz); head.rotation.y = Math.atan2(TAN[kh].x, TAN[kh].z); addTo(head);
    const hp = (geo, m, x, y, z, sx, sy, sz, rx = 0) => { const o = new T.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; head.add(o); };
    hp(new T.SphereGeometry(10, 20, 16), stoneM, 0, 0, 0, 1, 0.92, 1.12);
    hp(boxGeo, stoneM, 0, 9.2, 2.5, 2.6, 3, 5, 0.2); // nose
    for (const x of [-3.6, 3.6]) hp(new T.SphereGeometry(1.4, 8, 6), std(0x4a3420), x, 8.4, -0.5, 1, 1, 1);
    hp(boxGeo, std(0x7b5c3b), 0, 8, 6.4, 6, 1, 1.4);
    hp(new T.CylinderGeometry(9.5, 11, 9, 16), stoneD, 0, -1, 13, 1, 1, 1, Math.PI / 2.2); // the headdress fanned out behind
    // body and the other arm, sunk in the sand beside the landing
    const kb = kAt(s.from + D.armTo + 70), side = -1, bx = P[kb].x + NRM[kb].x * side * 34, bz = P[kb].z + NRM[kb].z * side * 34;
    const body = new T.Mesh(boxGeo, stoneM); body.scale.set(26, 10, 44); body.position.set(bx, gH(bx, bz) + 2, bz); body.rotation.y = Math.atan2(TAN[kb].x, TAN[kb].z) + 0.5; body.castShadow = true; addTo(body);
    for (let i = 0; i < 14; i++) { const q = spot('Statue leap', D.armTo + 30 + rnd2() * 120, (rnd2() < 0.5 ? -1 : 1) * (D.verge + 4 + rnd2() * 20)); const r = new T.Mesh(new T.DodecahedronGeometry(1.5 + rnd2() * 2.5, 0), stoneD); r.position.set(q.x, gH(q.x, q.z) + 0.5, q.z); r.rotation.y = rnd2() * 3; r.castShadow = true; addTo(r); }
    pad(s.from + D.armFrom - 14, 0, 18); // a booster at the foot of the arm, so everyone flies
    D.statue = { k0, k1 };
  }

  // ---------- 8 Oasis: pool, palms, booster, kicker ----------
  {
    const o = sec('Oasis jump');
    const LW = typeof lookWater === 'function' && settings.gfx !== 'low', water = new T.Mesh(new T.CircleGeometry(pool.r + 6, 48), new T.MeshStandardMaterial({ color: LW ? 0x2f8d92 : 0x2aa3c4, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9 }));
    if (LW) lookWater(water.material, { deep: 0.4, shallow: 1.15 });
    water.rotation.x = -Math.PI / 2; water.position.set(pool.x, D.waterY, pool.z); water.userData.dynamic = true; addTo(water);
    D.water = water;
    pad(o.from + D.padAt, 0, 20, true);
    // the kicker's timber legs
    const k0 = kAt(o.from + D.kickFrom), k1 = kAt(o.from + D.kickTo);
    for (const k of [k1, kAt(o.from + D.kickFrom + 8)]) for (const sd of [-1, 1]) { const q = { x: P[k].x + NRM[k].x * sd * (D.road - 0.4), z: P[k].z + NRM[k].z * sd * (D.road - 0.4) }; const m = new T.Mesh(boxGeo, woodM); m.scale.set(0.5, P[k].y + 1, 0.5); m.position.set(q.x, (P[k].y - 1) / 2, q.z); addTo(m); }
    const palmT = std(0x8a6238), palmL = std(0x3f7d2c), leafGeo = new T.BoxGeometry(0.9, 0.12, 6.5).translate(0, 0, 3.1), trunkGeo = new T.CylinderGeometry(0.45, 0.55, 2.2, 6);
    const palm = (x, z, s) => { const g = new T.Group(), y = gH(x, z); g.position.set(x, y, z); g.rotation.y = rnd2() * 6; g.scale.setScalar(s); addTo(g); let px = 0, py = 0; g.userData.kitProp = { kind: 'palm', x, z, ry: g.rotation.y, s };
      for (let i = 0; i < 6; i++) { const m = new T.Mesh(trunkGeo, palmT); m.position.set(px, py + 1.1, 0); m.rotation.z = -i * 0.06; m.castShadow = true; g.add(m); px += Math.sin(i * 0.06) * 2.2; py += 2.1; }
      for (let i = 0; i < 7; i++) { const l = new T.Mesh(leafGeo, palmL); l.position.set(px, py + 0.3, 0); l.rotation.set(0.45, i / 7 * 6.28, 0, 'YXZ'); l.castShadow = true; g.add(l); } };
    D.palm = palm;
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28 + rnd2() * 0.2, r = pool.r + 6 + rnd2() * 14, x = pool.x + Math.cos(a) * r, z = pool.z + Math.sin(a) * r, kk = nearestOnTrack(x, z); if (Math.abs(dunesLat(x, z, kk.i)) < D.verge + 3 && kk.d < 40) continue; palm(x, z, 0.9 + rnd2() * 0.5); }
    D.oasis = { k0, k1 };
  }
  // ---------- life along the whole road: mud-brick huts, market stalls, palm groves, ruins (Quentin 12-18: more like the mock-up) ----------
  {
    const brick = [std(0xd9a066), std(0xe8b27a), std(0xc98f58)], roofM = std(0xb07a45), domeM = std(0xf4ecdc);
    const winM = std(0x3a2414, { emissive: 0xffb050, emissiveIntensity: 0 }); winM.userData.keep = true; D.nightMats.push(winM);
    const awnCols = [0xc0301c, 0xffc93c, 0x2f6f8f, 0x3f9a4a, 0xe0892c, 0x8e3fa0], rugCols = [0x9a2a2a, 0x2a4a8a, 0xb8862a];
    const put = (geo, m, x, y, z, sx, sy, sz, ry = 0) => { const o = new T.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; addTo(o); return o; };
    const hut = (x, z, ry) => {
      const y = gH(x, z), w = 5 + rnd2() * 3, d = 5 + rnd2() * 3, h = 3.5 + rnd2() * 2.5, m = brick[Math.floor(rnd2() * 3)];
      put(boxGeo, m, x, y + h / 2, z, w, h, d, ry);
      put(boxGeo, roofM, x, y + h + 0.25, z, w + 0.6, 0.5, d + 0.6, ry);
      const fx = Math.sin(ry), fz = Math.cos(ry);
      put(boxGeo, winM, x + fx * (d / 2 + 0.05), y + 1.1, z + fz * (d / 2 + 0.05), 1.4, 2.2, 0.15, ry);
      put(boxGeo, winM, x + fx * (d / 2 + 0.05) + fz * w * 0.3, y + h * 0.65, z + fz * (d / 2 + 0.05) - fx * w * 0.3, 0.9, 0.9, 0.15, ry);
      if (rnd2() < 0.4) { const o = new T.Mesh(new T.SphereGeometry(Math.min(w, d) * 0.38, 12, 8, 0, 6.3, 0, 1.6), domeM); o.position.set(x, y + h + 0.4, z); o.castShadow = true; addTo(o); }
    };
    const stall = (x, z, ry) => {
      const y = gH(x, z), c = awnCols[Math.floor(rnd2() * awnCols.length)];
      for (const [a, b] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]]) put(new T.CylinderGeometry(0.1, 0.1, 3.4, 5), darkWood, x + a * Math.cos(ry) + b * Math.sin(ry), y + 1.7, z - a * Math.sin(ry) + b * Math.cos(ry), 1, 1, 1);
      put(boxGeo, std(c), x, y + 3.5, z, 4.4, 0.18, 3.4, ry);
      put(boxGeo, woodM, x, y + 0.6, z, 3.4, 1.2, 1.6, ry);
      put(boxGeo, std(rugCols[Math.floor(rnd2() * 3)]), x + Math.sin(ry) * 3, y + 0.04, z + Math.cos(ry) * 3, 3, 0.06, 2, ry);
      for (let i = 0; i < 3; i++) put(new T.SphereGeometry(0.4, 8, 6), std(i % 2 ? 0xc8703a : 0xe0a060), x + (i - 1) * 0.9 * Math.cos(ry), y + 1.55, z - (i - 1) * 0.9 * Math.sin(ry), 1, 1.2, 1);
    };
    const grove = (x, z) => { const n = 2 + Math.floor(rnd2() * 3); for (let i = 0; i < n; i++) D.palm(x + (rnd2() - 0.5) * 12, z + (rnd2() - 0.5) * 12, 0.85 + rnd2() * 0.5); };
    const ruin = (x, z, ry) => { const y = gH(x, z); for (let i = 0; i < 3 + Math.floor(rnd2() * 3); i++) { const h = 3 + rnd2() * 9; put(new T.CylinderGeometry(1, 1.15, 1, 10), stoneM, x + (i - 2) * 4 * Math.cos(ry), y + h / 2, z - (i - 2) * 4 * Math.sin(ry), 1, h, 1); } put(boxGeo, stoneD, x, y + 0.6, z, 16, 1.2, 4, ry); };
    const kinds = { 'Caravan camp': ['stall', 'grove', 'hut'], 'Caravan camp ': ['stall', 'hut', 'grove'], 'Dune whoops': ['hut', 'grove', 'stall'], 'Camel corner': ['grove', 'hut'], 'Dune climb': ['hut', 'grove', 'ruin'],
      'High plateau': ['ruin', 'grove'], 'The pyramid': ['ruin', 'grove'], 'Temple bend': ['ruin', 'hut'], 'Statue leap': ['ruin'], 'Oasis bend': ['grove', 'hut', 'stall'], 'Oasis jump': ['grove', 'stall'], 'Camp return': ['hut', 'stall', 'grove'] };
    const secOf = d => { for (const n in D.S) if (d >= D.S[n].from && d < D.S[n].to) return n; return 'Caravan camp'; };
    let placed = 0;
    for (let d = 10; d < D.L; d += 26) for (const sd of [-1, 1]) {
      if (rnd2() < 0.25) continue;
      const k = kAt(d), name = secOf(d), list = kinds[name] || ['grove'], kind = list[Math.floor(rnd2() * list.length)];
      const lanes = dunesLanes(k), e = sd > 0 ? lanes[lanes.length - 1][1] + 9 + rnd2() * 26 : lanes[0][0] - 9 - rnd2() * 26;
      const x = P[k].x + NRM[k].x * e + TAN[k].x * (rnd2() - 0.5) * 16, z = P[k].z + NRM[k].z * e + TAN[k].z * (rnd2() - 0.5) * 16;
      const nk = nearestOnTrack(x, z), lat = dunesLat(x, z, nk.i); if (dunesLanes(nk.i).some(([lo, hi]) => lat > lo - 8 && lat < hi + 8)) continue;
      if (Math.hypot(x - pool.x, z - pool.z) < pool.r + 8) continue;
      if (D.pyr && Math.hypot(x - D.pyr.x, z - D.pyr.z) < 95 && kind !== 'grove') continue;
      const ry = Math.atan2(P[k].x - x, P[k].z - z); // facing the road
      const c0 = trackGroup.children.length;
      ({ hut, stall, grove: () => grove(x, z), ruin })[kind](x, z, ry); placed++;
      if (kind !== 'grove') { const made = trackGroup.children.slice(c0); for (const o of made) o.userData.kitProp = { kind: 'skip' }; // (35-look-dunes.js swaps these for modelled ones)
        if (made[0]) made[0].userData.kitProp = { kind, x, z, ry, w: made[0].scale.x, h: made[0].scale.y, d: made[0].scale.z, dome: kind === 'hut' && made.length > 4, n: made.length }; }
    }
    D.scenery = placed;
  }
  // palms dotted round the inside of the loop, little night camps out in the dunes
  for (let i = 0; i < 26; i++) { const x = x0 + rnd2() * (x1 - x0), z = z0 + rnd2() * (z1 - z0), kk = nearestOnTrack(x, z); if (kk.d < 70) continue; D.palm(x, z, 1 + rnd2() * 0.4); }
  for (let i = 0; i < 9; i++) {
    const k = Math.floor(rnd2() * N), sd = rnd2() < 0.5 ? -1 : 1, lanes = dunesLanes(k), e = sd > 0 ? lanes[lanes.length - 1][1] + 26 + rnd2() * 20 : lanes[0][0] - 26 - rnd2() * 20;
    const x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e; if (nearestOnTrack(x, z).d < 34) continue;
    campfire(x, z); tent(x + 6, z + 3, i, 0.6);
  }
  // far-off red mesas ringing the desert
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + rnd2() * 0.3, r = 820 + rnd2() * 120, x = (x0 + x1) / 2 + Math.cos(a) * r, z = (z0 + z1) / 2 + Math.sin(a) * r; const m = new T.Mesh(new T.CylinderGeometry(0.75, 1, 1, 7), std(0xc1643f)); m.scale.set(60 + rnd2() * 90, 50 + rnd2() * 80, 60 + rnd2() * 90); m.position.set(x, gH(x, z) + m.scale.y * 0.35, z); m.userData.kitProp = { kind: 'mesa' }; addTo(m); }
  D.firePts = glowPts(D.fires, 6, flameTex, 0xffa040);
  D.lantPts = glowPts(D.lants, 1.8, flameTex, 0xffe08a);

  // ---------- sky: a dome whose colours follow the time of day (28-dunes.js) ----------
  const U = D.skyU = { sun: { value: new T.Vector3(-0.78, 0.26, 0.57).normalize() }, storm: { value: 0 }, sc: { value: new T.Color(0xb98552) }, top: { value: new T.Color() }, mid: { value: new T.Color() }, hor: { value: new T.Color() }, sunC: { value: new T.Color() }, glow: { value: 0.5 }, night: { value: 0 } };
  const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,sc,top,mid,hor,sunC;uniform float storm,glow,night;
    void main(){vec3 n=normalize(d);float h=n.y;
    vec3 gr=mix(vec3(.83,.6,.36),hor*.6,.5);
    vec3 c=h>0.?mix(hor,mix(mid,top,smoothstep(.05,.6,h)),smoothstep(0.,.12,h)):mix(hor,gr,smoothstep(0.,-.1,h));
    float s=max(dot(n,sun),0.);c+=sunC*(pow(s,8.)*glow+pow(s,mix(900.,2500.,night))*mix(4.,2.5,night));
    c=mix(c,sc*(.85+.25*h)*mix(1.,.25,night),storm);gl_FragColor=vec4(c,1.);}` });
  const sky = new T.Mesh(new T.SphereGeometry(850, 32, 16), skyMat); sky.userData.dynamic = true; sky.frustumCulled = false; sky.renderOrder = -10; addTo(sky); D.sky = sky;
  { const n = 1200, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = rnd2() * 6.28, v = Math.asin(rnd2() * 0.98 + 0.02); a.set([Math.cos(u) * Math.cos(v) * 800, Math.sin(v) * 800, Math.sin(u) * Math.cos(v) * 800], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
    D.stars = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); D.stars.frustumCulled = false; sky.add(D.stars); }
  // the sandstorm: blowing sand round the camera
  { const n = 2200, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([rnd2() * 200 - 100, rnd2() * 40 - 5, rnd2() * 200 - 100], i * 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
    D.sand = new T.Points(g, new T.PointsMaterial({ color: 0xe9c08a, map: D.dustTex, size: 0.9, transparent: true, opacity: 0, depthWrite: false })); D.sand.frustumCulled = false; D.sand.visible = false; D.sand.userData.dynamic = true; addTo(D.sand); }

  window.__dunes = D;
  themeTick = (dt, t) => { if (typeof dunesTick === 'function') dunesTick(dt, t); };
};
// a seeded random of our own, so the scenery is the same every build
function seededRand2(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
