// ---------- Turbo roll: the car tucks into a ball and hurtles down the road (Quentin 12-22) ----------
// The kids wanted a level where they could boost all the time. That "would defeat the purpose of the game", so it's
// a weapon instead: a treat, not a way to drive. One a lap waits in a hideout beside the road, and now and then one
// turns up in the middle of the road for a car well behind. (Quentin wants it clearly our own: keep names, looks and
// sounds from other people's games out of it.)
// FIRE and the car folds up into a ball in its own colour and rolls at nearly twice top speed for a couple of
// seconds, then pops back into a car:
//   - it holds the road by itself: it follows the bends and eases off for tight ones, the stick picks the side of
//     the road. Braking ends it early;
//   - cars in the way are bowled aside like pins;
//   - jumps carry you about as far as they would at normal speed, so it never throws you over a landing;
//   - once you're well clear in front it fades to normal speed. It gets you to the front, it doesn't leave the
//     others so far behind that they're knocked out.
// Set pieces that carry the car themselves (Starport's halo jump, the beach berm) pause it until they let go.
TUNING.ball = {
  time: 2.2,        // seconds at full speed
  out: 0.6,         // ...then this long easing back to normal
  top: 1.9,         // top speed while it lasts (x normal)
  max: 90,          // never faster than this, whatever else is boosting the car (m/s)
  push: 75,         // how hard it shoves the car up to that speed (m/s²)
  bends: 90,        // how fast it takes bends (m/s² of cornering; higher = faster round tight ones)
  steer: 7,         // how firmly it follows the road
  side: 13,         // how quickly the stick moves you across the road (m/s)
  lane: 5,          // furthest from the middle of the road it takes you (m)
  clear: 24,        // this far ahead of the next car it starts to fade...
  clearEnd: 42,     // ...and by here it's back to normal speed (m)
  hitR: 6,         // cars this close as you go past get knocked aside (m)
  grace: 1.5,       // seconds the others are safe from being left behind once it has gone past them all
  hit: 11,          // ...this hard (m/s)
  sturdy: 0.25,     // share of a weapon's shove it feels while it's a ball (and nothing spins it)
  back: 25,         // seconds before the one in the hideout comes back
  spot: 1,          // 1 = one hideout on each track holds it
  share: 0.34,      // how often a super weapon for a car well behind is this one
};
TUNING_RANGES.ball = {
  time: [0.5, 6, 0.1, 'Turbo roll: how long (s)'], out: [0.1, 2, 0.1, 'Turbo roll: easing off (s)'],
  top: [1.2, 3, 0.05, 'Turbo roll: speed (× normal)'], max: [40, 150, 5, 'Turbo roll: never faster than (m/s)'], push: [20, 200, 5, 'Turbo roll: shove (m/s²)'],
  bends: [30, 250, 5, 'Turbo roll: speed round bends'], steer: [2, 15, 0.5, 'Turbo roll: holds the road'],
  side: [0, 30, 1, 'Turbo roll: stick moves you across (m/s)'], lane: [1, 8, 0.5, 'Turbo roll: furthest from the middle (m)'],
  clear: [5, 80, 1, 'Turbo roll: fades from this far in front (m)'], clearEnd: [10, 120, 1, 'Turbo roll: normal speed by (m in front)'],
  hitR: [0, 15, 0.5, 'Turbo roll: knocks aside within (m)'], hit: [0, 40, 1, 'Turbo roll: knocks aside this hard'],
  grace: [0, 5, 0.5, 'Turbo roll: others safe from being left behind (s)'], sturdy: [0, 1, 0.05, 'Turbo roll: share of a weapon hit it feels'],
  back: [5, 90, 1, 'Turbo roll: hideout refills after (s)'], spot: [0, 1, 1, 'Turbo roll: one hideout a track (new race)'],
  share: [0, 1, 0.05, 'Turbo roll: share of super weapons'],
};
ITEMS.ball = { icon: '🎳', name: 'Turbo roll', ammo: 1, super: true };
for (const k in ROLL) ROLL[k].ball = 0; // never in the ordinary rolls

