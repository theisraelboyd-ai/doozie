// ---------- Theme kit: Tsunami Beach ----------
// The friendliest track in the game, right up until it isn't. This file dresses the lap: a sunny
// bay, sand, beach huts, a lifeguard tower, an ice-cream van, palm trees, boats, seagulls, the
// cliff road and the lighthouse. Everything the wave will need later (sea level, gulls, boats,
// the bay floor) is kept in BEACH so the wave event can move it.
//   The land is one height-mapped mesh worked out from the road: the sea side of the loop drops to
//   a shallow bay off the beach and a sheer drop off the cliffs; the land side follows the road
//   heights, so the ground climbs from the beach up to the cliff top.
const BEACH = {
  seaY: -2.6,        // normal sea level (the road on the promenade is at 0)
  bayFloor: -4.3,    // the shallow bay floor, just under the water
  water: null, gulls: [], boats: [], balls: [], beam: null, groundH: null, looseHuts: [],
  cut: null,         // the seabed shortcut: a straight line across the sand (see below)
};
// the colours of the set (one place, so the look can be tuned without hunting through the props)
const BEACH_LOOK = {
  zenith: 0x2f8fe8, upper: 0x6cbcf6, horizon: 0xd3ecf6, horizonSimple: 0xbfe4f7,
  shallow: 0x5fe0d2, mid: 0x1fb6cf, deep: 0x13679e, foam: 0xffffff,
  sandDry: 0xf7d690, sandWet: 0xcfa462, murk: 0x3f9f93, grass: 0x6aae4c, rock: 0xd8c4a0, rockDark: 0xae9474, // (12-21: paler chalky sandstone, like the cliffs in the sky) deepFloor: 0x8a7a58,
};
// the sky: a big dome that follows the camera, with a soft sun glow, and a ring of puffy clouds
function beachSky() {
  const L = BEACH_LOOK, R = 900, geo = new T.SphereGeometry(R, 32, 16), col = [], p = geo.attributes.position;
  const zen = new T.Color(L.zenith), up = new T.Color(L.upper), hor = new T.Color(L.horizon), c = new T.Color();
  const sunDir = SUN_OFF.clone().normalize(), v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    const y = Math.max(0, v.y);
    c.copy(hor).lerp(up, smooth01(y / 0.22)).lerp(zen, smooth01((y - 0.2) / 0.6));
    const glow = Math.pow(Math.max(0, v.dot(sunDir)), 24); c.lerp(new T.Color(0xfff6dc), glow * 0.8);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const dome = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
  // reflections (Fancy) come from this same sky, so shiny things and the sea at a low angle pick up the
  // pale horizon instead of the default grey studio sky. Built once per track build.
  if (!BEACH.env) {
    const es = new T.Scene(), eg = geo.clone(), ec = eg.attributes.color, ep = eg.attributes.position, sea = new T.Color(0x3f8f9a);
    for (let i = 0; i < ep.count; i++) if (ep.getY(i) < 0) { const k = smooth01((-ep.getY(i) / R - 0.12) / 0.4) * 0.8; ec.setXYZ(i, ec.getX(i) + (sea.r - ec.getX(i)) * k, ec.getY(i) + (sea.g - ec.getY(i)) * k, ec.getZ(i) + (sea.b - ec.getZ(i)) * k); }
    es.add(new T.Mesh(eg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const sunB = new T.Mesh(new T.SphereGeometry(60, 16, 8), new T.MeshBasicMaterial({ color: new T.Color(10, 9, 7) })); sunB.position.copy(sunDir).multiplyScalar(R * 0.9); es.add(sunB);
    const pm = new T.PMREMGenerator(renderer); BEACH.env = pm.fromScene(es, 0.02).texture; pm.dispose();
  }
  curTrack.env = BEACH.env;
  dome.frustumCulled = false; dome.renderOrder = -10; dome.userData.dynamic = true;
  dome.onBeforeRender = (r, s, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); };
  addTo(dome);
  // clouds: clusters of flat-bottomed puffs, all in one mesh, drifting slowly round the sky
  const puffs = [], ico = new T.IcosahedronGeometry(1, 1), m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3();
  for (let n = 0; n < 16; n++) {
    const a = n / 16 * 6.28 + rnd() * 0.3, d = 520 + rnd() * 260, h = 150 + rnd() * 120, size = 14 + rnd() * 16;
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, blobs = 4 + Math.floor(rnd() * 4);
    for (let b = 0; b < blobs; b++) {
      const r = size * (0.55 + rnd() * 0.5), off = (b - blobs / 2) * size * 0.7;
      const g = ico.clone(); ps.set(cx - Math.sin(a) * off, h + rnd() * size * 0.3, cz + Math.cos(a) * off);
      sc.set(r * 1.3, r * 0.75, r); m4.compose(ps, q.setFromAxisAngle(v.set(0, 1, 0), a), sc); g.applyMatrix4(m4);
      // squash the underside flat
      const gp = g.attributes.position; for (let k = 0; k < gp.count; k++) gp.setY(k, Math.max(gp.getY(k), h - r * 0.15));
      puffs.push(g);
    }
  }
  const merged = new T.BufferGeometry(), total = puffs.reduce((t, g) => t + g.attributes.position.count, 0), arr = new Float32Array(total * 3);
  let off = 0; for (const g of puffs) { const ng = g.index ? g.toNonIndexed() : g; arr.set(ng.attributes.position.array, off); off += ng.attributes.position.array.length; }
  merged.setAttribute('position', new T.BufferAttribute(arr, 3)); merged.computeVertexNormals();
  const clouds = new T.Mesh(merged, new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfeaf5, emissiveIntensity: 0.55, roughness: 1, flatShading: true, fog: false }));
  clouds.frustumCulled = false; clouds.userData.dynamic = true; clouds.renderOrder = -9;
  const cg = new T.Group(); cg.add(clouds); cg.userData.dynamic = true;
  cg.onBeforeRender = () => {};
  clouds.onBeforeRender = (r, s, cam) => { cg.position.set(cam.position.x, 0, cam.position.z); cg.updateMatrixWorld(); };
  addTo(cg); BEACH.clouds = cg;
}
KITS.beach = function (def) {
  curTrack.fallText = 'went for a paddle'; window.__beachDef = def;
  // a bright holiday morning: a deep blue sky fading to a pale haze on the horizon (the fog is the same
  // haze, so the far land melts into it), a warm sun, and warm light bouncing up off the sand
  curTrack.sky = { fancy: BEACH_LOOK.horizon, simple: BEACH_LOOK.horizonSimple, fogNear: 320, fogFar: 880 };
  curTrack.light = { sun: 0xfff1d6, hemi: 0xcfe9ff, ground: 0xd8c08a,
    fancy: { sunI: 2.5, hemiI: 0.6, exposure: 1.02 }, simple: { sunI: 1.35, hemiI: 1.55 } };
  beachSky();
  // (35-look-beach.js: detailed props; the builders below keep drawing the same random numbers either way)
  const HD = typeof beachHDOn === 'function' && beachHDOn(); BEACH.builtHD = HD; if (HD) bhBegin();
  BEACH.gulls = []; BEACH.boats = []; BEACH.balls = []; BEACH.looseHuts = [];
  const secAt = (name, t = 0) => {
    const s = (def.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
    return Math.round((s.from + (s.to - s.from) * t) * N) % N;
  };
  const sec = name => (def.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
  const bayTo = sec('Harbour corner').to;
  const dtb = sec('Down to the beach'), landFrom = sec('Cliff bends').from, landTo = dtb.from + 0.7 * (dtb.to - dtb.from);
  const edgeW = k => ROAD_W + SH[k];

  // ---- the road ----
  const cRoad = new T.Color(0x5a5d63), cLine = new T.Color(0xf4f1e6), cSand = new T.Color(0xf3d38f), cGrass = new T.Color(0x76c15a);
  const cBlue = new T.Color(0x2f8fdc), cRed = new T.Color(0xe53935), cWhite = new T.Color(0xffffff), cBoard = new T.Color(0xc79a63);
  const high = k => smooth01((HGT[k] - 4) / 6); // 0 on the beach, 1 up on the cliffs
  // on the detailed beach each strip gets a painted surface (41-beach-polish.js: worn tarmac, kerb blocks, dashes)
  const BPT = TUNING.beachPolish, PL = !!(HD && BPT && BPT.on && BPT.road), // (the first beach build runs before 41-beach-polish.js has loaded; that file builds it again)
    look = (m, kind) => { if (PL) beachRoadLook(m, kind); };
  look(ribbon(k => -edgeW(k), k => edgeW(k), 0, k => cSand.clone().lerp(cGrass, high(k)).lerp(cBoard, NARROW[k]), PL), 'VERGE');
  look(ribbon(k => -ROAD_W, k => ROAD_W, 0.03, () => cRoad, PL), 'ROAD');
  const tint = k => (HGT[k] > 4 ? cRed : cBlue), kerb = (k, i) => (PL || (i >> 2) % 2 ? tint(k) : cWhite);
  look(ribbon(k => ROAD_W - 0.9, k => ROAD_W, 0.06, kerb, PL), 'KERB');
  look(ribbon(k => -ROAD_W, k => -ROAD_W + 0.9, 0.06, kerb, PL), 'KERB');
  look(ribbon(k => -0.22, k => 0.22, 0.05, (k, i) => (!PL && (i >> 2) % 2 ? cRoad : cLine), PL), 'LINE');

  // ---- the ground ----
  // nearest road sample (coarse then fine), and which side of it a point is on
  const near = (x, z) => {
    let best = 1e18, bi = 0;
    for (let i = 0; i < N; i += 4) { const dx = x - P[i].x, dz = z - P[i].z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
    for (let o = -4; o <= 4; o++) { const i = (bi + o + N) % N, dx = x - P[i].x, dz = z - P[i].z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
    const lat = (x - P[bi].x) * NRM[bi].x + (z - P[bi].z) * NRM[bi].z;
    return { i: bi, d: Math.sqrt(best), lat };
  };
  // a soft average of nearby road heights, so the land between roads slopes from one to the other
  const samples = []; for (let i = 0; i < N; i += 6) samples.push(P[i]);
  const blendY = (x, z) => {
    let w = 0, s = 0;
    for (const p of samples) { const d2 = (x - p.x) ** 2 + (z - p.z) ** 2 + 400, q = 1 / (d2 * d2); w += q; s += q * p.y; }
    return s / w;
  };
  // the seabed shortcut (Quentin, B27: "shortcut directly across the sand"): one straight line from the
  // start of the hut alley to the straight after the cliff jump, crossed by a river channel that runs
  // from the cliff foot out to sea. The wave event puts a boat ramp on the line so you can jump the river.
  const cutK0 = Math.round((sec('Beach-hut alley').from + 0.015) * N) % N;
  const cutK1 = (Math.round(sec('Lifeguard cliff jump').from * N) + Math.round(73 / SPACING)) % N; // 25 m along the landing straight
  {
    const a = P[cutK0], b = P[cutK1], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    const mk = secAt('Round the bay', 0.5); let rx = -dz, rz = dx; // the river runs across the line, out to sea
    if (rx * NRM[mk].x + rz * NRM[mk].z > 0) { rx = -rx; rz = -rz; }
    const riverS = L * 0.7;
    BEACH.cut = { name: 'Seabed shortcut', k0: cutK0, k1: cutK1, a: { x: a.x, z: a.z }, b: { x: b.x, z: b.z }, dx, dz, len: L,
      mid: { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, riverS, riverHalf: 7, riverDepth: 3.4, rx, rz,
      river: { x: a.x + dx * riverS, z: a.z + dz * riverS } };
  }
  // how far below the bay floor the river channel cuts at a point (0 away from it)
  const riverCut = (x, z, e) => {
    const c = BEACH.cut, ox = x - c.river.x, oz = z - c.river.z, t = ox * c.rx + oz * c.rz, u = Math.abs(ox * c.dx + oz * c.dz);
    const half = c.riverHalf + Math.max(0, t) * 0.12; // it fans out into a delta towards the sea
    if (u > half) return 0;
    return c.riverDepth * smooth01((half - u) / 3.5) * smooth01((e - 1) / 6);
  };
  BEACH.riverCut = (x, z) => riverCut(x, z, 99);
  // a sand slipway up from the bay floor to the road at the end of the shortcut, so you drive back on
  // instead of hitting the bank beside the cliff jump
  BEACH.slip = (x, z) => {
    const c = BEACH.cut, ox = x - c.a.x, oz = z - c.a.z, s = ox * c.dx + oz * c.dz, u = Math.abs(-ox * c.dz + oz * c.dx);
    if (u > 14 || s < c.len - 70 || s > c.len) return -1e9;
    const top = BEACH.bayFloor + (-0.7 - BEACH.bayFloor) * smooth01((s - (c.len - 70)) / 45);
    return top - 3 * smooth01((u - 9) / 5); // its sides fall away to the bay floor
  };
  // how much the sea side of each road sample is a steep bank (raised road nearby) rather than a long
  // sand slope: it fades over 12 samples either side, so the ground has no steps where samples change
  const bankW = new Float32Array(N);
  for (let k = 0; k < N; k++) { const r = smooth01((HGT[k] - 0.3) / 1.5); if (r > 0) for (let o = -12; o <= 12; o++) { const j = (k + o + N) % N; bankW[j] = Math.max(bankW[j], r * (1 - Math.abs(o) / 12)); } }
  const mansFrom = sec('Mansion row').from, mansK = Math.round(mansFrom * N) % N;
  const mansA = { x: P[mansK].x, z: P[mansK].z }, mansN = { x: -NRM[mansK].x, z: -NRM[mansK].z }; // the old straight line, and out to sea from it
  BEACH.mansLine = { a: mansA, n: mansN, t: { x: TAN[mansK].x, z: TAN[mansK].z }, k: mansK };
  let lastSea = false; // set by groundH: the point is on the sea side of the road
  const groundH = (x, z) => {
    const { i, d, lat } = near(x, z), f = i / N, e = d - edgeW(i), ry = HGT[i];
    lastSea = false;
    if (e < 0) return ry - 0.7; // under the road and verge
    const seaSide = lat < 0 && !(f >= landFrom && f < landTo);
    // the mansion plateau: where the road swings inland round the mansions, the cliff top stays out at the
    // old straight line (plus a garden strip), so the mansions and their roof jumps stand on land
    if (seaSide && f >= mansFrom && f < landFrom) {
      const o = (x - mansA.x) * mansN.x + (z - mansA.z) * mansN.z - 16;
      if (o < 0) return ry - 0.7 - 1.4 * smooth01(e / 10);
      lastSea = true; return ry - 0.7 + (-11 - ry + 0.7) * smooth01(o / 8);
    }
    if (seaSide) {
      lastSea = true;
      const inBay = f >= BEACH.cut.k0 / N - 0.02 && f <= bayTo;
      // sheer cliff into deep water; in the bay a steep sand bank down to the bay floor instead (the old
      // cliff here cut a deep trench across the seabed that looked like a river but wasn't one)
      if (ry > 4 && !inBay) return ry - 0.7 + (-11 - ry + 0.7) * smooth01(e / 8);
      // sand slopes from the road down into the bay, then the bay floor, then deeper out to sea
      const sand = ry - 0.7 + (BEACH.bayFloor - ry + 0.7) * smooth01(e / (inBay ? 24 - 17 * bankW[i] : 24)); // raised road in the bay: a steep bank
      const h = sand - Math.max(0, e - 75) * 0.05;
      return inBay ? Math.max(h - riverCut(x, z, e), BEACH.slip(x, z)) : h;
    }
    // land: follows the roads around it, a little below the road edge
    const b = Math.min(blendY(x, z), ry + 2);
    return Math.min(ry - 0.7 - 1.4 * smooth01(e / 10), b + (ry - b) * Math.exp(-e / 25) - 1.6 * smooth01(e / 10));
  };
  BEACH.groundH = groundH;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of P) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const G = 5, x0 = minX - 260, z0 = minZ - 260, nx = Math.ceil((maxX - minX + 520) / G), nz = Math.ceil((maxZ - minZ + 520) / G);
  const hs = new Float32Array((nx + 1) * (nz + 1)), sea = new Uint8Array((nx + 1) * (nz + 1));
  for (let a = 0; a <= nz; a++) for (let b = 0; b <= nx; b++) { hs[a * (nx + 1) + b] = groundH(x0 + b * G, z0 + a * G); sea[a * (nx + 1) + b] = lastSea ? 1 : 0; }
  const pos = [], col = [], idx = [], c = new T.Color();
  const LK = BEACH_LOOK, cWet = new T.Color(LK.sandWet), cDry = new T.Color(LK.sandDry), cLand = new T.Color(LK.grass), cRock = new T.Color(LK.rock), cDeep = new T.Color(LK.deepFloor);
  for (let a = 0; a <= nz; a++) for (let b = 0; b <= nx; b++) {
    const h = hs[a * (nx + 1) + b];
    const hx = hs[a * (nx + 1) + Math.min(nx, b + 1)] - hs[a * (nx + 1) + Math.max(0, b - 1)];
    const hz = hs[Math.min(nz, a + 1) * (nx + 1) + b] - hs[Math.max(0, a - 1) * (nx + 1) + b];
    const steep = Math.hypot(hx, hz) / (2 * G);
    pos.push(x0 + b * G, h, z0 + a * G);
    if (h < BEACH.bayFloor - 0.5) c.copy(cDeep).lerp(cWet, smooth01((h + 9) / 4));
    else if (h < BEACH.seaY + 0.4) c.copy(cWet);
    else if (sea[a * (nx + 1) + b]) c.copy(cDry).lerp(cLand, smooth01((h - BEACH.seaY - 3) / 2));
    else c.copy(cLand);
    c.lerp(cRock, smooth01((steep - 0.55) / 0.4));
    col.push(c.r, c.g, c.b);
    if (a < nz && b < nx) { const j = a * (nx + 1) + b; idx.push(j, j + nx + 1, j + 1, j + 1, j + nx + 1, j + nx + 2); }
  }
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  tg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  tg.setIndex(idx); tg.computeVertexNormals();
  const terrain = new T.Mesh(tg, beachGroundMaterial());
  terrain.receiveShadow = true; addTo(terrain);
  // everything past the edge of the land mesh is open sea floor
  const floor = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x7a6c4e, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -14; floor.userData.dynamic = true; addTo(floor); BEACH.floor = floor; // (the photo sky hides it: its own sea shows past the edge of ours)

  // ---- the sea ----
  BEACH.hgrid = { hs, nx, nz, x0, z0, G }; // (the wave follows the ground with it: 27-tsunami.js)
  waterNormal = makeWaterNormal(90);
  const water = new T.Mesh(new T.PlaneGeometry(3000, 3000), beachWaterMaterial({ hs, nx, nz, x0, z0, G }));
  water.material.userData.keep = true; water.userData.dynamic = true;
  water.rotation.x = -Math.PI / 2; water.position.set((minX + maxX) / 2, BEACH.seaY, (minZ + maxZ) / 2); water.receiveShadow = true;
  addTo(water); BEACH.water = water;
  // the river: a strip of fresh water in the bottom of its channel (only seen once the sea drains away)
  {
    const c = BEACH.cut, len = 150, river = new T.Mesh(new T.PlaneGeometry((c.riverHalf - 2.6) * 2, len), new T.MeshStandardMaterial({
      color: 0x3fa7c4, roughness: 0.1, metalness: 0.05, normalMap: waterNormal, normalScale: new T.Vector2(0.3, 0.3) }));
    river.material.userData.keep = true;
    river.rotation.order = 'YXZ'; river.rotation.y = Math.atan2(c.rx, c.rz); river.rotation.x = -Math.PI / 2;
    const mid = len / 2 - 40; // from 40 m inland of the line (buried in the bank there) out to sea
    river.position.set(c.river.x + c.rx * mid, BEACH.bayFloor - c.riverDepth + 0.8, c.river.z + c.rz * mid); addTo(river);
  }

  // ---- helpers for props ----
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.7, ...o });
  const mesh = (geo, m, x, y, z, parent) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (parent || trackGroup).add(o); return o; };
  const yawAt = k => Math.atan2(TAN[k].x, TAN[k].z);
  const clearOfRoad = (x, z, gap) => near(x, z).d > edgeW(near(x, z).i) + gap;
  const pastel = [0xff8fb1, 0x8fe3c4, 0xffe27a, 0x8cc8ff, 0xc9a4ff, 0xffb37a];
  // the low beach has two sets of dressing: TIDY (towels, umbrellas, deckchairs, bunting) before the wave,
  // and WRECK (seaweed, driftwood, toppled palms, flattened umbrellas, starfish) after it. Each is baked into
  // a few meshes; beachTick swaps them as the wave runs up the land (inside its spray)
  const tidy = new T.Group(), wreckSet = new T.Group(); tidy.userData.dynamic = wreckSet.userData.dynamic = true;
  wreckSet.visible = false; addTo(tidy); addTo(wreckSet); BEACH.tidy = tidy; BEACH.wreckSet = wreckSet;
  const lowGround = (x, z) => groundH(x, z) < 3; // what the wave reaches

  // beach huts: a striped box with a pitched roof, facing the road
  const roofGeo = new T.ConeGeometry(2.3, 1.4, 4); roofGeo.rotateY(Math.PI / 4);
  function hut(x, z, yaw, colour, size = 1, y = groundH(x, z)) {
    const g0 = new T.Group(); g0.position.set(x, y, z); g0.rotation.y = yaw; addTo(g0);
    const g = new T.Group(); g.scale.setScalar(size); g0.add(g); // (the outer group's own scale is the smash lane's pop-up)
    g0.userData.col = colour; // (the smash lane colours the planks with it)
    if (HD) { const m = new T.Mesh(bhHutGeo(colour), BH.mat); m.castShadow = m.receiveShadow = true; g.add(m); return g0; }
    const body = mat(colour), trim = mat(0xffffff);
    mesh(boxGeo, body, 0, 1.6, 0, g).scale.set(3, 3.2, 3);
    for (const sx of [-0.9, 0.9]) mesh(boxGeo, trim, sx, 1.6, 0, g).scale.set(0.35, 3.22, 3.02);
    mesh(boxGeo, mat(0x6d4c41), 0, 1.2, 1.52, g).scale.set(1.1, 2.1, 0.05); // door
    mesh(roofGeo, mat(0xf5f0e8), 0, 3.9, 0, g).scale.set(1, 1, 1.05);
    mesh(boxGeo, mat(0xd7b98a), 0, 0.1, 1.9, g).scale.set(3.2, 0.2, 1.2); // little deck
    return g0;
  }
  // palm tree: a leaning trunk of rings and a crown of leaves
  const ringGeo = new T.CylinderGeometry(0.32, 0.4, 1.3, 7), leafGeo = new T.BoxGeometry(0.9, 0.12, 4.2), nutGeo = new T.SphereGeometry(0.32, 6, 5);
  const trunkM = mat(0x9c7a52), leafM = mat(0x3fa34d, { flatShading: true }), leafDeadM = mat(0x8a9a3c, { flatShading: true }), nutM = mat(0x6d4c2f);
  function palm(x, z, h = 7, parent, fallen) {
    const y = groundH(x, z), n = Math.round(h / 1.2);
    if (HD) { // (the same random draws as below: lean and direction, then one per leaf)
      const fl = fallen != null && fallen !== 0, lean = fl ? 0 : (rnd() - 0.5) * 0.5, dir = fl ? fallen : rnd() * 6.28;
      for (let l = 0; l < 7; l++) rnd();
      bhPalm(x, y, z, h, parent || trackGroup, fl, dir, lean); return;
    }
    let px = x, pz = z, py = y;
    if (fallen != null && fallen !== 0) {
      // knocked flat by the wave: the trunk lies on the sand, pointing inland
      const dir = fallen;
      for (let s = 0; s < n; s++) { const r = mesh(ringGeo, trunkM, x + Math.sin(dir) * s * 1.15, y + 0.4, z + Math.cos(dir) * s * 1.15, parent); r.rotation.set(Math.PI / 2, dir, 0, 'YXZ'); }
      px = x + Math.sin(dir) * n * 1.15; pz = z + Math.cos(dir) * n * 1.15; py = y + 0.3;
    } else {
      const lean = (rnd() - 0.5) * 0.5, dir = rnd() * 6.28;
      for (let s = 0; s < n; s++) {
        const r = mesh(ringGeo, trunkM, px, py + 0.6, pz, parent); r.rotation.set(Math.cos(dir) * lean * s / n, 0, Math.sin(dir) * lean * s / n);
        px += Math.sin(dir) * lean * 0.35 * s / n; pz += Math.cos(dir) * lean * 0.35 * s / n; py += 1.15;
      }
    }
    const flat = fallen != null && fallen !== 0;
    for (let l = 0; l < 7; l++) {
      const a = l / 7 * 6.28 + rnd() * 0.3, leaf = mesh(leafGeo, flat ? leafDeadM : leafM, px + Math.sin(a) * 1.8, py + 0.1, pz + Math.cos(a) * 1.8, parent);
      leaf.rotation.set(flat ? 0.08 : 0.45, a, 0, 'YXZ');
    }
    if (!flat) for (let k = 0; k < 3; k++) mesh(nutGeo, nutM, px + Math.cos(k * 2.1) * 0.4, py - 0.2, pz + Math.sin(k * 2.1) * 0.4, parent);
  }
  // beach umbrella with a towel under it
  const umbGeo = new T.ConeGeometry(2.1, 0.9, 10), poleGeo = new T.CylinderGeometry(0.06, 0.06, 2.6, 5);
  function umbrella(x, z) {
    const y = groundH(x, z), colour = pastel[Math.floor(rnd() * pastel.length)];
    if (HD) {
      const tilt = (rnd() - 0.5) * 0.3, tc = pastel[Math.floor(rnd() * pastel.length)], tr = rnd() * 3;
      const u = bhMesh(bhParasolGeo(colour), tidy, x, y, z, tr); u.rotation.z = tilt * 0.5;
      bhMesh(bhTowelGeo(tc), tidy, x + 1, y, z + 0.6, tr).castShadow = false; return;
    }
    mesh(poleGeo, mat(0xffffff), x, y + 1.3, z, tidy);
    mesh(umbGeo, mat(colour, { flatShading: true }), x, y + 2.7, z, tidy).rotation.z = (rnd() - 0.5) * 0.3;
    const towel = mesh(boxGeo, mat(pastel[Math.floor(rnd() * pastel.length)]), x + 1, y + 0.05, z + 0.6, tidy);
    towel.scale.set(1.2, 0.06, 2.2); towel.rotation.y = rnd() * 3;
  }
  // sandcastle: a block with four turrets and a flag
  const turretGeo = new T.CylinderGeometry(0.35, 0.42, 1.1, 8), capGeo = new T.ConeGeometry(0.45, 0.5, 8), sandM = mat(0xe8c77c, { flatShading: true });
  function sandcastle(x, z) {
    const y = groundH(x, z);
    if (HD) { bhMesh(bhCastleGeo(), tidy, x, y, z, x * 0.37); mesh(new T.SphereGeometry(1.3, 7, 4), sandM, x, y, z, wreckSet).scale.set(1, 0.35, 1.1); return; }
    mesh(boxGeo, sandM, x, y + 0.4, z, tidy).scale.set(1.8, 0.8, 1.8);
    for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { mesh(turretGeo, sandM, x + a, y + 0.55, z + b, tidy); mesh(capGeo, sandM, x + a, y + 1.35, z + b, tidy); }
    mesh(boxGeo, mat(0xe53935), x + 0.2, y + 1.6, z, tidy).scale.set(0.4, 0.25, 0.03);
    mesh(boxGeo, mat(0x5d4037), x, y + 1.3, z, tidy).scale.set(0.05, 1.1, 0.05);
    // after the wave: a slumped lump
    mesh(new T.SphereGeometry(1.3, 7, 4), sandM, x, y, z, wreckSet).scale.set(1, 0.35, 1.1);
  }
  // striped canvas (deckchairs, windbreaks, awnings): a few shared materials so they bake together
  const stripeMat = (c1, c2, n = 6) => {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const cx = cv.getContext('2d');
    for (let k = 0; k < n; k++) { cx.fillStyle = k % 2 ? c2 : c1; cx.fillRect(k * 64 / n, 0, 64 / n + 1, 8); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter;
    return new T.MeshStandardMaterial({ map: t, roughness: 0.8, side: T.DoubleSide });
  };
  const stripes = [stripeMat('#e53935', '#ffffff'), stripeMat('#1e88e5', '#ffffff'), stripeMat('#ffb300', '#ffffff'), stripeMat('#43a047', '#fff3c4')];
  const frameM = mat(0xc49a6c);
  // deckchair: a wooden frame and a sagging striped seat
  function deckchair(x, z, yaw) {
    if (!clearOfRoad(x, z, 2) || groundH(x, z) < BEACH.seaY + 0.25) return;
    const y = groundH(x, z), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; tidy.add(g);
    if (HD) {
      const si = Math.floor(rnd() * stripes.length), sc = [[0xe53935, 0xffffff], [0x1e88e5, 0xffffff], [0xffb300, 0xffffff], [0x43a047, 0xfff3c4]][si];
      bhMesh(bhChairGeo(sc[0], sc[1]), g, 0, 0, 0);
      const w = mesh(boxGeo, frameM, x + (rnd() - 0.5) * 3, y + 0.05, z + (rnd() - 0.5) * 3, wreckSet); w.scale.set(0.9, 0.06, 1.4); w.rotation.y = rnd() * 6; return;
    }
    for (const sx of [-0.42, 0.42]) {
      mesh(boxGeo, frameM, sx, 0.45, 0, g).scale.set(0.06, 0.06, 1.5);
      const back = mesh(boxGeo, frameM, sx, 0.65, -0.55, g); back.scale.set(0.06, 1.2, 0.06); back.rotation.x = -0.5;
    }
    const seat = mesh(boxGeo, stripes[Math.floor(rnd() * stripes.length)], 0, 0.55, -0.15, g); seat.scale.set(0.8, 0.03, 1.3); seat.rotation.x = -0.55;
    // after the wave: the frame lies flat where it landed
    const w = mesh(boxGeo, frameM, x + (rnd() - 0.5) * 3, y + 0.05, z + (rnd() - 0.5) * 3, wreckSet); w.scale.set(0.9, 0.06, 1.4); w.rotation.y = rnd() * 6;
  }
  // windbreak: striped canvas on four poles
  function windbreak(x, z, yaw) {
    if (!clearOfRoad(x, z, 2) || groundH(x, z) < BEACH.seaY + 0.25) return;
    const y = groundH(x, z), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; tidy.add(g);
    const si = Math.floor(rnd() * stripes.length), st = stripes[si];
    if (HD) { bhMesh(bhWindbreakGeo([0xe53935, 0x1e88e5, 0xffb300, 0x43a047][si]), g, 0, 0, 0); return; }
    for (let k = 0; k < 3; k++) { const pnl = mesh(boxGeo, st, -2.4 + k * 2.4 + 1.2, 0.6, (k % 2) * 0.5, g); pnl.scale.set(2.4, 1.1, 0.03); pnl.rotation.y = k % 2 ? 0.35 : -0.35; }
    for (let k = 0; k < 4; k++) mesh(boxGeo, frameM, -2.4 + k * 2.4, 0.7, k === 1 || k === 2 ? 0.25 : 0, g).scale.set(0.07, 1.4, 0.07);
  }
  // beach ball: striped, bobs gently (the wave sends them flying later)
  const ballTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const cx = cv.getContext('2d');
    ['#e53935', '#ffffff', '#1e88e5', '#ffffff', '#fdd835', '#ffffff'].forEach((s, k) => { cx.fillStyle = s; cx.fillRect(k * 128 / 6, 0, 128 / 6 + 1, 32); });
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const ballGeo = new T.SphereGeometry(0.6, 16, 10), ballM = new T.MeshStandardMaterial({ map: ballTex, roughness: 0.4 });
  function ball(x, z) {
    const y = groundH(x, z), m = mesh(ballGeo, ballM, x, y + 0.6, z); m.userData.dynamic = true;
    BEACH.balls.push({ m, x, z, y: y + 0.6, ph: rnd() * 6 });
  }
  // seagull: white body, grey wings, orange beak. Most stand about; a few circle overhead
  const gullBody = new T.SphereGeometry(0.34, 8, 6), wingGeo = new T.BoxGeometry(0.95, 0.05, 0.38), beakGeo = new T.ConeGeometry(0.07, 0.3, 4);
  const gullM = mat(0xffffff), wingM = mat(0xb0bec5), beakM = mat(0xffa000);
  function gull(x, y, z, flying) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = rnd() * 6.28; g.userData.dynamic = true; addTo(g);
    const b = mesh(gullBody, gullM, 0, 0.35, 0, g); b.scale.set(0.8, 0.8, 1.5);
    const head = mesh(new T.SphereGeometry(0.2, 7, 5), gullM, 0, 0.62, 0.42, g);
    const beak = mesh(beakGeo, beakM, 0, 0.6, 0.68, g); beak.rotation.x = Math.PI / 2;
    const wl = new T.Group(), wr = new T.Group(); wl.position.set(0.18, 0.42, 0); wr.position.set(-0.18, 0.42, 0); g.add(wl); g.add(wr);
    mesh(wingGeo, wingM, 0.45, 0, -0.05, wl); mesh(wingGeo, wingM, -0.45, 0, -0.05, wr);
    if (!flying) { wl.rotation.z = -1.2; wr.rotation.z = 1.2; for (const s of [-0.1, 0.1]) mesh(boxGeo, beakM, s, 0.1, 0, g).scale.set(0.04, 0.22, 0.04); }
    const gl = { g, head, wl, wr, home: new T.Vector3(x, y, z), flying, ph: rnd() * 6, r: 18 + rnd() * 30, spd: 0.25 + rnd() * 0.2, hopT: rnd() * 4 };
    BEACH.gulls.push(gl); return gl;
  }
  // little boats bobbing in the bay (they settle on the sand when the sea goes out)
  function boat(x, z, sail) {
    const g = new T.Group(); g.position.set(x, BEACH.seaY, z); g.rotation.y = rnd() * 6.28; g.userData.dynamic = true; addTo(g);
    const hullC = sail ? 0xffffff : pastel[Math.floor(rnd() * pastel.length)], hull = mat(hullC);
    if (HD) {
      const sc = sail ? pastel[Math.floor(rnd() * pastel.length)] : 0;
      const m = new T.Mesh(bhBoatGeo(sail ? 0xf4f4f0 : hullC, sail, sc), BH.mat); m.castShadow = m.receiveShadow = true; m.position.y = 0.2; g.add(m);
      BEACH.boats.push({ g, ph: rnd() * 6, x, z, floor: groundH(x, z) }); return;
    }
    mesh(boxGeo, hull, 0, 0.2, 0, g).scale.set(2.2, 0.9, 5.5);
    mesh(new T.ConeGeometry(1.1, 1.6, 4), hull, 0, 0.2, 3.3, g).rotation.set(Math.PI / 2, Math.PI / 4, 0);
    mesh(boxGeo, mat(0x1565c0), 0, 0.66, 0, g).scale.set(2.25, 0.12, 5.55);
    if (sail) {
      mesh(boxGeo, mat(0x8d6e63), 0, 3.4, 0.4, g).scale.set(0.15, 6, 0.15);
      const s = mesh(new T.ConeGeometry(1.6, 5, 3), mat(pastel[Math.floor(rnd() * pastel.length)], { side: T.DoubleSide, flatShading: true }), 0, 3.6, -0.6, g);
      s.scale.set(0.1, 1, 1);
    } else mesh(boxGeo, mat(0xfafafa), 0, 1.3, -1, g).scale.set(1.6, 1.3, 1.8); // wheelhouse
    BEACH.boats.push({ g, ph: rnd() * 6, x, z, floor: groundH(x, z) });
  }

  // ---- dress the lap ----
  // beach-hut alley: a row of huts on each side, close to the road
  let hc = 0;
  // (Quentin, B18: far too many huts; the beach should look open and tempting) one row, spaced out.
  // (12-19: "move those more onto the beach side... the users never meet them... more on the outside layer,
  // a bit bigger, more interactive") now on the sea-side verge, where a car going wide smashes through them
  // (src/29-d-beach-shanties.js); every one can be smashed and torn loose by the wave. None near the start
  // of the seabed shortcut, so the way onto the sand stays open.
  const hutGap = Math.max(3, Math.round(15 / SPACING)), hutSize = 1.35;
  BEACH.hutLat = k => -(ROAD_W + 3.4); // across the road (sea side is -)
  const hutFrom = Math.round(secAt('Seafront promenade', 0.22)), hutTo = Math.round(sec('Lifeguard cliff jump').from * N) - Math.round(25 / SPACING); // the whole beach front: promenade, alley, round the bay
  for (let k = hutFrom; k < hutTo; k += hutGap) {
    const p = trackPoint(k, BEACH.hutLat(k));
    if (BEACH.cut) {
      const rx = p.x - BEACH.cut.a.x, rz = p.z - BEACH.cut.a.z, along = rx * BEACH.cut.dx + rz * BEACH.cut.dz, off = Math.abs(-rx * BEACH.cut.dz + rz * BEACH.cut.dx);
      if (Math.hypot(rx, rz) < 34 || (along > 0 && along < BEACH.cut.len && off < 10)) continue;
    }
    const h = hut(p.x, p.z, yawAt(k) + Math.PI / 2, pastel[(hc++) % pastel.length], hutSize, P[k].y);
    h.userData.dynamic = true; BEACH.looseHuts.push({ g: h, home: h.position.clone(), yaw: h.rotation.y, k, size: hutSize });
  }
  // promenade: palms and blue lamp posts on the land side, a white sea rail on the sand side
  const lampM = mat(0x1e5aa8), globeM = mat(0xfffbe6, { emissive: 0xfff3c4, emissiveIntensity: 1.2 });
  const promo = [[0, sec('Beach-hut alley').from], [sec('Down to the beach').from + 0.6 * (sec('Down to the beach').to - sec('Down to the beach').from), 1], [sec('Lifeguard cliff jump').to, sec('Cliff road').from]];
  for (const [f0, f1] of promo) for (let k = Math.round(f0 * N); k < Math.round(f1 * N); k += Math.round(14 / SPACING)) {
    const kk = k % N;
    const p = trackPoint(kk, edgeW(kk) + 2.2), q = trackPoint(kk, -(edgeW(kk) + 0.4));
    if ((k / Math.round(14 / SPACING)) % 2 < 1) {
      const h = 6 + rnd() * 3;
      if (lowGround(p.x, p.z)) {
        const down = rnd() < 0.55, way = Math.atan2(NRM[kk].x, NRM[kk].z) + (rnd() - 0.5) * 0.9; // the wave lays it down inland
        const sd = seed; palm(p.x, p.z, h, tidy); seed = sd; palm(p.x, p.z, h, wreckSet, down ? way : 0);
      }
      else palm(p.x, p.z, h);
    }
    else if (HD) bhMesh(bhLampGeo(), trackGroup, p.x, P[kk].y, p.z, 0, 1, BH.glow);
    else { mesh(boxGeo, lampM, p.x, P[kk].y + 2.2, p.z).scale.set(0.22, 4.4, 0.22); mesh(new T.SphereGeometry(0.45, 10, 8), globeM, p.x, P[kk].y + 4.6, p.z); }
    mesh(boxGeo, mat(0xffffff), q.x, P[kk].y + 0.5, q.z).scale.set(0.18, 1, 0.18);
    const kn = (kk + Math.round(14 / SPACING)) % N, q2 = trackPoint(kn, -(edgeW(kn) + 0.4));
    const rail = mesh(boxGeo, mat(0xffffff), (q.x + q2.x) / 2, P[kk].y + 0.95, (q.z + q2.z) / 2);
    rail.scale.set(0.1, 0.1, Math.hypot(q2.x - q.x, q2.z - q.z)); rail.rotation.y = Math.atan2(q2.x - q.x, q2.z - q.z);
  }
  // the beach between the road and the water: umbrellas, towels, sandcastles, balls and gulls
  for (let k = Math.round(sec('Seafront promenade').from * N); k < Math.round(sec('Harbour corner').to * N); k += 3) {
    if (rnd() > 0.5) continue;
    const e = 5 + rnd() * 14, p = trackPoint(k, -(edgeW(k) + e));
    if (groundH(p.x, p.z) < BEACH.seaY + 0.25 || !clearOfRoad(p.x, p.z, 3)) continue;
    const r = rnd(), face = yawAt(k) + Math.PI / 2 + (rnd() - 0.5) * 0.8; // deckchairs face the sea
    if (r < 0.26) { umbrella(p.x, p.z); if (rnd() < 0.7) deckchair(p.x - TAN[k].x * 2.2, p.z - TAN[k].z * 2.2, face); }
    else if (r < 0.36) { deckchair(p.x, p.z, face); deckchair(p.x + TAN[k].x * 1.6, p.z + TAN[k].z * 1.6, face); }
    else if (r < 0.46) sandcastle(p.x, p.z); else if (r < 0.58) ball(p.x, p.z);
    else if (r < 0.66) windbreak(p.x, p.z, yawAt(k) + (rnd() - 0.5) * 0.6);
    else if (r < 0.8) gull(p.x, groundH(p.x, p.z), p.z, false);
  }
  // gulls on the hut roofs and the rail, and a few circling over the bay
  for (let n = 0; n < 4 && BEACH.looseHuts.length; n++) { const h = BEACH.looseHuts[Math.floor(rnd() * BEACH.looseHuts.length)], p = trackPoint(h.k, BEACH.hutLat(h.k) - 5 - rnd() * 3); gull(p.x, groundH(p.x, p.z) + 0.2, p.z, false); } // on the sand behind the huts (a smashed hut would leave one in the air)
  const bayMid = trackPoint(secAt('Round the bay', 0.5), -60);
  for (let n = 0; n < 7; n++) gull(bayMid.x, 18 + rnd() * 10, bayMid.z, true);

  // the lifeguard tower beside the sand kicker, on the sea side
  // rocks heaped at the foot of the cliff jump, so the drop reads as a ledge
  const lsec = sec('Lifeguard cliff jump'), dropK = Math.round((lsec.from + 46.5 / def.length) * N) % N; // the ledge is 45 m into the section
  for (let n = 0; n < 14; n++) {
    const side = n % 2 ? 1 : -1, kk = (dropK - 2 + Math.floor(rnd() * 4) + N) % N, p = trackPoint(kk, side * (edgeW(kk) + 1 + rnd() * 6));
    if (HD) { const sz = 1.4 + rnd() * 1.8, yy = groundH(p.x, p.z) + rnd() * 1.2; rnd(); const ry = rnd(); rnd(); bhPlace('rock' + (n % 4), () => bhRockGeo(n % 4), trackGroup, [p.x, yy - 0.3, p.z, ry * 6, sz * 1.3, sz * 1.1, sz * 1.2], 0xa89a86); continue; }
    const r = mesh(new T.DodecahedronGeometry(1.4 + rnd() * 1.8), mat(0x9b8b78, { flatShading: true }), p.x, groundH(p.x, p.z) + 0.8 + rnd() * 2, p.z); r.rotation.set(rnd(), rnd(), rnd());
  }
  const lk = (dropK + Math.round(6 / SPACING)) % N, lp = trackPoint(lk, -(edgeW(lk) + 6)), ly = groundH(lp.x, lp.z), lyaw = yawAt(lk);
  const tower = new T.Group(); tower.position.set(lp.x, ly, lp.z); tower.rotation.y = lyaw; addTo(tower);
  const wood = mat(0xf5f5f5);
  if (HD) bhLifeguard(tower); else {
  for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) mesh(boxGeo, wood, a, 2.5, b, tower).scale.set(0.25, 5, 0.25);
  mesh(boxGeo, mat(0xe53935), 0, 6, 0, tower).scale.set(3.4, 2.2, 3.4);
  mesh(boxGeo, mat(0xffffff), 0, 6, 0, tower).scale.set(3.45, 0.5, 3.45);
  mesh(boxGeo, mat(0xffe082), 0, 7.3, 0, tower).scale.set(4, 0.3, 4);
  mesh(boxGeo, mat(0x8d6e63), 0, 8.6, 1.6, tower).scale.set(0.08, 2.6, 0.08);
  mesh(boxGeo, mat(0xe53935), 0.5, 9.5, 1.6, tower).scale.set(1, 0.6, 0.04);
  mesh(boxGeo, mat(0xfdd835), 0.5, 9.5, 1.62, tower).scale.set(0.5, 0.3, 0.04);
  for (let s = 0; s < 6; s++) mesh(boxGeo, wood, 0, 0.5 + s * 0.85, -2 - s * 0.35, tower).scale.set(1.2, 0.12, 0.4); // ladder steps
  }
  // a yellow LIFEGUARD sign on the kicker so you know it's a jump
  const jk = secAt('Lifeguard cliff jump', 0.05), jp = trackPoint(jk, edgeW(jk) + 1.5);
  mesh(boxGeo, mat(0x5d4037), jp.x, P[jk].y + 1.2, jp.z).scale.set(0.2, 2.4, 0.2);
  const js = new T.Mesh(new T.PlaneGeometry(3, 1.9), new T.MeshStandardMaterial({ map: signTexture(['CLIFF', 'JUMP!'], '#ffd23f', '#c62828'), side: T.DoubleSide }));
  js.position.set(jp.x, P[jk].y + 3, jp.z); js.rotation.y = yawAt(jk) + Math.PI; addTo(js);

  // the ice-cream van by the start, on the land side
  const vk = (N - Math.round(30 / SPACING)) % N, vp = trackPoint(vk, edgeW(vk) + 4.5), vy = groundH(vp.x, vp.z);
  const van = new T.Group(); van.position.set(vp.x, vy, vp.z); van.rotation.y = yawAt(vk); addTo(van);
  if (HD) bhVan(van); else {
  mesh(boxGeo, mat(0xfff8f0), 0, 1.9, 0, van).scale.set(2.6, 2.6, 5.4);
  mesh(boxGeo, mat(0xff8fb1), 0, 0.9, 0, van).scale.set(2.65, 0.7, 5.45);
  mesh(boxGeo, mat(0x90caf9, { metalness: 0.3, roughness: 0.2 }), 0, 2.3, 2.71, van).scale.set(2.2, 0.9, 0.05);
  mesh(boxGeo, mat(0x4e342e), -1.31, 2.1, -0.6, van).scale.set(0.05, 1.2, 2.4); // serving hatch
  for (const [a, b] of [[-1.2, 1.7], [1.2, 1.7], [-1.2, -1.7], [1.2, -1.7]]) mesh(new T.CylinderGeometry(0.45, 0.45, 0.4, 10), mat(0x222222), a, 0.45, b, van).rotation.z = Math.PI / 2;
  mesh(new T.ConeGeometry(0.5, 1.3, 10), mat(0xe0a96d), 0, 3.6, 0, van).rotation.x = Math.PI;
  mesh(new T.SphereGeometry(0.62, 12, 9), mat(0xffc1d9), 0, 4.5, 0, van);
  mesh(new T.SphereGeometry(0.16, 8, 6), mat(0xe53935), 0, 5.15, 0, van);
  }

  // a wooden pier out into the bay from the start of the beach
  const pk = secAt('Seafront promenade', 0.45), pierYaw = yawAt(pk) - Math.PI / 2;
  const pdx = -NRM[pk].x, pdz = -NRM[pk].z, pStart = trackPoint(pk, -(edgeW(pk) + 2));
  for (let s = 0; s < 22; s++) {
    const x = pStart.x + pdx * s * 4, z = pStart.z + pdz * s * 4;
    if (HD) { bhPierPart(trackGroup, x, 0.2, z, pierYaw + Math.PI / 2, s % 2 === 0); continue; }
    const deck = mesh(boxGeo, mat(0xc79a63), x, 0.2, z); deck.scale.set(5, 0.3, 4.1); deck.rotation.y = pierYaw + Math.PI / 2;
    if (s % 2 === 0) for (const side of [-2.3, 2.3]) mesh(boxGeo, mat(0x6d4c41), x + NRM[pk].x * side * -1, -3, z + NRM[pk].z * side * -1).scale.set(0.4, 6.4, 0.4);
  }
  const pend = trackPoint(pk, -(edgeW(pk) + 2 + 86));
  gull(pend.x, 0.35, pend.z, false); gull(pend.x + 1.5, 0.35, pend.z + 1, false);

  // boats in the bay and out to sea
  for (let n = 0; n < 9; n++) {
    const k = secAt(n < 6 ? 'Round the bay' : 'Seafront promenade', rnd()), p = trackPoint(k, -(edgeW(k) + 35 + rnd() * (n < 6 ? 25 : 90)));
    if (groundH(p.x, p.z) < BEACH.seaY - 0.8) boat(p.x, p.z, rnd() < 0.5);
  }

  // up on the cliffs: a white fence on the sea side, rocks and bushes on the land side
  const fenceM = mat(0xffffff), rockM = mat(0x9e9384, { flatShading: true }), bushM = mat(0x3f9142, { flatShading: true });
  const cliffA = Math.round(sec('Cliff road').from * N), cliffB = Math.round(sec('Mansion row').from * N);
  for (let k = cliffA; k < cliffB; k += Math.round(5 / SPACING)) {
    if (HGT[k] < 5) continue;
    const q = trackPoint(k, -(edgeW(k) + 0.3));
    mesh(boxGeo, fenceM, q.x, P[k].y + 0.5, q.z).scale.set(0.2, 1, 0.2);
    const kn = (k + Math.round(5 / SPACING)) % N, q2 = trackPoint(kn, -(edgeW(kn) + 0.3));
    for (const hh of [0.55, 0.95]) { const r = mesh(boxGeo, fenceM, (q.x + q2.x) / 2, (P[k].y + P[kn].y) / 2 + hh, (q.z + q2.z) / 2); r.scale.set(0.08, 0.1, Math.hypot(q2.x - q.x, q2.z - q.z, P[kn].y - P[k].y)); r.rotation.y = Math.atan2(q2.x - q.x, q2.z - q.z); }
  }
  for (let n = 0; n < 160; n++) {
    const x = minX - 60 + rnd() * (maxX - minX + 120), z = minZ - 40 + rnd() * (maxZ - minZ + 120), h = groundH(x, z);
    if (h < BEACH.seaY + 2.5 || !clearOfRoad(x, z, 3)) continue;
    const nr = near(x, z);
    if (nr.lat < 0 && !((nr.i / N) >= landFrom && (nr.i / N) < landTo)) continue; // sea side of the road: no bushes on the cliff face
    if (HD) {
      if (rnd() < 0.3) { const sz = 0.8 + rnd() * 1.4, ry = rnd(); rnd(); rnd(); bhPlace('rock' + (n % 4), () => bhRockGeo(n % 4), trackGroup, [x, h - 0.2, z, ry * 6, sz * 1.2, sz, sz * 1.1], 0xb3a690); }
      else { const sx = 1.4 + rnd(), sy = 1 + rnd() * 0.6, sz = 1.4 + rnd(); bhPlace('bush' + (n % 3), () => bhBushGeo(n % 3), trackGroup, [x, h - 0.15, z, n, sx * 0.8, sy * 0.9, sz * 0.8], [0x4f9a45, 0x5fa84c, 0x3f8a3c][n % 3]); }
      continue;
    }
    if (rnd() < 0.3) { const r = mesh(new T.DodecahedronGeometry(0.8 + rnd() * 1.4), rockM, x, h + 0.4, z); r.rotation.set(rnd(), rnd(), rnd()); }
    else { const b = mesh(new T.IcosahedronGeometry(1, 0), bushM, x, h + 0.6, z); b.scale.set(1.4 + rnd(), 1 + rnd() * 0.6, 1.4 + rnd()); }
  }

  // the lighthouse on the headland at the cliff corner
  const hk = secAt('Lighthouse', 0.5), hp = trackPoint(hk, -(edgeW(hk) + 10)), hy = P[hk].y - 0.7;
  if (HD) bhMesh(bhHeadlandGeo(hy), trackGroup, hp.x, hy, hp.z, 0.7); else {
  mesh(new T.CylinderGeometry(9, 11, hy + 12, 9), mat(0x9b8b78, { flatShading: true }), hp.x, (hy - 12) / 2, hp.z); // rock it stands on
  mesh(new T.CylinderGeometry(9.05, 9.05, 0.3, 9), mat(0x6cbf55, { flatShading: true }), hp.x, hy + 0.15, hp.z);
  }
  // the tower is its own moving group (pivot at its foot) so spectators can bomb it over (src/29-beach-smash.js)
  const lhG = new T.Group(); lhG.position.set(hp.x, hy, hp.z); lhG.userData.dynamic = true; addTo(lhG);
  if (HD) bhLighthouse(lhG); else {
  for (let s = 0; s < 6; s++) mesh(new T.CylinderGeometry(2.6 - s * 0.18, 2.78 - s * 0.18, 3, 16), mat(s % 2 ? 0xe53935 : 0xffffff), 0, 1.5 + s * 3, 0, lhG);
  mesh(new T.CylinderGeometry(2.2, 2.2, 0.4, 16), mat(0x37474f), 0, 18.2, 0, lhG);
  mesh(new T.CylinderGeometry(1.4, 1.4, 2.2, 12), mat(0xfff59d, { emissive: 0xffee58, emissiveIntensity: 2 }), 0, 19.5, 0, lhG);
  mesh(new T.ConeGeometry(1.9, 1.8, 12), mat(0xe53935), 0, 21.5, 0, lhG);
  }
  BEACH.lighthouse = { g: lhG, x: hp.x, y: hy, z: hp.z, k: hk };
  // (Quentin 12-22: "the lighthouse beam... looks like a giant cone") a soft shaft of light: bright at the lamp,
  // fading out along its length, its edges melting away (no hard cone outline), with a glow round the lamp
  const beamG = new T.Group(); beamG.position.set(hp.x, hy + 19.5, hp.z); beamG.userData.dynamic = true; beamG.userData.detail = true; addTo(beamG);
  for (const [r0, r1, len, k] of [[0.7, 6.5, 95, 0.5], [0.35, 2.2, 70, 0.9]]) { // the wide haze and a brighter core
    const geo = new T.CylinderGeometry(r1, r0, len, 32, 1, true); geo.translate(0, len / 2, 0); geo.rotateZ(-Math.PI / 2);
    const beam = new T.Mesh(geo, beachBeamMat(k)); beam.renderOrder = 4; beam.frustumCulled = false; beamG.add(beam);
  }
  { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.25, 'rgba(255,240,170,0.55)'); g.addColorStop(1, 'rgba(255,230,150,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); glow.scale.set(9, 9, 1); glow.renderOrder = 4; beamG.add(glow); }
  BEACH.beam = beamG;

  // the seaside town on the land to the west, and a few houses inland: colourful, kept off the road
  const houseRoof = new T.ConeGeometry(3.6, 2.4, 4); houseRoof.rotateY(Math.PI / 4); const houseList = [];
  for (let n = 0; n < 220; n++) {
    const x = minX - 200 + rnd() * 260, z = minZ - 20 + rnd() * (maxZ - minZ + 80), h = groundH(x, z);
    if (h < BEACH.seaY + 2 || !clearOfRoad(x, z, 8)) continue;
    const nr = near(x, z); if (nr.lat < 0 && !((nr.i / N) >= landFrom && (nr.i / N) < landTo)) continue;
    const ry = rnd() * 0.4 + (rnd() < 0.5 ? 0 : Math.PI / 2), tall = 3.5 + rnd() * 3;
    if (HD) { const wall = pastel[Math.floor(rnd() * pastel.length)], roof = rnd() < 0.5 ? 0xc0573a : 0x3d6f9e; houseList.push({ x, y: h + 0.3, z, ry, tall, wall, roof }); continue; }
    const hb = mesh(boxGeo, mat(pastel[Math.floor(rnd() * pastel.length)]), x, h + tall / 2, z); hb.scale.set(5, tall, 5); hb.rotation.y = ry;
    const rf = mesh(houseRoof, mat(rnd() < 0.5 ? 0xc0573a : 0x3d6f9e, { flatShading: true }), x, h + tall + 1.2, z); rf.rotation.y = ry;
  }

  if (HD) bhHouses(trackGroup, houseList);
  // a welcome sign by the start
  const wk = Math.round(6 / SPACING), wp = trackPoint(wk, edgeW(wk) + 2.5);
  for (const o of [-1.4, 1.4]) mesh(boxGeo, mat(0xffffff), wp.x + NRM[wk].x * o, P[wk].y + 1.3, wp.z + NRM[wk].z * o).scale.set(0.2, 2.6, 0.2);
  const ws = new T.Mesh(new T.PlaneGeometry(4.4, 2.75), new T.MeshStandardMaterial({ map: signTexture(['SUNNY BAY', 'have fun!'], '#8fe3c4', '#0d5c7a'), side: T.DoubleSide }));
  ws.position.set(wp.x, P[wk].y + 3.4, wp.z); ws.rotation.y = yawAt(wk) + Math.PI; addTo(ws); // faces the oncoming cars

  // ---- seaside dressing ----
  // bunting: little flags strung roof to roof along the hut alley and lamp to lamp on the promenade
  const flagCols = [0xe53935, 0xffffff, 0x1e88e5, 0xffd23f, 0x43a047, 0xff8fb1].map(h => new T.Color(h));
  const bPos = [], bCol = [];
  function bunting(pts) {
    let fi = 0;
    for (let n = 0; n < pts.length - 1; n++) {
      const a = pts[n], b = pts[n + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len > 26 || len < 2) continue;
      const flags = Math.floor(len / 0.9);
      for (let f = 0; f < flags; f++) {
        const u0 = f / flags, u1 = (f + 0.6) / flags, um = (u0 + u1) / 2;
        const at = u => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * len * 0.06, z: a.z + (b.z - a.z) * u });
        const p0 = at(u0), p1 = at(u1), pm = at(um), c = flagCols[(fi++) % flagCols.length];
        bPos.push(p0.x, p0.y, p0.z, pm.x, pm.y - 0.55, pm.z, p1.x, p1.y, p1.z);
        for (let v = 0; v < 3; v++) bCol.push(c.r, c.g, c.b);
      }
    }
  }
  {
    const pts = [];
    for (const h of BEACH.looseHuts) pts.push({ x: h.g.position.x, y: h.g.position.y + 6, z: h.g.position.z });
    bunting(pts);
    for (const [f0, f1] of promo) {
      const lp = [];
      for (let k = Math.round(f0 * N); k < Math.round(f1 * N); k += Math.round(14 / SPACING)) {
        if ((k / Math.round(14 / SPACING)) % 2 < 1) continue; // lamps only
        const kk = k % N, p = trackPoint(kk, edgeW(kk) + 2.2); if (HGT[kk] > 3) continue;
        lp.push({ x: p.x, y: P[kk].y + 4.3, z: p.z });
      }
      bunting(lp);
    }
    if (bPos.length) {
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bPos, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(bCol, 3)); bg.computeVertexNormals();
      const bm = new T.Mesh(bg, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8 })); bm.castShadow = true; tidy.add(bm);
    }
  }

  // the beach café by the start, on the sand: a kiosk with a striped awning, tables and parasols
  {
    const ck = secAt('Seafront promenade', 0.18), cp = trackPoint(ck, -(edgeW(ck) + 9)), cy = groundH(cp.x, cp.z), yaw = yawAt(ck) + Math.PI;
    const g = new T.Group(); g.position.set(cp.x, cy, cp.z); g.rotation.y = yaw; addTo(g);
    if (HD) {
      bhCafe(g, stripes[0]);
      const sign = new T.Mesh(new T.PlaneGeometry(3.6, 1.2), new T.MeshStandardMaterial({ map: signTexture(['CAFÉ'], '#ffffff', '#0d5c7a') }));
      sign.position.set(0, 4.1, 0.9); g.add(sign);
    } else {
    mesh(boxGeo, mat(0xfff3e0), 0, 1.6, 0, g).scale.set(6, 3.2, 3.6);
    mesh(boxGeo, mat(0x4fc3f7), 0, 1.6, 0, g).scale.set(6.05, 0.35, 3.65);
    mesh(boxGeo, mat(0x6d4c41), 0, 1.3, 1.81, g).scale.set(4.4, 0.15, 0.3); // counter
    mesh(boxGeo, mat(0x3e2723), 0, 2.2, 1.79, g).scale.set(4.2, 1.2, 0.05); // hatch
    const aw = mesh(boxGeo, stripes[0], 0, 3.25, 2.4, g); aw.scale.set(6.4, 0.06, 1.8); aw.rotation.x = 0.35;
    mesh(boxGeo, mat(0xffffff), 0, 3.3, 0, g).scale.set(6.3, 0.2, 3.9);
    const sign = new T.Mesh(new T.PlaneGeometry(3.6, 1.2), new T.MeshStandardMaterial({ map: signTexture(['CAFÉ'], '#ffffff', '#0d5c7a') }));
    sign.position.set(0, 4.1, 0.9); g.add(sign);
    // a giant ice-cream on the roof
    mesh(new T.ConeGeometry(0.5, 1.4, 10), mat(0xe0a96d), -2.2, 4.1, 0, g).rotation.x = Math.PI;
    mesh(new T.SphereGeometry(0.62, 12, 9), mat(0x8fe3c4), -2.2, 5.05, 0, g);
    for (let n = 0; n < 3; n++) {
      const tx = -3 + n * 3, tz = 5 + (n % 2) * 1.5;
      mesh(new T.CylinderGeometry(0.7, 0.7, 0.08, 12), mat(0xffffff), tx, 0.85, tz, g);
      mesh(boxGeo, mat(0xffffff), tx, 0.42, tz, g).scale.set(0.1, 0.85, 0.1);
      mesh(poleGeo, mat(0xffffff), tx, 1.3, tz, g);
      mesh(umbGeo, mat(pastel[n * 2 % pastel.length], { flatShading: true }), tx, 2.7, tz, g);
      for (const sx of [-1, 1]) mesh(boxGeo, mat(0x1e88e5), tx + sx * 1.1, 0.4, tz, g).scale.set(0.5, 0.8, 0.5);
    }
    }
  }

  // wooden groynes: low breakwaters running from the sand out into the sea along the promenade
  {
    const gM = mat(0x8d6e4b, { flatShading: true }), postG = new T.BoxGeometry(0.35, 1, 0.35);
    const runs = [[sec('Seafront promenade').from, sec('Beach-hut alley').from], [dtb.from + 0.75 * (dtb.to - dtb.from), 1]];
    for (const [f0, f1] of runs) for (let k = Math.round(f0 * N) + 6; k < Math.round(f1 * N) - 3; k += Math.round(42 / SPACING)) {
      const kk = k % N;
      for (let e = 3; e < 44; e += 1.1) {
        const p = trackPoint(kk, -(edgeW(kk) + e)), y = groundH(p.x, p.z);
        if (y < BEACH.seaY - 2.2) break;
        const post = mesh(postG, gM, p.x, y + 0.45, p.z); post.scale.y = 1.4 + (Math.floor(e) % 3 === 0 ? 0.5 : 0);
      }
      const a = trackPoint(kk, -(edgeW(kk) + 3)), b = trackPoint(kk, -(edgeW(kk) + 40)), ya = groundH(a.x, a.z), yb = Math.max(BEACH.seaY - 1.8, groundH(b.x, b.z));
      const plank = mesh(boxGeo, gM, (a.x + b.x) / 2, (ya + yb) / 2 + 0.55, (a.z + b.z) / 2);
      plank.scale.set(0.22, 0.8, Math.hypot(b.x - a.x, b.z - a.z, yb - ya)); plank.rotation.order = 'YXZ'; plank.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); plank.rotation.x = Math.atan2(ya - yb, Math.hypot(b.x - a.x, b.z - a.z));
    }
  }

  // red and yellow lifeguard flags either side of the tower
  for (const off of [-7, 7]) {
    const fp = new T.Vector3(off, 0, 0).applyAxisAngle(new T.Vector3(0, 1, 0), lyaw).add(tower.position), fy = groundH(fp.x, fp.z);
    mesh(boxGeo, mat(0xffffff), fp.x, fy + 1.8, fp.z).scale.set(0.12, 3.6, 0.12);
    const f = mesh(boxGeo, mat(0xe53935), fp.x, fy + 3.25, fp.z); f.scale.set(1.2, 0.35, 0.04); f.rotation.y = lyaw;
    const f2 = mesh(boxGeo, mat(0xfdd835), fp.x, fy + 2.9, fp.z); f2.scale.set(1.2, 0.35, 0.04); f2.rotation.y = lyaw;
  }

  // a line of buoys across the bay and off the promenade (they bob with the sea and sit on the sand when it drains)
  {
    const pts = [];
    for (let n = 0; n < 26; n++) {
      const k = n < 16 ? secAt('Round the bay', n / 16) : secAt('Seafront promenade', (n - 16) / 10), p = trackPoint(k, -(edgeW(k) + (n < 16 ? 55 : 48)));
      if (groundH(p.x, p.z) < BEACH.seaY - 0.6) pts.push({ x: p.x, z: p.z, floor: groundH(p.x, p.z), ph: rnd() * 6 });
    }
    const bgeo = new T.SphereGeometry(0.55, 10, 7), cols = [new T.Color(0xff5722), new T.Color(0xffffff)];
    const im = new T.InstancedMesh(bgeo, mat(0xffffff, { roughness: 0.4 }), pts.length); im.userData.dynamic = true; im.castShadow = true;
    pts.forEach((b, n) => im.setColorAt(n, cols[n % 2]));
    addTo(im); BEACH.buoys = { im, pts, m4: new T.Matrix4() };
  }

  // two kites flying over the beach on long strings (packed away when the wave comes)
  BEACH.kites = [];
  for (let n = 0; n < 2; n++) {
    const k = secAt(n ? 'Round the bay' : 'Seafront promenade', n ? 0.7 : 0.6), a = trackPoint(k, -(edgeW(k) + 12)), ay = groundH(a.x, a.z);
    const g = new T.Group(); g.userData.dynamic = true; tidy.add(g);
    const kg = new T.BufferGeometry(); kg.setAttribute('position', new T.Float32BufferAttribute([0, 1.3, 0, -0.9, 0, 0, 0, -1.6, 0, 0, 1.3, 0, 0, -1.6, 0, 0.9, 0, 0], 3)); kg.computeVertexNormals();
    const kite = new T.Mesh(kg, new T.MeshStandardMaterial({ color: n ? 0xffd23f : 0xe53935, side: T.DoubleSide, roughness: 0.7 })); g.add(kite);
    const tail = []; for (let b = 0; b < 5; b++) { const t = new T.Mesh(boxGeo, mat(n ? 0x1e88e5 : 0xffffff)); t.scale.set(0.5, 0.18, 0.05); g.add(t); tail.push(t); }
    const line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
    line.frustumCulled = false; g.add(line);
    mesh(boxGeo, mat(pastel[n + 2]), a.x, ay + 0.05, a.z, tidy).scale.set(1.2, 0.06, 2.2); // the flyer's towel
    BEACH.kites.push({ g, kite, tail, line, ax: a.x, ay: ay + 1, az: a.z, out: { x: -NRM[k].x, z: -NRM[k].z }, ph: n * 2.1 });
  }

  // the wrecked beach: seaweed, driftwood, planks off the huts, flattened umbrellas and starfish, strewn over
  // everything the wave reached
  {
    const weedM = mat(0x4b6b2a, { flatShading: true }), weed2M = mat(0x6b7a2e, { flatShading: true }), driftM = mat(0xa89070, { flatShading: true });
    const starShape = new T.Shape(); for (let v = 0; v < 10; v++) { const r = v % 2 ? 0.22 : 0.6, a = v / 10 * 6.283; v ? starShape.lineTo(Math.sin(a) * r, Math.cos(a) * r) : starShape.moveTo(0, r); }
    const starG = new T.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: false }); starG.rotateX(-Math.PI / 2);
    const starMs = [mat(0xff7043), mat(0xff8fb1), mat(0xffb300)], logG = new T.CylinderGeometry(0.3, 0.38, 1, 6);
    let placed = 0;
    for (let n = 0; n < 900 && placed < 230; n++) {
      const k = Math.floor(rnd() * N); if (HGT[k] > 2.5) continue;
      const lat = (rnd() < 0.55 ? -1 : 1) * (edgeW(k) + 1.5 + rnd() * 26), p = trackPoint(k, lat), y = groundH(p.x, p.z);
      if (y > 2.6 || y < BEACH.seaY + 0.3 || !clearOfRoad(p.x, p.z, 1.2)) continue;
      placed++;
      const r = rnd();
      if (r < 0.4) { const w = mesh(new T.IcosahedronGeometry(0.7 + rnd() * 0.6, 0), rnd() < 0.5 ? weedM : weed2M, p.x, y + 0.05, p.z, wreckSet); w.scale.set(1.6, 0.25, 1); w.rotation.y = rnd() * 6; }
      else if (r < 0.58) { const l = mesh(logG, driftM, p.x, y + 0.3, p.z, wreckSet); l.scale.y = 2.5 + rnd() * 3; l.rotation.set(Math.PI / 2, rnd() * 6, 0, 'YXZ'); }
      else if (r < 0.75) { const pl = mesh(boxGeo, mat(pastel[Math.floor(rnd() * pastel.length)]), p.x, y + 0.08, p.z, wreckSet); pl.scale.set(0.3, 0.1, 1.6 + rnd() * 1.4); pl.rotation.set(0, rnd() * 6, (rnd() - 0.5) * 0.3); }
      else if (r < 0.85) { const u = mesh(umbGeo, mat(pastel[Math.floor(rnd() * pastel.length)], { flatShading: true }), p.x, y + 0.5, p.z, wreckSet); u.rotation.set(1.3 + rnd() * 0.4, rnd() * 6, 0, 'YXZ'); }
      else { const st = mesh(starG, starMs[Math.floor(rnd() * 3)], p.x, y + 0.04, p.z, wreckSet); st.rotation.y = rnd() * 6; }
    }
  }

  // on the land: round cartoon trees among the bushes, and flowers in the grass beside the road
  {
    // instanced (one draw for all trunks, one for all crowns), so a whole wood costs two draws
    const tr = [];
    for (let n = 0; n < 110; n++) {
      const x = minX - 120 + rnd() * (maxX - minX + 200), z = minZ - 60 + rnd() * (maxZ - minZ + 140), h = groundH(x, z);
      if (h < BEACH.seaY + 3 || !clearOfRoad(x, z, 5)) continue;
      const nr = near(x, z); if (nr.lat < 0 && !((nr.i / N) >= landFrom && (nr.i / N) < landTo)) continue;
      tr.push([x, h, z, 0.8 + rnd() * 0.7, rnd() * 6, Math.floor(rnd() * 3)]);
    }
    const crownCols = [0x4caf50, 0x66bb6a, 0x8bc34a];
    if (HD) bhTrees(trackGroup, tr, crownCols.map(c => new T.Color(c).multiplyScalar(0.85).getHex())); else {
    const tTrunks = new T.InstancedMesh(new T.CylinderGeometry(0.3, 0.45, 3, 6), mat(0x8d6e4b), tr.length);
    const tCrowns = new T.InstancedMesh(new T.IcosahedronGeometry(2.2, 0), mat(0xffffff, { flatShading: true }), tr.length);
    const crownColsC = crownCols.map(h => new T.Color(h)), tm = new T.Matrix4(), tq = new T.Quaternion(), tv = new T.Vector3(), ts = new T.Vector3();
    tr.forEach(([x, h, z, sc, ry, ci], n) => {
      tTrunks.setMatrixAt(n, tm.compose(tv.set(x, h + 1.5 * sc, z), tq.identity(), ts.setScalar(sc)));
      tCrowns.setMatrixAt(n, tm.compose(tv.set(x, h + 3.8 * sc, z), tq.setFromAxisAngle(ts.set(0, 1, 0), ry), ts.set(sc, sc * 1.1, sc)));
      tCrowns.setColorAt(n, crownColsC[ci]);
    });
    for (const im of [tTrunks, tCrowns]) { im.castShadow = im.receiveShadow = true; im.userData.dynamic = true; addTo(im); }
    }
    const fl = [], fcols = [0xffffff, 0xffeb3b, 0xff8fb1, 0xc9a4ff, 0xff7043].map(h => new T.Color(h));
    for (let n = 0; n < 2600 && fl.length < 520; n++) {
      const k = Math.floor(rnd() * N), p = trackPoint(k, edgeW(k) + 1.5 + rnd() * 30), h = groundH(p.x, p.z);
      if (h < BEACH.seaY + 3 || !clearOfRoad(p.x, p.z, 1)) continue;
      fl.push([p.x, h + 0.15, p.z]);
    }
    const fim = new T.InstancedMesh(new T.IcosahedronGeometry(0.22, 0), mat(0xffffff), fl.length), m4 = new T.Matrix4();
    fl.forEach((f, n) => { m4.makeTranslation(f[0], f[1], f[2]); fim.setMatrixAt(n, m4); fim.setColorAt(n, fcols[n % fcols.length]); });
    fim.userData.dynamic = true; addTo(fim); // one draw (not chopped into areas): tiny and everywhere
  }

  // islands on the horizon, off to either side of the bay, so the sea has somewhere to go
  {
    const mk = secAt('Round the bay', 0.5), ox = -NRM[mk].x, oz = -NRM[mk].z, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const isl = [[-0.9, 760, 70, 26], [0.75, 820, 110, 38], [1.15, 700, 45, 18]];
    const ig = new T.Group(); ig.userData.dynamic = true; addTo(ig); BEACH.islands = ig; // (the photo sky has its own islands: 39-beach-sky.js hides these)
    for (const [ang, d, r, h] of isl) {
      const dx = ox * Math.cos(ang) - oz * Math.sin(ang), dz = ox * Math.sin(ang) + oz * Math.cos(ang), x = cx + dx * d, z = cz + dz * d;
      const hill = mesh(new T.ConeGeometry(r, h, 9, 2), mat(0x5aa64a, { flatShading: true }), x, BEACH.seaY + h / 2 - 2, z, ig); hill.scale.z = 0.6; hill.rotation.y = rnd() * 6;
      mesh(new T.CylinderGeometry(r * 1.02, r * 1.08, 3, 9), mat(0xe8cf92, { flatShading: true }), x, BEACH.seaY - 0.5, z, ig).scale.z = 0.62;
    }
  }

  if (HD) { bhFlush(); bhMergeCells(trackGroup); bhMergeCells(tidy, 400); }
  bakeColours(trackGroup, 140); bakeColours(tidy, 400); bakeColours(wreckSet, 400);
  mergeStatic(tidy); mergeStatic(wreckSet);
  themeTick = (dt, t) => beachTick(dt, t);
};

