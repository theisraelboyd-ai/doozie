// ---------- Tsunami Beach: water that pushes things (Quentin 12-21: "it's the interactive elements on the
// cars and objects that we need now") ----------
// Behind the wave front there is now real moving water for a few seconds: a surge a couple of metres deep
// right behind the front, thinning out further back, that runs inland at most of the wave's speed and
// bends round high ground (water runs downhill), then drains back out to sea. Everything low down feels it:
//   cars     are dragged along with the water (the deeper, the harder), lose grip, and in deep water they
//            lift off and float, bob and slowly turn until it drains and they settle back on the road
//   objects  the loose beach huts on the road are carried and bob, the moored boats are lifted and washed
//            up the beach, the beach balls float off on the surge instead of vanishing
//   splashes a big splash when a car drops into the surge, spray where cars plough through it
// High ground (the cliffs, the mansion roofs) stays dry. The wave's look, timing and hits are unchanged
// (27-tsunami.js); this only adds the water's push afterwards. Host only (viewers get the cars' positions).
TUNING.tsuWater = {
  on: 1,
  depth: 2.4,     // surge depth just behind the front, metres
  carry: 0.6,     // how fast the surge runs inland (x the wave's speed)
  drag: 1.6,      // how hard moving water drags a car along (per second, in deep water)
  float: 1,       // how high cars float in deep water (x)
  lift: 0.9,      // water this deep (m) starts to lift a car off its wheels
  backwash: 9,    // how fast the water runs back out to sea afterwards, m/s
  last: 9,        // seconds the surge lasts behind the front before it has drained to the flood
};
TUNING_RANGES.tsuWater = {
  on: [0, 1, 1, 'Wave water: pushes cars (1 = on)'], depth: [0.5, 5, 0.1, 'Wave water: surge depth (m)'], carry: [0, 1.2, 0.05, 'Wave water: surge speed (x wave)'],
  drag: [0, 5, 0.1, 'Wave water: drag on cars'], float: [0, 2, 0.05, 'Wave water: car float height'], lift: [0.2, 3, 0.05, 'Wave water: depth that floats a car'],
  backwash: [0, 15, 0.5, 'Wave water: backwash speed'], last: [3, 20, 0.5, 'Wave water: seconds it lasts'],
};

const TW = { flow: { x: 0, z: 0, d: 0 } };
// the surge at a point, now: depth above the ground (m) and the water's velocity (m/s), in TW.flow
function tsuWaterAt(x, z, ground) {
  const W = TUNING.tsuWater, C = TUNING.tsunami, out = TW.flow, rel = tsu.rel;
  out.x = out.z = out.d = 0;
  if (!W.on || !tsu.on || !tsu.wave || rel < 0 || rel > W.last + 8) return out;
  const g = ground == null ? BEACH.groundH(x, z) : ground;
  const behind = tsuFront(rel) - tsuAlong(x, z);
  // the surge: deep just behind the front, thinner further back, draining away after `last` seconds;
  // it can't climb the cliffs (gone by 5 m above the beach)
  const fade = 1 - smooth01((rel - W.last * 0.6) / (W.last * 0.55));
  const decay = Math.exp(-Math.max(0, behind) / 110);
  let d = behind > 0 ? W.depth * smooth01(behind / 6) * (0.35 + 0.65 * decay) * fade : 0;
  d *= 1 - smooth01((g - 1.5) / 3.5);
  // and the sea itself, where it has flooded back in
  const sea = BEACH.water ? BEACH.water.position.y - g : 0;
  out.d = Math.max(d, sea > 0 && rel > 1 ? Math.min(sea, 3) : 0, 0);
  if (out.d < 0.02) return out;
  // the flow: inland behind the front, bending downhill round high ground, then back out to sea
  const sp = behind > 0 ? W.carry * C.speed * (0.3 + 0.7 * decay) * fade : 0;
  const e = 3, gx = (BEACH.groundH(x + e, z) - BEACH.groundH(x - e, z)) / (2 * e), gz = (BEACH.groundH(x, z + e) - BEACH.groundH(x, z - e)) / (2 * e);
  let fx = tsu.dir.x * sp - gx * sp * 1.6, fz = tsu.dir.z * sp - gz * sp * 1.6;
  const back = smooth01((rel - W.last * 0.75) / 2) * (1 - smooth01((rel - W.last - 4) / 4)) * W.backwash * Math.min(1, out.d / 0.4);
  fx -= tsu.dir.x * back + gx * back * 0.8; fz -= tsu.dir.z * back + gz * back * 0.8;
  const m = Math.hypot(fx, fz), cap = Math.max(sp, back) * 1.1 + 0.01;
  if (m > cap) { fx *= cap / m; fz *= cap / m; }
  out.x = fx; out.z = fz;
  return out;
}
const tsuWaterLive = () => TUNING.tsuWater.on && tsu.on && !netClient && tsu.rel >= 0 && tsu.rel < TUNING.tsuWater.last + 8 && curTrack && curTrack.theme === 'beach';

