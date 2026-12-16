// ---------- Theme kit: Starport Loop ----------
// A plain oval of floating road platforms in deep space, broken by gaps. Before every gap a kicker
// ramp throws you over it; miss and you drift off into space. A huge planet turns far below, stars
// all round, station modules float about, and ships cross the track (the ships move in
// src/28-starport.js; they are built here so they belong to the track and go when it is rebuilt).
//   Ground under the road comes from the road itself (P.y = 0 everywhere) plus starportGround below:
//   the kicker ramps, the empty gaps (the ground falls away steeply, so cars fly), and the cargo
//   hauler's deck when it is sailing through its gap.
const STARPORT = {
  lip: 1.8,        // kicker ramp height at the lip, metres
  kick: 10,        // kicker ramp length, metres
  gaps: [],        // { name, k0 (sample at the lip), x, z (lip centre), tx, tz, nx, nz, len }
  hauler: null,    // { g (group), gap, u (lateral offset of its middle from the road), half (half length), v (m/s), on }
  shuttles: [],    // { g, trail, x, z, vx, vz, live }
  shuttleAt: null, // where the shuttle swarm crosses: { k, x, z, nx, nz, tx, tz }
  mother: null,    // { g, bay, home: {x, z}, y }
  beacons: [],     // flashing posts at the gap lips: { m, gap }
  warn: [],        // amber hauler warning lights: { m }
  swarmWarn: [],   // shuttle lane warning lights: { m }
  stars: null, planet: null, ring: null, rocks: [],
};
// local coordinates of a point relative to a gap's lip: s metres along the road (+ = past the lip), lat metres to the left
function spLocal(g, x, z) { const dx = x - g.x, dz = z - g.z; return [dx * g.tx + dz * g.tz, dx * g.nx + dz * g.nz]; }
// is the cargo hauler's deck under (lat) in gap g? (its middle sits u metres across the road)
function spDeckAt(g, lat) {
  const h = STARPORT.hauler;
  return !!(h && h.on && h.gap === g && Math.abs(lat - h.u) < h.half);
}
// which gap (if any) a point is over: { g, s, lat } with s from -kick (ramp start) to len (far edge)
function spGapAt(x, z, k) {
  for (const g of STARPORT.gaps) {
    let dk = Math.abs(k - g.k0); if (dk > N / 2) dk = N - dk;
    if (dk * SPACING > g.len + STARPORT.kick + 30) continue;
    const [s, lat] = spLocal(g, x, z);
    if (s < -STARPORT.kick || s > g.len) continue;
    // over the road, or out on the hauler's deck beyond it (it can carry you off the side)
    if (Math.abs(lat) < ROAD_W + SHOULDER + 1.5 || (s > 0 && spDeckAt(g, lat))) return { g, s, lat };
  }
  return null;
}
function starportGround(x, z, k) {
  const hit = spGapAt(x, z, k); if (!hit) return null;
  const { g, s, lat } = hit, L = STARPORT.lip;
  if (s <= 0) return L * (s + STARPORT.kick) / STARPORT.kick; // up the kicker
  if (spDeckAt(g, lat)) return 0;                              // on the hauler's deck, flush with the road
  // nothing there: the ground falls away steeply from the lip and climbs back to the far edge, so cars
  // fly the gap (a smooth fall, never a step, so the physics never mistakes it for a teleport)
  // (only 6 m deep: a car is lost once it drops 1 m below the road, and the off-screen check looks at the ground under a car)
  return Math.max(-6, L - 5 * s, -5 * (g.len - s));
}

