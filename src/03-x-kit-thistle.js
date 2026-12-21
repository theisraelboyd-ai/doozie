// ---------- Thistlebridge (medieval castle town) ----------
// Quentin's approved mock-up (v5, 2026-12-18): https://claude.ai/artifact/Kt5L4Ez3cmNJSxGY1hmhjx
// "Clear for production, just make the castle courtyard much bigger and about a quarter of the track."
// And for the real track: "longer, more linear, more fun, more open and more simple... more generous."
// So: a big rounded rectangle, about 2.5 km, with a wide 26 m lane and drivable fields either side.
// Very few ways to fall off (only the river gorge under the Big Bridge): you get lost, not knocked off.
// The lap: start in the huge castle courtyard (a quarter of the lap, one long left sweep round a central
// garden with the bell tower and the fountain) → North Gate → Country Lanes (long straight) → Coaching Inn
// (big sweeping bend, smash through the inn's carriage door to cut it) → Windmill Hill (crest jump by the
// windmill, lumberjacks) → Big Bridge over the river gorge → East Fields (long fast run) → Under the Walls
// → East Gate → back into the courtyard.
// Runtime (soft walls, the bridge fall, the inn door, cobble rumble, bell on the last lap, the crowd):
// src/28-thistle.js. Layout data is the mock-up's CP array (x, z metres).
const THISTLE = {
  HALF: 13,           // lane half width (26 m lane); the physics road (ROAD_W) is this wide here
  FIELD: 30,          // drivable fields beyond the lane edge, metres (hedges at the far side)
  TOWN: { x: -10, z: 130, r: 210 }, // the castle walls ring the town
  ISLE: 80,           // the central garden in the courtyard (bell tower, fountain, market hall): you drive round it
  CY: 188,            // the courtyard's drivable outer radius (crowd fence, stalls and houses beyond)
  WALL_H: 15,
  BRIDGE: { x: 340, z: -472, half: 36, deck: 11.5, arch: 2.5 }, // the Big Bridge: half its length, deck half width, hump
  GORGE: 18,          // river gorge half width: the one place on the lap you can fall
  INNW: 8,            // half width of the inn's carriage passage (the shortcut)
  CP: [
    [-158, 130], [-152, 60], [-125, 5], [-78, -40], [-30, -70], [-12, -110], [-10, -200], [-10, -290], [-6, -360], [22, -425], [85, -462], [180, -472], [260, -472], [340, -472], [420, -470],
    [495, -452], [548, -405], [568, -330], [572, -220], [566, -90], [555, 40], [530, 150], [470, 218], [380, 246], [280, 252], [190, 250],
    [110, 258], [30, 272], [-55, 268], [-118, 235], [-152, 185],
  ],
  INNCUT: [[-9, -330], [38, -395], [105, -466]],      // the smash-through inn shortcut (cuts the inside of the Coaching Inn bend)
  RIVER: [[285, -620], [305, -540], [340, -472], [352, -390], [362, -300], [368, -250]],
  POND: [372, -222, 30],
  HILLC: [180, -545],
  WINDMILL: [175, -535],
  DRAGON: [281, -531],  // the dragon flies over here on its way across the middle of the level (the trees round it burn)
  // Quentin 12-19: "the dragon comes through the middle of the level, and then it ends in the castle square right at
  // the end... shooting flames in the castle square, and you have to dodge around it"
  DRAGON_SQ: [-156, 175],  // where it lands: on the lane itself just before the start line (the chase camera only sees the road), facing the cars
  DRAGON_FLY: [[900, 150, -820], [560, 95, -520], [300, 70, -260], [210, 60, -60], [340, 60, 120], [160, 55, 60], [60, 48, 210]], // its flight (x, y, z)
  ARMY_OUT: [[-30, -135]], // the army marches out along the inside edge of the lane from the start line (the kit adds those points), out of the North Gate to here
  ARMY: [[-40, -255], [32, -255], [32, -315], [-40, -315]], // the army's march, out of the North Gate then back and forth across the Country Lanes
  BELL: [-38, 92], FOUNTAIN: [28, 150], // (the bell tower is moved onto the garden road's line below)
  // Quentin 12-18 19:02: "a shortcut through the central pillar or multiple routes... like the pyramid": the garden
  // road runs straight through the middle of the courtyard (in at the north, under the bell tower's arch, out by the
  // North Gate). It's slower (gravel) but has the weapons; the lane round the outside has boost pads instead.
  GROAD: { a: [51, 270], b: [-94, -27], w: 8 },   // from a lane spot to a lane spot, half width
  PADS: [[-28, 273], [-101, 248], [-156, 169], [-155, 71], [-122, 1]], // boost pads on the outside of the lane round the courtyard
  SPOKE: -0.52, STAND: 5.5, // the grandstand across the east of the courtyard (angle from the town centre, half thickness)
  SECTIONS: [ // [name, x, z]: each starts at the road nearest that spot (Quentin calls shots by these numbers)
    ['Castle Courtyard', -158, 130], ['North Gate', -12, -100], ['Country Lanes', -10, -200], ['Coaching Inn', -4, -370],
    ['Windmill Hill', 150, -472], ['Big Bridge', 310, -472], ['East Fields', 560, -300], ['Under the Walls', 400, 240], ['East Gate', 200, 250],
  ],
  // weapon rows (lap spots nearest these points): just outside the North Gate, halfway up the lanes, out of the inn bend,
  // before the bridge, top and bottom of the East Fields, under the walls, just inside the East Gate, and in the courtyard
  ROWS: [[-11, -135], [-10, -250], [130, -470], [262, -472], [570, -250], [560, -20], [420, 240], [120, 257], [-140, 210], [-140, 20]],
  // good weapons out in the fields on raised mounds (a detour that costs speed): [x, z] near the lane, lat picked by the runtime
  GOLD: [[-10, -225, -1], [230, -472, 1], [568, -150, 1], [300, 251, 1]],
};
const thTownD = (x, z) => Math.hypot(x - THISTLE.TOWN.x, z - THISTLE.TOWN.z);
// the garden road: s = metres along it from a, p = metres to its side
(() => {
  const TB = THISTLE, G = TB.GROAD, dx = G.b[0] - G.a[0], dz = G.b[1] - G.a[1];
  G.L = Math.hypot(dx, dz); G.ux = dx / G.L; G.uz = dz / G.L; G.px = -G.uz; G.pz = G.ux; G.ry = Math.atan2(G.ux, G.uz);
  const S = (x, z) => (x - G.a[0]) * G.ux + (z - G.a[1]) * G.uz, Pp = (x, z) => (x - G.a[0]) * G.px + (z - G.a[1]) * G.pz;
  G.sT = S(TB.BELL[0], TB.BELL[1]); TB.BELL = [G.a[0] + G.ux * G.sT, G.a[1] + G.uz * G.sT]; // the bell tower stands over the road
  G.sC = S(TB.TOWN.x, TB.TOWN.z); G.pC = Pp(TB.TOWN.x, TB.TOWN.z);
  const h = Math.sqrt(TB.ISLE * TB.ISLE - G.pC * G.pC); G.sIn = G.sC - h; G.sOut = G.sC + h; // where it crosses the garden wall
})();
function thGR(x, z) { const G = THISTLE.GROAD, dx = x - G.a[0], dz = z - G.a[1]; return { s: dx * G.ux + dz * G.uz, p: dx * G.px + dz * G.pz }; }
function thOnGRoad(x, z, pad = 0) { const G = THISTLE.GROAD, g = thGR(x, z); return g.s > -pad && g.s < G.L + pad && Math.abs(g.p) < G.w + pad; }
// the grandstand: r = metres out from the town centre along it, p = metres to its side
function thStand(x, z) { const a = THISTLE.SPOKE, dx = x - THISTLE.TOWN.x, dz = z - THISTLE.TOWN.z; return { r: dx * Math.cos(a) + dz * Math.sin(a), p: -dx * Math.sin(a) + dz * Math.cos(a) }; }
function thInStand(x, z, pad = 0) { const o = thStand(x, z); return o.r > THISTLE.ISLE - 2 - pad && o.r < THISTLE.CY + 4 + pad && Math.abs(o.p) < THISTLE.STAND + pad; }
function thSegDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
function thPolyDist(L, x, z) { let d = 1e9; for (let i = 0; i < L.length - 1; i++) d = Math.min(d, thSegDist(x, z, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1])); return d; }
function thRiverDist(x, z) { const P2 = THISTLE.POND; return Math.min(thPolyDist(THISTLE.RIVER, x, z), Math.hypot(x - P2[0], z - P2[1]) - P2[2] + 6); }
// the countryside: gentle rolls, Windmill Hill, higher ground at the far edges; flat inside the walls
function thHill0(x, z) {
  const H = THISTLE.HILLC;
  return 26 * Math.exp(-((x - H[0]) ** 2 + (z - H[1]) ** 2) / (2 * 55 * 55)) + 5 * Math.sin(x * 0.018) * Math.cos(z * 0.015) + 5 + 34 * smooth01((Math.hypot((x - 190) / 1.12, z + 90) - 450) / 90);
}
function thHill(x, z) { const t = 1 - smooth01((thTownD(x, z) - THISTLE.TOWN.r - 5) / 45); return thHill0(x, z) * (1 - t); }

