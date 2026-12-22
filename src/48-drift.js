// ---------- Drifting, Mario Kart style (Quentin 12-22: "a drift style like mario kart") ----------
// Hold the drift button (LB on a pad, DRIFT on a phone) and steer: the car hops and slides round the bend with
// its nose tucked in. The longer it slides, the more the sparks at the back wheels build: blue, then orange,
// then pink. Let go and the car shoots off with a boost to match. Steering into the bend tightens the slide and
// charges it quicker; steering away opens it out. Braking, a hit or running out of speed ends it with no boost.
//
// It is a bonus on top of the signed-off driving: nothing here runs until the button is held (inp.drift), so
// normal driving and the driving test are untouched. Computer cars don't drift, nor do cars whose driver has
// Easy or Autopilot on (settings.helpOf), so nobody slides by accident.
//
// How it works: while drifting, the usual tick (engine, brakes, hills, grass) runs along the way the car is
// travelling, then this file turns that direction at a steady rate and points the nose further into the bend.
TUNING.drift = {
  on: 1,
  minSpeed: 13,       // m/s needed to start a slide...
  endSpeed: 8,        // ...and below this it stops
  startSteer: 0.3,    // how far the stick must be over to choose a side
  turnMin: 0.2,       // how fast the slide turns (radians a second) steering right out of the bend...
  turnMax: 1.6,       // ...and right into it
  turnCurve: 1.4,     // above 1 = gentler with the stick in the middle, so wide bends are easy to hold
  noseIn: 17,         // how far the nose points into the bend (degrees) steering out...
  noseInMax: 34,      // ...and steering in
  swing: 7,           // how quickly the tail swings out (higher = snappier)
  topSpeed: 0.97,     // top speed while sliding (share of normal)
  charge1: 0.75, charge2: 1.6, charge3: 2.7, // seconds of slide for blue, orange and pink sparks
  easyCharge: 0.45,   // how quickly it charges when steering out of the bend (1 = as quick as steering in)
  kick1: 7, kick2: 11, kick3: 15,            // speed added on letting go (m/s)
  time1: 0.5, time2: 0.9, time3: 1.4,        // how long the boost lasts (s)
  boostTop: 1.3,      // top speed during that boost (share of normal)
  outTime: 0.2,       // seconds for the car to straighten up after a slide
  outTurn: 0.25,      // ...and how much of the nose's angle the car takes on as it does (0 = carries straight on, 1 = shoots off where it points)
  hop: 0.42, hopTime: 0.24, // the little hop at the start: height (m) and time (s), looks only
  sparks: 1, smoke: 1,
};
TUNING_RANGES.drift = {
  on: [0, 1, 1, 'Drifting on'],
  minSpeed: [5, 25, 1, 'Drift: speed needed'], endSpeed: [3, 20, 1, 'Drift: stops below this speed'],
  startSteer: [0.1, 0.9, 0.05, 'Drift: steering needed to start'],
  turnMin: [0, 1.5, 0.05, 'Drift: turn when steering out'], turnMax: [0.8, 3, 0.05, 'Drift: turn when steering in'],
  turnCurve: [0.5, 3, 0.1, 'Drift: gentleness mid-stick'],
  noseIn: [0, 40, 1, 'Drift: nose angle steering out'], noseInMax: [10, 60, 1, 'Drift: nose angle steering in'],
  swing: [2, 20, 0.5, 'Drift: how fast the tail swings'], topSpeed: [0.7, 1.1, 0.01, 'Drift: top speed (× normal)'],
  charge1: [0.2, 3, 0.05, 'Drift: seconds to blue sparks'], charge2: [0.4, 5, 0.05, 'Drift: seconds to orange sparks'], charge3: [0.6, 8, 0.05, 'Drift: seconds to pink sparks'],
  easyCharge: [0, 1, 0.05, 'Drift: charge when steering out'],
  kick1: [0, 25, 1, 'Drift boost: blue kick'], kick2: [0, 25, 1, 'Drift boost: orange kick'], kick3: [0, 25, 1, 'Drift boost: pink kick'],
  time1: [0, 3, 0.05, 'Drift boost: blue time (s)'], time2: [0, 3, 0.05, 'Drift boost: orange time (s)'], time3: [0, 3, 0.05, 'Drift boost: pink time (s)'],
  boostTop: [1, 1.6, 0.01, 'Drift boost: top speed (× normal)'], outTime: [0.05, 0.6, 0.01, 'Drift: straighten-up time (s)'],
  outTurn: [0, 1, 0.05, 'Drift: heads for where the nose points'],
  hop: [0, 1.5, 0.05, 'Drift: hop height'], hopTime: [0.1, 0.6, 0.01, 'Drift: hop time (s)'],
  sparks: [0, 2, 0.1, 'Drift: sparks'], smoke: [0, 2, 0.1, 'Drift: tyre smoke'],
};