// Animate the beach: gulls idle and circle, boats bob, balls wobble, the lighthouse turns.
function beachTick(dt, t) {
  const B = BEACH;
  for (const g of B.gulls) {
    if (g.flee) {
      // every gull takes off at once and heads inland, climbing (the wave's first clue)
      const f = g.flee; f.t += dt;
      const sp = Math.min(14, f.t * 9);
      g.g.position.x += f.dx * sp * dt; g.g.position.z += f.dz * sp * dt; g.g.position.y += (f.t < 1.2 ? 7 : 2.5) * dt;
      g.g.rotation.set(-0.25, Math.atan2(f.dx, f.dz), 0);
      const flap = Math.sin(t * 16 + g.ph) * 0.7; g.wl.rotation.z = flap; g.wr.rotation.z = -flap;
      g.g.visible = f.t < 25;
    } else if (g.flying) {
      const a = t * g.spd + g.ph;
      g.g.position.set(g.home.x + Math.cos(a) * g.r, g.home.y + Math.sin(a * 2.3) * 1.5, g.home.z + Math.sin(a) * g.r);
      g.g.rotation.y = -a; g.g.rotation.z = -0.35;
      const flap = Math.sin(t * 7 + g.ph) * 0.35; g.wl.rotation.z = flap; g.wr.rotation.z = -flap;
    } else {
      g.hopT -= dt;
      g.head.position.y = 0.62 + Math.max(0, Math.sin(t * 3 + g.ph)) * 0.05;
      if (g.hopT < 0) { g.hopT = 2 + Math.random() * 5; g.g.rotation.y += (Math.random() - 0.5) * 2; }
    }
  }
  for (const b of B.boats) { b.ph += dt; b.g.position.y = Math.max(b.floor + 0.3, B.water.position.y + Math.sin(b.ph * 1.3) * 0.18 - 0.1); b.g.rotation.z = Math.sin(b.ph) * 0.06; b.g.rotation.x = Math.sin(b.ph * 0.7) * 0.03; }
  for (const b of B.balls) if (!b.swept) { b.m.position.y = b.y + Math.abs(Math.sin(t * 1.6 + b.ph)) * 0.25; b.m.rotation.y = t * 0.4 + b.ph; }
  if (B.beam) B.beam.rotation.y = t * 0.8;
  if (B.waterU) B.waterU.uTime.value = t;
  // the tidy beach before the wave, the wrecked one after it (the swap happens inside the wave's spray)
  const wrecked = typeof tsu !== 'undefined' && tsu.on && !!tsu.wreck;
  if (B.tidy) { B.tidy.visible = !wrecked; B.wreckSet.visible = wrecked; }
  if (B.buoys) {
    const { im, pts, m4 } = B.buoys, wy = B.water.position.y;
    pts.forEach((b, n) => { m4.makeTranslation(b.x, Math.max(b.floor + 0.45, wy + Math.sin(t * 1.4 + b.ph) * 0.15 + 0.1), b.z); im.setMatrixAt(n, m4); });
    im.instanceMatrix.needsUpdate = true;
  }
  if (B.kites && !wrecked) for (const k of B.kites) {
    const sway = Math.sin(t * 0.6 + k.ph), x = k.ax + k.out.x * 22 + k.out.z * sway * 6, z = k.az + k.out.z * 22 - k.out.x * sway * 6, y = k.ay + 24 + Math.sin(t * 0.9 + k.ph) * 2.5;
    k.kite.position.set(x, y, z); k.kite.rotation.set(0, Math.atan2(k.out.x, k.out.z), Math.sin(t * 1.7 + k.ph) * 0.3);
    k.tail.forEach((b, n) => b.position.set(x - k.out.x * 0.4 * n + Math.sin(t * 3 + n) * 0.3, y - 1.8 - n * 0.75, z - k.out.z * 0.4 * n));
    const lp = k.line.geometry.attributes.position; lp.setXYZ(0, k.ax, k.ay, k.az); lp.setXYZ(1, x, y - 1.5, z); lp.needsUpdate = true;
  }
  if (B.clouds) B.clouds.rotation.y = t * 0.004;
}
// the lighthouse beam's soft light: brightest at the lamp, fading along it (uv.y, 0 at the lamp), and fading where
// you see the cone side-on at its edges, so there's never a hard outline; a faint drift of dust along it
function beachBeamMat(k) {
  return new T.ShaderMaterial({
    uniforms: { uK: { value: k }, uT: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uK; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float along = vUv.y; float face = abs(dot(normalize(vN), normalize(vV))); float soft = pow(face, 1.5); float fade = pow(1.0 - along, 1.3) * smoothstep(0.0, 0.03, along); float dust = 0.85 + 0.15 * sin(along * 60.0 + vUv.x * 25.0); gl_FragColor = vec4(vec3(1.0, 0.96, 0.78) * soft * fade * dust * 0.85 * uK, 1.0); }',
  });
}
window.__beach = BEACH; // for tests and the track preview tool
window.__beachDef = null;
// set-design screenshots (tools/set-shots.mjs): render one frame from a chosen spot with the real
// graphics path (fancy: bloom, tone mapping, shadows) and hand back the picture
BEACH.snap = (cx, cy, cz, lx, ly, lz, fov = 50) => {
  const far = camera.far, f0 = camera.fov;
  camera.far = 2000; camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.set(cx, cy, cz); camera.up.set(0, 1, 0); camera.lookAt(lx, ly, lz);
  camTarget.set(lx, ly, lz);
  draw();
  const url = renderer.domElement.toDataURL('image/png');
  camera.far = far; camera.fov = f0; camera.updateProjectionMatrix();
  return url;
};