function thistleLayout(def) {
  const TB = THISTLE;
  const curve = new T.CatmullRomCurve3(TB.CP.map(([x, z]) => new T.Vector3(x, 0, z)), true, 'centripetal');
  const n = 2600, S = curve.getSpacedPoints(n).slice(0, n), L = curve.getLength(), ds = L / n;
  const sd = (i, j) => { const a = Math.abs(i - j); return Math.min(a, n - a) * ds; };
  const near = (x, z) => { let b = 0, bd = 1e18; for (let i = 0; i < n; i++) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  let Y = S.map(p => thHill(p.x, p.z));
  // the Big Bridge: a straight line between its ends with a gentle hump, so the gorge never shows in the road
  const bi = near(TB.BRIDGE.x, TB.BRIDGE.z), bh = Math.round(TB.BRIDGE.half / ds), a = (bi - bh + n) % n, b = (bi + bh) % n;
  Y = Y.map((y, i) => sd(i, bi) < TB.BRIDGE.half ? Y[a] + (Y[b] - Y[a]) * (((i - a + n) % n) / ((b - a + n) % n)) + TB.BRIDGE.arch * Math.cos(sd(i, bi) / TB.BRIDGE.half * Math.PI / 2) : y);
  for (let k = 0; k < 10; k++) { const o = []; for (let i = 0; i < n; i++) { let s = 0; for (let j = -5; j <= 5; j++) s += Y[(i + j + n) % n]; o.push(s / 11); } Y = o; }
  // the crest jump on Windmill Hill, right beside the windmill
  const ci = near(180, -472);
  Y = Y.map((y, i) => y + 2.6 * Math.exp(-(sd(i, ci) ** 2) / (2 * 10 * 10)));
  const pts = S.map((p, i) => [p.x, p.z, Y[i], i * ds]);
  const sections = TB.SECTIONS.map(([name, x, z], k) => ({ name, from: k === 0 ? 0 : near(x, z) / n })).sort((p, q) => p.from - q.from);
  sections.forEach((s, k) => { s.to = k + 1 < sections.length ? sections[k + 1].from : 1; });
  def.rowF = TB.ROWS.map(([x, z]) => near(x, z) / n).sort((p, q) => p - q);
  def.goldF = TB.GOLD.map(([x, z, s]) => [near(x, z) / n, s]);
  def.bridgeF = bi / n; def.crestF = ci / n;
  def.innF = [near(...TB.INNCUT[0]) / n, near(...TB.INNCUT[TB.INNCUT.length - 1]) / n];
  return { pts, length: L, zones: [], sections };
}

TRACKS.push({
  id: 'thistle', name: 'Thistlebridge', theme: 'thistle', samples: 1300, roadW: THISTLE.HALF, expand: thistleLayout,
});
{ // plain points for track maps (vote screen), every 20 m
  const t = TRACKS[TRACKS.length - 1], ex = thistleLayout(t);
  let last = -1e9;
  t.points = ex.pts.filter(p => p[3] - last >= 20 && (last = p[3], true)).map(p => [p[0], p[1], p[2]]);
  t.crates = t.rowF; // weapon rows (18-weapons.js reads curTrack.crates)
}

// ---------- Theme kit: Thistlebridge ----------
KITS.thistle = function (def) {
  const TB = THISTLE, TW = TB.TOWN;
  curTrack.fallText = 'fell in the river';
  curTrack.sky = { fancy: 0xb7d6ee, simple: 0x9fcdee, fogNear: 320, fogFar: 1000 };
  curTrack.light = { sun: 0xfff1d6, hemi: 0xe2f0ff, ground: 0x5f6e45 };
  const K = f => ((Math.round(f * N) % N) + N) % N;
  const sdK = (i, j) => { const a = Math.abs(i - j); return Math.min(a, N - a) * SPACING; };
  const inRange = (k, a, b) => a <= b ? k >= a && k <= b : k >= a || k <= b;
  const kBridge = K(def.bridgeF), kInn0 = K(def.innF[0]), kInn1 = K(def.innF[1]);
  // which side of the road the inn shortcut is on (+1 = the NRM side)
  const innMid = TB.INNCUT[1], kInnMid = nearestOnTrack(innMid[0], innMid[1]).i;
  const innSide = Math.sign((innMid[0] - P[kInnMid].x) * NRM[kInnMid].x + (innMid[1] - P[kInnMid].z) * NRM[kInnMid].z) || 1;
  // ---- how far you can drive off the lane at each sample (L = +NRM side, R = -NRM side) ----
  const LIM_L = new Float32Array(N), LIM_R = new Float32Array(N), IN_TOWN = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    const td = thTownD(P[k].x, P[k].z);
    IN_TOWN[k] = td < TW.r + 4 ? 1 : 0;
    let l = TB.HALF + TB.FIELD, r = l;
    if (inRange(k, kInn0, kInn1)) { if (innSide > 0) l = TB.HALF + 3; else r = TB.HALF + 3; } // the inn's yard wall on the inside of the bend
    LIM_L[k] = l; LIM_R[k] = r;
    SH[k] = Math.max(l, r) - ROAD_W; // (weapons, camera framing and the off-road sound read this)
    if (IN_TOWN[k]) SH[k] = 14;
  }
  TB.LIM_L = LIM_L; TB.LIM_R = LIM_R; TB.IN_TOWN = IN_TOWN; TB.kBridge = kBridge; TB.innSide = innSide; TB.kInn = [kInn0, kInn1];
  TB.bridgeK = [K(def.bridgeF - TB.BRIDGE.half / def.length), K(def.bridgeF + TB.BRIDGE.half / def.length)];

  // ---- materials and little builders ----
  const MATS = new Map();
  const mat = (c, o) => { const key = c + (o ? JSON.stringify(o) : ''); if (!MATS.has(key)) MATS.set(key, typeof thLookMat === 'function' ? thLookMat(c, o) : new T.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, ...(o || {}) })); return MATS.get(key); };
  const LK = typeof thLook === 'function' ? thLook : m => m, KD = typeof TH_LOOK !== 'undefined' ? TH_LOOK.K : {}; // (src/35-look-thistle.js: surface detail)
  const LOOK = typeof thGeo === 'function' && TUNING.thistleLook && TUNING.thistleLook.on; // modelled props (src/35-look-thistle.js)
  const LG = LOOK ? { tree: thTreeGeos(), smash: thSmashGeos(), army: thArmyGeos(), body: thPersonBodyGeo(), head: thPersonHeadGeo(), vmat: thVMat() } : null;
  const cyl = new T.CylinderGeometry(1, 1, 1, 12), cyl6 = new T.CylinderGeometry(1, 1, 1, 6), cone = new T.ConeGeometry(1, 1, 10), cone4 = new T.ConeGeometry(1, 1, 4);
  const prism = (() => { // a unit roof: 1 wide (x), 1 tall, 1 deep (z), ridge along z
    const g = new T.BufferGeometry(), v = [];
    const A = [-0.5, 0], B = [0.5, 0], C = [0, 1];
    const tri = (p, q, r, z) => v.push(p[0], p[1], z, q[0], q[1], z, r[0], r[1], z);
    tri(A, B, C, 0.5); tri(B, A, C, -0.5);
    const quad = (p, q, z0, z1) => v.push(p[0], p[1], z0, q[0], q[1], z0, q[0], q[1], z1, p[0], p[1], z0, q[0], q[1], z1, p[0], p[1], z1);
    quad(A, C, 0.5, -0.5); quad(C, B, 0.5, -0.5); quad(B, A, 0.5, -0.5); // (wound to face outwards: roofs were see-through)
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  })();
  const put = (geo, c, x, y, z, sx, sy, sz, ry = 0, parent, o) => {
    const m = new T.Mesh(geo, typeof c === 'number' ? mat(c, o) : c);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry; m.castShadow = m.receiveShadow = true;
    (parent || trackGroup).add(m); return m;
  };
  const blk = (c, x, y, z, sx, sy, sz, ry, parent, o) => put(boxGeo, c, x, y + sy / 2, z, sx, sy, sz, ry, parent, o); // a box standing on y
  // local frame helper: a point u metres along (cos/sin of ry) and v metres across from (x, z)
  const loc = (x, z, ry, u, v) => [x + Math.sin(ry) * u + Math.cos(ry) * v, z + Math.cos(ry) * u - Math.sin(ry) * v];
  const nearLane = (x, z, pad) => { const o = nearestOnTrack(x, z); return o.d < TB.HALF + pad; };
  const placed = []; // [x, z, r] things already standing, so nothing overlaps
  const clear = (x, z, r) => !placed.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2);
  // the drivable area at a point (the same rule the runtime uses for its soft walls)
  const lane = (x, z) => { const o = nearestOnTrack(x, z), k = o.i, lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z; return { k, lat, d: o.d, lim: lat > 0 ? LIM_L[k] : LIM_R[k] }; };
  const drivable = (x, z, pad = 0) => {
    const td = thTownD(x, z);
    if (td < TB.ISLE + pad) return false;
    if (td <= TB.CY + pad) return true;
    const o = lane(x, z), lim = td < TW.r + 6 ? TB.HALF + 1 : o.lim;
    if (Math.abs(o.lat) <= lim + pad) return true;
    return thPolyDist(TB.INNCUT, x, z) < TB.INNW + pad;
  };
  TB.drivable = drivable;

  // ---- the ground: one big heightfield. Fields beside the lane sit at road height (that's what the cars
  // ride); further out it rolls away into the countryside; the river cuts a gorge; the town is flat ----
  {
    const X0 = -430, X1 = 840, Z0 = -740, Z1 = 520, step = 8;
    const nx = Math.round((X1 - X0) / step), nz = Math.round((Z1 - Z0) / step);
    const geo = new T.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const pos = geo.attributes.position, col = [], kin = [];
    const FIELDS = [0x6fa64a, 0x80b552, 0x5f9a43, 0xb0b456, 0x8bbd5c, 0x6c9e3e, 0xc2b462];
    const cBand = new T.Color(0x7db94f), cTown = new T.Color(0x8d7d63), cRock = new T.Color(0x7d6d58), cBed = new T.Color(0x6b6250), c = new T.Color();
    let hint = 0;
    for (let v = 0; v < pos.count; v++) {
      let x = pos.getX(v), z = pos.getZ(v); const td = thTownD(x, z);
      { // the gorge's top and bottom edges: grid corners near them slide onto the line, so the banks run smooth instead of in saw teeth
        const r0 = thRiverDist(x, z), to = Math.abs(r0 - TB.GORGE - 8) < 5 ? TB.GORGE + 8 : Math.abs(r0 - TB.GORGE + 4) < 5 ? TB.GORGE - 4 : 0;
        if (to) { const e = 0.5, gx = (thRiverDist(x + e, z) - r0) / e, gz = (thRiverDist(x, z + e) - r0) / e, gl = Math.hypot(gx, gz); if (gl > 0.3) { x += gx / gl * (to - r0); z += gz / gl * (to - r0); pos.setX(v, x); pos.setZ(v, z); } }
      }
      // nearest sample, starting from the last one (neighbouring vertices are close)
      let bk = hint, bd = 1e18;
      for (let k = 0; k < N; k += 6) { const d = (x - P[k].x) ** 2 + (z - P[k].z) ** 2; if (d < bd) { bd = d; bk = k; } }
      for (let j = -6; j <= 6; j++) { const k = (bk + j + N) % N, d = (x - P[k].x) ** 2 + (z - P[k].z) ** 2; if (d < bd) { bd = d; bk = k; } }
      hint = bk;
      const lat = (x - P[bk].x) * NRM[bk].x + (z - P[bk].z) * NRM[bk].z, lim = lat > 0 ? LIM_L[bk] : LIM_R[bk], d = Math.sqrt(bd);
      let y, inBand = false;
      if (td < TW.r + 5) y = 0;
      else {
        const roadY = P[bk].y - 0.2, far = thHill0(x, z) * smooth01((td - TW.r - 5) / 45), u = smooth01((d - lim - 3) / 40);
        y = roadY + (far - roadY) * u; inBand = d < lim + 1;
      }
      // the river gorge
      const rd = thRiverDist(x, z), cut = smooth01((TB.GORGE + 8 - rd) / 12);
      if (cut > 0) y = y * (1 - cut) + (Math.min(y, 0) - 14) * cut;
      pos.setY(v, y);
      kin.push(td < TW.r + 5 ? KD.dirt : cut > 0.15 ? KD.rock : KD.grass);
      if (td < TW.r + 5) c.copy(cTown);
      else if (cut > 0.15) c.copy(cut > 0.85 ? cBed : cRock);
      else if (inBand) c.copy(cBand);
      else { const h = Math.abs(Math.sin(Math.floor(x / 70) * 12.9898 + Math.floor(z / 55) * 78.233) * 43758.5453) % 1; c.setHex(FIELDS[Math.floor(h * FIELDS.length)]); }
      const j = 0.95 + 0.1 * ((Math.sin(x * 0.37 + z * 0.21) + 1) / 2); c.multiplyScalar(j);
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); if (KD.grass) geo.setAttribute('lkKind', new T.Float32BufferAttribute(kin, 1)); geo.computeVertexNormals();
    const m = new T.Mesh(geo, LK(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 0)); m.receiveShadow = true; m.userData.dynamic = true; addTo(m);
  }
  // the river along the gorge floor, and the mill pond
  waterNormal = makeWaterNormal(30);
  {
    const wm = new T.MeshStandardMaterial({ color: 0x2f7fa8, roughness: 0.1, metalness: 0.1, normalMap: waterNormal, normalScale: new T.Vector2(0.4, 0.4) });
    if (typeof lookWater === 'function' && settings.gfx !== 'low') { wm.normalMap = null; lookWater(wm, { deep: 0.35, flow: [0.6, 0.3] }); }
    const R = TB.RIVER, pos = [], idx = [];
    const rc = new T.CatmullRomCurve3(R.map(([x, z]) => new T.Vector3(x, 0, z))), pts = rc.getSpacedPoints(80);
    pts.forEach((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], tx = q.x - o.x, tz = q.z - o.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
      pos.push(p.x + nx * 9, -13.2, p.z + nz * 9, p.x - nx * 9, -13.2, p.z - nz * 9); if (i < pts.length - 1) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('uv', new T.Float32BufferAttribute(pts.flatMap(() => [0, 0.5, 1, 0.5]), 2)); // (across the river, for lookWater)
    const w = new T.Mesh(g, wm); w.material.side = T.DoubleSide; w.userData.dynamic = true; addTo(w);
    const pond = new T.Mesh(new T.CircleGeometry(TB.POND[2] - 4, 32), wm); pond.rotation.x = -Math.PI / 2; pond.position.set(TB.POND[0], -13.2, TB.POND[1]); pond.userData.dynamic = true; addTo(pond);
  }

  // ---- the lane: pale packed earth in the country, big flagstones in town, stone on the bridge ----
  const cLane = new T.Color(0xcdb385), cRut = new T.Color(0xb39a6c), cFlag = new T.Color(0xc2ae88), cFlagD = new T.Color(0xa8946e), cStone = new T.Color(0xa39a8a);
  const onBridge = k => inRange(k, TB.bridgeK[0], TB.bridgeK[1]);
  const laneKind = k => IN_TOWN[k] ? KD.flag : onBridge(k) ? KD.stone : KD.dirt;
  const rib = m => { if (KD.dirt) { thSetKind(m.geometry, i => laneKind(Math.floor(i / 2) % N)); LK(m.material, 0); } return m; };
  rib(ribbon(k => -TB.HALF, k => TB.HALF, 0.05, k => IN_TOWN[k] ? cFlag : onBridge(k) ? cStone : cLane));
  const soft = KD.dirt && typeof thSoftStrip === 'function' && settings.gfx !== 'low' ? thSoftStrip : null; // (12-21: worn, ragged ruts and edges; Low keeps the plain strips)
  for (const s of [-1, 1]) { const m = rib(ribbon(k => s * (soft ? 2.9 : 3.5), k => s * (soft ? 6.6 : 6), 0.07, k => IN_TOWN[k] ? cFlagD : onBridge(k) ? cStone : cRut, !!soft)); if (soft) soft(m, 2.9, 6.6, 1.3); }
  for (const s of [-1, 1]) { const m = rib(ribbon(k => s * (TB.HALF - (soft ? 1.5 : 0.8)), k => s * (TB.HALF + (soft && !IN_TOWN[k] && !onBridge(k) ? 1.6 : 0)), 0.08, k => IN_TOWN[k] ? cFlagD : onBridge(k) ? cStone : cRut, !!soft)); if (soft) soft(m, TB.HALF - 1.5, TB.HALF + 1.6, 1.2); } // edge lines
  // marker posts along both lane edges out in the country (white with a red top), so the way is always clear
  {
    const post = [], top = [];
    for (let k = 0; k < N; k += Math.round(24 / SPACING)) {
      if (IN_TOWN[k] || onBridge(k)) continue;
      for (const s of [-1, 1]) { const p = trackPoint(k, s * (TB.HALF + 1.2)); post.push(p); top.push(p); }
    }
    const pm = new T.InstancedMesh(boxGeo, mat(0xf4f1e8), post.length), tm = new T.InstancedMesh(boxGeo, mat(0xc62828), top.length), m4 = new T.Matrix4();
    post.forEach((p, i) => { m4.compose(new T.Vector3(p.x, p.y + 0.6, p.z), new T.Quaternion(), new T.Vector3(0.35, 1.2, 0.35)); pm.setMatrixAt(i, m4); m4.compose(new T.Vector3(p.x, p.y + 1.35, p.z), new T.Quaternion(), new T.Vector3(0.38, 0.3, 0.38)); tm.setMatrixAt(i, m4); });
    pm.castShadow = tm.castShadow = true; addTo(pm); addTo(tm);
  }

  // ---- hedges along the far edge of the fields (the soft walls), stone walls along the inn yard ----
  {
    const hedge = [], wall = [], q = new T.Quaternion(), e = new T.Euler(), m4 = new T.Matrix4();
    const stepK = Math.max(1, Math.round(6 / SPACING));
    for (let k = 0; k < N; k += stepK) {
      if (IN_TOWN[k]) continue;
      for (const s of [-1, 1]) {
        const lim = s > 0 ? LIM_L[k] : LIM_R[k], p = trackPoint(k, s * (lim + 1.2));
        if (thTownD(p.x, p.z) < TW.r + 10) continue;
        if (thRiverDist(p.x, p.z) < TB.GORGE + 6) continue;
        if (thPolyDist(TB.INNCUT, p.x, p.z) < TB.INNW + 2) continue; // the shortcut's way in and out
        { const C = TB.INNCUT, iry = Math.atan2(C[2][0] - C[0][0], C[2][1] - C[0][1]), ex = p.x - C[1][0], ez = p.z - C[1][1];
          const lx = ex * Math.cos(iry) - ez * Math.sin(iry), lz = ex * Math.sin(iry) + ez * Math.cos(iry);
          if (lx > 0 && lx < TB.INNW + 15 && Math.abs(lz) < 13) continue; } // the inn's stable stalls open straight onto the road
        // no hedge across another bit of the lane's fields
        const o = lane(p.x, p.z); if (Math.abs(o.k - k) > 30 && Math.abs(o.k - k) < N - 30 && Math.abs(o.lat) < o.lim) continue;
        (lim < 20 ? wall : hedge).push([p.x, p.y, p.z, Math.atan2(TAN[k].x, TAN[k].z)]);
      }
    }
    const hm = new T.InstancedMesh(LOOK ? LG.tree.hedge : boxGeo, LOOK ? LG.vmat : mat(0x3f6d2a), hedge.length), wm2 = new T.InstancedMesh(boxGeo, mat(0x9a9080), wall.length), cc = new T.Color();
    hedge.forEach(([x, y, z, ry], i) => { q.setFromEuler(e.set(0, ry, 0)); m4.compose(new T.Vector3(x, y + 1.1, z), q, new T.Vector3(1.8, 2.2 + Math.sin(i) * 0.3, 6.6)); hm.setMatrixAt(i, m4); hm.setColorAt(i, cc.setHex(LOOK ? 0xffffff : 0x3f6d2a).multiplyScalar(0.85 + 0.3 * ((i * 37) % 10) / 10)); });
    wall.forEach(([x, y, z, ry], i) => { q.setFromEuler(e.set(0, ry, 0)); m4.compose(new T.Vector3(x, y + 0.75, z), q, new T.Vector3(1.2, 1.5, 6.6)); wm2.setMatrixAt(i, m4); });
    hm.castShadow = hm.receiveShadow = wm2.castShadow = true; addTo(hm); addTo(wm2);
  }

  // ---- houses: timber-framed, plaster walls, steep roofs (big, so they read from the chase camera) ----
  const WALLS = [0xf1e6cf, 0xe8d7b0, 0xf4efe3, 0xdcc49a, 0xe9dcc6, 0xc9d3c2], ROOFS = [0x8e3b2a, 0x6b4a3a, 0x5a5f6b, 0x9a4b2d, 0x7a3326];
  const pick = a => a[Math.floor(rnd() * a.length)];
  const houseLookMat = typeof thHouseParts === 'function' ? thVMat() : null;
  function house(x, z, ry, w, d, h, parent) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; (parent || trackGroup).add(g);
    const wc = pick(WALLS), rc = pick(ROOFS);
    if (houseLookMat) { // (src/35-look-thistle.js: a properly modelled timber-framed house; the same random draws as before)
      const chim = rnd() < 0.6, r = lookRand('house' + Math.round(x) + ',' + Math.round(z));
      const SH = [0x2f5d3a, 0x7a2e2a, 0x2e4a6e, 0x5a4a2a, null, null];
      const m = new T.Mesh(thGeo(thHouseParts(w, d, h, r, { wall: wc, roof: rc, gable: r() < 0.4, shutters: SH[Math.floor(r() * SH.length)], chim })), houseLookMat);
      m.position.z = -0.3; m.castShadow = m.receiveShadow = true; g.add(m);
      return g;
    }
    blk(wc, 0, 0, 0, w, h, d, 0, g);
    const floors = Math.max(1, Math.round(h / 4.5));
    for (let f = 1; f < floors; f++) blk(0x4a3424, 0, f * h / floors - 0.25, d / 2 + 0.05, w + 0.1, 0.5, 0.25, 0, g); // timber floor beams on the front
    for (const sx of [-1, 1]) blk(0x4a3424, sx * (w / 2 - 0.2), 0, d / 2 + 0.05, 0.45, h, 0.25, 0, g);
    const nw = Math.max(1, Math.floor(w / 4));
    for (let f = 0; f < floors; f++) for (let i = 0; i < nw; i++) {
      const wx = -w / 2 + (i + 0.5) * w / nw, wy = f * h / floors + h / floors * 0.35;
      if (f === 0 && i === Math.floor(nw / 2)) { blk(0x5a3a22, wx, 0, d / 2 + 0.06, 1.6, 2.8, 0.2, 0, g); continue; } // the front door
      blk(0x2c3440, wx, wy, d / 2 + 0.06, 1.3, 1.6, 0.15, 0, g, { roughness: 0.3 });
    }
    put(prism, rc, 0, h, 0, d + 1.2, h * 0.45 + 2, w + 1.2, Math.PI / 2, g); // ridge along the front
    if (rnd() < 0.6) blk(0x7a6a5a, w * 0.25, h, -d * 0.15, 1.2, h * 0.4 + 2.5, 1.2, 0, g);
    return g;
  }
  // a building that can catch fire and burn out (the lap-by-lap story, src/28-thistle.js): baked into one
  // vertex-coloured mesh so it can turn to charcoal in one go, with flames ready on its roof
  TB.burn = [];
  const houseMat = LK(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 0);
  const charMat = LK(new T.MeshStandardMaterial({ color: 0x2e2826, roughness: 1 }), 0);
  const flameMat = [new T.MeshBasicMaterial({ color: 0xff6a10, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }),
    new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })];
  function burnable(g, top, size, set) {
    g.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(g.matrixWorld).invert(), m4 = new T.Matrix4(), pos = [], nor = [], col = [], kin = [];
    g.traverse(o => {
      if (!o.isMesh) return;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      const c = o.material.color, P2 = geo.attributes.position, N2 = geo.attributes.normal, VC = o.material.vertexColors && geo.attributes.color, KK = geo.attributes.lkKind, k0 = o.material.userData.lkKind || 0;
      for (let i = 0; i < P2.count; i++) { pos.push(P2.getX(i), P2.getY(i), P2.getZ(i)); nor.push(N2.getX(i), N2.getY(i), N2.getZ(i)); col.push(c.r * (VC ? VC.getX(i) : 1), c.g * (VC ? VC.getY(i) : 1), c.b * (VC ? VC.getZ(i) : 1)); kin.push(KK ? KK.getX(i) : k0); }
      geo.dispose();
    });
    while (g.children.length) g.remove(g.children[0]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setAttribute('lkKind', new T.Float32BufferAttribute(kin, 1));
    const mesh = new T.Mesh(geo, houseMat); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); g.userData.dynamic = true;
    const fire = new T.Group(); fire.visible = false; fire.position.set(0, top, 0); g.add(fire);
    for (let i = 0; i < 3; i++) { const f = new T.Mesh(cone, flameMat[i % 2]); f.position.set((i - 1) * size * 0.3, size * 0.4, (rnd() - 0.5) * 2); f.scale.set(size * 0.22, size * 0.8, size * 0.22); f.userData.ph = rnd() * 6; fire.add(f); }
    const wp = new T.Vector3(); g.getWorldPosition(wp);
    TB.burn.push({ g, mesh, fire, x: wp.x, z: wp.z, y: wp.y + top, size, set, state: 0 });
  }
  TB.houseMat = houseMat; TB.charMat = charMat;

  // ---- the courtyard: a huge ring of big flagstones round a central garden ----
  // (Quentin 12-21: the small cobbles were too busy and the camera struggled there; big bold flags instead.
  // thBigFlags lays the flagstone pattern at twice the size of the lane's)
  const thBigFlags = m => { if (!m.userData.thLook) return m; const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('float s = 1.0 / uLkS[lki];', 'float s = 0.4 / uLkS[lki];'); };
    m.customProgramCacheKey = () => 'thlook-bigflags'; m.needsUpdate = true; return m; };
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d');
    cx.fillStyle = '#6f675c'; cx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const g = 120 + ((x * 7 + y * 13) % 5) * 10; cx.fillStyle = `rgb(${g},${g - 8},${g - 20})`; cx.beginPath(); cx.ellipse(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 7, 6.5, 0, 0, 7); cx.fill(); }
    const tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(70, 70); tex.colorSpace = T.SRGBColorSpace;
    const ring = new T.Mesh(new T.RingGeometry(TB.ISLE - 2, TW.r - 2, 160, 3), KD.flag ? thBigFlags(LK(new T.MeshStandardMaterial({ color: 0xb3a88f, roughness: 0.9 }), KD.flag)) : new T.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(TW.x, 0.02, TW.z); ring.receiveShadow = true; ring.userData.dynamic = true; addTo(ring); // (dynamic: keeps its own big-flag material out of the look merge)
    // the central garden: a lawn with a low stone wall round it, open where the garden road goes through
    const G = TB.GROAD, GY = 0.1, gp = (u, v) => [G.a[0] + G.ux * u + G.px * v, G.a[1] + G.uz * u + G.pz * v];
    put(cyl, 0x6aa84a, TW.x, GY / 2, TW.z, TB.ISLE, GY, TB.ISLE);
    for (let a = 0; a < Math.PI * 2; a += 4 / TB.ISLE) { const x = TW.x + Math.cos(a) * (TB.ISLE + 0.4), z = TW.z + Math.sin(a) * (TB.ISLE + 0.4); if (thOnGRoad(x, z, 1.5)) continue; blk(0xa79f8e, x, 0, z, 1.4, 1.6, 4.3, -a); }
    const fp = thGR(TB.FOUNTAIN[0], TB.FOUNTAIN[1]).p, hallSide = fp > 0 ? -1 : 1, hall = gp(G.sC, hallSide * (G.w + 17));
    for (let n = 0; n < 34; n++) { const a = rnd() * 6.283, r = 20 + rnd() * (TB.ISLE - 28), x = TW.x + Math.cos(a) * r, z = TW.z + Math.sin(a) * r;
      if (Math.hypot(x - TB.BELL[0], z - TB.BELL[1]) < 16 || Math.hypot(x - TB.FOUNTAIN[0], z - TB.FOUNTAIN[1]) < 14 || Math.hypot(x - hall[0], z - hall[1]) < 18 || Math.hypot(x - TB.DRAGON_SQ[0], z - TB.DRAGON_SQ[1]) < 26 || thOnGRoad(x, z, 6)) continue;
      const s = 0.8 + rnd() * 0.6; put(cyl6, 0x6b4a2a, x, GY + 2 * s, z, 0.5 * s, 4 * s, 0.5 * s); put(new T.SphereGeometry(1, 8, 6), 0x3f7f35, x, GY + 6 * s, z, 3.6 * s, 3.4 * s, 3.6 * s); }
    // the garden road itself: gravel, edged in stone, all the way from lane to lane (so you can see where it goes),
    // with low box hedges either side through the garden and stone gate posts where it goes through the wall
    put(boxGeo, 0xcdb58a, (G.a[0] + G.b[0]) / 2, 0.11, (G.a[1] + G.b[1]) / 2, G.w * 2, 0.06, G.L, G.ry);
    for (const v of [-1, 1]) put(boxGeo, 0x8f8676, ...(([x, z]) => [x, 0.13, z])(gp(G.L / 2, v * (G.w - 0.4))), 0.8, 0.06, G.L, G.ry);
    for (let u = 0; u < G.L; u += 9) put(boxGeo, 0xb39b70, ...(([x, z]) => [x, 0.14, z])(gp(u + 3, 0)), 1.2, 0.04, 3.2, G.ry); // a dotted middle line
    for (let u = G.sIn + 2; u < G.sOut - 2; u += 4.2) {
      if (Math.abs(u - G.sT) < 8.5) continue; // (the tower's piers)
      for (const v of [-1, 1]) { const [x, z] = gp(u, v * (G.w + 0.9)); blk(0x2f6b2a, x, 0, z, 1.5, 1.3, 4.1, G.ry); }
    }
    for (const u of [G.sIn, G.sOut]) for (const v of [-1, 1]) { const [x, z] = gp(u, v * (G.w + 1.6)); blk(0xa79f8e, x, 0, z, 2, 3.6, 2, G.ry); put(new T.SphereGeometry(1, 10, 8), 0xa79f8e, x, 4.3, z, 1, 1, 1); }
    // the market hall: a timber hall up on posts, beside the road
    { const g = new T.Group(); g.position.set(hall[0], GY, hall[1]); g.rotation.y = G.ry + Math.PI / 2; addTo(g);
      for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) blk(0x4a3424, sx * 11, 0, sz * 6, 0.9, 6, 0.9, 0, g);
      blk(0xf0e3c6, 0, 6, 0, 24, 6, 13, 0, g); for (const sx of [-1, 1]) blk(0x4a3424, sx * 11.9, 6, 6.6, 0.4, 6, 0.3, 0, g);
      put(prism, 0x8e3b2a, 0, 12, 0, 15, 7, 26, Math.PI / 2, g); burnable(g, 14, 16, 'town2'); placed.push([hall[0], hall[1], 16]); }
  }
  // the bell tower, standing over the garden road on a great arch: you drive right through it
  // (it rings on the last lap: src/28-thistle.js swings TB.bell)
  {
    const [x, z] = TB.BELL, G = TB.GROAD, W = G.w, AH = 10, B0 = AH + 4, g = new T.Group(); g.position.set(x, 0.1, z); g.rotation.y = G.ry; addTo(g);
    for (const s of [-1, 1]) { blk(0xb9ae98, s * (W + 2.6), 0, 0, 5.2, AH, 13, 0, g); blk(0x8f8676, s * (W + 0.2), 0, 0, 0.5, AH, 13.2, 0, g); }
    blk(0xb9ae98, 0, AH, 0, W * 2 + 10.4, 4, 13, 0, g); // over the arch
    for (const e of [-1, 1]) blk(0x8f8676, 0, AH - 0.9, e * 6.6, W * 2 + 0.6, 0.9, 0.3, 0, g);
    for (const e of [-1, 1]) for (let i = -4; i <= 4; i++) blk([0xd32f2f, 0xfdd835, 0x1e88e5][(i + 4) % 3], i * 1.9, AH - 2.6, e * 6.4, 1.2, 1.6, 0.1, 0, g); // pennants under the arch
    blk(0xb9ae98, 0, B0, 0, 11, 24, 11, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) blk(0xb9ae98, sx * 4.6, B0 + 24, sz * 4.6, 1.8, 8, 1.8, 0, g); // the open belfry
    blk(0xa59a84, 0, B0 + 32, 0, 12, 1.2, 12, 0, g);
    put(cone4, 0x5a5f6b, 0, B0 + 33.2 + 6, 0, 8.6, 12, 8.6, Math.PI / 4, g);
    for (let f = 0; f < 3; f++) for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2; blk(0x2c3440, Math.sin(a) * 5.55, B0 + 3 + f * 5, Math.cos(a) * 5.55, 1.3, 2.4, 1.3, a, g); }
    // the clock faces
    for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2, f = put(cyl, 0xf4efe3, Math.sin(a) * 5.6, B0 + 20, Math.cos(a) * 5.6, 2.4, 0.3, 2.4, 0, g); f.rotation.set(Math.PI / 2, 0, a); f.rotation.order = 'YXZ'; f.rotation.y = a; }
    const bell = new T.Group(); bell.position.set(0, B0 + 30.5, 0); bell.userData.dynamic = true; g.add(bell);
    put(new T.CylinderGeometry(1.2, 2.4, 3.4, 14, 1, true), 0xc9a43a, 0, -2, 0, 1, 1, 1, 0, bell, { metalness: 0.7, roughness: 0.35, side: T.DoubleSide });
    put(new T.SphereGeometry(0.5, 8, 6), 0x6b5a2a, 0, -3.5, 0, 1, 1, 1, 0, bell);
    TB.bell = bell; TB.bellTop = B0 + 32; placed.push([x, z, 14]);
  }
  // the fountain with its knight statue (Quentin: knock it later to spray the square; TB.statue)
  {
    const [x, z] = TB.FOUNTAIN, g = new T.Group(); g.position.set(x, 0.1, z); addTo(g);
    put(cyl, 0xa79f8e, 0, 0.6, 0, 9, 1.2, 9, 0, g);
    const wtr = put(cyl, 0x4fa3d1, 0, 1.15, 0, 8.3, 0.1, 8.3, 0, g, { roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 });
    put(cyl, 0xa79f8e, 0, 3, 0, 1.2, 4.5, 1.2, 0, g); put(cyl, 0xa79f8e, 0, 5.2, 0, 3.4, 0.5, 3.4, 0, g);
    const st = new T.Group(); st.position.set(0, 5.5, 0); g.add(st); st.userData.dynamic = true;
    blk(0x8f948f, 0, 0, 0, 1.6, 2.6, 1, 0, st); blk(0x8f948f, 0, 2.6, 0, 2.2, 2.2, 1.2, 0, st); blk(0x8f948f, 0, 4.8, 0, 1.1, 1.2, 1.1, 0, st);
    const sw = blk(0x8f948f, 1.6, 3, 0.4, 0.3, 4.5, 0.3, 0, st); sw.rotation.z = -0.3;
    const spray = new T.Mesh(new T.ConeGeometry(2.2, 5, 10, 1, true), new T.MeshBasicMaterial({ color: 0xcfeaf7, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide }));
    spray.position.set(0, 3.4, 0); spray.rotation.x = Math.PI; g.add(spray); spray.userData.dynamic = true;
    TB.statue = st; TB.spray = spray; TB.fountainWater = wtr; placed.push([x, z, 11]);
  }
  // bunting: strings from the bell tower top out over the garden, little flags in every colour
  {
    const flags = [], cols = [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00, 0x8e24aa, 0xffffff];
    const top = new T.Vector3(TB.BELL[0], (TB.bellTop || 38) + 0.1, TB.BELL[1]);
    for (let a = 0; a < 6.283; a += 0.42) {
      const end = new T.Vector3(TW.x + Math.cos(a) * (TB.ISLE - 3), 7, TW.z + Math.sin(a) * (TB.ISLE - 3));
      if (thOnGRoad(end.x, end.z, 3)) continue;
      put(cyl6, 0x6b4a2a, end.x, 0.8 + 3.2, end.z, 0.25, 6.4, 0.25);
      const L = top.distanceTo(end), n = Math.floor(L / 2.2);
      for (let i = 1; i < n; i++) { const u = i / n, p = top.clone().lerp(end, u); p.y -= Math.sin(u * Math.PI) * 4; flags.push([p, cols[i % cols.length], Math.atan2(end.x - top.x, end.z - top.z)]); }
    }
    const fm = new T.InstancedMesh(new T.ConeGeometry(0.55, 1.1, 3), new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide }), flags.length), m4 = new T.Matrix4(), q = new T.Quaternion(), cc = new T.Color();
    flags.forEach(([p, c, ry], i) => { q.setFromEuler(new T.Euler(Math.PI, ry, 0)); m4.compose(p, q, new T.Vector3(1, 1, 0.12)); fm.setMatrixAt(i, m4); fm.setColorAt(i, cc.setHex(c)); });
    addTo(fm);
  }
  // round the outside of the courtyard: a crowd fence, market stalls, then tall houses against the castle wall
  const crowd = []; // [x, z, face, colour] townsfolk (src/28-thistle.js makes them cheer)
  {
    for (let a = 0; a < 6.283; a += 3.2 / TB.CY) { const x = TW.x + Math.cos(a) * (TB.CY + 1.5), z = TW.z + Math.sin(a) * (TB.CY + 1.5); if (nearLane(x, z, 4)) continue; blk(0x7a5a3a, x, 0, z, 0.3, 1.1, 0.3); }
    for (let a = 0; a < 6.283; a += 3 / TB.CY) { const x = TW.x + Math.cos(a) * (TB.CY + 1.5), z = TW.z + Math.sin(a) * (TB.CY + 1.5); if (nearLane(x, z, 4)) continue; blk(0x8a6a48, x, 0.9, z, 0.2, 0.15, 3.1, -a); }
    const STALL = [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00, 0x8e24aa];
    let n = 0;
    for (let a = 0; a < 6.283; a += 13 / (TB.CY + 6)) {
      const r = TB.CY + 6, x = TW.x + Math.cos(a) * r, z = TW.z + Math.sin(a) * r; if (nearLane(x, z, 12)) continue;
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(TW.x - x, TW.z - z); addTo(g);
      if (LOOK) { for (let i = 0; i < 4; i++) rnd(); // (same random draws as the plain version)
        const m = new T.Mesh(thGeo(thStallParts(STALL[n++ % STALL.length], lookRand('rs' + n), true)), LG.vmat); m.castShadow = m.receiveShadow = true; g.add(m); continue; }
      blk(0x8a6a48, 0, 0, 0, 7, 1.2, 3, 0, g); // the counter
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) blk(0x5a3a22, sx * 3.3, 0, sz * 1.4, 0.25, 3.6, 0.25, 0, g);
      put(prism, STALL[n++ % STALL.length], 0, 3.6, 0, 3.6, 1.4, 7.6, Math.PI / 2, g); // striped awning
      for (let i = 0; i < 4; i++) blk(pick([0xe53935, 0xffb300, 0x7cb342, 0x8d6e63, 0xf5f5f5]), -2.4 + i * 1.6, 1.2, 0.3, 1.1, 0.6, 1.1, 0, g); // the goods
    }
    for (let a = 0; a < 6.283; a += 0.9 / TB.CY * 2.2) { // townsfolk all round behind the fence
      const r = TB.CY + 2.6 + rnd() * 1.8, x = TW.x + Math.cos(a) * r, z = TW.z + Math.sin(a) * r; if (nearLane(x, z, 3) || rnd() < 0.25) continue;
      crowd.push([x, z, Math.atan2(TW.x - x, TW.z - z)]);
    }
    for (let a = 0; a < 6.283; a += 2.4 / TB.ISLE) { // and on the garden wall
      const r = TB.ISLE - 2 - rnd() * 1.5, x = TW.x + Math.cos(a) * r, z = TW.z + Math.sin(a) * r; if (rnd() < 0.35 || thOnGRoad(x, z, 3)) continue;
      crowd.push([x, z, Math.atan2(x - TW.x, z - TW.z), 0.8]);
    }
    // the grandstand: a long timber stand across the east side of the courtyard, packed with townsfolk on both
    // faces (it also stops a cut from the East Gate straight round to the North Gate)
    {
      const a = TB.SPOKE, ca = Math.cos(a), sa = Math.sin(a), r0 = TB.ISLE - 1, r1 = TB.CY + 3, len = r1 - r0;
      const g = new T.Group(); g.position.set(TW.x + ca * (r0 + r1) / 2, 0, TW.z + sa * (r0 + r1) / 2); g.rotation.y = Math.atan2(ca, sa); addTo(g); // local z runs out along it
      for (let i = 0; i < 3; i++) blk([0x7a5232, 0x8a6a48, 0x6b4a2a][i], 0, 0, 0, (TB.STAND - i * 1.6) * 2, 1.4 * (i + 1), len, 0, g);
      blk(0xa79f8e, 0, 0, 0, TB.STAND * 2 + 0.6, 0.5, len + 0.6, 0, g);
      const CL = [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047, 0xffffff];
      for (let u = -len / 2 + 4; u < len / 2; u += 12) { blk(0x5a3a22, 0, 4.2, u, 0.3, 6, 0.3, 0, g); blk(CL[Math.floor(u + 99) % 5], 0, 8.6, u + 1.6, 0.12, 1.8, 3.2, 0, g); }
      for (const e of [-1, 1]) { blk(0xb9ae98, 0, 0, e * (len / 2 + 1.5), TB.STAND * 2 + 1, 6, 3, 0, g); }
      for (let u = r0 + 3; u < r1 - 2; u += 1.7) for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
        if (rnd() < 0.3) continue;
        const pp = sd * (TB.STAND - i * 1.6 - 0.8), x = TW.x + ca * u - sa * pp, z = TW.z + sa * u + ca * pp;
        crowd.push([x, z, Math.atan2(-sa * sd, ca * sd), 1.4 * (i + 1)]);
      }
    }
    // market stalls out on the cobbles to smash through (src/28-thistle.js bursts them; they come back later)
    {
      const STALL = [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00, 0x8e24aa], GOODS = [0xe53935, 0xffb300, 0x7cb342, 0x8d6e63, 0xf5f5f5, 0xf08a1e];
      TB.stalls = [];
      for (let n = 0, tries = 0; n < 24 && tries < 400; tries++) {
        const a = rnd() * 6.283, r = TB.ISLE + 10 + rnd() * (TB.CY - TB.ISLE - 18), x = TW.x + Math.cos(a) * r, z = TW.z + Math.sin(a) * r;
        if (nearLane(x, z, 7) || thOnGRoad(x, z, 9) || thInStand(x, z, 9) || !clear(x, z, 7) || Math.hypot(x - TB.DRAGON_SQ[0], z - TB.DRAGON_SQ[1]) < 24) continue;
        placed.push([x, z, 7]);
        const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rnd() * 6.283; g.userData.dynamic = true; addTo(g);
        const col = STALL[n % STALL.length];
        if (LOOK) { const m = new T.Mesh(thGeo(thStallParts(col, lookRand('st' + n), false)), LG.vmat); m.castShadow = m.receiveShadow = true; g.add(m); TB.stalls.push({ g, x, z, col, alive: true, t: 0 }); n++; continue; }
        blk(0x8a6a48, 0, 0, 0, 6, 1.1, 2.6, 0, g);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) blk(0x5a3a22, sx * 2.8, 0, sz * 1.2, 0.22, 3.2, 0.22, 0, g);
        put(prism, col, 0, 3.2, 0, 3.2, 1.2, 6.6, Math.PI / 2, g);
        for (let i = 0; i < 4; i++) blk(GOODS[(n + i) % GOODS.length], -2.1 + i * 1.4, 1.1, 0.2, 1, 0.6, 1, 0, g);
        TB.stalls.push({ g, x, z, col, alive: true, t: 0 }); n++;
      }
    }
    // houses: a row of tall ones against the castle wall (their roofs peep over it from outside)
    let hn = 0;
    for (let a = 0; a < 6.283; a += 16 / (TB.CY + 15)) {
      const rr = TB.CY + 15.5, x = TW.x + Math.cos(a) * rr, z = TW.z + Math.sin(a) * rr; if (nearLane(x, z, 9)) continue;
      const h = 13 + rnd() * 8, g = house(x, z, Math.atan2(TW.x - x, TW.z - z), 14 + rnd() * 2, 9.5, h);
      if (hn++ % 3 === 0) burnable(g, h + 2, 12, hn % 2 ? 'town1' : 'town2'); // a third of them catch fire, in two waves
    }
  }
  // ---- the castle walls: a ring with round towers, and a gatehouse wherever the lane goes through ----
  const gates = [];
  {
    for (let k = 0; k < N; k++) { const a = thTownD(P[k].x, P[k].z) - TW.r, b = thTownD(P[(k + 1) % N].x, P[(k + 1) % N].z) - TW.r; if (a * b <= 0) gates.push({ k, ang: Math.atan2(P[k].z - TW.z, P[k].x - TW.x) }); }
    const wr = TW.r + 3, gateHalf = (TB.HALF + 8) / wr;
    const nearGate = a => gates.some(g => { let d = Math.abs(((a - g.ang) % 6.283 + 6.283) % 6.283); d = Math.min(d, 6.283 - d); return d < gateHalf; });
    const seg = 6 / wr;
    for (let a = 0; a < 6.283; a += seg) {
      if (nearGate(a + seg / 2)) continue;
      const am = a + seg / 2, x = TW.x + Math.cos(am) * wr, z = TW.z + Math.sin(am) * wr, ry = -am;
      blk(0xb3a993, x, 0, z, 5, TB.WALL_H, 6.3, ry);
      for (const s of [-1, 1]) { const [mx, mz] = [TW.x + Math.cos(am) * (wr + s * 2.1), TW.z + Math.sin(am) * (wr + s * 2.1)]; blk(0xa89e88, mx, TB.WALL_H, mz, 0.9, 1.6, 2.4, ry); }
      if (LOOK) { // (look pass) a battered plinth, a string course, a parapet both sides with merlons and corbels under the outer one
        const at = (d, u = 0) => [TW.x + Math.cos(am) * (wr + d) - Math.sin(am) * u, TW.z + Math.sin(am) * (wr + d) + Math.cos(am) * u];
        const Wb = (c, d, u, y, sx, sy, sz) => { const [px, pz] = at(d, u); blk(c, px, y, pz, sx, sy, sz, ry); };
        Wb(0x9a9080, 0.6, 0, 0, 6.4, 2.4, 6.35); Wb(0x968c7c, 0.3, 0, 2.4, 5.7, 0.5, 6.35);
        Wb(0xa89e88, 0, 0, TB.WALL_H - 2.6, 5.5, 0.45, 6.35);
        for (const sd of [-1, 1]) { const [px, pz] = at(sd * 2.25); blk(0xa89e88, px, TB.WALL_H - 0.2, pz, 0.8, 0.9, 6.35, ry);
          for (const u of [-1.6, 1.6]) { const [qx, qz] = at(sd * 2.25, u); blk(0xb3a993, qx, TB.WALL_H + 0.7, qz, 0.85, 1.3, 1.5, ry); } }
        for (const u of [-2.1, 0, 2.1]) { const [cx, cz] = at(2.75, u); blk(0x968c7c, cx, TB.WALL_H - 1.4, cz, 0.7, 0.9, 0.8, ry); }
      }
    }
    for (let a = 0.12; a < 6.283; a += 0.3) {
      if (nearGate(a) || gates.some(g => { let d = Math.abs(((a - g.ang) % 6.283 + 6.283) % 6.283); d = Math.min(d, 6.283 - d); return d < gateHalf + 0.06; })) continue;
      const x = TW.x + Math.cos(a) * wr, z = TW.z + Math.sin(a) * wr;
      put(cyl, 0xb9ae98, x, (TB.WALL_H + 7) / 2, z, 6.5, TB.WALL_H + 7, 6.5);
      put(cone, 0x5a5f6b, x, TB.WALL_H + 7 + 4.5, z, 7.4, 9, 7.4);
      if (LOOK) { // (look pass) a sloped base, a corbelled ring under the roof, arrow slits, a finial and a pennant
        const TH2 = TB.WALL_H + 7, ao = a;
        put(new T.CylinderGeometry(1, 1.18, 1, 16), 0x9a9080, x, 1.5, z, 6.6, 3, 6.6);
        put(cyl, 0xa89e88, x, TH2 - 0.6, z, 7.1, 1.2, 7.1); put(cyl, 0x968c7c, x, TH2 - 1.5, z, 6.8, 0.6, 6.8);
        for (let i = 0; i < 3; i++) for (const da of [-0.5, 0.5, Math.PI]) { const b = ao + da; blk(0x2a2622, x + Math.cos(b) * 6.45, 4 + i * 5.5, z + Math.sin(b) * 6.45, 0.4, 2.2, 0.5, -b + Math.PI / 2, undefined, { roughness: 1 }); }
        put(cyl6, 0x4a3424, x, TH2 + 9 + 2, z, 0.12, 4, 0.12); blk(0xd32f2f, x + 0.9, TH2 + 11.6, z, 1.8, 1, 0.08, 0);
      }
    }
    const flagC = [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047];
    for (const g of gates) {
      const a = g.ang, x = TW.x + Math.cos(a) * wr, z = TW.z + Math.sin(a) * wr, ry = -a;
      for (const s of [-1, 1]) {
        const b = a + s * (TB.HALF + 5.5) / wr, tx = TW.x + Math.cos(b) * wr, tz = TW.z + Math.sin(b) * wr;
        blk(0xb9ae98, tx, 0, tz, 12, 28, 10, -b);
        for (const m of [-1, 0, 1]) { const mx = tx + Math.cos(b) * m * 4, mz = tz + Math.sin(b) * m * 4; blk(0xa89e88, mx, 28, mz, 2.2, 2, 2.2, -b); }
        const pole = blk(0x5a3a22, tx, 30, tz, 0.3, 7, 0.3); void pole;
        blk(flagC[(gates.indexOf(g) * 2 + (s + 1) / 2) % 4], tx + Math.sin(-b) * 1.6, 34, tz + Math.cos(-b) * 1.6, 0.15, 2, 3.2, -b);
      }
      blk(0xb3a993, x, 22, z, 10, 6, (TB.HALF + 5.5) * 2, ry); // the arch over the lane (high: the camera rides under it)
      if (LOOK) { // (look pass) gate towers get plinths, string courses, machicolations and arrow slits; the arch gets a moulded edge and shields
        for (const sd of [-1, 1]) { const b = a + sd * (TB.HALF + 5.5) / wr, tx = TW.x + Math.cos(b) * wr, tz = TW.z + Math.sin(b) * wr;
          blk(0x9a9080, tx, 0, tz, 13.4, 2.6, 11.4, -b); blk(0xa89e88, tx, 12, tz, 12.4, 0.5, 10.4, -b); blk(0xa89e88, tx, 26.2, tz, 12.8, 0.7, 10.8, -b);
          for (const e of [-1, 1]) for (let i = -2; i <= 2; i++) { blk(0x968c7c, tx + Math.cos(b) * e * 6.3 - Math.sin(b) * i * 2.2, 25.2, tz + Math.sin(b) * e * 6.3 + Math.cos(b) * i * 2.2, 0.8, 1, 0.8, -b); }
          for (const yy of [6, 16]) for (const e of [-1, 1]) blk(0x2a2622, tx + Math.cos(b) * e * 6.05, yy, tz + Math.sin(b) * e * 6.05, 0.3, 2.6, 0.5, -b); }
        for (const e of [-1, 1]) { const fx = x + Math.cos(a) * e * 5.1, fz = z + Math.sin(a) * e * 5.1;
          blk(0x968c7c, fx, 21.4, fz, 0.5, 0.8, (TB.HALF + 5.5) * 2, ry);
          for (const u of [-6, 6]) { const sx = fx - Math.sin(a) * u, sz = fz + Math.cos(a) * u; put(cyl, flagC[(u > 0 ? 1 : 0) + gates.indexOf(g) * 2 & 3], sx + Math.cos(a) * e * 0.2, 25, sz + Math.sin(a) * e * 0.2, 1.3, 0.25, 1.6, 0).rotation.set(0, 0, Math.PI / 2); }
        }
      }
      for (let i = -5; i <= 5; i++) blk(0x3b3026, x - Math.sin(a) * i * 2.4, 20.2, z + Math.cos(a) * i * 2.4, 0.5, 1.8, 0.4, ry); // portcullis teeth (raised)
      const sign = new T.Mesh(new T.PlaneGeometry(16, 4), new T.MeshBasicMaterial({ map: signTexture(['THISTLEBRIDGE'], '#7b1f1f', '#f5e6b0'), side: T.DoubleSide }));
      // read the right way round by the cars driving through: face back along the road towards them
      const out = TAN[g.k].x * Math.cos(a) + TAN[g.k].z * Math.sin(a) > 0;
      const sry = Math.PI / 2 - a + (out ? Math.PI : 0);
      // hung on the face of the arch (it used to sit inside the 10 m deep arch block, so nobody ever saw it)
      sign.position.set(x + Math.sin(sry) * 5.3, 25, z + Math.cos(sry) * 5.3); sign.rotation.y = sry; addTo(sign);
    }
    TB.gates = gates;
  }

  // ---- the countryside ----
  // the Coaching Inn on the inside of its bend: a long two-storey inn with a carriage arch right through it.
  // Smash the big wooden doors and drive through (the shortcut, src/28-thistle.js); the yard wall keeps the rest of the bend.
  {
    const C = TB.INNCUT, mx = C[1][0], mz = C[1][1];
    const dx = C[2][0] - C[0][0], dz = C[2][1] - C[0][1], ry = Math.atan2(dx, dz); // the passage runs along ry
    const g = new T.Group(); g.position.set(mx, thHill(mx, mz) - 0.06 + 0.0, mz); g.rotation.y = ry; addTo(g);
    const gy = (() => { const o = lane(mx, mz); return P[o.k].y - 0.06; })(); g.position.y = gy;
    const half = TB.INNW + 0.5;
    // each wing runs out from the arch until just short of the lane (Quentin 12-21: the far wing stuck into the road and
    // cars kept crashing into it). The short wing is the stable block: its stalls open onto the road under an awning.
    const wingL = [-1, 1].map(s => { let L = 20;
      for (let v = -8; v <= 8; v += 1) for (let u = 1; u <= 20; u += 0.5) { /* (from 1 m out: the bent passage itself counts as drivable at the arch) */ const [x, z] = loc(mx, mz, ry, v, s * (half + u)); if (drivable(x, z)) { L = Math.min(L, u - 1.8); break; } }
      return Math.max(3, Math.floor(L * 2) / 2); });
    for (const s of [-1, 1]) {
      const L = wingL[s < 0 ? 0 : 1], cx = s * (half + L / 2);
      blk(0xece0c4, cx, 0, 0, L, 12, 16, 0, g);
      for (const yy of [4, 8]) blk(0x4a3424, cx, yy - 0.25, 8.05, L + 0.1, 0.5, 0.2, 0, g);
      for (const yy of [4, 8]) blk(0x4a3424, cx, yy - 0.25, -8.05, L + 0.1, 0.5, 0.2, 0, g);
      for (let i = 0; i < 4 && 3 + i * 4.6 < L - 1; i++) for (const yy of [1.5, 5.5, 9]) blk(0x2c3440, s * (half + 3 + i * 4.6), yy, 8.1, 1.4, 1.7, 0.15, 0, g, { emissive: 0xffb74d, emissiveIntensity: 0.15 });
    }
    blk(0xece0c4, 0, 8, 0, half * 2, 4, 16, 0, g); // the room over the arch
    if (LOOK) { // (look pass) timber framing, a stone plinth, chimneys and dormers on the inn
      for (const s of [-1, 1]) { const L = wingL[s < 0 ? 0 : 1], n = Math.max(1, Math.round(L / 3.27)), st = L / n;
        blk(0xa79f8e, s * (half + L / 2), 0, 0, L + 0.4, 0.9, 16.4, 0, g);
        for (const e of [-1, 1]) for (let i = 0; i <= n; i++) { const x = s * (half + 0.2 + i * (st - 0.4 / n)); blk(0x3e2c1e, x, 0.9, e * 8.07, 0.3, 11.1, 0.2, 0, g);
          if (i < n && i % 2 === 0) for (const yy of [4.2, 8.2]) { const b = blk(0x3e2c1e, x + s * st / 2, yy, e * 8.08, 0.18, 4.2, 0.12, 0, g); b.rotation.z = s * 0.66; } }
        for (const e of [-1, 1]) blk(0x3e2c1e, s * (half + L + 0.07), 0.9, e * 4, 0.2, 11.1, 0.3, 0, g);
        if (L > 17) { blk(0xa08f7c, s * (half + 16), 12, -2, 1.6, 9, 1.4, 0, g); blk(0x8f8070, s * (half + 16), 21, -2, 1.9, 0.4, 1.7, 0, g); }
        for (const xx of [6, 12]) { if (xx > L - 2) continue; const dx = s * (half + xx); blk(0xece0c4, dx, 12.4, 6.2, 2.4, 2.2, 3, 0, g); put(prism, 0x6b4a3a, dx, 14.6, 6.2, 3, 1.6, 3.4, 0, g); blk(0x3a4a5c, dx, 12.9, 7.75, 1.2, 1.2, 0.08, 0, g); }
      }
    }
    { const a = -(half + wingL[0]) - 1, b = half + wingL[1] + 1; put(prism, 0x6b4a3a, (a + b) / 2, 12, 0, 18, 7, b - a, Math.PI / 2, g); } // ridge along the building
    // the stable block's end wall: three stalls with half doors, a hay rack over each, lanterns, and a deep awning
    // over the road edge on brackets from the wall (nothing stands in the road: the horses there run off as you come)
    if (wingL[1] < 12) {
      const ex = half + wingL[1];
      for (const sz of [-5, 0, 5]) {
        blk(0x221a14, ex + 0.03, 0, sz, 0.1, 3.6, 3.6, 0, g); // the dark stall opening
        blk(0x6d4426, ex + 0.12, 0, sz, 0.14, 1.7, 3.4, 0, g); blk(0x4a2e1a, ex + 0.2, 0.75, sz, 0.08, 0.12, 3.4, 0, g); // the half door
        const d2 = blk(0x4a2e1a, ex + 0.2, 0.1, sz, 0.08, 1.5, 0.12, 0, g); d2.rotation.x = 1.1; // its brace
        blk(0x5a3a22, ex + 0.3, 3.9, sz, 0.5, 0.2, 3.2, 0, g); blk(0xe0bd62, ex + 0.45, 4.1, sz, 0.5, 0.55, 2.9, 0, g); // the hay rack
        blk(0x3e2c1e, ex + 0.08, 0, sz + 1.9, 0.22, 4.0, 0.22, 0, g); blk(0x3e2c1e, ex + 0.08, 0, sz - 1.9, 0.22, 4.0, 0.22, 0, g);
      }
      const AW = 6.5, ay = 6.2, aw = new T.Group(); aw.position.set(ex, ay, 0); aw.rotation.z = -0.22; g.add(aw);
      blk(0x7a4f32, AW / 2, 0, 0, AW, 0.18, 17.2, 0, aw); // the planked lean-to roof
      for (let i = 0; i < 9; i++) blk(0x8e3b2a, AW / 2, 0.18, -7.6 + i * 1.9, AW + 0.2, 0.12, 1.0, 0, aw); // tile courses
      blk(0x4a2e1a, AW, -0.35, 0, 0.25, 0.5, 17.4, 0, aw); // the fascia
      for (const sz of [-7.5, -2.5, 2.5, 7.5]) { const br = blk(0x3e2c1e, 1.2, -2.4, sz, 0.22, 3.2, 0.22, 0, aw); br.rotation.z = -0.85; } // brackets
      for (const sz of [-2.5, 2.5]) { put(cyl6, 0x2b2b2b, ex + 0.5, 5.2, sz, 0.05, 0.5, 0.05, 0, g); put(new T.SphereGeometry(0.32, 8, 6), 0xffcc66, ex + 0.5, 4.8, sz, 1, 1.3, 1, 0, g, { emissive: 0xffaa33, emissiveIntensity: 1.1 }); }
      const sb = new T.Mesh(new T.PlaneGeometry(2.6, 1.1), new T.MeshBasicMaterial({ map: signTexture(['STABLES'], '#3a2a1e', '#f5e6b0'), side: T.DoubleSide }));
      sb.position.set(ex + 0.12, 4.9, 0); sb.rotation.y = Math.PI / 2; g.add(sb);
    }
    blk(0x3a2a1e, 0, 0.02, 0, half * 2, 0.05, 16, 0, g); // the dark passage floor
    const sign = new T.Mesh(new T.PlaneGeometry(9, 4), new T.MeshBasicMaterial({ map: signTexture(['THE', 'THISTLE INN'], '#2e4a2a', '#f5e6b0'), side: T.DoubleSide }));
    sign.position.set(0, 9.8, 8.3); g.add(sign);
    TB.innFrame = { x: mx, z: mz, y: gy, ry, half, wing: wingL };
    // the carriage doors (smashable) at the way in, the end the lane comes from
    const doors = new T.Group(); doors.userData.dynamic = true; g.add(doors); doors.position.set(0, 0, -8.4);
    for (const s of [-1, 1]) {
      const leaf = new T.Group(); leaf.position.set(s * half, 0, 0); doors.add(leaf);
      blk(0x6d4426, -s * half / 2, 0, 0, half - 0.1, 7.4, 0.5, 0, leaf);
      for (const yy of [1.2, 3.6, 6]) blk(0x2b2b2b, -s * half / 2, yy, -0.3, half - 0.4, 0.35, 0.1, 0, leaf, { metalness: 0.6, roughness: 0.4 });
    }
    // the door is "ahead" of the shortcut's start: point the doors at the way in
    const enter = new T.Vector3(C[0][0], 0, C[0][1]).sub(new T.Vector3(mx, 0, mz));
    if (enter.x * Math.sin(ry) + enter.z * Math.cos(ry) > 0) doors.position.z = 8.4;
    TB.doors = doors;
    // the yard wall along the inside of the bend, and walls lining the shortcut out in the open
    for (const pts of [C]) {
      const cv = new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z))), sp = cv.getSpacedPoints(60);
      for (let i = 0; i < sp.length - 1; i++) {
        const p = sp[i], q = sp[i + 1], ang = Math.atan2(q.x - p.x, q.z - p.z), nx = Math.cos(ang), nz = -Math.sin(ang);
        for (const s of [-1, 1]) {
          const x = (p.x + q.x) / 2 + nx * s * (TB.INNW + 0.8), z = (p.z + q.z) / 2 + nz * s * (TB.INNW + 0.8);
          if (Math.hypot(x - mx, z - mz) < 22) continue; // the inn itself
          { const ex = x - mx, ez = z - mz, lx = ex * Math.cos(ry) - ez * Math.sin(ry), lz = ex * Math.sin(ry) + ez * Math.cos(ry);
            if (lx > half - 1 && lx < half + wingL[1] + 16 && Math.abs(lz) < 16) continue; } // (keep the stable stalls open to the road)
          const o = lane(x, z); if (Math.abs(o.lat) < o.lim + 0.5) continue;
          blk(0x9a9080, x, P[o.k].y - 0.06, z, 1.2, 1.6, p.distanceTo(q) + 0.3, ang);
          if (i % 6 === 0) { put(cyl6, 0x3b3026, x, P[o.k].y + 2, z, 0.18, 4, 0.18); const l = put(new T.SphereGeometry(0.45, 8, 6), 0xffcc66, x, P[o.k].y + 4.1, z, 1, 1, 1, 0, undefined, { emissive: 0xffaa33, emissiveIntensity: 1.2 }); void l; }
        }
      }
    }
    placed.push([mx, mz, 30]);
    // hay carts in the inn yard
    for (const s of [-1, 1]) { const [x, z] = loc(mx, mz, ry, 18, s * 24); if (!drivable(x, z, 4)) { blk(0x8a6a48, x, P[lane(x, z).k].y, z, 3, 1.6, 6, ry); blk(0xe6c36a, x, P[lane(x, z).k].y + 1.6, z, 2.8, 1.6, 5.6, ry); } }
  }
  // the windmill on Windmill Hill, right beside the crest jump; its sails turn (TB.sails)
  {
    const [x, z] = TB.WINDMILL, y = (() => { const o = lane(x, z); return Math.max(P[o.k].y, thHill(x, z)) - 0.5; })();
    put(new T.CylinderGeometry(4.2, 6.5, 20, 12), 0xe9dfca, x, y + 10, z, 1, 1, 1);
    put(cone, 0x6b4a3a, x, y + 23.5, z, 5.5, 7, 5.5);
    const k = nearestOnTrack(x, z).i, face = Math.atan2(P[k].x - x, P[k].z - z);
    blk(0x5a3a22, x + Math.sin(face) * 6.3, y, z + Math.cos(face) * 6.3, 2.4, 3.8, 0.4, face);
    const sails = new T.Group(); sails.position.set(x + Math.sin(face) * 5.6, y + 19, z + Math.cos(face) * 5.6); sails.rotation.y = face; sails.userData.dynamic = true; addTo(sails);
    const hub = new T.Group(); sails.add(hub);
    for (let i = 0; i < 4; i++) { const arm = new T.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm); blk(0x5a3a22, 0, 0, 0.6, 0.6, 16, 0.4, 0, arm); blk(0xf3ead6, 1.6, 3, 0.7, 2.6, 12.5, 0.15, 0, arm); }
    TB.sails = hub; placed.push([x, z, 14]);
    // sheep in a pen behind the windmill
    for (let i = 0; i < 14; i++) { const sx = x - 30 + rnd() * 40, sz = z - 40 - rnd() * 30; if (drivable(sx, sz, 6)) continue; const sy = thHill(sx, sz); blk(0xf4f1ea, sx, sy + 0.5, sz, 1.3, 1.1, 2, rnd() * 6); blk(0x2b2b2b, sx, sy + 1, sz, 0.6, 0.6, 0.6, rnd() * 6); }
  }
  // lumberjacks and log piles down the far side of Windmill Hill (TB.jacks chop)
  TB.jacks = [];
  {
    const k0 = K(def.crestF) + Math.round(25 / SPACING), k1 = kBridge - Math.round(50 / SPACING);
    for (let k = k0, j = 0; k < k1; k += Math.round(22 / SPACING), j++) {
      const s = j % 2 ? 1 : -1, lim = s > 0 ? LIM_L[k] : LIM_R[k], p = trackPoint(k, s * (lim + 6)), ry = Math.atan2(TAN[k].x, TAN[k].z);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) { const m = put(cyl, 0x8a5a32, 0, 0, 0, 0.7, 7, 0.7); m.rotation.set(0, 0, Math.PI / 2); m.rotation.order = 'YZX'; m.rotation.y = ry;
        const off = (c - (3 - r) / 2) * 1.45; m.position.set(p.x + NRM[k].x * s * off, p.y + 0.7 + r * 1.25, p.z + NRM[k].z * s * off); }
      if (j % 2 === 0) {
        const jg = new T.Group(); const q = trackPoint(k + 6, s * (lim + 3.5)); jg.position.set(q.x, q.y, q.z); jg.rotation.y = ry + Math.PI / 2 * s; jg.userData.dynamic = true; addTo(jg);
        blk(0x2b2b2b, 0, 0, 0, 0.9, 1.1, 0.6, 0, jg); blk(0xc62828, 0, 1.1, 0, 1.1, 1.3, 0.7, 0, jg); blk(0xe0b48a, 0, 2.4, 0, 0.65, 0.65, 0.65, 0, jg);
        const axe = new T.Group(); axe.position.set(0.6, 1.9, 0); jg.add(axe); blk(0x6b4a2a, 0, 0, 0.4, 0.15, 1.6, 0.15, 0, axe); blk(0x9e9e9e, 0, 1.4, 0.55, 0.15, 0.35, 0.6, 0, axe, { metalness: 0.7 });
        TB.jacks.push({ axe, ph: j });
      }
    }
  }
  // the Big Bridge: a stone deck with parapets and two big arches over the gorge
  {
    const [k0, k1] = TB.bridgeK, kk = []; for (let k = k0; k !== k1; k = (k + 1) % N) kk.push(k);
    for (let i = 0; i < kk.length - 1; i += 2) {
      const k = kk[i], q = kk[Math.min(kk.length - 1, i + 2)], ry = Math.atan2(TAN[k].x, TAN[k].z), len = Math.hypot(P[q].x - P[k].x, P[q].z - P[k].z) + 0.2;
      const cx = (P[k].x + P[q].x) / 2, cz = (P[k].z + P[q].z) / 2, cy = (P[k].y + P[q].y) / 2;
      put(boxGeo, 0xa39a8a, cx, cy - 1.2, cz, (TB.BRIDGE.deck + 1.6) * 2, 2.4, len, ry);
      for (const s of [-1, 1]) blk(0xb3a993, cx + NRM[k].x * s * (TB.BRIDGE.deck + 0.9), cy, cz + NRM[k].z * s * (TB.BRIDGE.deck + 0.9), 1.4, 1.3, len, ry);
    }
    const km = kBridge, ry = Math.atan2(TAN[km].x, TAN[km].z), y0 = P[km].y;
    for (const s of [-1, 1]) { // the piers at the gorge edges and an arch between them
      const p = trackPoint(km + s * Math.round(TB.GORGE * 1.15 / SPACING), 0);
      put(boxGeo, 0x968c7c, p.x, (p.y - 16) / 2 + 0.0 - 1, p.z, (TB.BRIDGE.deck + 1.6) * 2, p.y + 16, 6, ry);
    }
    if (!LOOK) for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) { const p = trackPoint(km + Math.round(i * 5 / SPACING), s * (TB.BRIDGE.deck + 1.6 + 1)); put(cyl6, 0x968c7c, p.x, p.y - 9, p.z, 1.1, 16, 1.1); }
    if (LOOK) { // (look pass) a proper stone arch across the gorge: arched spandrel walls both sides, a ring of voussoirs, cutwaters
      const R = TB.GORGE * 1.1, L = TB.GORGE * 2.3 + 6, top = -2.3, cy = top - R - 0.6, bot = -18;
      const sh = new T.Shape(); sh.moveTo(-L / 2, bot); sh.lineTo(L / 2, bot); sh.lineTo(L / 2, top); sh.lineTo(-L / 2, top); sh.lineTo(-L / 2, bot);
      const hole = new T.Path(); hole.moveTo(-R, bot - 1); hole.lineTo(-R, cy); hole.absarc(0, cy, R, Math.PI, 0, true); hole.lineTo(R, bot - 1); hole.lineTo(-R, bot - 1); sh.holes.push(hole);
      const ag = new T.ExtrudeGeometry(sh, { depth: (TB.BRIDGE.deck + 1.6) * 2, bevelEnabled: false, curveSegments: 24 }); ag.translate(0, 0, -(TB.BRIDGE.deck + 1.6));
      const am = new T.Mesh(ag, mat(0x9a9080)); am.position.set(P[km].x, y0, P[km].z); am.rotation.y = ry - Math.PI / 2; am.castShadow = am.receiveShadow = true; addTo(am);
      for (let i = 0; i <= 16; i++) { const t = Math.PI * i / 16, vx = Math.cos(t) * (R + 0.7), vy = cy + Math.sin(t) * (R + 0.7);
        for (const s of [-1, 1]) { const p = trackPoint(km + Math.round(vx / SPACING), s * (TB.BRIDGE.deck + 1.7)); const v = put(boxGeo, i % 2 ? 0xa39a8a : 0x8f8676, p.x, y0 + vy, p.z, 0.4, 1.5, 1.6, ry); v.rotation.set(0, ry, 0); v.rotateX(-(t - Math.PI / 2)); } }
      for (const s of [-1, 1]) for (let i = -6; i <= 6; i += 3) { const p = trackPoint(km + Math.round(i * 4 / SPACING), s * (TB.BRIDGE.deck + 0.9)); blk(0x8f8676, p.x, p.y + 1.3, p.z, 1.7, 0.25, 1.7, ry); } // coping stones
    }
    // fence posts with rope along the gorge edges beside the bridge, so the drop is easy to see
    for (let k = km - Math.round(80 / SPACING); k < km + Math.round(80 / SPACING); k += 2) {
      for (const s of [-1, 1]) for (let lat = TB.BRIDGE.deck + 4; lat < TB.HALF + TB.FIELD; lat += 3.2) {
        const p = trackPoint(k, s * lat), rd = thRiverDist(p.x, p.z);
        if (Math.abs(rd - TB.GORGE - 2) < 1.6 && (k % 6 === 0)) blk(0xe8e2d0, p.x, P[k].y - 0.06, p.z, 0.3, 1.2, 0.3);
      }
    }
  }
  // farmsteads, hay bales and lots of trees out in the country, never on the drivable fields
  {
    const X0 = -400, X1 = 800, Z0 = -700, Z1 = 500;
    for (let n = 0, made = 0; n < 400 && made < 34; n++) {
      const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0);
      if (thTownD(x, z) < TW.r + 30 || thRiverDist(x, z) < TB.GORGE + 20 || !clear(x, z, 16) || drivable(x, z, 22)) continue;
      placed.push([x, z, 16]); made++;
      const y = thHill0(x, z) * smooth01((thTownD(x, z) - TW.r - 5) / 45), ry = rnd() * 3;
      const fh = 7 + rnd() * 3, g = house(x, z, ry, 12 + rnd() * 4, 9, fh); g.position.y = y - 0.5;
      if (Math.hypot(x - TB.DRAGON[0], z - TB.DRAGON[1]) < 330 || made % 4 === 0) burnable(g, fh + 1.5, 10, 'farm');
      if (rnd() < 0.5) { const [bx, bz] = loc(x, z, ry, 0, 16); if (!drivable(bx, bz, 12)) { const b = new T.Group(); b.position.set(bx, y - 0.5, bz); b.rotation.y = ry; addTo(b); blk(0xa0392a, 0, 0, 0, 12, 8, 16, 0, b); const r = put(prism, 0x4a4a4a, 0, 8, 0, 13, 5, 17, 0, b); void r; } }
    }
    const bales = [];
    for (let n = 0; n < 900 && bales.length < 110; n++) {
      const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0);
      if (thTownD(x, z) < TW.r + 20 || thRiverDist(x, z) < TB.GORGE + 10 || !clear(x, z, 2) || drivable(x, z, 5)) continue;
      bales.push([x, thHill0(x, z) * smooth01((thTownD(x, z) - TW.r - 5) / 45), z]);
    }
    const bm = new T.InstancedMesh(cyl, mat(0xe2c26a), bales.length), m4 = new T.Matrix4(), q = new T.Quaternion();
    bales.forEach(([x, y, z], i) => { q.setFromEuler(new T.Euler(Math.PI / 2, rnd() * 3, 0, 'YXZ')); m4.compose(new T.Vector3(x, y + 1.2, z), q, new T.Vector3(1.3, 1.8, 1.3)); bm.setMatrixAt(i, m4); });
    bm.castShadow = true; addTo(bm);
    const trees = [];
    for (let n = 0; n < 9000 && trees.length < 1300; n++) {
      const x = X0 - 40 + rnd() * (X1 - X0 + 80), z = Z0 - 40 + rnd() * (Z1 - Z0 + 80);
      // woods: thicker down the far side of Windmill Hill and along the river
      const wood = (Math.hypot(x - 250, z + 560) < 120) || (thRiverDist(x, z) < 70);
      if (!wood && rnd() < 0.55) continue;
      if (thTownD(x, z) < TW.r + 14 || thRiverDist(x, z) < TB.GORGE + 4 || !clear(x, z, 3) || drivable(x, z, 6)) continue;
      if (thSegDist(x, z, TB.DRAGON[0], TB.DRAGON[1], TB.BRIDGE.x - 60, TB.BRIDGE.z) < 32) continue; // keep the dragon's perch in view from the road
      const y = thHill0(x, z) * smooth01((thTownD(x, z) - TW.r - 5) / 45);
      // the gorge sides sink below the fields
      const cut = smooth01((TB.GORGE + 8 - thRiverDist(x, z)) / 12);
      trees.push([x, y * (1 - cut) + (Math.min(y, 0) - 14) * cut, z, 0.8 + rnd() * 0.7]);
    }
    const tm = new T.InstancedMesh(LOOK ? LG.tree.conifer : cone, LOOK ? LG.vmat : mat(0x2f6b2e), trees.length), trm = new T.InstancedMesh(cyl6, mat(0x5a3d26), LOOK ? 0 : trees.length), cc = new T.Color();
    trees.forEach(([x, y, z, s], i) => {
      m4.compose(new T.Vector3(x, y + 2 * s + 5 * s, z), new T.Quaternion(), new T.Vector3(3.4 * s, 10 * s, 3.4 * s)); tm.setMatrixAt(i, m4);
      tm.setColorAt(i, cc.setHex(LOOK ? [0xffffff, 0xe6f0d8, 0xd8e2cc, 0xf4fff0][i % 4] : [0x2f6b2e, 0x3c7d34, 0x285d28, 0x4b8a3a][i % 4]));
      if (!LOOK) { m4.compose(new T.Vector3(x, y + 1.2 * s, z), new T.Quaternion(), new T.Vector3(0.45 * s, 2.4 * s, 0.45 * s)); trm.setMatrixAt(i, m4); }
    });
    tm.castShadow = trm.castShadow = true; addTo(tm); addTo(trm);
    tm.userData.dynamic = true; tm.frustumCulled = false; // (kept whole: the story burns some of them)
    TB.treeSets = [{ im: tm, pts: trees.map(t => [t[0], t[2]]) }];
  }

  // ---- tree lines just beyond the hedges, so the lanes feel like proper country lanes ----
  {
    const tl = [];
    for (let k = 0; k < N; k += Math.round(9 / SPACING)) {
      if (IN_TOWN[k]) continue;
      for (const s of [-1, 1]) {
        if (rnd() < 0.35) continue;
        const lim = s > 0 ? LIM_L[k] : LIM_R[k], p = trackPoint(k, s * (lim + 6 + rnd() * 8));
        if (thTownD(p.x, p.z) < TW.r + 14 || thRiverDist(p.x, p.z) < TB.GORGE + 4 || drivable(p.x, p.z, 4) || !clear(p.x, p.z, 3)) continue;
        if (thSegDist(p.x, p.z, TB.DRAGON[0], TB.DRAGON[1], TB.BRIDGE.x - 60, TB.BRIDGE.z) < 32) continue;
        const y = (() => { const cut = smooth01((TB.GORGE + 8 - thRiverDist(p.x, p.z)) / 12); return P[k].y * (1 - cut) - 14 * cut; })();
        tl.push([p.x, y, p.z, 0.9 + rnd() * 0.5, rnd()]);
      }
    }
    const crown = new T.InstancedMesh(LOOK ? LG.tree.oak : new T.SphereGeometry(1, 9, 7), LOOK ? LG.vmat : mat(0x3d7a32), tl.length), trunk = new T.InstancedMesh(cyl6, mat(0x5a3d26), LOOK ? 0 : tl.length), m4 = new T.Matrix4(), cc = new T.Color();
    tl.forEach(([x, y, z, s, r], i) => {
      m4.compose(new T.Vector3(x, y + 7 * s, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), r * 6.283), new T.Vector3(4.2 * s, 4.6 * s, 4.2 * s)); crown.setMatrixAt(i, m4);
      crown.setColorAt(i, cc.setHex(LOOK ? [0xffffff, 0xf0f8e0, 0xe4f0d0, 0xd8e6c8][Math.floor(r * 4)] : [0x3d7a32, 0x4f8a35, 0x5d9a3c, 0x356b2b][Math.floor(r * 4)]));
      if (!LOOK) { m4.compose(new T.Vector3(x, y + 2 * s, z), new T.Quaternion(), new T.Vector3(0.5 * s, 4 * s, 0.5 * s)); trunk.setMatrixAt(i, m4); }
    });
    crown.castShadow = trunk.castShadow = true; addTo(crown); addTo(trunk);
    crown.userData.dynamic = true; crown.frustumCulled = false;
    TB.treeSets.push({ im: crown, pts: tl.map(t => [t[0], t[2]]) });
  }
  // ---- things to smash (src/28-thistle.js): hay bales out in the fields, log stacks on Windmill Hill,
  // barrels, crates and pumpkin carts on the courtyard cobbles. They never block you: they burst. ----
  {
    const KINDS = {
      hay:    { geo: cyl, col: 0xe2c26a, sc: [1.3, 1.7, 1.3], rx: Math.PI / 2, y: 1.3, burst: [0xf2d27a, 0xc9a24a], slow: 0.95 },
      logs:   { geo: cyl, col: 0x8a5a32, sc: [0.6, 6, 0.6], rx: Math.PI / 2, y: 0.6, burst: [0x8d5a32, 0xd7b98a], slow: 0.9 },
      barrel: { geo: cyl, col: 0x7a4a26, sc: [0.75, 1.5, 0.75], rx: 0, y: 0.75, burst: [0x7a4a26, 0x3b2a1e], slow: 0.96 },
      crate:  { geo: boxGeo, col: 0xb98a52, sc: [1.4, 1.4, 1.4], rx: 0, y: 0.7, burst: [0xb98a52, 0xe3c48f], slow: 0.96 },
      pumpkin:{ geo: new T.SphereGeometry(1, 10, 7), col: 0xf08a1e, sc: [0.9, 0.7, 0.9], rx: 0, y: 0.6, burst: [0xf08a1e, 0xffc46b], slow: 0.97 },
    };
    const items = [], add = (kind, x, y, z, ry) => { if (!clear(x, z, 1.2)) return; placed.push([x, z, 1.2]); items.push({ kind, x, y, z, ry }); };
    // hay bales in little groups out in the fields, both sides, every 70 m or so
    for (let k = 0, j = 0; k < N; k += Math.round(70 / SPACING), j++) {
      if (IN_TOWN[k] || Math.abs(sdK(k, kBridge)) < 60) continue;
      const s = j % 2 ? 1 : -1, lim = s > 0 ? LIM_L[k] : LIM_R[k]; if (lim < 20) continue;
      const lat = s * (TB.HALF + 6 + rnd() * (lim - TB.HALF - 12)), n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) { const p = trackPoint(k + Math.round((i - n / 2) * 3 / SPACING), lat + (rnd() - 0.5) * 3); add(Math.abs(sdK(k, K(def.crestF))) < 260 && rnd() < 0.5 ? 'logs' : 'hay', p.x, p.y, p.z, Math.atan2(TAN[k].x, TAN[k].z) + (rnd() - 0.5) * 0.6); }
    }
    // barrels, crates and pumpkins dotted round the courtyard cobbles (off the lane)
    for (let n = 0; n < 110; n++) {
      const a = rnd() * 6.283, r = TB.ISLE + 6 + rnd() * (TB.CY - TB.ISLE - 10), x = TW.x + Math.cos(a) * r, z = TW.z + Math.sin(a) * r;
      if (nearLane(x, z, 2) || thInStand(x, z, 3) || thOnGRoad(x, z, 1)) continue;
      const kind = ['barrel', 'crate', 'pumpkin'][n % 3];
      for (let i = 0; i < 3; i++) add(kind, x + (rnd() - 0.5) * 4, 0, z + (rnd() - 0.5) * 4, rnd() * 3);
    }
    TB.smash = [];
    for (const [kind, K2] of Object.entries(KINDS)) {
      const list = items.filter(o => o.kind === kind); if (!list.length) continue;
      const im = new T.InstancedMesh(LOOK ? LG.smash[kind] : K2.geo, LOOK ? LG.vmat : mat(K2.col), list.length); im.userData.dynamic = true; im.castShadow = true; addTo(im);
      list.forEach((o, i) => { o.im = im; o.i = i; o.K = K2; o.alive = true; o.t = 0; TB.smash.push(o); });
    }
    TB.smashKinds = KINDS;
    if (typeof thSmashPose === 'function') for (const o of TB.smash) thSmashPose(o);
  }
  // ---- the townsfolk: one instanced crowd, moved by src/28-thistle.js (they jump and wave as cars go by) ----
  {
    const body = new T.InstancedMesh(LOOK ? LG.body : boxGeo, LOOK ? thVMat() : new T.MeshStandardMaterial({ roughness: 0.8 }), crowd.length);
    const head = new T.InstancedMesh(LOOK ? LG.head : boxGeo, LOOK ? LG.vmat : mat(0xe0b48a), crowd.length);
    const CLOTH = [0xc8371e, 0x2f6db5, 0x2f8a3e, 0x8f4fd0, 0xe08a1e, 0x6b4a2a, 0xf0e6d0, 0x1f3b5a];
    const cc = new T.Color();
    crowd.forEach((c, i) => body.setColorAt(i, cc.setHex(CLOTH[i % CLOTH.length])));
    body.userData.dynamic = head.userData.dynamic = true; body.castShadow = true; head.castShadow = !LOOK;
    body.frustumCulled = head.frustumCulled = false;
    addTo(body); addTo(head);
    TB.crowd = { list: crowd.map(([x, z, face, y0]) => ({ x, z, face, y0: y0 || 0, ph: rnd() * 6, cheer: 0 })), body, head };
  }
  // ================= the lap-by-lap story (Quentin, 12-18): cheering crowds, then fires in the town, then the
  // army marches out across the lanes and a dragon lands on the gorge's edge breathing fire across the road,
  // then burnt trees and houses, the army running away, the portcullis closing and an empty, damaged square.
  // Built here, hidden; src/28-thistle.js plays it. =================
  const terrainY = (x, z) => {
    const o = nearestOnTrack(x, z), k = o.i, lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z, lim = lat > 0 ? LIM_L[k] : LIM_R[k], td = thTownD(x, z);
    let y = td < TW.r + 5 ? 0 : P[k].y - 0.2 + (thHill0(x, z) * smooth01((td - TW.r - 5) / 45) - P[k].y + 0.2) * smooth01((o.d - lim - 3) / 40);
    const cut = smooth01((TB.GORGE + 8 - thRiverDist(x, z)) / 12); if (cut > 0) y = y * (1 - cut) + (Math.min(y, 0) - 14) * cut;
    return y;
  };
  TB.terrainY = terrainY;
  // the army: soldiers in red tabards with shields and spears (one instanced set per part)
  {
    const n = 26, mk = (geo, c) => { const im = new T.InstancedMesh(geo, typeof c === 'number' ? mat(c) : c, n); im.userData.dynamic = true; im.frustumCulled = false; im.castShadow = true; im.visible = false; addTo(im); return im; };
    const AG = LOOK ? LG.army : null, av = LOOK ? LG.vmat : null;
    TB.army = {
      n, legs: mk(AG ? AG.legs : boxGeo, av || 0x2b2b2b), body: mk(AG ? AG.body : boxGeo, av || 0xb71c1c), head: mk(AG ? AG.head : new T.SphereGeometry(1, 8, 6), av || 0x9e9e9e), shield: mk(AG ? AG.shield : cyl, av || 0x1e4fa0), spear: mk(AG ? AG.spear : cyl6, av || 0x6b4a2a),
      men: Array.from({ length: n }, (_, i) => ({ i, x: 0, z: 0, y: 0, h: 0, s: 0, down: 0, flee: 0, vx: 0, vz: 0, gone: false, ph: rnd() * 6 })),
    };
    // its way out: along the inside edge of the road from just past the start line to the North Gate, where the
    // chase camera sees it (Quentin 12-19: "when you start, the armies in the square start heading out")
    if (!TB.ARMY_OUT0) TB.ARMY_OUT0 = TB.ARMY_OUT.slice();
    { const out = [], kN = nearestOnTrack(-30, -75).i, ins = k => -Math.sign((P[k].x - TW.x) * NRM[k].x + (P[k].z - TW.z) * NRM[k].z) || 1;
      for (let k = Math.round(15 / SPACING); k <= kN; k += Math.round(25 / SPACING)) { const lat = ins(k) * (TB.HALF - 2.5); out.push([P[k].x + NRM[k].x * lat, P[k].z + NRM[k].z * lat]); }
      TB.ARMY_OUT = out.concat(TB.ARMY_OUT0); }
    // the march loop's length
    const A = TB.ARMY; let L = 0; for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } TB.army.loopLen = L;
  }
  // the dragon: a big red one, built from simple shapes so it reads from the chase camera
  {
    const D = new T.Group(); D.visible = false; D.userData.dynamic = true; D.scale.setScalar(1.5); addTo(D);
    const red = mat(0x9a1c1c), dark = mat(0x5c0f0f), belly = mat(0xd9a441), horn = mat(0xeee6cf), wingM = new T.MeshStandardMaterial({ color: 0x6e1414, roughness: 0.8, side: T.DoubleSide });
    const m = (geo, mt, x, y, z, sx, sy, sz, parent = D) => { const o = new T.Mesh(geo, mt); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; };
    const sph = new T.SphereGeometry(1, 12, 9);
    m(sph, red, 0, 7, 0, 4.2, 3.6, 8); m(sph, belly, 0, 6, 1, 3.2, 2.8, 6.6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m(boxGeo, dark, sx * 2.8, 2.6, sz * 4, 1.4, 5.2, 1.6); // legs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m(cone, horn, sx * 2.8, 0.3, sz * 4 + 0.9, 0.35, 0.8, 0.35).rotation.x = Math.PI / 2; // claws
    // neck and head (the head group aims the fire)
    const neck = new T.Group(); neck.position.set(0, 9, 6); D.add(neck);
    for (let i = 0; i < 4; i++) m(sph, red, 0, 1.4 * i, 1.2 * i, 1.9 - i * 0.15, 1.9 - i * 0.15, 2.0, neck);
    const head = new T.Group(); head.position.set(0, 6, 5); neck.add(head);
    m(boxGeo, red, 0, 0, 1.5, 2.8, 2.2, 4.4, head); m(boxGeo, dark, 0, -1.1, 2.4, 2.4, 0.8, 3.6, head); // head and jaw
    for (const sx of [-1, 1]) { m(cone, horn, sx * 1, 1.7, -0.6, 0.35, 2.4, 0.35, head).rotation.x = -0.7; const e = new T.Mesh(sph, new T.MeshBasicMaterial({ color: 0xffd54a })); e.position.set(sx * 1.2, 0.6, 2.7); e.scale.setScalar(0.35); head.add(e); }
    const glow = new T.Mesh(sph, new T.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); glow.position.set(0, -0.3, 3.9); glow.scale.setScalar(0.01); head.add(glow);
    // tail
    const tail = new T.Group(); tail.position.set(0, 6.5, -7); D.add(tail);
    let tp = tail; const tails = [];
    for (let i = 0; i < 6; i++) { const seg = new T.Group(); seg.position.set(0, 0, i ? -2.6 : 0); tp.add(seg); m(sph, red, 0, 0, -1.3, 1.6 - i * 0.22, 1.4 - i * 0.2, 1.8, seg); tails.push(seg); tp = seg; }
    m(cone, dark, 0, 0, -2.4, 1, 2, 0.4, tp).rotation.x = -Math.PI / 2;
    // spines along the back
    for (let i = 0; i < 6; i++) m(cone, dark, 0, 10.4 - Math.abs(i - 2) * 0.3, 4 - i * 2, 0.6, 1.6, 0.6);
    // wings: two big membranes on hinges
    const wings = [];
    for (const sx of [-1, 1]) {
      const hinge = new T.Group(); hinge.position.set(sx * 3, 9.5, 1.5); D.add(hinge);
      const shape = new T.Shape(); shape.moveTo(0, 0); shape.lineTo(sx * 20, 6); shape.lineTo(sx * 22, -2); shape.lineTo(sx * 16, -6); shape.lineTo(sx * 9, -4); shape.lineTo(sx * 4, -7); shape.lineTo(0, -3);
      const w = new T.Mesh(new T.ShapeGeometry(shape), wingM); w.rotation.x = -Math.PI / 2; w.castShadow = true; hinge.add(w);
      m(cyl6, dark, sx * 10, 0, -3, 0.35, 21, 0.35, hinge).rotation.set(0, 0, Math.PI / 2 - sx * 0.3);
      wings.push({ hinge, sx });
    }
    // the fire breath: two cones (outer orange, inner yellow) pointing out of the mouth, scaled to the target
    const breath = new T.Group(); breath.visible = false; breath.userData.dynamic = true; addTo(breath);
    const bo = new T.Mesh(new T.ConeGeometry(1, 1, 14, 1, true), new T.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    const bi = new T.Mesh(new T.ConeGeometry(1, 1, 12, 1, true), new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    for (const c of [bo, bi]) { c.geometry.translate(0, -0.5, 0); c.rotation.x = -Math.PI / 2; breath.add(c); } // apex at the mouth, opening along +z
    // it sits on the inside half of the road (drive round it on the outside), facing the oncoming cars
    const kB = nearestOnTrack(TB.DRAGON_SQ[0], TB.DRAGON_SQ[1]).i, ins = -Math.sign((P[kB].x - TW.x) * NRM[kB].x + (P[kB].z - TW.z) * NRM[kB].z) || 1;
    const dx = P[kB].x + NRM[kB].x * ins * 5, dz = P[kB].z + NRM[kB].z * ins * 5, kF = (kB - Math.round(50 / SPACING) + N) % N;
    TB.dragon = { g: D, neck, head, glow, tails, wings, breath, bo, bi, x: dx, z: dz, y: 0.1, face: Math.atan2(P[kF].x - dx, P[kF].z - dz), k: kB, ins };
    // where the breath sweeps: the road in front of it, towards the cars coming at it (lane samples kA..kC)
    TB.dragon.kA = (kB - Math.round(110 / SPACING) + N) % N; TB.dragon.kC = (kB - Math.round(25 / SPACING) + N) % N;
    TB.dragon.path = new T.CatmullRomCurve3(TB.DRAGON_FLY.map(([x, y, z]) => new T.Vector3(x, y, z)), false, 'centripetal');
    void kBridge;
  }
  // a portcullis in each gatehouse, hanging up inside the arch until the last lap
  TB.ports = [];
  for (const g of TB.gates || []) {
    const a = g.ang, wr = TW.r + 3, x = TW.x + Math.cos(a) * wr, z = TW.z + Math.sin(a) * wr, W = (TB.HALF + 5.5) * 2;
    const pg = new T.Group(); pg.position.set(x, 0, z); pg.rotation.y = -a; pg.userData.dynamic = true; pg.visible = false; addTo(pg);
    const bars = new T.Group(); pg.add(bars);
    const iron = mat(0x2b2622, { metalness: 0.5, roughness: 0.6 });
    for (let i = -6; i <= 6; i++) { const b = new T.Mesh(boxGeo, iron); b.position.set(0, -7, i * W / 13); b.scale.set(0.5, 14, 0.5); bars.add(b); const t = new T.Mesh(cone4, iron); t.position.set(0, -14.6, i * W / 13); t.scale.set(0.5, 1.2, 0.5); t.rotation.x = Math.PI; bars.add(t); }
    for (let j = 0; j < 4; j++) { const b = new T.Mesh(boxGeo, iron); b.position.set(0, -2 - j * 3.6, 0); b.scale.set(0.45, 0.45, W); bars.add(b); }
    bars.position.y = 22 + 13; // fully up: hidden in the gatehouse
    TB.ports.push({ g: pg, bars, gate: g, east: Math.cos(a) > 0.3 });
  }
  // the wrecked courtyard (last lap): rubble, scorch marks, overturned carts, small fires; the crowd has gone
  {
    const W2 = new T.Group(); W2.visible = false; W2.userData.dynamic = true; addTo(W2);
    const scorch = new T.MeshBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.55, depthWrite: false });
    const rub = [mat(0x8f8676), mat(0x6f665a), mat(0x4a3424)], fires = [];
    for (let n = 0; n < 34; n++) {
      const a = rnd() * 6.283, r = TB.ISLE + 8 + rnd() * (TB.CY - TB.ISLE - 14), x = TW.x + Math.cos(a) * r, z = TW.z + Math.sin(a) * r;
      if (nearLane(x, z, 1)) continue;
      const sc = new T.Mesh(new T.CircleGeometry(4 + rnd() * 5, 14), scorch); sc.rotation.x = -Math.PI / 2; sc.position.set(x, 0.06, z); W2.add(sc);
      for (let i = 0; i < 5; i++) { const b = new T.Mesh(boxGeo, rub[i % 3]); b.position.set(x + (rnd() - 0.5) * 6, 0.4, z + (rnd() - 0.5) * 6); b.scale.set(1 + rnd() * 2, 0.6 + rnd() * 1.2, 1 + rnd() * 2); b.rotation.set(rnd(), rnd() * 3, rnd()); b.castShadow = true; W2.add(b); }
      if (n % 3 === 0) { const f = new T.Mesh(cone, flameMat[n % 2]); f.position.set(x, 1.5, z); f.scale.set(1.2, 3, 1.2); f.userData.ph = rnd() * 6; W2.add(f); fires.push(f); }
    }
    // an overturned cart by each gate
    for (const g of TB.gates || []) { const a = g.ang, x = TW.x + Math.cos(a) * 170, z = TW.z + Math.sin(a) * 170; for (const s of [-1, 1]) { const cx = x - Math.sin(a) * s * 24, cz = z + Math.cos(a) * s * 24; const c = new T.Mesh(boxGeo, rub[2]); c.position.set(cx, 1, cz); c.scale.set(3, 1.6, 5.4); c.rotation.set(0, a, 1.3); c.castShadow = true; W2.add(c); } }
    TB.wreck = { g: W2, fires };
  }
  // smoke: a small pool of soft grey puffs that rise from whatever's burning near the camera
  {
    const S = new T.Group(); S.userData.dynamic = true; addTo(S);
    const sm = new T.MeshBasicMaterial({ color: 0x4a4644, transparent: true, opacity: 0.35, depthWrite: false });
    const geo = new T.SphereGeometry(1, 8, 6), puffs = [];
    for (let i = 0; i < 70; i++) { const p = new T.Mesh(geo, sm.clone()); p.visible = false; S.add(p); puffs.push({ m: p, t: 0, life: 1, vy: 0 }); }
    TB.smoke = puffs;
  }
  // the garden road's place on the lap (src/28-thistle.js counts a car on it as moving along the lane between these)
  {
    const G = TB.GROAD, gp = (u, v) => [G.a[0] + G.ux * u + G.px * v, G.a[1] + G.uz * u + G.pz * v];
    G.kA = nearestOnTrack(G.a[0], G.a[1]).i; G.kB = nearestOnTrack(G.b[0], G.b[1]).i;
    G.kIn = nearestOnTrack(...gp(G.sIn, 0)).i; G.kOut = nearestOnTrack(...gp(G.sOut, 0)).i;
    const k = G.kA, dx = P[k].x - TW.x, dz = P[k].z - TW.z; TB.outSide = Math.sign(dx * NRM[k].x + dz * NRM[k].z) || -1; // which side of the lane is away from the garden
  }
  // boost pads on the lane round the courtyard (the long way round, made quick): road-wide strips that follow
  // the lane (12-19, 03-b-boost-strip.js)
  {
    TB.pads = [];
    for (const [px, pz] of TB.PADS) {
      const k = nearestOnTrack(px, pz).i, len = 22, n = Math.round(len / SPACING), k0 = ((k - Math.round(n / 2)) % N + N) % N;
      const m = boostStrip({ k0, n, half: ROAD_W - 0.5 }); addTo(m);
      TB.pads.push({ k0, len: n, lat: 0, w: ROAD_W + 0.6, m });
    }
  }
  if (typeof thistleBuilt === 'function') thistleBuilt(def);
  themeTick = (dt, t) => { if (typeof thistleTick === 'function') thistleTick(dt, t); };
};
