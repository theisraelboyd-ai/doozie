// ---------- Thistlebridge: what happens during a race ----------
// The set is built in src/03-x-kit-thistle.js (THISTLE). Here:
//   soft walls: the lane and its fields, the courtyard ring and the inn shortcut are all drivable; hedges,
//     walls, the garden in the middle of the courtyard and the castle walls bounce you back. Nowhere drops
//     you off except the river gorge under the Big Bridge (the bridge's parapets keep you on it).
//   surfaces: cobbles off the lane in the courtyard are a little slower than the lane, grass slower again
//     (09-physics' verge speed); the inn passage counts as road. Cobbles give the pads a light rumble.
//   the inn's carriage doors smash when you drive into them (and rebuild themselves when nobody's near).
//   the bell tower rings on the last lap (laps races) or for the final two (knock-out), the townsfolk jump
//   and wave as cars go past, the windmill turns and the lumberjacks chop.
TUNING.thistle = {
  cobbleTop: 30,    // top speed on the courtyard cobbles off the lane, m/s (lane 34, grass 22)
  innTop: 0.97,     // share of full speed in the inn's carriage passage
  doorSlow: 0.8,    // speed kept when you smash the inn doors
  doorBack: 10,     // seconds before the inn doors stand again (once nobody's within 30 m)
  rumble: 0.18,     // how hard the cobbles buzz a pad (0 = off)
  bellEvery: 1.6,   // seconds between bell strokes while it rings
  bounce: 1.5,      // how hard the soft walls push you back (1 = stop dead against them, 2 = full bounce)
  story: 1,         // the lap-by-lap story (fires, army, dragon, burnt town): 1 on, 0 off
  storySkip: 0,     // dev preview: start each race this many story steps in (8 = the burnt last lap)
  armySpeed: 2.6,   // how fast the army marches, m/s
  armyGap: 7,       // metres between soldiers in the column (room to weave through)
  breathEvery: 4,   // seconds the dragon rests between breaths
  breathTime: 2.4,  // seconds each breath sweeps across the road
  burnTime: 2,      // seconds a car stays on fire (slower) after the breath catches it
  // the courtyard (Quentin 12-18 19:02: "multiple routes... boosters on the outside, slower in the middle, weapons
  // in the middle", "more stalls, more stuff to blow up, more weapons")
  gardenTop: 26,    // top speed on the garden road through the middle, m/s
  padBoost: 1.7,    // the boost pads round the outside: up to this much of top speed ... (Quentin 12-19: "a lot faster")
  padTime: 1.8,     // ... for this long
  gardenAi: 0.4,    // share of computer cars that take the garden road
  grace: 150,       // in the courtyard nobody is knocked out for being off screen or behind unless this far behind (m)
  stallSlow: 0.86,  // speed kept smashing through a market stall
  cartSize: 1.2,    // the hay carts that hide the good weapons, x their real size (Quentin 12-21: smaller, more detailed)
};
TUNING_RANGES.thistle = {
  cobbleTop: [15, 40, 1, 'Thistlebridge: top speed on the cobbles'],
  innTop: [0.6, 1.1, 0.01, 'Thistlebridge: speed through the inn (share)'],
  doorSlow: [0.3, 1, 0.05, 'Thistlebridge: speed kept smashing the inn doors'],
  doorBack: [2, 60, 1, 'Thistlebridge: inn doors back after (s)'],
  rumble: [0, 1, 0.02, 'Thistlebridge: cobble rumble'],
  bellEvery: [0.6, 5, 0.1, 'Thistlebridge: seconds between bell strokes'],
  bounce: [1, 2, 0.05, 'Thistlebridge: wall bounce'],
  story: [0, 1, 1, 'Thistlebridge: lap-by-lap story on'],
  storySkip: [0, 8, 1, 'Thistlebridge: start the story at step'],
  armySpeed: [0, 8, 0.1, 'Thistlebridge: army march speed'],
  armyGap: [3, 15, 0.5, 'Thistlebridge: gap between soldiers (m)'],
  breathEvery: [1, 15, 0.5, 'Thistlebridge: dragon rests between breaths (s)'],
  breathTime: [0.5, 6, 0.1, 'Thistlebridge: dragon breath sweep (s)'],
  burnTime: [0, 5, 0.1, 'Thistlebridge: seconds on fire after the breath'],
  gardenTop: [12, 40, 1, 'Thistlebridge: top speed on the garden road'],
  padBoost: [1, 2, 0.05, 'Thistlebridge: courtyard boost pads (x top speed)'],
  padTime: [0.2, 4, 0.1, 'Thistlebridge: boost pad time (s)'],
  gardenAi: [0, 1, 0.05, 'Thistlebridge: computer cars taking the garden road'],
  grace: [0, 400, 10, 'Thistlebridge: courtyard knock-out protection (m behind)'],
  stallSlow: [0.3, 1, 0.02, 'Thistlebridge: speed kept smashing a stall'],
  cartSize: [0.6, 2.5, 0.05, 'Thistlebridge: hay cart size (new round)'],
};
// the church bell: a deep FM bell with a hum under it
SFX['thistle.bell'] = { v: 0.9, gap: 0.4, f(t, o) { aBell(196, t, 3.2, 0.32, o, 2.76, 3.2); aBell(392, t + 0.005, 2.2, 0.12, o, 3.1, 1.6); aBell(98, t, 3.6, 0.18, o, 2.0, 1.2); } };
if (typeof CAM_CUES !== 'undefined') CAM_CUES.thistle = Object.fromEntries(THISTLE.SECTIONS.map(s => [s[0], 'chase'])); // Quentin, 12-18: a plain chase all race

var TH = { door: { up: true, t: 0, fly: 0 }, bell: { ring: false, t: 0, swing: 0, strokes: 0 }, rung: false };
const thOn = () => curTrack && curTrack.id === 'thistle' && THISTLE.LIM_L;
function thLat(car, k) { return (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z; }
function thInBridge(k) { const [a, b] = THISTLE.bridgeK; return a <= b ? k >= a && k <= b : k >= a || k <= b; }
function thWall(car, nx, nz, pen) { // push the car pen metres along (nx, nz) and bounce off
  car.pos.x += nx * pen; car.pos.z += nz * pen;
  const vn = car.vel.x * nx + car.vel.y * nz;
  if (vn < 0) { car.vel.x -= nx * vn * TUNING.thistle.bounce; car.vel.y -= nz * vn * TUNING.thistle.bounce; if (vn < -8 && car.human) rumble(car, 0.35, 0.3, 110); }
}
// the nearest point on the inn shortcut's centre line
function thInnNear(x, z) {
  const C = THISTLE.INNCUT; let best = { d: 1e9, x: 0, z: 0, s: 0 }, acc = 0;
  for (let i = 0; i < C.length - 1; i++) {
    const [ax, az] = C[i], [bx, bz] = C[i + 1], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (L * L)));
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, x: px, z: pz, s: acc + t * L };
    acc += L;
  }
  return best;
}

const thBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (!thOn()) return thBaseEdgeCheck(car, dt);
  const TB = THISTLE, TW = TB.TOWN, k = car.idx, x = car.pos.x, z = car.pos.z, lat = thLat(car, k);
  if (car.falling) return;
  // the river gorge: the bridge deck (with parapets) or a long way down
  if (Math.hypot(x - TB.BRIDGE.x, z - TB.BRIDGE.z) < 160) {
    if (thRiverDist(x, z) < TB.GORGE) {
      const onDeck = thInBridge(k) && Math.abs(lat) <= TB.BRIDGE.deck;
      if (onDeck) { car.thDeck = true; return; }
      if (car.thDeck && thInBridge(k) && Math.abs(lat) < TB.BRIDGE.deck + 4) { const s = Math.sign(lat); thWall(car, -NRM[k].x * s, -NRM[k].z * s, Math.abs(lat) - TB.BRIDGE.deck); return; }
      if (car.alive && !(car.air && car.y > 3)) { car.falling = true; car.vy = 2; car.thDeck = false; knockOut(car, 'fell in the river'); }
      return;
    }
    car.thDeck = false;
  }
  // the Coaching Inn is solid (Quentin 12-19: "you can go through the wall of it"): only its carriage passage is open
  const fr = TB.innFrame;
  if (fr && Math.abs(x - fr.x) < 45 && Math.abs(z - fr.z) < 45) {
    const dx = x - fr.x, dz = z - fr.z, c = Math.cos(fr.ry), s = Math.sin(fr.ry), lx = dx * c - dz * s, lz = dx * s + dz * c, ax = Math.abs(lx), az = Math.abs(lz);
    const H = fr.half, R = 1.2, W = fr.wing ? fr.wing[lx < 0 ? 0 : 1] : 20; // (car radius; each wing's length out from the arch)
    if (az < 8 + R && ax > H - 0.4 && ax < H + W + R) {
      const sx = Math.sign(lx) || 1, sz = Math.sign(lz) || 1;
      let pen = 8 + R - az, nx = s * sz, nz = c * sz; // out of the front or back
      if (H + W + R - ax < pen) { pen = H + W + R - ax; nx = c * sx; nz = -s * sx; } // out of the far end
      if (ax - (H - 0.4) < pen) { pen = ax - (H - 0.4); nx = -c * sx; nz = s * sx; } // back into the passage
      thWall(car, nx, nz, pen); return;
    }
  }
  // the dragon, once it has landed in the square, is a big solid lump: drive round it
  const Dr = TB.dragon;
  if (Dr && TH.story && TH.story.dragon === 2) { const dx = x - Dr.x, dz = z - Dr.z, d = Math.hypot(dx, dz); if (d < 10) { thWall(car, dx / (d || 1), dz / (d || 1), 10 - d); return; } }
  const td = thTownD(x, z), rx = (x - TW.x) / (td || 1), rz = (z - TW.z) / (td || 1);
  if (td < TB.ISLE) { // the garden in the middle of the courtyard: its wall holds you, except on the garden road
    const G = TB.GROAD, g = thGR(x, z);
    if (g.s > 0 && g.s < G.L && Math.abs(g.p) < G.w + 3) { if (Math.abs(g.p) > G.w) { const s = Math.sign(g.p); thWall(car, -G.px * s, -G.pz * s, Math.abs(g.p) - G.w); } return; }
    return thWall(car, rx, rz, TB.ISLE - td);
  }
  if (td <= TB.CY + 4 && thInStand(x, z)) { // the grandstand: bounce off its side
    const o = thStand(x, z), a = TB.SPOKE, s = Math.sign(o.p) || 1;
    return thWall(car, -Math.sin(a) * s, Math.cos(a) * s, TB.STAND - Math.abs(o.p));
  }
  if (td <= TB.CY) return;
  const inWall = td < TW.r + 6, lim = inWall ? TB.HALF + 1 : (lat > 0 ? TB.LIM_L[k] : TB.LIM_R[k]);
  if (Math.abs(lat) <= lim) return;
  const inn = thInnNear(x, z);
  if (inn.d < TB.INNW) return;
  // off every drivable bit: back onto the nearest one
  const s = Math.sign(lat);
  let best = { pen: Math.abs(lat) - lim, nx: -NRM[k].x * s, nz: -NRM[k].z * s };
  const opt = (pen, nx, nz) => { if (pen >= 0 && pen < best.pen) best = { pen, nx, nz }; };
  if (inWall) { opt(td - TB.CY, -rx, -rz); opt(TW.r + 6 - td, rx, rz); }
  if (inn.d < TB.INNW + 6) opt(inn.d - TB.INNW, (inn.x - x) / inn.d, (inn.z - z) / inn.d);
  thWall(car, best.nx, best.nz, best.pen);
};

// a car on the garden road is a long way from the lane: count it as moving along the lane from where the road
// goes into the garden to where it comes out (so its place in the race, and the knock-out rules, stay fair)
function thGardenIdx(x, z) {
  const G = THISTLE.GROAD; if (G.kIn == null || thTownD(x, z) > THISTLE.ISLE + 1) return -1;
  const g = thGR(x, z); if (g.s < G.sIn - 2 || g.s > G.sOut + 2 || Math.abs(g.p) > G.w + 4) return -1;
  let span = G.kOut - G.kIn; if (span < 0) span += N;
  return Math.round(G.kIn + Math.max(0, Math.min(1, (g.s - G.sIn) / (G.sOut - G.sIn))) * span) % N;
}
const thBaseNearestIdx = nearestIdx;
nearestIdx = function (car, full) {
  if (!full && car && car.pos && thOn()) { const k = thGardenIdx(car.pos.x, car.pos.z); if (k >= 0) return k; }
  return thBaseNearestIdx(car, full);
};

// surfaces, the cobble rumble, and the inn doors
const thBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (!thOn() || car.falling) return thBaseDriveCar.apply(this, arguments);
  const TB = THISTLE, F = TUNING.feel, P2 = TUNING.thistle, x = car.pos.x, z = car.pos.z, td = thTownD(x, z);
  const lat = thLat(car, car.idx), off = Math.abs(lat) > ROAD_W;
  let top = null;
  const inn = off && td > TB.TOWN.r ? thInnNear(x, z) : null;
  if (inn && inn.d < TB.INNW) top = F.topSpeed * P2.innTop;
  else if (off && td < TB.ISLE + 1 && thOnGRoad(x, z, 3)) top = P2.gardenTop;
  else if (off && td > TB.ISLE && td <= TB.CY + 1) top = P2.cobbleTop;
  // the inn doors: smash them by driving into them
  const D = TH.door, fr = TB.innFrame;
  if (D.up && inn && inn.d < TB.INNW + 1 && fr) {
    const dz = TB.doors.position.z, wx = fr.x + Math.sin(fr.ry) * dz, wz = fr.z + Math.cos(fr.ry) * dz;
    const along = (x - wx) * Math.sin(fr.ry) + (z - wz) * Math.cos(fr.ry);
    if (Math.abs(along) < 2.2) thSmashDoor(car);
  }
  if (P2.rumble > 0 && car.human && !car.air && td < TB.TOWN.r + 2) {
    const sp = Math.hypot(car.vel.x, car.vel.y);
    car.thRum = (car.thRum || 0) - dt;
    if (sp > 6 && car.thRum <= 0) { car.thRum = 0.13; rumble(car, P2.rumble * 0.25, P2.rumble * Math.min(1, sp / 30), 70); }
  }
  // the boost pads round the outside of the courtyard
  const pd = thPadAt(car);
  if (pd && car.alive) {
    const fw = Math.sin(car.h) * TAN[car.idx].x + Math.cos(car.h) * TAN[car.idx].z;
    if (fw > 0.5) {
      const want = F.topSpeed * P2.padBoost, vf = car.vel.x * Math.sin(car.h) + car.vel.y * Math.cos(car.h);
      if (vf < want) { const add = Math.min(want - vf, 150 * dt); car.vel.x += Math.sin(car.h) * add; car.vel.y += Math.cos(car.h) * add; }
      boostKick(car, P2.padTime, 1);
      if (!(car.thBoost > 0.2)) { sfx('boost.pad', car, 0.7); burst(car.pos.x, (car.gy || 0) + 0.5, car.pos.z, 0xffb030, 10, 6, 3, 0.5); if (car.human) rumble(car, 0.3, 0.5, 120); }
      car.thBoost = P2.padTime;
    }
  }
  const t0 = F.topSpeed, v0 = F.vergeTop;
  if (car.thBoost > 0) { car.thBoost -= dt; F.topSpeed *= 1 + (P2.padBoost - 1) * Math.min(1, car.thBoost / 0.5); }
  if (top != null) F.vergeTop = top;
  try { return thBaseDriveCar.apply(this, arguments); } finally { F.vergeTop = v0; F.topSpeed = t0; }
};
function thPadAt(car) {
  if (car.air) return null;
  const lat = thLat(car, car.idx);
  for (const pd of THISTLE.pads || []) { let d = car.idx - pd.k0; if (d < 0) d += N; if (d <= pd.len && Math.abs(lat - pd.lat) < pd.w) return pd; }
  return null;
}
function thSmashDoor(car) {
  const D = TH.door;
  D.up = false; D.t = 0; D.fly = 0; D.by = car;
  const sp = Math.hypot(car.vel.x, car.vel.y);
  car.vel.x *= TUNING.thistle.doorSlow; car.vel.y *= TUNING.thistle.doorSlow;
  burst(car.pos.x, (car.gy || 0) + 2, car.pos.z, 0x8d5a32, 26, 9, 7, 1.1); burst(car.pos.x, (car.gy || 0) + 3, car.pos.z, 0xd7b98a, 12, 6, 9, 0.8);
  sfx('ko.smash', car, Math.min(1, sp / 30));
  if (car.human) rumble(car, 0.8, 0.6, 220);
}
function thDoorStand() {
  const D = TH.door; D.up = true; D.fly = 0;
  const g = THISTLE.doors; if (!g) return;
  g.visible = true; g.children.forEach((leaf, i) => { leaf.rotation.set(0, 0, 0); leaf.position.y = 0; });
}

