// ---------- Camera ----------
// Styles (settings.cam), flip between them mid-race with C, clicking in the right stick on a pad,
// or the little camera button on screen:
//  director – picks the shot from the road: low and looking up a climb, high over a crest
//             so you see the drop, craning overhead round hairpins, swinging out to the
//             side on straights. Blends between them, never cuts.
//  chase    – low behind the pack, looking up hills and down drops
//  sweep    – out to the side of the road, so climbs and drops show in profile
//  high     – the old cinematic camera: high, swings to face the road
//  classic  – fixed direction, straight down-ish
// Whatever the shot, the framing maths keeps every car on screen (knock-outs are by screen).
TUNING.camera = {
  followSpring: 3.2,     // how quickly the camera slides after the pack
  focusSpring: 2.2,      // same, when it locks on one car (winner, knockouts)
  zoomSpring: 2.4,       // how quickly it zooms in as the pack bunches up
  zoomOutSpring: 7,      // how quickly it pulls out when cars spread (keeps them on screen)
  fovSpring: 2,          // how quickly the lens widens / narrows
  turnSpring: 1.8,       // how eagerly it swings round to face the road
  turnMax: 1.1,          // fastest swing, radians per second
  angleSpring: 0.9,      // how quickly it moves to a new angle (side / behind / overhead)
  tiltSpring: 1.2,       // how quickly it tilts up and down
  lookAhead: 45,         // metres of road ahead it turns to face
  lookAheadNear: 10,     // ...starting this far ahead of the leader
  leaderPull: 0.35,      // 0 = centre of the pack, 1 = right on the leader
  lean: 0.35,            // shifts the view ahead of the leader, per m/s of speed
  leanMax: 12,           // ...up to this many metres
  zoomMin: 40,           // closest it gets
  zoomMax: 95,           // furthest it gets
  zoomMargin: 8,         // extra room around the pack
  leadRoom: 28,          // metres of road ahead of the leader that always stay on screen
  frame: 0.72,           // how much of the screen the pack may use (1 = right to the edges)
  // Hills
  groundSpring: 2.0,     // how quickly the aim rises and falls with the road
  hillAhead: 25,         // metres ahead it checks the road height...
  hillBlend: 0.4,        // ...and how much it aims towards that height
  hillScan: 40,          // metres ahead it reads for climbs and drops
  clearance: 7,          // never closer than this many metres above the road under it
  liftSpring: 4,         // how quickly it lifts clear of a hill behind it
  // Chase
  chasePitch: 0.42,      // tilt down from level (radians; 0.42 is about 24 degrees)
  chaseClimbLook: 0.22,  // tilts this much more level (looks up) on a climb
  chaseDropLook: 0.35,   // tilts this much further down over a drop
  chaseSwing: 0.3,       // swings out to the side of bends by this angle
  chaseFov: 58,          // lens width
  // Sweep (side on)
  sweepAngle: 1.15,      // how far round to the side (radians; 1.57 = fully side on)
  sweepPitch: 0.5,
  sweepFov: 50,
  // Director
  dirBasePitch: 0.36,    // tilt on a flat straight (low and fast)
  dirClimbPitch: 0.18,   // tilt on a climb (near the ground, looking up the hill)
  dirDropPitch: 1.15,    // tilt at a crest / drop (up high, showing the fall)
  dirHairpinPitch: 0.95, // tilt round hairpins
  dirSide: 1.2,          // how far out to the side on straights
  dirOrbit: 0.9,         // how far it swings round on hairpins (1.57 = side on)
  dirDrift: 0.15,        // wander so the shot is never still
  dirFov: 56,
  dirAngleSpring: 1.5,   // how fast it whips to a new angle
  dirTiltSpring: 1.8,    // how fast it dives and climbs
  dirBeat: 7,            // seconds between crossing over to the other side on straights (0 = never)
  dirZoomMin: 26,        // how close it punches in on a tight pack
  dirFrame: 0.8,         // screen the pack may fill
  dirSpeedFov: 13,       // lens rush at full speed, degrees
  jumpLow: 0.22,         // drops this much lower when cars take off (cars against the sky)
  jumpFov: 8,            // ...and widens the lens this much
  landShake: 1.1,        // shake on a hard landing, metres
  shakeFade: 5,          // how quickly shake dies away
  // High (the old cinematic)
  tiltStraight: 0.8,     // tilt on straights
  tiltBend: 0.24,        // extra tilt when a bend is coming
  speedDip: 0.08,        // drops lower at full speed on straights
  slopeTilt: 1.6,        // extra tilt per unit of slope ahead
  slopeTiltMax: 0.28,
  speedFov: 7,           // lens widening at full speed, degrees (all styles)
  // Helicopter feel
  bank: 0.18,            // leans into turns like a helicopter (radians of roll per rad/s of swing)
  bankMax: 0.12,         // ...never more than this (keeps the picture readable)
  sway: 0.6,             // gentle hover wobble, metres
};
TUNING_RANGES.camera = {
  followSpring: [0.5, 10, 0.1, 'Follow speed'],
  focusSpring: [0.5, 10, 0.1, 'Follow speed on one car'],
  zoomSpring: [0.3, 8, 0.1, 'Zoom-in speed'],
  zoomOutSpring: [0.5, 15, 0.1, 'Zoom-out speed'],
  fovSpring: [0.3, 8, 0.1, 'Lens change speed'],
  turnSpring: [0.2, 6, 0.1, 'Swing eagerness'],
  turnMax: [0.1, 3, 0.05, 'Fastest swing'],
  angleSpring: [0.1, 4, 0.05, 'Angle change speed'],
  tiltSpring: [0.2, 5, 0.1, 'Tilt speed'],
  lookAhead: [10, 120, 1, 'Look-ahead distance'],
  lookAheadNear: [0, 40, 1, 'Look-ahead starts at'],
  leaderPull: [0, 1, 0.05, 'Pull towards leader'],
  lean: [0, 1, 0.01, 'Lean ahead with speed'],
  leanMax: [0, 30, 1, 'Most lean ahead'],
  zoomMin: [10, 70, 1, 'Closest zoom'],
  zoomMax: [50, 160, 1, 'Furthest zoom'],
  zoomMargin: [0, 40, 1, 'Room around the pack'],
  leadRoom: [0, 80, 1, 'Road kept in view ahead of the leader'],
  frame: [0.4, 0.95, 0.01, 'Screen the pack may fill'],
  groundSpring: [0.3, 8, 0.1, 'Hill follow speed'],
  hillAhead: [0, 80, 1, 'Hill look-ahead'],
  hillBlend: [0, 1, 0.05, 'Aim towards hill ahead'],
  hillScan: [10, 100, 1, 'Reads climbs this far ahead'],
  clearance: [0, 30, 1, 'Height above hills behind'],
  liftSpring: [0.5, 10, 0.1, 'Lift speed over hills'],
  chasePitch: [0.1, 1.2, 0.01, 'Chase: tilt'],
  chaseClimbLook: [0, 0.6, 0.01, 'Chase: look up climbs'],
  chaseDropLook: [0, 0.8, 0.01, 'Chase: look down drops'],
  chaseSwing: [0, 1.2, 0.01, 'Chase: swing out on bends'],
  chaseFov: [35, 85, 1, 'Chase: lens width'],
  sweepAngle: [0, 1.57, 0.01, 'Sweep: angle round to the side'],
  sweepPitch: [0.1, 1.2, 0.01, 'Sweep: tilt'],
  sweepFov: [35, 85, 1, 'Sweep: lens width'],
  dirBasePitch: [0.1, 1.3, 0.01, 'Director: tilt on straights'],
  dirClimbPitch: [0.1, 1.3, 0.01, 'Director: tilt on climbs'],
  dirDropPitch: [0.1, 1.4, 0.01, 'Director: tilt over drops'],
  dirHairpinPitch: [0.1, 1.4, 0.01, 'Director: tilt round hairpins'],
  dirSide: [0, 1.57, 0.01, 'Director: side angle on straights'],
  dirOrbit: [0, 1.57, 0.01, 'Director: circle round hairpins'],
  dirDrift: [0, 0.4, 0.01, 'Director: wander'],
  dirFov: [35, 85, 1, 'Director: lens width'],
  dirAngleSpring: [0.1, 5, 0.05, 'Director: whip speed'],
  dirTiltSpring: [0.2, 6, 0.1, 'Director: dive speed'],
  dirBeat: [0, 30, 0.5, 'Director: cross over every (s)'],
  dirZoomMin: [10, 60, 1, 'Director: closest punch-in'],
  dirFrame: [0.4, 0.95, 0.01, 'Director: screen the pack may fill'],
  dirSpeedFov: [0, 25, 0.5, 'Director: lens rush at speed'],
  jumpLow: [0, 0.6, 0.01, 'Jumps: drop low'],
  jumpFov: [0, 20, 0.5, 'Jumps: lens widen'],
  landShake: [0, 4, 0.05, 'Landing shake'],
  shakeFade: [0.5, 15, 0.1, 'Shake fade speed'],
  tiltStraight: [0.5, 1.3, 0.01, 'High: tilt on straights'],
  tiltBend: [0, 0.6, 0.01, 'High: extra tilt for bends'],
  speedDip: [0, 0.3, 0.01, 'High: dip at full speed'],
  slopeTilt: [0, 5, 0.1, 'High: tilt for slopes'],
  slopeTiltMax: [0, 0.6, 0.01, 'High: most tilt for slopes'],
  speedFov: [0, 20, 0.5, 'Lens widening at speed'],
  bank: [0, 0.5, 0.01, 'Helicopter: lean into turns'],
  bankMax: [0, 0.2, 0.005, 'Helicopter: most lean'],
  sway: [0, 3, 0.1, 'Helicopter: hover wobble'],
};
const CT = TUNING.camera;
const tmpV = new T.Vector3();
let camYaw = Math.PI, camPitch = CAM_PITCH, camSwing = 0, camFov = 50, camLift = 0;
let camShake = 0, camAir = 0, camBeatT = 0, camRoll = 0, camYawRate = 0, camRoadYaw = Math.PI, camYawOff = 0, camSide = 1, camT = 0, camOcc = 0, camPrevYaw = Math.PI;
const camF = new T.Vector3(), camR = new T.Vector3(), camU = new T.Vector3();

