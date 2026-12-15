// ---------- Camera ----------
// Three styles (settings.cam):
//  cinematic – swings round to face the road ahead of the leader, dips low on straights,
//              rises on bends and widens the lens at speed (the Mashed feel)
//  calm      – same idea, but turns slowly and keeps a steady height
//  classic   – fixed direction, like the first preview
// Every number that sets how the camera moves lives in TUNING.camera (read live each frame,
// so the Feel Lab / dev menu can change them mid-race). Springs: higher = snappier.
TUNING.camera = {
  followSpring: 3.2,     // how quickly the camera slides after the pack
  focusSpring: 2.2,      // same, when it locks on one car (winner, knockouts)
  zoomSpring: 2.4,       // how quickly it zooms in and out as the pack spreads
  fovSpring: 2,          // how quickly the lens widens / narrows
  turnSpring: 1.8,       // cinematic: how eagerly it swings round to face the road
  turnMax: 1.1,          // cinematic: fastest swing, radians per second
  calmTurnSpring: 1.0,   // calm style: same two, gentler
  calmTurnMax: 0.45,
  tiltSpring: 1.2,       // how quickly it rises / dips for bends and straights
  lookAhead: 45,         // metres of road ahead it turns to face
  lookAheadNear: 10,     // ...starting this far ahead of the leader
  leaderPull: 0.35,      // 0 = centre of the pack, 1 = right on the leader
  lean: 0.35,            // shifts the view ahead of the leader, per m/s of speed
  leanMax: 12,           // ...up to this many metres
  zoomMin: 40,           // closest it gets
  zoomMargin: 14,        // extra room around the pack
  tiltStraight: 0.8,     // cinematic tilt on straights (radians; lower = more dramatic)
  tiltBend: 0.24,        // extra tilt when a bend is coming
  speedFov: 7,           // cinematic lens widening at full speed, degrees
  // Height (hills): the camera aims at the road's own height, not sea level
  groundSpring: 2.0,     // how quickly the aim rises and falls with the road
  hillAhead: 25,         // metres ahead it checks the road height...
  hillBlend: 0.4,        // ...and how much it aims towards that height (0 = under the cars)
  slopeTilt: 1.6,        // extra tilt per unit of slope ahead (sees over crests, down drops)
  slopeTiltMax: 0.28,    // ...capped at this many radians
  speedDip: 0.08,        // cinematic: drops lower at full speed on straights (radians)
  clearance: 9,          // never closer than this many metres above the road under it
  liftSpring: 4,         // how quickly it lifts clear of a hill behind it
};
TUNING_RANGES.camera = {
  followSpring: [0.5, 10, 0.1, 'Follow speed'],
  focusSpring: [0.5, 10, 0.1, 'Follow speed on one car'],
  zoomSpring: [0.3, 8, 0.1, 'Zoom speed'],
  fovSpring: [0.3, 8, 0.1, 'Lens change speed'],
  turnSpring: [0.2, 6, 0.1, 'Swing eagerness'],
  turnMax: [0.1, 3, 0.05, 'Fastest swing'],
  calmTurnSpring: [0.2, 6, 0.1, 'Calm: swing eagerness'],
  calmTurnMax: [0.1, 3, 0.05, 'Calm: fastest swing'],
  tiltSpring: [0.2, 5, 0.1, 'Tilt speed'],
  lookAhead: [10, 120, 1, 'Look-ahead distance'],
  lookAheadNear: [0, 40, 1, 'Look-ahead starts at'],
  leaderPull: [0, 1, 0.05, 'Pull towards leader'],
  lean: [0, 1, 0.01, 'Lean ahead with speed'],
  leanMax: [0, 30, 1, 'Most lean ahead'],
  zoomMin: [20, 70, 1, 'Closest zoom'],
  zoomMargin: [0, 40, 1, 'Room around the pack'],
  tiltStraight: [0.5, 1.3, 0.01, 'Tilt on straights'],
  tiltBend: [0, 0.6, 0.01, 'Extra tilt for bends'],
  speedFov: [0, 20, 0.5, 'Lens widening at speed'],
  groundSpring: [0.3, 8, 0.1, 'Hill follow speed'],
  hillAhead: [0, 80, 1, 'Hill look-ahead'],
  hillBlend: [0, 1, 0.05, 'Aim towards hill ahead'],
  slopeTilt: [0, 5, 0.1, 'Tilt for slopes'],
  slopeTiltMax: [0, 0.6, 0.01, 'Most tilt for slopes'],
  speedDip: [0, 0.3, 0.01, 'Dip at full speed'],
  clearance: [0, 30, 1, 'Height above hills behind'],
  liftSpring: [0.5, 10, 0.1, 'Lift speed over hills'],
};
const CT = TUNING.camera;
const tmpV = new T.Vector3();
let camYaw = Math.PI, camPitch = CAM_PITCH, camSwing = 0, camFov = 50, camLift = 0;

