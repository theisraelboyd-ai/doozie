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
};
let MAXV = TUNING.feel.topSpeed; // read by the engine sound for pitch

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
  for (let i = 0; i < n; i++) driveTick(car, inp, h);
}

function driveTick(car, inp, dt) {
  const F = TUNING.feel;
  const fx = Math.sin(car.h), fz = Math.cos(car.h);
  const rx = -Math.cos(car.h), rz = Math.sin(car.h);
  let vf = car.vel.x * fx + car.vel.y * fz;
  let vl = car.vel.x * rx + car.vel.y * rz;
  const lat = (car.pos.x - P[car.idx].x) * NRM[car.idx].x + (car.pos.z - P[car.idx].z) * NRM[car.idx].z;
  const onVerge = Math.abs(lat) > ROAD_W;
  const skillMul = car.human ? 1 : SKILL_SPEED[settings.skill], st8 = car.stats || CAR_TYPES.classic;
  const inMud = !onVerge && MUD[car.idx] > 0.5;
  const maxv = (onVerge ? F.vergeTop : inMud ? F.mudTop : F.topSpeed * st8.top) * skillMul * (car.burn > 0 ? 0.65 : 1) * (car.ram > 0 ? 1.3 : 1);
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
        if (bumpCd <= 0) { noise(0.15, Math.min(0.35, -rv / 60), 600); bumpCd = 0.08; }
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