// car.dr = { held, armed, dir (1 = right, -1 = left, 0 = not sliding), t (charge), lv (0-3), out (straightening up),
//            boost (seconds of drift boost left), hop (seconds of hop left) }
function driftOf(car) { return car.dr || (car.dr = { held: false, armed: false, dir: 0, t: 0, lv: 0, out: 0, boost: 0, hop: 0 }); }
function driftReset(car) { car.dr = null; car.drShow = 0; }
function driftAllowed(car) {
  if (!TUNING.drift.on || !car.human) return false;
  const help = settings.helpOf && settings.helpOf[car.i];
  return !help || help === 'normal';
}
const driftLerp = (a, b, u) => a + (b - a) * u;

function driftStart(car, d, dir) {
  d.dir = dir; d.t = 0; d.lv = 0; d.out = 0; d.armed = false;
}
// how a slide ends: with its boost (let go) or without (braked, hit, too slow)
function driftEnd(car, d, boost) {
  const C = TUNING.drift, lv = d.lv, F = TUNING.feel;
  if (!d.dir) return;
  d.dir = 0; d.t = 0; d.lv = 0; d.out = boost ? C.outTime : 0;
  if (!boost || !lv) return;
  d.boost = C['time' + lv];
  // the kick goes the way the car is pointing once it has straightened up; never past the boost's own top speed
  const top = F.topSpeed * (car.stats || CAR_TYPES.classic).top * C.boostTop, sp = car.vel.length();
  const add = Math.max(0, Math.min(C['kick' + lv] * TUNING.fun.boost, top - sp));
  if (sp > 1) car.vel.multiplyScalar((sp + add) / sp);
  if (!car.mesh) return; // the driving test's stand-in car: no sound or effects
  boostKick(car, d.boost, 0.5 + lv * 0.25); boostSound(car);
  rumble(car, 0.15 + lv * 0.15, 0.4 + lv * 0.15, 90 + lv * 50);
}

const driftBaseTick = driveTickTyres;
driveTickTyres = function (car, inp, dt) {
  const C = TUNING.drift, want = !!inp.drift && driftAllowed(car);
  if (!want && !car.dr) return driftBaseTick(car, inp, dt);
  const d = driftOf(car), flying = car.air && car.y > 0.15;
  const vf = car.vel.x * Math.sin(car.h) + car.vel.y * Math.cos(car.h);
  if (d.hop > 0) d.hop -= dt;

  // the button: a press hops and gets ready, letting go cashes in the slide
  if (want && !d.held) { d.armed = true; if (vf > C.endSpeed && !flying) { d.hop = C.hopTime; if (car.mesh) sfx('drift.hop', car, 0.7); } }
  if (!want) { d.armed = false; if (d.dir) driftEnd(car, d, true); }
  d.held = want;
  if (d.armed && !flying && vf > C.minSpeed && !(car.spin > 0) && !(car.slip > 0) && inp.thr > -0.1 && Math.abs(inp.st) > C.startSteer) driftStart(car, d, Math.sign(inp.st));

  // the boost after a slide: a higher top speed for a moment
  const jet = car.jetMul;
  if (d.boost > 0) { d.boost -= dt; car.jetMul = (jet || 1) * C.boostTop; }
  try {
    if (!d.dir && d.out <= 0) { driftBaseTick(car, inp, dt); if (!d.held && d.boost <= 0 && d.hop <= 0) car.dr = null; return; }

    const sp = car.vel.length(), vA = Math.atan2(car.vel.x, car.vel.y), off = wrapAng(car.h - vA); // off = how far the nose is from the way it's going
    if (car.spin > 0 || car.slip > 0 || sp < C.endSpeed || Math.abs(off) > 1.2 || inp.thr < -0.3) {
      driftEnd(car, d, false); d.out = 0; driftBaseTick(car, inp, dt); return;
    }
    if (d.dir && d.boost <= 0) car.jetMul = (jet || 1) * C.topSpeed;
    // the ordinary tick, along the way the car is travelling (so no sideways scrub), steering left to us
    car.h = vA; car.steer = 0;
    driftBaseTick(car, { thr: inp.thr, st: 0, boost: inp.boost }, dt);
    const h = car.h; let turn, nose;
    if (d.dir) {
      const u = Math.max(0, Math.min(1, (inp.st * d.dir + 1) / 2)); // 0 = steering right out of the bend, 1 = right into it
      const st8 = car.stats || CAR_TYPES.classic, grip = flying ? TUNING.feel.airSteer : 1;
      turn = -d.dir * driftLerp(C.turnMin, C.turnMax, Math.pow(u, C.turnCurve)) * st8.turn * grip * dt;
      nose = off + (-d.dir * driftLerp(C.noseIn, C.noseInMax, u) * Math.PI / 180 - off) * Math.min(1, C.swing * dt);
      if (!flying) {
        // no charging on the grass: the slide has to be on the road
        const k = car.idx, lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z;
        if (Math.abs(lat) <= ROAD_W) d.t += dt * driftLerp(C.easyCharge, 1, u);
      }
      const lv = d.t >= C.charge3 ? 3 : d.t >= C.charge2 ? 2 : d.t >= C.charge1 ? 1 : 0;
      if (lv > d.lv) { d.lv = lv; if (car.mesh) { sfx('drift.' + lv, car, 0.8); rumble(car, 0.1, 0.25 + lv * 0.12, 70); } }
      car.steer = Math.max(-1, Math.min(1, inp.st * 0.5 - d.dir * 0.8)); // front wheels: opposite lock (looks only while sliding)
    } else {
      // straightening up: the nose swings back to the way it's going, which bends a little towards the nose
      const u = Math.min(1, dt / d.out); d.out -= dt;
      turn = off * C.outTurn * u - inp.st * TUNING.feel.turnRate * 0.4 * dt; nose = off * (1 - u);
      car.steer = inp.st;
    }
    const c = Math.cos(turn), s = Math.sin(turn), vx = car.vel.x, vz = car.vel.y;
    car.vel.set(vx * c + vz * s, vz * c - vx * s);
    car.h = h + turn + nose;
  } finally { car.jetMul = jet; }
};
const driftBaseSettle = settleCar;
settleCar = function (car) { driftReset(car); return driftBaseSettle.apply(this, arguments); };

