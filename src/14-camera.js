// ---------- Camera ----------
// The TV camera is a helicopter. Every style except Classic flies: the camera has weight, so it
// drifts, overshoots a little, leans (rolls) as it turns and dips its nose as it speeds up,
// with a touch of turbulence. Styles (settings.cam), flip mid-race with C, right-stick click
// on a pad, or the 🎥 button on screen (dev builds):
//  director – a shot planner: picks a shot for the moment (track, cars left, who's in danger),
//             holds it, then glides to the next one. Shots below in DIR_SHOTS.
//  chase    – low behind the pack, looking up hills and down drops
//  sweep    – out to the side of the road, so climbs and drops show in profile
//  high     – the old cinematic camera: high, swings to face the road
//  classic  – fixed direction, no flying
// Whatever the shot, the framing keeps every car on screen (knock-outs are by screen), the road
// ahead of the leader stays in view, and a safety net pulls back if the helicopter lags.
TUNING.camera = {
  followSpring: 3.2,     // how quickly the aim slides after the pack
  focusSpring: 2.2,      // same, when it locks on one car (winner, knockouts)
  zoomSpring: 2.4,       // how quickly it closes in as the pack bunches up
  zoomOutSpring: 7,      // how quickly it pulls out when cars spread (keeps them on screen)
  fovSpring: 1.5,        // how quickly the lens widens / narrows
  turnSpring: 1.8,       // how eagerly it swings round to face the road
  turnMax: 1.1,          // fastest swing, radians per second
  angleSpring: 1.0,      // how quickly it moves round to a new angle
  tiltSpring: 1.0,       // how quickly it tilts up and down
  lookAhead: 45,         // metres of road ahead it turns to face
  lookAheadNear: 10,     // ...starting this far ahead of the leader
  leaderPull: 0.5,       // 0 = centre of the pack, 1 = right on the leader
  lean: 0.35,            // shifts the view ahead of the leader, per m/s of speed
  leanMax: 12,           // ...up to this many metres
  zoomMin: 32,           // closest it gets
  railFollow: 2.2,       // camera track: how tightly the camera rides its track (glide speed)
  railSlide: 3,          // camera track: how quickly its spot slides along with the pack
  railMinHold: 1.5,      // camera track: shortest time on a zone before the next one can take over (s)
  railHold: 1,           // camera track: 1 = the camera sits exactly where the track says (0 = Director's own spot)
  railFovMax: 85,        // camera track: widest the lens may open to keep every car in (degrees)
  railStrict: 1,         // camera track: 1 = stay on it while the leader fits (cars that drop out of the picture are knocked out); 0 = leave it to keep everyone in
  railFastFrom: 45,      // ...above this speed (m/s) the spot leads the leader by the extra, so a runaway leader can't outrun it
  railWiden: 8,          // ...how far (degrees) the lens may still open past the key's own lens for the cars behind
  railLook: 1.2,         // camera track: looks this far ahead (s) so it leaves before a car passes beside it
  signBack: 30,          // ...the camera sits this far behind the ramp lip...
  signHigh: 22,          // ...and this high above it
  signHold: 1.2,         // Tsunami Beach sign ramp: the wide shot of the flight holds this long after the last car lands (s)
  tubeCam: 0,            // Starport corkscrew: 1 = the old tunnel camera on the tube's axis; 0 = the plain chase cam (Quentin, 12-18: chase cam all race; 28-starport.js keeps it inside the tube)
  tubeBack: 22,          // Starport corkscrew: the tunnel camera rides on the tube's axis this far behind the last car in it (m)...
  tubeRoll: 1,           // ...and turns with the road (1 = with it, 0 = stays level)
  blowPitch: 0.5,       // Volcano: the eruption shot (the mountain blowing while every car is on the straight): tilt...
  blowFov: 60,           // ...lens...
  blowDist: 90,          // ...and how far back
  blowAim: 0.1,          // ...and how far the aim leans from the pack towards the crater (the crater is kept in the picture)
  lavaAhead: 38,         // Volcano lava flow shot: the camera sits this far down the face ahead of the pack (m)...
  lavaSide: 4,           // ...this far to the left (+) / right (-) of the road...
  lavaHigh: 4,           // ...this high above the road there, looking back up at the pack and the lava behind it
  lavaFov: 62,
  lavaAim: 0.3,          // how far the aim leans from the pack towards the lava front (0 = pack, 1 = lava)
  lavaShow: 150,         // the lava front is kept in the picture while it is within this of the last car (m)
  zoomMax: 75,           // furthest it gets (a car that needs more is getting left behind)
  zoomMargin: 4,         // extra room around the pack
  leadRoom: 40,          // metres of road ahead of the leader that always stay on screen
  frame: 0.74,           // how much of the screen the pack may use (1 = right to the edges)
  safeEdge: 0.8,         // if a car gets this close to the edge, pull back hard
  // Guard rails (tune these live in the Feel Lab on the TV)
  closeness: 1,          // master: below 1 brings every style closer, above 1 further away
  minPitch: 0.22,        // never flatter than this (radians; 0.22 is about 13 degrees)
  maxPitch: 1.2,         // never steeper than this
  floorGap: 3,           // never closer than this to the road, banks or floor (metres)
  seeThrough: 1,         // 1 = tilt up when a hill or bank would block the view of the cars
  // Helicopter
  heliStiff: 2.4,        // how tightly the helicopter holds its spot (higher = less drift)
  heliDamp: 0.75,        // 1 = no overshoot, lower = swings past and settles back
  heliBank: 0.02,        // roll per m/s² of sideways acceleration
  heliTrim: 0.02,        // nose dip per m/s² of forward acceleration
  bankMax: 0.12,         // most roll (radians)
  heliLook: 5,           // how tightly it keeps its eye on the action
  sway: 0.25,            // turbulence, metres
  swayTurn: 0.004,       // turbulence in the lean and tilt, radians
  // Hills
  groundSpring: 2.0,     // how quickly the aim rises and falls with the road
  hillAhead: 25,         // metres ahead it checks the road height...
  hillBlend: 0.4,        // ...and how much it aims towards that height
  hillScan: 40,          // metres ahead it reads for climbs and drops
  crestSee: 1,           // 1 = tilts up in time to look over the brow of a hill at the leader going down the far side
  crestAhead: 1.2,       // ...looking this far ahead of the leader (s)
  crestClear: 3,         // ...the line of sight clears the brow by this much (m)
  crestPitch: 1.05,      // ...and it never tilts further than this for it (radians)
  clearance: 6,          // never closer than this many metres above the road under it
  liftSpring: 4,         // how quickly it lifts clear of a hill
  onlyChase: 1,          // 1 = a plain chase cam right behind the cars for the whole race (Quentin 12-18); 0 = Director shots, camera tracks and cues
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
  dirHold: 10,           // seconds a shot is held before it may change
  dirMinHold: 6,         // ...but a big moment may cut in after this long
  dirBlend: 0.65,        // how quickly it glides to a new angle (lower = smoother, slower)
  dirStraightHold: 15,   // on long straights, seconds before it changes shot just for variety
  sideHold: 7,           // seconds before Chase / Sweep / Director may swap sides of the road
  dirSideHold: 16,      // Director: seconds before it swaps sides of the road
  roadSmooth: 1.2,       // how gently it reacts to what the road is doing (lower = calmer)
  dirTiltBlend: 0.65,    // how quickly it glides to a new tilt
  dangerWarn: 0.35,      // how near the edge the last car is before the "hurry up" shot (0..1)
  hurryTime: 2.4,        // longest the "hurry up" shot lasts
  hurryRest: 15,         // seconds before it may do it again
  hurryPitch: 0.26,      // tilt of the "hurry up" shot (very low)
  dirFlyPitch: 0.16,     // low fly-by tilt
  dirFlyAngle: 1.35,     // low fly-by angle round to the side
  dirGroundPitch: 0.12,  // ground-level chase up climbs
  dirCranePitch: 1.1,    // crane over hairpins
  dirRevealPitch: 1.2,   // high over crests, showing the drop
  wideDist: 62,          // how far back the long wide shot sits
  widePitch: 0.75,       // and its tilt
  closeDist: 22,         // how close the close-up gets
  mountainDist: 110,     // Volcano: how far it pulls out to show the whole mountain as the eruption builds
  mountainPitch: 0.62,
  splitPitch: 1.0,       // Split shot (cars on a shortcut and on the road): tilt
  splitDist: 55,         // ...and how far back at least
  splitOff: 9,           // a car this many metres past the verge counts as off the road
  duelClose: 14,         // how close it gets when only two cars are left
  // High (the old cinematic)
  tiltStraight: 0.8,
  tiltBend: 0.24,
  speedDip: 0.08,
  slopeTilt: 1.6,
  slopeTiltMax: 0.28,
  // Race moments (all flying styles)
  speedFov: 9,           // lens rush at full speed, degrees
  jumpLow: 0.2,          // drops this much lower when cars take off (cars against the sky)
  jumpFov: 8,            // ...and widens the lens this much
  landShake: 0.35,       // shake on a big landing, metres
  landHard: 9,           // only landings faster than this (m/s down) shake it
  shakeFade: 5,          // how quickly shake dies away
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
  safeEdge: [0.5, 0.98, 0.01, 'Pull back when a car nears the edge'],
  closeness: [0.5, 1.5, 0.05, 'GUARD: closeness (lower = closer)'],
  minPitch: [0.05, 0.9, 0.01, 'GUARD: flattest tilt'],
  maxPitch: [0.6, 1.5, 0.01, 'GUARD: steepest tilt'],
  floorGap: [0, 15, 0.5, 'GUARD: gap above road and floor'],
  seeThrough: [0, 1, 1, 'GUARD: tilt up over hills blocking the view'],
  heliStiff: [0.5, 8, 0.1, 'Helicopter: hold (less drift)'],
  heliDamp: [0.3, 1.5, 0.05, 'Helicopter: overshoot (lower = more)'],
  heliBank: [0, 0.12, 0.002, 'Helicopter: lean in turns'],
  heliTrim: [0, 0.08, 0.002, 'Helicopter: nose dip'],
  bankMax: [0, 0.4, 0.01, 'Helicopter: most lean'],
  heliLook: [1, 12, 0.1, 'Helicopter: eye on the action'],
  sway: [0, 3, 0.1, 'Helicopter: turbulence'],
  swayTurn: [0, 0.05, 0.001, 'Helicopter: turbulence in lean/tilt'],
  groundSpring: [0.3, 8, 0.1, 'Hill follow speed'],
  hillAhead: [0, 80, 1, 'Hill look-ahead'],
  hillBlend: [0, 1, 0.05, 'Aim towards hill ahead'],
  hillScan: [10, 100, 1, 'Reads climbs this far ahead'],
  crestSee: [0, 1, 1, 'Looks over the brow of a hill (1 = on)'],
  crestAhead: [0, 3, 0.1, 'Looks over the brow: this early (s)'],
  crestClear: [0, 15, 0.5, 'Looks over the brow: clears it by (m)'],
  crestPitch: [0.5, 1.4, 0.01, 'Looks over the brow: steepest tilt'],
  clearance: [0, 30, 1, 'Height above the road'],
  liftSpring: [0.5, 10, 0.1, 'Lift speed over hills'],
  onlyChase: [0, 1, 1, 'Chase cam only (1 = whole race behind the cars)'],
  chasePitch: [0.1, 1.2, 0.01, 'Chase: tilt'],
  chaseClimbLook: [0, 0.6, 0.01, 'Chase: look up climbs'],
  chaseDropLook: [0, 0.8, 0.01, 'Chase: look down drops'],
  chaseSwing: [0, 1.2, 0.01, 'Chase: swing out on bends'],
  chaseFov: [35, 85, 1, 'Chase: lens width'],
  sweepAngle: [0, 1.57, 0.01, 'Sweep: angle round to the side'],
  sweepPitch: [0.1, 1.2, 0.01, 'Sweep: tilt'],
  sweepFov: [35, 85, 1, 'Sweep: lens width'],
  railFollow: [0.3, 8, 0.05, 'Camera track: how tightly it rides the track'],
  railSlide: [0.3, 10, 0.1, 'Camera track: how quickly it slides with the pack'],
  railMinHold: [0, 6, 0.1, 'Camera track: shortest zone (s)'],
  railHold: [0, 1, 0.05, 'Camera track: how exactly it sits on the track'],
  railFovMax: [50, 100, 1, 'Camera track: widest lens to keep cars in'],
  railStrict: [0, 1, 1, 'Camera track: strict (1 = stays put, stragglers drop out)'],
  railFastFrom: [20, 150, 1, 'Camera track: keeps up with leaders faster than (m/s)'],
  railWiden: [0, 30, 1, 'Camera track: lens may open this much for stragglers'],
  railLook: [0, 3, 0.1, 'Camera track: leave this early before a car passes it (s)'],
  signBack: [0, 120, 1, 'Sign ramp flight: camera behind the lip (m)'],
  signHigh: [5, 80, 1, 'Sign ramp flight: camera height (m)'],
  signHold: [0, 5, 0.1, 'Sign ramp flight: wide shot holds after landing (s)'],
  tubeCam: [0, 1, 1, 'Corkscrew: tunnel cam (0 = chase cam)'],
  tubeBack: [8, 60, 1, 'Corkscrew tunnel cam: behind the last car (m)'],
  tubeRoll: [0, 1, 0.05, 'Corkscrew tunnel cam: turns with the road'],
  blowPitch: [0.05, 1, 0.01, 'Eruption shot: tilt'],
  blowFov: [40, 85, 1, 'Eruption shot: lens'],
  blowDist: [20, 200, 1, 'Eruption shot: distance'],
  blowAim: [0, 0.8, 0.05, 'Eruption shot: aim leans to the crater'],
  lavaAhead: [15, 120, 1, 'Lava flow shot: ahead of the pack (m)'],
  lavaSide: [-30, 30, 1, 'Lava flow shot: left (+) / right (-) (m)'],
  lavaHigh: [1, 30, 0.5, 'Lava flow shot: height above the road (m)'],
  lavaFov: [40, 85, 1, 'Lava flow shot: lens'],
  lavaAim: [0, 0.8, 0.05, 'Lava flow shot: aim leans to the lava'],
  lavaShow: [0, 400, 10, 'Lava flow shot: show the lava within (m)'],
  dirHold: [1, 12, 0.1, 'Director: hold each shot (s)'],
  dirMinHold: [0.3, 6, 0.1, 'Director: big moments cut in after (s)'],
  dirBlend: [0.1, 4, 0.05, 'Director: glide speed'],
  dirTiltBlend: [0.1, 4, 0.05, 'Director: tilt glide speed'],
  dirStraightHold: [2, 40, 0.5, 'Director: change for variety after (s)'],
  sideHold: [1, 30, 0.5, 'Swap sides of the road at most every (s)'],
  dirSideHold: [2, 60, 1, 'Director: swap sides at most every (s)'],
  roadSmooth: [0.2, 5, 0.1, 'Calm reaction to the road'],
  dangerWarn: [0, 1, 0.05, 'Hurry-up shot: how near the edge'],
  hurryTime: [0.5, 6, 0.1, 'Hurry-up shot: longest (s)'],
  hurryRest: [1, 30, 0.5, 'Hurry-up shot: rest between (s)'],
  hurryPitch: [0.05, 0.8, 0.01, 'Hurry-up shot: tilt'],
  dirFlyPitch: [0.05, 0.8, 0.01, 'Fly-by: tilt'],
  dirFlyAngle: [0.5, 1.57, 0.01, 'Fly-by: angle'],
  dirGroundPitch: [0.05, 0.8, 0.01, 'Ground chase: tilt'],
  dirCranePitch: [0.5, 1.45, 0.01, 'Crane: tilt'],
  dirRevealPitch: [0.5, 1.45, 0.01, 'Crest reveal: tilt'],
  wideDist: [30, 100, 1, 'Wide shot: distance'],
  widePitch: [0.3, 1.3, 0.01, 'Wide shot: tilt'],
  closeDist: [10, 50, 1, 'Close-up: distance'],
  mountainDist: [50, 200, 1, 'Whole mountain: distance'],
  mountainPitch: [0.3, 1.3, 0.01, 'Whole mountain: tilt'],
  splitPitch: [0.4, 1.4, 0.01, 'Split shot: tilt'],
  splitDist: [25, 100, 1, 'Split shot: distance'],
  splitOff: [0, 20, 0.5, 'Split shot: off-road distance'],
  duelClose: [6, 40, 1, 'Duel: closest'],
  tiltStraight: [0.5, 1.3, 0.01, 'High: tilt on straights'],
  tiltBend: [0, 0.6, 0.01, 'High: extra tilt for bends'],
  speedDip: [0, 0.3, 0.01, 'High: dip at full speed'],
  slopeTilt: [0, 5, 0.1, 'High: tilt for slopes'],
  slopeTiltMax: [0, 0.6, 0.01, 'High: most tilt for slopes'],
  speedFov: [0, 25, 0.5, 'Lens rush at speed'],
  jumpLow: [0, 0.6, 0.01, 'Jumps: drop low'],
  jumpFov: [0, 20, 0.5, 'Jumps: lens widen'],
  landShake: [0, 4, 0.05, 'Landing shake'],
  landHard: [0, 30, 0.5, 'Landing shake: only above this speed'],
  shakeFade: [0.5, 15, 0.1, 'Shake fade speed'],
};
const CT = TUNING.camera;
const tmpV = new T.Vector3();
let camYaw = Math.PI, camPitch = CAM_PITCH, camSwing = 0, camFov = 50, camLift = 0;
let camRoadYaw = Math.PI, camYawOff = 0, camSide = 1, camT = 0, camPrevYaw = Math.PI;
let camOcc = 0, camShake = 0, camAir = 0, camRoll = 0, camTrim = 0, camPanic = 0;
let camSignFly = 0; // Tsunami Beach: cars flying the fallen sign ramp over the hairpins (seconds left to hold the wide shot)
let camTube = false, camTubeRoll = 0, camTubeRollNow = 0; // Starport: cars in the anti-gravity corkscrew
let camLava = false, camLavaCut = false; const camLavaP = new T.Vector3(), camBlowP = new T.Vector3(); let camBlowOn = false; // Volcano: the lava flow is chasing the pack down the face
let camCutMid = null, camSplit = 0, camStretch = 0, camZoomMin = 40, camAimBias = 0, camRigOn = false;
const camRd = { climb: 0, drop: 0, crest: 0, bend: 0, hairpin: 0, slope: 0, turnDir: 1 }; let camSideT = 0, camYawOffV = 0, camPitchV = 0;
const camF = new T.Vector3(), camR = new T.Vector3(), camU = new T.Vector3();
const heliPos = new T.Vector3(), heliVel = new T.Vector3(), heliLook = new T.Vector3(), heliAcc = new T.Vector3(), heliWant = new T.Vector3(), heliWantVel = new T.Vector3(), heliPrevWant = new T.Vector3(), heliLastWant = new T.Vector3(), heliAccS = new T.Vector3();