// weapons: spread the rows across the wide lane. The good ones (Quentin, 12-18: "weapons hidden in items that
// match the scenery... you can crash into, destroy, and inside there will be a weapon") use the weapons lane's
// hideouts (18-weapons.js): here a hay cart out on the fields, or a market stall on the courtyard cobbles.
function thLootProp(town) {
  const g = new T.Group();
  const M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const b = (c, px, py, pz, sx, sy, sz) => { const m = new T.Mesh(boxGeo, M(c)); m.position.set(px, py + sy / 2, pz); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
  if (town) { // a market stall piled with crates
    b(0x8a6a48, 0, 0, 0, 7, 1.2, 3);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(0x5a3a22, sx * 3.3, 0, sz * 1.4, 0.25, 3.6, 0.25);
    b(0xc62828, 0, 3.6, 0, 7.6, 0.5, 3.6); b(0xf5f5f5, 0, 4.1, 0, 7.6, 0.4, 3.0);
    for (let i = 0; i < 3; i++) b(0xb98a52, -2.2 + i * 2.2, 1.2, 0, 1.5, 1.3, 1.5);
  } else if (typeof thGeo === 'function' && TUNING.thistleLook && TUNING.thistleLook.on && settings.gfx !== 'low') {
    // a two-wheeled farm cart heaped with hay, roped down, a pitchfork stuck in the top (Quentin 12-21: smaller and
    // more detailed). Modelled at its real size (about 2.4 x 4.4 m) and shrunk back against the hideout size up-scale.
    const m = new T.Mesh(thCartGeo || (thCartGeo = thGeo(thCartParts())), thVMat()); m.castShadow = true; m.receiveShadow = true; g.add(m);
    g.scale.setScalar(TUNING.thistle.cartSize / ((typeof TUNING.pickups !== 'undefined' && TUNING.pickups.hideScale) || 1));
    g.userData.burst = [0xe6c36a, 0xd4b058, 0x7a5232, 0xf0d27f];
  } else { // a hay cart
    b(0x7a5232, 0, 0.9, 0, 3.2, 1.2, 5.6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.35, 12), M(0x4a3424)); w.rotation.z = Math.PI / 2; w.position.set(sx * 1.75, 0.9, sz * 1.8); g.add(w); }
    b(0xe6c36a, 0, 2.1, 0, 3.0, 1.8, 5.2); b(0xf0d27f, 0, 3.9, 0.3, 2.4, 0.9, 3.6);
    b(0x6b4a2a, 0, 1.1, 3.8, 0.25, 0.25, 2.4);
  }
  return g;
}
let thCartGeo = null;
function thCartParts() {
  const G = TH_G, B = G.box, K = TH_LOOK.K, P2 = [], add = (geo, c, p, s, r, k) => P2.push([geo, c, p, s, r || null, k]);
  const WD = 0x7a5232, WD2 = 0x5e3e24, IRON = 0x2b2622, HAY = 0xe0bd62, HAY2 = 0xcfa64e, HAY3 = 0xeed58a;
  // the bed, plank sides with stakes, the tailboard
  add(B, WD2, [0, 1.05, 0], [2.2, 0.14, 4.0], null, K.wood);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) add(B, i % 2 ? WD : 0x845a38, [sx * 1.08, 1.27 + i * 0.24, 0], [0.07, 0.2, 4.0], null, K.wood);
    for (let i = 0; i < 4; i++) add(B, WD2, [sx * 1.14, 1.45, -1.8 + i * 1.2], [0.1, 1.0, 0.1], null, K.wood);
  }
  for (const sz of [-1, 1]) for (let i = 0; i < 2; i++) add(B, WD, [0, 1.27 + i * 0.3, sz * 1.97], [2.1, 0.22, 0.07], null, K.wood);
  add(B, IRON, [0, 0.82, -0.2], [2.7, 0.14, 0.14], null, K.iron); // the axle
  // two big spoked wheels
  for (const sx of [-1, 1]) {
    const x = sx * 1.32, z = -0.2, y = 0.82, R = 0.8;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(B, i % 2 ? WD2 : 0x523620, [x, y + Math.cos(a) * R, z + Math.sin(a) * R], [0.14, 0.15, 0.44], [a, 0, 0], K.wood); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(B, IRON, [x + sx * 0.02, y + Math.cos(a) * (R + 0.07), z + Math.sin(a) * (R + 0.07)], [0.15, 0.04, 0.44], [a, 0, 0], K.iron); } // iron tyre
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; add(B, WD, [x, y, z], [0.08, R * 2 - 0.1, 0.08], [a, 0, 0], K.wood); }
    add(G.cyl8, WD2, [x, y, z], [0.18, 0.24, 0.18], [0, 0, Math.PI / 2], K.wood);
  }
  // the shafts down to the ground at the front, a cross bar, and a prop stick so it stands level
  for (const sx of [-1, 1]) add(B, WD, [sx * 0.62, 0.72, 2.85], [0.1, 0.1, 2.1], [0.33, 0, 0], K.wood);
  add(B, WD2, [0, 0.98, 2.1], [1.34, 0.1, 0.1], null, K.wood); add(B, WD2, [0, 0.5, 2.0], [0.08, 1.0, 0.08], [-0.2, 0, 0], K.wood);
  // the load: a heaped mound of hay that bulges over the sides, loose tufts, twine
  add(B, HAY2, [0, 1.75, 0], [2.3, 0.9, 3.9], null, K.straw);
  for (const [x, y, z, s, c] of [[-0.55, 2.2, -1.2, 0.95, HAY], [0.5, 2.25, -1.25, 0.9, HAY3], [0, 2.35, 0, 1.15, HAY], [-0.6, 2.25, 0.3, 0.9, HAY2],
    [0.6, 2.2, 0.4, 0.95, HAY3], [-0.3, 2.2, 1.3, 0.9, HAY], [0.45, 2.15, 1.35, 0.85, HAY2], [0, 2.75, -0.6, 0.7, HAY3], [0.1, 2.75, 0.7, 0.65, HAY]])
    add(G.ico0, c, [x, y, z], [s * 1.1, s * 0.7, s * 1.2], [x, z, 0], K.straw);
  for (const [x, z, a] of [[-1.15, -0.9, 0.5], [1.2, 0.5, -0.4], [-1.1, 1.2, 0.7], [1.15, -1.4, -0.6], [0.3, 1.95, 0.2]]) add(G.cone4, HAY3, [x, 1.8, z], [0.32, 0.6, 0.12], [a, 0, x > 0 ? -1.2 : 1.2], K.straw);
  for (const z of [-0.9, 0.9]) { add(B, 0x8a7a5a, [0, 3.02, z], [1.5, 0.05, 0.06], null, K.cloth); for (const sx of [-1, 1]) add(B, 0x8a7a5a, [sx * 1.05, 2.45, z], [0.05, 1.2, 0.06], [0, 0, -sx * 0.45], K.cloth); }
  // a pitchfork stuck in the top
  add(B, 0x8a6a48, [0.55, 3.35, -0.9], [0.06, 1.7, 0.06], [0.35, 0, -0.25], K.wood);
  for (const dx of [-0.1, 0, 0.1]) add(B, IRON, [0.32 + dx, 4.1, -0.62], [0.025, 0.4, 0.025], [0.35, 0, -0.25], K.iron);
  add(B, IRON, [0.32, 3.95, -0.68], [0.25, 0.03, 0.03], [0.35, 0, -0.25], K.iron);
  return P2;
}
if (typeof HIDEOUT_PROPS !== 'undefined') HIDEOUT_PROPS.thistle = () => thLootProp(false);
const thBaseSetupCrates = setupCrates;
setupCrates = function () {
  thBaseSetupCrates();
  if (!thOn()) return;
  const TB = THISTLE, rnd = seededRand('thistle-extra:' + N);
  for (const m of moundMeshes) scene.remove(m); moundMeshes = []; mounds = []; // (no raised mounds on this track)
  for (const c of crates.slice()) {
    if (!c.gold) { c.lat *= 2; const p = trackPoint(c.k, c.lat); c.x = p.x; c.z = p.z; continue; }
    // a row's good weapon: its hideout goes out on the fields (a hay cart), or the cobbles in town (a market stall)
    const s = Math.sign(c.lat) || 1, town = TB.IN_TOWN[c.k], lim = s > 0 ? TB.LIM_L[c.k] : TB.LIM_R[c.k];
    c.lat = s * (town ? TB.HALF + 14 : Math.min(lim - 6, TB.HALF + 10)); const p = trackPoint(c.k, c.lat); c.x = p.x; c.z = p.z;
    if (c.hide && typeof hideIn === 'function') { scene.remove(c.hide.g); hideIn(c, thLootProp(town), 3.6); c.hide.g.position.y = groundAt(c.x, c.z, c.k); scene.add(c.hide.g); }
  }
  { // one everyday weapon in the inn's dark carriage passage (the shortcut)
    const C = TB.INNCUT, x = (C[1][0] + C[2][0]) / 2, z = (C[1][1] + C[2][1]) / 2, k = nearestOnTrack(x, z).i, item = PICKUPS.plain[Math.floor(rnd() * PICKUPS.plain.length)];
    crates.push({ m: makePickup(item, false), x, z, y: 0, k, lat: (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z, gold: false, base: item, item, gone: 0, grow: 1, ph: rnd() * 6, th: true });
  }
  { // the garden road's weapons: a row of everyday ones at the way in, two good ones in market stalls beside the
    // road, and a good one hanging right under the bell tower's arch (the slow way through has the weapons)
    const G = TB.GROAD, gp = (u, v) => [G.a[0] + G.ux * u + G.px * v, G.a[1] + G.uz * u + G.pz * v];
    const add = (u, v, gold, hide) => {
      const [x, z] = gp(u, v), k = nearestOnTrack(x, z).i, list = gold ? PICKUPS.good : PICKUPS.plain, item = list[Math.floor(rnd() * list.length)];
      const e = { m: makePickup(item, gold), x, z, y: 0, k, lat: 0, gold, base: item, item, gone: 0, grow: 1, ph: rnd() * 6, th: true };
      crates.push(e);
      if (hide && typeof hideIn === 'function') { hideIn(e, thLootProp(true), 3.6); e.hide.g.rotation.y = G.ry + Math.PI / 2; scene.add(e.hide.g); }
    };
    for (const v of [-5, 0, 5]) add(G.sIn + 12, v, false);
    add(G.sIn + 50, 4, true, true); add(G.sIn + 88, -4, true, true);
    add(G.sT, 0, true);
    // and everyday ones by every other market stall out on the cobbles
    (TB.stalls || []).forEach((st, i) => {
      if (i % 2) return;
      const dx = TB.TOWN.x - st.x, dz = TB.TOWN.z - st.z, d = Math.hypot(dx, dz) || 1, x = st.x + dx / d * 6, z = st.z + dz / d * 6, k = nearestOnTrack(x, z).i;
      const item = PICKUPS.plain[Math.floor(rnd() * PICKUPS.plain.length)];
      crates.push({ m: makePickup(item, false), x, z, y: 0, k, lat: 0, gold: false, base: item, item, gone: 0, grow: 1, ph: rnd() * 6, th: true });
    });
  }
  for (const c of crates) { const gy = groundAt(c.x, c.z, c.k); c.y = gy + (c.gold ? 1.7 : 1.4); c.m.position.set(c.x, c.y, c.z); if (!c.m.parent) scene.add(c.m); if (c.hide) c.hide.g.position.set(c.x, gy, c.z); }
};
// more good weapons out in the fields, each in its own hay cart (the weapons lane clears these "extra"
// hideouts every round, so they go back in after each reset)
if (typeof resetWeapons === 'function') {
  const thBaseResetWeapons = resetWeapons;
  resetWeapons = function () {
    const r = thBaseResetWeapons.apply(this, arguments);
    if (thOn() && typeof addHideout === 'function') {
      const TB = THISTLE, rnd = seededRand('thistle-gold:' + N);
      for (const [f, side] of curTrack.goldF || []) {
        const k = Math.round(f * N) % N, p = trackPoint(k, side * (TB.HALF + 17));
        const e = addHideout({ x: p.x, z: p.z, item: PICKUPS.good[Math.floor(rnd() * PICKUPS.good.length)], r: 3.6, prop: thLootProp(thTownD(p.x, p.z) < TB.TOWN.r) });
        e.m.visible = e.hide.g.visible = settings.weapons;
      }
    }
    return r;
  };
}

// the things to smash (hay bales, log stacks, barrels, crates, pumpkins: built by the kit in THISTLE.smash)
const thSmM4 = new T.Matrix4(), thSmQ = new T.Quaternion(), thSmE = new T.Euler();
function thSmashPose(o) {
  const K2 = o.K, s = o.alive ? 1 : 0.0001;
  thSmQ.setFromEuler(thSmE.set(K2.rx, o.ry, 0, 'YXZ'));
  thSmM4.compose(new T.Vector3(o.x, o.y + K2.y * (K2.rx ? K2.sc[0] / 1.3 : 1), o.z), thSmQ, new T.Vector3(K2.sc[0] * s, K2.sc[1] * s, K2.sc[2] * s));
  o.im.setMatrixAt(o.i, thSmM4); o.im.instanceMatrix.needsUpdate = true;
}
function thSmashTick(dt, live) {
  const L = THISTLE.smash; if (!L) return;
  for (const o of L) {
    if (!o.alive) {
      o.t += dt;
      if (o.t > 30 && !live.some(c => Math.abs(c.pos.x - o.x) + Math.abs(c.pos.z - o.z) < 60)) { o.alive = true; thSmashPose(o); }
      continue;
    }
    if (state !== 'race') continue;
    const r = o.kind === 'logs' ? 3.4 : 2.4;
    for (const c of live) {
      if (Math.abs(c.pos.x - o.x) > r || Math.abs(c.pos.z - o.z) > r || (c.y || 0) > 2.5) continue;
      o.alive = false; o.t = 0; thSmashPose(o);
      const sp = Math.hypot(c.vel.x, c.vel.y);
      burst(o.x, o.y + 1, o.z, o.K.burst[0], 14, 6 + sp * 0.15, 6, 0.9); burst(o.x, o.y + 1.2, o.z, o.K.burst[1], 8, 5, 8, 1);
      c.vel.x *= o.K.slow; c.vel.y *= o.K.slow;
      sfx('bump', c, 0.45);
      if (c.human) rumble(c, 0.3, 0.4, 90);
      break;
    }
  }
}
function thSmashReset() { for (const o of THISTLE.smash || []) { o.alive = true; o.t = 0; thSmashPose(o); } for (const st of THISTLE.stalls || []) { st.alive = true; st.t = 0; st.g.visible = true; } }
// the market stalls on the cobbles: drive through one and it bursts (it's back half a minute later)
function thStallBurst(st, car) {
  st.alive = false; st.t = 0; st.g.visible = false;
  burst(st.x, 1.5, st.z, st.col, 18, 8, 8, 1); burst(st.x, 1.2, st.z, 0x8a6a48, 14, 7, 7, 0.9); burst(st.x, 2, st.z, 0xffb300, 8, 5, 9, 0.8);
  sfx('bump', car || { x: st.x, z: st.z }, 0.7);
  if (car) { car.vel.x *= TUNING.thistle.stallSlow; car.vel.y *= TUNING.thistle.stallSlow; if (car.human) rumble(car, 0.45, 0.5, 140); }
}
function thStallTick(dt, live) {
  for (const st of THISTLE.stalls || []) {
    if (!st.alive) { st.t += dt; if (st.t > 30 && !live.some(c => Math.abs(c.pos.x - st.x) + Math.abs(c.pos.z - st.z) < 60)) { st.alive = true; st.g.visible = true; } continue; }
    if (state !== 'race') continue;
    for (const c of live) if (Math.abs(c.pos.x - st.x) < 4.2 && Math.abs(c.pos.z - st.z) < 4.2 && (c.y || 0) < 3) { thStallBurst(st, c); break; }
  }
}
// explosions smash the stalls, bales, barrels, crates and pumpkins near them too
function thBlastAt(x, z, R) {
  for (const o of THISTLE.smash || []) if (o.alive && Math.hypot(o.x - x, o.z - z) < R) { o.alive = false; o.t = 0; thSmashPose(o); burst(o.x, o.y + 1, o.z, o.K.burst[0], 12, 8, 7, 0.9); burst(o.x, o.y + 1.2, o.z, o.K.burst[1], 8, 6, 8, 1); }
  for (const st of THISTLE.stalls || []) if (st.alive && Math.hypot(st.x - x, st.z - z) < R + 3) thStallBurst(st, null);
}
if (typeof explode === 'function') {
  const thBaseExplode = explode;
  explode = function (x, z, byGun, y) { const r = thBaseExplode.apply(this, arguments); if (thOn() && state === 'race') thBlastAt(x, z, BLAST_R + 1.5); return r; };
}
function thistleBuilt() {
  if (!TH || !TH.story) return; // (the very first track is built before this file has run: the countdown resets it)
  thStoryReset();
  TH.rung = false; TH.bell.ring = false; TH.bell.strokes = 0; thDoorStand();
}
function thistleTick(dt, t) {
  if (!thOn()) return;
  const TB = THISTLE;
  if (TB.sails) TB.sails.rotation.z -= dt * 0.7;
  for (const j of TB.jacks || []) j.axe.rotation.x = -Math.max(0, Math.sin(t * 3 + j.ph * 1.7)) * 1.6;
  if (TB.spray) { const s = 1 + Math.sin(t * 7) * 0.06; TB.spray.scale.set(s, 1 + Math.sin(t * 5) * 0.1, s); }
  const live = cars.filter(c => c.active && c.alive && !c.falling);
  // the inn doors: fly off when smashed, stand again once the coast is clear
  const D = TH.door;
  if (!D.up && TB.doors) {
    D.t += dt; D.fly = Math.min(1, D.fly + dt * 2.5);
    TB.doors.children.forEach((leaf, i) => { const s = i ? 1 : -1; leaf.rotation.y = s * D.fly * 1.9; leaf.rotation.x = -D.fly * 1.3; leaf.position.y = -D.fly * 0.2; });
    if (D.t > 2) TB.doors.visible = false;
    const fr = TB.innFrame;
    if (D.t > TUNING.thistle.doorBack && !live.some(c => Math.hypot(c.pos.x - fr.x, c.pos.z - fr.z) < 30)) thDoorStand();
  }
  if (state === 'countdown' || state === 'menu') { if (!D.up) thDoorStand(); TH.rung = false; if (!TH.fresh) { TH.fresh = true; thSmashReset(); thStoryRound(); } } else TH.fresh = false;
  thSmashTick(dt, live); thStallTick(dt, live);
  // the courtyard is huge and open: nobody's knocked out for wandering off screen or cutting about in it (only a car
  // stuck a long way behind the leader still drops out)
  if (state === 'race' && live.length > 1) {
    const lead = Math.max(...live.map(c => c.prog));
    for (const c of live) if (thTownD(c.pos.x, c.pos.z) < TB.TOWN.r && (lead - c.prog) * SPACING < TUNING.thistle.grace) c.off = Math.min(c.off || 0, -0.6);
  }
  // the bell rings on the last lap (or once it's down to the final two in a knock-out)
  const B = TH.bell, last = state === 'race' && (settings.mode === 'laps' ? typeof finalLapSaid !== 'undefined' && finalLapSaid : live.length === 2 && cars.filter(c => c.active).length > 2);
  if (last && !TH.rung) { TH.rung = true; B.ring = true; B.strokes = 0; B.t = 0; }
  if (!last) TH.rung = false;
  if (B.ring) {
    B.t -= dt;
    if (B.t <= 0) { B.t = TUNING.thistle.bellEvery; B.strokes++; sfx('thistle.bell', { x: TB.BELL[0], z: TB.BELL[1] }); if (B.strokes >= 8) B.ring = false; }
  }
  B.swing += ((B.ring ? Math.sin(t * Math.PI * 2 / (TUNING.thistle.bellEvery * 2)) * 0.6 : 0) - B.swing) * Math.min(1, dt * 4);
  if (TB.bell) TB.bell.rotation.z = B.swing;
  thStoryTick(dt, t, live);
  // the townsfolk: jump and wave as cars go by (and run off as the story goes on)
  const C = TB.crowd; if (!C) return;
  const show = TH.story.crowd;
  const m4 = thM4, q = thQ, v = thV, sc = thS;
  C.list.forEach((p, i) => {
    let near = 1e9; for (const c of live) { const d = Math.abs(c.pos.x - p.x) + Math.abs(c.pos.z - p.z); if (d < near) near = d; }
    p.cheer += ((near < 45 ? 1 : 0.08) - p.cheer) * Math.min(1, dt * 3);
    const hop = Math.abs(Math.sin(t * 8 + p.ph)) * 0.9 * p.cheer, sway = Math.sin(t * 2 + p.ph) * 0.08;
    q.setFromEuler(thE.set(0, p.face, sway));
    const k = show >= 1 || (show > 0 && i % 2 === 0) ? 1 : 0.0001;
    v.set(p.x, p.y0 + 0.9 + hop, p.z); sc.set(0.9 * k, 1.6 * k, 0.55 * k); m4.compose(v, q, sc); C.body.setMatrixAt(i, m4);
    v.set(p.x, p.y0 + 2.0 + hop, p.z); sc.set(0.55 * k, 0.55 * k, 0.55 * k); m4.compose(v, q, sc); C.head.setMatrixAt(i, m4);
  });
  C.body.instanceMatrix.needsUpdate = C.head.instanceMatrix.needsUpdate = true;
}
const thM4 = new T.Matrix4(), thQ = new T.Quaternion(), thV = new T.Vector3(), thS = new T.Vector3(), thE = new T.Euler();
// tests and tools
// computer drivers in the courtyard: some take the garden road through the middle, the rest ride the boost pads
const thBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  const base = thBaseAiTarget(car);
  if (base || !thOn()) return base;
  const TB = THISTLE, G = TB.GROAD; if (G.kA == null) return null;
  const Dr = TB.dragon;
  if (Dr && TH.story && TH.story.dragon === 2) { // round the dragon on the outside half of the road
    let a = Dr.k - car.idx; if (a < -N / 2) a += N; if (a > N / 2) a -= N;
    if (a > -4 && a < Math.round(70 / SPACING)) { const ti = (car.idx + Math.round(18 / SPACING)) % N, lat = -Dr.ins * 9; return { x: P[ti].x + NRM[ti].x * lat, z: P[ti].z + NRM[ti].z * lat }; }
  }
  const lap = Math.floor(car.prog / N);
  let d = G.kA - car.idx; if (d < -N / 2) d += N; if (d > N / 2) d -= N; // samples before the garden road's turn-in
  if (d > 0 && d < 100 && car.thRouteLap !== lap) { car.thRouteLap = lap; car.thRoute = Math.random() < TUNING.thistle.gardenAi; }
  const g = thGR(car.pos.x, car.pos.z);
  if (car.thRoute) {
    if (g.s > G.L - 14 || (d < -80 && g.s < G.sIn)) { car.thRoute = false; return null; }
    if (d < 40 && thTownD(car.pos.x, car.pos.z) < TB.TOWN.r + 10) { const u = Math.max(0, g.s) + 22 + Math.min(20, Math.abs(g.p) * 0.4), q = Math.min(G.L, u); return { x: G.a[0] + G.ux * q, z: G.a[1] + G.uz * q }; }
    return null;
  }
  // round the outside: along the line of boost pads
  let e = G.kB - car.idx; if (e < -N / 2) e += N; if (e > N / 2) e -= N;
  if (d < 10 && e > 0) { const sp = car.vel.length(), ti = (car.idx + Math.round((14 + sp * 0.55) / SPACING)) % N, lat = TB.outSide * 6.5; return { x: P[ti].x + NRM[ti].x * lat, z: P[ti].z + NRM[ti].z * lat }; }
  return null;
};
window.__thistle = { TB: THISTLE, TH, tuning: TUNING.thistle, smash: thSmashDoor, stand: thDoorStand, inn: thInnNear };

