// ---------- Physics (Feel lane) ----------
// Every driving number lives in TUNING.feel (see src/01b-tuning.js); the Feel Lab panel edits it live.
TUNING.feel = {
  tickHz: 120,          // fixed physics ticks per second, the same on every device
  topSpeed: 34, accel: 26, brake: 45, reverseAccel: 0.6, reverseMax: 12,
  overSpeedPull: 2.5,   // how hard the car is pulled back down when over its top speed
  coastDrag: 0.9, throttleDrag: 0.15,
  vergeTop: 22, mudTop: 17,
  turnRate: 2.7, steerFullSpeed: 7, // steering needs this much speed to reach full rate
  grip: 7.5, oilGrip: 0.12,
  boostKick: 20, boostCooldown: 3,
  spinRate: 9, bumpBounce: 0.85,
  // new tyre and steering model (model 1); model 0 is the original arcade handling
  model: 1,
  tyreGrip: 46,         // most sideways push the tyres can give (m/s²)
  slipPeak: 9,          // slide angle (degrees) where the tyres grip hardest
  slideGrip: 0.7,       // share of that grip left once the car is sliding well past the peak
  slideFalloff: 18,     // how many more degrees it takes to lose most of the extra grip
  steerRampIn: 7,       // how fast the wheel turns in (full lock in 1/this seconds)
  steerReturn: 12,      // how fast it comes back to centre
  steerSoften: 0.35,    // how much less the car turns at top speed (0 = not at all)
  maxSlide: 32,         // slide angle (degrees) where steering can't swing the tail out any further
  // hills
  gravity: 30,          // pulls cars down (and back down hills); also how fast they fall off crests
  slopePull: 1,         // how much hills slow you going up and speed you up coming down (0 = flat feel)
  airSteer: 0.25,       // share of steering left with the wheels off the ground (new model)
};
TUNING_RANGES.feel = {
  tickHz: [60, 240, 60, 'Physics ticks per second'],
  topSpeed: [15, 60, 1, 'Top speed'], accel: [8, 60, 1, 'Acceleration'], brake: [10, 100, 1, 'Brakes'],
  reverseAccel: [0.2, 1.5, 0.05, 'Reverse pick-up'], reverseMax: [4, 25, 1, 'Reverse top speed'],
  overSpeedPull: [0.5, 8, 0.1, 'Pull back to top speed'],
  coastDrag: [0, 3, 0.05, 'Coasting drag'], throttleDrag: [0, 1, 0.01, 'Drag on the gas'],
  vergeTop: [5, 40, 1, 'Top speed on the grass'], mudTop: [5, 40, 1, 'Top speed in mud'],
  turnRate: [1, 6, 0.05, 'Steering rate'], steerFullSpeed: [1, 20, 0.5, 'Speed for full steering'],
  grip: [1, 20, 0.1, 'Grip'], oilGrip: [0, 1, 0.01, 'Grip on oil'],
  boostKick: [0, 40, 1, 'Boost kick'], boostCooldown: [0.5, 8, 0.1, 'Boost recharge (s)'],
  spinRate: [2, 20, 0.5, 'Spin-out rate'], bumpBounce: [0.2, 2, 0.05, 'Bump bounce'],
  model: [0, 1, 1, 'Driving model (0 old, 1 new tyres)'],
  tyreGrip: [8, 90, 1, 'New tyres: grip'], slipPeak: [2, 25, 0.5, 'New tyres: slide angle at peak grip'],
  slideGrip: [0.2, 1, 0.01, 'New tyres: grip left in a slide'], slideFalloff: [2, 60, 1, 'New tyres: how gently grip fades'],
  steerRampIn: [2, 30, 0.5, 'New steering: turn-in speed'], steerReturn: [2, 30, 0.5, 'New steering: return speed'],
  steerSoften: [0, 0.8, 0.01, 'New steering: less turn at top speed'],
  maxSlide: [10, 80, 1, 'New tyres: biggest slide steering can hold'],
  gravity: [10, 60, 1, 'Gravity (hills, crests, jumps)'], slopePull: [0, 4, 0.05, 'Hills slow you / speed you up'],
  airSteer: [0, 1, 0.05, 'Steering in the air'],
};
// Track fun (the short panel, src/33-track-fun.js): plain multipliers on top of the frozen driving
// numbers above, so Quentin can make a track faster, boostier or jumpier without touching the physics.
TUNING.fun = { speed: 1, boost: 1, jumps: 1 };
TUNING_RANGES.fun = {
  speed: [0.6, 1.5, 0.05, 'Speed (× normal)'],
  boost: [0, 2.5, 0.1, 'Boost strength (× normal)'],
  jumps: [0.5, 2.5, 0.1, 'Jump height (× normal)'],
};
let MAXV = TUNING.feel.topSpeed; // read by the engine sound for pitch

