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
  const td = thTownD(x, z), rx = (x - TW.x) / (td || 1), rz = (z - TW.z) / (td || 1);
  if (td < TB.ISLE) return thWall(car, rx, rz, TB.ISLE - td); // the garden wall in the middle of the courtyard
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

// surfaces, the cobble rumble, and the inn doors
const thBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (!thOn() || car.falling) return thBaseDriveCar.apply(this, arguments);
  const TB = THISTLE, F = TUNING.feel, P2 = TUNING.thistle, x = car.pos.x, z = car.pos.z, td = thTownD(x, z);
  const lat = thLat(car, car.idx), off = Math.abs(lat) > ROAD_W;
  let top = null;
  const inn = off && td > TB.TOWN.r ? thInnNear(x, z) : null;
  if (inn && inn.d < TB.INNW) top = F.topSpeed * P2.innTop;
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
  if (top == null) return thBaseDriveCar.apply(this, arguments);
  const v0 = F.vergeTop; F.vergeTop = top;
  try { return thBaseDriveCar.apply(this, arguments); } finally { F.vergeTop = v0; }
};
function thSmashDoor(car) {
  const D = TH.door, fr = THISTLE.innFrame;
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
// match the scenery... you can crash into, destroy, and inside there will be a weapon") sit hidden inside hay
// carts out on the fields and market stalls on the courtyard cobbles: smash one and its weapon is yours.
function thLootProp(x, y, z, ry, town) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; trackGroup.add(g);
  const M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const b = (c, px, py, pz, sx, sy, sz) => { const m = new T.Mesh(boxGeo, M(c)); m.position.set(px, py + sy / 2, pz); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
  if (town) { // a market stall piled with crates
    b(0x8a6a48, 0, 0, 0, 7, 1.2, 3);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(0x5a3a22, sx * 3.3, 0, sz * 1.4, 0.25, 3.6, 0.25);
    b(0xc62828, 0, 3.6, 0, 7.6, 0.5, 3.6); b(0xf5f5f5, 0, 4.1, 0, 7.6, 0.4, 3.0);
    for (let i = 0; i < 3; i++) b(0xb98a52, -2.2 + i * 2.2, 1.2, 0, 1.5, 1.3, 1.5);
  } else { // a hay cart
    b(0x7a5232, 0, 0.9, 0, 3.2, 1.2, 5.6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.35, 12), M(0x4a3424)); w.rotation.z = Math.PI / 2; w.position.set(sx * 1.75, 0.9, sz * 1.8); g.add(w); }
    b(0xe6c36a, 0, 2.1, 0, 3.0, 1.8, 5.2); b(0xf0d27f, 0, 3.9, 0.3, 2.4, 0.9, 3.6);
    const shaft = b(0x6b4a2a, 0, 1.1, 3.8, 0.25, 0.25, 2.4); void shaft;
  }
  return g;
}
const thBaseSetupCrates = setupCrates;
setupCrates = function () {
  thBaseSetupCrates();
  const TB = THISTLE;
  if (TB.smash) TB.smash = TB.smash.filter(o => { if (o.lootProp && o.group.parent) o.group.parent.remove(o.group); return !o.lootProp; });
  if (!thOn()) return;
  const def = curTrack, rnd = seededRand('thistle-extra:' + N);
  // no raised mounds on this track: the good weapons hide inside the scenery instead
  for (const m of moundMeshes) scene.remove(m); moundMeshes = []; mounds = [];
  const loot = (c, x, z) => {
    const k = nearestOnTrack(x, z).i, town = thTownD(x, z) < TB.TOWN.r;
    c.x = x; c.z = z; c.k = k; c.lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z; c.loot = true; c.gone = 1e9; c.m.visible = false;
    const y = groundYAt(x, z, k), g = thLootProp(x, y, z, Math.atan2(TAN[k].x, TAN[k].z) + (rnd() - 0.5) * 0.5, town);
    TB.smash.push({ kind: town ? 'stall' : 'cart', lootProp: true, group: g, crate: c, x, y, z, alive: true, t: 0, K: { burst: town ? [0xb98a52, 0xc62828] : [0xf2d27a, 0x7a5232], slow: 0.9 } });
  };
  for (const c of crates.slice()) {
    if (!c.gold) { c.lat *= 2; const p = trackPoint(c.k, c.lat); c.x = p.x; c.z = p.z; continue; }
    // a row's good weapon: into a hay cart (or market stall) out on the verge
    const s = Math.sign(c.lat) || 1, town = TB.IN_TOWN[c.k], lim = s > 0 ? TB.LIM_L[c.k] : TB.LIM_R[c.k];
    const p = trackPoint(c.k, s * (town ? TB.HALF + 14 : Math.min(lim - 6, TB.HALF + 10)));
    loot(c, p.x, p.z);
  }
  for (const [f, side] of def.goldF || []) {
    const k = Math.round(f * N) % N, p = trackPoint(k, side * (TB.HALF + 17)), item = PICKUPS.good[Math.floor(rnd() * PICKUPS.good.length)];
    const c = { m: makePickup(item, true), x: p.x, z: p.z, y: 0, k, lat: 0, gold: true, base: item, item, gone: 0, grow: 1, ph: rnd() * 6, th: true };
    crates.push(c); loot(c, p.x, p.z);
  }
  { // one everyday weapon in the inn's dark carriage passage (the shortcut)
    const C = TB.INNCUT, x = (C[1][0] + C[2][0]) / 2, z = (C[1][1] + C[2][1]) / 2, k = nearestOnTrack(x, z).i, item = PICKUPS.plain[Math.floor(rnd() * PICKUPS.plain.length)];
    crates.push({ m: makePickup(item, false), x, z, y: 0, k, lat: (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z, gold: false, base: item, item, gone: 0, grow: 1, ph: rnd() * 6, th: true });
  }
  for (const c of crates) { c.y = groundAt(c.x, c.z, c.k) + (c.gold ? 1.7 : 1.4); c.m.position.set(c.x, c.y, c.z); if (!c.m.parent) scene.add(c.m); if (c.loot) c.m.visible = false; }
};

// the things to smash (hay bales, log stacks, barrels, crates, pumpkins: built by the kit in THISTLE.smash)
const thSmM4 = new T.Matrix4(), thSmQ = new T.Quaternion(), thSmE = new T.Euler();
function thSmashPose(o) {
  if (o.group) { o.group.visible = o.alive; if (o.crate) { if (o.alive) { const c = o.crate; c.gone = 1e9; c.m.visible = false; c.x = o.x; c.z = o.z; c.m.position.x = o.x; c.m.position.z = o.z; } else if (o.crate.gone > 100) { o.crate.gone = 0.001; } } return; }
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
    if (o.crate && o.crate.gone < 100) { o.crate.gone = 1e9; o.crate.m.visible = false; } // (the round reset shows every pickup: keep this one inside)
    if (o.crate && Math.random() < dt * 0.8) burst(o.x + (Math.random() - 0.5) * 3, o.y + 3.5, o.z + (Math.random() - 0.5) * 3, 0xfff59d, 1, 1, 2, 0.6); // a glint: something good inside
    const r = o.kind === 'logs' ? 3.4 : o.group ? 3.6 : 2.4;
    for (const c of live) {
      if (Math.abs(c.pos.x - o.x) > r || Math.abs(c.pos.z - o.z) > r || (c.y || 0) > 2.5) continue;
      if (o.crate) { o.crate.x = c.pos.x + c.vel.x * 0.12; o.crate.z = c.pos.z + c.vel.y * 0.12; o.crate.m.position.x = o.crate.x; o.crate.m.position.z = o.crate.z; } // it tumbles out in front of you
      o.alive = false; o.t = 0; thSmashPose(o);
      const sp = Math.hypot(c.vel.x, c.vel.y);
      burst(o.x, o.y + 1, o.z, o.K.burst[0], 14, 6 + sp * 0.15, 6, 0.9); burst(o.x, o.y + 1.2, o.z, o.K.burst[1], 8, 5, 8, 1);
      c.vel.x *= o.K.slow; c.vel.y *= o.K.slow;
      sfx('ko.smash', c, 0.25);
      if (c.human) rumble(c, 0.3, 0.4, 90);
      break;
    }
  }
}
function thSmashReset() { for (const o of THISTLE.smash || []) { o.alive = true; o.t = 0; thSmashPose(o); } }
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
  if (state === 'countdown' || state === 'menu') { if (!D.up) thDoorStand(); TH.rung = false; if (!TH.fresh) { TH.fresh = true; thSmashReset(); thStoryReset(); } } else TH.fresh = false;
  thSmashTick(dt, live);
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
const TH_STEPS = [[1, 6, 'fires1'], [2, 0, 'army'], [2, 2, 'crowdHalf'], [2, 3, 'dragon'], [2, 6, 'fires2'], [3, 0, 'flee'], [3, 3, 'burnt'], [3, 7, 'portcullis']];
TH.story = { step: 0, crowd: 1, army: 0, armyD: 0, dragon: 0, dragonT: 0, cycle: 'idle', cycT: 0, ports: 0, trees: false };
function thStoryReset() {
  const TB = THISTLE, S = TH.story;
  S.step = 0; S.crowd = 1; S.army = 0; S.armyD = 0; S.dragon = 0; S.dragonT = 0; S.cycle = 'idle'; S.cycT = 0; S.ports = 0;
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
  if (what === 'army') { S.army = 1; S.armyD = instant ? 160 : 0; for (const k of ['legs', 'body', 'head', 'shield', 'spear']) TB.army[k].visible = true; }
  if (what === 'crowdHalf') S.crowd = 0.5;
  if (what === 'dragon') { S.dragon = instant ? 2 : 1; S.dragonT = 0; TB.dragon.g.visible = true; if (!instant) sfx('volcano.rumble', { x: TB.dragon.x, z: TB.dragon.z }, 1); }
  if (what === 'fires2') { burn('town2', 1); burn('farm', 1); S.crowd = 0; thTreesBurn(true); }
  if (what === 'flee') { S.army = 2; for (const m of TB.army.men) { const d = S.armyD - m.i * TUNING.thistle.armyGap; m.hidden = d < 0; if (d >= 0) { thPathAt(d, thPt); m.x = thPt.x; m.z = thPt.z; } const a = Math.atan2(m.vx || Math.random() - 0.5, m.vz || 1); m.flee = 1; const side = Math.random() < 0.5 ? -1 : 1; m.vx = side * (5.5 + Math.random() * 2.5); m.vz = (Math.random() - 0.5) * 4; void a; } }
  if (what === 'burnt') { burn('town1', 2); burn('farm', 2); burn('town2', 1); S.crowd = 0; TB.wreck.g.visible = true; thTreesBurn(true); }
  if (what === 'portcullis') { S.ports = 1; for (const p of TB.ports) p.g.visible = true; }
}
function thLeader(live) {
  let lead = null; for (const c of live) if (!lead || c.prog > lead.prog) lead = c;
  if (!lead) return null;
  const lap = Math.floor(Math.max(0, lead.prog - (lead.startProg || 0)) / N) + 1, f = lead.idx / N, secs = curTrack.sections || [];
  let sec = 0; secs.forEach((s, i) => { if (f >= s.from) sec = i; });
  return { lead, lap, sec };
}
function thPathAt(d, out) { // the army's route: out of the North Gate along the west field, then round the march loop
  const A = THISTLE.ARMY, G = [-30, -135], lead = Math.hypot(A[0][0] - G[0], A[0][1] - G[1]);
  if (d < lead) { const u = d / lead; out.x = G[0] + (A[0][0] - G[0]) * u; out.z = G[1] + (A[0][1] - G[1]) * u; out.h = Math.atan2(A[0][0] - G[0], A[0][1] - G[1]); return out; }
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
        c.vel.x *= 0.82; c.vel.y *= 0.82; burst(m.x, m.y + 1.5, m.z, 0xb71c1c, 6, 5, 6, 0.6); sfx('ko.smash', c, Math.min(0.4, sp / 60)); if (c.human) rumble(c, 0.3, 0.3, 90);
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
function thDragonTick(dt, t, live) {
  const TB = THISTLE, S = TH.story, D = TB.dragon, P2 = TUNING.thistle;
  D.g.rotation.y = D.face;
  if (S.dragon === 1) { // flying in: a long glide down out of the sky onto the gorge's edge, wings beating
    S.dragonT += dt; const u = Math.min(1, S.dragonT / 7), e = 1 - (1 - u) * (1 - u);
    D.g.position.set(D.x - Math.sin(D.face) * 320 * (1 - e), D.y + 140 * (1 - e), D.z - Math.cos(D.face) * 320 * (1 - e));
    for (const w of D.wings) w.hinge.rotation.z = w.sx * Math.sin(t * 5) * 0.7;
    if (u >= 1) { S.dragon = 2; sfx('volcano.rumble', { x: D.x, z: D.z }, 1); burst(D.x, D.y + 1, D.z, 0x8d7d63, 20, 8, 5, 1); }
    D.breath.visible = false; return;
  }
  D.g.position.set(D.x, D.y, D.z);
  for (const w of D.wings) w.hinge.rotation.z = w.sx * (0.35 + Math.sin(t * 1.3) * 0.08); // half folded, breathing
  D.tails.forEach((s, i) => { s.rotation.y = Math.sin(t * 1.2 - i * 0.5) * 0.18; });
  // the breath cycle: rest → glow and rear back (fair warning) → sweep fire across the road
  const kA = D.kA, kC = D.kC, mid = P[Math.round((kA + kC) / 2) % N];
  const near = live.some(c => Math.hypot(c.pos.x - mid.x, c.pos.z - mid.z) < 260);
  S.cycT += dt;
  if (S.cycle === 'idle' && S.cycT > P2.breathEvery && near) { S.cycle = 'inhale'; S.cycT = 0; sfx('volcano.rumble', { x: D.x, z: D.z }, 0.7); }
  if (S.cycle === 'inhale' && S.cycT > 1.4) { S.cycle = 'breath'; S.cycT = 0; sfx('lava.hiss', { x: mid.x, z: mid.z }, 1); }
  if (S.cycle === 'breath' && S.cycT > P2.breathTime) { S.cycle = 'idle'; S.cycT = 0; }
  const inh = S.cycle === 'inhale' ? S.cycT / 1.4 : 0, br = S.cycle === 'breath' ? S.cycT / P2.breathTime : -1;
  D.neck.rotation.x = -0.35 * inh + (br >= 0 ? 0.25 : 0);
  D.glow.scale.setScalar(0.01 + inh * 1.4 + (br >= 0 ? 0.8 : 0));
  // aim: along the approach (sample kA → kC) and across it (far side → near side) as the breath goes on
  const u = br >= 0 ? br : 0, kk = Math.round(kA + ((kC - kA + N) % N) * u) % N;
  const side = Math.sign((D.x - P[kk].x) * NRM[kk].x + (D.z - P[kk].z) * NRM[kk].z) || 1, lim = THISTLE.HALF + THISTLE.FIELD;
  const lat = -side * lim * (0.85 - 1.5 * u); // starts out on the far fields, ends on the near verge
  thTgt.set(P[kk].x + NRM[kk].x * lat, P[kk].y, P[kk].z + NRM[kk].z * lat);
  D.head.getWorldPosition(thMouth); thMouth.y -= 0.5;
  // the head looks at where it's breathing
  const yaw = Math.atan2(thTgt.x - D.x, thTgt.z - D.z) - D.face; D.neck.rotation.y = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(yaw), Math.cos(yaw))));
  if (br < 0) { D.breath.visible = false; return; }
  D.breath.visible = true; D.breath.position.copy(thMouth); D.breath.lookAt(thTgt);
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
  if (!P2.story || !TB.burn) return;
  // move the story on as the leader gets round
  if (state === 'race') {
    while (S.step < Math.min(P2.storySkip, TH_STEPS.length)) thStoryDo(TH_STEPS[S.step++][2], true);
    const L = thLeader(live);
    if (L) while (S.step < TH_STEPS.length && (L.lap > TH_STEPS[S.step][0] || (L.lap === TH_STEPS[S.step][0] && L.sec >= TH_STEPS[S.step][1]))) thStoryDo(TH_STEPS[S.step++][2], false);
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
