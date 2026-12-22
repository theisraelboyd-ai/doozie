// ---------- Sunfall Dunes: how the desert plays ----------
// The layout and scenery are in 03-x-kit-dunes.js (DUNES). This file wraps the shared game functions,
// each one checking it is on Sunfall Dunes first, so every other track is untouched:
//   edgeCheck      soft dune banks you bounce off (no falling off), walls between the pyramid's roads
//   driveCar       sand verges and the camel short cut are only a little slower, boost pads, the oasis water
//   respawnPoint   never on the pyramid's middle ramp (out on a side road), the statue's arm or the oasis kicker/pool; 3 s grace
//   modeAiTarget   computer cars pick a pyramid road, hit the boosters, sometimes take the camel short cut
//   setupCrates    the pyramid's own weapons (one good one on the summit), the floating oasis weapon, weapons hidden in sand piles and pots
// and dunesTick (the kit's themeTick) runs the day: dawn -> hot midday -> sunset (sandstorm) -> night,
// a new time of day every half lap of the leader (dayPerLap), round and round, in every mode.
TUNING.dunes = {
  sandTop: 28,       // top speed on the sand verges (the road's top speed is TUNING.feel.topSpeed)
  cutTop: 30,        // top speed on the camel short cut (rough, so a little slower than the road)
  padBoost: 1.7,     // boost pads: up to this much of top speed ... (Quentin 12-19: "a lot faster")
  padTime: 2,        // ... for this long (s)
  padPush: 150,      // how hard a pad shoves you up to that speed (m/s per s)
  superBoost: 1.9,   // big boost pads (the oasis)
  superTime: 2.2,
  waterTop: 12,      // top speed splashing through the oasis pool
  bounce: 0.45,      // how hard the dune banks bat you back
  dayPerLap: 2,      // quarters of a day per lap of the leader (2 = a new time of day every half lap: dawn, midday, sunset, night, daybreak...)
  storm: 1,          // sandstorm round sunset (0 = never)
  herdNear: 42,      // the camel herd scatters when a car comes this close (m)
  herdBack: 7,       // ... and wanders back this long after the last car has gone (s)
  cutAi: 0.35,       // share of computer cars that take the camel short cut
  pyrCam: 1,         // 1 = a very high shot over the pyramid so all three roads are in view (the one break from the chase cam)
  pyrCamUp: 90,      // ... its height above the plateau (m)
  pyrCamBack: 70,    // ... how far behind the middle of the pack it sits (m)
  pyrCamFov: 55,     // ... its lens
  pyrCamIn: 0.8,     // ... how fast it swings up and back down (1/s)
  stuckGap: 140,     // a car this far behind the leader loses its short cut / pyramid knock-out protection (m)
  aiEdge: 3,         // computer cars never aim closer than this to a dune bank (m): no aiming across the sand into the border
  aiStuck: 2.5,      // a computer car that hasn't got 4 m further round in this long gets itself out (s)
  aiStuckGo: 2,      // ... backing off the bank if it faces it, then driving for the middle of the road this long (s)
  topAt: 8,          // the summit's homing missile hangs this far past the jump's lip (m), in the air over the drop ...
  topUp: 1.5,        // ... this high over the lip (m): a car flying off the jump runs into it (Quentin 12-22)
  topReach: 5,       // ... grabbed within this many metres sideways ...
  topTall: 6,        // ... and this far up or down, so a slow or a boosted jump both catch it (m)
};
TUNING_RANGES.dunes = {
  sandTop: [10, 40, 1, 'Dunes: top speed on sand'], cutTop: [10, 40, 1, 'Dunes: top speed on the camel short cut'],
  padBoost: [1, 2.2, 0.05, 'Dunes: boost pad speed (x top speed)'], padTime: [0.2, 4, 0.1, 'Dunes: boost pad time (s)'], padPush: [20, 300, 5, 'Dunes: boost pad shove'],
  superBoost: [1, 2.5, 0.05, 'Dunes: pyramid super boost (x top speed)'], superTime: [0.2, 4, 0.1, 'Dunes: super boost time (s)'],
  waterTop: [4, 30, 1, 'Dunes: top speed in the oasis water'], bounce: [0, 1.5, 0.05, 'Dunes: dune bank bounce'],
  dayPerLap: [0, 4, 0.05, 'Dunes: quarter-days per lap'], storm: [0, 1, 1, 'Dunes: sandstorm at sunset'],
  herdNear: [10, 90, 1, 'Dunes: camels scatter within (m)'], herdBack: [1, 30, 1, 'Dunes: camels come back after (s)'],
  cutAi: [0, 1, 0.05, 'Dunes: computer cars on the camel short cut'],
  pyrCam: [0, 1, 1, 'Dunes: high pyramid shot'], pyrCamUp: [30, 200, 1, 'Dunes: pyramid shot height (m)'],
  pyrCamBack: [0, 120, 1, 'Dunes: pyramid shot behind the pack (m)'], pyrCamFov: [30, 80, 1, 'Dunes: pyramid shot lens'],
  pyrCamIn: [0.2, 4, 0.1, 'Dunes: pyramid shot swing speed'], stuckGap: [40, 400, 5, 'Dunes: stuck car protection ends (m behind)'],
  aiEdge: [0, 8, 0.5, 'Dunes: computer cars keep off the banks (m)'], aiStuck: [0.5, 8, 0.1, 'Dunes: stuck computer car gets out after (s)'],
  aiStuckGo: [0.5, 5, 0.1, 'Dunes: ... and heads for the middle for (s)'],
  topAt: [-30, 30, 1, 'Dunes: summit homing missile past the lip (m)'], topUp: [-3, 10, 0.25, 'Dunes: summit homing missile height over the lip (m)'],
  topReach: [2, 10, 0.5, 'Dunes: summit homing missile catch width (m)'], topTall: [2, 15, 0.5, 'Dunes: summit homing missile catch height (m)'],
};
const dunesOn = () => !!(curTrack && curTrack.id === 'dunes' && DUNES.L);
// where a car is: metres into a section (or -1)
function dunesIn(k, name) { const s = DUNES.S[name]; if (!s) return -1; const d = k * SPACING; return d >= s.from && d < s.to ? d - s.from : -1; }
function dunesCarLat(c) { return dunesLat(c.pos.x, c.pos.z, c.idx); }