// ================= the lap-by-lap story (Quentin, 12-18) =================
// Lap 1: the town is full of cheering people. Near the end of lap 1 the first houses catch fire.
// Lap 2: the army marches out of the North Gate and back and forth across the Country Lanes (weave through
// them, or knock them flying); half the crowd has fled; a dragon flies in and lands on the edge of the river
// gorge, breathing fire across the approach to the Big Bridge (it glows and roars first; the fire slows you,
// it never knocks you out); by the end of the lap more of the town is burning and the square has emptied.
// Lap 3: the army runs away (some straight across the road), the countryside by the dragon is burnt, the
// first houses have burnt out, the courtyard is wrecked and empty, and the portcullis comes down as you
// head for the East Gate. A new round puts everything back.
// steps: [leader's lap, from section number (0 = Castle Courtyard ... 8 = East Gate), what happens]
// Quentin 12-19: the army starts in the square and marches out at the start; the dragon flies across the middle of
// the level through lap 2 and lands in the castle square at the end of it, and that's when the fires start: it
// breathes fire across the courtyard on the last lap and you dodge round it.
const TH_STEPS = [[1, 0, 'army'], [2, 0, 'dragon'], [2, 2, 'crowdHalf'], [2, 8, 'land'], [3, 0, 'flee'], [3, 1, 'fires2'], [3, 4, 'burnt'], [3, 7, 'portcullis']];
TH.story = { step: 0, base: 0, round: 0, crowd: 1, army: 0, armyD: 0, dragon: 0, dragonT: 0, cycle: 'idle', cycT: 0, ports: 0, trees: false };
function thStoryReset() {
  const TB = THISTLE, S = TH.story;
  S.step = 0; S.base = 0; S.round = 0; S.at = 0; S.flyU = null; S.crowd = 1; S.army = 0; S.armyD = 0; S.dragon = 0; S.dragonT = 0; S.cycle = 'idle'; S.cycT = 0; S.ports = 0;
  for (const b of TB.burn || []) { b.state = 0; b.mesh.material = TB.houseMat; b.fire.visible = false; }
  thTreesBurn(false);
  if (TB.army) { for (const k of ['legs', 'body', 'head', 'shield', 'spear']) TB.army[k].visible = false; for (const m of TB.army.men) { m.down = 0; m.flee = 0; m.gone = false; } }
  if (TB.dragon) { TB.dragon.g.visible = false; TB.dragon.breath.visible = false; }
  for (const p of TB.ports || []) { p.bars.position.y = 36; p.g.visible = false; }
  if (TB.wreck) TB.wreck.g.visible = false;
  for (const p of TB.smoke || []) { p.m.visible = false; p.t = 0; }
}
function thTreesBurn(on) {
  const TB = THISTLE, S = TH.story; if (S.trees === on || !TB.treeSets) return; S.trees = on;
  const c = new T.Color(), [dx, dz] = TB.DRAGON;
  for (const set of TB.treeSets) {
    if (!set.orig) { set.orig = set.pts.map((_, i) => { set.im.getColorAt(i, c); return c.getHex(); }); }
    set.pts.forEach(([x, z], i) => {
      const near = Math.hypot(x - dx, z - dz) < 170 || TB.burn.some(b => b.set === 'farm' && Math.hypot(x - b.x, z - b.z) < 45);
      set.im.setColorAt(i, c.setHex(on && near ? (i % 3 ? 0x2b2a26 : 0x3d3a33) : set.orig[i]));
    });
    set.im.instanceColor.needsUpdate = true;
  }
}
function thStoryDo(what, instant) {
  const TB = THISTLE, S = TH.story, burn = (set, st) => { for (const b of TB.burn) if (b.set === set && b.state < st) { b.state = st; b.fire.visible = true; if (st === 2) { b.mesh.material = TB.charMat; } } };
  if (what === 'fires1') burn('town1', 1);
  if (what === 'army') { S.army = 1; S.armyD = instant ? 640 : TUNING.thistle.armyGap * 25; for (const k of ['legs', 'body', 'head', 'shield', 'spear']) TB.army[k].visible = true; }
  if (what === 'crowdHalf') S.crowd = 0.5;
  if (what === 'dragon') { S.dragon = 3; S.flyFrom = S.at || 0; S.dragonT = 0; TB.dragon.g.visible = true; if (!instant) sfx('volcano.rumble', null, 0.8); }
  if (what === 'land') { // down into the castle square, and the town catches fire
    const D = TB.dragon; D.g.visible = true; S.dragonT = 0; S.cycle = 'idle'; S.cycT = 0;
    if (instant) S.dragon = 2; else { S.dragon = 1; S.gl0 = D.g.position.clone(); if (S.gl0.lengthSq() < 1) S.gl0.copy(D.path.getPoint(1)); sfx('volcano.rumble', { x: D.x, z: D.z }, 1); }
    burn('town1', 1);
  }
  if (what === 'fires2') { burn('town2', 1); burn('farm', 1); S.crowd = 0; thTreesBurn(true); }
  if (what === 'flee') { S.army = 2; for (const m of TB.army.men) { const d = S.armyD - m.i * TUNING.thistle.armyGap; m.hidden = d < 0; if (d >= 0) { thPathAt(d, thPt); m.x = thPt.x; m.z = thPt.z; } const a = Math.atan2(m.vx || Math.random() - 0.5, m.vz || 1); m.flee = 1; const side = Math.random() < 0.5 ? -1 : 1; m.vx = side * (5.5 + Math.random() * 2.5); m.vz = (Math.random() - 0.5) * 4; void a; } }
  if (what === 'burnt') { burn('town1', 2); burn('farm', 2); burn('town2', 1); S.crowd = 0; TB.wreck.g.visible = true; thTreesBurn(true); }
  if (what === 'portcullis') { S.ports = 1; for (const p of TB.ports) p.g.visible = true; }
}
// How far the story has got, in laps (1.5 = halfway round lap 2). It carries on across the rounds of a
// match (Quentin, 12-18: knock-out rounds often end before lap 2, so a fresh round never reached the
// army or the dragon); a new match, or switching tracks, starts it again.
function thStoryLaps(live) {
  let lead = null; for (const c of live) if (!lead || c.prog > lead.prog) lead = c;
  if (lead) TH.story.round = Math.max(TH.story.round, Math.max(0, lead.prog - (lead.startProg || 0)) / N);
  return TH.story.base + TH.story.round;
}
function thStepAt(step) { const [lap, sec] = step, secs = curTrack.sections || []; return lap - 1 + (secs[sec] ? secs[sec].from : 0); }
function thStoryRound() {
  if (TH.newMatch || !TH.story.step) { TH.newMatch = false; thStoryReset(); return; }
  TH.story.base += TH.story.round; TH.story.round = 0; // a new round in the same match: the story goes on from where it was
}
if (typeof startMatch === 'function') { const thBaseStartMatch = startMatch; startMatch = function () { TH.newMatch = true; return thBaseStartMatch.apply(this, arguments); }; }
function thPathAt(d, out) { // the army's route: across the courtyard, out of the North Gate, then round the march loop
  const A = THISTLE.ARMY, W = THISTLE.ARMY_OUT.concat([A[0]]);
  let lead = 0;
  for (let i = 0; i < W.length - 1; i++) {
    const a = W[i], b = W[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < lead + L) { const u = (d - lead) / L; out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.h = Math.atan2(b[0] - a[0], b[1] - a[1]); return out; }
    lead += L;
  }
  d = (d - lead) % THISTLE.army.loopLen;
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L) { const u = d / L; out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.h = Math.atan2(b[0] - a[0], b[1] - a[1]); return out; }
    d -= L;
  }
  return out;
}
const thPt = { x: 0, z: 0, h: 0 }, thAm = new T.Matrix4(), thAq = new T.Quaternion(), thAv = new T.Vector3(), thAs = new T.Vector3(), thAe = new T.Euler();
function thArmyTick(dt, t, live) {
  const TB = THISTLE, S = TH.story, A = TB.army, P2 = TUNING.thistle;
  if (S.army === 1) S.armyD += dt * P2.armySpeed;
  for (const m of A.men) {
    if (m.gone) continue;
    if (m.down > 0) { m.down -= dt; m.x += m.vx * dt; m.z += m.vz * dt; m.vx *= Math.exp(-dt * 4); m.vz *= Math.exp(-dt * 4); }
    else if (S.army === 1) { const d = S.armyD - m.i * P2.armyGap; m.hidden = d < 0; if (d >= 0) { thPathAt(d, thPt); m.x = thPt.x; m.z = thPt.z; m.h = thPt.h; } }
    else if (S.army === 2 && !m.hidden) { m.x += m.vx * dt; m.z += m.vz * dt; m.h = Math.atan2(m.vx, m.vz); m.flee += dt; if (m.flee > 16) m.gone = true; }
    if (m.hidden) continue;
    const k = nearestOnTrack(m.x, m.z).i; m.y = groundYAt(m.x, m.z, k);
    // a car runs into a soldier: he goes flying, the car loses a little speed
    if (m.down <= 0 && state === 'race') for (const c of live) {
      const dx = m.x - c.pos.x, dz = m.z - c.pos.z, d = Math.hypot(dx, dz);
      if (d < 2.4 && (c.y || 0) < 2) {
        const sp = Math.hypot(c.vel.x, c.vel.y); m.down = 4; m.vx = c.vel.x * 0.7 + dx / (d || 1) * 4; m.vz = c.vel.y * 0.7 + dz / (d || 1) * 4;
        c.vel.x *= 0.9; c.vel.y *= 0.9; burst(m.x, m.y + 1.5, m.z, 0xb71c1c, 6, 5, 6, 0.6); sfx('punch', c, Math.min(0.6, 0.2 + sp / 60)); if (c.human) rumble(c, 0.3, 0.3, 90);
        break;
      }
    }
  }
  // draw them
  const sc = 1.35;
  A.men.forEach((m, i) => {
    const show = !m.hidden && !m.gone ? 1 : 0.0001, run = m.flee ? 2.2 : 1, bob = m.down > 0 ? 0 : Math.abs(Math.sin(t * 6 * run + m.ph)) * 0.15 * run;
    const lie = m.down > 0 ? Math.min(1, (4 - m.down) * 4) * Math.PI / 2 : 0;
    const put = (im, lx, ly, lz, sx, sy, sz, rx = 0, rz = 0) => {
      // local offsets turn with the soldier, and tip over when he's knocked down
      const ch = Math.cos(m.h), sh = Math.sin(m.h), y = ly * Math.cos(lie) - lz * Math.sin(lie), zz = ly * Math.sin(lie) + lz * Math.cos(lie);
      thAv.set(m.x + (lx * ch + zz * sh) * sc, m.y + (y + bob) * sc, m.z + (-lx * sh + zz * ch) * sc);
      thAq.setFromEuler(thAe.set(rx + lie, m.h, rz, 'YXZ')); thAs.set(sx * sc * show, sy * sc * show, sz * sc * show); thAm.compose(thAv, thAq, thAs); im.setMatrixAt(i, thAm);
    };
    put(A.legs, 0, 0.55, 0, 0.9, 1.1, 0.6); put(A.body, 0, 1.75, 0, 1.1, 1.3, 0.7); put(A.head, 0, 2.75, 0, 0.45, 0.5, 0.45);
    put(A.shield, -0.75, 1.7, 0.1, 0.75, 0.12, 0.75, 0, Math.PI / 2); put(A.spear, 0.75, 2.2, 0, 0.07, 4.4, 0.07, m.flee ? 0.9 : 0);
  });
  for (const k of ['legs', 'body', 'head', 'shield', 'spear']) A[k].instanceMatrix.needsUpdate = true;
}
const thMouth = new T.Vector3(), thTgt = new T.Vector3();
// eases the dragon from one pose to the next, so it never snaps (the pose itself is in 34e-dragon.js)
function thDragonPose(dt, t, o) {
  const D = THISTLE.dragon, e = r => Math.min(1, dt * r);
  D.beat += dt * TUNING.dragon.flap * (o.speed || 1) * (0.55 + 0.45 * D.power);
  D.fly = o.fly; D.power += (o.power - D.power) * e(2); D.fold += (o.fold - D.fold) * e(3); D.rear = (D.rear || 0) + ((o.rear || 0) - (D.rear || 0)) * e(6); D.open = (D.open || 0) + ((o.open || 0) - (D.open || 0)) * e(9); D.look = (D.look || 0) + ((o.look || 0) - (D.look || 0)) * e(5);
  D.pose(t, { fly: D.fly, beat: D.beat, power: D.power, fold: D.fold, yaw: o.yaw || 0, rear: D.rear, open: D.open, look: D.look });
}
function thDragonTick(dt, t, live) {
  const TB = THISTLE, S = TH.story, D = TB.dragon, P2 = TUNING.thistle;
  D.g.rotation.y = D.face;
  if (S.dragon === 3) { // flying across the middle of the level through lap 2, timed to reach the town as the leader does
    const to = thStepAt(TH_STEPS.find(q => q[2] === 'land')), f = Math.max(0, Math.min(1, ((S.at || 0) - S.flyFrom) / Math.max(0.05, to - S.flyFrom)));
    S.flyU = (S.flyU == null ? f : S.flyU + (f - S.flyU) * Math.min(1, dt * 0.8)); // (eased, so a jump in the leader's place doesn't jerk it)
    const u = Math.min(1, S.flyU), p = D.path.getPointAt(u), q = D.path.getTangentAt(u);
    D.g.position.copy(p); D.g.position.y += Math.sin(t * 1.1) * 2.5; D.g.rotation.y = Math.atan2(q.x, q.z);
    // it beats its wings hard on the climb and in bursts between glides, and leans into its turns
    const q2 = D.path.getTangentAt(Math.min(1, u + 0.03)), bank = wrapAng(Math.atan2(q2.x, q2.z) - D.g.rotation.y);
    D.g.rotation.z += (Math.max(-0.45, Math.min(0.45, -bank * 1.6)) - D.g.rotation.z) * Math.min(1, dt * 2);
    thDragonPose(dt, t, { fly: 1, fold: 0, power: 0.35 + 0.65 * smooth01(0.5 + 0.9 * Math.sin(t * 0.7)), open: S.roarT > 8.2 ? 1 : 0 });
    S.roarT = (S.roarT || 6) - dt; if (S.roarT <= 0) { S.roarT = 9 + Math.random() * 6; sfx('volcano.rumble', { x: p.x, z: p.z }, 0.6); }
    D.breath.visible = false; return;
  }
  if (S.dragon === 1) { // down into the castle square: a swooping glide onto the garden's edge, wings beating
    S.dragonT += dt; const u = Math.min(1, S.dragonT / 6), e = 1 - (1 - u) * (1 - u), a = S.gl0;
    D.g.position.set(a.x + (D.x - a.x) * e, a.y + (D.y - a.y) * e + Math.sin(u * Math.PI) * 10, a.z + (D.z - a.z) * e);
    const hd = Math.atan2(D.x - a.x, D.z - a.z); D.g.rotation.y = hd + wrapAng(D.face - hd) * smooth01((u - 0.6) / 0.4);
    D.g.rotation.z *= 1 - Math.min(1, dt * 2);
    thDragonPose(dt, t, { fly: 1 - smooth01((u - 0.55) / 0.4), fold: smooth01((u - 0.88) / 0.12) * 0.3, power: 1, speed: 1.35, rear: Math.sin(Math.min(1, u) * Math.PI) * 0.6 });
    if (u >= 1) { S.dragon = 2; sfx('explode.big', { x: D.x, z: D.z }, 0.6); burst(D.x, D.y + 1, D.z, 0x8d7d63, 24, 9, 6, 1); if (typeof camShake !== 'undefined') camShake = Math.max(camShake, 0.4); }
    D.breath.visible = false; return;
  }
  D.g.position.set(D.x, D.y, D.z); D.g.rotation.z = 0;
  // the breath cycle: rest → glow and rear back (fair warning) → sweep fire across the road
  const kA = D.kA, kC = D.kC, mid = P[Math.round(kA + ((kC - kA + N) % N) / 2) % N];
  const near = live.some(c => Math.hypot(c.pos.x - mid.x, c.pos.z - mid.z) < 260);
  S.cycT += dt;
  if (S.cycle === 'idle' && S.cycT > P2.breathEvery && near) { S.cycle = 'inhale'; S.cycT = 0; sfx('volcano.rumble', { x: D.x, z: D.z }, 0.7); }
  if (S.cycle === 'inhale' && S.cycT > 1.4) { S.cycle = 'breath'; S.cycT = 0; sfx('fire.flame', { x: mid.x, z: mid.z }, 1); }
  if (S.cycle === 'breath' && S.cycT > P2.breathTime) { S.cycle = 'idle'; S.cycT = 0; }
  const inh = S.cycle === 'inhale' ? S.cycT / 1.4 : 0, br = S.cycle === 'breath' ? S.cycT / P2.breathTime : -1;
  D.glow.scale.setScalar(0.01 + inh * 0.75 + (br >= 0 ? 0.6 : 0));
  // aim: along the approach (sample kA → kC) and across it (far side → near side) as the breath goes on
  const u = br >= 0 ? br : 0, kk = Math.round(kA + ((kC - kA + N) % N) * u) % N;
  const side = Math.sign((D.x - P[kk].x) * NRM[kk].x + (D.z - P[kk].z) * NRM[kk].z) || 1, lim = THISTLE.HALF + THISTLE.FIELD;
  const lat = -side * lim * (0.85 - 1.5 * u); // starts out on the far fields, ends on the near verge
  thTgt.set(P[kk].x + NRM[kk].x * lat, P[kk].y, P[kk].z + NRM[kk].z * lat);
  // the head looks at where it's breathing
  const yaw = Math.max(-0.9, Math.min(0.9, wrapAng(Math.atan2(thTgt.x - D.x, thTgt.z - D.z) - D.face)));
  D.yaw = (D.yaw || 0) + ((br >= 0 || inh > 0 ? yaw : Math.sin(t * 0.35) * 0.35) - (D.yaw || 0)) * Math.min(1, dt * 5); // (between breaths it looks about)
  thDragonPose(dt, t, { fly: 0, fold: br >= 0 || inh > 0 ? 0.45 : 0.85, power: 0, yaw: D.yaw, rear: inh, open: br >= 0 ? 1 : inh * 0.45, look: br >= 0 ? 0.42 : 0.15 });
  D.mouth.getWorldPosition(thMouth);
  if (br < 0) { D.breath.visible = false; return; }
  D.breath.visible = true; D.breath.position.copy(thMouth); D.breath.lookAt(thTgt); S.tgt = { x: thTgt.x, z: thTgt.z, mx: thMouth.x, mz: thMouth.z };
  const L = thMouth.distanceTo(thTgt) + 6, fl = 1 + Math.sin(t * 40) * 0.08;
  D.bo.scale.set(9 * fl, L, 9 * fl); D.bi.scale.set(4.5 * fl, L * 0.92, 4.5 * fl);
  if (Math.random() < 0.8) { const v = Math.random(); burst(thMouth.x + (thTgt.x - thMouth.x) * (0.5 + v * 0.5), thMouth.y + (thTgt.y - thMouth.y) * (0.5 + v * 0.5) + 1, thMouth.z + (thTgt.z - thMouth.z) * (0.5 + v * 0.5), Math.random() < 0.5 ? 0xff6f00 : 0xffeb3b, 3, 6, 5, 0.6); }
  // cars caught in the flames burn for a moment (slower, smoking) but carry on
  for (const c of live) {
    const ax = thMouth.x, az = thMouth.z, bx = thTgt.x + (thTgt.x - ax) * 0.1, bz = thTgt.z + (thTgt.z - az) * 0.1, dx = bx - ax, dz = bz - az;
    const s = Math.max(0, Math.min(1, ((c.pos.x - ax) * dx + (c.pos.z - az) * dz) / (dx * dx + dz * dz)));
    if (s < 0.45) continue; // (the first part of the breath is high in the air)
    if (Math.hypot(c.pos.x - ax - dx * s, c.pos.z - az - dz * s) < 6 && !(typeof shielded === 'function' && shielded(c))) { if (!(c.burn > 0)) { if (c.human) rumble(c, 0.5, 0.7, 250); } c.burn = Math.max(c.burn || 0, P2.burnTime); }
  }
}
function thStoryTick(dt, t, live) {
  const TB = THISTLE, S = TH.story, P2 = TUNING.thistle;
  // the townsfolk roar as the cars come in through a gate (while there's anyone left to cheer)
  TH.cheerT = (TH.cheerT || 0) - dt;
  if (state === 'race' && S.crowd > 0 && TH.cheerT <= 0) for (const c of live) { const d = thTownD(c.pos.x, c.pos.z); if (d < TB.TOWN.r - 5 && d > TB.TOWN.r - 30) { TH.cheerT = 9; sfx('cheer', { x: c.pos.x, z: c.pos.z }, 0.45 * S.crowd); break; } }
  if (!P2.story || !TB.burn) return;
  // move the story on as the leader gets round
  if (state === 'race') {
    while (S.step < Math.min(P2.storySkip, TH_STEPS.length)) thStoryDo(TH_STEPS[S.step++][2], true);
    const at = thStoryLaps(live); S.at = at;
    while (S.step < TH_STEPS.length && at >= thStepAt(TH_STEPS[S.step])) thStoryDo(TH_STEPS[S.step++][2], false);
  }
  // fires flicker; smoke rises from the ones near the camera
  let spawn = 0;
  for (const b of TB.burn) {
    if (!b.state) continue;
    const big = b.state === 1 ? 1 : 0.4;
    b.fire.children.forEach(f => { const ph = f.userData.ph; f.scale.y = b.size * 0.8 * big * (0.8 + 0.3 * Math.sin(t * 9 + ph) + 0.15 * Math.sin(t * 23 + ph * 2)); f.scale.x = f.scale.z = b.size * 0.22 * big; f.position.y = b.size * 0.4 * big; });
    if (spawn < 3 && Math.random() < dt * 3 && Math.hypot(camera.position.x - b.x, camera.position.z - b.z) < 420) { thPuff(b.x, b.y + b.size * 0.6, b.z, b.size * 0.25); spawn++; }
  }
  if (TB.wreck.g.visible) TB.wreck.fires.forEach(f => { f.scale.y = 3 * (0.8 + 0.3 * Math.sin(t * 11 + f.userData.ph)); });
  for (const p of TB.smoke) {
    if (!p.m.visible) continue;
    p.t += dt; const u = p.t / p.life;
    if (u >= 1) { p.m.visible = false; continue; }
    p.m.position.y += p.vy * dt; p.m.position.x += dt * 1.5; p.m.scale.setScalar(p.s * (1 + u * 2.5)); p.m.material.opacity = 0.4 * (1 - u);
  }
  if (S.army) thArmyTick(dt, t, live);
  if (S.dragon) thDragonTick(dt, t, live);
  if (S.ports) for (const p of TB.ports) { const want = (p.east ? 7 : 12) + 14.6; p.bars.position.y += (want - p.bars.position.y) * Math.min(1, dt * 0.35); }
}
function thPuff(x, y, z, s) {
  const p = THISTLE.smoke.find(q => !q.m.visible); if (!p) return;
  p.m.visible = true; p.t = 0; p.life = 3 + Math.random() * 2; p.vy = 4 + Math.random() * 3; p.s = s * (0.8 + Math.random() * 0.5);
  p.m.position.set(x + (Math.random() - 0.5) * 3, y, z + (Math.random() - 0.5) * 3); p.m.scale.setScalar(p.s);
}
window.__thistle.story = n => { thStoryReset(); for (let i = 0; i < n && i < TH_STEPS.length; i++) thStoryDo(TH_STEPS[i][2], true); TH.story.step = Math.min(n, TH_STEPS.length); };
// music: no Thistlebridge song yet, and the synth fallback sounded odd here (Quentin, 12-18), so the recorded
// menu song plays until a proper one (docs/music/thistle/) is made
if (typeof THEME_SONG !== 'undefined' && !THEME_SONG.thistle) THEME_SONG.thistle = 'lobby';
