// ---------- Body movement (Feel lane) ----------
// Makes the cars look alive instead of locked to a flat plane. Nothing here changes where a car goes:
// it only works out how the car is drawn, so lap times, AI and the driving test are untouched.
//   Body on springs (car.bRoll / bPitch / bHeave): leans out in corners, dips its nose under braking,
//     squats when you floor it, wobbles after a knock and squashes down on landings.
//   Whole car (car.gPitch / gRoll / gYaw): follows the slope and the side tilt of the ground on the road;
//     in the air it flies free: the nose follows the arc (tips down as it falls), steering banks and
//     twists it, every launch adds a little tumble, and on landing it slaps back down with a bounce.
TUNING.body = {
  on: 1,
  lean: 0.025,        // body lean per m/s² of cornering (radians)
  dive: 0.009,        // nose dip / squat per m/s² of braking / accelerating
  maxLean: 0.22, maxDive: 0.11,
  spring: 150, damp: 8,   // body springs: stiffer = quicker, less damping = more wobble
  knock: 0.04,        // how much a bump from another car or a weapon rocks the body
  landSquash: 0.022,  // how far the body squashes down per m/s of landing speed
  bumps: 0.5,         // road chatter (more on the grass)
  airFollow: 10,       // how strongly the nose follows the flight path in the air
  airTwist: 2.4,      // how fast steering rolls / twists the car in the air
  airTumble: 1,     // random tumble at take-off (bigger at speed)
  landSpring: 220, landDamp: 14, // how the whole car snaps back onto the road
};
TUNING_RANGES.body = {
  on: [0, 1, 1, 'Body movement on'],
  lean: [0, 0.05, 0.001, 'Body lean in corners'], dive: [0, 0.04, 0.001, 'Nose dip / squat'],
  maxLean: [0, 0.4, 0.01, 'Most body lean'], maxDive: [0, 0.3, 0.01, 'Most nose dip'],
  spring: [30, 400, 5, 'Body spring stiffness'], damp: [1, 40, 0.5, 'Body spring damping'],
  knock: [0, 0.2, 0.005, 'Rock from knocks'], landSquash: [0, 0.08, 0.002, 'Landing squash'],
  bumps: [0, 3, 0.05, 'Road chatter'],
  airFollow: [0, 20, 0.5, 'Air: nose follows the arc'], airTwist: [0, 8, 0.1, 'Air: twist from steering'],
  airTumble: [0, 2, 0.05, 'Air: tumble at take-off'],
  landSpring: [40, 600, 10, 'Landing snap-back'], landDamp: [2, 40, 0.5, 'Landing snap-back damping'],
};

function carBodyReset(car) {
  car.bRoll = car.bRollV = car.bPitch = car.bPitchV = car.bHeave = car.bHeaveV = 0;
  car.gRoll = car.gRollV = car.gYaw = car.gYawV = car.gPitchV = 0;
  car.gPitch = car.pitch || 0;
  car.bPrev = null;
}

// how much the ground tilts across the car (radians, + = right side lower)
function carSideTilt(car) {
  if (typeof groundYAt !== 'function' || !HGT.length) return 0;
  const rx = -Math.cos(car.h), rz = Math.sin(car.h), w = 1.1;
  const r = groundYAt(car.pos.x + rx * w, car.pos.z + rz * w, car.idx), l = groundYAt(car.pos.x - rx * w, car.pos.z - rz * w, car.idx);
  return Math.atan((l - r) / (2 * w));
}