// ----- the banks -----
const dunesBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (!dunesOn()) return dunesBaseEdgeCheck(car, dt);
  const k = car.idx, lat = dunesCarLat(car), lanes = dunesLanes(k);
  let best = null, bd = 1e9;
  for (const [lo, hi] of lanes) {
    if (lat >= lo && lat <= hi) return;
    const e = lat < lo ? lo : hi, d = Math.abs(lat - e); if (d < bd) { bd = d; best = e; }
  }
  // outside every road: back onto the nearest edge, bounced off it
  const s = Math.sign(lat - best), nx = NRM[k].x, nz = NRM[k].z, push = lat - best;
  car.pos.x -= nx * push; car.pos.z -= nz * push;
  const vn = car.vel.x * nx + car.vel.y * nz;
  if (vn * s > 0) { const b = 1 + TUNING.dunes.bounce; car.vel.x -= nx * vn * b; car.vel.y -= nz * vn * b; car.vel.x *= 0.97; car.vel.y *= 0.97;
    if (Math.abs(vn) > 6) { burst(car.pos.x, carY(car) + 0.5, car.pos.z, 0xe8b874, 8, 5, 3, 0.6); if (typeof rumble === 'function') rumble(car, Math.min(0.6, Math.abs(vn) / 30), 0.3, 90); } }
};

// ----- speed: sand, the short cut, boost pads, the pool -----
function dunesPadAt(car) {
  if (car.air) return null;
  const lat = dunesCarLat(car), cy = carY(car);
  for (const pd of DUNES.pads || []) {
    let d = car.idx - pd.k0; if (d < 0) d += N;
    if (d <= pd.len && Math.abs(lat - (pd.latF ? pd.latF(car.idx) : pd.lat)) < pd.w && Math.abs(cy - pd.y) < 3) return pd;
  }
  return null;
}
function dunesInPool(car) { const x = dunesIn(car.idx, 'Oasis jump'), D = DUNES; return x > D.kickTo + 3 && x < D.kickTo + D.poolLen + 2 && carGround(car) + (car.y || 0) < D.poolY + 0.5; }
const dunesBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (!dunesOn()) return dunesBaseDriveCar(car, inp, dt);
  const F = TUNING.feel, C = TUNING.dunes, was = [F.topSpeed, F.vergeTop];
  const lat = dunesCarLat(car), u = dunesPyrU(car.idx);
  // the "verge" test is distance from the centre line, so the pyramid's side roads and the short cut need their own
  let verge = C.sandTop;
  if (u >= 0 && Math.abs(lat) > DUNES.road) verge = Math.abs(Math.abs(lat) - dunesSideOff(u)) <= DUNES.sideW ? F.topSpeed : C.sandTop;
  else if (dunesIn(car.idx, 'Camel corner') >= 0 && lat > DUNES.road + 2) verge = C.cutTop;
  F.vergeTop = verge;
  const pd = dunesPadAt(car);
  if (pd && car.alive) {
    const fwd = Math.sin(car.h) * TAN[car.idx].x + Math.cos(car.h) * TAN[car.idx].z;
    if (fwd > 0.5) {
      const want = F.topSpeed * (pd.big ? C.superBoost : C.padBoost), vf = car.vel.x * Math.sin(car.h) + car.vel.y * Math.cos(car.h);
      if (vf < want) { const add = Math.min(want - vf, C.padPush * dt); car.vel.x += Math.sin(car.h) * add; car.vel.y += Math.cos(car.h) * add; }
      boostKick(car, pd.big ? C.superTime : C.padTime, pd.big ? 1.4 : 1);
      if (!(car.dBoost > 0.2)) { if (typeof sfx === 'function') sfx('boost.pad', car, pd.big ? 1 : 0.7); burst(car.pos.x, carY(car) + 0.5, car.pos.z, 0xffb030, 10, 6, 3, 0.5); }
      car.dBoost = pd.big ? C.superTime : C.padTime; car.dBig = pd.big;
    }
  }
  if (car.dBoost > 0) { car.dBoost -= dt; F.topSpeed *= 1 + ((car.dBig ? C.superBoost : C.padBoost) - 1) * Math.min(1, car.dBoost / 0.5); }
  const wet = dunesInPool(car);
  if (wet) { F.topSpeed = Math.min(F.topSpeed, C.waterTop); F.vergeTop = Math.min(F.vergeTop, C.waterTop); }
  try { dunesBaseDriveCar(car, inp, dt); } finally { [F.topSpeed, F.vergeTop] = was; }
  if (wet && car.alive) {
    const sp = car.vel.length();
    if (!car.dWet && sp > 8) { burst(car.pos.x, DUNES.waterY + 0.5, car.pos.z, 0x9be7ff, 26, 10, 9, 0.9); if (typeof sfx === 'function') sfx('land', car, 0.8); }
    if (Math.random() < dt * 14) burst(car.pos.x, DUNES.waterY + 0.3, car.pos.z, 0xd6f6ff, 2, 3, 4, 0.5);
  }
  car.dWet = wet;
};