// cars: once a physics tick, after the jump/landing maths: drag with the water, float in deep water
const twBaseVertical = carVerticalTick;
carVerticalTick = function (car, dt) {
  twBaseVertical(car, dt);
  if (!tsuWaterLive() || !car.alive || car.falling) { car.twFloat = 0; return; }
  const W = TUNING.tsuWater, f = tsuWaterAt(car.pos.x, car.pos.z, car.gy || 0), d = f.d - Math.max(0, car.y || 0);
  const moving = Math.min(1, Math.hypot(f.x, f.z) / 3); // still flood water (after the surge) is 27-tsunami.js's floodDrive
  car.twDepth = f.d * moving;
  if (d <= 0.05) { car.twFloat = 0; return; }
  // dragged along: the deeper the water over the wheels, the more it wins over the tyres
  const k = W.drag * Math.min(1, d / W.lift) * moving, a = 1 - Math.exp(-k * dt);
  car.vel.x += (f.x - car.vel.x) * a; car.vel.y += (f.z - car.vel.y) * a;
  // floating: lifted off the wheels, bobbing, slowly turning
  const fl = Math.min(1.6, Math.max(0, f.d - W.lift) * 0.8) * W.float * moving;
  if (fl > 0.04) {
    if (!car.twFloat && !car.twSpin) car.twSpin = (Math.random() - 0.5) * 1.4; // (a car the wave hit already spins: 27-tsunami.js)
    car.twFloat = fl;
    const t = performance.now() / 1000, want = fl + Math.sin(t * 2.4 + (car.id || 0) * 1.7) * 0.12;
    car.y = (car.y || 0) + (want - (car.y || 0)) * Math.min(1, dt * 5); car.vy = 0;
    car.air = car.y > 0.15; car.load = car.air ? 0 : 0.5;
    car.h += car.twSpin * dt * Math.min(1, fl / 0.6); car.twSpin *= Math.exp(-dt * 0.35);
  } else car.twFloat = 0;
};
// wading: less grip and top speed in shallow surge (deep water floats the car anyway)
const twBaseDrive = driveCar;
driveCar = function (car, inp, dt) {
  const d = car.twDepth || 0;
  if (!(tsuWaterLive() && d > 0.15 && !car.twFloat)) return twBaseDrive(car, inp, dt);
  const F = TUNING.feel, k = Math.min(1, d / TUNING.tsuWater.lift), was = [F.topSpeed, F.vergeTop, F.tyreGrip, F.grip];
  F.topSpeed *= 1 - 0.4 * k; F.vergeTop *= 1 - 0.4 * k; F.tyreGrip *= 1 - 0.45 * k; F.grip *= 1 - 0.45 * k;
  try { twBaseDrive(car, inp, dt); } finally { [F.topSpeed, F.vergeTop, F.tyreGrip, F.grip] = was; }
};