// once per physics tick, after the car has moved
function carBodyTick(car, inp, dt) {
  const B = TUNING.body;
  if (car.bRoll == null) carBodyReset(car);
  const p = car.bPrev;
  car.bPrev = { vx: car.vel.x, vz: car.vel.y, x: car.pos.x, z: car.pos.z, air: !!(car.air && car.y > 0.15), vy: car.vy || 0 };
  if (!B.on) { carBodyReset(car); car.bPrev = null; return; }
  if (!p || Math.hypot(car.pos.x - p.x, car.pos.z - p.z) > 3) return; // first tick or teleported (respawn)
  const fx = Math.sin(car.h), fz = Math.cos(car.h), rx = -Math.cos(car.h), rz = Math.sin(car.h);
  const dvx = car.vel.x - p.vx, dvz = car.vel.y - p.vz;
  let dF = dvx * fx + dvz * fz, dR = dvx * rx + dvz * rz; // speed change this tick, forwards / to the right
  const speed = Math.hypot(car.vel.x, car.vel.y), flying = car.bPrev.air;
  // a speed change far bigger than tyres can make is a knock (car, weapon, wall): rock the body
  const kick = Math.hypot(dF, dR);
  if (kick > 2) {
    const roll = Math.max(-3, Math.min(3, -dR * B.knock * 4));
    car.bRollV += roll * 0.6; car.gRollV += roll; // a big side knock tips the whole car up on two wheels for a moment
    car.bPitchV += Math.max(-2, Math.min(2, -dF * B.knock * 2.5));
    car.bHeaveV += kick * B.knock * 0.4;
    dF = dR = 0;
  }
  // body on its springs: lean away from the corner, dip under braking, squat when accelerating
  const aF = dF / dt, aR = dR / dt;
  const lean = flying ? 0 : Math.max(-B.maxLean, Math.min(B.maxLean, -aR * B.lean));
  const dive = flying ? 0 : Math.max(-B.maxDive, Math.min(B.maxDive, -aF * B.dive));
  car.bRollV += ((lean - car.bRoll) * B.spring - car.bRollV * B.damp) * dt; car.bRoll += car.bRollV * dt;
  car.bPitchV += ((dive - car.bPitch) * B.spring - car.bPitchV * B.damp) * dt; car.bPitch += car.bPitchV * dt;
  // road chatter: tiny random bumps, more at speed and on the grass
  if (!flying && B.bumps) {
    const k = car.idx, lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z;
    const rough = B.bumps * Math.min(1, speed / 30) * (Math.abs(lat) > ROAD_W ? 3 : 1);
    car.bHeaveV += (Math.random() - 0.5) * rough * 0.9; car.bRollV += (Math.random() - 0.5) * rough * 0.35;
  }
  // the whole car
  if (flying) {
    if (!p.air) { // just took off: keep the way it was turning, plus a little tumble that grows with speed
      const t = B.airTumble * Math.min(1.5, speed / 30);
      car.gRollV += (Math.random() - 0.5) * t + car.bRollV * 0.5;
      car.gYawV += (Math.random() - 0.5) * t * 0.6;
      car.gPitchV += (Math.random() - 0.3) * t * 0.4;
    }
    const path = -Math.atan2(car.vy || 0, Math.max(6, speed)); // nose along the arc: up on the way up, down on the way down
    car.gPitchV += ((path - car.gPitch) * B.airFollow - car.gPitchV * 2.5) * dt;
    const st = (car.steer != null ? car.steer : inp.st) || 0;
    car.gRollV += (st * B.airTwist - car.gRoll * 1.5 - car.gRollV * 0.8) * dt;
    car.gYawV += (-st * B.airTwist * 0.4 - car.gYaw * 2 - car.gYawV * 1.2) * dt;
  } else {
    if (p.air) { // landed: squash the springs and slap the nose and side down
      const hit = Math.max(0, (car.vy || 0) - p.vy);
      car.bHeaveV -= hit * B.landSquash * 25;
      car.bPitchV += (car.gPitch - (car.pitch || 0)) * 4; car.bRollV += car.gRoll * 4;
    }
    const tilt = carSideTilt(car);
    car.gPitchV += (((car.pitch || 0) - car.gPitch) * B.landSpring - car.gPitchV * B.landDamp) * dt;
    car.gRollV += ((tilt - car.gRoll) * B.landSpring - car.gRollV * B.landDamp) * dt;
    car.gYawV += ((0 - car.gYaw) * B.landSpring - car.gYawV * B.landDamp) * dt;
  }
  car.gPitch += car.gPitchV * dt; car.gRoll += car.gRollV * dt; car.gYaw += car.gYawV * dt;
  car.gRoll = Math.max(-1.2, Math.min(1.2, car.gRoll)); car.gYaw = Math.max(-0.6, Math.min(0.6, car.gYaw));
  car.gPitch = Math.max(-1.1, Math.min(1.1, car.gPitch));
  car.bHeaveV += (-car.bHeave * B.spring - car.bHeaveV * B.damp) * dt; car.bHeave += car.bHeaveV * dt;
  car.bHeave = Math.max(-0.35, Math.min(0.25, car.bHeave));
  car.bRoll = Math.max(-0.22, Math.min(0.22, car.bRoll)); car.bPitch = Math.max(-0.25, Math.min(0.25, car.bPitch));
}

// the main loop calls this when it places the car mesh (not while it falls off the world)
function carBodyPose(c) {
  const g = c.mesh.group, body = g.userData.body;
  if (!TUNING.body.on || c.bRoll == null) {
    g.rotation.x = c.pitch || 0;
    if (body) { body.rotation.set(0, 0, 0); body.position.y = body.userData.pivot; }
    return;
  }
  g.rotation.y = c.h + c.gYaw; g.rotation.x = c.gPitch; g.rotation.z = c.gRoll;
  if (body) { body.rotation.x = c.bPitch; body.rotation.z = c.bRoll; body.position.y = body.userData.pivot + c.bHeave; }
  const fr = g.userData.front;
  if (fr) { const a = -(c.steer != null ? c.steer : 0) * 0.45; for (const w of fr) w.rotation.y = a; }
}