// ----- respawn: back onto plain road before a feature -----
const dunesBaseRespawnPoint = respawnPoint;
let dunesRespawnLat = null; // set when the respawn spot should be out on a pyramid side road
respawnPoint = function () {
  const k = dunesBaseRespawnPoint(); dunesRespawnLat = null;
  if (!dunesOn()) return k;
  const D = DUNES, S = D.S, at = (d) => ((Math.round(d / SPACING) % N) + N) % N;
  // (the base spot is just behind the middle of the screen: move as little as possible, so the car comes
  //  back where the camera can see it; a spot far behind it gets knocked out again straight away)
  const u = dunesPyrU(k); if (u >= 0 && u < 0.97) { dunesRespawnLat = (Math.random() < 0.5 ? -1 : 1) * dunesSideOff(u); return k; }
  const near = (x, a, b, from) => (x - a < b - x ? at(from + a) : at(from + b));
  const st = dunesIn(k, 'Statue leap'), sa = D.armFrom - 25, sb = D.armTo + 130; if (st >= sa + 13 && st < sb) return near(st, sa, sb, S['Statue leap'].from);
  const oa = dunesIn(k, 'Oasis jump'), oa0 = D.padAt - 25, ob = D.kickTo + D.poolLen + 12; if (oa >= D.padAt - 8 && oa < ob) return near(oa, oa0, ob, S['Oasis jump'].from);
  return k;
};
const dunesBaseFinishRespawn = finishRespawn;
finishRespawn = function (car) {
  dunesBaseFinishRespawn(car);
  if (!dunesOn()) return;
  const k = car.idx;
  if (dunesRespawnLat != null) { car.pos.x = P[k].x + NRM[k].x * dunesRespawnLat; car.pos.z = P[k].z + NRM[k].z * dunesRespawnLat; car.gyTick = null; settleCar(car); }
  dunesRespawnLat = null;
  car.off = Math.min(car.off || 0, -3); // three seconds to get back into the picture before it can be knocked out again
};

// ----- computer drivers -----
// whatever picked a computer car's target (the flag, a rival, a road), it stays on a road at its own spot:
// one aimed across a dune bank drove into it and stayed there, pressing on the border (Quentin 12-21, after the rug)
function dunesKeepIn(car, p) {
  let bk = car.idx, bd = 1e18;
  for (let o = -10; o <= 50; o++) { const k = (car.idx + o + N) % N, dx = p.x - P[k].x, dz = p.z - P[k].z, d = dx * dx + dz * dz; if (d < bd) { bd = d; bk = k; } }
  const lat = dunesLat(p.x, p.z, bk), m = TUNING.dunes.aiEdge;
  let best = lat, gap = 1e9;
  for (const [lo, hi] of dunesLanes(bk)) { const a = lo + m, b = hi - m, c = a > b ? (lo + hi) / 2 : Math.max(a, Math.min(b, lat)); if (Math.abs(c - lat) < gap) { gap = Math.abs(c - lat); best = c; } }
  if (best === lat) return p;
  const along = (p.x - P[bk].x) * TAN[bk].x + (p.z - P[bk].z) * TAN[bk].z;
  return { x: P[bk].x + TAN[bk].x * along + NRM[bk].x * best, z: P[bk].z + TAN[bk].z * along + NRM[bk].z * best };
}
// a computer car that stops getting round (pinned on a bank, bouncing on the spot, nose in the sand) gets itself
// out: backs off once if it faces away from the road, then drives for the middle of the road a little ahead
function dunesUnstick(car) {
  const C = TUNING.dunes;
  if (state !== 'race' || raceT < 3 || !car.alive || car.falling) { car.dSt = null; return null; }
  const s = car.dSt || (car.dSt = { p: car.prog, t: raceT, go: 0, n: 0 });
  if (car.prog > s.p + 4 / SPACING) { s.p = car.prog; s.t = raceT; }
  if (s.go <= raceT && raceT - s.t > C.aiStuck) {
    s.go = raceT + C.aiStuckGo; s.t = raceT; s.p = car.prog; s.n++;
    const ka = (car.idx + 4) % N, want = Math.atan2(P[ka].x - car.pos.x, P[ka].z - car.pos.z);
    if (Math.abs(wrapAng(want - car.h)) > 0.8 && car.ai) { car.ai.rev = 0.8; car.ai.stuck = 0; }
  }
  if (s.go > raceT) { // the middle of the road it is on (a pyramid side road, not the middle one behind a wall)
    const k = (car.idx + 6) % N, here = dunesLanes(car.idx), there = dunesLanes(k), lat = dunesCarLat(car);
    let j = 0, bd = 1e9; here.forEach(([lo, hi], i) => { const d = lat < lo ? lo - lat : lat > hi ? lat - hi : 0; if (d < bd) { bd = d; j = i; } });
    const [lo, hi] = there.length === here.length ? there[j] : there[0], c = lo <= 0 && hi >= 0 ? 0 : (lo + hi) / 2;
    return { x: P[k].x + NRM[k].x * c, z: P[k].z + NRM[k].z * c };
  }
  return null;
}
const dunesBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  if (!dunesOn()) return dunesBaseAiTarget(car);
  const out = dunesUnstick(car); if (out) return out;
  const t = dunesAiTarget(car, dunesBaseAiTarget(car));
  return t && dunesKeepIn(car, t);
};
function dunesAiTarget(car, base) {
  if (base) return base;
  const D = DUNES, S = D.S, sp = car.vel.length(), ti = (car.idx + Math.round((14 + sp * 0.55) / SPACING)) % N;
  const at = lat => ({ x: P[ti].x + NRM[ti].x * lat, z: P[ti].z + NRM[ti].z * lat });
  // the pyramid: choose a road on the way in, keep it to the far side
  const py = S['The pyramid'], d = car.idx * SPACING, before = py.from - d;
  if (before > 0 && before < 120 && car.dRouteLap !== car.prog - (car.prog % N)) { car.dRouteLap = car.prog - (car.prog % N); car.dRoute = [-1, 0, 1][Math.floor(Math.random() * 3)]; }
  // once the walls are up, the road is the one it's on (a respawn or a shove can put it on another): aiming
  // for a different one pressed it into the wall between them for good
  const uc = dunesPyrU(car.idx);
  if (uc >= 0 && dunesSplit(uc)) { const lat = dunesCarLat(car); car.dRoute = Math.abs(lat) < dunesSideOff(uc) / 2 ? 0 : Math.sign(lat); }
  const ut = dunesPyrU(ti);
  if (ut >= 0 && car.dRoute != null) {
    const o = dunesSideOff(ut) * car.dRoute;
    if (dunesPyrU(car.idx) >= 0 || before < 60) return at(o);
  }
  // the statue's arm and the oasis booster + kicker: straight down the middle
  const st = dunesIn(ti, 'Statue leap'); if (st >= D.armFrom - 40 && st < D.armTo + 5) return at(0);
  const oa = dunesIn(ti, 'Oasis jump'); if (oa >= D.padAt - 30 && oa < D.kickTo + 2) return at(0);
  // the camel short cut: the chord across Camel corner
  const cc = S['Camel corner'], x = dunesIn(ti, 'Camel corner');
  if (x >= 0) {
    if (car.dCutLap !== car.prog - (car.prog % N)) { car.dCutLap = car.prog - (car.prog % N); car.dCut = Math.random() < TUNING.dunes.cutAi; }
    const u = x / (cc.to - cc.from);
    return at(car.dCut ? 40 * Math.sin(Math.PI * u) * 0.85 : -1); // main road: along the line of boost pads
  }
  return null;
}