// Road height at a centre-line sample (0 on flat tracks). Tracks put height in P[i].y.
function camGroundY(i) { return P[((Math.round(i) % N) + N) % N].y || 0; }

function trackYaw(i) { const t = TAN[((i % N) + N) % N]; return Math.atan2(t.x, t.z); }
// average road direction between two track indices (smooths out kinks)
function roadYaw(from, to) {
  let x = 0, z = 0;
  for (let k = from; k <= to; k += 4) { const t = TAN[((k % N) + N) % N]; x += t.x; z += t.z; }
  return Math.atan2(x, z);
}
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// What the road is doing around the leader: 0..1 amounts for climb, drop, bend
function readRoad(i) {
  const scan = Math.max(2, Math.round(CT.hillScan / SPACING)), ahead = Math.max(2, Math.round(CT.lookAhead / SPACING));
  const h0 = camGroundY(i), hA = camGroundY(i + scan), hB = camGroundY(i - Math.round(scan / 2));
  const slope = (hA - h0) / CT.hillScan;           // + climbing ahead, - dropping ahead
  let turn = wrapAng(trackYaw(i + ahead) - trackYaw(i));
  const bendAhead = Math.abs(turn);
  return {
    climb: Math.min(1, Math.max(0, slope) / 0.15),
    drop: Math.min(1, Math.max(0, -slope) / 0.15),
    crest: Math.min(1, Math.max(0, (h0 - hB) / (CT.hillScan / 2)) / 0.12) * Math.min(1, Math.max(0, -slope) / 0.08),
    bend: Math.min(1, bendAhead / 1.2), hairpin: Math.min(1, Math.max(0, bendAhead - 1.2) / 1.2),
    turnDir: Math.sign(turn) || 1, slope,
  };
}