// ----- hills -----
// Road height comes from the Tracks lane (groundYAt, GRADE in 03-track.js); flat tracks give 0.
function carGround(car) { return typeof groundYAt === 'function' && HGT.length ? groundYAt(car.pos.x, car.pos.z, car.idx) : 0; }
// how steep the road is in the direction the car points (rise per metre, + = climbing)
function carGrade(car) {
  if (typeof GRADE === 'undefined' || !GRADE.length) return 0;
  const k = car.idx, t = TAN[k];
  return (GRADE[k] || 0) * (Math.sin(car.h) * t.x + Math.cos(car.h) * t.z);
}
// Jumps and crests, once per tick. car.y is the height above the road (0 = wheels on it), the same
// meaning the main loop and weapons use; car.vy is real up/down speed. On the road the car rides the
// surface; where the road drops away faster than gravity can pull the car down (a crest taken fast)
// it flies, and lands later. car.load is how hard the tyres are pressed down: 1 on the flat, less
// over a crest, 0 in the air. car.pitch is the nose angle along the slope.
function carVerticalTick(car, dt) {
  const F = TUNING.feel, g = carGround(car);
  if (car.load == null) car.load = 1;
  let prevG = car.gyTick == null ? g : car.gyTick;
  if (Math.abs(g - prevG) > 2) prevG = g; // teleported (restart, respawn): no launch
  car.gyTick = g;
  const gv = (g - prevG) / dt; // how fast the road under the car rises or falls
  let vy = car.vy || 0, y = car.y || 0;
  const wantPitch = -Math.atan(carGrade(car));
  // (a 1 m/s allowance, so the small kinks between road samples never count as a crest)
  if (y <= 0.05 && vy <= gv + 0.5 && gv >= vy - F.gravity * dt - 1) {
    const acc = (gv - vy) / dt; // the road pushing the car up (dip) or letting it go (crest)
    car.load += (Math.max(0, Math.min(2, 1 + acc / F.gravity)) - car.load) * Math.min(1, dt * 20);
    car.y = 0; car.vy = gv; car.air = false;
    car.pitch = (car.pitch || 0) + (wantPitch - (car.pitch || 0)) * Math.min(1, dt * 15);
    return;
  }
  // in the air: real height is the old road height plus the old jump height
  car.air = true; car.load = 0;
  car.vy = vy - F.gravity * dt;
  car.y = prevG + y + car.vy * dt - g;
  if (car.y <= 0) {
    const hit = gv - car.vy;
    car.y = 0; car.vy = gv; car.air = false; car.load = 1;
    if (car.alive && hit > 4) { sfx('land', car, Math.min(1, hit / 20)); rumble(car, Math.min(1, hit / 25), 0.4, 120); }
  }
}

// The main loop calls this once a frame with the frame's dt. The car keeps its own time bank and
// spends it in fixed ticks, so the same inputs drive the same way at 30, 60 or 144 fps.
// A frame within a quarter tick of a whole number of ticks rounds to it, so the normal wobble of a
// 60 Hz screen (16.4 to 16.9 ms) never turns 2 ticks into 1 then 3.
function driveCar(car, inp, dt) {
  const F = TUNING.feel, h = 1 / F.tickHz;
  MAXV = F.topSpeed;
  car.tBank = (car.tBank || 0) + dt;
  let n = Math.floor(car.tBank / h + 0.25);
  car.tBank -= n * h;
  if (n > 12) { n = 12; car.tBank = 0; } // a long stall (tab hidden) never fast-forwards
  const U = TUNING.fun, was = [F.topSpeed, F.accel, F.vergeTop, F.boostKick, F.gravity];
  // jumps: less gravity in the air means higher, longer jumps for the same launch (hills still pull the same)
  F.topSpeed *= U.speed; F.accel *= U.speed; F.vergeTop *= U.speed; F.boostKick *= U.boost; F.gravity /= U.jumps;
  try {
    for (let i = 0; i < n; i++) { driveTick(car, inp, h); carBodyTick(car, inp, h); } // body lean / air tumble: looks only (09b-body.js)
  } finally { [F.topSpeed, F.accel, F.vergeTop, F.boostKick, F.gravity] = was; }
}

