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
KITS.beach = function (def) {
  curTrack.fallText = 'went for a paddle';
  curTrack.sky = { fancy: 0x9fdcff, simple: 0x8fd6ff, fogNear: 320, fogFar: 950 };
  BEACH.gulls = []; BEACH.boats = []; BEACH.balls = []; BEACH.looseHuts = [];
  const secAt = (name, t = 0) => {
    const s = (def.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
    return Math.round((s.from + (s.to - s.from) * t) * N) % N;
  };
  const sec = name => (def.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
  const bayTo = sec('Harbour corner').to;
  const dtb = sec('Down to the beach'), landFrom = sec('Cliff hairpins').from, landTo = dtb.from + 0.7 * (dtb.to - dtb.from);
  const edgeW = k => ROAD_W + SH[k];

  // ---- the road ----
  const cRoad = new T.Color(0x5a5d63), cLine = new T.Color(0xf4f1e6), cSand = new T.Color(0xf1d898), cGrass = new T.Color(0x76c15a);
  const cBlue = new T.Color(0x2f8fdc), cRed = new T.Color(0xe53935), cWhite = new T.Color(0xffffff), cBoard = new T.Color(0xc79a63);
  const high = k => smooth01((HGT[k] - 4) / 6); // 0 on the beach, 1 up on the cliffs
  ribbon(k => -edgeW(k), k => edgeW(k), 0, k => cSand.clone().lerp(cGrass, high(k)).lerp(cBoard, NARROW[k]));
  ribbon(k => -ROAD_W, k => ROAD_W, 0.03, () => cRoad);
  const kerb = (k, i) => ((i >> 2) % 2 ? (HGT[k] > 4 ? cRed : cBlue) : cWhite);
  ribbon(k => ROAD_W - 0.9, k => ROAD_W, 0.06, kerb);
  ribbon(k => -ROAD_W, k => -ROAD_W + 0.9, 0.06, kerb);
  ribbon(k => -0.22, k => 0.22, 0.05, (k, i) => ((i >> 2) % 2 ? cRoad : cLine));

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
  let lastSea = false; // set by groundH: the point is on the sea side of the road
  const groundH = (x, z) => {
    const { i, d, lat } = near(x, z), f = i / N, e = d - edgeW(i), ry = HGT[i];
    lastSea = false;
    if (e < 0) return ry - 0.7; // under the road and verge
    const seaSide = lat < 0 && !(f >= landFrom && f < landTo);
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
  const cWet = new T.Color(0xc9a86a), cDry = new T.Color(0xf4dc9c), cLand = new T.Color(0x6cbf55), cRock = new T.Color(0x9b8b78), cDeep = new T.Color(0x8a7a58);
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
  const terrain = new T.Mesh(tg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  terrain.receiveShadow = true; addTo(terrain);
  // everything past the edge of the land mesh is open sea floor
  const floor = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x7a6c4e, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -14; addTo(floor);

  // ---- the sea ----
  waterNormal = makeWaterNormal(90);
  const water = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshStandardMaterial({
    color: 0x1fb3c9, roughness: 0.06, metalness: 0.05, normalMap: waterNormal, normalScale: new T.Vector2(0.45, 0.45), transparent: true, opacity: 0.86 }));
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

  // beach huts: a striped box with a pitched roof, facing the road
  const roofGeo = new T.ConeGeometry(2.3, 1.4, 4); roofGeo.rotateY(Math.PI / 4);
  function hut(x, z, yaw, colour) {
    const y = groundH(x, z), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; addTo(g);
    const body = mat(colour), trim = mat(0xffffff);
    mesh(boxGeo, body, 0, 1.6, 0, g).scale.set(3, 3.2, 3);
    for (const sx of [-0.9, 0.9]) mesh(boxGeo, trim, sx, 1.6, 0, g).scale.set(0.35, 3.22, 3.02);
    mesh(boxGeo, mat(0x6d4c41), 0, 1.2, 1.52, g).scale.set(1.1, 2.1, 0.05); // door
    mesh(roofGeo, mat(0xf5f0e8), 0, 3.9, 0, g).scale.set(1, 1, 1.05);
    mesh(boxGeo, mat(0xd7b98a), 0, 0.1, 1.9, g).scale.set(3.2, 0.2, 1.2); // little deck
    return g;
  }
  // palm tree: a leaning trunk of rings and a crown of leaves
  const ringGeo = new T.CylinderGeometry(0.32, 0.4, 1.3, 7), leafGeo = new T.BoxGeometry(0.9, 0.12, 4.2), nutGeo = new T.SphereGeometry(0.32, 6, 5);
  const trunkM = mat(0x9c7a52), leafM = mat(0x3fa34d, { flatShading: true }), nutM = mat(0x6d4c2f);
  function palm(x, z, h = 7) {
    const y = groundH(x, z), lean = (rnd() - 0.5) * 0.5, dir = rnd() * 6.28;
    let px = x, pz = z, py = y;
    const n = Math.round(h / 1.2);
    for (let s = 0; s < n; s++) {
      const r = mesh(ringGeo, trunkM, px, py + 0.6, pz); r.rotation.set(Math.cos(dir) * lean * s / n, 0, Math.sin(dir) * lean * s / n);
      px += Math.sin(dir) * lean * 0.35 * s / n; pz += Math.cos(dir) * lean * 0.35 * s / n; py += 1.15;
    }
    for (let l = 0; l < 7; l++) {
      const a = l / 7 * 6.28 + rnd() * 0.3, leaf = mesh(leafGeo, leafM, px + Math.sin(a) * 1.8, py + 0.1, pz + Math.cos(a) * 1.8);
      leaf.rotation.set(0.45, a, 0, 'YXZ');
    }
    for (let k = 0; k < 3; k++) mesh(nutGeo, nutM, px + Math.cos(k * 2.1) * 0.4, py - 0.2, pz + Math.sin(k * 2.1) * 0.4);
  }
  // beach umbrella with a towel under it
  const umbGeo = new T.ConeGeometry(2.1, 0.9, 10), poleGeo = new T.CylinderGeometry(0.06, 0.06, 2.6, 5);
  function umbrella(x, z) {
    const y = groundH(x, z), colour = pastel[Math.floor(rnd() * pastel.length)];
    mesh(poleGeo, mat(0xffffff), x, y + 1.3, z);
    mesh(umbGeo, mat(colour, { flatShading: true }), x, y + 2.7, z).rotation.z = (rnd() - 0.5) * 0.3;
    const towel = mesh(boxGeo, mat(pastel[Math.floor(rnd() * pastel.length)]), x + 1, y + 0.05, z + 0.6);
    towel.scale.set(1.2, 0.06, 2.2); towel.rotation.y = rnd() * 3;
  }
  // sandcastle: a block with four turrets and a flag
  const turretGeo = new T.CylinderGeometry(0.35, 0.42, 1.1, 8), capGeo = new T.ConeGeometry(0.45, 0.5, 8), sandM = mat(0xe8c77c, { flatShading: true });
  function sandcastle(x, z) {
    const y = groundH(x, z);
    mesh(boxGeo, sandM, x, y + 0.4, z).scale.set(1.8, 0.8, 1.8);
    for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { mesh(turretGeo, sandM, x + a, y + 0.55, z + b); mesh(capGeo, sandM, x + a, y + 1.35, z + b); }
    mesh(boxGeo, mat(0xe53935), x + 0.2, y + 1.6, z).scale.set(0.4, 0.25, 0.03);
    mesh(boxGeo, mat(0x5d4037), x, y + 1.3, z).scale.set(0.05, 1.1, 0.05);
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
    const hull = mat(sail ? 0xffffff : pastel[Math.floor(rnd() * pastel.length)]);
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
  const ha = sec('Beach-hut alley'), hutStart = Math.round(ha.from * N), hutEnd = Math.round(sec('Round the bay').from * N + 0.25 * (sec('Round the bay').to - sec('Round the bay').from) * N);
  let hc = 0;
  // (Quentin, B18: far too many huts; the beach should look open and tempting) one row, land side only, spaced out
  for (let k = hutStart + 4; k < hutEnd; k += Math.max(3, Math.round(9 / SPACING))) for (const s of [1]) {
    const w = s * (edgeW(k) + 2.9), p = trackPoint(k, w);
    const h = hut(p.x, p.z, yawAt(k) + (s > 0 ? -Math.PI / 2 : Math.PI / 2), pastel[(hc++) % pastel.length]);
    // every other hut can be torn loose by the wave (kept out of the merge so it can move)
    if (hc % 2 === 0) { h.userData.dynamic = true; BEACH.looseHuts.push({ g: h, home: h.position.clone(), yaw: h.rotation.y }); }
  }
  // promenade: palms and blue lamp posts on the land side, a white sea rail on the sand side
  const lampM = mat(0x1e5aa8), globeM = mat(0xfffbe6, { emissive: 0xfff3c4, emissiveIntensity: 1.2 });
  const promo = [[0, sec('Beach-hut alley').from], [sec('Down to the beach').from + 0.6 * (sec('Down to the beach').to - sec('Down to the beach').from), 1], [sec('Lifeguard cliff jump').to, sec('Cliff road').from]];
  for (const [f0, f1] of promo) for (let k = Math.round(f0 * N); k < Math.round(f1 * N); k += Math.round(14 / SPACING)) {
    const kk = k % N;
    const p = trackPoint(kk, edgeW(kk) + 2.2), q = trackPoint(kk, -(edgeW(kk) + 0.4));
    if ((k / Math.round(14 / SPACING)) % 2 < 1) palm(p.x, p.z, 6 + rnd() * 3);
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
    const r = rnd();
    if (r < 0.3) umbrella(p.x, p.z); else if (r < 0.45) sandcastle(p.x, p.z); else if (r < 0.6) ball(p.x, p.z);
    else if (r < 0.8) gull(p.x, groundH(p.x, p.z), p.z, false);
  }
  // gulls on the hut roofs and the rail, and a few circling over the bay
  for (let n = 0; n < 4; n++) { const k = hutStart + Math.floor(rnd() * (hutEnd - hutStart)), p = trackPoint(k, edgeW(k) + 2.9); gull(p.x, groundH(p.x, p.z) + 4.4, p.z, false); }
  const bayMid = trackPoint(secAt('Round the bay', 0.5), -60);
  for (let n = 0; n < 7; n++) gull(bayMid.x, 18 + rnd() * 10, bayMid.z, true);

  // the lifeguard tower beside the sand kicker, on the sea side
  // rocks heaped at the foot of the cliff jump, so the drop reads as a ledge
  const lsec = sec('Lifeguard cliff jump'), dropK = Math.round((lsec.from + 46.5 / def.length) * N) % N; // the ledge is 45 m into the section
  for (let n = 0; n < 14; n++) {
    const side = n % 2 ? 1 : -1, kk = (dropK - 2 + Math.floor(rnd() * 4) + N) % N, p = trackPoint(kk, side * (edgeW(kk) + 1 + rnd() * 6));
    const r = mesh(new T.DodecahedronGeometry(1.4 + rnd() * 1.8), mat(0x9b8b78, { flatShading: true }), p.x, groundH(p.x, p.z) + 0.8 + rnd() * 2, p.z); r.rotation.set(rnd(), rnd(), rnd());
  }
  const lk = (dropK + Math.round(6 / SPACING)) % N, lp = trackPoint(lk, -(edgeW(lk) + 6)), ly = groundH(lp.x, lp.z), lyaw = yawAt(lk);
  const tower = new T.Group(); tower.position.set(lp.x, ly, lp.z); tower.rotation.y = lyaw; addTo(tower);
  const wood = mat(0xf5f5f5);
  for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) mesh(boxGeo, wood, a, 2.5, b, tower).scale.set(0.25, 5, 0.25);
  mesh(boxGeo, mat(0xe53935), 0, 6, 0, tower).scale.set(3.4, 2.2, 3.4);
  mesh(boxGeo, mat(0xffffff), 0, 6, 0, tower).scale.set(3.45, 0.5, 3.45);
  mesh(boxGeo, mat(0xffe082), 0, 7.3, 0, tower).scale.set(4, 0.3, 4);
  mesh(boxGeo, mat(0x8d6e63), 0, 8.6, 1.6, tower).scale.set(0.08, 2.6, 0.08);
  mesh(boxGeo, mat(0xe53935), 0.5, 9.5, 1.6, tower).scale.set(1, 0.6, 0.04);
  mesh(boxGeo, mat(0xfdd835), 0.5, 9.5, 1.62, tower).scale.set(0.5, 0.3, 0.04);
  for (let s = 0; s < 6; s++) mesh(boxGeo, wood, 0, 0.5 + s * 0.85, -2 - s * 0.35, tower).scale.set(1.2, 0.12, 0.4); // ladder steps
  // a yellow LIFEGUARD sign on the kicker so you know it's a jump
  const jk = secAt('Lifeguard cliff jump', 0.05), jp = trackPoint(jk, edgeW(jk) + 1.5);
  mesh(boxGeo, mat(0x5d4037), jp.x, P[jk].y + 1.2, jp.z).scale.set(0.2, 2.4, 0.2);
  const js = new T.Mesh(new T.PlaneGeometry(3, 1.9), new T.MeshStandardMaterial({ map: signTexture(['CLIFF', 'JUMP!'], '#ffd23f', '#c62828'), side: T.DoubleSide }));
  js.position.set(jp.x, P[jk].y + 3, jp.z); js.rotation.y = yawAt(jk) + Math.PI; addTo(js);

  // the ice-cream van by the start, on the land side
  const vk = (N - Math.round(30 / SPACING)) % N, vp = trackPoint(vk, edgeW(vk) + 4.5), vy = groundH(vp.x, vp.z);
  const van = new T.Group(); van.position.set(vp.x, vy, vp.z); van.rotation.y = yawAt(vk); addTo(van);
  mesh(boxGeo, mat(0xfff8f0), 0, 1.9, 0, van).scale.set(2.6, 2.6, 5.4);
  mesh(boxGeo, mat(0xff8fb1), 0, 0.9, 0, van).scale.set(2.65, 0.7, 5.45);
  mesh(boxGeo, mat(0x90caf9, { metalness: 0.3, roughness: 0.2 }), 0, 2.3, 2.71, van).scale.set(2.2, 0.9, 0.05);
  mesh(boxGeo, mat(0x4e342e), -1.31, 2.1, -0.6, van).scale.set(0.05, 1.2, 2.4); // serving hatch
  for (const [a, b] of [[-1.2, 1.7], [1.2, 1.7], [-1.2, -1.7], [1.2, -1.7]]) mesh(new T.CylinderGeometry(0.45, 0.45, 0.4, 10), mat(0x222222), a, 0.45, b, van).rotation.z = Math.PI / 2;
  mesh(new T.ConeGeometry(0.5, 1.3, 10), mat(0xe0a96d), 0, 3.6, 0, van).rotation.x = Math.PI;
  mesh(new T.SphereGeometry(0.62, 12, 9), mat(0xffc1d9), 0, 4.5, 0, van);
  mesh(new T.SphereGeometry(0.16, 8, 6), mat(0xe53935), 0, 5.15, 0, van);

  // a wooden pier out into the bay from the start of the beach
  const pk = secAt('Seafront promenade', 0.45), pierYaw = yawAt(pk) - Math.PI / 2;
  const pdx = -NRM[pk].x, pdz = -NRM[pk].z, pStart = trackPoint(pk, -(edgeW(pk) + 2));
  for (let s = 0; s < 22; s++) {
    const x = pStart.x + pdx * s * 4, z = pStart.z + pdz * s * 4;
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
  const cliffA = Math.round(sec('Cliff road').from * N), cliffB = Math.round(sec('Cliff hairpins').from * N);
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
    if (rnd() < 0.3) { const r = mesh(new T.DodecahedronGeometry(0.8 + rnd() * 1.4), rockM, x, h + 0.4, z); r.rotation.set(rnd(), rnd(), rnd()); }
    else { const b = mesh(new T.IcosahedronGeometry(1, 0), bushM, x, h + 0.6, z); b.scale.set(1.4 + rnd(), 1 + rnd() * 0.6, 1.4 + rnd()); }
  }

  // the lighthouse on the headland at the cliff corner
  const hk = secAt('Lighthouse', 0.5), hp = trackPoint(hk, -(edgeW(hk) + 10)), hy = P[hk].y - 0.7;
  mesh(new T.CylinderGeometry(9, 11, hy + 12, 9), mat(0x9b8b78, { flatShading: true }), hp.x, (hy - 12) / 2, hp.z); // rock it stands on
  mesh(new T.CylinderGeometry(9.05, 9.05, 0.3, 9), mat(0x6cbf55, { flatShading: true }), hp.x, hy + 0.15, hp.z);
  // the tower is its own moving group (pivot at its foot) so spectators can bomb it over (src/29-beach-smash.js)
  const lhG = new T.Group(); lhG.position.set(hp.x, hy, hp.z); lhG.userData.dynamic = true; addTo(lhG);
  for (let s = 0; s < 6; s++) mesh(new T.CylinderGeometry(2.6 - s * 0.18, 2.78 - s * 0.18, 3, 16), mat(s % 2 ? 0xe53935 : 0xffffff), 0, 1.5 + s * 3, 0, lhG);
  mesh(new T.CylinderGeometry(2.2, 2.2, 0.4, 16), mat(0x37474f), 0, 18.2, 0, lhG);
  mesh(new T.CylinderGeometry(1.4, 1.4, 2.2, 12), mat(0xfff59d, { emissive: 0xffee58, emissiveIntensity: 2 }), 0, 19.5, 0, lhG);
  mesh(new T.ConeGeometry(1.9, 1.8, 12), mat(0xe53935), 0, 21.5, 0, lhG);
  BEACH.lighthouse = { g: lhG, x: hp.x, y: hy, z: hp.z, k: hk };
  const beam = new T.Mesh(new T.CylinderGeometry(0.4, 5, 60, 12, 1, true), new T.MeshBasicMaterial({ color: 0xfff8c4, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide, fog: false }));
  beam.geometry.translate(0, 30, 0); beam.geometry.rotateZ(-Math.PI / 2);
  const beamG = new T.Group(); beamG.position.set(hp.x, hy + 19.5, hp.z); beamG.add(beam); beamG.userData.dynamic = true; beamG.userData.detail = true; addTo(beamG);
  BEACH.beam = beamG;

  // the seaside town on the land to the west, and a few houses inland: colourful, kept off the road
  const houseRoof = new T.ConeGeometry(3.6, 2.4, 4); houseRoof.rotateY(Math.PI / 4);
  for (let n = 0; n < 220; n++) {
    const x = minX - 200 + rnd() * 260, z = minZ - 20 + rnd() * (maxZ - minZ + 80), h = groundH(x, z);
    if (h < BEACH.seaY + 2 || !clearOfRoad(x, z, 8)) continue;
    const nr = near(x, z); if (nr.lat < 0 && !((nr.i / N) >= landFrom && (nr.i / N) < landTo)) continue;
    const ry = rnd() * 0.4 + (rnd() < 0.5 ? 0 : Math.PI / 2), tall = 3.5 + rnd() * 3;
    const hb = mesh(boxGeo, mat(pastel[Math.floor(rnd() * pastel.length)]), x, h + tall / 2, z); hb.scale.set(5, tall, 5); hb.rotation.y = ry;
    const rf = mesh(houseRoof, mat(rnd() < 0.5 ? 0xc0573a : 0x3d6f9e, { flatShading: true }), x, h + tall + 1.2, z); rf.rotation.y = ry;
  }

  // a welcome sign by the start
  const wk = Math.round(6 / SPACING), wp = trackPoint(wk, edgeW(wk) + 2.5);
  for (const o of [-1.4, 1.4]) mesh(boxGeo, mat(0xffffff), wp.x + TAN[wk].x * o, P[wk].y + 1.3, wp.z + TAN[wk].z * o).scale.set(0.2, 2.6, 0.2);
  const ws = new T.Mesh(new T.PlaneGeometry(4.4, 2.75), new T.MeshStandardMaterial({ map: signTexture(['SUNNY BAY', 'have fun!'], '#8fe3c4', '#0d5c7a'), side: T.DoubleSide }));
  ws.position.set(wp.x, P[wk].y + 3.4, wp.z); ws.rotation.y = yawAt(wk) + Math.PI / 2; addTo(ws);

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
}
window.__beach = BEACH; // for tests and the track preview tool