// ----- the ball: painted sides, a fat tyre tread round the middle and chrome hubs. It rolls about its x axis -----
const BALL_R = 1.55;
const BALL_GEO = (() => {
  const shell = new T.SphereGeometry(1, 30, 20).rotateZ(Math.PI / 2), dark = [], bright = [], band = [];
  // the tyre: a wide belt standing a little proud of the shell, with chunky treads, so you can see it turning
  dark.push([new T.CylinderGeometry(1.03, 1.03, 0.62, 36).rotateZ(Math.PI / 2), 'trim']);
  for (let q = 0; q < 14; q++) { const a = q * Math.PI / 7; for (const s of [-1, 1]) dark.push([new T.BoxGeometry(0.3, 0.12, 0.2), 'trim', [s * 0.17, Math.cos(a + s * 0.11) * 1.05, Math.sin(a + s * 0.11) * 1.05], [a + s * 0.11, 0, 0]]); }
  for (const s of [-1, 1]) {
    band.push([new T.TorusGeometry(0.955, 0.035, 8, 40).rotateY(Math.PI / 2), 'band', [s * 0.34, 0, 0]]);
    bright.push([new T.CylinderGeometry(0.3, 0.36, 0.1, 20).rotateZ(-s * Math.PI / 2), 'chrome', [s * 0.97, 0, 0]]);
    for (let q = 0; q < 5; q++) { const a = q * Math.PI * 2 / 5; bright.push([new T.BoxGeometry(0.05, 0.34, 0.12), 'chrome', [s * 0.86, Math.cos(a) * 0.5, Math.sin(a) * 0.5], [a, 0, s * 0.55]]); } // spokes, so the sides show the spin too
  }
  return { shell, parts: sbMerge([...dark, ...band, ...bright]) };
})();
const ballPaint = new Map(); // one paint per colour, kept for good
function makeBall(hex) {
  if (!ballPaint.has(hex)) ballPaint.set(hex, sbPaint(hex));
  const g = new T.Group(), add = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m); };
  add(BALL_GEO.shell, ballPaint.get(hex)); for (const k in BALL_GEO.parts) add(BALL_GEO.parts[k], WS[k]);
  return g;
}
// the pickup: a small ball turning in a cradle
WEAPON_MODEL.ball = function (g) {
  wsBuild(g, [[cyl(0.5, 0.14, 26, 0.56), 'graph', [0, 0.07, 0]], [cyl(0.52, 0.04, 26), 'band', [0, 0.15, 0]], [sbBar([-0.72, 0.1, 0], [-0.72, 0.8, 0], 0.05), 'chrome'], [sbBar([0.72, 0.1, 0], [0.72, 0.8, 0], 0.05), 'chrome'], [sbBar([-0.72, 0.1, 0], [0.72, 0.1, 0], 0.05), 'chrome']]);
  const lay = new T.Group(); lay.position.y = 0.8; lay.rotation.z = -Math.PI / 2; g.add(lay); // its y axis lies along the axle
  const spin = new T.Group(); lay.add(spin); g.userData.spinY = spin;
  const b = makeBall(0xff8a1f); b.rotation.z = Math.PI / 2; b.scale.setScalar(0.6); spin.add(b);
};

