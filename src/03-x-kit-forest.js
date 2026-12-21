// ---------- Magical Forest (Jo's track; mock-up approved by Quentin 12-19 12:10: "just go for build") ----------
// A happy, bouncy woodland. One big U: across the top through Toadstool Village, down the left arm
// (Bouncy Mushrooms, Squirrel Woods, Deer Meadow), round the Great Oak at the bottom, back up the right
// arm (Babbling Brook, Lion Rock, Firefly Hollow) and into the village again. The Wishing Lake fills
// the inside of the U. About 2.5 km a lap.
//   2 Bouncy Mushrooms  three road-wide springy toadstools: drive over one and it throws the car up
//                       (28-forest.js); a Magic Mushroom floats high over the last one
//   3 Squirrel Woods    two log hops, then the road runs straight through a giant hollow log
//   4 Deer Meadow       six little whoops; a deer herd gallops across the road in front of the pack
//   5 Great Oak Bend    one big U-turn round the Great Oak; roots arch over the road; the inside of the
//                       bend opens up so you can take the secret route through the oak's roots
//   6 Babbling Brook    a mossy-bank kicker flies you over a shallow ford (miss it: splash through)
//   7 Lion Rock         over a rocky hill with a stone lion on top; a rock lip at the crest = big jump
//   8 Firefly Hollow    a shady dip that goes dusky, glowing toadstools and fireflies
// The season changes every lap of the leader: summer, autumn, snowy winter (28-forest.js).
// No falling off anywhere: mossy banks either side bounce you back (kids first).
// Narnia was only a mood reference: nothing here is named after or styled on it.
const FOREST = {
  road: 8,            // half width of the mossy road (the game's ROAD_W)
  rootTall: 1.45,     // Great Oak Bend's root arches are this much taller than wide, so the chase camera passes under them
  verge: 18,          // the soft banks sit this far either side of the centre line
  logs: [40, 95], logH: 2.2, logLen: 9,         // Squirrel Woods: log hops (metres into the section, lip height, ramp length)
  hollowLog: 320, hollowLen: 40, hollowR: 12, hollowW: 9,   // ... and the giant hollow log the road runs through
  bounce: [40, 85, 130],                          // Bouncy Mushrooms: where the caps sit
  whoops: { at: 20, n: 6, len: 24, h: 1.4 },     // Deer Meadow
  ford: 140, fordY: -1.8, waterY: -1.15, kickEnd: 118, kickH: 2.6, kickLen: 11, // Babbling Brook
  lionLip: 150, lionH: 2.6, lionLen: 10,          // Lion Rock (the flat top ends at 150 m)
  hollowWh: { at: 100, n: 4, len: 18, h: 0.7 },  // Firefly Hollow
  oakR: 150, cutFrom: 0.22, cutTo: 0.78,          // Great Oak Bend: the bend's radius, where the inside opens
  herdPlan: [['Deer Meadow', 210], ['Lion Rock', 45]], // deer herds gallop across here
  S: {}, L: 0,
};
TRACKS.push({
  id: 'forest', name: 'Magical Forest', theme: 'forest', samples: 1300,
  path: [
    ['S', 100, { name: 'Toadstool Village' }],
    ['L', 90, 50],
    ['S', 200, { name: 'Bouncy Mushrooms' }],
    ['S', 120, { name: 'Squirrel Woods' }], ['R', 14, 300], ['L', 14, 300], ['S', 100],
    ['S', 60, { name: 'Deer Meadow' }], ['L', 10, 400], ['R', 10, 400], ['S', 80],
    ['L', 180, 150, { name: 'Great Oak Bend' }],
    ['S', 250, { name: 'Babbling Brook' }],
    ['S', 110, { name: 'Lion Rock', y: 13 }], ['S', 40], ['S', 120, { y: 0 }],
    ['S', 130, { name: 'Firefly Hollow', y: -3.5 }], ['S', 196, { y: 0 }],
    ['L', 90, 50, { name: 'Village bend' }],
    ['S', 100, { name: 'Toadstool Village ' }], // (trailing space: the same village, its own section label)
  ],
  // weapon rows: after the line, before the woods, the meadow run-in, out of the oak bend, up to Lion Rock, the hollow
  crates: [0.03, 0.16, 0.3, 0.5, 0.6, 0.8],
  height(P, L) { forestHeights(this, P, L); },
});
TRACKS[TRACKS.length - 1].points = expandPath(TRACKS[TRACKS.length - 1].path).pts.filter((p, i) => i % 10 === 0).map(p => [p[0], p[1], p[2]]);

const fsm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function forestSections(def, L) {
  FOREST.L = L; FOREST.S = {};
  for (const s of def.sections) FOREST.S[s.name] = { from: s.from * L, to: s.to * L };
}
// a kicker: a straight ramp up to h over len metres ending at x = 0, then a short steep drop (so cars fly)
const forestKick = (x, h, len) => x <= -len || x >= 4 ? 0 : x <= 0 ? h * (1 + x / len) : h * (1 - x / 4);
function forestHeights(def, P, L) {
  forestSections(def, L);
  const F = FOREST, S = F.S, n = P.length;
  for (let i = 0; i < n; i++) {
    const d = i / n * L; let y = P[i].y;
    const sw = S['Squirrel Woods'], dm = S['Deer Meadow'], ob = S['Great Oak Bend'], bb = S['Babbling Brook'], lr = S['Lion Rock'], fh = S['Firefly Hollow'];
    if (sw) for (const a of F.logs) y += forestKick(d - sw.from - a, F.logH, F.logLen);
    if (dm) { const W = F.whoops, x = d - dm.from - W.at; if (x > 0 && x < W.n * W.len) y += W.h * (1 - Math.cos(2 * Math.PI * x / W.len)) / 2; }
    if (ob) for (const u of [0.32, 0.68]) { const x = d - (ob.from + u * (ob.to - ob.from)); y += 0.5 * Math.exp(-x * x / (2 * 2.2 * 2.2)); }
    if (bb) { const x = d - bb.from; y = y + (F.fordY - y) * (1 - fsm(8, 24, Math.abs(x - F.ford))); y += forestKick(x - F.kickEnd, F.kickH, F.kickLen); }
    if (lr) y += forestKick(d - lr.from - F.lionLip, F.lionH, F.lionLen);
    if (fh) { const W = F.hollowWh, x = d - fh.from - W.at; if (x > 0 && x < W.n * W.len) y += W.h * (1 - Math.cos(2 * Math.PI * x / W.len)) / 2; }
    P[i].y = y;
  }
}
// the secret route's line through the inside of the Great Oak Bend: a chord across the U-turn (metres left of the road)
function forestCutLat(u) {
  const F = FOREST, a = (F.cutTo - F.cutFrom) * Math.PI / 2;
  if (u <= F.cutFrom || u >= F.cutTo) return 0;
  return Math.max(0, F.oakR * (1 - Math.cos(a) / Math.cos((u - 0.5) * Math.PI)));
}
function forestOakU(k) { const s = FOREST.S['Great Oak Bend']; if (!s) return -1; const d = k * SPACING; return d >= s.from && d < s.to ? (d - s.from) / (s.to - s.from) : -1; }
function forestIn(k, name) { const s = FOREST.S[name]; if (!s) return -1; const d = k * SPACING; return d >= s.from && d < s.to ? d - s.from : -1; }
let FOREST_LIM = [];
function forestLanes(k) { return FOREST_LIM[k] || [-FOREST.verge, FOREST.verge]; }
function forestLat(x, z, k) { return (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z; }

// the chase camera's sight lines round the whole lap: returns blocked(x, z, top, r) = something r wide and as tall as
// top stands between the camera and the cars somewhere on the lap
TUNING.forestSight = { back: 90, high: 28, low: 14, lag: 45 }; // the camera: this far behind at most, this high, this high near the arches and the log, its turn this far behind the road's (m)
function forestSightLines() {
  const C = TUNING.forestSight, F = FOREST, L = [], at = m => Math.round(m / SPACING), covers = (F.rootArchK || []).concat(F.hollowLogK != null ? [F.hollowLogK] : []);
  for (let k = 0; k < N; k += Math.max(1, at(6))) {
    const under = covers.some(c => { const d = Math.abs(((k - c + N * 1.5) % N) - N / 2); return d * SPACING < 110; }), h = under ? C.low : C.high;
    for (const lag of [0, C.lag / 2, C.lag]) { const t = TAN[(k - at(lag) + N) % N]; L.push([P[k].x, P[k].z, -t.x, -t.z, (P[k].y || 0), h]); }
  }
  return (x, z, top, r) => L.some(l => {
    const dx = x - l[0], dz = z - l[1], a = dx * l[2] + dz * l[3]; if (a < 0 || a > C.back + r) return false; // a = this far behind the car
    return Math.abs(dx * l[3] - dz * l[2]) < r && l[4] + l[5] * Math.min(1, a / C.back) < top;
  });
}
// merge simple parts into one vertex-coloured geometry (critters, trees): [[geometry, colour, Matrix4], ...]
function forestMerge(parts) {
  const pos = [], nor = [], col = [], c = new T.Color();
  for (const [g0, hexc, m] of parts) {
    // (normals from the shared-vertex shape first, so round parts shade round, not faceted)
    const g1 = g0.clone(); g1.applyMatrix4(m); g1.computeVertexNormals(); const g = g1.index ? g1.toNonIndexed() : g1; c.setHex(hexc);
    const p = g.attributes.position.array, nn = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(nn[i]); }
    for (let i = 0; i < p.length / 3; i++) col.push(c.r, c.g, c.b);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}
const fM4 = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
// the critters (facing +z, about life size for a toy car world)
function forestCritterGeos() {
  const sph = (r = 1, a = 12, b = 9) => new T.SphereGeometry(r, a, b), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), cyl = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n), W = 0xffffff;
  const G = {};
  G.squirrel = forestMerge([[sph(), 0xc0642a, fM4(0, 1, 0, .7, .85, .9)], [sph(), 0xf1d6b0, fM4(0, .95, .35, .5, .6, .5)], [sph(), 0xc0642a, fM4(0, 1.85, .45, .55, .55, .55)],
    [cone(.16, .45, 6), 0xb05a24, fM4(-.25, 2.4, .4)], [cone(.16, .45, 6), 0xb05a24, fM4(.25, 2.4, .4)], [sph(.09, 6, 5), 0x111111, fM4(-.2, 1.95, .92)], [sph(.09, 6, 5), 0x111111, fM4(.2, 1.95, .92)],
    [sph(), 0xd07a3a, fM4(0, 1.8, -.9, .6, 1.35, .65, -.35)], [sph(), 0xe08a48, fM4(0, 2.85, -.55, .55, .6, .55)], [sph(.2, 8, 6), 0x8a5a2a, fM4(0, 1.35, .85)]]);
  G.rabbit = forestMerge([[sph(), 0xf2ece4, fM4(0, .8, 0, .75, .7, .95)], [sph(), 0xf2ece4, fM4(0, 1.5, .55, .5, .5, .5)], [sph(), 0xf2ece4, fM4(-.18, 2.3, .45, .15, .6, .09, -.15)], [sph(), 0xf2ece4, fM4(.18, 2.3, .45, .15, .6, .09, -.15)],
    [sph(), 0xffb8c8, fM4(-.18, 2.3, .5, .08, .45, .04, -.15)], [sph(), 0xffb8c8, fM4(.18, 2.3, .5, .08, .45, .04, -.15)], [sph(.25, 8, 6), W, fM4(0, .85, -.95)], [sph(.08, 6, 5), 0x111111, fM4(-.2, 1.6, .98)], [sph(.08, 6, 5), 0x111111, fM4(.2, 1.6, .98)], [sph(.09, 6, 5), 0xff7aa0, fM4(0, 1.45, 1.04)]]);
  G.hedgehog = forestMerge([[new T.IcosahedronGeometry(1, 1), 0x5a4030, fM4(0, .6, 0, .9, .6, 1.1)], [cone(.45, .9, 8), 0xd9b48a, fM4(0, .55, 1.1, 1, 1, 1, Math.PI / 2)], [sph(.14, 6, 5), 0x111111, fM4(0, .55, 1.58)], [sph(.08, 6, 5), 0x111111, fM4(-.22, .8, 1.05)], [sph(.08, 6, 5), 0x111111, fM4(.22, .8, 1.05)]]);
  const deer = (stag, fawn) => {
    const b = fawn ? 0xc88a52 : 0xb06a35, l = fawn ? 0x9a6a3e : 0x8a5228, p = [[sph(), b, fM4(0, 2.1, 0, .75, .8, 1.6)], [sph(), 0xf0dcc0, fM4(0, 1.85, 0, .6, .55, 1.3)],
      [cyl(.4, .3, 1.4, 8), b, fM4(0, 2.95, 1.15, 1, 1, 1, .6)], [sph(), b, fM4(0, 3.55, 1.65, .4, .42, .62)], [sph(.22, 8, 6), 0x2a1a10, fM4(0, 3.42, 2.22)], [sph(), b, fM4(-.38, 3.95, 1.5, .12, .3, .08, 0, 0, .6)], [sph(), b, fM4(.38, 3.95, 1.5, .12, .3, .08, 0, 0, -.6)],
      [sph(.07, 6, 5), 0x111111, fM4(-.28, 3.65, 1.95)], [sph(.07, 6, 5), 0x111111, fM4(.28, 3.65, 1.95)], [sph(.25, 8, 6), W, fM4(0, 2.4, -1.55)]];
    for (const [x, z] of [[-.4, 1], [.4, 1], [-.4, -1], [.4, -1]]) p.push([cyl(.12, .09, 1.8, 6), l, fM4(x, .9, z)]);
    if (fawn) for (let k = 0; k < 9; k++) p.push([sph(.13, 6, 5), W, fM4((k % 3 - 1) * .35, 2.55 + ((k / 3) | 0) % 2 * .15, -.8 + ((k / 3) | 0) * .55)]);
    if (stag) for (const s of [-1, 1]) p.push([cyl(.06, .08, 1.4, 5), 0xe8d8b0, fM4(s * .3, 4.4, 1.5, 1, 1, 1, 0, 0, -s * .35)], [cyl(.05, .06, .8, 5), 0xe8d8b0, fM4(s * .55, 4.7, 1.75, 1, 1, 1, .6, 0, -s * .2)], [cyl(.05, .06, .7, 5), 0xe8d8b0, fM4(s * .6, 5.05, 1.35, 1, 1, 1, -.4, 0, -s * .4)]);
    return forestMerge(p);
  };
  G.stag = deer(true, false); G.doe = deer(false, false); G.fawn = deer(false, true);
  return G;
}