// Road height at a centre-line sample (0 on flat tracks). Tracks put height in P[i].y.
function camGroundY(i) { return P[((Math.round(i) % N) + N) % N].y || 0; }

function trackYaw(i) { const t = TAN[((i % N) + N) % N]; return Math.atan2(t.x, t.z); }
// average road direction between two track indices (smooths out kinks)
function roadYaw(from, to) {
  let x = 0, z = 0;
  for (let k = from; k <= to; k += 4) { const t = TAN[((k % N) + N) % N]; x += t.x; z += t.z; }
  return Math.atan2(x, z);
}
function steerCamera(dt, leadIdx, leadSpeed) {
  const style = settings.cam;
  if (style === 'classic') { camYaw = Math.PI; camPitch = CAM_PITCH; camSwing = 0; return 0; }
  const speedK = Math.min(1, leadSpeed / 34);
  const ahead = Math.max(1, Math.round(CT.lookAhead / SPACING));
  const want = roadYaw(leadIdx + Math.min(ahead, Math.round(CT.lookAheadNear / SPACING)), leadIdx + ahead);
  const delta = wrapAng(want - camYaw);
  const maxRate = style === 'calm' ? CT.calmTurnMax : CT.turnMax;
  let step = delta * (1 - Math.exp(-(style === 'calm' ? CT.calmTurnSpring : CT.turnSpring) * dt));
  step = Math.max(-maxRate * dt, Math.min(maxRate * dt, step));
  camYaw = wrapAng(camYaw + step);
  camSwing = Math.abs(step) / Math.max(dt, 1e-4);
  // bends ahead -> rise up and look down more; straights -> lower, more dramatic
  const bend = Math.abs(wrapAng(trackYaw(leadIdx + ahead) - trackYaw(leadIdx)));
  const bendK = Math.min(1, bend / 1.2);
  // road climbing or dropping ahead -> look down more, so a crest never hides the cars
  const slope = (camGroundY(leadIdx + ahead) - camGroundY(leadIdx)) / Math.max(1, CT.lookAhead);
  const slopeK = Math.min(CT.slopeTiltMax, Math.abs(slope) * CT.slopeTilt);
  const wantPitch = (style === 'calm' ? 0.95 : CT.tiltStraight + bendK * CT.tiltBend - speedK * (1 - bendK) * CT.speedDip) + slopeK;
  camPitch += (wantPitch - camPitch) * (1 - Math.exp(-CT.tiltSpring * dt));
  return speedK;
}
function placeCamera(dist, dt) {
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const h = Math.cos(camPitch) * dist;
  const x = camTarget.x - fx * h, z = camTarget.z - fz * h, y = camTarget.y + Math.sin(camPitch) * dist;
  // a hill behind the camera (going downhill) -> lift clear of it
  const near = nearestOnTrack(x, z);
  const need = near.d < ROAD_W + SHOULDER + 20 ? Math.max(0, camGroundY(near.i) + CT.clearance - y) : 0;
  camLift += (need - camLift) * (1 - Math.exp(-CT.liftSpring * dt));
  camera.position.set(x, y + camLift, z);
  camera.lookAt(camTarget);
}
function setFov(f, dt) {
  camFov += (f - camFov) * (1 - Math.exp(-CT.fovSpring * dt));
  if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
}