// Tyre grip curve: grip rises with slide angle up to the peak, then fades gently to slideGrip,
// so going past the limit turns into a slide you can hold instead of a snap.
function tyreGripAt(slipDeg) {
  const F = TUNING.feel;
  if (slipDeg <= F.slipPeak) return slipDeg / F.slipPeak;
  return F.slideGrip + (1 - F.slideGrip) * Math.exp(-(slipDeg - F.slipPeak) / F.slideFalloff);
}

function driveTick(car, inp, dt) {
  const F = TUNING.feel;
  carVerticalTick(car, dt);
  // on the start grid during 3, 2, 1 the handbrake is on: hills can't roll the cars back
  if (state === 'countdown') { car.vel.set(0, 0); car.steer = 0; return; }
  // hills: gravity along the slope, only with the wheels on the road
  if (!car.air && F.slopePull) {
    const gr = carGrade(car);
    if (gr) { const a = F.gravity * TUNING.fun.jumps * F.slopePull * gr / Math.sqrt(1 + gr * gr); car.vel.x -= Math.sin(car.h) * a * dt; car.vel.y -= Math.cos(car.h) * a * dt; }
  }
  if (F.model) return driveTickTyres(car, inp, dt);
  const fx = Math.sin(car.h), fz = Math.cos(car.h);
  const rx = -Math.cos(car.h), rz = Math.sin(car.h);
  let vf = car.vel.x * fx + car.vel.y * fz;
  let vl = car.vel.x * rx + car.vel.y * rz;
  const lat = (car.pos.x - P[car.idx].x) * NRM[car.idx].x + (car.pos.z - P[car.idx].z) * NRM[car.idx].z;
  const onVerge = Math.abs(lat) > ROAD_W;
  const skillMul = car.human ? 1 : SKILL_SPEED[settings.skill], st8 = car.stats || CAR_TYPES.classic;
  const inMud = !onVerge && MUD[car.idx] > 0.5;
  const maxv = (onVerge ? F.vergeTop : inMud ? F.mudTop : F.topSpeed * st8.top) * skillMul * (car.burn > 0 ? 0.65 : 1) * (car.ram > 0 ? 1.3 : 1) * (car.jetMul || 1); // jetMul: flamethrower afterburner (18-weapons.js)
  if (inp.thr > 0) vf += F.accel * st8.acc * inp.thr * dt * (vf < maxv ? 1 : 0);
  else if (inp.thr < 0) vf += (vf > 0 ? -F.brake : -F.accel * F.reverseAccel) * -inp.thr * dt;
  if (vf < -F.reverseMax) vf = -F.reverseMax;
  if (vf > maxv) vf -= (vf - maxv) * F.overSpeedPull * dt;
  vf -= vf * (inp.thr === 0 ? F.coastDrag : F.throttleDrag) * dt;
  vl *= Math.exp(-(car.slip > 0 ? F.grip * F.oilGrip : F.grip * st8.grip) * dt); // oil = almost no grip
  const steerScale = Math.max(-1, Math.min(1, vf / F.steerFullSpeed));
  car.h -= inp.st * F.turnRate * st8.turn * steerScale * dt;
  if (car.spin > 0) { car.spin -= dt; car.h += F.spinRate * dt; }
  if (car.boostCd > 0) car.boostCd -= dt;
  if (inp.boost && car.boostCd <= 0) {
    vf += F.boostKick; car.boostCd = F.boostCooldown;
    burst(car.pos.x - fx * 2, 0.8, car.pos.z - fz * 2, 0xff9800, 12, 6, 3, 0.5);
    boostSound(car);
    rumble(car, 0.2, 0.5, 150);
  }
  const nfx = Math.sin(car.h), nfz = Math.cos(car.h), nrx = -Math.cos(car.h), nrz = Math.sin(car.h);
  car.vel.set(nfx * vf + nrx * vl, nfz * vf + nrz * vl);
  car.pos.x += car.vel.x * dt; car.pos.z += car.vel.y * dt;
}