// The ground's look, worked out per pixel so it costs no extra geometry: steep faces become layered
// sandstone (so the stepped cliffs read as chunky cartoon rock, not dark walls), and soft patches of
// lighter and darker colour break up the big flat areas of grass and sand.
function beachGroundMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  m.userData.keep = true;
  const L = BEACH_LOOK;
  m.onBeforeCompile = sh => {
    sh.uniforms.uRock = { value: new T.Color(L.rock) }; sh.uniforms.uRockDark = { value: new T.Color(L.rockDark) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform vec3 uRock, uRockDark;
float bHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bHash(i), bHash(i + vec2(1, 0)), f.x), mix(bHash(i + vec2(0, 1)), bHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 fn = normalize(cross(dFdx(vWP), dFdy(vWP)));
  float steep = smoothstep(0.55, 0.8, 1.0 - abs(fn.y));
  float band = fract(vWP.y * 0.55 + bNoise(vWP.xz * 0.05) * 0.8);
  vec3 rock = mix(uRock, uRockDark, (smoothstep(0.62, 0.7, band) * (1.0 - smoothstep(0.86, 0.94, band))) * 0.6 + bNoise(vWP.xz * 0.21 + vWP.y * 0.4) * 0.4);
  rock *= 0.9 + 0.2 * bNoise(vWP.xz * 0.3 + vWP.y);
  float patches = bNoise(vWP.xz * 0.045) * 0.6 + bNoise(vWP.xz * 0.17) * 0.4;
  diffuseColor.rgb *= 0.9 + 0.2 * patches;
  // (look pass 12-21) close-up detail: the grass gets clumps, darker tufts and paler dry patches, the sand fine
  // speckle and wind ripples, the rock cracks and ledges; it fades out with distance so nothing shimmers
  {
    float dist = length(vViewPosition), near = 1.0 - smoothstep(25.0, 140.0, dist), mid = 1.0 - smoothstep(80.0, 420.0, dist);
    vec3 c = diffuseColor.rgb; float gl = c.g - max(c.r, c.b);           // how green the ground is here
    float grass = smoothstep(0.02, 0.12, gl), sand = smoothstep(0.05, 0.2, c.r - c.b) * (1.0 - grass);
    float tuft = bNoise(vWP.xz * 1.7) * 0.5 + bNoise(vWP.xz * 4.3) * 0.3 + bNoise(vWP.xz * 11.0) * 0.2;
    float clump = bNoise(vWP.xz * 0.6);
    vec3 gc = c * (0.8 + 0.35 * tuft * near + 0.12 * (clump - 0.5) * mid);
    gc = mix(gc, gc * vec3(1.18, 1.08, 0.72), smoothstep(0.62, 0.8, bNoise(vWP.xz * 0.09 + 7.0)) * 0.55);   // dry, sunny patches
    gc = mix(gc, gc * vec3(0.75, 0.85, 0.7), smoothstep(0.65, 0.85, clump) * 0.5);                          // lush darker clumps
    gc *= mix(vec3(1.07, 1.0, 0.78), vec3(0.86, 0.97, 0.96), bNoise(vWP.xz * 0.011 + 3.0));                 // big soft swathes: warmer and cooler meadow (so it isn't one flat green)
    float rip = sin(dot(vWP.xz, vec2(0.83, 0.55)) * 2.4 + bNoise(vWP.xz * 0.35) * 5.0) * 0.5 + 0.5;
    vec3 sc = c * (0.93 + 0.1 * rip * near + 0.1 * (bNoise(vWP.xz * 9.0) - 0.5) * near);
    diffuseColor.rgb = mix(mix(c, sc, sand), gc, grass);
    float crack = smoothstep(0.08, 0.0, abs(bNoise(vec2(vWP.x + vWP.z, vWP.y * 2.2) * 0.35) - 0.5)) * 0.35;
    float ledge = smoothstep(0.45, 0.5, fract(vWP.y * 0.32 + bNoise(vWP.xz * 0.08))) * 0.18;
    rock *= 1.0 - crack * mid - ledge + 0.12 * (bNoise(vec2(vWP.x + vWP.z, vWP.y) * 1.3) - 0.5) * near;
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, rock, steep);
}`);
  };
  return m;
}

// The sea's look: it knows how deep it is everywhere (from the ground heights), so it is pale turquoise
// in the shallows, deep blue far out, and white foam laps wherever it meets the land. The foam follows
// the water line as the sea drains and floods back in. Two sizes of ripple hide the repeating pattern.
function beachBlankTex() { if (!BEACH.blank) { BEACH.blank = new T.DataTexture(new Uint8Array([128, 160, 170, 255]), 1, 1); BEACH.blank.needsUpdate = true; } return BEACH.blank; }
function beachWaterMaterial(g) {
  const { hs, nx, nz, x0, z0, G } = g, W = nx + 1, H = nz + 1, data = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) data[i] = Math.round(Math.min(1, Math.max(0, (hs[i] + 16) / 24)) * 255);
  const tex = new T.DataTexture(data, W, H, T.RedFormat, T.UnsignedByteType);
  tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  const L = BEACH_LOOK, m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.05, normalMap: waterNormal,
    normalScale: new T.Vector2(0.45, 0.45), transparent: true, opacity: 0.86 });
  m.userData.keep = true;
  const U = BEACH.waterU = { uGround: { value: tex }, uBox: { value: new T.Vector4(x0, z0, 1 / G, 0) }, uSize: { value: new T.Vector2(W, H) },
    uTime: { value: 0 }, uSeaY: { value: BEACH.seaY }, uPano: { value: beachBlankTex() }, uPanoOn: { value: 0 }, uPanoK: { value: new T.Vector2(1, 0) }, uMurk: { value: new T.Color(L.murk) }, uShallow: { value: new T.Color(L.shallow) }, uMid: { value: new T.Color(L.mid) }, uDeep: { value: new T.Color(L.deep) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform sampler2D uGround; uniform vec4 uBox; uniform vec2 uSize; uniform float uTime, uSeaY; uniform vec3 uShallow, uMid, uDeep, uMurk;
uniform sampler2D uPano; uniform float uPanoOn; uniform vec2 uPanoK;
vec3 bPanoAt(vec3 d) { d = normalize(d); vec3 c = texture2D(uPano, vec2(fract(0.5 + atan(d.z, d.x) / 6.2831853), 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.1415927)).rgb;
  if (uPanoK.y > 0.5) { vec3 y = clamp(c, 0.0, 0.985), A = y * 0.983729 - 1.0, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537; c = (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A) * 0.6 * uPanoK.x; }
  return c; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 guv = ((vWP.xz - uBox.xy) * uBox.z + 0.5) / uSize;
  float gy = -40.0;
  if (guv.x > 0.0 && guv.x < 1.0 && guv.y > 0.0 && guv.y < 1.0) gy = texture2D(uGround, guv).r * 24.0 - 16.0;
  float dep = vWP.y - gy;
  vec3 wc = mix(uShallow, uMid, smoothstep(0.2, 2.6, dep));
  wc = mix(wc, uDeep, smoothstep(4.0, 16.0, dep));
  float wob = sin(vWP.x * 0.31 + uTime * 1.3) * sin(vWP.z * 0.27 - uTime * 1.05);
  float edge = 1.0 - smoothstep(0.12, 0.5 + 0.14 * wob, dep);
  // the flood after the wave is murkier, and only the true seashore gets rolling lines of surf
  float flood = smoothstep(0.6, 1.6, vWP.y - uSeaY);
  wc = mix(wc, uMurk, flood * 0.7);
  float rollers = smoothstep(0.8, 0.97, sin(dep * 4.5 - uTime * 2.0 + wob)) * (1.0 - smoothstep(0.4, 1.4, dep)) * (1.0 - flood);
  float foam = clamp(max(edge * (1.0 - 0.5 * flood), rollers * 0.75), 0.0, 1.0);
  diffuseColor.rgb = mix(wc, vec3(1.0), foam);
  diffuseColor.a = max(max(diffuseColor.a * mix(0.6, 1.0, smoothstep(0.0, 1.8, dep)), foam * 0.95), smoothstep(1.5, 4.0, dep) * 0.92); // deep water stays water even in the see-through flood
}`)
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\n{ vec3 farC = uPanoOn > 0.5 ? bPanoAt(vWP - cameraPosition) : fogColor; float ff = smoothstep(180.0, 720.0, length(vViewPosition));\n gl_FragColor.rgb = mix(gl_FragColor.rgb, farC, ff * (uPanoOn > 0.5 ? 1.0 : 0.9)); // far sea melts into the haze (or the photo sky\'s own sea)\n#include <fog_fragment>\n if (uPanoOn > 0.5) gl_FragColor.rgb = mix(gl_FragColor.rgb, farC, ff); }\n#endif')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.6, smoothstep(0.6, 1.6, vWP.y - uSeaY)); // the flood: less mirror-like')
      .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps).replace(/texture2D\( normalMap, vNormalMapUv \)\.xyz \* 2\.0 - 1\.0;/g, 'mix(texture2D( normalMap, vNormalMapUv ).xyz * 0.6 + texture2D( normalMap, vNormalMapUv * 0.29 + vec2(0.37, 0.61) ).xyz * 0.4, vec3(0.5, 0.5, 1.0), smoothstep(60.0, 260.0, length(vViewPosition))) * 2.0 - 1.0;'); // ripples fade out far away, so no grid on the horizon
  };
  return m;
}