function updateCamera(dt) {
  let want = new T.Vector3(), dist, wantY = camTarget.y;
  const alive = activeCars().filter(c => c.alive && !c.falling);
  let speedK = 0;
  if (camFocus) {
    want.copy(camFocus.pos); dist = state === 'matchEnd' ? 20 : 24; wantY = camGroundY(camFocus.idx);
    camSwing = 0;
  } else if (alive.length) {
    const lead = alive.reduce((a, b) => (b.prog > a.prog ? b : a));
    const leadSpeed = lead.vel.length();
    speedK = steerCamera(dt, lead.idx, leadSpeed);
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    // centre of the pack, pulled towards the leader, leaning into the direction of travel
    let cx = 0, cz = 0; for (const c of alive) { cx += c.pos.x; cz += c.pos.z; } cx /= alive.length; cz /= alive.length;
    let tx = cx * (1 - CT.leaderPull) + lead.pos.x * CT.leaderPull, tz = cz * (1 - CT.leaderPull) + lead.pos.z * CT.leaderPull;
    if (settings.cam === 'classic') {
      tx += Math.max(-12, Math.min(12, lead.vel.x * 0.4)); tz += Math.max(-12, Math.min(12, lead.vel.y * 0.4));
    } else {
      const lean = Math.min(CT.leanMax, leadSpeed * CT.lean); tx += fx * lean; tz += fz * lean;
    }
    // height: pack's road height, pulled towards the leader, leaning towards the hill ahead
    let gy = 0; for (const c of alive) gy += camGroundY(c.idx); gy /= alive.length;
    gy = gy * (1 - CT.leaderPull) + camGroundY(lead.idx) * CT.leaderPull;
    wantY = gy + (camGroundY(lead.idx + CT.hillAhead / SPACING) - gy) * CT.hillBlend;
    want.set(tx, wantY, tz);
    // how far the pack spreads across and along the screen
    let side = 0, along = 0;
    for (const c of alive) {
      const dx = c.pos.x - tx, dz = c.pos.z - tz;
      side = Math.max(side, Math.abs(dx * rx + dz * rz)); along = Math.max(along, Math.abs(dx * fx + dz * fz));
    }
    const need = Math.max((side * 2) / (0.93 * camera.aspect), (along * 2) / 1.05);
    dist = Math.max(CT.zoomMin, Math.min(MAX_CAM, need * 1.08 + CT.zoomMargin));
  } else { want.copy(camTarget); dist = camDist; }
  const k = 1 - Math.exp(-(camFocus ? CT.focusSpring : CT.followSpring) * dt);
  const y0 = camTarget.y;
  camTarget.lerp(want, k);
  camTarget.y = y0 + (wantY - y0) * (1 - Math.exp(-CT.groundSpring * dt));
  camDist += (dist - camDist) * (1 - Math.exp(-CT.zoomSpring * dt));
  setFov(settings.cam === 'cinematic' ? 50 + speedK * CT.speedFov : 50, dt);
  placeCamera(camDist, dt);
}

// Title-screen fly-over: drift along the track with the chosen camera style
function updateMenuCamera(dt, k) {
  camTarget.lerp(P[k], 1 - Math.exp(-1.2 * dt));
  camDist += (55 - camDist) * (1 - Math.exp(-1.2 * dt));
  if (settings.cam === 'classic') { camYaw = Math.PI; camPitch = CAM_PITCH; }
  else steerCamera(dt, k, 20);
  setFov(50, dt);
  placeCamera(camDist, dt);
}