// ----- the hop -----
const driftBasePose = carBodyPose;
carBodyPose = function (c) {
  driftBasePose(c);
  const d = c.dr, C = TUNING.drift;
  if (d && d.hop > 0) c.mesh.group.position.y += C.hop * Math.sin(Math.PI * Math.min(1, d.hop / C.hopTime));
};

// ----- sparks and smoke at the back wheels -----
// car.drShow is what every screen draws: 0 nothing, ±(1 + level) sliding right / left, 9 = a drift boost just let go.
// Joined laptops get it in the car's snapshot (21-net.js).
const DRIFT_COL = [[0xffe2a8, 0xff9a3c], [0x9fe0ff, 0x1e90ff], [0xffd27a, 0xff7a00], [0xffc0f4, 0xff2fc0]];
const driftFx = new Map(); // car -> { mesh, rear, wide, acc, sm }
function driftShowOf(car) { const d = car.dr; return !d || car.falling || !car.alive ? 0 : d.dir ? d.dir * (1 + d.lv) : d.boost > 0 ? 9 : 0; }
function driftFxFor(car) {
  let f = driftFx.get(car);
  if (!f) driftFx.set(car, f = { mesh: null, rear: -1.35, wide: 0.95, acc: 0, sm: 0, was: 0 });
  if (f.mesh !== car.mesh) { // where this car's back wheels are, from its own shape
    f.mesh = car.mesh;
    const g = car.mesh.group, p = g.position.clone(), r = g.rotation.clone();
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(g.children[0] || g);
    g.position.copy(p); g.rotation.copy(r); g.updateMatrixWorld(true);
    if (isFinite(b.min.z)) { f.rear = Math.max(-2, b.min.z * 0.7); f.wide = Math.max(0.35, Math.min(1.5, (b.max.x - b.min.x) * 0.44)); }
  }
  return f;
}
function driftFxTick(dt) {
  if (dt <= 0) return;
  const C = TUNING.drift, live = state === 'race' || state === 'roundEnd' || state === 'lab';
  for (const car of cars) {
    if (!netClient) car.drShow = live ? driftShowOf(car) : 0;
    const show = car.drShow || 0;
    if (!show) { if (driftFx.has(car)) driftFx.get(car).was = 0; continue; }
    if (!car.mesh || !car.mesh.group.visible) continue;
    const f = driftFxFor(car), was = f.was; f.was = show;
    if (show === 9) { if (netClient && was && was !== 9) boostKick(car, 0.5, 0.5 + 0.25 * (Math.abs(was) - 1)); continue; }
    const dir = Math.sign(show), lv = Math.abs(show) - 1, [c0, c1] = DRIFT_COL[lv] || DRIFT_COL[0], up = lv > Math.max(0, Math.abs(was) - 1);
    if ((car.y || 0) > 0.15) continue;
    const fx = Math.sin(car.h), fz = Math.cos(car.h), rx = -fz, rz = fx, y = carY(car) + 0.12;
    const rate = (lv ? 60 + 25 * lv : 16) * C.sparks * TUNING.fx.amount, big = lv ? 1 + lv * 0.15 : 0.6;
    f.acc += dt * rate; f.sm += dt * 26 * C.smoke * TUNING.fx.smoke;
    for (const side of [-1, 1]) {
      const x = car.pos.x + fx * f.rear + rx * side * f.wide, z = car.pos.z + fz * f.rear + rz * side * f.wide;
      const spark = pop => {
        const back = fxR(3, 9) * (pop ? 1.4 : 1), out = -dir * fxR(1, 6) + fxR(-2, 2); // thrown back and to the outside of the bend
        const o = { kind: 'glow', x, y, z, vx: car.vel.x * 0.55 - fx * back + rx * out, vy: fxR(2.5, 7.5) * (pop ? 1.4 : 1), vz: car.vel.y * 0.55 - fz * back + rz * out, grav: -20, drag: 0.4, life: fxR(0.25, 0.5) };
        // solid colour so it reads on bright sand and tarmac, with a hot glowing middle
        fxEmit({ ...o, s0: fxR(0.5, 0.85) * big, s1: 0.2, c0: c1, c1, a0: 1, a1: 0.7 });
        fxEmit({ ...o, add: true, s0: fxR(0.35, 0.55) * big, s1: 0.1, c0, c1, a0: 1 });
      };
      for (let k = Math.min(8, Math.floor(f.acc)); k > 0; k--) spark(false);
      if (up) for (let k = 0; k < 14 * C.sparks; k++) spark(true); // a pop of the new colour
      if (lv && C.sparks) for (const add of [false, true]) fxEmit({ add, kind: 'glow', x, y: y + 0.15, z, vx: car.vel.x, vz: car.vel.y, life: dt * 1.5, s0: (add ? 1.2 : 1.9) * big + fxR(0, 0.4), s1: 1, c0: add ? c0 : c1, c1, a0: add ? 0.9 : 0.75, a1: 0.5 });
      for (let k = Math.min(4, Math.floor(f.sm)); k > 0; k--) fxEmit({ kind: 'puff', x, y: y + 0.1, z, vx: car.vel.x * 0.25 + fxR(-1, 1), vy: fxR(0.6, 1.8), vz: car.vel.y * 0.25 + fxR(-1, 1), drag: 0.3, life: fxR(0.4, 0.75), s0: 0.5, s1: 1.7, c0: 0xf4f4f2, c1: 0xdedede, a0: 0.28 });
    }
    f.acc -= Math.floor(f.acc); f.sm -= Math.floor(f.sm);
  }
}
const driftBaseFx = updateWeaponFx;
updateWeaponFx = function (dt) { driftFxTick(dt); return driftBaseFx.apply(this, arguments); };