// Road height at a centre-line sample (0 on flat tracks). Tracks put height in P[i].y.
function camGroundY(i) { return P[((Math.round(i) % N) + N) % N].y || 0; }

// Highest road (or bank top) within pad metres of the road edge around (x, z); the floor if none.
function camRoadTop(x, z, pad) {
  let top = typeof TEST_FLOOR === 'number' && curTrack && curTrack.id === 'test' ? TEST_FLOOR : -1e9; // (Test Hill's floor only: other tracks go lower)
  for (let i = 0; i < N; i += 2) {
    const p = P[i], r = ROAD_W + (SH[i] || SHOULDER) + pad, dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz < r * r && (p.y || 0) > top) top = p.y || 0;
  }
  return top === -1e9 ? 0 : top;
}
function trackYaw(i) { const t = TAN[((i % N) + N) % N]; return Math.atan2(t.x, t.z); }
// average road direction between two track indices (smooths out kinks)
function roadYaw(from, to) {
  let x = 0, z = 0;
  for (let k = from; k <= to; k += 4) { const t = TAN[((k % N) + N) % N]; x += t.x; z += t.z; }
  return Math.atan2(x, z);
}
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// What the road is doing around the leader: 0..1 amounts for climb, drop, bend
function readRoad(i) {
  const scan = Math.max(2, Math.round(CT.hillScan / SPACING)), ahead = Math.max(2, Math.round(CT.lookAhead / SPACING));
  const h0 = camGroundY(i), hA = camGroundY(i + scan), hB = camGroundY(i - Math.round(scan / 2));
  const slope = (hA - h0) / CT.hillScan;           // + climbing ahead, - dropping ahead
  const turn = wrapAng(trackYaw(i + ahead) - trackYaw(i));
  const bendAhead = Math.abs(turn);
  return {
    climb: Math.min(1, Math.max(0, slope) / 0.15),
    drop: Math.min(1, Math.max(0, -slope) / 0.15),
    crest: Math.min(1, Math.max(0, (h0 - hB) / (CT.hillScan / 2)) / 0.12) * Math.min(1, Math.max(0, -slope) / 0.08),
    bend: Math.min(1, bendAhead / 1.2), hairpin: Math.min(1, Math.max(0, bendAhead - 1.2) / 1.2),
    turnDir: Math.sign(turn) || 1, slope,
  };
}