// ----- weapons: the pyramid's roads, the floating oasis weapon, hideouts in sand piles and pots -----
function dunesPot(rnd) { // a stack of clay pots on a crate: a market stall's stock (3-4 m across)
  const g = new T.Group(), clay = new T.MeshStandardMaterial({ color: 0xc8703a, roughness: 0.8 }), clay2 = new T.MeshStandardMaterial({ color: 0xe0a060, roughness: 0.8 });
  const crate = new T.Mesh(new T.BoxGeometry(3.2, 1.2, 2.4), new T.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.9 })); crate.position.y = 0.6; crate.castShadow = true; g.add(crate);
  const potGeo = new T.SphereGeometry(0.75, 10, 8);
  for (let i = 0; i < 5; i++) { const m = new T.Mesh(potGeo, i % 2 ? clay : clay2), a = i * 1.3 + (rnd ? rnd() : 0); m.scale.set(1, 1.25, 1); m.position.set(Math.cos(a) * (i < 4 ? 1 : 0), 1.2 + 0.9 + (i < 4 ? 0 : 1.6), Math.sin(a) * (i < 4 ? 0.6 : 0)); m.castShadow = true; g.add(m); }
  const awn = new T.Mesh(new T.BoxGeometry(3.8, 0.15, 3), new T.MeshStandardMaterial({ color: 0xc0301c, roughness: 0.8 })); awn.position.y = 4.4; g.add(awn);
  for (const x of [-1.7, 1.7]) { const p = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 4.4, 5), new T.MeshStandardMaterial({ color: 0x4a2c14 })); p.position.set(x, 2.2, 1.3); g.add(p); }
  return g;
}
function dunesPile(rnd) { // a heap of blown sand
  // a wind-shaped mound: one steep side, a soft crest, ripples down it (12-21: it was a ball of jagged triangles)
  const g = new T.Group(), geo = new T.CircleGeometry(1.25, 40, 0, Math.PI * 2), R = rnd || Math.random, ph = R() * 6;
  for (let i = 0; i < 539; i++) R(); // (the old mound drew this many: keeps every later pick the same)
  const pos = [], idx = [], rings = 14, seg = 40; geo.dispose();
  for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) {
    const u = j / rings, a = i / seg * Math.PI * 2, r = u * (1.18 + 0.1 * Math.sin(a * 2 + ph) + 0.05 * Math.sin(a * 5 + ph * 2)), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const lean = 0.22 * (1 - u), h = Math.pow(Math.cos(Math.min(1, u) * Math.PI / 2), 1.35) * (1 + 0.12 * Math.sin(a + ph)) + 0.025 * Math.sin((x * 0.8 + z) * 15 + Math.sin(a * 3) * 0.8) * Math.sin(u * Math.PI);
    pos.push(x + lean, h * 0.95 - 0.05, z);
    if (j < rings) { const p0 = j * seg + i, p1 = j * seg + (i + 1) % seg; idx.push(p0, p1, p0 + seg, p1, p1 + seg, p0 + seg); }
  }
  const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals();
  const m = new T.Mesh(mg, new T.MeshStandardMaterial({ color: 0xe2a268, roughness: 1, side: T.DoubleSide })); m.scale.set(2.6, 2.2, 2.6); m.castShadow = m.receiveShadow = true; g.add(m);
  return g;
}
if (typeof HIDEOUT_PROPS !== 'undefined') HIDEOUT_PROPS.dunes = rnd => (rnd && rnd() < 0.5 ? dunesPile(rnd) : dunesPot(rnd));
// good weapons hidden in sand piles (on the road: burst them) and market pots (by the road): [kind, section, metres in, lat]
const DUNES_HIDE = [
  ['pile', 'Caravan camp', 80, -5.5], ['pot', 'Dune whoops', 100, 13], ['pot', 'Camel corner', 110, 30], ['pile', 'Camel corner', 70, 26],
  ['pile', 'Dune climb', 120, 5], ['pile', 'Dune climb', 180, -5], ['pot', 'High plateau', 60, 13],
  ['pile', 'Temple bend', 50, -4], ['pot', 'Statue leap', 220, -13], ['pile', 'Oasis bend', 40, 5], ['pot', 'Camp return', 60, 13], ['pile', 'Caravan camp ', 160, 5],
];
function dunesPickup(x, z, k, item, gold, y) {
  const m = makePickup(item, gold), c = { m, x, z, y: 0, k, lat: 0, gold, base: item, item, gone: 0, grow: 1, ph: Math.random() * 6, dunes: true };
  c.y = y != null ? y : groundAt(x, z, k) + (gold ? 1.7 : 1.4); m.position.set(x, c.y, z); scene.add(m); m.visible = settings.weapons; crates.push(c); return c;
}
const dunesBaseSetupCrates = setupCrates;
setupCrates = function () {
  dunesBaseSetupCrates();
  if (!dunesOn()) return;
  const D = DUNES, S = D.S, kd = d => ((Math.round(d / SPACING) % N) + N) % N, py = S['The pyramid'], len = py.to - py.from;
  const pt = (d, lat) => { const k = kd(d); return { k, x: P[k].x + NRM[k].x * lat, z: P[k].z + NRM[k].z * lat }; };
  // side roads: missiles on the right, mines on the left (Quentin's mock-up: rockets right, bombs left)
  for (const [sgn, item] of [[-1, 'missile'], [1, 'mine']]) for (const o of [-3.6, 0, 3.6]) { const q = pt(py.from + 0.5 * len, sgn * dunesSideOff(0.5) + o); dunesPickup(q.x, q.z, q.k, item, false); }
  // the summit: a homing missile hanging in the air past the jump's lip, where a car flying off the middle road
  // goes through it (the side roads are quicker: this is the middle's reward). Always a homing missile, and it
  // swaps for whatever the car was holding, so nobody flies through it empty-handed (Quentin 12-22)
  { const C = TUNING.dunes, q = pt(py.from + D.slotTo * len + C.topAt, 0), c = dunesPickup(q.x, q.z, q.k, 'homing', true, P[q.k].y + D.pyrH + D.lipH + C.topUp);
    c.reach = C.topReach; c.tall = C.topTall; c.swap = true; c.dTop = true; }
  // the oasis: a good weapon floating over the pool, right on a boosted car's flight line
  { const o = S['Oasis jump'], q = pt(o.from + D.kickTo + 26, 0); dunesPickup(q.x, q.z, q.k, 'mortar', true, D.kickH + 3.6); }
  // (until the weapons lane's hideouts are in the build: plain gold pickups on those spots)
  if (typeof addHideout !== 'function') { const rnd = seededRand2('dunes-hide'); for (const q of dunesHideSpots()) dunesPickup(q.x, q.z, q.k, PICKUPS.good[Math.floor(rnd() * PICKUPS.good.length)], true); }
};
function dunesHideSpots() {
  const D = DUNES, S = D.S, out = [];
  for (const [kind, name, x, lat] of DUNES_HIDE) { const s = S[name]; if (!s) continue; const k = ((Math.round((s.from + x) / SPACING) % N) + N) % N; out.push({ kind, k, x: P[k].x + NRM[k].x * lat, z: P[k].z + NRM[k].z * lat }); }
  return out;
}
// hideouts belong to the track and go at every race reset (resetWeapons clears the extra ones)
const dunesBaseResetWeapons = resetWeapons;
resetWeapons = function () {
  dunesBaseResetWeapons.apply(this, arguments);
  if (!dunesOn() || typeof addHideout !== 'function') return;
  const rnd = seededRand2('dunes-hide');
  for (const q of dunesHideSpots()) addHideout({ x: q.x, z: q.z, r: q.kind === 'pile' ? 3.4 : 3, prop: q.kind === 'pile' ? dunesPile(rnd) : dunesPot(rnd) });
};