// ----- sounds: a soft hop, and a rising chime as each colour arrives -----
SFX['drift.hop'] = { gap: 0.1, v: 0.5, f(t, o, k) { const g = aEnv(aG(o), t, 0.004, 0.3 * k, 0.1); aO('triangle', 210, t, 0.12, g).frequency.exponentialRampToValueAtTime(420, t + 0.07); } };
[[659, 988], [784, 1175], [988, 1480]].forEach(([a, b], i) => {
  SFX['drift.' + (i + 1)] = { gap: 0.15, v: 0.5, f(t, o, k) { aBell(a, t, 0.22, 0.16 * k, o, 2, 1); aBell(b, t + 0.06, 0.3, 0.16 * k, o, 2, 1); } };
});

WARM_COMMON.unshift('Hold LB in a bend to drift. Wait for the sparks, then let go for a boost.');
window.__drift = { of: driftOf, reset: driftReset, show: driftShowOf, allowed: driftAllowed, tuning: TUNING.drift };
// one stand-in car driven by prog(t, car) -> input, for tests/drift.mjs. No mesh, no sound; logs every frame (1/60 s)
window.__drift.sim = function (prog, secs, { k = 0, v = 30, lat = 0 } = {}) {
  const car = feelSimCar(), log = []; feelPlace(car, k, lat); car.dr = null; car.stats = CAR_TYPES.classic;
  car.vel.set(Math.sin(car.h) * v, Math.cos(car.h) * v);
  for (let t = 0; t < secs; t += 1 / 60) {
    const inp = prog(t, car); if (!inp) break;
    driveCar(car, inp, 1 / 60); feelFollowTrack(car);
    const d = car.dr || {};
    log.push({ t, x: car.pos.x, z: car.pos.z, h: car.h, v: car.vel.length(), dir: d.dir || 0, lv: d.lv || 0, boost: Math.max(0, d.boost || 0), slide: feelSlideDeg(car), lat: feelLateral(car), prog: car.prog });
  }
  return log;
};
window.__drift.track = () => ({ P, TAN, NRM, N, SPACING, ROAD_W });