// ---------- Director: a shot planner ----------
// Each shot: angle round from behind (yaw, signed by side), tilt, lens, how close it may get,
// and how much the aim leans towards the last car. The planner holds a shot, then glides on.
const DIR_SHOTS = {
  chase:  () => ({ yaw: CT.onlyChase ? 0 : 0.2, pitch: CT.chasePitch, fov: CT.chaseFov }),
  sweep:  () => ({ yaw: CT.sweepAngle, pitch: CT.sweepPitch, fov: CT.sweepFov }),
  flyby:  () => ({ yaw: CT.dirFlyAngle, pitch: CT.dirFlyPitch, fov: 60 }),                 // low, side on, cars rush past
  ground: () => ({ yaw: 0.1, pitch: CT.dirGroundPitch, fov: 66 }),                        // at road level up a climb
  crane:  () => ({ yaw: 0.6, pitch: CT.dirCranePitch, fov: 50 }),                         // high over a hairpin
  reveal: () => ({ yaw: 0.25, pitch: CT.dirRevealPitch, fov: 52 }),                       // high over a crest, the drop below
  duel:   () => ({ yaw: 1.45, pitch: 0.24, fov: 56, zoomMin: CT.duelClose }),            // last two, tight and low
  wide:   () => ({ yaw: 0.95, pitch: CT.widePitch, fov: 48, zoomMin: CT.wideDist }),        // long, wide, high: the whole scene
  close:  () => ({ yaw: 0.6, pitch: 0.3, fov: 58, zoomMin: CT.closeDist }),              // tight and low on the pack
  jump:   () => ({ yaw: 1.4, pitch: 0.24, fov: 62 }),                                     // side on and low at a jump
  mountain: () => ({ yaw: 0.6, pitch: CT.mountainPitch, fov: 50, zoomMin: CT.mountainDist }), // the whole volcano as it builds
  signfly: () => ({ yaw: 0.2, pitch: 0.55, fov: 62, zoomMin: 50 }),                    // Tsunami Beach: the sign-ramp flight from behind the lip (worked out in wantShot)
  tube:   () => ({ yaw: 0.2, pitch: 1.1, fov: 55, zoomMin: 45 }),                          // Starport corkscrew: on the axis down the tube (worked out in wantShot); this fallback stays well above it
  blow:   () => ({ yaw: 0.35, pitch: CT.blowPitch, fov: CT.blowFov, zoomMin: CT.blowDist }), // Volcano: high and wide behind the pack, the whole mountain going off ahead
  split:  () => ({ yaw: 0.35, pitch: CT.splitPitch, fov: 52, zoomMin: CT.splitDist }),   // cars split (shortcut vs road): high, wide, central
  hurry:  () => ({ yaw: 0.05, pitch: CT.hurryPitch, fov: 64 }),                         // low behind the pack: the last car big in front, the leader still framed
  rail:   () => ({ yaw: 0.5, pitch: 0.9, fov: camRailNow.fov, zoomMin: CT.zoomMin }),
  lava:   () => ({ yaw: 2.6, pitch: 0.3, fov: CT.lavaFov, zoomMin: 40 }),                 // Volcano: low, ahead, looking back up at the pack and the lava flow (worked out in wantShot)                         // riding the track's own camera track (worked out in wantShot)
};
const DIR_NAMES = { rail: 'Camera track', lava: 'Lava flow', signfly: 'Sign jump', tube: 'Tunnel cam', blow: 'Eruption', mountain: 'Whole mountain', split: 'Split', wide: 'Wide', close: 'Close-up', jump: 'Jump cam', chase: 'Chase', sweep: 'Side sweep', flyby: 'Low fly-by', ground: 'Ground chase', crane: 'Crane', reveal: 'Crest reveal', duel: 'Duel', hurry: 'Hurry up!' };
const camDir = { shot: 'chase', t: 0, side: 1, hurryRest: 0, straightN: 0 };
// Track cues: which shot Director uses as the leader enters each named section of a track.
// Wide, long shots at the big scenic moments; close-ups between them. Edit freely: unknown
// tracks or sections just use the planner below.
const CAM_CUES = {
  beach: {
    'Seafront promenade': 'close', 'Round the bay': 'wide', 'Lifeguard cliff jump': 'jump',
    'Cliff road': 'ground', 'Cliff top': 'wide', 'Cliff hairpins': 'crane', 'Down to the beach': 'reveal',
  },
  volcano: { // pitch: low in through the crater gate, wide circling on the climb, high over the upper rings,
             // close on the summit turn, side-on along the bridge and off the rim, long sweep round the foot
    'Crater gate': 'chase', 'The climb': 'wide', 'Upper rings': 'crane', 'Summit': 'close',
    'Eruption bridge': 'sweep', 'Over the rim': 'jump', 'Round the foot': 'wide',
  },
  starport: { // two long falling runs joined by the halo jump and the home warp: shots that look ahead or up sell the rolling ring;
              // no side-on or low shots (they see the spine wall); neighbours share a shot (about 6 cuts a lap)
    'Grid': 'wide', 'Launch': 'wide', 'Hauler drop': 'wide',
    'Shuttle run': 'chase', 'Mothership dive': 'chase', 'Halo jump': 'chase',
    'Second run': 'reveal', 'Deck jumps': 'reveal', 'Planetfall': 'close', 'Last dive': 'close', 'Home jump': 'chase',
  },
  test: {
    'Long straight': 'wide', 'S-bend': 'close', 'Steep climb': 'ground', 'Hilltop hairpin': 'crane',
    'Steep descent': 'reveal', 'Switchback climb': 'wide', 'Narrow ridge': 'flyby', 'Crest': 'reveal', 'Back straight': 'wide',
  },
};
const WIDE_SHOTS = ['wide', 'sweep', 'crane', 'reveal'];

// ---------- Camera track (rail) ----------
// Each track can have its own camera track: a line of points the camera rides along, like a TV
// dolly track beside the course. Every point (key) is pinned to a spot on the race line (f, 0..1
// round the loop) and sits s metres to the left (+) / right (-) of the road, b metres behind (+)
// or ahead (-) of that spot and h metres above the road there, with its own lens (fov).
// As the pack moves round, the camera slides along the smooth curve through the keys (the pack's
// spot picks where on the curve, like Cinemachine's auto-dolly) and always looks at the pack.
// A key can instead start a zone that hands over to a Director shot ('wide', 'close', ...) or to
// Director's own choice ('auto') until the next key. Framing still wins: if the cars don't fit
// from the track, the camera backs off along its line of sight, and it never goes under the road.
// Edit them on the TV with the camera track editor (src/32-cam-rail.js, dev builds: L3 or K).
// Keys are saved on the device first; "Copy" gives the text to paste in here.
const CAM_RAILS = {};
// Quentin's own plan (12-18), section by section: chase behind the cars, with special shots:
  // 2 a brief sweep over the huts looking out to sea (sets up the jump and the rest of the track), 3 crest reveal,
  // 4 over the top of the cars at the jump, opening to a wide side view, 5 chase (line up the lighthouse),
  // 6-7 sweep round the lighthouse then back to chase, 8-9 chase, 10 high and wide from inland over the beach
  // to the sea and the horizon (the wave, the huts)