KITS.starport = function (def) {
  curTrack.fallText = 'drifted off into space';
  curTrack.night = true; // headlights on
  curTrack.sky = { fancy: 0x04050d, simple: 0x070a18, fogNear: 420, fogFar: 1100 };
  const S = STARPORT;
  S.gaps = []; S.shuttles = []; S.beacons = []; S.warn = []; S.swarmWarn = []; S.rocks = []; S.hauler = null; S.mother = null;
  const edgeW = k => ROAD_W + SH[k];
  const secAt = (name, m) => { const s = (def.sections || []).find(x => x.name === name) || { from: 0 }; return s.from * def.length + m; };
  const kOf = d => ((Math.round(d / SPACING) % N) + N) % N;
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.3, emissive: c, emissiveIntensity: 0.22, ...o }); // a little self-light: space is dark
  const glow = (c, o = {}) => new T.MeshBasicMaterial({ color: c, ...o });
  const mesh = (geo, m, x, y, z, parent) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (parent || trackGroup).add(o); return o; };

  // ---- the gaps ----
  for (const [name, at, len] of def.gaps || []) {
    const d = secAt(name, at), k0 = kOf(d), p = P[k0];
    S.gaps.push({ name, k0, x: p.x, z: p.z, tx: TAN[k0].x, tz: TAN[k0].z, nx: NRM[k0].x, nz: NRM[k0].z, len, kEnd: kOf(d + len) });
  }
  trackGroundHook = starportGround;
  // samples with no road under them (between each lip and the far edge)
  const hole = new Uint8Array(N);
  for (const g of S.gaps) for (let k = g.k0 + 1; ; k++) { const kk = k % N; if (kk === g.kEnd) break; hole[kk] = 1; }

  // ---- the platforms: deck plates, road, glowing edges, sides and underside, one run between gaps ----
  const runs = [];
  { let start = -1; for (let i = 0; i < N; i++) { const kk = (S.gaps.length ? (S.gaps[0].kEnd + i) : i) % N; if (!hole[kk]) { if (start < 0) start = i; } else if (start >= 0) { runs.push([start, i]); start = -1; } }
    if (start >= 0) runs.push([start, N + (S.gaps.length ? 0 : 1)]); }
  const base = S.gaps.length ? S.gaps[0].kEnd : 0;
  // a strip along a run: f1(k), f2(k) give its two edges as [x, y, z]
  const strip = (r, f1, f2, m, colorFn) => {
    const pos = [], col = [], idx = [];
    let n = 0;
    for (let i = r[0]; i <= r[1]; i++) {
      const k = (base + i) % N, a = f1(k), b = f2(k);
      pos.push(...a, ...b);
      if (colorFn) { const c = colorFn(k, i); col.push(c.r, c.g, c.b, c.r, c.g, c.b); }
      if (i < r[1]) { const j = n * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
      n++;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    if (colorFn) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const o = new T.Mesh(g, m); o.receiveShadow = true; return addTo(o);
  };
  const at = (k, lat, y) => [P[k].x + NRM[k].x * lat, P[k].y + y, P[k].z + NRM[k].z * lat];
  const cDeck = new T.Color(0x56658c), cDeck2 = new T.Color(0x4a587c), cRoad = new T.Color(0x6b7699), cLine = new T.Color(0xdfe6ff);
  const deckM = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.6, metalness: 0.2, emissive: 0x1a2440, emissiveIntensity: 1 });
  const sideM = new T.MeshStandardMaterial({ color: 0x1c2133, side: T.DoubleSide, roughness: 0.7, metalness: 0.4 });
  const edgeGlow = glow(0x3ee6ff, { side: T.DoubleSide }), lipGlow = glow(0xff4fa0, { side: T.DoubleSide });
  const THICK = 1.6;
  for (const r of runs) {
    strip(r, k => at(k, -edgeW(k), 0), k => at(k, edgeW(k), 0), deckM, (k, i) => ((i >> 3) % 2 ? cDeck : cDeck2));
    strip(r, k => at(k, -ROAD_W, 0.03), k => at(k, ROAD_W, 0.03), deckM, () => cRoad);
    strip(r, k => at(k, -0.22, 0.05), k => at(k, 0.22, 0.05), deckM, (k, i) => ((i >> 2) % 2 ? cRoad : cLine));
    for (const s of [-1, 1]) {
      strip(r, k => at(k, s * (edgeW(k) - 0.6), 0.06), k => at(k, s * edgeW(k), 0.06), edgeGlow);     // glowing edge
      strip(r, k => at(k, s * ROAD_W, 0.06), k => at(k, s * (ROAD_W - 0.35), 0.06), edgeGlow);         // road edge line
      strip(r, k => at(k, s * edgeW(k), 0), k => at(k, s * edgeW(k), -THICK), sideM);                 // side wall
    }
    strip(r, k => at(k, -edgeW(k), -THICK), k => at(k, edgeW(k), -THICK), sideM);                     // underside
    // end caps where a run meets a gap
    for (const i of [r[0], r[1]]) {
      const k = (base + i) % N, w = edgeW(k);
      const cap = mesh(boxGeo, sideM, ...at(k, 0, -THICK / 2)); cap.scale.set(2 * w, THICK, 0.3); cap.rotation.y = Math.atan2(TAN[k].x, TAN[k].z);
    }
    // thruster glows under the platform
    for (let i = r[0] + 6; i < r[1] - 4; i += 22) {
      const k = (base + i) % N;
      for (const s of [-1, 1]) { const t = mesh(new T.CylinderGeometry(0.9, 1.3, 1.2, 10), glow(0x6fb8ff), ...at(k, s * (edgeW(k) - 3), -THICK - 0.6)); t.castShadow = false; }
    }
  }

  // ---- kicker ramps and gap lips ----
  const kickM = mat(0x58607a), chevM = glow(0xffd23f), blackM = mat(0x15161c);
  for (const g of S.gaps) {
    const f = new T.Group(); f.position.set(g.x, P[g.k0].y, g.z); f.rotation.y = Math.atan2(g.tx, g.tz); addTo(f); // local +z = along the road, +x = right
    const W = 2 * edgeW(g.k0), K = S.kick, L = S.lip, tilt = Math.atan(L / K);
    const ramp = new T.Mesh(boxGeo, kickM); ramp.scale.set(W, 0.4, K / Math.cos(tilt)); ramp.position.set(0, L / 2 - 0.2, -K / 2); ramp.rotation.x = -tilt; ramp.castShadow = ramp.receiveShadow = true; f.add(ramp);
    for (let c = 0; c < 4; c++) for (const s of [-1, 1]) { // yellow chevrons pointing over the gap
      const z = -K + 1.6 + c * 2.2, y = L * (z + K) / K + 0.05;
      const ch = new T.Mesh(boxGeo, chevM); ch.scale.set(3.2, 0.05, 0.7); ch.position.set(s * 1.8, y, z); ch.rotation.set(-tilt, s * 0.6, 0); f.add(ch);
    }
    const face = new T.Mesh(boxGeo, blackM); face.scale.set(W, L + THICK, 0.5); face.position.set(0, (L - THICK) / 2, -0.25); f.add(face);
    const lip = new T.Mesh(boxGeo, lipGlow); lip.scale.set(W, 0.18, 0.5); lip.position.set(0, L + 0.02, -0.25); f.add(lip);
    // far edge glow, so you can see where to land
    const far = new T.Group(); far.position.set(g.x + g.tx * g.len, 0, g.z + g.tz * g.len); far.rotation.y = f.rotation.y; addTo(far);
    const fl = new T.Mesh(boxGeo, lipGlow); fl.scale.set(W, 0.12, 0.6); fl.position.set(0, 0.06, 0.3); far.add(fl);
    // flashing beacon posts at the lip
    for (const s of [-1, 1]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 4, 8), mat(0x9aa3bd)); post.position.set(s * (W / 2 + 0.8), 2, 0); f.add(post);
      const bulb = new T.Mesh(new T.SphereGeometry(0.6, 12, 8), glow(0xff4fa0)); bulb.position.set(s * (W / 2 + 0.8), 4.3, 0); f.add(bulb);
      bulb.userData.dynamic = true; S.beacons.push({ m: bulb, gap: g });
    }
    f.userData.dynamic = true; // beacons blink
  }

  // ---- the cargo hauler, sailing through the Hauler crossing gap ----
  const hg = S.gaps.find(g => g.name === 'Hauler crossing') || S.gaps[0];
  if (hg) {
    const half = 26, wide = hg.len + 3; // deck: 52 m long (across the road), as wide as the gap plus a little
    const g = new T.Group(); g.userData.dynamic = true; addTo(g);
    const hullM = mat(0x8a5a3c, { roughness: 0.7 }), hull2 = mat(0x5e3b29), deckMt = mat(0x4b5165), stripe = glow(0xffb02e);
    const hull = mesh(boxGeo, hullM, 0, -3.2, 0, g); hull.scale.set(wide, 6, half * 2);
    const keel = mesh(boxGeo, hull2, 0, -7.4, 0, g); keel.scale.set(wide * 0.7, 2.6, half * 1.8);
    const deck = mesh(boxGeo, deckMt, 0, -0.1, 0, g); deck.scale.set(wide + 0.2, 0.2, half * 2 + 0.2);
    for (const s of [-1, 1]) { const e = mesh(boxGeo, stripe, s * (wide / 2 - 0.3), 0.02, 0, g); e.scale.set(0.5, 0.1, half * 2); }
    for (let z = -half + 6; z < half - 4; z += 8) { const c = mesh(boxGeo, stripe, 0, 0.02, z, g); c.scale.set(wide * 0.6, 0.06, 0.5); }
    // bow and stern blocks below deck level, engines at the stern
    const bow = mesh(new T.ConeGeometry(wide * 0.55, 10, 4), hullM, 0, -3.5, half + 4.5, g); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.55);
    for (const s of [-1, 1]) {
      const eng = mesh(new T.CylinderGeometry(1.8, 2.2, 6, 12), mat(0x3b3f4d, { metalness: 0.6 }), s * wide * 0.28, -4, -half - 2.5, g); eng.rotation.x = Math.PI / 2;
      const fl = new T.Mesh(new T.ConeGeometry(1.7, 14, 12, 1, true), glow(0x7fd0ff, { transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); fl.position.set(s * wide * 0.28, -4, -half - 12); fl.rotation.x = -Math.PI / 2; g.add(fl);
    }
    // corner running lights
    const lights = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = mesh(new T.SphereGeometry(0.45, 10, 6), glow(sz > 0 ? 0x66ff88 : 0xff5544), sx * (wide / 2 - 0.4), 0.5, sz * (half - 0.6), g); l.castShadow = false; lights.push(l); }
    g.rotation.y = Math.atan2(hg.nx, hg.nz); // its length runs across the road (along the gap's left normal)
    S.hauler = { g, gap: hg, half, wide, u: -400, v: 0, on: false, lights };
    // amber warning lights on both platforms either side of the hauler gap
    for (const sAlong of [-S.kick - 3, hg.len + 3]) for (const s of [-1, 1]) {
      const lat = s * (ROAD_W + SHOULDER + 1.2), x = hg.x + hg.tx * sAlong + hg.nx * lat, z = hg.z + hg.tz * sAlong + hg.nz * lat;
      mesh(new T.CylinderGeometry(0.3, 0.3, 3, 8), mat(0x9aa3bd), x, 1.5, z);
      const b = mesh(new T.SphereGeometry(0.7, 12, 8), glow(0x553300), x, 3.4, z); b.userData.dynamic = true; b.castShadow = false; S.warn.push({ m: b });
    }
  }

  // ---- the shuttle swarm crosses the Shuttle lane, after its gap ----
  {
    const k = kOf(secAt('Shuttle lane', 52));
    S.shuttleAt = { k, x: P[k].x, z: P[k].z, nx: NRM[k].x, nz: NRM[k].z, tx: TAN[k].x, tz: TAN[k].z };
    const bodyM = mat(0xdfe3ee, { metalness: 0.5 }), finM = mat(0xff4fa0), jetM = glow(0x9fe8ff, { transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false });
    for (let n = 0; n < 4; n++) {
      const g = new T.Group(); g.userData.dynamic = true; g.visible = false; addTo(g);
      const b = new T.Mesh(new T.ConeGeometry(1.3, 5, 4), bodyM); b.rotation.x = Math.PI / 2; b.rotation.z = Math.PI / 4; b.scale.set(1, 1, 0.45); b.castShadow = true; g.add(b); // nose along +z
      const w = new T.Mesh(boxGeo, finM); w.scale.set(5, 0.15, 1.6); w.position.set(0, 0, -1); g.add(w);
      const j = new T.Mesh(new T.ConeGeometry(0.6, 4, 8, 1, true), jetM); j.rotation.x = -Math.PI / 2; j.position.set(0, 0, -4.3); g.add(j);
      S.shuttles.push({ g, x: 0, z: 0, vx: 0, vz: 0, live: false, hit: new Set() });
    }
    for (const s of [-1, 1]) for (const along of [-6, 6]) {
      const lat = s * (ROAD_W + SHOULDER + 1.2), x = P[k].x + NRM[k].x * lat + TAN[k].x * along, z = P[k].z + NRM[k].z * lat + TAN[k].z * along;
      mesh(new T.CylinderGeometry(0.3, 0.3, 3, 8), mat(0x9aa3bd), x, 1.5, z);
      const b = mesh(new T.SphereGeometry(0.6, 12, 8), glow(0x112233), x, 3.3, z); b.userData.dynamic = true; b.castShadow = false; S.swarmWarn.push({ m: b });
    }
  }

  // ---- the mothership, hanging over the middle of the loop ----
  {
    let cx = 0, cz = 0; for (const p of P) { cx += p.x; cz += p.z; } cx /= N; cz /= N;
    const g = new T.Group(); g.userData.dynamic = true; addTo(g);
    const shellM = mat(0x606a85, { metalness: 0.6, roughness: 0.4 }), darkM = mat(0x2a2f40);
    const body = new T.Mesh(new T.CylinderGeometry(34, 48, 10, 8), shellM); body.castShadow = true; g.add(body);
    const top = new T.Mesh(new T.CylinderGeometry(14, 30, 10, 8), shellM); top.position.y = 9; g.add(top);
    const tower = new T.Mesh(boxGeo, darkM); tower.scale.set(8, 14, 18); tower.position.set(0, 19, -8); g.add(tower);
    for (let a = 0; a < 8; a++) { const arm = new T.Mesh(boxGeo, darkM); arm.scale.set(4, 3, 30); arm.position.set(Math.sin(a * Math.PI / 4) * 52, -1, Math.cos(a * Math.PI / 4) * 52); arm.rotation.y = a * Math.PI / 4; g.add(arm);
      const l = new T.Mesh(new T.SphereGeometry(1.4, 10, 6), glow(a % 2 ? 0xff4fa0 : 0x3ee6ff)); l.position.set(Math.sin(a * Math.PI / 4) * 66, -1, Math.cos(a * Math.PI / 4) * 66); g.add(l); }
    const bay = new T.Mesh(new T.CircleGeometry(12, 24), glow(0xffd23f, { side: T.DoubleSide })); bay.rotation.x = Math.PI / 2; bay.position.y = -5.1; g.add(bay);
    const beam = new T.Mesh(new T.CylinderGeometry(10, 16, 60, 24, 1, true), glow(0xffd23f, { transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); beam.position.y = -35; g.add(beam);
    g.position.set(cx, 75, cz);
    S.mother = { g, bay, beam, home: { x: cx, z: cz }, y: 75 };
  }

  // ---- space: stars, the planet below, a ring station, floating modules, rocks ----
  {
    const n = 1400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new T.Color();
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(a) * r * 900; pos[i * 3 + 1] = u * 900; pos[i * 3 + 2] = Math.sin(a) * r * 900;
      c.setHSL(0.55 + rnd() * 0.15, 0.5, 0.6 + rnd() * 0.4); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    S.stars = new T.Points(g, new T.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
    S.stars.userData.dynamic = true; S.stars.frustumCulled = false; addTo(S.stars);
  }
  {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const cx = cv.getContext('2d'), bands = ['#2f6f9f', '#3d86b8', '#2a5d86', '#5aa7c9', '#244d73', '#6fc0d8', '#2f6f9f', '#1e4566'];
    for (let y = 0; y < 256; y += 8) { cx.fillStyle = bands[(y / 8 + Math.floor(Math.sin(y * 0.13) * 2 + 2)) % bands.length]; cx.fillRect(0, y, 512, 8 + Math.sin(y) * 3); }
    for (let i = 0; i < 40; i++) { cx.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.12})`; cx.beginPath(); cx.ellipse(Math.random() * 512, Math.random() * 256, 20 + Math.random() * 60, 3 + Math.random() * 6, 0, 0, 6.3); cx.fill(); }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const m = S.mother.home;
    S.planet = new T.Mesh(new T.SphereGeometry(520, 48, 32), new T.MeshBasicMaterial({ map: tex, fog: false }));
    S.planet.position.set(m.x + 380, -900, m.z - 520); S.planet.rotation.set(1.25, 0, 0.35); S.planet.userData.dynamic = true; addTo(S.planet);
    const halo = new T.Mesh(new T.SphereGeometry(540, 48, 32), new T.MeshBasicMaterial({ color: 0x6fd0ff, transparent: true, opacity: 0.12, side: T.BackSide, fog: false, blending: T.AdditiveBlending, depthWrite: false }));
    halo.position.copy(S.planet.position); addTo(halo);
    // a big ring station turning slowly off the far side of the loop
    const ring = new T.Group(); ring.userData.dynamic = true; addTo(ring);
    const tor = new T.Mesh(new T.TorusGeometry(110, 7, 10, 64), mat(0x8a93ad, { metalness: 0.6 })); ring.add(tor);
    for (let a = 0; a < 6; a++) { const sp = new T.Mesh(boxGeo, mat(0x4b5165)); sp.scale.set(2, 220, 2); sp.rotation.z = a * Math.PI / 6; ring.add(sp); }
    for (let a = 0; a < 24; a++) { const w = new T.Mesh(boxGeo, glow(a % 3 ? 0xfff2b0 : 0x3ee6ff)); w.scale.set(3, 2, 15); w.position.set(Math.cos(a * Math.PI / 12) * 110, Math.sin(a * Math.PI / 12) * 110, 0); ring.add(w); }
    const hub = new T.Mesh(new T.SphereGeometry(14, 16, 12), mat(0x9aa3bd, { metalness: 0.5 })); ring.add(hub);
    ring.position.set(m.x - 120, 40, m.z + 420); ring.rotation.y = 0.5;
    S.ring = ring;
  }
  // floating station modules and rocks, kept clear of the road
  const modM = mat(0xb9c0d4, { metalness: 0.5 }), panelM = mat(0x1d3a7a, { metalness: 0.7, roughness: 0.3 }), rockM = new T.MeshStandardMaterial({ color: 0x6d6a73, roughness: 1, flatShading: true });
  for (let n = 0; n < 40; n++) {
    const x = S.mother.home.x + (rnd() - 0.5) * 700, z = S.mother.home.z + (rnd() - 0.5) * 520;
    if (minTrackDist(x, z) < 40) continue;
    const y = -30 + rnd() * 60;
    if (rnd() < 0.45) {
      const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = rnd() * 6; addTo(g);
      const c = new T.Mesh(new T.CylinderGeometry(4, 4, 14, 12), modM); c.rotation.z = Math.PI / 2; c.castShadow = true; g.add(c);
      for (const s of [-1, 1]) { const p = new T.Mesh(boxGeo, panelM); p.scale.set(3, 0.3, 18); p.position.set(s * 4, 0, 0); g.add(p); const q = new T.Mesh(boxGeo, panelM); q.scale.set(10, 0.3, 6); q.position.set(s * 13, 0, 0); g.add(q); }
      const l = new T.Mesh(new T.SphereGeometry(0.8, 8, 6), glow(rnd() < 0.5 ? 0xff4fa0 : 0x3ee6ff)); l.position.set(0, 4.5, 0); g.add(l);
    } else {
      const r = new T.Mesh(new T.DodecahedronGeometry(3 + rnd() * 9), rockM); r.position.set(x, y, z); r.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); r.castShadow = true; r.userData.dynamic = true; addTo(r);
      S.rocks.push({ m: r, sx: (rnd() - 0.5) * 0.3, sy: (rnd() - 0.5) * 0.3 });
    }
  }
  // a sign on the launch pad
  const wk = Math.round(14 / SPACING), wp = trackPoint(wk, edgeW(wk) + 2.5);
  for (const o of [-1.6, 1.6]) mesh(boxGeo, mat(0x9aa3bd), wp.x + TAN[wk].x * o, 1.4, wp.z + TAN[wk].z * o).scale.set(0.25, 2.8, 0.25);
  const ws = new T.Mesh(new T.PlaneGeometry(4.6, 2.9), new T.MeshBasicMaterial({ map: signTexture(['STARPORT', 'LOOP'], '#ff4fa0', '#10132a'), side: T.DoubleSide }));
  ws.position.set(wp.x, 3.6, wp.z); ws.rotation.y = Math.atan2(TAN[wk].x, TAN[wk].z) + Math.PI / 2; addTo(ws);

  themeTick = (dt, t) => starportTick(dt, t);
};
window.__starport = STARPORT; // for tests and the track preview tool