// ----- the day: key colours for dawn, midday, sunset and night (from the approved mock-up) -----
const DUNES_TOD = [
  { sun: [0.85, 0.2, -0.4], sunC: 0xffb890, sunI: 1.9, hs: 0xb8c4e8, hg: 0xc9905e, hI: 1, top: 0x5c78b8, mid: 0xf2b0a2, hor: 0xffd2aa, fog: 0xe9bea6, fn: 350, ff: 1400, exp: 1, glow: 0.6, night: 0.2 },
  { sun: [0.25, 0.95, 0.2], sunC: 0xfff6e0, sunI: 2.7, hs: 0xdde9ff, hg: 0xf2c48a, hI: 1.45, top: 0x3f86d6, mid: 0xb8d6ee, hor: 0xf7f0de, fog: 0xf4e8d0, fn: 260, ff: 1200, exp: 0.98, glow: 0.2, night: 0 },
  { sun: [-0.78, 0.26, 0.57], sunC: 0xffc590, sunI: 2.6, hs: 0xa9c3ec, hg: 0xe2a05f, hI: 1.15, top: 0x456bb3, mid: 0xfab375, hor: 0xffcc8c, fog: 0xf3b47a, fn: 400, ff: 1400, exp: 1.05, glow: 0.55, night: 0.12 },
  { sun: [-0.35, 0.75, -0.55], sunC: 0xa9bcff, sunI: 0.5, hs: 0x4a5a90, hg: 0x2a1d10, hI: 0.55, top: 0x040818, mid: 0x0b1534, hor: 0x1f2c52, fog: 0x141c36, fn: 80, ff: 700, exp: 1.15, glow: 0.06, night: 1 },
].map(k => ({ ...k, sun: new T.Vector3(...k.sun).normalize(), sunC: new T.Color(k.sunC), hs: new T.Color(k.hs), hg: new T.Color(k.hg), top: new T.Color(k.top), mid: new T.Color(k.mid), hor: new T.Color(k.hor), fog: new T.Color(k.fog) }));
const dunesClock = { day: 0, lead: null, storm: 0, round: -1 };
const DUNES_SUN0 = SUN_OFF.clone();
const dunesBaseBuildTrack = buildTrack;
buildTrack = function (id) { SUN_OFF.copy(DUNES_SUN0); return dunesBaseBuildTrack(id); };
const dtc = new T.Color(), dtv = new T.Vector3();
function dunesApplyDay(x, st) {
  const D = DUNES, n = DUNES_TOD.length, i = Math.floor(((x % n) + n) % n), f0 = (((x % n) + n) % n) - i, f = f0 * f0 * (3 - 2 * f0), /* (eased: each time of day lingers a moment) */ a = DUNES_TOD[i], b = DUNES_TOD[(i + 1) % n], L = k => a[k] + (b[k] - a[k]) * f;
  const fancy = settings.gfx === 'fancy', night = L('night');
  dtv.copy(a.sun).lerp(b.sun, f).normalize();
  // the shadow-casting sun stays well up (a low sun's shadows stretch for miles), the sky shows the real one
  SUN_OFF.set(dtv.x, Math.max(0.45, dtv.y), dtv.z).normalize().multiplyScalar(200);
  const sI = L('sunI') * (1 - 0.75 * st), hI = L('hI') * (1 - 0.3 * st);
  sun.color.copy(a.sunC).lerp(b.sunC, f); sun.intensity = fancy ? sI : sI * 0.62;
  hemi.color.copy(a.hs).lerp(b.hs, f); hemi.groundColor.copy(a.hg).lerp(b.hg, f); hemi.intensity = fancy ? hI : hI * 1.4;
  if (fancy) { renderer.toneMappingExposure = L('exp') * 0.92; scene.environment = null; } // (the shared sky reflection washed the sand out pale)
  const U = D.skyU;
  if (U) {
    U.sun.value.copy(dtv); U.top.value.copy(a.top).lerp(b.top, f); U.mid.value.copy(a.mid).lerp(b.mid, f); U.hor.value.copy(a.hor).lerp(b.hor, f);
    U.sunC.value.copy(a.sunC).lerp(b.sunC, f); U.glow.value = L('glow'); U.night.value = night; U.storm.value = st;
  }
  dtc.copy(a.fog).lerp(b.fog, f).lerp(new T.Color(0xb98552).multiplyScalar(1 - night * 0.75), st);
  scene.fog.color.copy(dtc); scene.background.copy(dtc);
  scene.fog.near = L('fn') + (25 - L('fn')) * st; scene.fog.far = L('ff') + (240 - L('ff')) * st;
  const tk = performance.now();
  if (D.stars) D.stars.material.opacity = dsm(0.35, 1, night) * (1 - st);
  if (D.flamePts) { D.flamePts.material.size = (2.6 + Math.sin(tk * 0.02) * 0.25) * (1 + night * 0.9 + st * 0.6); D.flamePts.material.opacity = 0.35 + 0.65 * Math.max(night, st * 0.6); }
  if (D.firePts) { D.firePts.material.size = (2.5 + night * 5) * (1 + Math.sin(tk * 0.017) * 0.08); D.firePts.material.opacity = 0.45 + night * 0.55; }
  if (D.lantPts) D.lantPts.material.opacity = dsm(0.1, 0.7, night);
  for (const m of D.nightMats || []) m.emissiveIntensity = night * 0.55;
  const lights = night > 0.45 || st > 0.5;
  for (const c of cars) { const hl = c.mesh && c.mesh.group.userData.headlight; if (hl) { hl.visible = lights; hl.intensity = lights ? (fancy ? 320 : 240) : 0; } }
  return night;
}
// one quarter of the day per lap of the leader, carried on through the match (laps races go dawn to night)
function dunesDayTick(dt) {
  const C = TUNING.dunes, ck = dunesClock;
  if (state === 'menu') { ck.day = 0.55; ck.lead = null; return; }
  if (state === 'countdown' && typeof roundNo !== 'undefined' && roundNo <= 1 && ck.round !== 1) ck.day = 0;
  if (typeof roundNo !== 'undefined') ck.round = roundNo;
  const run = activeCars().filter(c => c.alive && !c.falling);
  if (!run.length || (state !== 'race' && state !== 'roundEnd')) { ck.lead = null; return; }
  const lead = Math.max(...run.map(c => c.prog - (c.startProg || 0)));
  if (ck.lead != null) { const d = (lead - ck.lead) / N; if (d > 0 && d < 0.2) ck.day = (ck.day + d * C.dayPerLap) % 4; }
  ck.lead = lead;
}
function dunesTick(dt, t) {
  if (!dunesOn()) return;
  const D = DUNES, C = TUNING.dunes, ck = dunesClock;
  dunesDayTick(dt);
  const sunset = ck.day > 1.85 && ck.day < 2.6 && C.storm > 0 && state !== 'menu';
  ck.storm += ((sunset ? 1 : 0) - ck.storm) * Math.min(1, dt * 0.8);
  dunesApplyDay(ck.day, ck.storm);
  dunesCamGuard();
  if (D.sky) D.sky.position.copy(camera.position);
  // blowing sand
  if (D.sand) {
    D.sand.visible = ck.storm > 0.02; D.sand.material.opacity = ck.storm * 0.85;
    if (D.sand.visible) { const a = D.sand.geometry.attributes.position.array, n = a.length / 3; for (let i = 0; i < n; i++) { let x = a[i * 3] + dt * (55 + (i % 7) * 4), z = a[i * 3 + 2] + dt * 18; a[i * 3] = x > 100 ? x - 200 : x; a[i * 3 + 2] = z > 100 ? z - 200 : z; } D.sand.geometry.attributes.position.needsUpdate = true; D.sand.position.set(camera.position.x, camera.position.y - 12, camera.position.z); }
  }
  // the camel train round the camp
  if (D.train) { const tr = D.train; tr.t += dt * 0.006; tr.list.forEach(c => { const a = (tr.t - c.ph) * 6.28, x = tr.cx + Math.cos(a) * tr.rx, z = tr.cz + Math.sin(a) * tr.rz, x2 = tr.cx + Math.cos(a + 0.02) * tr.rx, z2 = tr.cz + Math.sin(a + 0.02) * tr.rz; c.g.position.set(x, D.gH(x, z), z); c.g.lookAt(x2, c.g.position.y, z2); c.legs.forEach((l, k) => l.rotation.x = Math.sin(t * 6 + k * 1.6) * 0.35); }); }
  // the herd: scatters when a car drives at it, wanders back once the cars have gone
  const H = D.herd;
  if (H) {
    let near = false;
    for (const c of cars) if (c.active && c.alive && !c.falling && Math.hypot(c.pos.x - H.x, c.pos.z - H.z) < C.herdNear) near = true;
    if (near) { if (H.t > 2 && typeof sfx === 'function' && H.kk < 0.3) sfx('bump', { x: H.x, z: H.z }, 0.3); H.t = 0; } else H.t += dt;
    const want = H.t < C.herdBack ? 1 : 0, prev = H.kk;
    H.kk = Math.max(0, Math.min(1, H.kk + (want ? dt * 1.4 : -dt * 0.25)));
    const moving = Math.abs(H.kk - prev) > 1e-4, e = H.kk * H.kk * (3 - 2 * H.kk);
    for (const a of H.list) {
      a.bx = (a.bx || 0) * Math.max(0, 1 - dt * 0.5); a.bz = (a.bz || 0) * Math.max(0, 1 - dt * 0.5);
      const x = a.hx + (a.ax - a.hx) * e + a.bx, z = a.hz + (a.az - a.hz) * e + a.bz;
      a.g.position.set(x, D.gH(x, z), z);
      if (moving) a.g.rotation.y = Math.atan2((a.ax - a.hx) * (want ? 1 : -1), (a.az - a.hz) * (want ? 1 : -1)); else a.g.rotation.y = a.face + Math.sin(t * 0.4 + a.ph) * 0.3;
      a.legs.forEach((l, k) => l.rotation.x = moving ? Math.sin(t * 20 + k * 1.6) * 0.6 : 0);
      // a car that hits a camel shoves it aside and loses a little speed: a camel never walls a car in
      if (state === 'race') for (const c of cars) {
        if (!c.active || !c.alive || c.falling || c.air) continue;
        const dx = x - c.pos.x, dz = z - c.pos.z, dd = Math.hypot(dx, dz), R = a.r + 1.5;
        if (dd < R) {
          const sp = Math.hypot(c.vel.x, c.vel.y), nx = dd > 0.01 ? dx / dd : (sp > 0.1 ? c.vel.x / sp : 1), nz = dd > 0.01 ? dz / dd : (sp > 0.1 ? c.vel.y / sp : 0);
          a.bx += nx * (R - dd + 0.5); a.bz += nz * (R - dd + 0.5); // the camel stumbles out of the way
          if (!a.hitT || t - a.hitT > 0.6) { c.vel.multiplyScalar(0.85); a.hitT = t; if (typeof sfx === 'function') sfx('bump', { x, z }, 0.4); }
        }
      }
    }
  }
  // the pool ripples
  if (D.water) D.water.material.opacity = 0.86 + Math.sin(t * 1.3) * 0.04;
  // the pyramid's side roads and the camel short cut run far out of the chase camera's view: no off-screen
  // knock-outs there (all three roads land back together), wearing off a second after
  // (only while the car keeps up: one stuck a long way behind the leader drops out like anywhere else)
  const lead = Math.max(0, ...cars.filter(c => c.active && c.alive).map(c => c.prog));
  if (state === 'race') for (const c of cars) {
    if (!c.active || !c.alive) continue;
    if ((lead - c.prog) * SPACING > C.stuckGap) continue;
    const u = dunesPyrU(c.idx), x = dunesIn(c.idx, 'Camel corner');
    if ((u >= 0 && u < 1) || (x >= 0 && dunesCarLat(c) > DUNES.verge - 2)) c.off = Math.min(c.off || 0, -1);
  }
}
// The camera frames every car; with the pack split round the pyramid it can end up inside it. Lift it clear
// (over the pyramid's steps, keeping its aim).
const dunesLook = new T.Vector3(), dunesDir = new T.Vector3();
function dunesPyrHeight(x, z) {
  const Y = DUNES.pyr; if (!Y || !Y.layers) return -1e9;
  const dx = x - Y.x, dz = z - Y.z, b = dx * Y.tx + dz * Y.tz, a = dx * -Y.tz + dz * Y.tx;
  let y = -1e9; for (const L of Y.layers) if (Math.abs(a) < L.w && b > L.a0 && b < L.a1) y = L.y;
  return y;
}
function dunesCamGuard() {
  const h = dunesPyrHeight(camera.position.x, camera.position.z); if (h === -1e9) return;
  const want = h + 4; if (camera.position.y >= want) return;
  camera.getWorldDirection(dunesDir);
  dunesLook.copy(camera.position).addScaledVector(dunesDir, Math.max(10, camera.position.distanceTo(camTarget)));
  camera.position.y = want; camera.lookAt(dunesLook); camera.updateMatrixWorld();
}
// Over the pyramid the pack splits three ways, 100 m across: the chase cam swings up to a very high shot
// behind the pack, with all three roads in view, and back down behind the cars once they're over.
const dunesHigh = { w: 0, along: null, look: new T.Vector3(), pos: new T.Vector3(), want: new T.Vector3(), aim: new T.Vector3() };
function dunesHighCam(dt) {
  const C = TUNING.dunes, Y = DUNES.pyr, H = dunesHigh;
  // every car from a little before the pyramid to a little past it counts (so the aim never jumps as one
  // comes or goes); the shot is up while any of them hasn't reached the far end yet
  let on = false, sum = 0, n = 0;
  if (dunesOn() && Y && C.pyrCam > 0 && state === 'race') for (const c of activeCars()) {
    if (!c.alive || c.falling) continue;
    let d = c.idx * SPACING - Y.from; const L = N * SPACING; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
    if (d < -80 || d > Y.len + 80) continue;
    if (d > -60 && d < Y.len * 0.97) on = true;
    sum += d; n++;
  }
  H.w = Math.max(0, Math.min(1, H.w + (on ? 1 : -1) * dt * C.pyrCamIn));
  if (n) {
    const tgt = Math.max(0, Math.min(Y.len, sum / n)) - Y.len / 2;
    if (H.along == null || H.w <= dt * C.pyrCamIn + 1e-6) H.along = tgt; // first frame of the shot: start on the pack
    const step = (tgt - H.along) * Math.min(1, dt * 1.5);
    H.along += Math.max(-60 * dt, Math.min(60 * dt, step)); // glide, never jump
  }
  if (H.along != null) H.aim.set(Y.x + Y.tx * H.along, Y.y + 10, Y.z + Y.tz * H.along);
  if (H.w <= 0) return;
  const e = H.w * H.w * (3 - 2 * H.w);
  H.want.set(H.aim.x - Y.tx * C.pyrCamBack, Y.y + C.pyrCamUp, H.aim.z - Y.tz * C.pyrCamBack);
  camera.getWorldDirection(dunesDir);
  H.look.copy(camera.position).addScaledVector(dunesDir, Math.max(10, camera.position.distanceTo(camTarget)));
  H.look.lerp(H.aim, e);
  camera.position.lerp(H.want, e); camera.lookAt(H.look);
  const fov = camera.fov + (C.pyrCamFov - camera.fov) * e;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  // everyone is in this shot: nobody is knocked out as off screen while it's up
  if (e > 0.5 && !netClient) for (const c of cars) if (c.alive) c.off = Math.min(c.off || 0, 0);
}
const dunesBaseUpdateCamera = updateCamera;
updateCamera = function (dt) { dunesBaseUpdateCamera(dt); dunesHighCam(dt); };
window.__dunesPlay = { aim: c => modeAiTarget(c), high: dunesHigh, clock: dunesClock, lanes: dunesLanes, pyrU: dunesPyrU, sideOff: dunesSideOff, midH: dunesMidH, ground: dunesGround, lat: dunesLat, sec: dunesIn, padAt: dunesPadAt };