// The new model. Velocity stays in the world when the car turns, so turning the nose makes a slide
// angle, and the tyres pull the velocity round with the grip curve above. Steering ramps in and out
// (car.steer) and turns less at high speed.
function driveTickTyres(car, inp, dt) {
  const F = TUNING.feel;
  const fx = Math.sin(car.h), fz = Math.cos(car.h);
  const rx = -Math.cos(car.h), rz = Math.sin(car.h);
  let vf = car.vel.x * fx + car.vel.y * fz;
  let vl = car.vel.x * rx + car.vel.y * rz;
  const lat = (car.pos.x - P[car.idx].x) * NRM[car.idx].x + (car.pos.z - P[car.idx].z) * NRM[car.idx].z;
  const onVerge = Math.abs(lat) > ROAD_W;
  const skillMul = car.human ? 1 : SKILL_SPEED[settings.skill], st8 = car.stats || CAR_TYPES.classic;
  const inMud = !onVerge && MUD[car.idx] > 0.5;
  const maxv = (onVerge ? F.vergeTop : inMud ? F.mudTop : F.topSpeed * st8.top) * skillMul * (car.burn > 0 ? 0.65 : 1) * (car.ram > 0 ? 1.3 : 1) * (car.jetMul || 1); // jetMul: flamethrower afterburner (18-weapons.js)
  const flying = car.air && car.y > 0.15; // a hop of a few centimetres doesn't count
  const load = flying ? 0 : Math.min(1.3, car.air || car.load == null ? 1 : car.load); // light over crests
  const drive = flying ? 0 : Math.min(1, 0.35 + load * 0.65);
  if (inp.thr > 0) vf += F.accel * st8.acc * inp.thr * dt * (vf < maxv ? 1 : 0) * drive;
  else if (inp.thr < 0) vf += (vf > 0 ? -F.brake : -F.accel * F.reverseAccel) * -inp.thr * dt * drive;
  if (vf < -F.reverseMax) vf = -F.reverseMax;
  if (vf > maxv) vf -= (vf - maxv) * F.overSpeedPull * dt;
  vf -= vf * (inp.thr === 0 ? F.coastDrag : F.throttleDrag) * dt;
  // tyres: push the sideways speed out, up to what the grip curve allows at this slide angle
  const slipDeg = Math.atan2(Math.abs(vl), Math.max(3, Math.abs(vf))) * 180 / Math.PI;
  const push = F.tyreGrip * st8.grip * tyreGripAt(slipDeg) * (car.slip > 0 ? F.oilGrip : 1) * load * dt;
  vl = Math.abs(vl) <= push ? 0 : vl - Math.sign(vl) * push;
  // steering: the wheel ramps towards the stick, faster back to centre than out
  const want = inp.st, cur = car.steer || 0;
  const rate = (Math.abs(want) > Math.abs(cur) && Math.sign(want) === Math.sign(cur || want)) ? F.steerRampIn : F.steerReturn;
  car.steer = cur + Math.max(-rate * dt, Math.min(rate * dt, want - cur));
  const sp = Math.min(1.2, Math.abs(vf) / F.topSpeed);
  const steerScale = Math.max(-1, Math.min(1, vf / F.steerFullSpeed)) * (1 - F.steerSoften * sp * sp);
  if (car.spin > 0) { car.spin -= dt; car.h += F.spinRate * dt; }
  if (car.boostCd > 0) car.boostCd -= dt;
  if (inp.boost && car.boostCd <= 0) {
    vf += F.boostKick; car.boostCd = F.boostCooldown;
    burst(car.pos.x - fx * 2, 0.8, car.pos.z - fz * 2, 0xff9800, 12, 6, 3, 0.5);
    boostSound(car);
    rumble(car, 0.2, 0.5, 150);
  }
  // velocity back into the world using the heading it was measured in, then turn the nose
  car.vel.set(fx * vf + rx * vl, fz * vf + rz * vl);
  let dh = -car.steer * F.turnRate * st8.turn * steerScale * dt * (flying ? F.airSteer : 1);
  // turning the nose further from where the car is going gets weaker as the slide grows, so a
  // slide settles at a holdable angle instead of spinning; steering back the other way is never weakened
  if (vf > 3) {
    const vAng = Math.atan2(car.vel.x, car.vel.y), before = Math.abs(wrapAng(vAng - car.h));
    if (Math.abs(wrapAng(vAng - car.h - dh)) > before) dh *= Math.max(0, 1 - before * 180 / Math.PI / F.maxSlide);
  }
  car.h += dh;
  car.pos.x += car.vel.x * dt; car.pos.z += car.vel.y * dt;
}