// Bake plain-coloured scenery into a few big meshes. The usual merge keeps one mesh per colour per area,
// so a cheerful seaside (dozens of pastel colours) costs hundreds of draws; here every plain, matt piece
// in an area becomes one mesh with its colour painted on its corners. Skips anything that moves
// (userData.dynamic), glows, shines, is see-through, has a picture on it, or is already vertex-coloured.
function bakeColours(root, cell) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), mtx = new T.Matrix4(), groups = new Map(), victims = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    for (let a = o; a && a !== root; a = a.parent) if (a.userData.dynamic) return;
    const m = o.material;
    if (m.type !== 'MeshStandardMaterial' || m.map || m.normalMap || m.vertexColors || m.transparent || m.userData.keep || m.metalness > 0.01 || m.emissive.getHex() !== 0 || m.side !== T.FrontSide) return;
    const g = o.geometry; if (!g.attributes.position || !g.attributes.normal || g.morphAttributes.position) return;
    g.computeBoundingSphere();
    const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
    const key = [m.flatShading, o.castShadow, o.receiveShadow, Math.floor(c.x / cell), Math.floor(c.z / cell)].join('#');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    let total = 0; const parts = [];
    for (const o of list) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      mtx.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mtx);
      parts.push([g, o.material.color]); total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let off = 0;
    for (const [g, c] of parts) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3);
      for (let k = 0; k < n; k++) { col[(off + k) * 3] = c.r; col[(off + k) * 3 + 1] = c.g; col[(off + k) * 3 + 2] = c.b; }
      off += n; g.dispose();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const m0 = list[0].material, mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: m0.flatShading }));
    mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow;
    root.add(mesh);
    for (const o of list) victims.push(o);
  }
  for (const o of victims) { o.parent.remove(o); if (o.geometry !== boxGeo) o.geometry.dispose(); o.material.dispose(); }
}
