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
};
TUNING_RANGES.thistle = {
  cobbleTop: [15, 40, 1, 'Thistlebridge: top speed on the cobbles'],
  innTop: [0.6, 1.1, 0.01, 'Thistlebridge: speed through the inn (share)'],
  doorSlow: [0.3, 1, 0.05, 'Thistlebridge: speed kept smashing the inn doors'],
  doorBack: [2, 60, 1, 'Thistlebridge: inn doors back after (s)'],
  rumble: [0, 1, 0.02, 'Thistlebridge: cobble rumble'],
  bellEvery: [0.6, 5, 0.1, 'Thistlebridge: seconds between bell strokes'],
  bounce: [1, 2, 0.05, 'Thistlebridge: wall bounce'],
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
  if (state === 'countdown' || state === 'menu') { if (!D.up) thDoorStand(); TH.rung = false; if (!TH.fresh) { TH.fresh = true; thSmashReset(); } } else TH.fresh = false;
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
  // the townsfolk: jump and wave as cars go by
  const C = TB.crowd; if (!C) return;
  const m4 = thM4, q = thQ, v = thV, sc = thS;
  C.list.forEach((p, i) => {
    let near = 1e9; for (const c of live) { const d = Math.abs(c.pos.x - p.x) + Math.abs(c.pos.z - p.z); if (d < near) near = d; }
    p.cheer += ((near < 45 ? 1 : 0.08) - p.cheer) * Math.min(1, dt * 3);
    const hop = Math.abs(Math.sin(t * 8 + p.ph)) * 0.9 * p.cheer, sway = Math.sin(t * 2 + p.ph) * 0.08;
    q.setFromEuler(thE.set(0, p.face, sway));
    v.set(p.x, p.y0 + 0.9 + hop, p.z); sc.set(0.9, 1.6, 0.55); m4.compose(v, q, sc); C.body.setMatrixAt(i, m4);
    v.set(p.x, p.y0 + 2.0 + hop, p.z); sc.set(0.55, 0.55, 0.55); m4.compose(v, q, sc); C.head.setMatrixAt(i, m4);
  });
  C.body.instanceMatrix.needsUpdate = C.head.instanceMatrix.needsUpdate = true;
}
const thM4 = new T.Matrix4(), thQ = new T.Quaternion(), thV = new T.Vector3(), thS = new T.Vector3(), thE = new T.Euler();
// tests and tools
window.__thistle = { TB: THISTLE, TH, smash: thSmashDoor, stand: thDoorStand, inn: thInnNear };