function collide() {
  const R = 1.75;
  for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
    const A = cars[a], B = cars[b];
    if (!A.alive || !B.alive || A.falling || B.falling || A.ghostT > 0 || B.ghostT > 0) continue;
    const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, d = Math.hypot(dx, dz);
    if (d >= R * 2 || d === 0) continue;
    const nx = dx / d, nz = dz / d, over = R * 2 - d;
    A.pos.x -= nx * over / 2; A.pos.z -= nz * over / 2; B.pos.x += nx * over / 2; B.pos.z += nz * over / 2;
    const rv = (B.vel.x - A.vel.x) * nx + (B.vel.y - A.vel.y) * nz;
    if (rv < 0) {
      const j = -rv * TUNING.feel.bumpBounce;
      // a ramming car hits much harder and barely slows
      // heavier bodies shove harder and get shoved less
      const mA = (A.stats || CAR_TYPES.classic).mass, mB = (B.stats || CAR_TYPES.classic).mass, ka = 2 * mB / (mA + mB), kb = 2 * mA / (mA + mB);
      const ja = j * ka * (A.ram > 0 ? 0.3 : B.ram > 0 ? 2.6 : 1), jb = j * kb * (B.ram > 0 ? 0.3 : A.ram > 0 ? 2.6 : 1);
      A.vel.x -= nx * ja; A.vel.y -= nz * ja; B.vel.x += nx * jb; B.vel.y += nz * jb;
      if (-rv > 5) flagBump(A, B);
      if (-rv > 6) {
        const rs = Math.min(1, -rv / 25); rumble(A, rs, rs * 0.6, 120); rumble(B, rs, rs * 0.6, 120);
        burst((A.pos.x + B.pos.x) / 2, 1, (A.pos.z + B.pos.z) / 2, 0xffeb3b, Math.min(16, Math.round(-rv)), 8, 5, 0.4);
        sfx('bump', { x: (A.pos.x + B.pos.x) / 2, z: (A.pos.z + B.pos.z) / 2 }, Math.min(1, -rv / 25));
      }
    }
  }
}

function edgeCheck(car, dt) {
  const k = car.idx;
  const lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z;
  const edge = ROAD_W + SH[k];
  if (Math.abs(lat) > edge + 0.6) {
    if (settings.water === 'bouncy') {
      const s = Math.sign(lat), push = Math.abs(lat) - (edge + 0.6);
      car.pos.x -= NRM[k].x * s * push; car.pos.z -= NRM[k].z * s * push;
      const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z;
      if (vn * s > 0) { car.vel.x -= NRM[k].x * vn * 1.6; car.vel.y -= NRM[k].z * vn * 1.6; }
    } else if (curTrack.edge === 'woods') {
      // into the trees: gone with a pop of leaves
      if (car.alive) { car.lost = true; car.mesh.group.visible = car.mesh.shadow.visible = car.mesh.ring.visible = false; knockOut(car, curTrack.fallText || 'got lost'); }
    } else if (!car.falling) {
      car.falling = true; car.vy = 2;
      knockOut(car, curTrack.fallText || 'fell off');
    }
  }
}