// The shot each style wants: angle round from behind (yawOff), tilt (pitch), lens (fov)
function wantShot(style, rd, speedK, dt) {
  // which side to swing out to: the outside of the next bend, with some stickiness
  if (rd.bend > 0.25 && Math.sign(-rd.turnDir) !== camSide) { camSide = -rd.turnDir; camBeatT = 0; }
  else if (style === 'director' && CT.dirBeat > 0 && rd.bend < 0.15 && (camBeatT += dt) > CT.dirBeat) { camSide = -camSide; camBeatT = 0; }
  const s = { yawOff: 0, pitch: 0.85, fov: 50 };
  if (style === 'chase') {
    s.pitch = CT.chasePitch - rd.climb * CT.chaseClimbLook + Math.max(rd.drop, rd.crest) * CT.chaseDropLook + rd.hairpin * 0.25;
    s.yawOff = camSide * rd.bend * CT.chaseSwing;
    s.fov = CT.chaseFov;
  } else if (style === 'sweep') {
    s.pitch = CT.sweepPitch + rd.hairpin * 0.3;
    s.yawOff = camSide * CT.sweepAngle * (1 - rd.hairpin * 0.5);
    s.fov = CT.sweepFov;
  } else if (style === 'director') {
    const climb = rd.climb * (1 - rd.hairpin), drop = Math.max(rd.drop, rd.crest) * (1 - rd.hairpin);
    const flat = Math.max(0, 1 - climb - drop - rd.hairpin);
    s.pitch = flat * CT.dirBasePitch + climb * CT.dirClimbPitch + drop * CT.dirDropPitch + rd.hairpin * CT.dirHairpinPitch;
    // straights: out to the side; climbs: low behind; drops: behind and high; hairpins: circle round
    s.yawOff = camSide * (flat * CT.dirSide + rd.hairpin * CT.dirOrbit + climb * 0.25);
    s.yawOff += Math.sin(camT * 0.23) * CT.dirDrift;
    s.pitch += Math.sin(camT * 0.17 + 1) * CT.dirDrift * 0.5;
    s.fov = CT.dirFov - drop * 4 + climb * 6;
    // cars in the air: drop low so they fly against the sky
    s.pitch -= camAir * CT.jumpLow; s.fov += camAir * CT.jumpFov;
    s.fov += speedK * (CT.dirSpeedFov - CT.speedFov);
  } else { // high (and calm, from older saves)
    const slopeK = Math.min(CT.slopeTiltMax, Math.abs(rd.slope) * CT.slopeTilt);
    s.pitch = CT.tiltStraight + rd.bend * CT.tiltBend - speedK * (1 - rd.bend) * CT.speedDip + slopeK;
    s.fov = 50;
  }
  s.fov += speedK * CT.speedFov;
  s.pitch = Math.max(0.12, Math.min(1.45, s.pitch + camOcc));
  return s;
}