// ----- on the road. 'att:ball<car>', so joined laptops see the same -----
const BALLS = new Set();
const _blAtt = makeAttObj;
makeAttObj = function (kind) {
  if (!String(kind).startsWith('ball')) return _blAtt.apply(this, arguments);
  const g = new T.Group(), car = cars[+kind.slice(4)] || cars[0], b = makeBall(car.color.hex); b.scale.setScalar(0.01);
  g.add(b); g.userData.ball = b; g.userData.car = car; g.userData.t = 0; g.userData.big = { lorry: 1.25, monster: 1.15, tractor: 1.1 }[car.type] || 1;
  return g;
};
// Every screen: the car shrinks away inside the ball and springs back out afterwards. Its size changes, never its
// visibility: hiding a car takes its headlight out of the scene and every material is rebuilt (39z-warmup.js).
function ballLooks(dt) {
  for (const car of cars) {
    const g = car['att_ball' + car.i]; if (g && g.parent) BALLS.add(g);
  }
  if (netClient) for (const o of netClient.objs.values()) if (o.userData.ball && o.parent) BALLS.add(o);
  for (const g of BALLS) {
    const u = g.userData, car = u.car;
    if (!g.parent) { BALLS.delete(g); car.blPop = 0; ballPuff(car, 14); continue; }
    if (dt <= 0) continue;
    u.t += dt;
    const x = g.position.x, y = g.position.y - 0.9, z = g.position.z, R = BALL_R * u.big, tuck = Math.min(1, u.t / 0.16);
    if (u.x == null) { u.x = x; u.z = z; ballPuff(car, 16); }
    const v = Math.min(120, Math.hypot(x - u.x, z - u.z) / dt); u.x = x; u.z = z;
    u.ball.position.y = R - 0.9; u.ball.scale.setScalar(R / g.scale.x * (tuck < 1 ? tuck * (1.5 - 0.5 * tuck) : 1));
    u.ball.rotation.x += Math.max(4, v / R * 0.45) * dt; // slowed down, or at 60 frames a second the treads look like they stand still
    car.mesh.group.scale.setScalar(Math.max(0.05, 1 - tuck)); car.blPop = null;
    if (car.mount) car.mount.scale.setScalar(0.01);
    if (v < 5 || !car.color) continue;
    // a streak in the car's colour, dust off the tread, sparks where it touches the road
    const h = g.rotation.y, fx = Math.sin(h), fz = Math.cos(h), n = Math.min(5, Math.ceil(v * dt / 0.9)), hex = car.color.hex;
    for (let q = 0; q < n; q++) { // laid along the way it came, so it's one unbroken streak at any frame rate
      const b = 0.4 + q * v * dt / n; fxEmit({ kind: 'glow', x: x - fx * b, y: y + R * 0.95, z: z - fz * b, life: 0.42, s0: R * 2.1, s1: R * 0.5, c0: hex, c1: hex, a0: 0.42 });
    }
    if ((car.y || 0) > 0.3) continue;
    if (Math.random() < dt * 40) fxEmit({ kind: 'puff', x: x - fx * R + fxR(-0.6, 0.6), y: y + 0.2, z: z - fz * R + fxR(-0.6, 0.6), vx: fxR(-2, 2), vy: fxR(1, 3), vz: fxR(-2, 2), drag: 0.3, life: fxR(0.5, 0.9), s0: 0.6, s1: 2.2, c0: 0xf0ece4, c1: 0xd8d2c8, a0: 0.4 });
    if (Math.random() < dt * 60) fxEmit({ add: true, kind: 'glow', x: x - fx * 0.6, y: y + 0.15, z: z - fz * 0.6, vx: -fx * fxR(4, 14) + fxR(-4, 4), vy: fxR(2, 7), vz: -fz * fxR(4, 14) + fxR(-4, 4), grav: -20, life: fxR(0.25, 0.45), s0: 0.45, s1: 0.1, c0: 0xffe9a0, c1: 0xff7a00 });
  }
  for (const car of cars) if (car.blPop != null) { // springing back out: past full size, then settling
    car.blPop += dt; const u = Math.min(1, car.blPop / 0.3), s = u >= 1 ? 1 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);
    car.mesh.group.scale.setScalar(Math.max(0.05, s)); if (u >= 1) car.blPop = null;
  }
}
function ballPuff(car, n) {
  if (!car.mesh) return; const p = car.mesh.group.position;
  for (let q = 0; q < fxCount(n); q++) { const a = Math.random() * 6.28; fxEmit({ kind: 'puff', x: p.x, y: p.y + 0.8, z: p.z, vx: Math.cos(a) * fxR(3, 8) + car.vel.x * 0.5, vy: fxR(0.5, 4), vz: Math.sin(a) * fxR(3, 8) + car.vel.y * 0.5, drag: 0.1, life: fxR(0.4, 0.7), s0: 0.7, s1: 2.2, c0: 0xffffff, c1: 0xe4e0d8, a0: 0.55 }); }
}

// ----- using it -----
function ballTop(car) { return TUNING.feel.topSpeed * (car.stats || CAR_TYPES.classic).top; }
function ballEnd(car) { car.blT = 0; car.blAir = false; car.blHit = null; }
function ballGo(car) {
  car.blT = TUNING.ball.time + TUNING.ball.out; car.blK = 1; car.blLane = null; car.blHit = new Set(); car.blAir = !!car.air;
  car.dr = null; car.spin = 0; car.slip = 0; car.burn = 0;
  sfx('fire.ball', car, 1); rumble(car, 0.8, 1, 450);
  camShake = Math.max(camShake, TUNING.weapons.shake * 0.5);
}
const _blUse = useItem;
useItem = function (car) {
  if (!car || car.item !== 'ball' || !settings.weapons) return _blUse.apply(this, arguments);
  if (car.blT > 0) return; // one at a time: a second one waits for the first to finish
  ballGo(car);
  car.ammo--; if (car.ammo <= 0) car.item = null;
  phoneItem(car);
};
const _blAi = aiWantsFire;
aiWantsFire = function (car) {
  if (car.item !== 'ball') return _blAi.apply(this, arguments);
  return !(car.holdT > 0) && !(car.blT > 0) && !car.air && rankOf(car).r > 0;
};