CAM_RAILS.beach = [
  { f: 0, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // 1 Seafront promenade: chase
  { f: 0.06, s: 30, b: 10, h: 18, fov: 60 }, // 2 Beach-hut alley: brief sweep over the huts, looking out to sea
  { f: 0.09, s: 30, b: 10, h: 18, fov: 60 }, // 2 Beach-hut alley
  { f: 0.1052, s: 0, b: 28, h: 10, fov: 58, shot: 'reveal' }, // 3 Round the bay: crest reveal
  { f: 0.1873, s: 0, b: 12, h: 28, fov: 60 }, // 4 Lifeguard cliff jump: over the top of the cars...
  { f: 0.23, s: 45, b: 0, h: 25, fov: 58 }, // 4 ...opening to a wide side view, out to sea
  { f: 0.27, s: 45, b: 0, h: 25, fov: 58 }, // 4
  { f: 0.2755, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // 5 Harbour corner: chase, line up the lighthouse
  { f: 0.37, s: -40, b: 0, h: 15, fov: 58 }, // 6 Cliff road: side sweep...
  { f: 0.4095, s: -69, b: -15.6, h: 20, fov: 50 }, // 7 Lighthouse: ...round it
  { f: 0.43, s: -98.2, b: -5.3, h: 28, fov: 50 }, // 7 Lighthouse
  { f: 0.4515, s: -50, b: 25, h: 20, fov: 55 }, // 8 Cliff top: back behind...
  { f: 0.47, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // 8-9 Cliff top and the hairpins: chase
  { f: 0.8595, s: -60, b: 0, h: 40, fov: 60 }, // 10 Down to the beach: high and wide from inland, the beach, the sea, the horizon
  { f: 0.94, s: -60, b: 0, h: 40, fov: 60 }, // 10
  { f: 0.97, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // 1 back to chase onto the promenade
];
// behind the cars by default (Quentin 12-17), with swoops: side-on along the eruption bridge, and one high wide
  // look round the foot after the descent (behind all the way down the face); Whole mountain / Eruption take over
  // as the volcano builds and blows
CAM_RAILS.volcano = [
  { f: 0, s: 0, b: 30, h: 15, fov: 50, shot: 'chase' }, // Crater gate: behind, up the climb and the upper rings
  { f: 0.625, s: 40, b: 0, h: 6, fov: 55 }, // Eruption bridge: swoop out side-on
  { f: 0.7, s: 40, b: -5, h: 6, fov: 55 }, // Eruption bridge
  { f: 0.7159, s: 0, b: 28, h: 8, fov: 58 }, // Over the rim: behind the car all the way down the face
  { f: 0.775, s: 0, b: 28, h: 8, fov: 58 }, // Over the rim
  { f: 0.82, s: -70, b: -15, h: 55, fov: 50 }, // Round the foot: one high wide look
  { f: 0.86, s: 0, b: 30, h: 15, fov: 50, shot: 'chase' }, // Round the foot: back behind
];
// wide on the grid, high behind as the hauler crosses, low behind and a little to the open side down the
  // mothership dive, then low behind with a wider lens on the last ~300 m so the launch into the halo jump shows
  // ahead; a chase cam behind the cars all the way across the halo jump (keys every ~100 m: the camera track is a curve
  // through its keys, so far-apart keys would cut straight across the arc), Crest reveal on the second run,
  // side-on and high over the deck jumps, low behind for planetfall and the last dive, chase cam across the home jump
CAM_RAILS.starport = [
  { f: 0, s: -4, b: 24, h: 11, fov: 58 }, // Launch: behind (a one-second Wide flick across the line was too short)
  { f: 0.012, s: -6, b: 24, h: 12, fov: 58 }, // Hauler drop
  { f: 0.0717, s: -4, b: 22, h: 9, fov: 60 }, // Shuttle run
  { f: 0.1554, s: -4, b: 22, h: 9, fov: 60 }, // Mothership dive
  { f: 0.235, s: -4, b: 22, h: 9, fov: 60 }, // Mothership dive
  { f: 0.255, s: 0, b: 22, h: 8, fov: 64 }, // Mothership dive: look ahead to the launch
  { f: 0.305, s: 0, b: 22, h: 8, fov: 64 }, // Mothership dive
  { f: 0.318, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.335, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.36, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.385, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.41, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.435, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.46, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.47, s: 0, b: 25, h: 8, fov: 62 }, // Halo jump: chase cam behind the cars (Quentin 12-17)
  { f: 0.4761, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // Second run: behind
  { f: 0.5478, s: -35, b: 0, h: 25, fov: 55 }, // Deck jumps
  { f: 0.6315, s: -4, b: 22, h: 9, fov: 60 }, // Planetfall
  { f: 0.70, s: 4, b: 22, h: 9, fov: 60 }, // Planetfall: rim side
  { f: 0.74, s: 0, b: 22, h: 8, fov: 64 }, // Last dive: look ahead to the warp
  { f: 0.805, s: 0, b: 22, h: 8, fov: 64 }, // Last dive
  { f: 0.818, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
  { f: 0.835, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
  { f: 0.86, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
  { f: 0.885, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
  { f: 0.91, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
  { f: 0.935, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
  { f: 0.96, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
  { f: 0.97, s: 0, b: 25, h: 8, fov: 62 }, // Home jump: chase cam behind the cars
];
// behind the cars by default (Quentin 12-17), with swoops: low behind looking up the steep climb,
  // high over the hilltop hairpin, the reveal down the steep descent, and the crest reveal
CAM_RAILS.test = [
  { f: 0, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // Long straight: behind, through the sweeper and the S-bend
  { f: 0.2294, s: 0, b: 28, h: 6, fov: 62, shot: 'ground' }, // Steep climb: low behind, looking up the climb
  { f: 0.2931, s: 16.6, b: -19.6, h: 28, fov: 50, shot: 'crane' }, // Hilltop hairpin: high over it
  { f: 0.3213, s: 15, b: 30, h: 22, fov: 50, shot: 'reveal' }, // Steep descent: the drop below
  { f: 0.385, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // Flat hairpin: back behind, over the switchbacks and the ridge
  { f: 0.6879, s: 15, b: 30, h: 22, fov: 50, shot: 'reveal' }, // Crest: the reveal
  { f: 0.7103, s: 0, b: 28, h: 10, fov: 58, shot: 'chase' }, // Dip: back behind to the line
];
const CAM_RAILS_KEY = 'doozie-cam-rails';
let camSavedRails = {};
try { camSavedRails = JSON.parse(localStorage.getItem(CAM_RAILS_KEY) || '{}') || {}; } catch (e) {}
const camRailNow = { on: false, fov: 50, pos: new T.Vector3(), key: -1, mode: '' };
let camRailU = -1, camRailBlend = 0, camRailFit = 0; const camRailVel = new T.Vector3(), camRailPrev = new T.Vector3();
const camRailAhead = [], camRailAheadP = [];
const camRf = new T.Vector3(), camRr = new T.Vector3(), camRu = new T.Vector3(), camRv = new T.Vector3();
// the lens a camera at the track's spot needs to see every point (0 = can't: a car beside or behind it)
function camRailLens(pts, from) {
  const R = from || camRailNow.pos;
  camRf.subVectors(camTarget, R); const d0 = camRf.length(); if (d0 < 3) return 0; camRf.multiplyScalar(1 / d0);
  camRr.set(camRf.z, 0, -camRf.x); if (camRr.lengthSq() < 1e-6) camRr.set(1, 0, 0); camRr.normalize(); camRr.negate();
  camRu.crossVectors(camRr, camRf);
  let t = 0;
  for (const p of pts) {
    camRv.subVectors(p, R); const d = camRv.dot(camRf); if (d < 6) return 0;
    t = Math.max(t, Math.abs(camRv.dot(camRr)) / (d * camera.aspect), Math.abs(camRv.dot(camRu)) / d);
  }
  return 2 * Math.atan(t / CT.frame) * 180 / Math.PI + 4;
}
// the keys for the track being raced (saved on this device first), sorted round the loop
function camRailKeys(id) {
  id = id || (curTrack && curTrack.id);
  const k = (id && ((!CT.onlyChase && camSavedRails[id]) || CAM_RAILS[id])) || null;
  if (!k || !k.length) return null;
  if (!k._sorted) { k.sort((a, b) => a.f - b.f); Object.defineProperty(k, '_sorted', { value: true, writable: true, enumerable: false }); }
  return k;
}
// the race line at a fraction of the loop: point, forward and left (smoothly between samples)
const camRlP = new T.Vector3(), camRlT = new T.Vector3(), camRlL = new T.Vector3();
function camRaceLine(f) {
  const x = (((f % 1) + 1) % 1) * N, i0 = Math.floor(x) % N, i1 = (i0 + 1) % N, t = x - Math.floor(x);
  const a = P[i0], b = P[i1];
  camRlP.set(a.x + (b.x - a.x) * t, (a.y || 0) + ((b.y || 0) - (a.y || 0)) * t, a.z + (b.z - a.z) * t);
  camRlT.set(TAN[i0].x + (TAN[i1].x - TAN[i0].x) * t, 0, TAN[i0].z + (TAN[i1].z - TAN[i0].z) * t).normalize();
  camRlL.set(-camRlT.z, 0, camRlT.x); // left of the direction of travel
  return camRlP;
}
function camKeyWorld(k, out) {
  camRaceLine(k.f);
  return out.set(camRlP.x + camRlL.x * k.s - camRlT.x * k.b, camRlP.y + k.h, camRlP.z + camRlL.z * k.s - camRlT.z * k.b);
}
// the opposite: a key at fraction f that puts the camera at world point w
function camKeyFromWorld(f, w, fov) {
  camRaceLine(f);
  const dx = w.x - camRlP.x, dz = w.z - camRlP.z;
  return { f: +f.toFixed(4), s: +(dx * camRlL.x + dz * camRlL.z).toFixed(1), b: +(-(dx * camRlT.x + dz * camRlT.z)).toFixed(1), h: +(w.y - camRlP.y).toFixed(1), fov: Math.round(fov || 50) };
}
const camRw = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
// where on the camera track the camera is when the pack is at u: a smooth curve through the keys
function camRailAt(keys, u, out) {
  const n = keys.length;
  u = ((u % 1) + 1) % 1;
  let i = n - 1;
  for (let k = 0; k < n; k++) if (keys[k].f <= u) i = k;
  const key = (j) => keys[((j % n) + n) % n];
  const span = (j) => { const a = key(j).f, b = key(j + 1).f; let d = b - a; if (d <= 0) d += 1; return n === 1 ? 1 : d; };
  const h1 = span(i), t = n === 1 ? 0 : ((u - key(i).f + 1) % 1) / h1;
  camKeyWorld(key(i - 1), camRw[0]); camKeyWorld(key(i), camRw[1]); camKeyWorld(key(i + 1), camRw[2]); camKeyWorld(key(i + 2), camRw[3]);
  const h0 = span(i - 1), h2 = span(i + 1);
  // Catmull-Rom for uneven spacing (Hermite with tangents scaled to this stretch)
  const t2 = t * t, t3 = t2 * t;
  const a0 = 2 * t3 - 3 * t2 + 1, a1 = t3 - 2 * t2 + t, a2 = -2 * t3 + 3 * t2, a3 = t3 - t2;
  const m1 = h1 / (h0 + h1), m2 = h1 / (h1 + h2);
  // no loops: a short hop (or two keys on the same spot: a camera standing still) gets gentle tangents
  const chord = camRw[1].distanceTo(camRw[2]);
  const g1 = Math.min(1, chord / Math.max(1e-3, camRw[2].distanceTo(camRw[0]) * m1));
  const g2 = Math.min(1, chord / Math.max(1e-3, camRw[3].distanceTo(camRw[1]) * m2));
  for (const ax of ['x', 'y', 'z']) {
    const p1 = camRw[1][ax], p2 = camRw[2][ax];
    const d1 = (p2 - camRw[0][ax]) * m1 * g1, d2 = (camRw[3][ax] - p1) * m2 * g2;
    out[ax] = a0 * p1 + a1 * d1 + a2 * p2 + a3 * d2;
  }
  const sm = t * t * (3 - 2 * t);
  return { i, t, fov: key(i).fov + (key(i + 1).fov - key(i).fov) * sm, mode: key(i).shot || 'rail' };
}
function camRailMode(f) {
  const keys = camRailKeys(); if (!keys) return null;
  return camRailAt(keys, f, camRw[0]).mode;
}
function camCue(f) {
  if (!curTrack || !curTrack.sections) return null;
  // Quentin's own picks (saved on this device with "Use my picks") win over the built-in cues
  const cues = Object.assign({}, CAM_CUES[curTrack.id] || {}, camSavedCues[curTrack.id] || {});
  for (const sec of curTrack.sections) if (f >= sec.from && f < sec.to) return { sec: sec.name, shot: cues[sec.name] || '' };
  return null;
}
function dirPick(rd, alive, danger, f) {
  const can = camDir.t > CT.dirHold, canCut = camDir.t > CT.dirMinHold;
  const go = (name, side) => { if (camDir.shot !== name || (side && side !== camDir.side)) { camDir.last = camDir.shot; camDir.shot = name; camDir.t = 0; if (side && side !== camDir.side) { camDir.side = side; camSideT = 0; } } };
  const keepSide = () => camSideT > CT.dirSideHold ? -camDir.side : camDir.side;
  // Starport's corkscrew: only the tunnel cam on its axis (any other shot could end up inside the twisted road)
  if (camTube) { if (camDir.shot !== 'tube') go('tube'); return; }
  if (camDir.shot === 'tube') { camDir.shot = ''; camDir.t = CT.dirHold + 1; }
  // chase only: right behind the cars, nothing else
  if (CT.onlyChase) { if (camDir.shot !== 'chase') go('chase'); return; }
  // Tsunami Beach: cars flying off the fallen "Beach this way" sign over the hairpins: wide, to see the whole flight
  if (camSignFly > 0) { if (camDir.shot !== 'signfly') go('signfly'); return; }
  if (alive === 2 && camDir.shot !== 'duel' && camDir.shot !== 'hurry') return go('duel', camDir.side);
  if (alive !== 2 && camDir.shot === 'duel') { camDir.t = CT.dirHold + 1; camDir.shot = ''; }
  // the last car is about to go out: a low look from behind the pack (the leader stays framed)
  if (camDir.shot === 'hurry') { if (camDir.t < CT.hurryTime && danger > 0) return; camDir.hurryRest = CT.hurryRest; }
  if (danger > CT.dangerWarn && camDir.hurryRest <= 0 && canCut && alive > 2) return go('hurry');
  if (alive === 2) { if (camDir.shot !== 'duel' && can) go('duel', keepSide()); return; }
  // cars split between a shortcut and the road: go high and wide over the middle, hold it till they rejoin
  if (camSplit > 0.5) { if (camDir.shot !== 'split') go('split'); return; }
  if (camDir.shot === 'split' && camSplit > 0.05) return;
  // Volcano Run: the lava flow chasing the pack down the face: low in front, looking back up at it all
  if (camLava) { if (camDir.shot !== 'lava') go('lava'); return; }
  // Volcano Run: as the eruption builds, pull right out to show the whole mountain
  const vol = curTrack && curTrack.id === 'volcano' && window.__volcano;
  if (vol && vol.phase === 'building') { if (camDir.shot !== 'mountain') go('mountain'); return; }
  // ...and when it blows (everyone on the straight, driving at the crater): high and wide behind them, the whole mountain going off ahead
  if (vol && vol.phase === 'blowing') { if (camDir.shot !== 'blow') go('blow'); return; }
  // the track's camera track: ride it, or the zone's shot, as the keys say
  const rm = camRailMode(f);
  if (rm === 'rail') { if (camDir.shot !== 'rail' && (camDir.t > CT.railMinHold || !camDir.shot)) go('rail'); return; }
  // the track's own cue for this section: switch as soon as the short hold allows, then keep it
  const cue = rm ? (rm === 'auto' ? { shot: '' } : { shot: rm }) : camCue(f);
  if (cue && cue.shot) {
    if (cue.shot !== camDir.shot && (canCut || !camDir.shot)) go(cue.shot, cue.shot === 'crane' || cue.shot === 'wide' || cue.shot === 'jump' ? keepSide() : 0);
    return;
  }
  // a cued track, between cues: stay on the shot unless it has run very long
  if (cue && camDir.shot && camDir.t < CT.dirStraightHold) return;
  const feature = rd.hairpin > 0.5 ? 'crane' : Math.max(rd.crest, rd.drop) > 0.5 ? 'reveal' : rd.climb > 0.6 ? 'ground' : '';
  // change only for a reason. Crest reveal (the favourite) may cut in after the short hold;
  // everything else waits for the full hold, and straights wait longer still
  if (camDir.shot && !(feature === 'reveal' && camDir.shot !== 'reveal' && canCut)) {
    if (!can) return;
    if (feature === camDir.shot) return;
    if (!feature && camDir.t < CT.dirStraightHold && ['sweep', 'flyby', 'chase', 'ground', 'close', 'wide', 'jump'].includes(camDir.shot)) return;
  }
  if (feature) return go(feature, feature === 'crane' ? keepSide() : 0);
  // rhythm: after a wide shot go close, after a close one go wide
  const wasWide = WIDE_SHOTS.includes(camDir.shot);
  const order = wasWide ? ['close', 'chase', 'flyby'] : ['wide', 'sweep'];
  camDir.straightN = (camDir.straightN + 1) % order.length;
  go(order[camDir.straightN], keepSide());
}

// The shot each style wants: angle round from behind (yawOff), tilt (pitch), lens (fov)
function wantShot(style, rd, speedK, dt, info) {
  // swap to the outside of a real bend, but not more often than sideHold (no flip-flopping)
  if (style !== 'director' && (rd.bend > 0.5 || rd.hairpin > 0.3) && -rd.turnDir !== camSide && camSideT > CT.sideHold) { camSide = -rd.turnDir; camSideT = 0; }
  const s = { yawOff: 0, pitch: 0.85, fov: 50, zoomMin: CT.zoomMin, bias: 0 };
  if (style === 'chase') {
    s.pitch = CT.chasePitch - rd.climb * CT.chaseClimbLook + Math.max(rd.drop, rd.crest) * CT.chaseDropLook + rd.hairpin * 0.25;
    s.yawOff = camSide * rd.bend * CT.chaseSwing;
    s.fov = CT.chaseFov;
  } else if (style === 'sweep') {
    s.pitch = CT.sweepPitch + rd.hairpin * 0.3;
    s.yawOff = camSide * CT.sweepAngle * (1 - rd.hairpin * 0.5);
    s.fov = CT.sweepFov;
  } else if (style === 'director') {
    // a new round (more cars than before): start fresh
    if (info.alive > (camDir.alive || 0)) { camDir.shot = ''; camDir.t = 0; }
    camDir.alive = info.alive;
    camDir.t += dt; camDir.hurryRest -= dt;
    dirPick(rd, info.alive, info.danger, info.f || 0);
    if (camPick.shot && !CT.onlyChase) { if (camDir.shot !== camPick.shot) { camDir.shot = camPick.shot; camDir.t = 0; } camPickRecord(info.f || 0, dt); }
    const sh = DIR_SHOTS[camDir.shot]();
    // (a spot far from the leader is a mistake, or the cars were just moved: fly a plain shot instead)
    const rv = camRailNow.pos, lp = camRailNow.lead || camTarget, rd2 = Math.max(Math.hypot(camTarget.x - rv.x, camTarget.z - rv.z), Math.hypot(lp.x - rv.x, lp.z - rv.z));
    if ((camDir.shot === 'rail' || (camDir.shot === 'lava' && camLava) || (camDir.shot === 'tube' && camTube) || (camDir.shot === 'signfly' && camSignFly > 0)) && camRailNow.on && rd2 < CT.zoomMax * 3) { // (a spot miles from the cars is a mistake: fly the shot instead)
      // face the pack from the camera track's spot: the angle round, the tilt and the distance follow from it
      const v = camRailNow.pos, dx = camTarget.x - v.x, dy = camTarget.y - v.y, dz = camTarget.z - v.z, d = Math.hypot(dx, dy, dz) || 1;
      s.yawOff = wrapAng(Math.atan2(dx, dz) - camRoadYaw); s.pitch = Math.asin(clamp(-dy / d, -1, 1)); s.fov = camRailNow.fov;
      s.zoomMin = d / Math.max(0.2, CT.closeness); s.rail = true;
      // the cars are too spread to frame from the track's spot: rise up over them (a high view fits more)
      const over = clamp((camStretch - 0.85) / 0.4, 0, 1);
      if (over > 0) { s.pitch += (Math.max(s.pitch, 1.05) - s.pitch) * over; s.zoomMin += (CT.zoomMin - s.zoomMin) * over; }
      s.pitch += camOcc; s.pitch = clamp(s.pitch, CT.minPitch, CT.maxPitch);
      return s;
    }
    s.yawOff = camDir.side * sh.yaw; s.pitch = sh.pitch; s.fov = sh.fov;
    s.zoomMin = sh.zoomMin || Math.min(CT.zoomMin, 22 + info.alive * 5); // fewer cars left -> closer
    s.bias = sh.bias || 0;
    // climbs and drops still nudge whatever shot it's on
    s.pitch += Math.max(rd.drop, rd.crest) * 0.15 - rd.climb * 0.08;
  } else { // high (and old saves)
    const slopeK = Math.min(CT.slopeTiltMax, Math.abs(rd.slope) * CT.slopeTilt);
    s.pitch = CT.tiltStraight + rd.bend * CT.tiltBend - speedK * (1 - rd.bend) * CT.speedDip + slopeK;
  }
  // cars in the air: drop low so they fly against the sky
  s.pitch -= camAir * CT.jumpLow; s.fov += camAir * CT.jumpFov + speedK * CT.speedFov;
  s.pitch = clamp(s.pitch + camOcc, CT.minPitch, CT.maxPitch);
  return s;
}

// The tilt it takes to see the leader (now, and where it will be in a moment) over the road behind it. Going over
// the brow of a hill, a plain chase angle leaves the cars hidden below the edge with the camera down at road level
// (12-21: Volcano Run's drop off the rim). Only the road under the line of sight counts, not a bend off to the side.
function camCrestPitch(leadIdx, leadSpeed) {
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw), flat = camDist * Math.cos(camPitch), wide = ROAD_W + SHOULDER;
  let need = 0;
  for (const ahead of [0, leadSpeed * CT.crestAhead]) {
    const kq = Math.round(leadIdx + ahead / SPACING), q = P[((kq % N) + N) % N], qy = (q.y || 0) + 1;
    const along = (q.x - camTarget.x) * fx + (q.z - camTarget.z) * fz, total = along + flat; // level distance from the camera to it
    if (total < 15) continue;
    for (let m = 8; m < total * 1.3; m += 8) {
      const s = P[(((kq - Math.round(m / SPACING)) % N) + N) % N], dx = q.x - s.x, dz = q.z - s.z, d = dx * fx + dz * fz;
      if (d < 8) continue;
      if (d > total || Math.abs(dx * fz - dz * fx) > wide) break;
      const y = qy + ((s.y || 0) + CT.crestClear * (1 + d / total) - qy) * total / d; // camera height that looks over this bit of road
      need = Math.max(need, Math.atan2(y - camTarget.y, flat));
    }
  }
  return Math.min(need, CT.crestPitch);
}

function steerCamera(dt, leadIdx, leadSpeed, info) {
  const style = settings.cam;
  camT += dt;
  if (style === 'classic') { camYaw = Math.PI; camPitch = CAM_PITCH; camSwing = 0; camZoomMin = CT.zoomMin; camAimBias = 0; return 50; }
  // something else moved the camera (new round, Feel Lab): start from there
  if (Math.abs(wrapAng(camYaw - camPrevYaw)) > 0.5) { camRoadYaw = camYaw; camYawOff = 0; camYawOffV = 0; camPitchV = 0; camPrevYaw = camYaw; camRigOn = false; }
  const speedK = Math.min(1, leadSpeed / 34);
  const ahead = Math.max(1, Math.round(CT.lookAhead / SPACING));
  const want = roadYaw(leadIdx + Math.min(ahead, Math.round(CT.lookAheadNear / SPACING)), leadIdx + ahead);
  let step = wrapAng(want - camRoadYaw) * ease(CT.turnSpring, dt);
  step = clamp(step, -CT.turnMax * dt, CT.turnMax * dt);
  camRoadYaw = wrapAng(camRoadYaw + step);
  const raw = readRoad(leadIdx), kr = ease(CT.roadSmooth, dt);
  for (const key of ['climb', 'drop', 'crest', 'bend', 'hairpin', 'slope']) camRd[key] += (raw[key] - camRd[key]) * kr;
  camRd.turnDir = raw.turnDir; camSideT += dt;
  const shot = wantShot(style, camRd, speedK, dt, info || { alive: 4, danger: 0 });
  const d = style === 'director';
  let brow = 1; // over the brow of a hill: tilt up to keep the leader in sight, and quickly enough to matter
  if (d && CT.crestSee && CT.onlyChase && camDir.shot === 'chase' && state === 'race') {
    const need = camCrestPitch(leadIdx, leadSpeed);
    if (need > shot.pitch) { shot.pitch = need; if (need > camPitch + 0.05) brow = 2.2; }
  }
  const quick = d && camDir.shot === 'hurry' ? 2.5 : 1; // the hurry-up shot has to get there in time
  // eased glides: a spring with momentum, so every move starts gently and settles gently
  let wy = (d ? CT.dirBlend : CT.angleSpring) * quick, wp = (d ? CT.dirTiltBlend : CT.tiltSpring) * quick * brow;
  // riding the camera track: follow it tightly (easing in over the first second and a half)
  if (shot.rail) { const k = Math.min(1, camDir.t / 1.5); wy += (CT.railFollow - wy) * k; wp += (CT.railFollow - wp) * k; }
  camRailNow.riding = !!shot.rail;
  if (shot.rail && camRailNow.cut) { camYawOff = shot.yawOff; camPitch = shot.pitch; camYawOffV = camPitchV = 0; camZoomMin = shot.zoomMin; }
  camRailNow.cut = false;
  camYawOffV += (wy * wy * wrapAng(shot.yawOff - camYawOff) - 2 * wy * camYawOffV) * dt; camYawOff = wrapAng(camYawOff + camYawOffV * dt);
  const up = shot.pitch > camPitch + 0.15 ? 1.6 : 1; // rising to a higher shot is safe, so do it a bit quicker
  camPitchV += (wp * wp * up * up * (shot.pitch - camPitch) - 2 * wp * up * camPitchV) * dt; camPitch += camPitchV * dt;
  camZoomMin += (shot.zoomMin - camZoomMin) * ease(shot.rail ? CT.railFollow * Math.min(1, camDir.t / 1.5 + 0.3) : 0.8, dt);
  camAimBias += (shot.bias - camAimBias) * ease(1.5, dt);
  camYaw = wrapAng(camRoadYaw + camYawOff);
  camSwing = Math.abs(wrapAng(camYaw - camPrevYaw)) / Math.max(dt, 1e-4); camPrevYaw = camYaw;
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
  const tv = Math.tan((camFov * Math.PI / 180) / 2) * CT.frame, th = tv * camera.aspect;
  let need = 0;
  for (const p of pts) {
    tmpV.subVectors(p, tgt);
    const f = tmpV.dot(camF), r = Math.abs(tmpV.dot(camR)), u = Math.abs(tmpV.dot(camU));
    // depth of the point in front of the camera is dist + f; it must cover |r| and |u|
    need = Math.max(need, r / th - f, u / tv - f, 4 - f);
  }
  return need;
}
function placeCamera(dist, dt) {
  camAxes();
  heliWant.set(camTarget.x - camF.x * dist, camTarget.y - camF.y * dist, camTarget.z - camF.z * dist);
  // riding the camera track: the camera goes where the track's points put it (it still looks at the pack)
  if (camRailBlend > 0.001) heliWant.lerp(camRailNow.pos, camRailBlend * CT.railHold);
  // keep clear of the road under it (and of a hill behind it)
  // (on the camera track only the hard floor below applies: the height there is what was set)
  const need = Math.max(0, camRoadTop(heliWant.x, heliWant.z, 20) + CT.clearance - heliWant.y) * (1 - camRailBlend * CT.railHold);
  camLift += (need - camLift) * ease(CT.liftSpring, dt);
  heliWant.y += camLift;
  const flying = settings.cam !== 'classic';
  if (camRigOn) heliPrevWant.copy(heliLastWant); heliLastWant.copy(heliWant);
  // (in Starport's corkscrew the camera is fixed to the tube's axis, like a camera on a rig: any lag would put it in the road)
  if (!flying || !camRigOn || heliPos.distanceTo(heliWant) > 150 || (camTube && camRailBlend > 0.99)) {
    heliPos.copy(heliWant); heliVel.set(0, 0, 0); heliLook.copy(camTarget); camRigOn = true; heliAcc.set(0, 0, 0); heliAccS.set(0, 0, 0); heliWantVel.set(0, 0, 0);
  } else {
    // a weighted helicopter chasing its spot: a spring with a little overshoot
    const k = CT.heliStiff * CT.heliStiff * (1 + camPanic * 3), c = 2 * CT.heliDamp * CT.heliStiff * (1 + camPanic);
    // it knows where its spot is heading (so it keeps up), but still drifts and overshoots
    tmpV.subVectors(heliWant, heliPrevWant).multiplyScalar(1 / Math.max(dt, 1e-4));
    if (tmpV.length() > 80) tmpV.setLength(80);
    heliWantVel.lerp(tmpV, ease(3, dt)); // smoothed, so framing wobbles don't become shakes
    heliAcc.subVectors(heliWant, heliPos).multiplyScalar(k).add(tmpV.subVectors(heliWantVel, heliVel).multiplyScalar(c));
    heliVel.addScaledVector(heliAcc, dt); heliPos.addScaledVector(heliVel, dt);
    heliAccS.lerp(heliAcc, ease(1.5, dt)); // what the lean and nose dip feel: smoothed acceleration
    heliLook.lerp(camTarget, ease(CT.heliLook * (1 + camPanic * 2), dt));
  }
  // hard floor: whatever the spring does, never inside the road, its banks or the ground
  // ...and never below the cars it is filming (looking up at them from under a bank loses them)
  // (except the lava flow shot, which looks back up the face from below on purpose)
  const floorY = Math.max(camRoadTop(heliPos.x, heliPos.z, 4), camLava ? -1e9 : camTarget.y) + CT.floorGap;
  // (not on the corkscrew's axis: it's clear by construction, and a road passing over the tube would lift it into the twisted deck)
  if (heliPos.y < floorY && !(camTube && camRailBlend > 0.99)) { heliPos.y = floorY; if (heliVel.y < 0) heliVel.y = 0; }
  // a hill or bank between the camera and the cars: tilt up over it
  let blocked = 0;
  if (flying && CT.seeThrough) for (let k = 1; k <= 4; k++) { // (not right next to the cars: that is their own road)
    tmpV.copy(heliPos).lerp(camTarget, k / 6);
    if (camRoadTop(tmpV.x, tmpV.z, 0) + 1 > tmpV.y) { blocked = 1; break; }
  }
  camOcc += ((blocked ? 0.35 : 0) - camOcc) * ease(blocked ? 2 : 0.5, dt);
  // turbulence and landing shake
  const sw = flying ? CT.sway : 0, sh = camShake;
  camShake *= Math.exp(-CT.shakeFade * dt);
  camera.position.set(
    heliPos.x + (Math.sin(camT * 0.9) + Math.sin(camT * 2.3 + 1) * 0.3) * sw + Math.sin(camT * 41) * sh,
    heliPos.y + Math.sin(camT * 1.3 + 2) * sw * 0.5 + Math.sin(camT * 53 + 1) * sh,
    heliPos.z + (Math.sin(camT * 0.7 + 4) + Math.sin(camT * 1.9 + 3) * 0.3) * sw + Math.sin(camT * 37 + 2) * sh);
  camera.lookAt(flying ? heliLook : camTarget);
  // lean into sideways acceleration, dip the nose when speeding up
  let wantRoll = 0, wantTrim = 0;
  if (flying) {
    camAxes();
    wantRoll = clamp(-heliAccS.dot(camR) * CT.heliBank, -CT.bankMax, CT.bankMax) + Math.sin(camT * 0.8 + 3) * CT.swayTurn;
    wantTrim = clamp((heliAccS.x * Math.sin(camYaw) + heliAccS.z * Math.cos(camYaw)) * CT.heliTrim, -0.08, 0.08) + Math.sin(camT * 1.1) * CT.swayTurn * 0.6;
  }
  // in Starport's corkscrew the camera turns with the road (stepped the short way round: a full turn is no turn)
  camTubeRollNow += wrapAng(camTubeRoll * CT.tubeRoll - camTubeRollNow) * ease(3, dt); camTubeRollNow = wrapAng(camTubeRollNow);
  camRoll += (wantRoll - camRoll) * ease(1.5, dt); camTrim += (wantTrim - camTrim) * ease(1.5, dt);
  if (camRoll || camTubeRollNow) camera.rotateZ(camRoll + camTubeRollNow);
  if (camTrim) camera.rotateX(-camTrim);
}
function setFov(f, dt) {
  camFov += (f - camFov) * ease(CT.fovSpring * (camRailBlend > 0.3 && f > camFov ? 3 : 1), dt); // on the camera track, open the lens quickly to keep cars in
  if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
}

const camPts = []; let camLeadP = null;
function updateCamera(dt) {
  camInputTick();
  if (CT.onlyChase && settings.cam !== 'director') settings.cam = 'director'; // (an old saved style, or R3 pressed, can't move it off the chase)
  let want = new T.Vector3(), dist, wantY = camTarget.y, fov = 50;
  const alive = activeCars().filter(c => c.alive && !c.falling);
  if (camFocus) {
    // slow orbit round the car in focus (winner, knock-outs)
    want.copy(camFocus.pos); dist = state === 'matchEnd' ? 20 : 24; wantY = camGroundY(camFocus.idx);
    // the car to show is far away (it was moved, or the camera was over the other side): cut straight to it
    if (Math.hypot(camTarget.x - want.x, camTarget.z - want.z) > 150) { camTarget.set(want.x, wantY, want.z); camDist = dist; camRigOn = false; }
    camT += dt;
    if (settings.cam !== 'classic') { camYaw = wrapAng(camYaw + dt * 0.35); camPitch += (0.6 - camPitch) * ease(1, dt); }
    camRoadYaw = camYaw; camYawOff = 0; camYawOffV = 0; camPitchV = 0; camPrevYaw = camYaw;
    camSwing = 0; fov = 48;
  } else if (alive.length) {
    const lead = alive.reduce((a, b) => (b.prog > a.prog ? b : a));
    const last = alive.reduce((a, b) => (b.prog < a.prog ? b : a));
    // race moments: cars in the air, hard landings, the last car near the edge
    let air = 0, danger = 0;
    for (const c of alive) {
      if (c.air && (c.y || 0) > 0.6) air = 1;
      if (c._camAir && !c.air && settings.cam !== 'classic') { const v = Math.abs(c._camVy || 0); if (v > CT.landHard) camShake = Math.max(camShake, Math.min(1, (v - CT.landHard) / 10) * CT.landShake); }
      c._camAir = c.air; c._camVy = c.vy;
    }
    // danger: the last car is near the edge, or the pack is stretched so far the camera is nearly at full zoom
    // danger: the last car is actually at the edge of the screen (its warning is showing)
    if (alive.length > 1) danger = Math.max(last.warn || 0, Math.min(1, (last.off || 0) / 1.2));
    camAir += (air - camAir) * ease(air ? 3 : 1.2, dt);
    // a split: some cars well off the road (a shortcut) while others are on it
    let off = 0;
    // a track can name its own shortcut (Tsunami Beach: seabedCut() while the seabed is open)
    const cut = typeof seabedCut === 'function' ? seabedCut() : null;
    camCutMid = cut && cut.mid && cut.cars && cut.cars.length ? cut.mid : null;
    if (camCutMid) off = cut.cars.length;
    else if (alive.length > 1) for (const c of alive) { const n = nearestOnTrack(c.pos.x, c.pos.z); if (n.d > ROAD_W + (SH[n.i] || SHOULDER) + CT.splitOff) off++; }
    camSplit += ((off > 0 && off < alive.length ? 1 : 0) - camSplit) * ease(off ? 3 : 1.4, dt);
    const leadSpeed = lead.vel.length();
    // the camera track's spot for the pack's place on the loop (slides smoothly, wraps round)
    const rk = settings.cam === 'director' && camRailKeys();
    if (rk) {
      // the leader's place on the loop (if its place is stale, e.g. it was just put somewhere, find it again)
      const lp = P[((lead.idx % N) + N) % N];
      const u = (Math.hypot(lp.x - lead.pos.x, lp.z - lead.pos.z) > 40 ? nearestOnTrack(lead.pos.x, lead.pos.z).i : lead.idx) / N; camRailNow.lead = lead.pos;
      // (a very fast leader, e.g. boosting or rammed over a jump, would leave the sliding spot behind: lead it by the
      // extra speed above railFastFrom, so the spot keeps up instead of lagging further and further back)
      const uLead = u + Math.max(0, leadSpeed - CT.railFastFrom) / Math.max(0.1, CT.railSlide) / (N * SPACING);
      let du = uLead - camRailU; du -= Math.round(du);
      // a new round or a car put somewhere else: jump straight there (a cut), no slide across the map
      if (camRailU < 0 || camRailNow.track !== curTrack.id || Math.abs(du) * SPACING * N > 80) { camRailU = u; camRailNow.cut = true; }
      else camRailU = (camRailU + du * ease(CT.railSlide, dt) + 1) % 1;
      camRailPrev.copy(camRailNow.pos);
      const r = camRailAt(rk, camRailU, camRailNow.pos);
      // how fast the spot itself is moving (it slides along with the pack): the 'about to pass the camera' check allows for it
      if (camRailNow.cut) camRailVel.set(0, 0, 0); else camRailVel.lerp(tmpV.subVectors(camRailNow.pos, camRailPrev).multiplyScalar(1 / Math.max(dt, 1e-4)), ease(4, dt));
      camRailNow.on = true; camRailNow.fov = r.fov; camRailNow.key = r.i; camRailNow.mode = r.mode; camRailNow.track = curTrack.id;
    } else { camRailNow.on = false; camRailU = -1; }
    // Volcano Run: while the lava flow chases the pack down the face, the camera's spot is low on the road
    // ahead of the pack (it slides along with them), looking back up at the cars and the lava behind them
    const vf = rk && curTrack.id === 'volcano' && window.__volcano, fl = vf && vf.flow;
    // Starport: cars in the corkscrew: the camera rides its axis, behind the last car in it, looking down the tube
    const tb = curTrack.id === 'starport' && typeof STARPORT !== 'undefined' && STARPORT.tube;
    camTube = false; camTubeRoll = 0;
    if (rk && tb && CT.tubeCam > 0) {
      // (until the camera itself, tubeBack behind the last car, is out of the far end)
      const inTube = k => { let d = k - tb.k0; if (d < -N / 2) d += N; if (d > N / 2) d -= N; return d >= -15 / SPACING && d <= tb.len + (CT.tubeBack + 10) / SPACING; };
      let back = null, any = false; for (const c of alive) { if (inTube(c.idx)) any = true; if (!back || c.prog < back.prog) back = c; }
      if (any) {
        camTube = true;
        const bk = ((back.idx % N) + N) % N, along = (back.pos.x - P[bk].x) * TAN[bk].x + (back.pos.z - P[bk].z) * TAN[bk].z; // (smooth, not sample by sample)
        camKeyWorld({ f: (bk + along / SPACING) / N - CT.tubeBack / (N * SPACING), s: 0, b: 0, h: STARPORT.tubeR || 9 }, camRailNow.pos);
        camRailNow.fov = 62; camRailNow.mode = 'rail';
        // the road's roll at the camera's own spot, blended between samples (stepping sample by sample shudders)
        const cf = bk + along / SPACING - CT.tubeBack / SPACING, c0 = Math.floor(cf), ct = cf - c0, w = k => ((k % N) + N) % N;
        camTubeRoll = typeof spRoll === 'function' ? spRoll(w(c0)) + wrapAng(spRoll(w(c0 + 1)) - spRoll(w(c0))) * ct : 0;
      }
    }
    // Tsunami Beach: anyone flying the sign ramp holds the wide shot (and a moment after they land)
    camSignFly = alive.some(c => c.bsFly) ? CT.signHold : Math.max(0, camSignFly - dt);
    // ...from a fixed spot behind and above the ramp lip, looking down the whole flight to the landing
    const bs = camSignFly > 0 && window.__bsign && window.__bsign.bsign;
    if (bs && bs.F && bs.G && rk) {
      const dx = bs.G.x - bs.F.x, dz = bs.G.z - bs.F.z, l = Math.hypot(dx, dz) || 1;
      camRailNow.pos.set(bs.F.x - dx / l * CT.signBack, (bs.baseY || 0) + CT.signHigh, bs.F.z - dz / l * CT.signBack);
      camRailNow.fov = 62; camRailNow.mode = 'rail';
    }
    const lavaWas = camLava;
    camLava = !!(fl && vf.phase === 'erupting' && fl.on && !fl.done && lead.idx > fl.front && lead.idx <= fl.stop + 40 / SPACING);
    // (straight in with a cut: gliding there would fly the camera through the pack)
    if (camLava && !lavaWas && settings.cam === 'director' && alive.length > 2) { camRailNow.cut = true; camLavaCut = true; }
    if (camLava) {
      camKeyWorld({ f: camRailU + CT.lavaAhead / (N * SPACING), s: CT.lavaSide, b: 0, h: CT.lavaHigh }, camRailNow.pos);
      camRailNow.fov = CT.lavaFov; camRailNow.mode = 'rail';
      const k = Math.min(N - 1, Math.max(0, Math.floor(fl.front)));
      camLavaP.set(P[k].x, (P[k].y || 0) + 2, P[k].z);
      if ((last.idx - fl.front) * SPACING > CT.lavaShow) camLavaP.y = NaN; // too far behind to show
    }
    fov = steerCamera(dt, lead.idx, leadSpeed, { alive: alive.length, danger, f: lead.idx / N }) || 50;
    // aim: centre of the pack, pulled towards the leader (or the last car), leaning along the road
    const fx = Math.sin(camRoadYaw), fz = Math.cos(camRoadYaw);
    let cx = 0, cz = 0; for (const c of alive) { cx += c.pos.x; cz += c.pos.z; } cx /= alive.length; cz /= alive.length;
    // in a split, aim at the middle of everyone (no pull to the leader), so the camera takes a central line
    const pull = CT.leaderPull * (1 - camSplit);
    let tx = cx * (1 - pull) + lead.pos.x * pull, tz = cz * (1 - pull) + lead.pos.z * pull;
    if (settings.cam === 'classic') {
      tx += clamp(lead.vel.x * 0.4, -12, 12); tz += clamp(lead.vel.y * 0.4, -12, 12);
    } else {
      const lean = camLava ? 0 : Math.min(CT.leanMax, leadSpeed * CT.lean) * (1 - camAimBias) * (1 - camSplit); tx += fx * lean; tz += fz * lean;
    }
    tx += (last.pos.x + fx * 6 - tx) * camAimBias; tz += (last.pos.z + fz * 6 - tz) * camAimBias;
    let gy = 0; for (const c of alive) gy += camGroundY(c.idx); gy /= alive.length;
    gy = gy * (1 - CT.leaderPull) + camGroundY(lead.idx) * CT.leaderPull;
    wantY = gy + (camGroundY(lead.idx + CT.hillAhead / SPACING) - gy) * CT.hillBlend;
    wantY += (camGroundY(last.idx) - wantY) * camAimBias;
    // cars up on something above the road (Starport's ship decks, the roof routes): aim that much higher, so the camera isn't left skimming it
    let up = 0; for (const c of alive) up += Math.max(0, Math.min(12, Math.max(c.gy || 0, (c.gy || 0) + (c.air ? 0 : c.y || 0)) - camGroundY(c.idx))); wantY += up / alive.length;
    // anchored on the shortcut's middle while cars are on it
    if (camCutMid && camSplit > 0.01) { tx += (camCutMid.x - tx) * camSplit * 0.5; tz += (camCutMid.z - tz) * camSplit * 0.5; }
    // the eruption shot: the aim leans towards the crater going off, and the crater stays in the picture
    const vt = curTrack.id === 'volcano' && window.__volcano && window.__volcano.track, cr = vt && camDir.shot === 'blow' && vt().VOLC.crater;
    camBlowOn = !!cr;
    if (cr) { camBlowP.set(cr.x, cr.y + 8, cr.z); tx += (cr.x - tx) * CT.blowAim; tz += (cr.z - tz) * CT.blowAim; wantY += (cr.y - wantY) * CT.blowAim; }
    // the lava flow shot: the aim leans back towards the lava front
    if (camLava && !isNaN(camLavaP.y)) { tx += (camLavaP.x - tx) * CT.lavaAim; tz += (camLavaP.z - tz) * CT.lavaAim; wantY += (camLavaP.y - wantY) * CT.lavaAim; }
    want.set(tx, wantY, tz);
    // pull back until every car (at its real height) and the road ahead of the leader fit the frame
    camPts.length = 0;
    for (const c of alive) { const p = (c._camP = c._camP || new T.Vector3()); p.set(c.pos.x, (c.gy || 0) + (c.y || 0) + 0.6, c.pos.z); camPts.push(p); }
    // (in Starport's corkscrew the cars are drawn rolled round the tube: frame them where they're drawn)
    for (const c of alive) if (c.spRolled && c.mesh) c._camP.copy(c.mesh.group.position);
    if (settings.cam !== 'classic' && CT.leadRoom > 0) {
      const ai = Math.round(lead.idx + CT.leadRoom / SPACING), ap = P[((ai % N) + N) % N];
      const p = (camLeadP = camLeadP || new T.Vector3()); p.set(ap.x, (ap.y || 0) + 0.6, ap.z); camPts.push(p);
    }
    if (camLava && !isNaN(camLavaP.y)) camPts.push(camLavaP); // the lava front behind the pack
    if (camBlowOn) camPts.push(camBlowP); // the crater going off
    // measured from where the camera is aiming now (it lags the pack), so the framing is never late
    const aim = tmpV.clone().copy(camTarget);
    const needD = frameDistance(camPts, aim) + CT.zoomMargin;
    camStretch = needD / CT.zoomMax;
    dist = clamp(needD, camZoomMin * CT.closeness, Math.max(camZoomMin, CT.zoomMax * (1 + camSplit * 0.3)) * CT.closeness); // a split may spread wider; a set wide shot may go past the usual limit
    // safety net: if the flying camera has let a car near the edge, pull back hard
    let worst = 0;
    for (const p of camPts) { if (p === camLeadP && camRailNow.riding) continue; tmpV.copy(p).project(camera); worst = Math.max(worst, Math.abs(tmpV.x), Math.abs(tmpV.y)); }
    camPanic += ((worst > CT.safeEdge ? 1 : 0) - camPanic) * ease(worst > CT.safeEdge ? 6 : 1.5, dt);
    dist *= 1 + camPanic * 0.25;
    // the camera track: sit on it, opening the lens to keep everyone in; if even the widest lens can't
    // (a car right beside or behind the camera), let Director's own spot take over until it can
    let railWant = 0;
    const railStrict = CT.railStrict && camRailNow.riding && !camTube && !camLava;
    if (camRailNow.riding) {
      // (the road ahead of the leader isn't counted: a camera set ahead of the pack looks back down it anyway)
      const lens = camRailLens(camLeadP ? camPts.filter(p => p !== camLeadP) : camPts); camRailNow.lens = lens;
      // ...and where the cars will be in a second: leave in good time before one passes beside or behind the camera
      camRailAhead.length = 0;
      alive.forEach((c, i) => { const q = (camRailAheadP[i] = camRailAheadP[i] || new T.Vector3()); q.set(c.pos.x + (c.vel.x - camRailVel.x) * CT.railLook, (c.gy || 0) + 0.6, c.pos.z + (c.vel.y - camRailVel.z) * CT.railLook); camRailAhead.push(q); });
      const soon = camLava || camTube || camSignFly > 0 ? lens : camRailLens(camRailAhead); camRailNow.soon = soon; // (the lava shot's spot slides along ahead of the cars)
      if (railStrict) {
        // strict (Quentin 12-17: "be more ruthless"): the camera stays where its track says as long as the leader
        // fits; the lens opens only a little for the rest, and a car that drops out of the picture is knocked out
        const lensL = camRailLens([lead._camP]), soonL = camRailLens([camRailAheadP[alive.indexOf(lead)]]);
        if (lensL > 0 && lensL <= CT.railFovMax && soonL > 0 && soonL <= CT.railFovMax + 10) { railWant = 1; camRailFit = Math.max(fov, lensL, Math.min(lens > 0 ? lens : fov, fov + CT.railWiden)); }
      } else if (lens > 0 && lens <= CT.railFovMax && soon > 0 && soon <= CT.railFovMax + 10) { railWant = 1; camRailFit = Math.max(fov, lens); }
      else if (camTube) { railWant = 1; camRailFit = CT.railFovMax; } // in the corkscrew the axis is the only safe place: stay on it, lens wide open
    }
    if (camPanic > 0.5 && !camLavaCut && !camTube && !railStrict) railWant = 0; // a car near the edge anyway: Director's framing takes over
    if (camLavaCut) { if (railWant) { camRailBlend = 1; camRigOn = false; camPanic = 0; } else camLavaCut = false; }
    camRailBlend += (railWant - camRailBlend) * ease(railWant ? CT.railFollow * 0.6 : CT.railFollow * 2.5, dt);
    if (camRailBlend > 0.001) {
      // ...and while it travels on or off the track, the lens also covers everyone from where it really is now
      let now = camRailLens(camLeadP ? camPts.filter(p => p !== camLeadP) : camPts, camera.position);
      if (railStrict) now = Math.max(Math.min(now > 0 ? now : fov, fov + CT.railWiden), camRailLens([lead._camP], camera.position));
      const want = Math.min(CT.railFovMax, Math.max(fov, camRailFit, now));
      fov += (want - fov) * Math.min(1, camRailBlend * 3);
    }
  } else { want.copy(camTarget); dist = camDist; camRailBlend = 0; }
  const k = ease(camFocus ? CT.focusSpring : CT.followSpring, dt);
  const y0 = camTarget.y;
  camTarget.lerp(want, k);
  camTarget.y = y0 + (wantY - y0) * ease(CT.groundSpring, dt);
  if (camLavaCut) { camTarget.set(want.x, wantY, want.z); camFov = fov; camLavaCut = false; } // the cut into the lava flow shot
  // pull out fast (never lose a car), settle back in slowly
  camDist += (dist - camDist) * ease(dist > camDist ? CT.zoomOutSpring : (camRailNow.riding ? Math.max(CT.zoomSpring, CT.railFollow) : CT.zoomSpring), dt);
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
  else fov = steerCamera(dt, k, 20, { alive: 4, danger: 0 }) || 50;
  setFov(fov, dt);
  placeCamera(camDist, dt);
}

// ---------- Shot picker (dev builds): choose the shots yourself, then make them the cues ----------
// A bar of shot buttons along the bottom (🎬 opens it; keys 1-9 on the TV, 0 = Auto). While a shot
// is picked, Director shows it and the game counts how long each shot was used on each named part
// of the track, over as many runs as you like. "Use my picks" turns the most-used shot per part into
// that track's cues on this device; "Copy picks" gives text to paste to Claude to build them in.
const PICK_SHOTS = ['wide', 'close', 'chase', 'sweep', 'flyby', 'ground', 'crane', 'reveal', 'jump'];
const CAM_PICKS_KEY = 'doozie-cam-picks', CAM_CUES_KEY = 'doozie-cam-cues';
const camPick = { shot: '', open: false, bar: null, toggle: null, saveT: 0 };
let camPicks = {}, camSavedCues = {};
try { camPicks = JSON.parse(localStorage.getItem(CAM_PICKS_KEY) || '{}') || {}; } catch (e) {}
try { camSavedCues = JSON.parse(localStorage.getItem(CAM_CUES_KEY) || '{}') || {}; } catch (e) {}
function camPickRecord(f, dt) {
  if (state !== 'race' || !curTrack) return;
  const cue = camCue(f); if (!cue) return;
  const t = (camPicks[curTrack.id] = camPicks[curTrack.id] || {}), s = (t[cue.sec] = t[cue.sec] || {});
  s[camPick.shot] = (s[camPick.shot] || 0) + dt;
  if ((camPick.saveT += dt) > 2) { camPick.saveT = 0; try { localStorage.setItem(CAM_PICKS_KEY, JSON.stringify(camPicks)); } catch (e) {} }
}
// the most-used shot on each part of a track
function camPickBest(trackId) {
  const out = {}, t = camPicks[trackId] || {};
  for (const sec in t) { let best = '', bt = 0; for (const sh in t[sec]) if (t[sec][sh] > bt) { bt = t[sec][sh]; best = sh; } if (best && bt >= 1) out[sec] = best; }
  return out;
}
function camPickSet(shot) {
  if (shot && settings.cam !== 'director') { settings.cam = 'director'; if (typeof buildMenu === 'function') buildMenu(); }
  camPick.shot = shot;
  if (typeof toast === 'function') toast(shot ? `Shot: <b>${DIR_NAMES[shot]}</b> (recording your picks)` : 'Shots: <b>Auto</b> (Director chooses)');
  camPickPaint();
}
function camPickUse() {
  if (!curTrack) return;
  try { localStorage.setItem(CAM_PICKS_KEY, JSON.stringify(camPicks)); } catch (e) {}
  const best = camPickBest(curTrack.id), n = Object.keys(best).length;
  if (!n) { toast('No picks yet on this track: pick some shots while racing first'); return; }
  camSavedCues[curTrack.id] = best;
  try { localStorage.setItem(CAM_CUES_KEY, JSON.stringify(camSavedCues)); } catch (e) {}
  camPick.shot = ''; camPickPaint();
  toast(`Director now uses your picks for <b>${n}</b> part${n === 1 ? '' : 's'} of ${curTrack.name || curTrack.id}`);
}
function camPickText() {
  const lines = ['Camera picks (seconds each shot was used on each part of the track):'];
  for (const tid in camPicks) {
    lines.push(`${tid}:`);
    const best = camPickBest(tid);
    for (const sec in camPicks[tid]) {
      const all = Object.entries(camPicks[tid][sec]).sort((a, b) => b[1] - a[1]).map(([sh, t]) => `${DIR_NAMES[sh] || sh} ${t.toFixed(0)}s`).join(', ');
      lines.push(`  ${sec} -> ${best[sec] ? DIR_NAMES[best[sec]] : '-'}   (${all})`);
    }
  }
  lines.push('cues: ' + JSON.stringify(Object.fromEntries(Object.keys(camPicks).map(t => [t, camPickBest(t)]))));
  return lines.join('\n');
}
function camPickCopy() {
  const text = camPickText();
  const done = m => toast(m);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done('Picks copied: paste them into the chat with Claude'), () => { console.log(text); done('Could not copy: picks are in the console'); });
  else { console.log(text); done('Picks are in the console'); }
}
function camPickClear() {
  if (curTrack) { delete camPicks[curTrack.id]; delete camSavedCues[curTrack.id]; }
  try { localStorage.setItem(CAM_PICKS_KEY, JSON.stringify(camPicks)); localStorage.setItem(CAM_CUES_KEY, JSON.stringify(camSavedCues)); } catch (e) {}
  camPick.shot = ''; camPickPaint(); toast('Picks cleared for this track: back to the built-in cues');
}
function camPickBuild() {
  const box = document.createElement('div');
  box.id = 'camPickBar';
  box.style.cssText = 'position:fixed;left:50%;bottom:calc(max(10px,env(safe-area-inset-bottom)) + 40px);transform:translateX(-50%);z-index:60;display:none;flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;gap:5px;max-width:' + (IS_TOUCH ? '64vw' : 'min(96vw,1100px)') + ';padding:5px;border-radius:14px;background:rgba(10,20,40,.72)';
  const add = (label, fn, key) => {
    const b = document.createElement('button');
    b.textContent = label; if (key) b.dataset.shot = key;
    b.style.cssText = 'flex:none;white-space:nowrap;font:700 ' + (IS_TOUCH ? 12 : 13) + 'px system-ui,sans-serif;color:#fff;background:rgba(255,255,255,.12);border:2px solid rgba(255,255,255,.35);border-radius:12px;padding:' + (IS_TOUCH ? '5px 7px' : '6px 9px') + ';touch-action:pan-x';
    // click (not pointerdown) so a finger can still swipe the row sideways
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fn(); });
    b.addEventListener('pointerdown', e => e.stopPropagation());
    box.appendChild(b); return b;
  };
  add('Auto', () => camPickSet(''), 'auto');
  PICK_SHOTS.forEach((sh, i) => add(`${i + 1} ${DIR_NAMES[sh]}`, () => camPickSet(sh), sh));
  add('✓ Use my picks', camPickUse);
  add('⧉ Copy picks', camPickCopy);
  add('✕ Clear', camPickClear);
  document.body.appendChild(box);
  camPick.bar = box;
}
function camPickPaint() {
  if (!camPick.bar) return;
  camPick.bar.style.display = camPick.open ? 'flex' : 'none';
  for (const b of camPick.bar.querySelectorAll('button[data-shot]')) {
    const on = (b.dataset.shot === 'auto' && !camPick.shot) || b.dataset.shot === camPick.shot;
    b.style.background = on ? 'rgba(255,200,40,.9)' : 'rgba(255,255,255,.12)'; b.style.color = on ? '#111' : '#fff';
  }
  if (camPick.toggle) camPick.toggle.style.background = camPick.open ? 'rgba(255,200,40,.85)' : 'rgba(10,20,40,.7)';
}
// (the 1-9 shot picker keys were removed 12-19: Quentin wants no in-game camera controls)

// ---------- Dev-build camera label + final view ----------
// (C / R3 / the camera button no longer switch camera style: Quentin 12-19, plain chase cam only)
let camBtn = null;
let camFinal = (() => { try { return localStorage.getItem('doozie-final-view') === '1'; } catch (e) { return false; } })(), camFinalPadWas = false;
function camFinalSet(on) {
  camFinal = on; document.body.classList.toggle('finalView', on);
  const fb = document.getElementById('camFinalBtn'); if (fb) fb.textContent = on ? '👁' : '👁 Final view';
  try { localStorage.setItem('doozie-final-view', on ? '1' : '0'); } catch (e) {}
}
addEventListener('keydown', e => { if (e.code === 'F9' && typeof IS_DEV !== 'undefined' && IS_DEV && !(e.target && e.target.closest && e.target.closest('input,textarea')) && document.getElementById('camFinalBtn')) camFinalSet(!camFinal); });
function camNextTrack() {
  const ids = TRACKS.map(t => t.id), cur = (curTrack && curTrack.id) || settings.track, next = ids[(ids.indexOf(cur) + 1) % ids.length];
  const u = new URL(location.href); u.searchParams.set('track', next); location.href = u.toString();
}
function camInputTick() {
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  if (!camBtn && typeof IS_DEV !== 'undefined' && IS_DEV) {
    camBtn = document.createElement('button');
    camBtn.id = 'camStyleBtn';
    camBtn.style.cssText = 'font:700 14px system-ui,sans-serif;color:#fff;background:rgba(10,20,40,.7);border:2px solid rgba(255,255,255,.5);border-radius:18px;padding:6px 14px;touch-action:manipulation';
    // the 🎬 picker toggle and the 🎥 style button sit together, bottom centre (clear of the touch pads)
    const row = document.createElement('div');
    row.style.cssText = 'position:fixed;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;display:flex;gap:6px;align-items:center';
    document.body.appendChild(row);
    camBtn.style.pointerEvents = 'none'; // just a label now: the numbered section the leader is in
    // 🎬 opens the shot picker bar
    camPickBuild();
    const tg = camPick.toggle = document.createElement('button');
    tg.textContent = '🎬'; tg.title = 'Pick the shots yourself';
    tg.style.cssText = 'font:700 16px system-ui,sans-serif;color:#fff;background:rgba(10,20,40,.7);border:2px solid rgba(255,255,255,.5);border-radius:18px;padding:5px 12px;touch-action:manipulation';
    tg.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); camPick.open = !camPick.open; camPickPaint(); });
    row.appendChild(camBtn); // 🎬 shot picker no longer shown
    row.id = 'camRow';
    // 🗺 the next track (Quentin couldn't type ?track= on the TV): reloads straight into a race there
    const tb = document.createElement('button'); tb.id = 'camTrackBtn'; tb.style.cssText = tg.style.cssText + ';white-space:nowrap;font-size:14px';
    tb.textContent = '🗺 ' + ((curTrack && curTrack.name) || 'Track'); tb.title = 'Next track';
    tb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); camNextTrack(); });
    // 👁 Final view: hides every dev label and button, so the screen looks as players will see it (pad D-pad up, key F9)
    const fb = document.createElement('button'); fb.id = 'camFinalBtn'; fb.style.cssText = tg.style.cssText + ';white-space:nowrap;font-size:14px'; fb.textContent = '👁 Final view'; fb.title = 'Final view: hide the dev labels (D-pad up / F9)';
    fb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); camFinalSet(!camFinal); });
    row.appendChild(tb); row.appendChild(fb);
    const st = document.createElement('style');
    st.textContent = 'body.finalView #devTag,body.finalView #devUpdate,body.finalView #devFull,body.finalView #camPickBar,body.finalView #camRow>*:not(#camFinalBtn){display:none!important}' +
      'body.finalView #camFinalBtn{opacity:.18;font-size:12px!important;padding:3px 8px!important}';
    document.head.appendChild(st);
    camFinalSet(camFinal);
  }
  // final view toggle on a controller (D-pad up, in a race) and F9
  if (camBtn && ['race', 'countdown', 'roundEnd'].includes(state)) {
    let up = false; for (const p of ps || []) if (p && p.connected && p.buttons[12] && p.buttons[12].pressed) up = true;
    if (up && !camFinalPadWas) camFinalSet(!camFinal);
    camFinalPadWas = up;
  }
  if (camBtn) {
    // dev builds: show the style, and in Director the shot it's on, so you can say which one you liked
    let t = '📍';
    // ...and the numbered section the leader is in, so a shot can be asked for by section ("7: low behind")
    const secs = curTrack && curTrack.sections, sf = camRailU >= 0 ? camRailU : -1;
    if (secs && sf >= 0 && state === 'race') { const si = secs.findIndex(q => sf >= q.from && sf < q.to); if (si >= 0) t += ` ${si + 1} ${secs[si].name}`; }
    if (camBtn.textContent !== t) camBtn.textContent = t;
  }
}