function steerCamera(dt, leadIdx, leadSpeed) {
  const style = settings.cam;
  camT += dt;
  if (style === 'classic') { camYaw = Math.PI; camPitch = CAM_PITCH; camSwing = 0; return 0; }
  // something else moved the camera (new round, Feel Lab): start from there
  if (Math.abs(wrapAng(camYaw - camPrevYaw)) > 0.5) { camRoadYaw = camYaw; camYawOff = 0; camPrevYaw = camYaw; }
  const speedK = Math.min(1, leadSpeed / 34);
  const ahead = Math.max(1, Math.round(CT.lookAhead / SPACING));
  const want = roadYaw(leadIdx + Math.min(ahead, Math.round(CT.lookAheadNear / SPACING)), leadIdx + ahead);
  let step = wrapAng(want - camRoadYaw) * ease(CT.turnSpring, dt);
  step = Math.max(-CT.turnMax * dt, Math.min(CT.turnMax * dt, step));
  camRoadYaw = wrapAng(camRoadYaw + step);
  const shot = wantShot(style, readRoad(leadIdx), speedK, dt);
  const dir = style === 'director';
  camYawOff += wrapAng(shot.yawOff - camYawOff) * ease(dir ? CT.dirAngleSpring : CT.angleSpring, dt);
  camPitch += (shot.pitch - camPitch) * ease(dir ? CT.dirTiltSpring : CT.tiltSpring, dt);
  camYaw = wrapAng(camRoadYaw + camYawOff);
  const rate = wrapAng(camYaw - camPrevYaw) / Math.max(dt, 1e-4); camPrevYaw = camYaw;
  camSwing = Math.abs(rate); camYawRate += (rate - camYawRate) * ease(3, dt);
  return shot.fov;
}