// ----- the driving, each physics tick while it lasts -----
// how fast the road ahead can be taken: the sharpest bend over the next stretch
function ballBendSpeed(k, v) {
  const step = Math.max(1, Math.round(8 / SPACING)), n = Math.ceil((14 + v * 0.55) / 8); let worst = 0;
  for (let i = 0; i < n; i++) {
    const a = TAN[(k + i * step) % N], b = TAN[(k + (i + 1) * step) % N];
    worst = Math.max(worst, Math.abs(wrapAng(Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z))) / (step * SPACING));
  }
  return worst > 1e-4 ? Math.sqrt(TUNING.ball.bends / worst) : Infinity;
}
const _blTick = driveTickTyres;
driveTickTyres = function (car, inp, dt) {
  if (!(car.blT > 0)) return _blTick.apply(this, arguments);
  if (car.spSling || car.bmUp) { car.blAir = !!car.air; return _blTick.apply(this, arguments); } // a set piece has the car: wait
  const C = TUNING.ball, top = ballTop(car);
  if (inp.thr < -0.5) car.blT = Math.min(car.blT, C.out * 0.3);
  car.blT -= dt;
  const k = car.idx, lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, vA = car.vel.length() > 3 ? Math.atan2(car.vel.x, car.vel.y) : car.h;
  const road = Math.atan2(TAN[k].x, TAN[k].z), onIt = Math.abs(lat) < ROAD_W + 3 && Math.abs(wrapAng(car.h - road)) < 1.2 && !(car.spin > 0);
  // full speed, fading at the end, when well clear in front, and away from the road (short cuts, side roads)
  const fade = Math.min(1, Math.max(0, car.blT) / C.out) * (car.blK == null ? 1 : car.blK) * (onIt ? 1 : 0.25);
  const want = Math.max(top, Math.min(top * (1 + (C.top - 1) * fade), C.max, onIt ? ballBendSpeed(k, car.vel.length()) : Infinity));
  const jet = car.jetMul; car.jetMul = (jet || 1) * want / top;
  try { _blTick.call(this, car, { ...inp, thr: inp.thr < -0.5 ? inp.thr : 1, drift: false, boost: false }, dt); } finally { car.jetMul = jet; }
  // take-off: flatter by the square of the extra speed, so the jump covers its normal distance
  const v0 = car.vel.length();
  if (car.air && !car.blAir && car.vy > 0 && v0 > top) car.vy *= (top / v0) * (top / v0);
  car.blAir = !!car.air;
  if (inp.thr >= -0.5 && v0 > 1) {
    const v = v0 < want ? Math.min(want, v0 + C.push * dt) : Math.max(want, v0 - C.push * dt);
    if (!car.air || v < v0) car.vel.multiplyScalar(v / v0);
  }
  if (!onIt) return;
  // follow the road: aim at a point ahead on it, on the side the stick asks for
  const lim = Math.max(1, Math.min(C.lane, ROAD_W - 2.5) * (1 - 0.6 * (NARROW[k] || 0)));
  if (car.blLane == null) car.blLane = lat;
  car.blLane = Math.max(-lim, Math.min(lim, car.blLane + rightOf(k) * inp.st * C.side * dt));
  const q = (k + Math.max(2, Math.round((5 + car.vel.length() * 0.28) / SPACING))) % N;
  const aim = Math.atan2(P[q].x + NRM[q].x * car.blLane - car.pos.x, P[q].z + NRM[q].z * car.blLane - car.pos.z);
  const u = 1 - Math.exp(-C.steer * dt), d = wrapAng(aim - vA) * u, c = Math.cos(d), s = Math.sin(d), vx = car.vel.x, vz = car.vel.y;
  car.vel.set(vx * c + vz * s, vz * c - vx * s); // (turns the way it's going; wrapAng headings run from +z towards +x)
  car.h += wrapAng(aim - car.h) * u;
};

