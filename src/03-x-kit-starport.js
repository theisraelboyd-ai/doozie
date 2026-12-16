// ---------- Theme kit: Starport Loop ----------
// An elliptical causeway on the inner face of a giant spinning ring habitat (an original take on the
// ring worlds of space films and novels): fields, lakes and towns below, the ring curving up into the
// sky ahead and behind, its rim walls either side, space beyond. The road rides the ring's curve and
// rolling hills (heights from the track's height() in 03-a-tracks-data.js), broken by gaps. Before every
// gap a kicker ramp throws you over it; miss and you fall off the halo. Ships cross the track (they move
// in src/28-starport.js; they are built here so they belong to the track and go when it is rebuilt).
//   Ground under the road comes from the road itself plus starportGround below:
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
  stars: null, planet: null, ring: null, rocks: [], floorY: null,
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
// the road's own height at (x, z) near sample k (what groundYAt gives without this track's hook)
function spRoadY(x, z, k) {
  k = ((Math.round(k) % N) + N) % N;
  const p = P[k], t = TAN[k], along = (x - p.x) * t.x + (z - p.z) * t.z;
  const q = P[(k + (along >= 0 ? 1 : N - 1)) % N], u = Math.min(1, Math.abs(along) / Math.max(1e-6, SPACING));
  return p.y + (q.y - p.y) * u;
}
function starportGround(x, z, k) {
  const hit = spGapAt(x, z, k); if (!hit) return null;
  const { g, s, lat } = hit, L = STARPORT.lip, base = spRoadY(x, z, k);
  if (s <= 0) return base + L * (s + STARPORT.kick) / STARPORT.kick; // up the kicker
  if (spDeckAt(g, lat)) return base;                                  // on the hauler's deck, flush with the road
  // nothing there: the ground falls away steeply from the lip and climbs back to the far edge, so cars
  // fly the gap (a smooth fall, never a step, so the physics never mistakes it for a teleport)
  // (only 6 m deep: a car is lost once it drops 1 m below the road, and the off-screen check looks at the ground under a car)
  return base + Math.max(-6, L - 5 * s, -5 * (g.len - s));
}