// camera axes for a yaw / pitch (forward = view direction)
function camAxes() {
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch), sy = Math.sin(camYaw), cy = Math.cos(camYaw);
  camF.set(sy * cp, -sp, cy * cp); camR.set(cy, 0, -sy); camU.crossVectors(camR, camF);
}
// how far back the camera must sit so every point fits inside the frame
function frameDistance(pts, tgt) {
  camAxes();
  const tv = Math.tan((camFov * Math.PI / 180) / 2) * (settings.cam === 'director' ? CT.dirFrame : CT.frame), th = tv * camera.aspect;
  let need = 0;
  for (const p of pts) {
    tmpV.subVectors(p, tgt);
    const f = tmpV.dot(camF), r = Math.abs(tmpV.dot(camR)), u = Math.abs(tmpV.dot(camU));
    need = Math.max(need, f + r / th, f + u / tv);
  }
  return need;
}
function placeCamera(dist, dt) {
  camAxes();
  const x = camTarget.x - camF.x * dist, z = camTarget.z - camF.z * dist, y = camTarget.y - camF.y * dist;
  // a hill under or behind the camera -> lift clear of it
  const near = nearestOnTrack(x, z);
  const need = near.d < ROAD_W + SHOULDER + 20 ? Math.max(0, camGroundY(near.i) + CT.clearance - y) : 0;
  camLift += (need - camLift) * ease(CT.liftSpring, dt);
  // helicopter: a slow hover wobble, and a lean into the swing (not on Classic)
  const heli = settings.cam !== 'classic' && settings.cam !== 'high';
  const sw = heli ? CT.sway : 0, sh = camShake;
  camShake *= Math.exp(-CT.shakeFade * dt);
  camera.position.set(x + Math.sin(camT * 0.9) * sw + Math.sin(camT * 41) * sh, y + camLift + Math.sin(camT * 1.3 + 2) * sw * 0.5 + Math.sin(camT * 53 + 1) * sh, z + Math.sin(camT * 0.7 + 4) * sw + Math.sin(camT * 37 + 2) * sh);
  camera.lookAt(camTarget);
  const wantRoll = heli ? Math.max(-CT.bankMax, Math.min(CT.bankMax, -camYawRate * CT.bank)) : 0;
  camRoll += (wantRoll - camRoll) * ease(2, dt);
  if (camRoll) camera.rotateZ(camRoll);
  // a hill between the camera and the cars -> tilt up over it (low styles only)
  let blocked = 0;
  for (let k = 1; k <= 4; k++) {
    tmpV.copy(camera.position).lerp(camTarget, k / 5);
    const n = nearestOnTrack(tmpV.x, tmpV.z);
    if (n.d < ROAD_W + SHOULDER + 4 && camGroundY(n.i) + 1.5 > tmpV.y) blocked = 1;
  }
  camOcc += ((blocked ? 0.35 : 0) - camOcc) * ease(blocked ? 3 : 0.8, dt);
}
function setFov(f, dt) {
  camFov += (f - camFov) * ease(CT.fovSpring, dt);
  if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
}

const camPts = []; let camLeadP = null;
function updateCamera(dt) {
  camInputTick();
  let want = new T.Vector3(), dist, wantY = camTarget.y, fov = 50;
  const alive = activeCars().filter(c => c.alive && !c.falling);
  if (camFocus) {
    // slow orbit round the car in focus (winner, knock-outs)
    want.copy(camFocus.pos); dist = state === 'matchEnd' ? 20 : 24; wantY = camGroundY(camFocus.idx);
    camT += dt;
    if (settings.cam !== 'classic') { camYaw = wrapAng(camYaw + dt * 0.35); camPitch += (0.6 - camPitch) * ease(1, dt); }
    camRoadYaw = camYaw; camYawOff = 0; camPrevYaw = camYaw;
    camSwing = 0; fov = 48;
  } else if (alive.length) {
    const lead = alive.reduce((a, b) => (b.prog > a.prog ? b : a));
    // race moments: cars in the air, hard landings
    let air = 0;
    for (const c of alive) {
      if (c.air && (c.y || 0) > 0.6) air = 1;
      if (c._camAir && !c.air && settings.cam !== 'classic') camShake = Math.max(camShake, Math.min(1, Math.abs(c._camVy || 0) / 14) * CT.landShake);
      c._camAir = c.air; c._camVy = c.vy;
    }
    camAir += (air - camAir) * ease(air ? 3 : 1.2, dt);
    const leadSpeed = lead.vel.length();
    fov = steerCamera(dt, lead.idx, leadSpeed) || 50;
    // aim: centre of the pack, pulled towards the leader, leaning along the road ahead
    const fx = Math.sin(camRoadYaw), fz = Math.cos(camRoadYaw);
    let cx = 0, cz = 0; for (const c of alive) { cx += c.pos.x; cz += c.pos.z; } cx /= alive.length; cz /= alive.length;
    let tx = cx * (1 - CT.leaderPull) + lead.pos.x * CT.leaderPull, tz = cz * (1 - CT.leaderPull) + lead.pos.z * CT.leaderPull;
    if (settings.cam === 'classic') {
      tx += Math.max(-12, Math.min(12, lead.vel.x * 0.4)); tz += Math.max(-12, Math.min(12, lead.vel.y * 0.4));
    } else {
      const lean = Math.min(CT.leanMax, leadSpeed * CT.lean); tx += fx * lean; tz += fz * lean;
    }
    let gy = 0; for (const c of alive) gy += camGroundY(c.idx); gy /= alive.length;
    gy = gy * (1 - CT.leaderPull) + camGroundY(lead.idx) * CT.leaderPull;
    wantY = gy + (camGroundY(lead.idx + CT.hillAhead / SPACING) - gy) * CT.hillBlend;
    want.set(tx, wantY, tz);
    // pull back until every car (at its real height) fits the frame
    camPts.length = 0;
    for (const c of alive) { const p = (c._camP = c._camP || new T.Vector3()); p.set(c.pos.x, (c.gy || 0) + (c.y || 0) + 0.6, c.pos.z); camPts.push(p); }
    // measured from where the camera is aiming now (it lags the pack), so the framing is never late
    // the leader must always see what's coming: keep the road ahead of them in frame too
    if (settings.cam !== 'classic' && CT.leadRoom > 0) {
      const ai = Math.round(lead.idx + CT.leadRoom / SPACING), ap = P[((ai % N) + N) % N];
      const p = (camLeadP = camLeadP || new T.Vector3()); p.set(ap.x, (ap.y || 0) + 0.6, ap.z); camPts.push(p);
    }
    const aim = tmpV.clone().copy(camTarget);
    dist = Math.max(settings.cam === 'director' ? CT.dirZoomMin : CT.zoomMin, Math.min(CT.zoomMax, frameDistance(camPts, aim) + CT.zoomMargin));
  } else { want.copy(camTarget); dist = camDist; }
  const k = ease(camFocus ? CT.focusSpring : CT.followSpring, dt);
  const y0 = camTarget.y;
  camTarget.lerp(want, k);
  camTarget.y = y0 + (wantY - y0) * ease(CT.groundSpring, dt);
  // pull out fast (never lose a car), settle back in slowly
  camDist += (dist - camDist) * ease(dist > camDist ? CT.zoomOutSpring : CT.zoomSpring, dt);
  setFov(fov, dt);
  placeCamera(camDist, dt);
}