// ----- each frame on the host: bowling cars aside, fading when clear, the hideout's timer -----
const _blWeapons = updateWeapons;
updateWeapons = function (dt) {
  const C = TUNING.ball, spots = crates.filter(c => c.base === 'ball'), was = spots.map(c => c.gone);
  const r = _blWeapons.apply(this, arguments);
  if (netClient) return r;
  spots.forEach((c, i) => { if (was[i] <= 0 && c.gone > 0) c.gone = Math.max(c.gone, C.back); });
  for (const car of cars) {
    if (car.blT > 0 && (!car.active || !car.alive || car.falling || state !== 'race')) ballEnd(car);
    const on = car.blT > 0;
    attach(car, 'ball' + car.i, on); if (on) car['att_ball' + car.i].position.y = carY(car) + 0.9; // (43d lifts attachments on the taller vehicles)
    if (!on) continue;
    let gap = Infinity, far = 0; for (const o of aliveOthers(car)) { const m = (car.prog - o.prog) * SPACING; gap = Math.min(gap, m); far = Math.max(far, m); }
    const ease = (m, from, to) => 1 - Math.max(0, Math.min(1, (m - from) / Math.max(1, to - from)));
    // in front: fades when clear of the next car, or when the last one is close to being left behind
    const k = gap > 0 && gap < Infinity ? Math.min(ease(gap, C.clear, C.clearEnd), ease(far, C.clearEnd, C.clearEnd + 20)) : 1;
    if (gap > 0) for (const o of aliveOthers(car)) o.off = Math.min(o.off || 0, -C.grace); // nobody goes out for being passed: a moment to catch up
    car.blK = Math.min(car.blK == null ? 1 : car.blK, k); // (never surges again once it has started to fade)
    const f = fwd(car);
    if (car.blK * car.blT > 0.4) for (const o of aliveOthers(car)) {
      if (car.blHit.has(o)) continue;
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz);
      // looks further ahead the faster it closes, so they're thrown clear before the bumpers meet
      const along = dx * f.x + dz * f.z, side = dx * f.z - dz * f.x, close = Math.max(0, (car.vel.x - o.vel.x) * f.x + (car.vel.y - o.vel.y) * f.z);
      if (Math.abs(side) > C.hitR || along < -C.hitR || along > C.hitR + close * 0.12 || !sameLevel(o, carY(car))) continue;
      car.blHit.add(o);
      const s = Math.abs(side) > 0.3 ? Math.sign(side) : (o.i % 2 ? 1 : -1);
      shove(o, f.z * s, -f.x * s, C.hit * (1 - 0.4 * Math.min(1, d / (C.hitR * 2))), 3, 0.05);
      burst(o.pos.x, carY(o) + 1, o.pos.z, 0xffffff, 12, 8, 4, 0.35); sfx('ball.hit', o, 0.8);
    }
  }
  return r;
};
// a ball shrugs weapons off
const _blShove = shove;
shove = function (car, nx, nz, power, up = 0, spin = 0) {
  if (!(car.blT > 0)) return _blShove.apply(this, arguments);
  const k = TUNING.ball.sturdy; return _blShove(car, nx, nz, power * k, up * k, 0);
};
// touching a car doesn't slow the ball or turn it, and the other car is sent off no harder than a good knock
const _blCollide = collide;
collide = function () {
  if (!cars.some(c => c.blT > 0)) return _blCollide.apply(this, arguments);
  const was = cars.map(c => [c.pos.x, c.pos.z, c.vel.x, c.vel.y]), r = _blCollide.apply(this, arguments), most = TUNING.ball.hit * 1.4;
  cars.forEach((c, i) => {
    const [x, z, vx, vz] = was[i];
    if (c.blT > 0) { c.pos.x = x; c.pos.z = z; c.vel.set(vx, vz); return; }
    const dx = c.vel.x - vx, dz = c.vel.y - vz, d = Math.hypot(dx, dz);
    if (d > most) c.vel.set(vx + dx * most / d, vz + dz * most / d);
  });
  return r;
};
// (no boost-pad flames or see-through copies of the car while it's a ball: there's no car to copy)
const _blKick = boostKick;
boostKick = function (car) { if (car && car.blT > 0) return; return _blKick.apply(this, arguments); };
const _blReset = resetWeapons;
resetWeapons = function () { const r = _blReset.apply(this, arguments); for (const c of cars) { ballEnd(c); attach(c, 'ball' + c.i, false); if (c.mesh) c.mesh.group.scale.setScalar(1); c.blPop = null; } return r; };
const _blFx = updateWeaponFx;
updateWeaponFx = function (dt) { const r = _blFx.apply(this, arguments); ballLooks(dt); return r; };