// ---------- the kit ----------
KITS.forest = function (def) {
  const F = FOREST;
  forestSections(def, def.length);
  curTrack.fallText = 'got lost in the woods';
  curTrack.sky = { fancy: 0xa8dcf0, simple: 0xa8dcf0, fogNear: 320, fogFar: 1300 };
  curTrack.light = { sun: 0xfff0d0, hemi: 0xdff2ff, ground: 0x5a7a3a, fancy: { sunI: 2.4, hemiI: 1.15, exposure: 1.0 }, simple: { sunI: 1.6, hemiI: 1.5 } };
  const kAt = d => ((Math.round(d / SPACING) % N) + N) % N, sec = n => F.S[n];
  const rnd2 = seededRand2('forest'), low = settings.gfx === 'low';
  const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, ...o });
  const basic = (c, o = {}) => new T.MeshBasicMaterial({ color: c, ...o });
  const cvTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const inSec = (k, name, a = 0, b = 1e9) => { const x = forestIn(k, name); return x >= a && x < b; };
  const isHollowLog = k => inSec(k, 'Squirrel Woods', F.hollowLog - F.hollowLen / 2 - 2, F.hollowLog + F.hollowLen / 2 + 2);
  const spot = (name, x, lat) => { const s = sec(name), k = kAt(s.from + x); return { k, x: P[k].x + NRM[k].x * lat, z: P[k].z + NRM[k].z * lat }; };
  F.live = { crowd: [], deer: [], bouncers: [], canopy: [], fire: null, glow: [] };

  // ---------- where the road may go: the banks, narrowed in the hollow log, opened round the oak ----------
  FOREST_LIM = [];
  for (let k = 0; k < N; k++) {
    let lo = -F.verge, hi = F.verge;
    { const x = forestIn(k, 'Squirrel Woods'), d = Math.abs(x - F.hollowLog) - F.hollowLen / 2 - 2; // the log's mouth: the banks funnel in over 25 m
      if (x >= 0 && d < 25) { const w = F.hollowW + (F.verge - F.hollowW) * fsm(0, 25, d); lo = -w; hi = w; } }
    const u = forestOakU(k); if (u >= 0) { const c = forestCutLat(u); if (c > 0) hi = Math.max(hi, c + 9); }
    FOREST_LIM.push([lo, hi]);
  }
  // ---------- the big pieces' places ----------
  const kMid = (name, u = 0.5) => kAt(sec(name).from + u * (sec(name).to - sec(name).from));
  const kW = kMid('Squirrel Woods'), kE = kMid('Lion Rock');
  const lake = { x: (P[kW].x + P[kE].x) / 2, z: (P[kW].z + P[kE].z) / 2, ax: TAN[kW].x, az: TAN[kW].z, rx: 78, rz: 260 };
  lake.d = (x, z) => { const dx = x - lake.x, dz = z - lake.z, a = dx * lake.ax + dz * lake.az, b = dx * -lake.az + dz * lake.ax; return Math.hypot(a / lake.rz, b / lake.rx); };
  F.lake = lake;
  const kO = kMid('Great Oak Bend'), oakLat = forestCutLat(0.5);
  const oak = { x: P[kO].x + NRM[kO].x * oakLat, z: P[kO].z + NRM[kO].z * oakLat, tx: TAN[kO].x, tz: TAN[kO].z, r: 15, tunnel: 6.5 };
  F.oak = oak;
  // the brook: out of the lake, under the ford, up to a waterfall beyond the road
  const kF = kAt(sec('Babbling Brook').from + F.ford);
  const fx = P[kF].x, fz = P[kF].z, bx = NRM[kF].x, bz = NRM[kF].z; // NRM points into the U (left of a left-turning loop)
  const brook = [[fx + bx * 95, fz + bz * 95], [fx + bx * 40, fz + bz * 40], [fx, fz], [fx - bx * 45 + TAN[kF].x * 8, fz - bz * 45 + TAN[kF].z * 8], [fx - bx * 85 + TAN[kF].x * 14, fz - bz * 85 + TAN[kF].z * 14]];
  const segD = (px, pz, ax, az, bx2, bz2) => { const dx = bx2 - ax, dz = bz2 - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
  const brookD = (x, z) => { let d = 1e9; for (let i = 0; i < brook.length - 1; i++) d = Math.min(d, segD(x, z, ...brook[i], ...brook[i + 1])); return d; };
  F.brook = brook; F.brookD = brookD;
  const falls = { x: brook[4][0] - bx * 6, z: brook[4][1] - bz * 6 };
  const kL = kAt(sec('Lion Rock').from + F.lionLip);
  const lion = { x: P[kL].x - NRM[kL].x * 40, z: P[kL].z - NRM[kL].z * 40 }; // on the outside of the right arm
  const kH = kMid('Firefly Hollow', 0.4), hollow = { x: P[kH].x, z: P[kH].z, y: P[kH].y };
  F.hollow = hollow;
  const inVillage = k => { const d = k * SPACING; return d < 190 || d > F.L - 190; };

  // ---------- textures ----------
  const pathTex = cvTex(128, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${rnd2() < 0.5 ? '255,250,235' : '110,80,45'},${rnd2() * 0.22})`; g.fillRect(rnd2() * w, rnd2() * h, 2 + rnd2() * 3, 2 + rnd2() * 3); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd2() < 0.5 ? '200,110,40' : '230,180,60'},0.35)`; g.beginPath(); g.ellipse(rnd2() * w, rnd2() * h, 3, 2, rnd2() * 3, 0, 7); g.fill(); } // fallen leaves
    g.fillStyle = 'rgba(90,60,30,.22)'; [0.28, 0.36, 0.64, 0.72].forEach(u => g.fillRect(u * w - 4, 0, 8, h));
    g.fillStyle = 'rgba(80,130,50,.55)'; g.fillRect(0, 0, w * 0.07, h); g.fillRect(w * 0.93, 0, w * 0.07, h); // mossy edges
  });
  pathTex.wrapS = pathTex.wrapT = T.RepeatWrapping;
  const roadTex = typeof forestLookPathTex === 'function' ? forestLookPathTex() : pathTex; // look pass: a finer road surface (the old one still drew its randoms)
  const spotTex = (base, dot) => cvTex(256, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = dot; for (let k = 0; k < 22; k++) { const cx = rnd2() * w, cy = 8 + rnd2() * h * 0.75, r = 5 + rnd2() * 9; g.beginPath(); g.ellipse(cx, cy, r, r * (0.6 + cy / h * 0.5), 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx + w * (cx < w / 2 ? 1 : -1), cy, r, r, 0, 0, 7); g.fill(); } });
  const capMats = [['#d2342a', '#fbf3e4'], ['#e8802a', '#fff4dc'], ['#8a4fc4', '#f6eaff'], ['#2f86c8', '#eaf6ff']].map(([a, b]) => std(0xffffff, { map: spotTex(a, b), roughness: 0.6 }));
  const capGeo = new T.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const glowTex = cvTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,220,1)'); r.addColorStop(0.35, 'rgba(255,240,140,.8)'); r.addColorStop(1, 'rgba(255,220,80,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  F.glowTex = glowTex;
  const barkTx = typeof forestLookBarkTex === 'function' ? forestLookBarkTex() : null; // look pass: real-looking bark on trunks, roots and logs
  const barkM = barkTx ? std(0xffffff, { map: barkTx }) : std(0x6b4a30), barkD = barkTx ? std(0xb0a090, { map: barkTx }) : std(0x4a3220), creamM = std(0xf3e6c8), rockM = typeof forestLookRock === 'function' ? std(0xffffff, { vertexColors: true, roughness: 0.92 }) : std(0x9a948a, { flatShading: true });
  const rockG = typeof forestLookRock === 'function' ? forestLookRock(true, 2) : null, rockGeo = r => rockG ? rockG : new T.DodecahedronGeometry(r, 0), rockSc = (m, r) => { if (rockG) m.scale.setScalar(r * 1.05); return m; };

  // ---------- ground: rolling forest floor, flat round the road, mossy banks, the lake and the brook ----------
  const cells = new Map(), CELL = 24, key = (a, b) => a * 10007 + b;
  for (let k = 0; k < N; k++) { const c = key(Math.floor(P[k].x / CELL), Math.floor(P[k].z / CELL)); (cells.get(c) || cells.set(c, []).get(c)).push(k); }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  F.box = { x0, x1, z0, z1 };
  const cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2;
  const wildN = (x, z) => 2.2 * Math.sin(x * 0.012 + 1) * Math.cos(z * 0.010) + 1.4 * Math.sin(z * 0.027 + x * 0.008);
  const lionHill = (x, z) => 15 * Math.exp(-((x - lion.x) ** 2 + (z - lion.z) ** 2) / (2 * 46 * 46));
  const axis = (lo, hi, step, far) => { const a = []; for (let v = lo - far, st = 160; v < lo;) { a.push(v); v += st; st = Math.max(step, st * 0.8); } for (let v = lo; v <= hi; v += step) a.push(v); for (let v = hi, st = step; v < hi + far;) { st = Math.min(160, st * 1.25); v += st; a.push(v); } return a; };
  const XS = axis(x0 - 120, x1 + 120, low ? 7 : 5, 1600), ZS = axis(z0 - 120, z1 + 120, low ? 7 : 5, 1600);
  const nx = XS.length, nz = ZS.length, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const cols = [new Float32Array(nx * nz * 3), new Float32Array(nx * nz * 3), new Float32Array(nx * nz * 3)];
  const meadow = new Float32Array(nx * nz);
  const c = new T.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = XS[i], z = ZS[j], r0 = Math.hypot((x - cxm) / ((x1 - x0) / 2 + 260), (z - czm) / ((z1 - z0) / 2 + 260));
    let wild = wildN(x, z) + 3 + lionHill(x, z) + 60 * fsm(1, 1.6, r0), h = wild, road = 0, out = 99, bk = -1;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let bd = 1e18;
    for (let a = -6; a <= 6; a++) for (let e = -6; e <= 6; e++) { const L2 = cells.get(key(cx + a, cz + e)); if (L2) for (const k of L2) { const dd = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; if (dd < bd) { bd = dd; bk = k; } } }
    if (bk >= 0) {
      const lat = forestLat(x, z, bk), [lo, hi] = forestLanes(bk), oo = lat > hi ? lat - hi : lat < lo ? lo - lat : 0;
      out = oo;
      const base = P[bk].y - (forestIn(bk, 'Babbling Brook') >= 0 ? 0.25 : 0.3) - (bk === kF ? 0 : 0) + 2.6 * fsm(0, 9, oo);
      const k2 = fsm(20, 90, oo);
      h = base * (1 - k2) + wild * k2;
      road = oo <= 0 ? 1 : 0;
      // the log ramps and the kicker are timber: under them the ground stays at the old road level
    }
    const ld = lake.d(x, z); if (ld < 1.15) h = h + (-3.2 - h) * fsm(1.12, 0.88, ld);
    const bd2 = brookD(x, z); if (bd2 < 16 && ld > 0.9) h = h + (-2.8 - h) * fsm(16, 5, bd2) * (out < 2 ? 0 : 1);
    const n = j * nx + i; pos.set([x, h, z], n * 3); uv.set([x / 30, z / 30], n * 2);
    const nn = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.cos(z * 0.043) * 2) * Math.cos(z * 0.061 - x * 0.02);
    const wet = h < -1.6 && (ld < 1.2 || bd2 < 18), bank = road ? 0 : fsm(0, 6, out) * fsm(14, 4, out);
    meadow[n] = (forestIn(bk, 'Deer Meadow') >= 0 || inVillage(bk)) ? 1 : 0;
    // summer
    if (wet) c.setRGB(0.24, 0.20, 0.12); else if (meadow[n]) c.setRGB(0.34 + nn * 0.12, 0.48 + nn * 0.06, 0.12); else c.setRGB(0.19 + nn * 0.09, 0.32 + nn * 0.09, 0.075 + nn * 0.03); // (12-21: deeper and warmer, it washed out to mint)
    if (bank) c.lerp(new T.Color(0.15, 0.27, 0.07), bank * 0.5);
    cols[0].set([c.r, c.g, c.b], n * 3);
    if (wet) c.setRGB(0.42, 0.36, 0.24); else if (meadow[n]) c.setRGB(0.70 + nn * 0.1, 0.60, 0.30); else c.setRGB(0.56 + nn * 0.15, 0.38 + nn * 0.08, 0.16);
    cols[1].set([c.r, c.g, c.b], n * 3);
    if (wet) c.setRGB(0.78, 0.86, 0.93); else c.setRGB(0.90 + nn * 0.06, 0.93 + nn * 0.05, 0.98);
    cols[2].set([c.r, c.g, c.b], n * 3);
  }
  const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d2 = a + nx, e = d2 + 1; idx.push(a, d2, b, b, d2, e); }
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3)); gg.setAttribute('color', new T.BufferAttribute(cols[0].slice(), 3)); gg.setAttribute('uv', new T.BufferAttribute(uv, 2)); gg.setIndex(idx); gg.computeVertexNormals();
  const groundMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, map: typeof forestLookGroundTex === 'function' ? forestLookGroundTex() : null }); groundMat.userData.keep = true;
  const ground = new T.Mesh(gg, groundMat); ground.receiveShadow = true; ground.userData.dynamic = true; addTo(ground);
  F.ground = { geo: gg, cols };
  const gH = (x, z) => {
    let i = 0, j = 0; while (i < nx - 2 && XS[i + 1] <= x) i++; while (j < nz - 2 && ZS[j + 1] <= z) j++;
    const tx = Math.max(0, Math.min(1, (x - XS[i]) / (XS[i + 1] - XS[i]))), tz = Math.max(0, Math.min(1, (z - ZS[j]) / (ZS[j + 1] - ZS[j])));
    const a = pos[(j * nx + i) * 3 + 1], b = pos[(j * nx + i + 1) * 3 + 1], c2 = pos[((j + 1) * nx + i) * 3 + 1], d2 = pos[((j + 1) * nx + i + 1) * 3 + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c2 * (1 - tx) + d2 * tx) * tz;
  };
  F.gH = gH;
  // water: the Wishing Lake and the brook (ice in winter: 28-forest.js)
  const waterM = new T.MeshStandardMaterial({ color: 0x3f9fc0, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.86 }); waterM.userData.keep = true; F.waterM = waterM;
  if (typeof lookWater === 'function') lookWater(waterM, { deep: 0.3, flow: [0.5, 0.35] });
  { const w = new T.Mesh(new T.CircleGeometry(1, 64), waterM); w.rotation.x = -Math.PI / 2; w.rotation.z = Math.atan2(lake.ax, lake.az); w.scale.set(lake.rx * 1.06, lake.rz * 1.06, 1); w.position.set(lake.x, F.waterY, lake.z); w.userData.dynamic = true; addTo(w); }
  {
    const bc = new T.CatmullRomCurve3(brook.map(([x, z]) => new T.Vector3(x, F.waterY, z))), bp = bc.getSpacedPoints(80), ps = [], ix = [];
    bp.forEach((p, i) => { const a = bp[Math.max(0, i - 1)], b = bp[Math.min(bp.length - 1, i + 1)], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1; ps.push(p.x + tz / l * 8, F.waterY, p.z - tx / l * 8, p.x - tz / l * 8, F.waterY, p.z + tx / l * 8); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setIndex(ix); g.computeVertexNormals();
    g.setAttribute('uv', new T.Float32BufferAttribute(bp.flatMap(() => [0, 0.5, 1, 0.5]), 2)); // (across the brook, for lookWater)
    const m = new T.Mesh(g, waterM); m.material.side = T.DoubleSide; m.userData.dynamic = true; addTo(m);
  }
  // island with a blossom tree in the lake
  { const isl = new T.Mesh(new T.SphereGeometry(1, 20, 10), std(0x6a9a40)); isl.scale.set(22, 3, 26); isl.position.set(lake.x, F.waterY - 1.6, lake.z); addTo(isl);
    const t = new T.Mesh(new T.CylinderGeometry(0.6, 0.9, 6, 7), barkM); t.position.set(lake.x, F.waterY + 3, lake.z); addTo(t);
    const bl = new T.Mesh(new T.IcosahedronGeometry(5, 1), std(0xffb8d8, { flatShading: true })); bl.position.set(lake.x, F.waterY + 8, lake.z); addTo(bl); F.island = [t, bl]; }

  // ---------- the road ----------
  const roadM = new T.MeshStandardMaterial({ map: roadTex, color: 0xb48a5a, roughness: 0.95, metalness: 0, side: T.DoubleSide }); roadM.userData.keep = true; F.roadM = roadM;
  const strip = (ks, latF, halfF, yF, mat) => {
    const ps = [], us = [], ix = []; let v = 0;
    ks.forEach((k, n) => { const p = P[k], nr = NRM[k], c0 = latF(k), h = halfF(k), y = yF(k) + 0.06, along = n * SPACING / 16;
      for (const [o, uu] of [[-h, 0], [h, 1]]) { ps.push(p.x + nr.x * (c0 + o), y, p.z + nr.z * (c0 + o)); us.push(uu, along); }
      if (n) ix.push(v - 2, v - 1, v, v - 1, v + 1, v); v += 2; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(us, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.receiveShadow = true; m.userData.dynamic = true; addTo(m); return m;
  };
  { const ks = []; for (let k = 0; k <= N; k++) ks.push(k % N); strip(ks, () => 0, () => F.road, k => P[k].y, roadM); }
  // the secret route through the oak's roots: a pale mossy path
  { const ks = []; for (let k = 0; k < N; k++) { const u = forestOakU(k); if (u > F.cutFrom && u < F.cutTo && forestCutLat(u) > 2.5) ks.push(k); } // (it starts and ends tucked under the road's edge, so it blends into the main route)
    const cutM = new T.MeshStandardMaterial({ map: roadTex, color: 0xc8b090, roughness: 0.95, side: T.DoubleSide }); cutM.userData.keep = true; F.cutM = cutM;
    strip(ks, k => forestCutLat(forestOakU(k)), () => 5.5, k => gH(P[k].x + NRM[k].x * forestCutLat(forestOakU(k)), P[k].z + NRM[k].z * forestCutLat(forestOakU(k))) + 0.05, cutM); }

  // ---------- 1 Toadstool Village ----------
  {
    const doorM = std(0x6b4224), winM = basic(0xffe08a), underM = std(0xe8d4b0, { side: T.DoubleSide });
    const lookHouseM = typeof forestLookHouse === 'function' ? std(0xffffff, { vertexColors: true, roughness: 0.85 }) : null, lookGlowM = basic(0xffffff, { vertexColors: true });
    if (lookHouseM) lookHouseM.userData.keep = lookGlowM.userData.keep = true;
    const house = (x, z, face, s, k) => { const g = new T.Group(), h = 6 + s * 4, r = 3.4 + s * 1.4, y = gH(x, z);
      if (lookHouseM) { // look pass: the modelled house (35-look-forest.js)
        const H = forestLookHouse(r, h);
        g.add(new T.Mesh(H.body, lookHouseM)); g.add(new T.Mesh(H.cap, capMats[k % 4])); g.add(new T.Mesh(H.glow, lookGlowM));
        g.position.set(x, y, z); g.rotation.y = face; g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); addTo(g); return; }
      const stem = new T.Mesh(new T.CylinderGeometry(r * 0.85, r, h, 14), creamM); stem.position.y = h / 2; g.add(stem);
      const cap = new T.Mesh(capGeo, capMats[k % 4]); cap.scale.set(r * 2.1, r * 1.4, r * 2.1); cap.position.y = h - 0.4; g.add(cap);
      const under = new T.Mesh(new T.CircleGeometry(r * 2.1, 24), underM); under.rotation.x = Math.PI / 2; under.position.y = h - 0.38; g.add(under);
      const door = new T.Mesh(new T.BoxGeometry(1.8, 3, 0.4), doorM); door.position.set(0, 1.5, r * 0.95); g.add(door);
      for (const s2 of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(0.65, 14), winM); w.position.set(s2 * r * 0.55, h * 0.62, r * 0.82 + 0.05); w.rotation.y = s2 * 0.55; g.add(w); }
      const ch = new T.Mesh(new T.CylinderGeometry(0.4, 0.5, 3), std(0x8a5a3a)); ch.position.set(r * 0.6, h + r * 1.1, 0); g.add(ch);
      g.position.set(x, y, z); g.rotation.y = face; g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); addTo(g); };
    let hk = 0;
    for (let k = 0; k < N; k += 9) { if (!inVillage(k)) continue; for (const sd of [-1, 1]) { if (rnd2() < 0.3) continue; const e = sd * (F.verge + 9 + rnd2() * 14), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
      const nk = nearestOnTrack(x, z); if (Math.abs(forestLat(x, z, nk.i)) < F.verge + 7) continue; if (lake.d(x, z) < 1.2) continue; house(x, z, Math.atan2(P[k].x - x, P[k].z - z), rnd2(), hk++); } }
    // flower arch over the start, banner both ways
    const k = 0, p = P[k], ang = Math.atan2(TAN[k].x, TAN[k].z), w = F.road + 3, g = new T.Group();
    for (const sd of [-1, 1]) { const t = new T.Mesh(new T.CylinderGeometry(0.9, 1.3, 14, 8), barkM); t.position.set(sd * w, 7, 0); g.add(t); }
    const arc = new T.Mesh(new T.TorusGeometry(w, 0.9, 8, 24, Math.PI), barkM); arc.position.y = 13; g.add(arc);
    const fl = [0xff7ab8, 0xffe04a, 0xffffff, 0xc58cff, 0xff5a4a];
    for (let q = 0; q < 44; q++) { const a = q / 43 * Math.PI, f = new T.Mesh(new T.SphereGeometry(0.7, 8, 6), basic(fl[q % 5])); f.position.set(Math.cos(a) * w, 13 + Math.sin(a) * w, (rnd2() - 0.5) * 1.6); g.add(f); }
    const bt = cvTex(512, 96, (gx, ww, hh) => { gx.fillStyle = '#2f7a3a'; gx.fillRect(0, 0, ww, hh); gx.fillStyle = '#ffe58a'; gx.font = 'bold 54px Georgia, serif'; gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.fillText('MAGICAL FOREST', ww / 2, hh / 2 + 3); });
    for (const e of [0, 1]) { const ban = new T.Mesh(new T.PlaneGeometry(w * 2 - 2, 3.6), std(0xffffff, { map: bt })); ban.scale.set(0.84, 0.84, 1); ban.position.set(0, 18.6, e ? -0.05 : 0.05); /* (up inside the arch, 12-21: at 11 m it hung right between the chase camera and the cars) */ ban.rotation.y = e * Math.PI; g.add(ban); }
    g.position.set(p.x, p.y, p.z); g.rotation.y = ang; addTo(g);
    // bunting across the village road
    const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-0.7, 0, 0, 0.7, 0, 0, 0, -1.4, 0], 3)); tri.computeVertexNormals();
    const fls = []; for (let kk = 0; kk < N; kk += 10) { if (!inVillage(kk)) continue; for (let q = 1; q < 16; q++) { const t = q / 16, e = -F.road - 3 + t * (F.road + 3) * 2; fls.push([P[kk].x + NRM[kk].x * e, P[kk].y + 9 - Math.sin(t * Math.PI) * 2, P[kk].z + NRM[kk].z * e, Math.atan2(TAN[kk].x, TAN[kk].z) + Math.PI / 2, q]); } }
    const bm = new T.InstancedMesh(tri, std(0xffffff, { side: T.DoubleSide }), fls.length), o = new T.Object3D(), cc = new T.Color(), rib = [0xc2362b, 0xffd447, 0x2f6db5, 0x2fae4e, 0xff8ad8, 0x8f4fd0];
    fls.forEach((f, i) => { o.position.set(f[0], f[1], f[2]); o.rotation.set(0, f[3], 0); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); bm.setColorAt(i, cc.setHex(rib[f[4] % 6])); }); addTo(bm);
  }

  // ---------- 2 Bouncy Mushrooms: road-wide springy caps ----------
  {
    const s = sec('Bouncy Mushrooms'), gillM = std(0xf3e2c0, { side: T.DoubleSide });
    for (const a of F.bounce) {
      const k = kAt(s.from + a), p = P[k], g = new T.Group(); g.userData.dynamic = true;
      const cap = new T.Mesh(capGeo, capMats[0]); cap.scale.set(F.road + 1.5, 1.3, 5.5); cap.castShadow = cap.receiveShadow = true; g.add(cap);
      const gill = new T.Mesh(new T.CircleGeometry(1, 24), gillM); gill.rotation.x = -Math.PI / 2; gill.scale.set(F.road + 1.5, 5.5, 1); gill.position.y = 0.02; g.add(gill);
      g.position.set(p.x, p.y - 0.15, p.z); g.rotation.y = Math.atan2(TAN[k].x, TAN[k].z); addTo(g);
      F.live.bouncers.push({ k, d: s.from + a, g, cap, t: -9 });
    }
  }

  // ---------- 3 Squirrel Woods: log hops and the hollow log ----------
  {
    const s = sec('Squirrel Woods');
    // planks for the log ramps (no randoms: the rnd2 sequence after this stays where it was)
    const plankTx = cvTex(256, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { const y = i * h / 8; g.fillStyle = ['#b08454', '#a07444', '#bc9060', '#9a6e40'][i % 4]; g.fillRect(0, y, w, h / 8);
      g.fillStyle = 'rgba(60,35,15,.55)'; g.fillRect(0, y, w, 3); for (let q = 0; q < 6; q++) { g.fillStyle = 'rgba(70,45,20,.18)'; g.fillRect(0, y + 6 + q * 4.5 + Math.sin(i * 3 + q) * 2, w, 1.4); }
      g.fillStyle = '#3a2a1a'; for (const x of [18, w - 22]) { g.beginPath(); g.arc(x, y + h / 16, 3, 0, 7); g.fill(); } } });
    for (const a of F.logs) {
      const k = kAt(s.from + a), p = P[k], m = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, F.road * 2 + 8, 16), barkTx ? barkM : std(0x7a5232)); m.rotation.set(0, Math.atan2(TAN[k].x, TAN[k].z), Math.PI / 2, 'YXZ');
      m.position.set(p.x, p.y - 0.6, p.z); m.castShadow = true; addTo(m);
      const k2 = kAt(s.from + a - F.logLen / 2), q = P[k2], pl = new T.Mesh(new T.BoxGeometry(F.road * 2, 0.25, F.logLen + 0.6), std(0xffffff, { map: plankTx }));
      pl.position.set(q.x, q.y - 0.05, q.z); pl.rotation.set(-Math.atan2(F.logH, F.logLen), Math.atan2(TAN[k2].x, TAN[k2].z), 0, 'YXZ'); pl.castShadow = pl.receiveShadow = true; addTo(pl);
    }
    const k = kAt(s.from + F.hollowLog), p = P[k], R = F.hollowR, Ln = F.hollowLen, g = new T.Group();
    const barkT = cvTex(128, 128, (gx, w, h) => { gx.fillStyle = '#5f4028'; gx.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { gx.fillStyle = ['#4a301c', '#6e4c30', '#3e2a18'][i % 3]; gx.fillRect(rnd2() * w, 0, 2 + rnd2() * 4, h); } gx.fillStyle = '#5f8a3a'; for (let i = 0; i < 30; i++) gx.fillRect(rnd2() * w, rnd2() * h * 0.3, 6, 6); });
    barkT.wrapS = barkT.wrapT = T.RepeatWrapping; barkT.repeat.set(6, 2);
    if (barkTx) { barkT.dispose(); } const hlTx = barkTx ? barkTx.clone() : barkT; if (barkTx) { hlTx.repeat.set(5, 2); hlTx.needsUpdate = true; }
    const outer = new T.Mesh(new T.CylinderGeometry(R + 1, R + 1, Ln, 40, 1, true), std(0xffffff, { map: hlTx })); outer.rotation.x = Math.PI / 2; g.add(outer);
    const inner = new T.Mesh(new T.CylinderGeometry(R, R, Ln, 28, 1, true), std(0xc49a68, { side: T.BackSide })); inner.rotation.x = Math.PI / 2; g.add(inner); F.hollowInner = inner; // (35c-look-forest-detail.js gives it wood grain)
    const ringT = cvTex(128, 128, (gx, w, h) => { gx.fillStyle = '#d8b07a'; gx.fillRect(0, 0, w, h); gx.strokeStyle = '#a87a4a'; gx.lineWidth = 2; for (let r = 8; r < 64; r += 7) { gx.beginPath(); gx.arc(64, 64, r, 0, 7); gx.stroke(); } });
    for (const e of [-1, 1]) { const rg = new T.Mesh(new T.RingGeometry(R, R + 1, 28), std(0xffffff, { map: ringT, side: T.DoubleSide })); rg.position.z = e * Ln / 2; g.add(rg); }
    const moss = new T.Mesh(new T.SphereGeometry(1, 12, 6), std(0x5f9a3a)); moss.scale.set(7, 2, 15); moss.position.y = R + 0.5; g.add(moss);
    for (let q = 0; q < 5; q++) { const cp = new T.Mesh(capGeo, capMats[0]); cp.scale.set(1.6, 1.1, 1.6); cp.position.set(-4 + q * 2, R + 1.8, -12 + q * 5); g.add(cp); }
    g.position.set(p.x, p.y + R - 2.6, p.z); g.rotation.y = Math.atan2(TAN[k].x, TAN[k].z); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); addTo(g);
    F.hollowLogK = k;
  }

  // ---------- 5 Great Oak Bend: the oak (its roots leave a tunnel along the secret route) and root arches ----------
  {
    const g = new T.Group(), oy = gH(oak.x, oak.z); F.oakXZ = [oak.x, oak.z];
    if (typeof forestLookOak === 'function') { // look pass: the modelled oak (35-look-forest.js)
      const cl = []; for (let q = 0; q < 26; q++) { const a = rnd2() * Math.PI * 2, r = rnd2() * 52, y = 56 + rnd2() * 18 - r * 0.15; cl.push([Math.cos(a) * r, y, Math.sin(a) * r, 16 + rnd2() * 10, 11 + rnd2() * 5, 16 + rnd2() * 10]); }
      const O = forestLookOak(cl), woodM = std(0xffffff, { vertexColors: true, roughness: 0.95 }), canM = std(0x4f9a3a, { vertexColors: true, roughness: 0.8 });
      woodM.userData.keep = canM.userData.keep = true; if (typeof forestLookLeafy === 'function') forestLookLeafy(canM, 1);
      g.add(new T.Mesh(O.wood, woodM)); g.add(new T.Mesh(O.leaf, canM)); F.live.canopy.push({ mat: canM, ci: 0 });
    } else {
    for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI * 2; if (Math.abs(Math.cos(a)) > 0.86) continue; // the tunnel runs along local x
      const r = new T.Mesh(new T.CylinderGeometry(1.8, 4.2, 18, 7), barkM); r.position.set(Math.cos(a) * 15, 7, Math.sin(a) * 15); r.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(r); }
    const trunk = new T.Mesh(new T.CylinderGeometry(11, 15.5, 40, 16), barkM); trunk.position.y = 31; g.add(trunk);
    const ceil = new T.Mesh(new T.CircleGeometry(15.5, 20), barkD); ceil.rotation.x = Math.PI / 2; ceil.position.y = 11; g.add(ceil);
    for (let q = 0; q < 7; q++) { const a = q / 7 * Math.PI * 2 + 0.3, br = new T.Mesh(new T.CylinderGeometry(2, 4, 34, 8), barkM); br.position.set(Math.cos(a) * 16, 52, Math.sin(a) * 16); br.rotation.set(Math.sin(a), 0, -Math.cos(a)); g.add(br); }
    // the canopy colour follows the season
    const parts = []; for (let q = 0; q < 26; q++) { const a = rnd2() * Math.PI * 2, r = rnd2() * 52, y = 56 + rnd2() * 18 - r * 0.15; parts.push([new T.SphereGeometry(1, 12, 9), 0xffffff, fM4(Math.cos(a) * r, y, Math.sin(a) * r, 16 + rnd2() * 10, 11 + rnd2() * 5, 16 + rnd2() * 10)]); }
    const canM = std(0x4f9a3a); canM.userData.keep = true; const can = new T.Mesh(forestMerge(parts), canM); g.add(can); F.live.canopy.push({ mat: canM, ci: 0 });
    }
    for (let q = 0; q < 10; q++) { const x = -12 + q * 2.6, sd = q % 2 ? 1 : -1, cp = new T.Mesh(capGeo, basic(q % 3 ? 0x7fe7ff : 0xc58cff)); cp.scale.set(1, 0.6, 1); cp.position.set(x, 1.4, sd * 5.8); g.add(cp); const st = new T.Mesh(new T.CylinderGeometry(0.25, 0.3, 1.4), basic(0xeef6ff)); st.position.set(x, 0.7, sd * 5.8); g.add(st); }
    // an owl on a branch
    const owl = new T.Group(), ob = new T.Mesh(new T.SphereGeometry(1.6, 12, 9), std(0x8a6a48)); ob.scale.set(1, 1.3, 1); owl.add(ob);
    for (const sd of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(0.55, 10, 8), basic(0xfff2b0)); e.position.set(sd * 0.6, 0.7, 1.25); owl.add(e); const pp = new T.Mesh(new T.SphereGeometry(0.25, 8, 6), basic(0x111111)); pp.position.set(sd * 0.6, 0.7, 1.7); owl.add(pp); }
    owl.position.set(0, 48, 17); g.add(owl);
    g.position.set(oak.x, oy - 0.5, oak.z); g.rotation.y = Math.atan2(oak.tx, oak.tz) - Math.PI / 2; // local x along the road's tangent at the apex = along the secret route
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); addTo(g);
    // root arches over the main road, roots across it
    const s = sec('Great Oak Bend'), len = s.to - s.from, rootG = new T.TorusGeometry(F.verge + 1, 1.9, 8, 24, Math.PI); F.rootArchK = [];
    for (const u of [0.15, 0.5, 0.85]) { const k = kAt(s.from + u * len), p = P[k], m = new T.Mesh(rootG, barkM); m.position.set(p.x, p.y - 1, p.z); m.scale.y = F.rootTall; F.rootArchK.push(k); m.rotation.y = Math.atan2(TAN[k].x, TAN[k].z); m.castShadow = true; addTo(m); } // (the arch stands across the road)
    for (const u of [0.32, 0.68]) { const k = kAt(s.from + u * len), p = P[k], m = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, F.road * 2 + 6, 8), barkM); m.rotation.set(0, Math.atan2(TAN[k].x, TAN[k].z), Math.PI / 2, 'YXZ'); m.position.set(p.x, p.y - 0.4, p.z); addTo(m); }
  }

  // ---------- 6 Babbling Brook: stepping stones, mossy bank, waterfall ----------
  {
    const s = sec('Babbling Brook'), kb = kAt(s.from + F.kickEnd - F.kickLen / 2), p = P[kb];
    for (const sd of [-1, 1]) { const bank = new T.Mesh(new T.SphereGeometry(1, 16, 8), std(0x5f8f3a)), e = sd * (F.road + 3.5); bank.scale.set(3.5, 2.6, F.kickLen * 0.8); bank.position.set(p.x + NRM[kb].x * e, p.y - 0.4, p.z + NRM[kb].z * e); bank.rotation.y = Math.atan2(TAN[kb].x, TAN[kb].z); addTo(bank); } // mossy banks either side of the kicker (never over the road)
    F.ford0 = []; for (let q = -3; q <= 3; q++) { const st = new T.Mesh(new T.CylinderGeometry(1.6, 1.9, 0.8, 10), std(0x9a9a92)); const e = q * 3.4; st.position.set(fx + NRM[kF].x * e + TAN[kF].x * (q % 2 ? 2.5 : -2.5), F.fordY + 0.2, fz + NRM[kF].z * e + TAN[kF].z * (q % 2 ? 2.5 : -2.5)); addTo(st); F.ford0.push(st); }
    const fy = gH(falls.x, falls.z);
    for (let q = 0; q < 16; q++) { const rr0 = 6 + rnd2() * 6, r = rockSc(new T.Mesh(rockGeo(rr0), rockM), rr0); const e = -6 - rnd2() * 18, a = (rnd2() - 0.5) * 44; r.position.set(falls.x - bx * (e + 6) * -1 + TAN[kF].x * a, fy + rnd2() * 14, falls.z - bz * (e + 6) * -1 + TAN[kF].z * a); r.castShadow = true; addTo(r); }
    const ft = cvTex(64, 256, (gx, w, h) => { gx.fillStyle = '#bfe8ff'; gx.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { gx.fillStyle = 'rgba(255,255,255,.7)'; gx.fillRect(rnd2() * w, rnd2() * h, 2, 20 + rnd2() * 40); } });
    ft.wrapS = ft.wrapT = T.RepeatWrapping;
    const fm = new T.MeshBasicMaterial({ map: ft, transparent: true, opacity: 0.85, side: T.DoubleSide }); fm.userData.keep = true; F.fallsM = fm;
    const wf = new T.Mesh(new T.PlaneGeometry(14, 26), fm); wf.position.set(falls.x, F.waterY + 12, falls.z); wf.rotation.y = Math.atan2(bx, bz); wf.userData.dynamic = true; addTo(wf);
    const foam = new T.Mesh(new T.SphereGeometry(1, 12, 6), basic(0xffffff, { transparent: true, opacity: 0.7 })); foam.scale.set(9, 1.2, 9); foam.position.set(falls.x + bx * 4, F.waterY, falls.z + bz * 4); addTo(foam);
  }

  // ---------- 7 Lion Rock: rocks and a friendly golden stone lion ----------
  {
    for (let q = 0; q < 40; q++) { const a = rnd2() * Math.PI * 2, r = 24 + rnd2() * 50, x = lion.x + Math.cos(a) * r, z = lion.z + Math.sin(a) * r * 1.3, nk = nearestOnTrack(x, z); if (Math.abs(forestLat(x, z, nk.i)) < F.verge + 4) continue;
      const sz = 2 + rnd2() * 5, m = rockSc(new T.Mesh(rockGeo(sz), rockM), sz); m.position.set(x, gH(x, z) + sz * 0.3, z); { const r1 = rnd2(), r2 = rnd2(), r3 = rnd2(); m.rotation.set(rockG ? r1 * 0.3 : r1, r2 * 3, rockG ? r3 * 0.3 : r3); } m.castShadow = true; addTo(m); }
    const ly = gH(lion.x, lion.z), g = new T.Group(), st = std(0xd9b45a, { roughness: 0.7 }), dk = std(0xb8903e), mane = std(0xc58e34, { flatShading: true });
    const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
    if (typeof forestLookLion === 'function') { const lm = std(0xffffff, { vertexColors: true, roughness: 0.75 }); lm.userData.keep = true; const o = new T.Mesh(forestLookLion(), lm); o.castShadow = o.receiveShadow = true; g.add(o); }
    else {
    add(new T.DodecahedronGeometry(9, 1), std(0x8f8a80, { flatShading: true }), 0, 1, 0, 1.4, 0.6, 1);
    const sp = new T.SphereGeometry(1, 16, 12);
    add(sp, st, 0, 7.9, -1, 3, 2.6, 6);
    for (const s2 of [-1, 1]) { add(sp, st, s2 * 1.8, 6.1, 5, 1.2, 1, 3.4); add(sp, st, s2 * 2.4, 7.1, -4.5, 1.6, 2.2, 2.6); }
    add(new T.IcosahedronGeometry(4.2, 1), mane, 0, 11.1, 3.4);
    add(new T.SphereGeometry(2.6, 16, 12), st, 0, 11.1, 5.2);
    add(sp, std(0xe8c878), 0, 10.2, 7.4, 1.7, 1.2, 1.3);
    add(new T.SphereGeometry(0.5, 8, 6), dk, 0, 10.8, 8.3);
    for (const s2 of [-1, 1]) { add(new T.SphereGeometry(0.35, 8, 6), std(0x3a2a18), s2, 12, 7.3); add(new T.SphereGeometry(0.8, 8, 6), st, s2 * 2, 13.5, 4.6); }
    add(new T.CylinderGeometry(0.35, 0.5, 7), st, 3, 6.7, -8, 1, 1, 1, 1.2, 0.6); add(new T.SphereGeometry(0.9, 8, 6), mane, 4.8, 6.1, -10.5);
    }
    g.position.set(lion.x, ly, lion.z); g.rotation.y = Math.atan2(P[kL].x - lion.x, P[kL].z - lion.z); g.scale.setScalar(1.3); addTo(g);
    F.lion = { x: lion.x, z: lion.z, g };
  }

  // ---------- trees: pines, round broadleaf trees, birches; thick everywhere but the meadow and village ----------
  {
    const PL = [], BL = [], BI = [], target = low ? 1400 : 2800;
    for (let q = 0; q < target * 12 && PL.length + BL.length + BI.length < target; q++) {
      const far = q % 3 === 0, x = far ? x0 - 380 + rnd2() * (x1 - x0 + 760) : x0 - 160 + rnd2() * (x1 - x0 + 320), z = far ? z0 - 380 + rnd2() * (z1 - z0 + 760) : z0 - 160 + rnd2() * (z1 - z0 + 320);
      const nk = nearestOnTrack(x, z); if (nk.d > 420) continue;
      const lat = forestLat(x, z, nk.i), [lo, hi] = forestLanes(nk.i); if (lat > lo - 6 && lat < hi + 6 && nk.d < 60) continue;
      if (nk.d < F.verge + 6) continue;
      if (lake.d(x, z) < 1.15 || brookD(x, z) < 12) continue;
      if (Math.hypot(x - oak.x, z - oak.z) < 70) continue;
      if (Math.hypot(x - lion.x, z - lion.z) < 22 || Math.hypot(x - falls.x, z - falls.z) < 30) continue;
      const mead = forestIn(nk.i, 'Deer Meadow') >= 0 || inVillage(nk.i); if (mead && nk.d < 110 && rnd2() < 0.9) continue;
      const nearH = Math.hypot(x - hollow.x, z - hollow.z) < 130, y = gH(x, z), s = 0.8 + rnd2() * 0.7 + (nearH ? 0.6 : 0), r = rnd2();
      if (nearH || r < 0.38) PL.push({ x, y, z, s: s * (nearH ? 1.3 : 1), d: nk.d }); else if (r < 0.85) BL.push({ x, y, z, s, ci: Math.floor(rnd2() * 5), d: nk.d }); else BI.push({ x, y, z, s, ci: Math.floor(rnd2() * 5), d: nk.d });
    }
    // no tree in the chase camera's way: on a bend it swings wide of the road, and a tree there used to hide every car.
    // (taken out after planting, so everything else in the forest stays where it was)
    const sight = forestSightLines(); F.treesCut = 0;
    for (const [list, wide] of [[PL, 4.6], [BL, 5], [BI, 3]]) {
      const keep = list.filter(q => !sight(q.x, q.z, q.y + 17 * q.s * 1.4, wide * q.s * 1.4 + 2)); F.treesCut += list.length - keep.length; list.splice(0, list.length, ...keep);
    }
    const inst = (geo, mat, list, colorsOn) => { const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)), o = new T.Object3D(); m.count = list.length;
      list.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.scale.setScalar(q.s * 1.4); o.rotation.set(0, q.s * 11, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (colorsOn) m.setColorAt(i, c.setHex(0x4f9a3a)); });
      m.castShadow = m.receiveShadow = true; addTo(m); return m; };
    const pineM = std(0x2f6a3a); pineM.userData.keep = true; F.pineM = pineM;
    if (typeof forestLookTrees === 'function') {
      // look pass (35-look-forest.js): modelled trees with baked shading, in map cells so off-screen ones are skipped;
      // the near ones (by the road) get the detailed model, the far ones a lighter copy
      const G = forestLookTrees(), woodM = std(0xffffff, { vertexColors: true, roughness: 0.95 }), leafM = std(0xffffff, { vertexColors: true, roughness: 0.8 });
      pineM.vertexColors = true; woodM.userData.keep = leafM.userData.keep = true; forestLookLeafy(pineM, 0.8); forestLookLeafy(leafM, 1);
      const NEAR = low ? 70 : 85, CELL2 = 180;
      const cellsOf = list => { const m = new Map(); for (const q of list) { const kk = Math.floor(q.x / CELL2) * 4096 + Math.floor(q.z / CELL2); (m.get(kk) || m.set(kk, []).get(kk)).push(q); } return [...m.values()]; };
      const plant = (list, g, gFar, leafMat, canopy) => {
        for (const far of [false, true]) for (const part of cellsOf(list.filter(q => (q.d > NEAR) === far))) {
          const gg = far ? gFar : g;
          const wm = inst(gg.wood, woodM, part, false);
          const lm = inst(gg.leaf, leafMat, part, canopy);
          if (far) wm.castShadow = lm.castShadow = false; // (trees well back from the road: their shadows never reach the road, and the shadow pass was a big share of each frame)
          if (canopy) F.live.canopy.push({ inst: lm, list: part });
        }
      };
      plant(PL, G.pine, G.pineFar, pineM, false); plant(BL, G.broad, G.broadFar, leafM, true); plant(BI, G.birch, G.birchFar, leafM, true);
      F.lookTrees = true; for (let i = 0; i < 42; i++) rnd2(); // (the old birch bark drew 42 randoms: keep everything after it where it was)
    } else {
    const pineG = forestMerge([[new T.ConeGeometry(4.6, 7, 9), 0xffffff, fM4(0, 6.5, 0)], [new T.ConeGeometry(3.6, 6, 9), 0xffffff, fM4(0, 10.5, 0)], [new T.ConeGeometry(2.5, 5, 9), 0xffffff, fM4(0, 14, 0)]]);
    pineG.deleteAttribute('color');
    inst(new T.CylinderGeometry(0.4, 0.6, 5, 6).translate(0, 2.5, 0), barkM, PL); inst(pineG, pineM, PL);
    const broadG = forestMerge([[new T.SphereGeometry(3.4, 10, 8), 0xffffff, fM4(0, 7.5, 0)], [new T.SphereGeometry(2.6, 10, 8), 0xffffff, fM4(2.4, 6.6, 0.8)], [new T.SphereGeometry(2.6, 10, 8), 0xffffff, fM4(-2, 6.8, -1)], [new T.SphereGeometry(2.4, 10, 8), 0xffffff, fM4(0.4, 9.6, -0.6)]]);
    broadG.deleteAttribute('color');
    inst(new T.CylinderGeometry(0.45, 0.7, 6, 6).translate(0, 3, 0), barkM, BL);
    F.live.canopy.push({ inst: inst(broadG, std(0xffffff), BL, true), list: BL });
    const birchT = cvTex(32, 128, (gx, w, h) => { gx.fillStyle = '#f2efe6'; gx.fillRect(0, 0, w, h); gx.fillStyle = '#2a2a2a'; for (let i = 0; i < 14; i++) gx.fillRect(rnd2() * w * 0.6, rnd2() * h, 6 + rnd2() * 10, 2); });
    inst(new T.CylinderGeometry(0.3, 0.4, 9, 6).translate(0, 4.5, 0), std(0xffffff, { map: birchT }), BI);
    const birchG = forestMerge([[new T.SphereGeometry(2.2, 9, 7), 0xffffff, fM4(0, 9, 0, 1, 1.4, 1)], [new T.SphereGeometry(1.6, 9, 7), 0xffffff, fM4(1.2, 7.6, 0.4)]]); birchG.deleteAttribute('color');
    F.live.canopy.push({ inst: inst(birchG, std(0xffffff), BI, true), list: BI });
    }
    F.trees = PL.length + BL.length + BI.length;
  }

  // ---------- giant toadstools, glowing ones and lanterns in Firefly Hollow, flowers ----------
  {
    const T1 = [], T2 = [];
    for (let q = 0; q < 3000 && T1.length < 120; q++) { const k = Math.floor(rnd2() * N), sd = rnd2() < 0.5 ? -1 : 1, e = sd * (F.verge + 3 + rnd2() * 40), x = P[k].x + NRM[k].x * e + TAN[k].x * (rnd2() - 0.5) * 10, z = P[k].z + NRM[k].z * e + TAN[k].z * (rnd2() - 0.5) * 10;
      const nk = nearestOnTrack(x, z); if (Math.abs(forestLat(x, z, nk.i)) < F.verge + 2 || (forestOakU(nk.i) >= 0 && forestLat(x, z, nk.i) > 0)) continue; if (lake.d(x, z) < 1.1 || brookD(x, z) < 9) continue; F.toadstools = T1; T1.push({ x, z, y: gH(x, z), s: 0.6 + rnd2() * 1.4, ci: Math.floor(rnd2() * 4) }); }
    const o = new T.Object3D();
    const im = (geo, mat, list, set) => { const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; list.forEach((q, i) => { set(o, q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.receiveShadow = true; addTo(m); return m; };
    if (typeof forestLookToadstool === 'function') { // look pass: modelled toadstools (skirt, gills, raised spots)
      const tsM = std(0xffffff, { vertexColors: true, roughness: 0.55 }); tsM.userData.keep = true;
      [[0xd2342a, 0xfbf3e4], [0xe8802a, 0xfff4dc], [0x8a4fc4, 0xf6eaff], [0x2f86c8, 0xeaf6ff]].forEach(([a, b], ci) =>
        im(forestLookToadstool(a, b), tsM, T1.filter(q => q.ci === ci), (o2, q) => { o2.position.set(q.x, q.y - 0.1, q.z); o2.scale.setScalar(q.s); o2.rotation.set(0, q.s * 7, 0); }));
    } else {
    im(new T.CylinderGeometry(0.7, 0.9, 1, 8).translate(0, 0.5, 0), creamM, T1, (o2, q) => { o2.position.set(q.x, q.y, q.z); o2.scale.set(q.s * 1.2, q.s * 3.2, q.s * 1.2); o2.rotation.set(0, 0, 0); });
    for (let ci = 0; ci < 4; ci++) im(capGeo, capMats[ci], T1.filter(q => q.ci === ci), (o2, q) => { o2.position.set(q.x, q.y + q.s * 3, q.z); o2.scale.set(q.s * 2.6, q.s * 1.8, q.s * 2.6); o2.rotation.set(0, q.s * 7, 0); });
    }
    const hs = sec('Firefly Hollow');
    for (let k = 0; k < N; k += 3) { const x = forestIn(k, 'Firefly Hollow'); if (x < 0 || x > hs.to - hs.from - 20) continue; for (const sd of [-1, 1]) { if (rnd2() < 0.45) continue; const e = sd * (F.verge + 1 + rnd2() * 10), px = P[k].x + NRM[k].x * e, pz = P[k].z + NRM[k].z * e; T2.push({ x: px, y: gH(px, pz), z: pz, s: 0.5 + rnd2() * 1.1, c: [0x7fe7ff, 0xc58cff, 0x7fffc8, 0x9fb8ff][Math.floor(rnd2() * 4)] }); } }
    im(new T.CylinderGeometry(0.25, 0.35, 1, 6).translate(0, 0.5, 0), basic(0xe6f4ff), T2, (o2, q) => { o2.position.set(q.x, q.y, q.z); o2.scale.set(q.s * 1.6, q.s * 2.4, q.s * 1.6); o2.rotation.set(0, 0, 0); });
    const gc = im(capGeo, basic(0xffffff), T2, (o2, q) => { o2.position.set(q.x, q.y + q.s * 2.3, q.z); o2.scale.set(q.s * 1.6, q.s * 1.1, q.s * 1.6); o2.rotation.set(0, 0, 0); });
    T2.forEach((q, i) => gc.setColorAt(i, c.setHex(q.c)));
    for (let k = 0; k < N; k += 16) { const x = forestIn(k, 'Firefly Hollow'); if (x < 0 || x > hs.to - hs.from - 20) continue; for (const sd of [-1, 1]) { const e = sd * (F.road + 2), px = P[k].x + NRM[k].x * e, pz = P[k].z + NRM[k].z * e, pole = new T.Mesh(new T.CylinderGeometry(0.2, 0.25, 8), barkD); pole.position.set(px, P[k].y + 4, pz); addTo(pole); F.live.glow.push(px - NRM[k].x * sd * 1.5, P[k].y + 7.4, pz - NRM[k].z * sd * 1.5); } }
    // fireflies drifting over the hollow
    const fa = []; for (let q = 0; q < (low ? 300 : 700); q++) { const k = kAt(hs.from + rnd2() * (hs.to - hs.from - 40)), e = (rnd2() - 0.5) * 2 * (F.verge + 20); fa.push(P[k].x + NRM[k].x * e, P[k].y + 1 + rnd2() * 9, P[k].z + NRM[k].z * e); }
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fa, 3));
    const ff = new T.Points(fg, new T.PointsMaterial({ map: glowTex, color: 0xfff07a, size: 1.6, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    ff.userData.dynamic = true; ff.userData.base = fa.slice(); ff.frustumCulled = false; addTo(ff); F.live.fire = ff;
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(F.live.glow, 3));
    const lp = new T.Points(lg, new T.PointsMaterial({ map: glowTex, color: 0xffc860, size: 4, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); lp.userData.dynamic = true; addTo(lp);
    F.live.lant = lp;
    // night: fairy lights floating along both verges all the way round, and fireflies round the camera (28-forest.js fades them in after dusk)
    const na = [], nc = [], cc = new T.Color(); for (let k = 0; k < N; k += 14) for (const sd of [-1, 1]) { const e = sd * (F.road + 3 + rnd2() * 4); na.push(P[k].x + NRM[k].x * e, P[k].y + 2.5 + rnd2() * 2.5, P[k].z + NRM[k].z * e); cc.setHex([0xffd27a, 0xff9ad8, 0x9fe8ff, 0xc9ff9a][(k / 14 + (sd > 0 ? 1 : 0)) % 4]); nc.push(cc.r, cc.g, cc.b); }
    const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.Float32BufferAttribute(na, 3)); ng.setAttribute('color', new T.Float32BufferAttribute(nc, 3));
    const nl = new T.Points(ng, new T.PointsMaterial({ map: glowTex, vertexColors: true, size: 3.2, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); nl.userData.dynamic = true; nl.frustumCulled = false; nl.visible = false; addTo(nl); F.nightLights = nl;
    const fn = low ? 250 : 500, fb = new Float32Array(fn * 3); for (let q = 0; q < fn; q++) fb.set([(rnd2() - 0.5) * 160, rnd2() * 14, (rnd2() - 0.5) * 160], q * 3);
    const fgg = new T.BufferGeometry(); fgg.setAttribute('position', new T.BufferAttribute(fb, 3));
    const nf = new T.Points(fgg, new T.PointsMaterial({ map: glowTex, color: 0xeaff8a, size: 1.1, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); nf.userData.dynamic = true; nf.userData.base = fb.slice(); nf.frustumCulled = false; nf.visible = false; addTo(nf); F.nightFlies = nf;
    // flowers along the verges and over the meadow and village green
    const FL = [];
    for (let q = 0; q < 30000 && FL.length < (low ? 1500 : 3500); q++) { const k = Math.floor(rnd2() * N), mead = forestIn(k, 'Deer Meadow') >= 0 || inVillage(k), sd = rnd2() < 0.5 ? -1 : 1, e = sd * (F.verge + 0.5 + rnd2() * (mead ? 90 : 7)), x = P[k].x + NRM[k].x * e + TAN[k].x * (rnd2() - 0.5) * 4, z = P[k].z + NRM[k].z * e + TAN[k].z * (rnd2() - 0.5) * 4;
      if (lake.d(x, z) < 1.1 || brookD(x, z) < 9) continue; FL.push({ x, z, y: gH(x, z), s: 0.5 + rnd2() * 0.6, c: [0xff7ab8, 0xffe04a, 0xffffff, 0x8fb4ff, 0xff5a4a, 0xc58cff][Math.floor(rnd2() * 6)] }); }
    const fm = im(typeof forestLookFlower === 'function' ? forestLookFlower() : new T.IcosahedronGeometry(0.45, 0).translate(0, 0.7, 0), std(0xffffff, typeof forestLookFlower === 'function' ? { vertexColors: true, roughness: 0.7 } : {}), FL, (o2, q) => { o2.position.set(q.x, q.y, q.z); o2.scale.setScalar(typeof forestLookFlower === 'function' ? q.s * 1.7 : q.s); o2.rotation.set(0, q.x * 3.7, 0); });
    FL.forEach((q, i) => fm.setColorAt(i, c.setHex(q.c))); fm.castShadow = false; fm.userData.dynamic = true; F.flowers = fm;
  }

  // ---------- critters: cheering crowds in the village, squirrels in the woods, rabbits in the hollow; deer ----------
  {
    const G = forestCritterGeos(), crowd = [];
    for (let k = 0; k < N; k += 3) {
      const vil = inVillage(k), woods = forestIn(k, 'Squirrel Woods') >= 0, hol = forestIn(k, 'Firefly Hollow') >= 0 && forestIn(k, 'Firefly Hollow') < 240;
      if (!(vil || woods || hol) || (k / 3) % (vil ? 1 : 2)) continue;
      if (isHollowLog(k)) continue;
      for (const sd of [-1, 1]) { if (rnd2() < (vil ? 0.4 : 0.55)) continue; const e = sd * (F.verge + 2.5 + rnd2() * 4), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
        const kind = vil ? ['rabbit', 'rabbit', 'hedgehog', 'squirrel'][Math.floor(rnd2() * 4)] : woods ? ['squirrel', 'squirrel', 'squirrel', 'rabbit'][Math.floor(rnd2() * 4)] : ['rabbit', 'hedgehog'][Math.floor(rnd2() * 2)];
        crowd.push({ kind, x, z, y: gH(x, z), face: Math.atan2(-NRM[k].x * sd, -NRM[k].z * sd), ph: rnd2() * 6, s: 1.6, col: kind === 'rabbit' ? [0xffffff, 0xc8b09a, 0x9a8a7a, 0xe8d8c8][Math.floor(rnd2() * 4)] : 0xffffff, stump: kind === 'squirrel' && rnd2() < 0.5 ? 1.1 : 0 }); }
    }
    const vc = std(0xffffff, { vertexColors: true, roughness: 0.8 });
    const stumps = crowd.filter(q => q.stump), sm = new T.InstancedMesh(new T.CylinderGeometry(1.1, 1.3, 1.1, 10).translate(0, 0.55, 0), std(0x7a5232), Math.max(1, stumps.length)), o = new T.Object3D();
    sm.count = stumps.length; stumps.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); }); addTo(sm);
    for (const kind of ['squirrel', 'rabbit', 'hedgehog']) { const list = crowd.filter(q => q.kind === kind), m = new T.InstancedMesh(G[kind], vc, Math.max(1, list.length)); m.count = list.length; list.forEach((q, i) => m.setColorAt(i, c.setHex(q.col))); m.castShadow = true; m.userData.dynamic = true; m.frustumCulled = false; addTo(m); F.live.crowd.push({ list, m }); }
    // deer: a grazing herd in the meadow plus the running herds (28-forest.js moves them)
    const deer = [];
    const mk = (kind, x, z, herd) => deer.push({ kind, x, z, hx: x, hz: z, vx: 0, vz: 0, face: rnd2() * 6, h: 0, vy: 0, s: kind === 'fawn' ? 1.05 : 1.5, herd, ph: rnd2() * 6 });
    for (let q = 0; q < 300 && deer.filter(d => d.herd == null).length < 12; q++) { const d = 30 + rnd2() * 250, sd = rnd2() < 0.5 ? -1 : 1, p = spot('Deer Meadow', d, sd * (F.verge + 10 + rnd2() * 30)); const r = deer.length % 4; mk(r === 0 ? 'stag' : r === 3 ? 'fawn' : 'doe', p.x, p.z, null); }
    F.herds = F.herds || [];
    F.herds = FOREST.herdPlan.map(([name, at], hi) => { const k = kAt(sec(name).from + at), list = [];
      for (let q = 0; q < 8; q++) { const r = q % 4; mk(r === 0 ? 'stag' : r === 3 ? 'fawn' : 'doe', P[k].x, P[k].z, hi); list.push(deer[deer.length - 1]); list[list.length - 1].off = { a: (rnd2() - 0.5) * 26, l: (rnd2() - 0.5) * 16, sp: 0.9 + rnd2() * 0.2 }; }
      return { k, name, at, list, t: -1, dir: 1, lap: -1 }; });
    for (const kind of ['stag', 'doe', 'fawn']) { const list = deer.filter(d => d.kind === kind), m = new T.InstancedMesh(G[kind], vc, Math.max(1, list.length)); m.count = list.length; m.castShadow = true; m.userData.dynamic = true; m.frustumCulled = false; addTo(m); F.live.deer.push({ list, m }); }
    F.deer = deer;
  }
  // look pass (35-look-forest.js): grass tufts along the verges and in the meadow, ferns and bushes under the trees
  if (typeof forestLookUndergrowth === 'function') forestLookUndergrowth({ F, gH, inSec, inVillage, isHollowLog, lake, brookD, oak, lion, falls, low, std, kAt });
  // butterflies over the meadow and the village green
  {
    const wing = new T.BufferGeometry(); wing.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.5, 0, 0, 0.6, 1.1, 0, 0.2, 0, 0, -0.5, -1.1, 0, 0.2, 0, 0, 0.6], 3)); wing.computeVertexNormals();
    const BF = []; for (let q = 0; q < 120; q++) { const name = q % 2 ? 'Deer Meadow' : 'Toadstool Village', s = sec(name), p = spot(name, rnd2() * (s.to - s.from), (rnd2() - 0.5) * 140); BF.push({ x: p.x, z: p.z, y: gH(p.x, p.z) + 1.5 + rnd2() * 3, ph: rnd2() * 6, c: [0xffd447, 0xff7ab8, 0x8fd0ff, 0xffffff, 0xff9a3a][q % 5] }); }
    const m = new T.InstancedMesh(wing, std(0xffffff, { side: T.DoubleSide }), BF.length); BF.forEach((q, i) => m.setColorAt(i, c.setHex(q.c))); m.userData.dynamic = true; m.frustumCulled = false; addTo(m);
    F.bflies = { m, list: BF };
  }
  // season particles round the camera: pollen, falling leaves, snow (28-forest.js)
  {
    const n = low ? 1200 : 2600, a = new Float32Array(n * 3); for (let q = 0; q < n; q++) a.set([(rnd2() - 0.5) * 300, rnd2() * 110, (rnd2() - 0.5) * 300], q * 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
    const dot = cvTex(32, 32, (gx, w) => { const r = gx.createRadialGradient(16, 16, 0, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.6, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = r; gx.fillRect(0, 0, w, w); });
    const pts = new T.Points(g, new T.PointsMaterial({ map: dot, color: 0xfff3a0, size: 0.5, transparent: true, opacity: 0.9, depthWrite: false, alphaTest: 0.05 })); // (round flakes, not squares) pts.frustumCulled = false; pts.userData.dynamic = true; addTo(pts); F.parts = pts;
  }
  window.__forest = F;
  themeTick = (dt, t) => { if (typeof forestTick === 'function') forestTick(dt, t); };
};