// Title-screen fly-over: drift along the track with the chosen camera style
function updateMenuCamera(dt, k) {
  camInputTick();
  camTarget.lerp(P[k], ease(1.2, dt));
  camDist += (55 - camDist) * ease(1.2, dt);
  let fov = 50;
  if (settings.cam === 'classic') { camYaw = Math.PI; camPitch = CAM_PITCH; }
  else fov = steerCamera(dt, k, 20) || 50;
  setFov(fov, dt);
  placeCamera(camDist, dt);
}

// ---------- Switching camera style mid-race ----------
// C on the keyboard, right-stick click (button 11) on any pad, or the on-screen camera button (dev builds).
let camPadWas = false, camBtn = null;
function camCycle() {
  if (typeof cycleCam === 'function') cycleCam();
  else settings.cam = CAM_STYLES[(CAM_STYLES.indexOf(settings.cam) + 1) % CAM_STYLES.length];
  if (typeof toast === 'function') toast(`Camera: <b>${CAM_NAMES[settings.cam] || settings.cam}</b>`);
  if (camBtn) camBtn.textContent = '🎥 ' + (CAM_NAMES[settings.cam] || settings.cam);
}
function camInputTick() {
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  let down = false;
  for (const p of ps || []) if (p && p.connected && p.buttons[11] && p.buttons[11].pressed) down = true;
  if (down && !camPadWas && state !== 'lab') camCycle(); // in the Feel Lab the stick clicks restart the lap
  camPadWas = down;
  if (!camBtn && typeof IS_DEV !== 'undefined' && IS_DEV) {
    camBtn = document.createElement('button');
    camBtn.id = 'camStyleBtn';
    camBtn.textContent = '🎥 ' + (CAM_NAMES[settings.cam] || settings.cam);
    camBtn.style.cssText = 'position:fixed;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;font:700 14px system-ui,sans-serif;color:#fff;background:rgba(10,20,40,.7);border:2px solid rgba(255,255,255,.5);border-radius:18px;padding:6px 14px;touch-action:manipulation';
    camBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); camCycle(); });
    document.body.appendChild(camBtn);
  }
  if (camBtn) { const t = '🎥 ' + (CAM_NAMES[settings.cam] || settings.cam); if (camBtn.textContent !== t) camBtn.textContent = t; }
}