// ----- where it turns up -----
// one hideout on each track holds it: the one with the straightest road after it, so there's room to use it
function ballSpot() {
  if (!TUNING.ball.spot) return;
  const step = Math.max(1, Math.round(10 / SPACING)); let best = null, bs = Infinity;
  for (const c of crates) {
    if (!c.gold || !c.hide || c.extra) continue;
    let bend = 0; for (let i = 1; i <= 15; i++) { const a = TAN[(c.k + (i - 1) * step) % N], b = TAN[(c.k + i * step) % N]; bend += Math.abs(wrapAng(Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z))); }
    if (bend < bs - 1e-6) { bs = bend; best = c; }
  }
  if (!best) return;
  best.base = 'ball'; const vis = best.m.visible; best.m.visible = false; morphPickup(crates.indexOf(best), 'ball'); best.m.visible = vis; best.grow = 1;
}
const _blSetup = setupCrates;
setupCrates = function () { const r = _blSetup.apply(this, arguments); ballSpot(); return r; };
if (crates.length) ballSpot(); // (the first track is built before this file loads)
const _blSuper = superFor;
superFor = function (car) {
  const id = _blSuper.apply(this, arguments);
  return id && ITEMS[id].super && hash01(car.i + 3, Math.floor(raceT / 7), 5) < TUNING.ball.share ? 'ball' : id;
};

// ----- sounds: a thump as it tucks in, then a heavy rolling rumble dying away (nothing shrill) -----
Object.assign(SFX, {
  'fire.ball': { gap: 0.1, v: 0.9, f(t, o, k) {
    const th = aEnv(aG(o), t + 0.05, 0.004, 0.9 * k, 0.5); aO('sine', 95, t + 0.05, 0.55, th).frequency.exponentialRampToValueAtTime(30, t + 0.45);
    aN(t + 0.05, 0.12, aF('lowpass', 1100, 1, aEnv(aG(o), t + 0.05, 0.002, 0.55 * k, 0.1)));
    const j = aEnv(aG(o), t + 0.04, 0.12, 0.6 * k, 1.1, 0.9), lp = aF('lowpass', 500, 0.8, j);
    lp.frequency.setValueAtTime(350, t + 0.04); lp.frequency.exponentialRampToValueAtTime(1900, t + 0.35); lp.frequency.exponentialRampToValueAtTime(260, t + 2.1); aN(t + 0.04, 2.2, lp);
    const r = aEnv(aG(o), t + 0.05, 0.08, 0.12 * k, 1, 0.8), s = aO('sawtooth', 48, t + 0.05, 2, aF('lowpass', 340, 1, r)); s.frequency.exponentialRampToValueAtTime(92, t + 0.5); s.frequency.exponentialRampToValueAtTime(50, t + 2);
    duckMusic(0.6, 0.3, 1);
  } },
  'ball.hit': { gap: 0.08, v: 0.7, f(t, o, k) { // a skittle flying
    aO('sine', 120, t, 0.25, aEnv(aG(o), t, 0.002, 0.6 * k, 0.22)).frequency.exponentialRampToValueAtTime(38, t + 0.2);
    aN(t, 0.3, aF('lowpass', 900, 0.8, aEnv(aG(o), t, 0.004, 0.4 * k, 0.28)));
  } },
});

// ----- the showroom: open the game with ?showroom&page=weapons&weapon=ball to go straight to it -----
SR_WEAPONS.push({ id: 'ball', blind: true, tg: [[26, -2], [40, 2.5], [54, 0]], thr: [0.4, 0.3], fire: [1], len: 6, cam: [12, 5, 5, 16], look: 'The car tucks into a ball and rolls at nearly twice top speed for two seconds, bowling cars aside' });
if (URLQ.has('weapon')) { const _blOpen = srStage, id = URLQ.get('weapon'); let first = true; srStage = function () { if (first && SHOWROOM.page === 'weapons') { first = false; SHOWROOM.i = Math.max(0, SR_WEAPONS.findIndex(w => w.id === id)); } return _blOpen.apply(this, arguments); }; }

window.__ball = { tuning: TUNING.ball, go: i => ballGo(cars[i]), end: i => ballEnd(cars[i]), top: i => ballTop(cars[i]), left: i => Math.max(0, cars[i].blT || 0),
  get spot() { const c = crates.find(q => q.base === 'ball'); return c && { k: c.k, x: c.x, z: c.z, lat: c.lat, item: c.item, gone: c.gone, on: c.m.visible }; }, edge: k => ROAD_W + SH[k], setup: () => setupCrates(), get balls() { return [...BALLS].filter(g => g.parent).map(g => ({ car: g.userData.car.i, size: g.userData.ball.scale.y, body: g.userData.car.mesh.group.scale.x })); } };