KITS.starport = function (def) {
  curTrack.fallText = 'fell off the halo';
  curTrack.sky = { fancy: 0x050818, simple: 0x0a1028, fogNear: 1400, fogFar: 4800 }; // deep space; the ring itself ignores fog
  // the ring arcs up kilometres overhead: see much further than usual on this track (28-starport.js puts it back elsewhere)
  camera.far = 5200; camera.updateProjectionMatrix();
  const S = STARPORT;
  S.gaps = []; S.shuttles = []; S.beacons = []; S.warn = []; S.swarmWarn = []; S.rocks = []; S.hauler = null; S.mother = null;
  const edgeW = k => ROAD_W + SH[k];
  const secAt = (name, m) => { const s = (def.sections || []).find(x => x.name === name) || { from: 0 }; return s.from * def.length + m; };
  const kOf = d => ((Math.round(d / SPACING) % N) + N) % N;
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.3, emissive: c, emissiveIntensity: 0.08, ...o });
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
  const THICK = 2.2;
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
    const f = new T.Group(); f.position.set(g.x, P[g.k0].y, g.z); f.rotation.order = 'YXZ'; f.rotation.set(-Math.atan(GRADE[g.k0]), Math.atan2(g.tx, g.tz), 0); addTo(f); // local +z = along the road, +x = right
    const W = 2 * edgeW(g.k0), K = S.kick, L = S.lip, tilt = Math.atan(L / K);
    const ramp = new T.Mesh(boxGeo, kickM); ramp.scale.set(W, 0.4, K / Math.cos(tilt)); ramp.position.set(0, L / 2 - 0.2, -K / 2); ramp.rotation.x = -tilt; ramp.castShadow = ramp.receiveShadow = true; f.add(ramp);
    for (let c = 0; c < 4; c++) for (const s of [-1, 1]) { // yellow chevrons pointing over the gap
      const z = -K + 1.6 + c * 2.2, y = L * (z + K) / K + 0.05;
      const ch = new T.Mesh(boxGeo, chevM); ch.scale.set(3.2, 0.05, 0.7); ch.position.set(s * 1.8, y, z); ch.rotation.set(-tilt, s * 0.6, 0); f.add(ch);
    }
    const face = new T.Mesh(boxGeo, blackM); face.scale.set(W, L + THICK, 0.5); face.position.set(0, (L - THICK) / 2, -0.25); f.add(face);
    const lip = new T.Mesh(boxGeo, lipGlow); lip.scale.set(W, 0.18, 0.5); lip.position.set(0, L + 0.02, -0.25); f.add(lip);
    // far edge glow, so you can see where to land
    const far = new T.Group(); far.position.set(g.x + g.tx * g.len, P[g.kEnd].y, g.z + g.tz * g.len); far.rotation.order = 'YXZ'; far.rotation.set(-Math.atan(GRADE[g.kEnd]), f.rotation.y, 0); addTo(far);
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
  const hg = S.gaps.find(g => g.name === 'Hauler valley') || S.gaps[0];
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
      const y0 = spRoadY(x, z, hg.k0);
      mesh(new T.CylinderGeometry(0.3, 0.3, 3, 8), mat(0x9aa3bd), x, y0 + 1.5, z);
      const b = mesh(new T.SphereGeometry(0.7, 12, 8), glow(0x553300), x, y0 + 3.4, z); b.userData.dynamic = true; b.castShadow = false; S.warn.push({ m: b });
    }
  }

  // ---- the shuttle swarm crosses the Shuttle lane, after its gap ----
  {
    const k = kOf(secAt('Shuttle valley', 25));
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
      const y0 = P[k].y;
      mesh(new T.CylinderGeometry(0.3, 0.3, 3, 8), mat(0x9aa3bd), x, y0 + 1.5, z);
      const b = mesh(new T.SphereGeometry(0.6, 12, 8), glow(0x112233), x, y0 + 3.3, z); b.userData.dynamic = true; b.castShadow = false; S.swarmWarn.push({ m: b });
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
    let peak = 0; for (const p of P) peak = Math.max(peak, p.y);
    g.position.set(cx, peak + 70, cz);
    S.mother = { g, bay, beam, home: { x: cx, z: cz }, y: peak + 70 };
  }

  // ---- the halo: a vast ring habitat, land on its inside face, curving up into the sky ----
  {
    const H = HALO, cx = H.cx, cz = S.mother.home.z, R = H.R, W = 1500, cy = R - H.causeway; // land under the start line is 12 m below the road
    const floorY = (x, z) => cy - Math.sqrt(Math.max(0, R * R - (x - cx) * (x - cx)));
    S.floorY = floorY;
    // land: fields, woods, lakes, towns and roads, painted on a tile repeated round the ring
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
    const c = cv.getContext('2d'), greens = ['#5f9e4a', '#77b35a', '#4d8a3f', '#8fbf62', '#a9c56e', '#6aa84f'];
    c.fillStyle = '#5f9e4a'; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 260; i++) { c.fillStyle = greens[Math.floor(rnd() * greens.length)]; c.fillRect(rnd() * 1024, rnd() * 1024, 30 + rnd() * 120, 20 + rnd() * 90); }
    for (let i = 0; i < 70; i++) { c.fillStyle = 'rgba(40,80,40,.8)'; c.beginPath(); c.arc(rnd() * 1024, rnd() * 1024, 10 + rnd() * 40, 0, 6.3); c.fill(); }
    for (let i = 0; i < 9; i++) { c.fillStyle = '#2f7fb8'; c.beginPath(); c.ellipse(rnd() * 1024, rnd() * 1024, 30 + rnd() * 90, 20 + rnd() * 50, rnd() * 3, 0, 6.3); c.fill(); }
    c.strokeStyle = '#2a6fa8'; c.lineWidth = 10; c.beginPath(); c.moveTo(0, 300); for (let x = 0; x <= 1024; x += 64) c.lineTo(x, 300 + Math.sin(x / 90) * 60); c.stroke(); // a river
    for (let i = 0; i < 14; i++) { const x = rnd() * 1024, y = rnd() * 1024; for (let b = 0; b < 40; b++) { c.fillStyle = rnd() < 0.5 ? '#d9d4c8' : '#b8b2a6'; c.fillRect(x + (rnd() - 0.5) * 90, y + (rnd() - 0.5) * 90, 6 + rnd() * 10, 6 + rnd() * 10); } }
    c.strokeStyle = 'rgba(220,210,190,.7)'; c.lineWidth = 3; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(rnd() * 1024, 0); c.lineTo(rnd() * 1024, 1024); c.stroke(); }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(36, 2); tex.anisotropy = 8;
    const land = new T.Mesh(new T.CylinderGeometry(R, R, W, 360, 1, true), new T.MeshStandardMaterial({ map: tex, side: T.BackSide, roughness: 0.95, fog: false }));
    land.rotation.x = Math.PI / 2; land.position.set(cx, cy, cz); land.receiveShadow = true; addTo(land);
    // rim walls either side (they hold the air in), with lights along their tops
    const rimM = new T.MeshStandardMaterial({ color: 0xb4bccf, metalness: 0.3, roughness: 0.5, emissive: 0x2a3040, side: T.DoubleSide, fog: false });
    for (const sz of [-1, 1]) {
      const rim = new T.Mesh(new T.RingGeometry(R - 220, R + 30, 360, 1), rimM); rim.position.set(cx, cy, cz + sz * W / 2); addTo(rim);
      const lights = new T.Mesh(new T.RingGeometry(R - 222, R - 214, 360, 1), new T.MeshBasicMaterial({ color: 0x9fe8ff, side: T.DoubleSide, fog: false })); lights.position.set(cx, cy, cz + sz * (W / 2 - 1)); addTo(lights);
    }
    // the outer hull and spokes to a hub at the middle of the ring, outside the rims
    const hull = new T.Mesh(new T.CylinderGeometry(R + 30, R + 30, W + 40, 180, 1, true), new T.MeshStandardMaterial({ color: 0x3b4152, metalness: 0.7, roughness: 0.5, fog: false }));
    hull.rotation.x = Math.PI / 2; hull.position.set(cx, cy, cz); addTo(hull);
    const hub = new T.Mesh(new T.CylinderGeometry(70, 70, W + 400, 24), new T.MeshStandardMaterial({ color: 0x9aa3bd, metalness: 0.6, roughness: 0.4, fog: false }));
    hub.rotation.x = Math.PI / 2; hub.position.set(cx, cy, cz); addTo(hub);
    for (const sz of [-1, 1]) for (let a = 0; a < 6; a++) {
      const sp = new T.Mesh(boxGeo, rimM); sp.scale.set(22, R, 22); const ang = a * Math.PI / 3 + Math.PI / 6;
      sp.position.set(cx + Math.sin(ang) * R / 2, cy - Math.cos(ang) * R / 2, cz + sz * (W / 2 + 120)); sp.rotation.z = ang; addTo(sp);
    }
    S.ring = { land, hub };
    // towns and woods down on the land near the track (kept clear of the causeway)
    const houseM = mat(0xe9e2d4, { metalness: 0, roughness: 0.8 }), roofM = mat(0xc0573a, { metalness: 0, roughness: 0.8 }), towerM = mat(0xcfd6e6, { metalness: 0.4 });
    const treeM = new T.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 1, flatShading: true }), trees = [];
    for (let n = 0; n < 900; n++) {
      const x = cx + (rnd() - 0.5) * 1100, z = cz + (rnd() - 0.5) * 900;
      if (minTrackDist(x, z) < 24) continue;
      const y = floorY(x, z);
      const r = rnd();
      if (r < 0.12) { const h = 5 + rnd() * 6; mesh(boxGeo, houseM, x, y + h / 2, z).scale.set(8 + rnd() * 6, h, 8 + rnd() * 6); mesh(new T.ConeGeometry(7, 3, 4), roofM, x, y + h + 1.5, z).rotation.y = Math.PI / 4; }
      else if (r < 0.135 && minTrackDist(x, z) > 70) { const h = 18 + rnd() * 30; mesh(new T.CylinderGeometry(5, 7, h, 8), towerM, x, y + h / 2, z); mesh(new T.SphereGeometry(1.2, 8, 6), glow(0xff4fa0), x, y + h + 1, z); }
      else trees.push([x, y, z, 3 + rnd() * 5]);
    }
    const ti = new T.InstancedMesh(new T.ConeGeometry(1, 1, 6), treeM, trees.length), d = new T.Object3D();
    trees.forEach(([x, y, z, h], n) => { d.position.set(x, y + h / 2, z); d.scale.set(h * 0.4, h, h * 0.4); d.updateMatrix(); ti.setMatrixAt(n, d.matrix); });
    ti.castShadow = ti.receiveShadow = true; addTo(ti);
    // pylons holding the causeway up off the land
    const pyM = mat(0xaab2c8, { metalness: 0.4 });
    for (let k = 0; k < N; k += 9) {
      if (hole[k]) continue;
      for (const sg of [-1, 1]) { const p = trackPoint(k, sg * (ROAD_W + SH[k] - 2.5)), f = floorY(p.x, p.z), top = P[k].y - THICK; if (top - f > 0.5) mesh(new T.CylinderGeometry(1.1, 1.6, top - f, 8), pyM, p.x, (top + f) / 2, p.z); }
    }
  }
  // stars (far out, following the camera) and a planet, seen past the rims
  {
    const n = 1600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new T.Color();
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(a) * r * 5000; pos[i * 3 + 1] = u * 5000; pos[i * 3 + 2] = Math.sin(a) * r * 5000;
      c.setHSL(0.55 + rnd() * 0.15, 0.5, 0.6 + rnd() * 0.4); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    S.stars = new T.Points(g, new T.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
    S.stars.userData.dynamic = true; S.stars.frustumCulled = false; S.stars.scale.setScalar(0.98); addTo(S.stars);
    const pc = document.createElement('canvas'); pc.width = 512; pc.height = 256;
    const px = pc.getContext('2d'), bands = ['#c97a4a', '#e0a46c', '#b5653b', '#f0c48c', '#9c5331', '#d98f5a'];
    for (let y = 0; y < 256; y += 8) { px.fillStyle = bands[(y / 8 + Math.floor(Math.sin(y * 0.13) * 2 + 2)) % bands.length]; px.fillRect(0, y, 512, 8 + Math.sin(y) * 3); }
    const ptex = new T.CanvasTexture(pc); ptex.colorSpace = T.SRGBColorSpace;
    S.planet = new T.Mesh(new T.SphereGeometry(900, 48, 32), new T.MeshBasicMaterial({ map: ptex, fog: false }));
    S.planet.position.set(HALO.cx + 900, 1200, S.mother.home.z - 3600); S.planet.rotation.set(0.3, 0, 0.35); S.planet.userData.dynamic = true; addTo(S.planet);
  }
  // a sign on the launch pad
  const wk = Math.round(14 / SPACING), wp = trackPoint(wk, edgeW(wk) + 2.5);
  for (const o of [-1.6, 1.6]) mesh(boxGeo, mat(0x9aa3bd), wp.x + TAN[wk].x * o, P[wk].y + 1.4, wp.z + TAN[wk].z * o).scale.set(0.25, 2.8, 0.25);
  const ws = new T.Mesh(new T.PlaneGeometry(4.6, 2.9), new T.MeshBasicMaterial({ map: signTexture(['STARPORT', 'LOOP'], '#ff4fa0', '#10132a'), side: T.DoubleSide }));
  ws.position.set(wp.x, P[wk].y + 3.6, wp.z); ws.rotation.y = Math.atan2(TAN[wk].x, TAN[wk].z) + Math.PI / 2; addTo(ws);

  themeTick = (dt, t) => starportTick(dt, t);
};
window.__starport = STARPORT; // for tests and the track preview tool