// objects and splashes: once a frame, after the wave's own tick
function tsuWaterTick(dt) {
  if (!tsuWaterLive()) return;
  const B = BEACH, t = performance.now() / 1000;
  // splashes: dropping into the surge, and spray where cars plough through it
  for (const c of activeCars()) {
    if (!c.alive || c.falling) { c.twWas = 0; continue; }
    const d = c.twDepth || 0, gy = (c.gy || 0);
    if (d > 0.5 && (c.twWas || 0) < 0.2) { burst(c.pos.x, gy + d, c.pos.z, 0xe8f8ff, 18, 8, 9, 0.8); sfx('splash', c, 0.8); }
    c.twWas = d;
    if (d > 0.3) {
      const f = tsuWaterAt(c.pos.x, c.pos.z, gy), rv = Math.hypot(c.vel.x - f.x, c.vel.y - f.z);
      if (rv > 4 && Math.random() < dt * (6 + rv * 0.6)) burst(c.pos.x + (Math.random() - 0.5) * 2, gy + Math.min(d, (c.y || 0) + 0.6), c.pos.z + (Math.random() - 0.5) * 2, 0xdff6ff, 3, 2 + rv * 0.2, 4, 0.5);
    }
  }
  // the loose beach huts on the road are carried along and bob
  for (const h of tsu.debris) {
    const g0 = h.g.position.y, f = tsuWaterAt(h.x, h.z, g0);
    if (f.d < 0.2) continue;
    const a = 1 - Math.exp(-dt * 1.1 * Math.min(1, f.d / 1.2));
    h.vx += (f.x - h.vx) * a; h.vz += (f.z - h.vz) * a;
    h.g.position.y = g0 + Math.min(1.2, f.d * 0.45) + Math.sin(t * 1.9 + h.k) * 0.12 * Math.min(1, f.d);
    h.g.rotation.z = Math.sin(t * 1.3 + h.k) * 0.12 * Math.min(1, f.d); h.spin += (Math.random() - 0.5) * dt * f.d * 0.6;
  }
  // the moored boats are lifted and washed up the beach (a way at most), turning side on to the flow
  for (const b of B.boats) {
    if (b.twHome == null) b.twHome = { x: b.x, z: b.z, floor: b.floor, ry: b.g.rotation.y };
    const gr = B.groundH(b.x, b.z), f = tsuWaterAt(b.x, b.z, gr);
    if (f.d < 0.4) continue;
    if (b.twVx == null) { b.twVx = 0; b.twVz = 0; }
    const a = 1 - Math.exp(-dt * 1.5);
    b.twVx += (f.x - b.twVx) * a; b.twVz += (f.z - b.twVz) * a;
    const nx = b.x + b.twVx * dt, nz = b.z + b.twVz * dt;
    const nr = nearestOnTrack(nx, nz), onRoad = Math.hypot(nx - P[nr.i].x, nz - P[nr.i].z) < ROAD_W + SH[nr.i] + 3; // washed up on the verge, never across the road (cars would drive through it)
    if (Math.hypot(nx - b.twHome.x, nz - b.twHome.z) < 55 && !onRoad) { b.x = nx; b.z = nz; } else { b.twVx *= 0.5; b.twVz *= 0.5; }
    b.g.position.x = b.x; b.g.position.z = b.z; b.floor = B.groundH(b.x, b.z);
    b.g.position.y = Math.max(b.floor + 0.3, gr + f.d - 0.3);
    const sp = Math.hypot(b.twVx, b.twVz);
    if (sp > 1) { const want = Math.atan2(b.twVx, b.twVz) + Math.PI / 2; let dy = want - b.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.g.rotation.y += dy * Math.min(1, dt * 0.8); }
    b.g.rotation.z = Math.sin(t * 2.1 + b.ph) * 0.15; b.g.rotation.x = Math.sin(t * 1.7 + b.ph) * 0.08;
    if (sp > 6 && Math.random() < dt * 5) burst(b.x, b.g.position.y + 0.5, b.z, 0xffffff, 3, 4, 4, 0.5);
  }
  // the beach balls float off on the surge (27-tsunami.js hides them as it passes: show them again)
  for (const b of B.balls) {
    if (!b.swept) continue;
    if (!b.tw) { b.tw = { x: b.x, z: b.z, vx: 0, vz: 0 }; b.m.visible = true; }
    const w = b.tw, gr = B.groundH(w.x, w.z), f = tsuWaterAt(w.x, w.z, gr), a = 1 - Math.exp(-dt * 2.5 * Math.min(1, f.d / 0.3 + 0.05));
    w.vx += (f.x - w.vx) * a; w.vz += (f.z - w.vz) * a;
    if (f.d < 0.05) { w.vx *= Math.exp(-dt * 3); w.vz *= Math.exp(-dt * 3); }
    w.x += w.vx * dt; w.z += w.vz * dt;
    b.m.position.set(w.x, gr + Math.max(0, f.d) + 0.45 + Math.sin(t * 3 + b.ph) * 0.08, w.z);
    b.m.rotation.x += w.vz * dt / 0.6; b.m.rotation.z -= w.vx * dt / 0.6;
  }
}
const twBaseBeachTick = beachTick;
beachTick = function (dt, t) { twBaseBeachTick(dt, t); tsuWaterTick(dt); };
// a new wave: the boats go back to their moorings, the balls back on the sand
const twBaseReset = tsunamiReset;
tsunamiReset = function () {
  for (const b of BEACH.boats) if (b.twHome) { b.x = b.twHome.x; b.z = b.twHome.z; b.floor = b.twHome.floor; b.g.position.x = b.x; b.g.position.z = b.z; b.g.rotation.y = b.twHome.ry; b.twVx = b.twVz = 0; }
  for (const b of BEACH.balls) b.tw = null;
  for (const c of cars) { c.twFloat = 0; c.twDepth = 0; c.twWas = 0; c.twSpin = 0; }
  return twBaseReset.apply(this, arguments);
};
// the race camera rides up over the crest as the wave passes it (it used to sit inside the wave for a few
// seconds, a white wall of foam), and swings a little to the land side, looking down on the cars being carried
TUNING.tsuWater.camLift = 1;
TUNING_RANGES.tsuWater.camLift = [0, 1, 1, 'Wave water: camera lifts over the wave (1 = on)'];
const twCamFwd = new T.Vector3(), twCamTgt = new T.Vector3();
const twBaseUpdateCamera = updateCamera;
updateCamera = function (dt) {
  twBaseUpdateCamera(dt);
  const W = TUNING.tsuWater;
  if (!curTrack || curTrack.theme !== 'beach' || !tsu.on || !tsu.wave || tsu.cut || !W.camLift) { TW.camW = 0; return; }
  const fc = tsuFront(tsu.rel) - tsuAlong(camera.position.x, camera.position.z);
  const want = state === 'race' && tsu.rel > -5 && tsu.rel < W.last && fc > -150 && fc < 45 ? 1 : 0;
  TW.camW = Math.max(0, Math.min(1, (TW.camW || 0) + (want ? 1.8 : -0.7) * dt));
  const w = smooth01(TW.camW); if (w <= 0) return;
  if (!netClient) for (const c of cars) if (c.alive) c.off = Math.min(c.off || 0, -1); // nobody is knocked out as off screen while the camera rides the wave
  // where it was looking: the pack
  camera.getWorldDirection(twCamFwd);
  let n = 0; twCamTgt.set(0, 0, 0);
  for (const c of activeCars()) if (c.alive && !c.falling) { twCamTgt.x += c.pos.x; twCamTgt.y += (c.gy || 0) + (c.y || 0) + 1; twCamTgt.z += c.pos.z; n++; }
  if (n) twCamTgt.multiplyScalar(1 / n); else twCamTgt.copy(camera.position).addScaledVector(twCamFwd, 25);
  const dist = camera.position.distanceTo(twCamTgt), look = twCamFwd.multiplyScalar(dist).add(camera.position);
  twCamTgt.lerp(look, 1 - w); // blends in from the chase cam's own aim, no jump
  const crest = TSU_OUT + TUNING.tsunami.height + 6; // over the top of the wave
  camera.position.y += Math.max(0, crest - camera.position.y) * w;
  camera.position.x += tsu.dir.x * 12 * w; camera.position.z += tsu.dir.z * 12 * w;
  camera.up.set(0, 1, 0); camera.lookAt(twCamTgt);
};
window.__tsuWater = { at: (x, z) => Object.assign({}, tsuWaterAt(x, z)) };
