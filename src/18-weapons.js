// ---------- Weapons & pickups ----------
// Crates sit across the road at a few spots each lap. Drive through one with empty hands and you
// get a random item (cars at the back get the nastier ones). Press FIRE to use it.
// Everything here pushes, spins or slows cars; the camera and the edges do the knocking out.
const ITEMS = {
  oil:     { icon: '🛢️', name: 'Oil slick',     ammo: 1 },
  mine:    { icon: '💣', name: 'Mines',         ammo: 2 },
  missile: { icon: '🚀', name: 'Missile',       ammo: 1 },
  homing:  { icon: '🎯', name: 'Homing missile', ammo: 1 },
  gun:     { icon: '🔫', name: 'Machine gun',   ammo: 1 },
  flame:   { icon: '🔥', name: 'Flamethrower',  ammo: 1 },
  mortar:  { icon: '☄️', name: 'Mortar',        ammo: 3 },
  drum:    { icon: '🧨', name: 'Drum bomb',     ammo: 1 },
  shock:   { icon: '💥', name: 'Shockwave',     ammo: 1 },
  shield:  { icon: '🛡️', name: 'Shield',        ammo: 1 },
  ram:     { icon: '🐏', name: 'Ram boost',     ammo: 1 },
  punch:   { icon: '🥊', name: 'Side punch',    ammo: 2 }, // a glove on a spring: shoves the car beside you sideways
  // super weapons: only turn up in the middle of the road for cars well behind (see pickupFor)
  nuke:    { icon: '☢️', name: 'Nuke',          ammo: 1, super: true },
  swarm:   { icon: '🐝', name: 'Missile swarm', ammo: 1, super: true },
};
// weights by race position: [leader … last]
const ROLL = {
  front: { oil: 4, mine: 4, drum: 3, shield: 3, gun: 2, missile: 2, flame: 2, mortar: 1, shock: 1, homing: 0, ram: 1, nuke: 0, swarm: 0, punch: 2 },
  back:  { oil: 0, mine: 0.5, drum: 0.5, shield: 1, gun: 2, missile: 4, flame: 3, mortar: 4, shock: 3, homing: 3, ram: 3, nuke: 0, swarm: 0, punch: 2 },
  gold:  { oil: 0, mine: 0, drum: 0, shield: 1, gun: 1, missile: 2, flame: 1, mortar: 3, shock: 3, homing: 4, ram: 2, nuke: 0, swarm: 0, punch: 3 }, // gold crates, whoever you are
};
// Crate rows: a track can set its own with crates: [0.1, 0.4, ...] (fractions of a lap) in its TRACKS entry
const CRATE_SPOTS = [0.08, 0.25, 0.42, 0.58, 0.75, 0.92];
// How hits feel. Read live; sliders in the Feel Lab / dev menu.
TUNING.weapons = {
  shake: 0.55,     // camera thump from a big blast near the action, metres
  flash: 1,        // size of the white flash ball (0 = off)
  ring: 1,         // size of the shockwave ring on the ground (0 = off)
  scorch: 9,       // seconds a scorch mark stays on the road (0 = off)
};
TUNING_RANGES.weapons = {
  shake: [0, 2, 0.05, 'Blast camera thump'],
  flash: [0, 2, 0.05, 'Blast flash size'],
  ring: [0, 2, 0.05, 'Blast shockwave ring size'],
  scorch: [0, 30, 1, 'Scorch mark time (s)'],
};
// Mortar (Quentin 12-19: "it keeps killing whoever uses it"): the shell lands well ahead of where the
// firer will be when it comes down, leads its target by the whole flight time, and never hurts its owner.
TUNING.mortar = { flight: 1.2, ahead: 30, apex: 22, spare: 1 };
TUNING_RANGES.mortar = {
  flight: [0.5, 3, 0.05, 'Mortar: flight time (s)'],
  ahead: [5, 80, 1, 'Mortar: lands at least this far ahead of you (m)'],
  apex: [5, 50, 1, 'Mortar: arc height (m)'],
  spare: [0, 1, 1, 'Mortar: never hits its owner (1 = on)'],
};
let blastSpare = null; // a car the current blast leaves alone (the mortar's owner)
// Flamethrower afterburner (Quentin 12-19: the flamethrower "should actually speed up the car as well"):
// the jet of fire out of the back pushes the car along, and it can go faster than its normal top speed.
TUNING.flame = { time: 1.8, kick: 14, push: 22, top: 1.35 };
TUNING_RANGES.flame = {
  time: [0.5, 4, 0.1, 'Flamethrower: how long it burns (s)'],
  kick: [0, 40, 1, 'Flamethrower: speed kick when lit (m/s)'],
  push: [0, 60, 1, 'Flamethrower: push while burning (m/s²)'],
  top: [1, 2, 0.05, 'Flamethrower: top speed while burning (×)'],
};
// Smart pickups: what a pickup on the road turns into depends on who's driving up to it.
TUNING.pickups = {
  look: 45,         // metres: a road pickup shows the weapon for the nearest car coming up to it within this
  superFrom: 0.5,   // share of the field you must be behind before road pickups offer super weapons (0.5 = back half)
  superGap: 25,     // ...and at least this many metres behind the leader
  superEvery: 14,   // seconds between super weapons for the whole race (so they stay special)
  mound: 2.2,       // height of the raised detour the good weapons sit on, metres (0 = flat)
  moundR: 8,        // radius of that mound, metres
  hold: 1,          // seconds after the last car has gone by before a road pickup may choose a new weapon
  back: 4,          // seconds before a picked-up weapon box comes back (gold ones take 2.25 times as long)
  hideScale: 1.7,   // how big the hideout props are (Quentin 12-19: "much bigger")
  hideR: 4.5,       // metres: drive this close to a hideout and it bursts open (and you get the weapon)
  mix: 1,           // road pickups pick their weapon for the car coming up to it, by race position (0 = always the same weapon)
  repeat: 1,        // 1 = a car never gets the same weapon twice in a row from the road
};
TUNING_RANGES.pickups = {
  look: [10, 120, 1, 'Pickup: changes for cars within (m)'],
  superFrom: [0, 1, 0.05, 'Super weapons from (share of field behind)'],
  superGap: [0, 150, 1, 'Super weapons: metres behind leader'],
  superEvery: [0, 60, 1, 'Super weapon every (s)'],
  mound: [0, 5, 0.1, 'Detour mound height (m)'],
  moundR: [4, 14, 0.5, 'Detour mound size (m)'],
  back: [1, 20, 0.5, 'Weapon boxes come back after (s)'],
  hideScale: [0.6, 3, 0.1, 'Hideout prop size'],
  hideR: [1, 9, 0.1, 'Hideout: smash it open within (m)'],
  mix: [0, 1, 1, 'Road pickups suit your position (1 = on)'],
  repeat: [0, 1, 1, 'No same weapon twice in a row (1 = on)'],
};
// Throwing bombs ahead: hold FIRE with oil, mines or a drum bomb to aim (an arc shows where it lands), let go to throw.
// A quick tap still drops it behind you.
TUNING.throw = { tap: 0.22, near: 14, far: 46, charge: 0.9, flight: 0.75 };
TUNING_RANGES.throw = {
  tap: [0.05, 0.6, 0.01, 'Throw: a tap shorter than this drops behind (s)'],
  near: [5, 40, 1, 'Throw: shortest throw (m)'], far: [15, 90, 1, 'Throw: longest throw (m)'],
  charge: [0.2, 2.5, 0.05, 'Throw: hold this long for the longest (s)'], flight: [0.3, 2, 0.05, 'Throw: time in the air (s)'],
};
const THROWABLE = { oil: 1, mine: 1, drum: 1 };
// Sound: the sound lane's sfx(name, at, strength) when it's there, else the old beeps
function wsfx(name, at, k, fallback) {
  if (typeof sfx === 'function') { try { sfx(name, at, k); return; } catch (e) {} }
  if (fallback) fallback();
}
// road height under any point (shots, oil, mines and explosions sit on hills, not at sea level)
// hint: a nearby sample index (fast, follows the road you're on). yRef: with no hint, the height you're
// coming down from, so on a road that crosses over itself (spirals, bridges) you get the level you'd land on.
function groundAt(x, z, hint, yRef) {
  if (typeof groundYAt !== 'function' || !HGT.length) return 0;
  if (hint == null) return surfaceAt(x, z, yRef).y;
  return groundYAt(x, z, nearestIdx({ pos: { x, z }, idx: hint }, false));
}
// The road (or verge) surface under (x, z) at or below yRef: the highest stretch of road within reach
// that isn't above you. Off the road it falls back to the nearest stretch.
function surfaceAt(x, z, yRef = Infinity) {
  if (typeof groundYAt !== 'function' || !HGT.length) return { k: nearestOnTrack(x, z).i, y: 0 };
  const R2 = (ROAD_W + 8) * (ROAD_W + 8);
  let bestY = -Infinity, bestK = -1, nearD = 1e18, nearK = 0;
  for (let k = 0; k < N; k += 2) {
    const dx = x - P[k].x, dz = z - P[k].z, d = dx * dx + dz * dz;
    if (d < nearD) { nearD = d; nearK = k; }
    if (d < R2 && P[k].y <= yRef + 1.5 && P[k].y > bestY) { bestY = P[k].y; bestK = k; }
  }
  const k = nearestIdx({ pos: { x, z }, idx: bestK >= 0 ? bestK : nearK }, false);
  return { k, y: groundYAt(x, z, k) };
}
// Where a ray (from the TV camera or a chopper door) first meets the ground: starts just above the
// highest road on the track, marches down the ray, then homes in. Returns a Vector3 or null.
let rayTopN = -1, rayTopP = null, rayTop = 0;
function rayGround(o, d, out = new T.Vector3()) {
  if (rayTopP !== P || rayTopN !== N) { rayTopP = P; rayTopN = N; rayTop = -Infinity; for (let k = 0; k < N; k++) rayTop = Math.max(rayTop, P[k].y); }
  const top = (isFinite(rayTop) ? rayTop : 0) + 3;
  let t0 = 0;
  if (o.y > top && d.y < 0) t0 = (o.y - top) / -d.y;
  const ground = (t) => surfaceAt(o.x + d.x * t, o.z + d.z * t, o.y + d.y * t).y;
  let prev = t0;
  for (let t = t0; t < t0 + 600; t += 2.5) {
    if (o.y + d.y * t <= ground(t)) {
      let a = prev, b = t;
      for (let j = 0; j < 7; j++) { const m = (a + b) / 2; if (o.y + d.y * m <= ground(m)) b = m; else a = m; }
      return out.set(o.x + d.x * b, ground(b), o.z + d.z * b);
    }
    prev = t;
  }
  return null;
}
// is a car on the same level as something at height y (not on the road above or below)?
function sameLevel(car, y, tol = 3.5) { return Math.abs(carY(car) - y) < tol; }
let crates = [], crateTrack = null;
const shots = [];    // moving things: missiles, shells, bullets, drums
const hazards = [];  // things on the ground: oil, mines
function makeCrateTex(c1, c2, edge, mark) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, c1); g.addColorStop(1, c2);
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); c.strokeStyle = edge; c.lineWidth = 10; c.strokeRect(5, 5, 118, 118);
  c.fillStyle = '#fff'; c.font = 'bold 86px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 8; c.strokeStyle = edge; c.strokeText(mark, 64, 70); c.fillText(mark, 64, 70);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}
const crateTex = makeCrateTex('#ffd54f', '#ff8f00', '#5d4037', '?');
const crateGeo = new T.BoxGeometry(1.8, 1.8, 1.8);
const crateMat = new T.MeshStandardMaterial({ map: crateTex, emissive: 0xffa000, emissiveIntensity: 0.35, roughness: 0.5 });
// gold crates: one at the very edge of the road on the outside of a bend. Riskier line, and always a big weapon.
const goldMat = new T.MeshStandardMaterial({ map: makeCrateTex('#fff8e1', '#ffc400', '#8d6e00', '★'), emissive: 0xffd740, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.5 });
const goldGeo = new T.BoxGeometry(2.3, 2.3, 2.3);


// ----- weapon models: one look per weapon, used for the pickup floating by the road AND the weapon
// mounted on the roof of the car that holds it, so you recognise it from across the track -----
const WM = {
  dark: new T.MeshStandardMaterial({ color: 0x37474f, roughness: 0.5, metalness: 0.6 }),
  steel: new T.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.25, metalness: 0.9 }),
  olive: new T.MeshStandardMaterial({ color: 0x5d7a3a, roughness: 0.6, metalness: 0.2 }),
  white: new T.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.35 }),
  red: new T.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4, metalness: 0.2 }),
  redGlow: new T.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 2 }),
  yellow: new T.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.4, emissive: 0x6d5200, emissiveIntensity: 0.3 }),
  orange: new T.MeshStandardMaterial({ color: 0xff7043, roughness: 0.35, metalness: 0.3, emissive: 0x7a1f00, emissiveIntensity: 0.4 }),
  flameGlow: new T.MeshStandardMaterial({ color: 0xffab40, emissive: 0xff6d00, emissiveIntensity: 2.5 }),
  oil: new T.MeshStandardMaterial({ color: 0x111111, roughness: 0.05, metalness: 0.7 }),
  blueGlow: new T.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x40c4ff, emissiveIntensity: 2.2 }),
  bubble: new T.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x0091ea, emissiveIntensity: 0.6, transparent: true, opacity: 0.45, roughness: 0.1 }),
};
function wmPart(g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; }
const wmCyl = (r, h, n = 12) => new T.CylinderGeometry(r, r, h, n);
function rocketShape(g, x, y, z, len, r, body, tip) { // a rocket lying along +z (nose forward)
  wmPart(g, wmCyl(r, len, 10), body, x, y, z, Math.PI / 2);
  wmPart(g, new T.ConeGeometry(r, r * 2.6, 10), tip, x, y, z + len / 2 + r * 1.3, Math.PI / 2);
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2; wmPart(g, new T.BoxGeometry(0.04, r * 2.2, r * 1.6), WM.dark, x + Math.sin(a) * r, y + Math.cos(a) * r, z - len / 2 + r, 0, 0, a); }
}
const WEAPON_MODEL = {
  missile(g) { wmPart(g, new T.BoxGeometry(1.3, 0.45, 1.5), WM.olive, 0, 0.22, 0); for (const x of [-0.33, 0.33]) rocketShape(g, x, 0.62, 0.05, 1.5, 0.2, WM.white, WM.red); },
  homing(g) {
    wmPart(g, new T.BoxGeometry(0.9, 0.3, 1.2), WM.dark, 0, 0.15, 0);
    rocketShape(g, 0, 0.62, 0, 1.8, 0.3, WM.white, WM.redGlow);
    const eye = wmPart(g, new T.SphereGeometry(0.17, 12, 8), WM.redGlow, 0.5, 0.45, 0.45); g.userData.blink = eye; // the laser eye
  },
  gun(g) {
    wmPart(g, wmCyl(0.55, 0.25, 16), WM.dark, 0, 0.12, 0);
    wmPart(g, new T.BoxGeometry(0.8, 0.5, 0.9), WM.steel, 0, 0.5, -0.05);
    const barrels = new T.Group(); barrels.position.set(0, 0.55, 0.4); g.add(barrels); g.userData.spinZ = barrels;
    for (const [x, y] of [[-0.13, 0.08], [0.13, 0.08], [0, -0.12]]) wmPart(barrels, wmCyl(0.07, 1.3, 8), WM.dark, x, y, 0.6, Math.PI / 2);
    wmPart(g, new T.BoxGeometry(0.35, 0.35, 0.5), WM.yellow, 0.6, 0.45, -0.1); // ammo box
  },
  flame(g) {
    for (const x of [-0.3, 0.3]) { wmPart(g, wmCyl(0.27, 1.3, 14), WM.orange, x, 0.32, 0, Math.PI / 2); wmPart(g, new T.SphereGeometry(0.27, 12, 8), WM.orange, x, 0.32, 0.65); }
    wmPart(g, new T.ConeGeometry(0.22, 0.6, 10), WM.dark, 0, 0.5, -0.9, -Math.PI / 2);
    g.userData.blink = wmPart(g, new T.SphereGeometry(0.12, 8, 6), WM.flameGlow, 0, 0.5, -1.25); // pilot light
  },
  mortar(g) {
    wmPart(g, new T.BoxGeometry(1.1, 0.3, 1.1), WM.dark, 0, 0.15, 0);
    wmPart(g, wmCyl(0.32, 1.2, 14), WM.olive, 0, 0.75, 0.1, 0.6);
    wmPart(g, new T.TorusGeometry(0.33, 0.07, 6, 14), WM.dark, 0, 1.24, 0.43, Math.PI / 2 + 0.6);
  },
  drum(g) {
    wmPart(g, wmCyl(0.5, 1.0, 16), WM.red, 0, 0.5, 0);
    for (const y of [0.25, 0.75]) wmPart(g, wmCyl(0.52, 0.12, 16), WM.yellow, 0, y, 0);
    wmPart(g, wmCyl(0.04, 0.35, 6), WM.dark, 0.15, 1.15, 0, 0, 0, 0.4);
    g.userData.blink = wmPart(g, new T.SphereGeometry(0.1, 8, 6), WM.flameGlow, 0.22, 1.32, 0); // fizzing fuse
  },
  oil(g) {
    wmPart(g, wmCyl(0.45, 1.0, 16), WM.oil, 0, 0.5, 0);
    for (const y of [0.2, 0.8]) wmPart(g, wmCyl(0.47, 0.07, 16), WM.steel, 0, y, 0);
    wmPart(g, new T.SphereGeometry(0.16, 10, 8), WM.oil, 0.3, 0.95, 0.3); // a drip
    wmPart(g, wmCyl(0.1, 0.18, 8), WM.steel, -0.2, 1.05, -0.1);
  },
  mine(g) {
    for (const y of [0.12, 0.42]) { wmPart(g, new T.CylinderGeometry(0.6, 0.7, 0.28, 14), WM.dark, 0, y, 0); }
    g.userData.blink = wmPart(g, new T.SphereGeometry(0.14, 8, 6), WM.redGlow, 0, 0.62, 0);
  },
  shock(g) {
    wmPart(g, wmCyl(0.35, 0.3, 14), WM.dark, 0, 0.15, 0);
    wmPart(g, new T.SphereGeometry(0.33, 16, 12), WM.blueGlow, 0, 0.7, 0);
    const rings = new T.Group(); rings.position.y = 0.7; g.add(rings); g.userData.spinY = rings;
    wmPart(rings, new T.TorusGeometry(0.6, 0.06, 6, 24), WM.steel, 0, 0, 0, Math.PI / 2 + 0.4);
    wmPart(rings, new T.TorusGeometry(0.6, 0.06, 6, 24), WM.steel, 0, 0, 0, Math.PI / 2 - 0.4, 0, 0.8);
  },
  shield(g) {
    wmPart(g, wmCyl(0.6, 0.18, 16), WM.steel, 0, 0.09, 0);
    wmPart(g, new T.SphereGeometry(0.75, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), WM.bubble, 0, 0.15, 0);
    wmPart(g, new T.SphereGeometry(0.18, 10, 8), WM.blueGlow, 0, 0.45, 0);
  },
  nuke(g) {
    wmPart(g, new T.BoxGeometry(1.2, 0.3, 1.6), WM.dark, 0, 0.15, 0);
    wmPart(g, wmCyl(0.42, 1.5, 16), WM.yellow, 0, 0.75, 0, Math.PI / 2);
    wmPart(g, new T.SphereGeometry(0.42, 16, 10), WM.yellow, 0, 0.75, 0.75);
    wmPart(g, new T.ConeGeometry(0.42, 0.5, 16), WM.dark, 0, 0.75, -0.98, -Math.PI / 2);
    for (let q = 0; q < 3; q++) wmPart(g, new T.BoxGeometry(0.06, 0.5, 0.25), WM.dark, Math.sin(q * 2.1) * 0.42, 0.75 + Math.cos(q * 2.1) * 0.42, 0.1, 0, 0, -q * 2.1); // trefoil stripes
    g.userData.blink = wmPart(g, new T.SphereGeometry(0.14, 8, 6), WM.redGlow, 0, 1.25, 0.3);
  },
  swarm(g) {
    wmPart(g, new T.BoxGeometry(1.3, 0.8, 1.1), WM.olive, 0, 0.4, 0);
    for (const [x, y] of [[-0.32, 0.58], [0.32, 0.58], [-0.32, 0.22], [0.32, 0.22]]) { wmPart(g, wmCyl(0.15, 0.12, 10), WM.dark, x, y, 0.56, Math.PI / 2); rocketShape(g, x, y, 0.45, 0.6, 0.1, WM.white, WM.redGlow); }
    g.userData.blink = wmPart(g, new T.SphereGeometry(0.1, 8, 6), WM.redGlow, 0.55, 0.85, -0.4);
  },
  punch(g) {
    wmPart(g, new T.BoxGeometry(0.9, 0.3, 0.9), WM.dark, 0, 0.15, 0);
    for (const sx of [-1, 1]) { // a glove each side, on a spring
      for (let q = 0; q < 4; q++) wmPart(g, new T.TorusGeometry(0.16, 0.04, 5, 10), WM.steel, sx * (0.5 + q * 0.12), 0.5, 0, 0, Math.PI / 2);
      const glove = wmPart(g, new T.SphereGeometry(0.32, 12, 10), WM.red, sx * 1.1, 0.5, 0); glove.scale.set(0.9, 1, 1.15);
      wmPart(g, new T.SphereGeometry(0.14, 8, 6), WM.red, sx * 1.05, 0.62, 0.28); // thumb
      wmPart(g, wmCyl(0.2, 0.18, 10), WM.white, sx * 0.86, 0.5, 0, 0, 0, Math.PI / 2); // cuff
    }
  },
  ram(g) {
    const w = wmPart(g, new T.CylinderGeometry(0, 0.9, 0.7, 3, 1), WM.orange, 0, 0.35, 0.3, Math.PI / 2, 0, Math.PI); w.scale.set(1, 1, 0.6);
    for (const x of [-0.45, 0.45]) wmPart(g, new T.BoxGeometry(0.12, 0.12, 1.2), WM.steel, x, 0.25, -0.3);
    wmPart(g, new T.BoxGeometry(1.1, 0.12, 0.12), WM.steel, 0, 0.25, -0.85);
  },
};
const weaponProto = {};
function makeWeaponModel(id) {
  if (!weaponProto[id]) { const g = new T.Group(); (WEAPON_MODEL[id] || WEAPON_MODEL.missile)(g); weaponProto[id] = g; }
  const p = weaponProto[id], g = p.clone(); // shares geometry and materials
  // clone() copies children but not userData links: find the animated parts again by position in the tree
  for (const key of ['blink', 'spinY', 'spinZ']) if (p.userData[key]) { const path = []; let o = p.userData[key]; while (o && o !== p) { path.unshift(o.parent.children.indexOf(o)); o = o.parent; } let q = g; for (const n of path) q = q.children[n]; g.userData[key] = q; }
  return g;
}
function animWeaponModel(g, t, dt) {
  const u = g.userData;
  if (u.blink) u.blink.visible = Math.sin(t * 9) > -0.3;
  if (u.spinY) u.spinY.rotation.y += dt * 3;
  if (u.spinZ) u.spinZ.rotation.z += dt * (u.firing ? 30 : 1.5);
}
// Good weapons sit off the racing line (outside edge or out on the verge); everyday ones sit on the road
const PICKUPS = {
  plain: ['oil', 'mine', 'drum', 'shield', 'gun'],
  good: ['homing', 'mortar', 'shock', 'missile', 'flame', 'ram', 'punch'],
};
// ----- raised detours: the good weapons sit on a mound out on the verge. Climbing it costs speed. -----
// The mound is part of the ground (groundYAt below), so cars, shots and blasts all ride over it.
let mounds = [];
function moundAt(x, z) {
  let h = 0;
  for (const m of mounds) {
    const d = Math.hypot(x - m.x, z - m.z); if (d >= m.r) continue;
    const u = Math.max(0, (d - m.top) / (m.r - m.top)); // flat top, then a smooth slope down to the ground
    h = Math.max(h, m.h * (0.5 + 0.5 * Math.cos(Math.PI * u)));
  }
  return h;
}
if (typeof groundYAt === 'function') {
  const baseGroundYAt = groundYAt;
  groundYAt = function (x, z, k) { const g = baseGroundYAt(x, z, k); return mounds.length ? g + moundAt(x, z) : g; };
}
const moundMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
function makeMoundMesh(m, base) {
  const geo = new T.CircleGeometry(m.r, 40, 0, Math.PI * 2).rotateX(-Math.PI / 2);
  // more rings so it bends smoothly
  const rings = 8, segs = 40, pos = [], col = [], idx = [];
  const cTop = new T.Color(0xffd740), cSide = new T.Color(curTrack.theme === 'beach' ? 0xe8c98a : curTrack.theme === 'volcano' ? 0x5d4037 : 0x7cb342), cStripe = new T.Color(0xffffff);
  for (let r = 0; r <= rings; r++) for (let a = 0; a <= segs; a++) {
    const rr = m.r * r / rings, ang = a / segs * Math.PI * 2, x = m.x + Math.sin(ang) * rr, z = m.z + Math.cos(ang) * rr;
    pos.push(x - m.x, baseGroundYAtSafe(x, z, m.k) + moundAt(x, z) - base + 0.04, z - m.z);
    const c = rr < m.top ? cTop : ((a % 8) < 1 && rr < m.r * 0.92 ? cStripe : cSide); col.push(c.r, c.g, c.b);
  }
  for (let r = 0; r < rings; r++) for (let a = 0; a < segs; a++) { const i0 = r * (segs + 1) + a, i1 = i0 + segs + 1; idx.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1); }
  geo.dispose();
  const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g2.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g2.setIndex(idx); g2.computeVertexNormals();
  const mesh = new T.Mesh(g2, moundMat); mesh.position.set(m.x, base, m.z); mesh.receiveShadow = true; mesh.castShadow = true;
  return mesh;
}
// the ground without the mounds (for building the mound mesh itself)
function baseGroundYAtSafe(x, z, k) { const saved = mounds; mounds = []; try { return groundYAt(x, z, nearestIdx({ pos: { x, z }, idx: k }, false)); } finally { mounds = saved; } }
let moundMeshes = [];
function seededRand(seedStr) { let h = 2166136261; for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
const haloGeo = new T.CircleGeometry(1.9, 28).rotateX(-Math.PI / 2);
const haloMat = { plain: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), good: new T.MeshBasicMaterial({ color: 0xffd740, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending }) };
// a pickup: the weapon itself, bigger, floating and turning over a glowing disc (gold for the good ones)
function makePickup(id, good) {
  const g = new T.Group(), w = makeWeaponModel(id); w.scale.setScalar(good ? 2.1 : 1.8); w.position.y = -0.7; g.add(w); g.userData.model = w;
  const halo = new T.Mesh(haloGeo, good ? haloMat.good : haloMat.plain); halo.position.y = -1.3; halo.renderOrder = 2; g.add(halo); g.userData.halo = halo;
  return g;
}
// ----- hideouts: good weapons hidden inside things that match the track (a beach shanty, an ore cart,
// a cargo pod...). Drive into it or hit it with a weapon and it bursts open; the weapon inside shows.
// It's built again when the weapon comes back. Other lanes: set HIDEOUT_PROPS.<theme> = rnd => Group,
// or call addHideout({ x, z, item, r, prop }) for a hideout anywhere on your track.
const HP = {
  wood: new T.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.85, flatShading: true }),
  darkWood: new T.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9, flatShading: true }),
  tin: new T.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.4, metalness: 0.7, flatShading: true }),
  rust: new T.MeshStandardMaterial({ color: 0x8d4e2a, roughness: 0.7, metalness: 0.5, flatShading: true }),
  rock: new T.MeshStandardMaterial({ color: 0x4e342e, roughness: 1, flatShading: true }),
  ore: new T.MeshStandardMaterial({ color: 0xffb300, emissive: 0xff6f00, emissiveIntensity: 0.6, flatShading: true }),
  pod: new T.MeshStandardMaterial({ color: 0xeceff1, roughness: 0.3, metalness: 0.6 }),
  podGlow: new T.MeshStandardMaterial({ color: 0x40c4ff, emissive: 0x00b0ff, emissiveIntensity: 1.8 }),
  stripe: new T.MeshStandardMaterial({ color: 0xffd600, roughness: 0.5 }),
  sail: new T.MeshStandardMaterial({ color: 0xff7043, roughness: 0.8, side: T.DoubleSide }),
};
function hpBox(g, w, h, d, mat, x, y, z, ry = 0) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; g.add(m); return m; }
const HIDEOUT_PROPS = {
  beach(rnd) { // a little beach shanty: plank walls, a tin roof, a surfboard leaning on it
    const g = new T.Group(), c = [0xff8a80, 0x80deea, 0xfff59d, 0xa5d6a7][Math.floor(rnd() * 4)];
    const paint = new T.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true });
    hpBox(g, 3.2, 2.2, 2.6, paint, 0, 1.1, 0);
    for (let q = -1; q <= 1; q++) hpBox(g, 0.06, 2.1, 2.62, HP.darkWood, q * 1, 1.1, 0);
    const roof = hpBox(g, 3.8, 0.12, 3.2, HP.tin, 0, 2.45, 0); roof.rotation.x = 0.18;
    hpBox(g, 0.9, 1.5, 0.08, HP.darkWood, 0, 0.8, 1.31); // door
    const board = new T.Mesh(new T.CapsuleGeometry(0.28, 1.8, 4, 8), new T.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.4 })); board.scale.z = 0.25; board.position.set(1.75, 1.1, 0.6); board.rotation.z = -0.25; g.add(board);
    return g;
  },
  volcano(rnd) { // an old ore cart heaped with glowing rock
    const g = new T.Group();
    const tub = new T.Mesh(new T.CylinderGeometry(1.5, 1.1, 1.3, 4, 1, true).rotateY(Math.PI / 4), HP.rust); tub.position.y = 1.3; tub.scale.set(1.2, 1, 0.9); g.add(tub);
    hpBox(g, 2.2, 0.15, 1.6, HP.rust, 0, 0.7, 0);
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) { const w = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 0.2, 10).rotateX(Math.PI / 2), HP.tin); w.position.set(x, 0.4, z); g.add(w); }
    for (let q = 0; q < 6; q++) { const r = new T.Mesh(new T.IcosahedronGeometry(0.35 + rnd() * 0.25, 0), q % 2 ? HP.ore : HP.rock); r.position.set((rnd() - 0.5) * 1.6, 1.9 + rnd() * 0.3, (rnd() - 0.5) * 1); g.add(r); }
    return g;
  },
  starport(rnd) { // a sealed cargo pod with glowing seams
    const g = new T.Group();
    const body = new T.Mesh(new T.CapsuleGeometry(1.1, 1.8, 4, 12).rotateZ(Math.PI / 2), HP.pod); body.position.y = 1.2; body.castShadow = true; g.add(body);
    for (const x of [-0.6, 0, 0.6]) { const b = new T.Mesh(new T.TorusGeometry(1.12, 0.06, 6, 20).rotateY(Math.PI / 2), HP.podGlow); b.position.set(x, 1.2, 0); g.add(b); }
    hpBox(g, 0.5, 0.5, 0.05, HP.stripe, 0, 1.4, 1.12);
    return g;
  },
  default(rnd) { // a stack of wooden crates
    const g = new T.Group();
    hpBox(g, 1.6, 1.6, 1.6, HP.wood, -0.6, 0.8, 0, 0.2); hpBox(g, 1.4, 1.4, 1.4, HP.wood, 0.9, 0.7, 0.2, -0.3); hpBox(g, 1.2, 1.2, 1.2, HP.darkWood, 0.1, 2.2, 0, 0.6);
    return g;
  },
};
HIDEOUT_PROPS.test = HIDEOUT_PROPS.default;
const hideBeamMat = new T.MeshBasicMaterial({ color: 0xffd740, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending });
const hideBeamGeo = new T.CylinderGeometry(0.7, 1.4, 14, 12, 1, true).translate(0, 7, 0);
function hideIn(e, prop, r) {
  prop.scale.multiplyScalar(TUNING.pickups.hideScale);
  const bb = new T.Box3().setFromObject(prop), top = bb.max.y;
  const beam = new T.Mesh(hideBeamGeo, hideBeamMat); beam.scale.setScalar(1 / TUNING.pickups.hideScale); beam.renderOrder = 3; prop.add(beam); // a gold beam: there's a weapon in here
  prop.position.set(e.x, 0, e.z); prop.rotation.y = Math.atan2(TAN[e.k].x, TAN[e.k].z) + Math.PI / 2 * Math.sign(e.lat || 1);
  e.hide = { g: prop, r: Math.max(r || 3, TUNING.pickups.hideR), broken: false, colors: [], top };
  if (prop.userData.burst) e.hide.colors.push(...prop.userData.burst); // (a one-mesh, vertex-coloured prop says what it bursts into)
  else prop.traverse(o => { if (o !== beam && o.material && o.material.color) e.hide.colors.push(o.material.color.getHex()); });
  return e;
}
function addHideout({ x, z, item, r, prop } = {}) {
  const k = nearestOnTrack(x, z).i, id = item || PICKUPS.good[Math.floor(Math.random() * PICKUPS.good.length)];
  const e = { m: makePickup(id, true), x, z, y: groundAt(x, z, k) + 1.7, k, lat: 0, gold: true, base: id, item: id, gone: 0, grow: 1, ph: Math.random() * 6, extra: true };
  e.m.position.set(x, e.y, z); scene.add(e.m); crates.push(e);
  hideIn(e, prop || (HIDEOUT_PROPS[curTrack.theme] || HIDEOUT_PROPS.default)(Math.random), r);
  e.hide.g.position.y = groundAt(x, z, k); scene.add(e.hide.g);
  return e;
}
// smash a hideout open (host and joined laptops: the visual part; the host decides when)
function breakHideout(e, car) {
  const h = e.hide; if (!h || h.broken) return;
  h.broken = true; h.g.visible = false;
  const y = h.g.position.y + 1.2, cols = h.colors.length ? h.colors : [0x8d6e63];
  for (let q = 0; q < 4; q++) burst(e.x, y, e.z, cols[q % cols.length], 10, 8, 8, 0.9);
  burst(e.x, y + 1, e.z, 0xffd740, 12, 5, 7, 0.6);
  if (e.m.visible !== false) e.grow = 0; // the weapon pops out
  if (car) { rumble(car, 0.5, 0.7, 200); if (typeof camShake !== 'undefined') camShake = Math.max(camShake, 0.15); } // no slow-down: you're not punished for grabbing it
  wsfx('smash', { x: e.x, z: e.z }, 0.8, () => { noise(0.35, 0.35, 1500); tone(160, 0.2, 'square', 0.06, -80); });
}
function mendHideout(e) { const h = e.hide; if (!h || !h.broken) return; h.broken = false; h.g.visible = settings.weapons; }
function hideoutsHit(x, z, R) { for (const e of crates) if (e.hide && !e.hide.broken && e.gone <= 0 && Math.hypot(e.x - x, e.z - z) < R * 0.8 + e.hide.r) breakHideout(e, null); }
if (typeof explode === 'function') { const hoBaseExplode = explode; explode = function (x, z, byGun, y) { const r = hoBaseExplode.apply(this, arguments); if (!netClient && state === 'race') hideoutsHit(x, z, BLAST_R); return r; }; }
function setupCrates() {
  for (const c of crates) { scene.remove(c.m); if (c.hide) scene.remove(c.hide.g); }
  crates = [];
  for (const m of moundMeshes) scene.remove(m); moundMeshes = []; mounds = [];
  const MD = [];
  // Rows take turns: three everyday weapons across the road, then a "choose your line" row with two
  // everyday ones on the inside of the bend and a good one off the racing line on the outside. Each
  // spot always has the same weapon (seeded by the track), so players learn where the good ones are.
  const rnd = seededRand('pickups:' + curTrack.id + ':' + N);
  const pick = list => list[Math.floor(rnd() * list.length)];
  const roomy = curTrack.theme !== 'starport'; // no verge to drive on out in space
  // a track whose loop is several laps long (Volcano Run: lapsPerLoop 3, lapStarts) gets the default rows on every lap
  let spots = curTrack.crates || CRATE_SPOTS;
  if (!curTrack.crates && curTrack.lapStarts && curTrack.lapStarts.length > 1) {
    const ls = curTrack.lapStarts; spots = [];
    ls.forEach((a, j) => { const b = j + 1 < ls.length ? ls[j + 1] : 1; for (const f of CRATE_SPOTS) spots.push(a + f * (b - a)); });
  }
  spots.forEach((f, r) => {
    const i = Math.floor(f * N), k = ((i % N) + N) % N, a = P[(k + 20) % N];
    const bend = (a.x - P[k].x) * NRM[k].x + (a.z - P[k].z) * NRM[k].z; // > 0: the road bends towards +lat
    const inside = bend >= 0 ? 1 : -1;
    // the good one: out on the verge where there's a proper one to drive on, else right on the edge
    const out = roomy && (SH[k] || 0) >= 4.5 && !(NARROW[k] > 0.2) ? ROAD_W + Math.min(SH[k] - 1.5, 3.5) : 6.6;
    const plain = PICKUPS.plain.slice().sort(() => rnd() - 0.5);
    // full rows: the middle one is the catch-up spot (super weapons for cars well behind, see pickupFor)
    const hug = curTrack.pickupMounds ? out : ROAD_W + Math.max(-1.5, Math.min(1, (SH[k] || 0) - 1)); // a hideout sits right on the road edge
    const row = r % 2 === 0 ? [[-4.2, plain[0]], [0, plain[1], 'smart'], [4.2, plain[2]]] : [[1.5 * inside, plain[0]], [4.6 * inside, plain[1]], [-hug * inside, pick(PICKUPS.good), 'gold']];
    for (const [lat, item, kind] of row) {
      const gold = kind === 'gold', m = makePickup(item, gold);
      const p = trackPoint(i, lat, 0);
      // a good weapon out on a proper verge sits on a raised mound: a detour that costs you speed
      if (gold && curTrack.pickupMounds && roomy && Math.abs(lat) > ROAD_W && TUNING.pickups.mound > 0) { // mounds only where a track asks for them
        const md = { x: p.x, z: p.z, k, r: TUNING.pickups.moundR, top: 2.2, h: TUNING.pickups.mound };
        // keep the mound off the far side of the road and off other bits of track
        if (!MD.some(o => Math.hypot(o.x - md.x, o.z - md.z) < 30)) MD.push(md);
      }
      const e = { m, x: p.x, z: p.z, y: 0, k, lat, gold, smart: kind === 'smart', base: item, item, gone: 0, grow: 1, ph: rnd() * 6 };
      crates.push(e);
      // the good weapon is hidden inside a themed prop beside the road: smash it to get at it
      if (gold && !curTrack.pickupMounds) hideIn(e, (HIDEOUT_PROPS[curTrack.theme] || HIDEOUT_PROPS.default)(rnd), 3);
    }
  });
  // Starport Loop: a good weapon at the outer edge of every swinging wing crossing (out over space).
  // Wing data comes from the Starport lane (window.__starport.wings: x, z = near lip, tx, tz forwards,
  // nx, nz = left, len, off = how far the middle swings left).
  const wings = curTrack.theme === 'starport' && window.__starport && window.__starport.wings;
  if (wings && wings.length) wings.forEach(w => {
    const sm = w.len / 2, lat = w.off + Math.sign(w.off || 1) * 2.4, x = w.x + w.tx * sm + w.nx * lat, z = w.z + w.tz * sm + w.nz * lat;
    const k = nearestOnTrack(x, z).i, item = pick(PICKUPS.good);
    crates.push({ m: makePickup(item, true), x, z, y: 0, k, lat, gold: true, wing: true, base: item, item, gone: 0, grow: 1, ph: rnd() * 6 });
  });
  // build the mounds, then sit every pickup on the ground (mounds included)
  mounds = MD;
  for (const md of MD) { const base = baseGroundYAtSafe(md.x, md.z, md.k); const mesh = makeMoundMesh(md, base); scene.add(mesh); moundMeshes.push(mesh); }
  for (const c of crates) {
    const gy = groundAt(c.x, c.z, c.k); c.y = gy + (c.gold ? 1.7 : 1.4); c.m.position.set(c.x, c.y, c.z); scene.add(c.m);
    if (c.hide) { c.hide.g.position.y = gy; scene.add(c.hide.g); }
  }
  crateTrack = curTrack.id;
}
// What a road pickup offers the car coming up to it. Leaders get the everyday weapon on that spot;
// a car in the back half and well behind may find a super weapon or a homing missile instead.
let superT = 0;
function superFor(car) {
  const P2 = TUNING.pickups, { r, n } = rankOf(car); if (n < 2) return null;
  const k = r / (n - 1), lead = activeCars().filter(c => c.alive && !c.falling).sort((a, b) => b.prog - a.prog)[0];
  const gapM = lead && lead !== car ? (lead.prog - car.prog) * SPACING : 0; // prog counts road samples
  if (k < P2.superFrom || r === 0) return null;
  if (gapM < P2.superGap && k < 0.99) return 'homing'; // behind, but not far: a homing missile
  if (superT > 0) return 'homing';
  return k > 0.99 && gapM > P2.superGap * 2 ? 'nuke' : (car.i + Math.floor(raceT / 7)) % 2 ? 'swarm' : 'nuke';
}
// Road pickups (Quentin, 12-19: "the car behind's constantly getting oils and mines"): every everyday
// pickup on the road shows a weapon picked for the car coming up to it. Leaders mostly get things to drop
// or throw; cars further back mostly get things to shoot (missiles, mortars, flamethrowers, homing...).
// The pick is fixed for that car and that visit, so what you see is what you get.
function roadPickup(c) { return c.item && !c.gold && !c.bonus && !c.wing && c.base; }
function hash01(a, b, cc) { let h = (a * 374761393 + b * 668265263 + cc * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function mixFor(c, car) {
  const { r, n } = rankOf(car), k = n > 1 ? r / (n - 1) : 0, b = Math.round(k * 3); // four position bands
  const key = car.i + ':' + b + ':' + (c.visits || 0);
  if (c.mixKey === key) return c.mixItem;
  const kk = b / 3, keys = Object.keys(ITEMS).filter(id => !ITEMS[id].super && !(TUNING.pickups.repeat && id === car.lastRoad));
  const w = keys.map(id => ROLL.front[id] * (1 - kk) + ROLL.back[id] * kk);
  let x = hash01(crates.indexOf(c) + 1, car.i + 1, (c.visits || 0) * 4 + b) * w.reduce((a, q) => a + q, 0), pick = keys[0];
  for (let i = 0; i < keys.length; i++) { x -= w[i]; if (x <= 0) { pick = keys[i]; break; } }
  c.mixKey = key; c.mixItem = pick; return pick;
}
function pickupFor(c, car) {
  const sup = c.smart && car && superFor(car);
  if (sup) return sup;
  if (car && TUNING.pickups.mix && roadPickup(c)) return mixFor(c, car);
  return c.base;
}
// show a pickup as a different weapon (a puff, then the new model); sent to joined laptops too
function morphPickup(ci, id) {
  const c = crates[ci]; if (!c || !ITEMS[id] || c.item === id) return;
  const old = c.m.userData.model; c.m.remove(old);
  const w = makeWeaponModel(id), sup = ITEMS[id].super;
  w.scale.setScalar(sup ? 2.4 : c.gold ? 2.1 : 1.8); w.position.y = -0.7; c.m.add(w); c.m.userData.model = w;
  c.m.userData.halo.material = sup || id === 'homing' && c.smart ? superHalo : (c.gold ? haloMat.good : haloMat.plain);
  c.item = id; c.grow = 0;
  if (c.m.visible) burst(c.x, c.y, c.z, sup ? 0xff1744 : 0xffffff, 10, 5, 5, 0.4);
}
const superHalo = new T.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending });
// It chooses once, for the first empty-handed car to come within range, and keeps that until it's taken or every
// car has gone by. It used to choose again every frame for whichever car was nearest, so with cars side by side it
// flipped every time they swapped places (Quentin, 12-22: "pick one weapon and then stick with it").
function smartPickups() {
  const P2 = TUNING.pickups;
  crates.forEach((c, ci) => {
    if (!(c.smart || TUNING.pickups.mix && roadPickup(c)) || c.gone > 0) return;
    // the nearest car coming towards it, empty-handed (a full car will drive through anyway)
    let best = null, bd = P2.look;
    for (const car of activeCars()) {
      if (!car.alive || car.falling || car.item) continue;
      const dx = c.x - car.pos.x, dz = c.z - car.pos.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * Math.sin(car.h) + dz * Math.cos(car.h)) > -2) { bd = d; best = car; }
    }
    if (!best) { if (c.chosen && raceT - c.seenT > P2.hold) c.chosen = false; return; }
    c.seenT = raceT;
    if (c.chosen) return;
    c.chosen = true;
    const want = pickupFor(c, best);
    if (want !== c.item) morphPickup(ci, want);
  });
}
function resetWeapons() {
  if (crateTrack !== curTrack.id) setupCrates();
  for (let i = crates.length - 1; i >= 0; i--) if (crates[i].extra) { scene.remove(crates[i].m); if (crates[i].hide) scene.remove(crates[i].hide.g); crates.splice(i, 1); } // addHideout ones belong to the track: it adds them again
  for (const c of crates) { mendHideout(c); if (c.hide) c.hide.g.visible = settings.weapons; }
  for (const c of crates) { c.gone = 0; c.chosen = false; c.m.visible = settings.weapons; if (c.base && c.item !== c.base) morphPickup(crates.indexOf(c), c.base); }
  superT = 0;
  for (const s of shots) { scene.remove(s.m); for (const m of [s.lock, s.ring, s.fill]) if (m) scene.remove(m); }
  for (const h of hazards) scene.remove(h.m);
  shots.length = 0; hazards.length = 0; clearWeaponFx();
  for (const p of pops) scene.remove(p.sp); pops.length = 0;
  for (const c of cars) { attach(c, 'flame', false); attach(c, 'ram', false); attach(c, 'gloveL', false); attach(c, 'gloveR', false); c.bumpT = 0; c.punchT = 0; }
  for (const c of cars) { c.item = null; c.ammo = 0; c.shield = 0; c.slip = 0; c.burn = 0; c.ram = 0; c.gunT = 0; c.flameT = 0; c.jetMul = 1; c.holdT = 0; c.lastRoad = null; c.firePrev = false; c.chargeT = -1; showArc(c, null); showBtLock(c, null); c.btT = null; c.laser = null; c.lockTgt = null; if (c.shieldMesh) c.shieldMesh.visible = false; }
}

function rankOf(car) {
  const alive = activeCars().filter(c => c.alive && !c.falling).sort((a, b) => b.prog - a.prog);
  return { r: Math.max(0, alive.indexOf(car)), n: alive.length };
}
function rollItem(car, gold) {
  const { r, n } = rankOf(car), k = n > 1 ? r / (n - 1) : 0;
  const keys = Object.keys(ITEMS), w = keys.map(id => gold ? ROLL.gold[id] + 0.001 : ROLL.front[id] * (1 - k) + ROLL.back[id] * k + 0.01);
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < keys.length; i++) { x -= w[i]; if (x <= 0) return keys[i]; }
  return keys[0];
}
function giveItem(car, id) {
  car.item = id; car.ammo = ITEMS[id].ammo;
  // computer drivers hold a new item for a moment: firing the instant they hit a crate row caught the
  // whole pack (Quentin, 12-16: "boxes sometimes cause all players to spin out")
  car.holdT = car.human ? 0 : 1.5 + Math.random() * 2.5;
  wsfx('pickup', car, 1, () => { if (car.human) tone(1040, 0.08, 'square', 0.06); });
  showPop(car, id);
  phoneItem(car);
}
// what you got pops up over your car, big enough to read on the TV, then floats off
const popTexCache = {};
const popImg = {};
for (const id in WEAPON_PICS) { popImg[id] = new Image(); popImg[id].src = WEAPON_PICS[id]; } // ready before the first pick-up
// the sign: the weapon's picture on a dark card with its name, in the same look as the score cards
function popDraw(cv, id) {
  const c = cv.getContext('2d'), it = ITEMS[id] || { name: '?' }, im = popImg[id];
  c.clearRect(0, 0, 256, 256);
  c.fillStyle = 'rgba(24,27,32,.9)'; c.beginPath(); c.roundRect(8, 8, 240, 240, 26); c.fill();
  c.lineWidth = 8; c.strokeStyle = it.super ? '#ff5a3c' : '#e3a83a'; c.stroke();
  if (im && im.complete && im.naturalWidth) c.drawImage(im, 44, 18, 168, 168);
  c.fillStyle = '#f6f5f0'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 46px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; c.fillText(it.name.toUpperCase(), 128, 214, 216);
}
function popTex(id) {
  if (popTexCache[id]) return popTexCache[id];
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; popDraw(cv, id);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
  const im = popImg[id]; if (im && !im.complete) im.onload = () => { popDraw(cv, id); t.needsUpdate = true; };
  return (popTexCache[id] = t);
}
function makePopSprite(id) {
  const sp = new T.Sprite(new T.SpriteMaterial({ map: popTex(id), transparent: true, depthTest: false, depthWrite: false }));
  sp.renderOrder = 10; sp.scale.setScalar(0.01); return sp;
}
const pops = [];
function showPop(car, id) {
  if (!ITEMS[id] || !car.mesh) return;
  for (const p of pops) if (p.car === car) p.t = Math.max(p.t, 1.2); // an old pop for this car hurries off
  const sp = netMark(makePopSprite(id), 'pop:' + id); scene.add(sp);
  pops.push({ car, sp, t: 0 });
}
function updatePops(dt) {
  for (let k = pops.length - 1; k >= 0; k--) {
    const p = pops[k]; p.t += dt;
    const g = p.car.mesh.group.position, t = p.t;
    const s = t < 0.18 ? 4.2 * (t / 0.18) : t < 0.3 ? 4.2 - 0.8 * ((t - 0.18) / 0.12) : t < 1.3 ? 3.4 : 3.4 * Math.max(0, 1 - (t - 1.3) / 0.35);
    p.sp.scale.setScalar(Math.max(0.01, s));
    p.sp.position.set(g.x, g.y + 4.2 + Math.max(0, t - 1.0) * 3, g.z);
    if (t > 1.65) { scene.remove(p.sp); pops.splice(k, 1); }
  }
}

// ----- shared effects -----
function shielded(car) {
  if (car.shield > 0) {
    car.shield = 0; if (car.shieldMesh) car.shieldMesh.visible = false;
    burst(car.pos.x, 1.2, car.pos.z, 0x80d8ff, 20, 7, 4, 0.5); tone(1200, 0.25, 'triangle', 0.08, -600);
    return true;
  }
  return false;
}
function shove(car, nx, nz, power, up = 0, spin = 0) {
  if (shielded(car)) return;
  car.vel.x += nx * power; car.vel.y += nz * power;
  if (up) { car.vy = Math.max(car.vy, up); car.y = Math.max(car.y, 0.01); }
  if (spin) car.spin = Math.max(car.spin, spin);
  rumble(car, Math.min(1, power / 25), 0.8, 250);
}
let blastBy = null; // the car whose weapon made the current blast (for "BLUE smashed the beach hut!")
function blast(x, z, R, power, color = 0xff6f00, y) {
  if (y == null) y = groundAt(x, z);
  if (!netClient && state === 'race') hideoutsHit(x, z, R);
  boomFx(x, y, z, R, color);
  if (!fxStyled()) { burst(x, y + 1, z, color, 22, 11, 11, 0.8); burst(x, y + 1, z, 0xffeb3b, 12, 8, 9, 0.5); burst(x, y + 1, z, 0x616161, 8, 4, 5, 1.1); } // (38b-styled-fx.js draws its own)
  wsfx(R >= 9 ? 'explode.big' : 'explode', { x, z }, Math.min(1, R / 10), () => { noise(0.45, 0.4, 500); tone(110, 0.35, 'square', 0.09, -70); tone(55, 0.6, 'sine', 0.22, -20); });
  // camera thump: biggest when the blast is near the middle of the action
  if (typeof camShake !== 'undefined' && typeof camTarget !== 'undefined') {
    const d = Math.hypot(x - camTarget.x, z - camTarget.z), near = Math.max(0, 1 - d / 60);
    camShake = Math.max(camShake, TUNING.weapons.shake * Math.min(1.4, R / 8) * (0.35 + 0.65 * near));
  }
  for (const c of cars) {
    if (!c.active || !c.alive || c.falling || c === blastSpare) continue;
    const dx = c.pos.x - x, dz = c.pos.z - z, d = Math.hypot(dx, dz);
    if (d > R || !sameLevel(c, y, Math.max(4, R * 0.5))) continue;
    const s = 1 - d / R, nx = d > 0.01 ? dx / d : Math.random() - 0.5, nz = d > 0.01 ? dz / d : Math.random() - 0.5;
    shove(c, nx, nz, 8 + power * s, 5 + 8 * s, 0.25 + 0.4 * s);
  }
}
// ----- explosion look: a white flash, a shockwave ring racing over the road, a scorch mark left behind -----
// boomFx is sent to joined laptops too (21-net.js), so everyone sees the same bang.
const fxList = [];
const fxGeo = { ball: new T.SphereGeometry(1, 16, 12), ring: new T.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), disc: new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2) };
function fxMesh(kind, color, opacity, blending) {
  let f = fxList.find(q => !q.live && q.kind === kind);
  if (!f) {
    const mat = kind === 'scorch'
      ? new T.MeshBasicMaterial({ color: 0x1a1410, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      : new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    f = { kind, m: new T.Mesh(kind === 'flash' ? fxGeo.ball : kind === 'ring' ? fxGeo.ring : fxGeo.disc, mat), live: false };
    f.m.renderOrder = kind === 'scorch' ? 1 : 5; scene.add(f.m); fxList.push(f);
  }
  f.live = true; f.t = 0; f.m.visible = true; f.m.material.color.setHex(color); f.m.material.opacity = opacity;
  return f;
}
function boomFx(x, y, z, R, color = 0xff6f00) {
  const W = TUNING.weapons;
  if (W.flash > 0) { const f = fxMesh('flash', 0xfff6d0, 1); f.m.position.set(x, y + 1.2, z); f.R = R * 0.55 * W.flash; f.life = 0.18; f.m.scale.setScalar(0.1); }
  if (W.flash > 0) { const f = fxMesh('flash', color, 0.9); f.m.position.set(x, y + 1, z); f.R = R * 0.4 * W.flash; f.life = 0.42; f.m.scale.setScalar(0.1); }
  if (W.ring > 0) { const f = fxMesh('ring', 0xfff3c4, 0.85); f.m.position.set(x, y + 0.25, z); f.R = R * 1.15 * W.ring; f.life = 0.38; f.m.scale.setScalar(0.5); }
  if (W.scorch > 0 && fxList.filter(q => q.live && q.kind === 'scorch').length < 24) {
    const f = fxMesh('scorch', 0x1a1410, 0.6); f.m.position.set(x, y + 0.06, z); f.m.rotation.y = Math.random() * 6; f.m.scale.setScalar(R * 0.38); f.R = R; f.life = W.scorch;
  }
}
// the weapon a car holds, on its roof. Built from car.item on every screen (joined laptops too).
const MOUNT_Y = { classic: 1.98, racer: 1.25, buggy: 2.45, monster: 3.1, van: 2.42 };
const MOUNT_Z = { classic: -0.3, racer: -0.4, buggy: -0.15, monster: -0.3, van: -0.4 };
let mountT = 0;
function updateMounts(dt) {
  mountT += dt;
  for (const car of cars) {
    const want = settings.weapons && car.active && car.alive && !car.falling && car.item && car.mesh && car.mesh.group.visible ? car.item : null;
    if (car.mount && car.mount.userData.id !== want) { scene.remove(car.mount); car.mount = null; }
    if (!want) continue;
    if (!car.mount) {
      const holder = new T.Group(), w = makeWeaponModel(want); holder.add(w); holder.userData = { id: want, model: w, t: 0 };
      scene.add(holder); car.mount = holder;
    }
    const h = car.mount, g = car.mesh.group, w = h.userData.model, type = car.type || 'classic';
    const b = g.userData.body; // ride on the sprung body so the weapon leans and bounces with the car (09b-body.js)
    if (b) { b.updateWorldMatrix(true, false); b.matrixWorld.decompose(h.position, h.quaternion, h.scale); h.scale.set(1, 1, 1); }
    else { h.position.copy(g.position); h.quaternion.copy(g.quaternion); }
    h.userData.t += dt;
    const pop = Math.min(1, h.userData.t / 0.25), s = pop < 1 ? 1.25 * Math.sin(pop * Math.PI / 2) : 1; // springs up onto the roof
    w.scale.setScalar(Math.max(0.01, s * 1.15));
    w.position.set(0, (MOUNT_Y[type] || 2) - (b ? b.userData.pivot : 0), MOUNT_Z[type] || -0.3);
    w.userData.firing = car.gunT > 0;
    animWeaponModel(w, mountT + car.i, dt);
  }
}
function updateWeaponFx(dt) {
  updateLasers(dt);
  updateMounts(dt);
  for (const f of fxList) {
    if (!f.live) continue;
    f.t += dt; const u = f.t / f.life;
    if (u >= 1) { f.live = false; f.m.visible = false; continue; }
    if (f.kind === 'flash') { const e = 1 - Math.pow(1 - u, 3); f.m.scale.setScalar(0.1 + f.R * e); f.m.material.opacity = (1 - u) * (1 - u); }
    else if (f.kind === 'ring') { const e = 1 - Math.pow(1 - u, 2); f.m.scale.setScalar(0.5 + f.R * e); f.m.material.opacity = 0.85 * (1 - u); }
    else f.m.material.opacity = 0.6 * Math.min(1, (f.life - f.t) / 2.5);
  }
}
function clearWeaponFx() { for (const f of fxList) { f.live = false; f.m.visible = false; } for (const l of lasers) { scene.remove(l); } lasers.clear(); }

// ----- homing missile lock: a red laser from the holder to the car it's locked on, and a spinning
// red reticle on that car. Everyone can see who's about to be hit. Net recipe 'laser:i:j' / 'lock:j'
// (cars by index), so joined laptops draw the same thing from their own car positions.
const lasers = new Set();
const laserMat = new T.MeshBasicMaterial({ color: 0xff1030, transparent: true, opacity: 0.9, depthWrite: false });
const laserGeo = new T.BoxGeometry(0.22, 0.22, 1).translate(0, 0, 0.5);
const reticleGeo = (() => { // four red corner arcs
  const parts = [];
  for (let q = 0; q < 4; q++) parts.push(new T.RingGeometry(2.9, 3.6, 6, 1, q * Math.PI / 2 + 0.25, Math.PI / 2 - 0.5));
  return { parts };
})();
function makeLaserObj(recipe) {
  const [kind, a, b] = recipe.split(':');
  const g = new T.Group();
  const from = kind === 'laser' ? cars[+a] : null, to = cars[kind === 'laser' ? +b : +a];
  if (from) { const beam = new T.Mesh(laserGeo, laserMat); beam.renderOrder = 6; g.add(beam); g.userData.beam = beam; }
  const ret = new T.Group();
  for (const p of reticleGeo.parts) ret.add(new T.Mesh(p, new T.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide })));
  ret.rotation.x = -Math.PI / 2; const piv = new T.Group(); piv.add(ret); g.add(piv); g.userData.ret = piv;
  g.userData.lz = { from, to, t: 0, fast: kind === 'lock' };
  lasers.add(g);
  return g;
}
const lzA = new T.Vector3(), lzB = new T.Vector3();
function updateLasers(dt) {
  for (const g of lasers) {
    if (!g.parent) { lasers.delete(g); continue; }
    const L = g.userData.lz; L.t += dt;
    g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.setScalar(1); // net sync may move the holder group: keep it at the origin
    const to = L.to && L.to.mesh.group; if (!to) continue;
    lzB.copy(to.position); lzB.y += 0.9;
    const piv = g.userData.ret, pulse = 1 + 0.18 * Math.sin(L.t * (L.fast ? 26 : 12));
    piv.position.set(lzB.x, (L.to.gy || 0) + 0.3, lzB.z); piv.rotation.y = L.t * (L.fast ? 5 : 2); piv.scale.setScalar(pulse);
    const beam = g.userData.beam;
    if (beam && L.from) {
      lzA.copy(L.from.mesh.group.position); lzA.y += 1.1;
      beam.position.copy(lzA); beam.lookAt(lzB); beam.scale.set(1, 1, lzA.distanceTo(lzB));
      laserMat.opacity = 0.75 + 0.25 * Math.random();
    }
  }
}
// ----- things stuck to a car while a weapon runs: the flamethrower's jet of fire, the ram's glowing plough -----
// Net recipe 'att:flame' / 'att:ram'; the host moves them, joined laptops just copy.
const attGeo = {
  flame: new T.ConeGeometry(1.5, 9, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, -4.5 - 2.2), // points backwards from the tail
  flameCore: new T.ConeGeometry(0.7, 6, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, -3 - 2.2),
  ram: (() => { const g = new T.CylinderGeometry(0, 2.6, 1.6, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI); g.scale(1, 0.55, 1); return g.translate(0, 0, 3.1); })(),
};
function makeAttObj(kind) {
  const g = new T.Group();
  if (kind === 'flame') {
    g.add(new T.Mesh(attGeo.flame, new T.MeshBasicMaterial({ color: 0xff5a00, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })));
    g.add(new T.Mesh(attGeo.flameCore, new T.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })));
  } else if (kind === 'gloveL' || kind === 'gloveR') {
    const sx = kind === 'gloveL' ? 1 : -1; // car's left is +x in its own frame
    const arm = new T.Mesh(new T.BoxGeometry(1, 0.18, 0.18), new T.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.9, roughness: 0.3 }));
    arm.geometry.translate(0.5 * sx, 0, 0); g.add(arm); g.userData.arm = arm;
    const glove = new T.Mesh(new T.SphereGeometry(0.75, 14, 10), new T.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4, emissive: 0x4a0000 })); glove.scale.set(1, 0.9, 1.15); g.add(glove); g.userData.glove = glove; g.userData.sx = sx;
  } else {
    g.add(new T.Mesh(attGeo.ram, new T.MeshStandardMaterial({ color: 0xff7043, emissive: 0xff3d00, emissiveIntensity: 1.2, transparent: true, opacity: 0.85, flatShading: true })));
  }
  return g;
}
function attach(car, kind, on) {
  const key = 'att_' + kind;
  if (on && !car[key]) { car[key] = netMark(makeAttObj(kind), 'att:' + kind); scene.add(car[key]); }
  if (!on && car[key]) { scene.remove(car[key]); car[key] = null; }
  const m = car[key]; if (!m) return;
  const g = car.mesh.group; m.position.copy(g.position); m.position.y += 0.9; m.rotation.set(0, car.h, 0);
  if (kind === 'flame') m.scale.setScalar(0.85 + Math.random() * 0.3); // flicker
  else if (m.userData.glove) { // shoots out to the side, then springs back
    const u = Math.max(0, car.punchT || 0) / 0.45, reach = 1.4 + 3.4 * Math.sin(Math.min(1, (1 - u) * 2.2) * Math.PI / 2) * (u > 0.15 ? 1 : u / 0.15), sx = m.userData.sx;
    m.userData.glove.position.set(sx * (1.1 + reach), 0, 0); m.userData.arm.scale.x = 1 + reach;
  }
  else m.scale.setScalar(1 + 0.08 * Math.sin(performance.now() / 40));
}
function carY(car) { return car.mesh && car.mesh.group ? car.mesh.group.position.y : (car.gy || 0) + (car.y || 0); }
function lockOn(car, tgt) { // host: show (or move, or drop) car's laser
  if (car.lockTgt === tgt && (!tgt || car.laser)) return;
  if (car.laser) { scene.remove(car.laser); car.laser = null; }
  car.lockTgt = tgt || null;
  if (tgt) {
    const r = 'laser:' + car.i + ':' + tgt.i;
    car.laser = netMark(makeLaserObj(r), r); scene.add(car.laser);
    wsfx('homing.lock', tgt, 0.7, () => tone(1600, 0.06, 'square', 0.04));
    rumble(tgt, 0.1, 0.4, 120);
  }
}
function fwd(car) { return { x: Math.sin(car.h), z: Math.cos(car.h) }; }
function aliveOthers(car) { return activeCars().filter(o => o !== car && o.alive && !o.falling && !(o.ghostT > 0) && !sameTeam(o, car)); }
function inCone(car, o, range, cosLimit) {
  const f = fwd(car), dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz);
  return d < range && d > 0.1 && (dx * f.x + dz * f.z) / d >= cosLimit;
}
// nearest rival in a cone ahead (dir = 1) or behind (dir = -1)
function rivalInCone(car, dir, range, cosLimit) {
  const f = fwd(car); let best = null, bd = range;
  for (const o of aliveOthers(car)) {
    const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz);
    if (d > bd || d < 0.1) continue;
    if ((dx * f.x + dz * f.z) / d * dir < cosLimit) continue;
    best = o; bd = d;
  }
  return best;
}
const shotGeo = { missile: new T.ConeGeometry(0.45, 2.2, 8).rotateX(Math.PI / 2), shell: new T.SphereGeometry(0.55, 10, 8), bullet: new T.BoxGeometry(0.18, 0.18, 1.1), drum: new T.CylinderGeometry(0.9, 0.9, 1.6, 12).rotateZ(Math.PI / 2), lava: new T.IcosahedronGeometry(1.3, 1) };
const shotMat = {
  missile: new T.MeshStandardMaterial({ color: 0xe0e0e0, emissive: 0xff3d00, emissiveIntensity: 1.2 }),
  homing: new T.MeshStandardMaterial({ color: 0xffcdd2, emissive: 0xff1744, emissiveIntensity: 1.6 }),
  shell: new T.MeshStandardMaterial({ color: 0x37474f, emissive: 0xff6d00, emissiveIntensity: 0.8 }),
  bullet: new T.MeshBasicMaterial({ color: new T.Color(3, 2.6, 1) }),
  drum: new T.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5, metalness: 0.4 }),
  lava: new T.MeshStandardMaterial({ color: 0x3e2723, emissive: 0xff5722, emissiveIntensity: 1.6, roughness: 0.9, flatShading: true }),
};

// ----- Volcano Run: lava bombs while the volcano erupts -----
// Bombs arc out of the crater onto the road just ahead of a car, with a red target showing where.
// Some don't burst on landing: they roll downhill (maybe onto the road below) and burst on whoever they hit.
TUNING.lava = { every: 1.6, flight: 1.7, radius: 7, power: 20, roll: 0.4, maxLive: 4 };
TUNING_RANGES.lava = {
  every: [0.3, 6, 0.1, 'Lava bomb every (s)'], flight: [0.8, 3, 0.1, 'Lava bomb flight time (s)'],
  radius: [3, 14, 0.5, 'Lava bomb blast radius'], power: [5, 50, 1, 'Lava bomb power'],
  roll: [0, 1, 0.05, 'Share of lava bombs that roll downhill'], maxLive: [1, 10, 1, 'Most lava bombs at once'],
};
let lavaT = 0, lavaForce = false;
function volcState() { return typeof VOLC !== 'undefined' && VOLC ? VOLC : window.__volcano || null; } // Volcano Run's state (src/28-volcano.js)
function lavaActive() { const v = volcState(); return lavaForce || (!!v && v.phase === 'erupting' && v.bombs !== false); } // Volcano Run turns bombs off with VOLC.bombs = false (TUNING.volcano.bombs)
function craterPos() { const v = volcState(), c = v && v.crater; return c ? { x: c.x, y: c.y, z: c.z } : { x: 12, y: 43, z: -2 }; }
function updateLava(dt) {
  if (!lavaActive() || state !== 'race') { lavaT = 0.5; return; }
  const L = TUNING.lava;
  lavaT -= dt;
  if (lavaT > 0 || shots.filter(q => q.kind === 'lava').length >= L.maxLive) return;
  lavaT = L.every * (0.6 + Math.random() * 0.8);
  const live = activeCars().filter(c => c.alive && !c.falling); if (!live.length) return;
  const c = live[Math.floor(Math.random() * live.length)];
  const lead = 0.8 + Math.random() * 0.9; // aim where they'll be, give or take
  const tx = c.pos.x + c.vel.x * lead + (Math.random() - 0.5) * 6, tz = c.pos.z + c.vel.y * lead + (Math.random() - 0.5) * 6;
  const cr = craterPos(), ty = groundAt(tx, tz, c.idx);
  const m = netMark(new T.Mesh(shotGeo.lava, shotMat.lava), 'shot:lava'); m.position.set(cr.x, cr.y, cr.z); scene.add(m);
  const sh = { kind: 'lava', m, owner: null, t: 0, life: 99, sx: cr.x, sy: cr.y, sz: cr.z, tx, ty, tz, dur: L.flight, lift: 1.3, idx: c.idx, pos: m.position, vx: 0, vz: 0, speed: 0 };
  if (typeof makeTargetMesh === 'function') {
    sh.ring = netMark(makeTargetMesh(false), 'tgt'); sh.fill = netMark(makeTargetMesh(true), 'tgtfill');
    for (const q of [sh.ring, sh.fill]) { q.position.set(tx, ty + 0.12, tz); scene.add(q); }
    sh.ring.scale.setScalar(L.radius); sh.fill.scale.setScalar(0.01);
  }
  shots.push(sh);
  wsfx('sky.rocket', { x: cr.x, z: cr.z }, 0.6, () => noise(0.5, 0.2, 300));
}
// one lava bomb's frame; returns true when it's finished
function stepLava(s, dt) {
  const L = TUNING.lava;
  s.m.rotation.x += dt * 3; s.m.rotation.z += dt * 2;
  if (Math.random() < 0.8) burst(s.m.position.x, s.m.position.y, s.m.position.z, Math.random() < 0.5 ? 0xff6d00 : 0x424242, 1, 1.5, 1, 0.6);
  if (!s.rolling) {
    const f2 = Math.min(1, s.t / s.dur), apex = 14 + Math.hypot(s.tx - s.sx, s.tz - s.sz) * 0.15;
    s.m.position.set(s.sx + (s.tx - s.sx) * f2, s.sy + (s.ty + 1.3 - s.sy) * f2 + Math.sin(f2 * Math.PI) * apex, s.sz + (s.tz - s.sz) * f2);
    if (s.fill) s.fill.scale.setScalar(Math.max(0.01, L.radius * f2));
    if (s.ring) s.ring.visible = f2 < 0.75 || Math.sin(s.t * 40) > 0;
    if (f2 < 1) return false;
    for (const q of [s.ring, s.fill]) if (q) scene.remove(q);
    s.ring = s.fill = null;
    if (Math.random() < L.roll) { // it lands with a thud and starts to roll downhill
      s.rolling = true; s.rollT = 0; s.vx = 0; s.vz = 0;
      burst(s.tx, s.ty + 0.5, s.tz, 0xff6d00, 10, 6, 4, 0.5); wsfx('explode', { x: s.tx, z: s.tz }, 0.3, () => tone(80, 0.25, 'sine', 0.12, -30));
      if (typeof camShake !== 'undefined') camShake = Math.max(camShake, 0.15);
      return false;
    }
    blast(s.tx, s.tz, L.radius, L.power, 0xff3d00, s.ty);
    return true;
  }
  // rolling: speed up down the steepest slope, burst on a car or after a few seconds
  s.rollT += dt;
  const x = s.m.position.x, z = s.m.position.z;
  const gx = groundAt(x + 1, z, s.idx) - groundAt(x - 1, z, s.idx), gz = groundAt(x, z + 1, s.idx) - groundAt(x, z - 1, s.idx);
  s.vx += -gx * 18 * dt; s.vz += -gz * 18 * dt;
  const sp = Math.hypot(s.vx, s.vz); if (sp > 30) { s.vx *= 30 / sp; s.vz *= 30 / sp; }
  s.m.position.x += s.vx * dt; s.m.position.z += s.vz * dt;
  s.idx = nearestIdx(s, false);
  s.m.position.y = groundAt(s.m.position.x, s.m.position.z, s.idx) + 1.3;
  const hit = cars.some(o => o.active && o.alive && !o.falling && Math.hypot(o.pos.x - s.m.position.x, o.pos.z - s.m.position.z) < 2.6);
  if (hit || s.rollT > 3.5) { blast(s.m.position.x, s.m.position.z, L.radius, L.power, 0xff3d00, s.m.position.y - 1.3); return true; }
  return false;
}
function addShot(kind, car, extra) {
  const m = netMark(new T.Mesh(shotGeo[kind === 'homing' ? 'missile' : kind], shotMat[kind]), 'shot:' + kind); m.castShadow = true;
  const f = fwd(car), back = kind === 'drum' ? -1 : 1;
  const lift = kind === 'drum' ? 0.9 : 1.1, sx = car.pos.x + f.x * 3 * back, sz = car.pos.z + f.z * 3 * back;
  m.position.set(sx, groundAt(sx, sz, car.idx) + lift, sz);
  scene.add(m);
  const s = { kind, m, owner: car, t: 0, vx: f.x, vz: f.z, lift, idx: car.idx, pos: m.position, ...extra };
  shots.push(s); return s;
}
function makeHazardMesh(kind) {
  let m;
  if (kind === 'oil') { m = new T.Mesh(new T.CircleGeometry(3.2, 20), new T.MeshStandardMaterial({ color: 0x111111, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.85 })); m.rotation.x = -Math.PI / 2; }
  else { m = new T.Group(); const body = new T.Mesh(new T.CylinderGeometry(0.7, 0.8, 0.35, 12), new T.MeshStandardMaterial({ color: 0x263238, metalness: 0.6, roughness: 0.4 })); m.add(body); const led = new T.Mesh(new T.SphereGeometry(0.16, 8, 6), new T.MeshBasicMaterial({ color: 0xff1744 })); led.position.y = 0.25; m.add(led); m.userData.led = led; }
  return m;
}
function dropHazard(kind, car) {
  const f = fwd(car), x = car.pos.x - f.x * 3.2, z = car.pos.z - f.z * 3.2;
  placeHazard(kind, car, x, z, groundAt(x, z, car.idx), kind === 'oil' ? 0 : 1.0);
}
function placeHazard(kind, car, x, z, gy, armed) {
  const m = netMark(makeHazardMesh(kind), 'haz:' + kind);
  m.position.set(x, gy + (kind === 'oil' ? 0.08 : 0.18), z);
  scene.add(m);
  hazards.push({ kind, m, x, z, t: 0, owner: car, life: kind === 'oil' ? 22 : 30, armed });
}

// ----- scenery lock-on: with nobody ahead of you, your weapon aims at the nearest thing ahead that can
// be smashed (beach huts, the boat ramp, the lighthouse, the Beach sign), and a yellow target shows it -----
const BT_WEAPONS = { missile: 1, homing: 1, gun: 1, mortar: 1, nuke: 1, swarm: 1, drum: 1, mine: 1, oil: 1 };
function breakTargets() {
  const out = [];
  if (typeof smashTargets === 'function' && typeof smash !== 'undefined' && smash.on)
    for (const t of smashTargets()) out.push({ name: t.kind, x: t.x, z: t.z, base: t.y != null ? t.y : groundAt(t.x, t.z), aimY: t.aimY || 1, r: t.aimR || t.r || 3 });
  for (const e of crates) if (e.hide && !e.hide.broken && e.gone <= 0) out.push({ name: 'hideout', x: e.x, z: e.z, base: e.hide.g.position.y, aimY: 1.2, r: e.hide.r });
  if (typeof bsign !== 'undefined' && bsign.on && bsign.st === 0 && bsign.L) out.push({ name: 'sign', x: bsign.L.x, z: bsign.L.z, base: groundAt(bsign.L.x, bsign.L.z), aimY: 3, r: 4 });
  return out;
}
// the breakable thing to aim at, as a stand-in target (shaped like a car where weapons need one), or null
function breakAhead(car, range = 110) {
  if (rivalInCone(car, 1, range, 0.5)) return null; // a player ahead comes first
  const f = fwd(car); let best = null, bd = range;
  for (const t of breakTargets()) {
    const dx = t.x - car.pos.x, dz = t.z - car.pos.z, d = Math.hypot(dx, dz);
    if (d > bd || d < 3 || (dx * f.x + dz * f.z) / d < 0.6) continue;
    best = t; bd = d;
  }
  if (!best) return null;
  return { bt: true, name: best.name, pos: { x: best.x, z: best.z }, vel: { x: 0, y: 0 }, alive: true, falling: false, gy: best.base, y: best.aimY, i: -1, prog: 0, r: best.r, d: bd };
}
const btMat = new T.MeshBasicMaterial({ color: 0xffd600, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide });
function makeBtLock() {
  const g = new T.Group(), ret = new T.Group();
  for (const p of reticleGeo.parts) ret.add(new T.Mesh(p, btMat));
  ret.rotation.x = -Math.PI / 2; g.add(ret); g.userData.ret = ret;
  const pole = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 1, 6).translate(0, 0.5, 0), btMat); g.add(pole); g.userData.pole = pole;
  const tip = new T.Mesh(new T.ConeGeometry(0.9, 1.4, 4).rotateX(Math.PI), btMat); g.add(tip); g.userData.tip = tip; // a big arrow pointing down at it
  g.traverse(o => { o.renderOrder = 8; });
  return g;
}
function showBtLock(car, t, dt) {
  if (!t) { if (car.btLock) { scene.remove(car.btLock); car.btLock = null; } return; }
  if (!car.btLock) { car.btLock = netMark(makeBtLock(), 'btlock'); scene.add(car.btLock); wsfx('homing.lock', car, 0.5, () => tone(1300, 0.06, 'square', 0.04)); }
  const g = car.btLock, u = g.userData, now = performance.now() / 1000, k = Math.max(1, t.r / 2.9);
  g.position.set(t.pos.x, t.gy + 0.3, t.pos.z);
  u.ret.rotation.z = now * 2; u.ret.scale.setScalar(k * (1 + 0.12 * Math.sin(now * 10)));
  u.pole.scale.y = t.y + 3; u.tip.position.y = t.y + 4.5 + Math.sin(now * 6) * 0.6;
}
// ----- fire button: tap to use; with a bomb, hold to aim a throw ahead -----
// Called once a tick per car in a race (15-main-loop.js), instead of firing on the press.
function fireInput(car, fire, dt) {
  const T2 = TUNING.throw;
  if (!car.item || !THROWABLE[car.item] || !settings.weapons) {
    if (fire && !car.firePrev) useItem(car);
    car.firePrev = fire; car.chargeT = -1; showArc(car, null); return;
  }
  if (!car.human) { // computer drivers: aiWantsFire says whether to throw (rival ahead) or drop (rival behind)
    if (fire && !car.firePrev) useItem(car, car.aiThrowK != null ? { throwK: car.aiThrowK } : undefined);
    car.firePrev = fire; return;
  }
  if (fire) {
    car.chargeT = car.firePrev && car.chargeT >= 0 ? car.chargeT + dt : 0;
    showArc(car, car.chargeT > T2.tap ? throwSpot(car, throwK(car)) : null);
  } else if (car.firePrev) {
    const held = car.chargeT;
    showArc(car, null); car.chargeT = -1;
    useItem(car, held > T2.tap ? { throwK: throwK(car, held) } : undefined);
  }
  car.firePrev = fire;
}
function throwK(car, held = car.chargeT) { const T2 = TUNING.throw; return Math.max(0, Math.min(1, (held - T2.tap) / Math.max(0.05, T2.charge - T2.tap))); }
// where a throw of strength k lands: ahead of the car, allowing for how fast it's going
function throwSpot(car, k) {
  const T2 = TUNING.throw, f = fwd(car);
  const bt = car.btT; // locked on to scenery within reach: it lands right on it
  if (bt && bt.d <= T2.far + 6) { const d = bt.d, fl = T2.flight + d / 120; return { x: bt.pos.x, z: bt.pos.z, y: bt.gy, d, fl, bt: true }; }
  const d = T2.near + (T2.far - T2.near) * k, fl = T2.flight + d / 120;
  const x = car.pos.x + f.x * d + car.vel.x * fl * 0.6, z = car.pos.z + f.z * d + car.vel.y * fl * 0.6;
  return { x, z, y: groundAt(x, z, undefined, carY(car) + 4), d, fl };
}
// the aim arc: a row of dots from the car to a ring where it will land (net objects, so laptop players see it)
const arcDotGeo = new T.SphereGeometry(0.42, 8, 6), arcDotMat = new T.MeshBasicMaterial({ color: 0xfff59d, transparent: true, opacity: 0.9, depthWrite: false });
const arcRingMat = new T.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide });
function makeArcDot() { const m = new T.Mesh(arcDotGeo, arcDotMat); m.renderOrder = 7; return m; }
function makeArcRing() { const m = new T.Mesh(new T.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), arcRingMat); m.renderOrder = 7; return m; }
const ARC_DOTS = 12;
function showArc(car, spot) {
  if (!spot) { if (car.arc) { for (const m of car.arc) scene.remove(m); car.arc = null; } return; }
  if (!car.arc) { car.arc = []; for (let q = 0; q < ARC_DOTS; q++) { const m = netMark(makeArcDot(), 'arcdot'); scene.add(m); car.arc.push(m); } const r = netMark(makeArcRing(), 'arcring'); scene.add(r); car.arc.push(r); }
  const sy = carY(car) + 1.4, apex = 3 + spot.d * 0.22, t = performance.now() / 1000;
  for (let q = 0; q < ARC_DOTS; q++) {
    const u = ((q + (t * 2.5) % 1) / ARC_DOTS); // dots march along the arc
    car.arc[q].position.set(car.pos.x + (spot.x - car.pos.x) * u, sy + (spot.y - sy) * u + Math.sin(u * Math.PI) * apex, car.pos.z + (spot.z - car.pos.z) * u);
    car.arc[q].scale.setScalar(0.7 + 0.5 * u);
  }
  const ring = car.arc[ARC_DOTS]; ring.position.set(spot.x, spot.y + 0.15, spot.z);
  ring.scale.setScalar((car.item === 'drum' ? 5 : car.item === 'oil' ? 3.2 : 2.2) * (1 + 0.08 * Math.sin(t * 12)));
}
// throw a bomb: it flies in an arc and does its thing where it lands
function lobItem(car, id, k) {
  const sp = throwSpot(car, k), f = fwd(car);
  const m = netMark(makeWeaponModel(id), 'lobm:' + id); m.scale.setScalar(1.3);
  const sx = car.pos.x + f.x * 1.5, sz = car.pos.z + f.z * 1.5, sy = carY(car) + 1.8;
  m.position.set(sx, sy, sz); scene.add(m);
  shots.push({ kind: 'lob', item: id, m, owner: car, t: 0, life: 99, sx, sy, sz, tx: sp.x, ty: sp.y, tz: sp.z, dur: sp.fl, apex: 3 + sp.d * 0.22, lift: 0, idx: car.idx, pos: m.position, vx: 0, vz: 0, speed: 0 });
  wsfx('throw', car, 0.6 + 0.4 * k, () => tone(420, 0.25, 'triangle', 0.06, 300));
}
function stepLob(s, dt) {
  const u = Math.min(1, s.t / s.dur);
  s.m.position.set(s.sx + (s.tx - s.sx) * u, s.sy + (s.ty + 0.4 - s.sy) * u + Math.sin(u * Math.PI) * s.apex, s.sz + (s.tz - s.sz) * u);
  s.m.rotation.x += dt * 7; s.m.rotation.z += dt * 3;
  if (u < 1) return false;
  const x = s.tx, z = s.tz;
  if (s.item === 'drum') blast(x, z, 10, 22, undefined, s.ty); // a drum bomb goes off where it lands
  else placeHazard(s.item, s.owner, x, z, s.ty, s.item === 'mine' ? 0.5 : 0); // oil splats, a mine beds in
  burst(x, s.ty + 0.5, z, s.item === 'oil' ? 0x212121 : 0xbdbdbd, 8, 5, 3, 0.4);
  return true;
}
// ----- using items -----
function useItem(car, opts) {
  if (!car.item || !settings.weapons) return;
  const id = car.item, f = fwd(car);
  const bt = car.btT || null; // scenery to aim at (nobody ahead)
  if (opts && opts.throwK != null && THROWABLE[id]) { lobItem(car, id, opts.throwK); car.ammo--; if (car.ammo <= 0) car.item = null; phoneItem(car); return; }
  switch (id) {
    case 'oil': dropHazard('oil', car); noise(0.3, 0.15, 900); break;
    case 'mine': dropHazard('mine', car); tone(500, 0.08, 'square', 0.05); break;
    case 'missile': { const sh = addShot('missile', car, { speed: 70, life: 2.2, bt }); if (bt) { const dx = bt.pos.x - car.pos.x, dz = bt.pos.z - car.pos.z, d = Math.hypot(dx, dz) || 1; sh.vx = dx / d; sh.vz = dz / d; } } tone(700, 0.4, 'sawtooth', 0.06, -300); break;
    case 'homing': {
      const target = car.lockTgt || bt || rivalInCone(car, 1, 90, 0.2) || aliveOthers(car).sort((a, b) => b.prog - a.prog)[0];
      const sh = addShot('homing', car, { speed: 55, life: 3.5, target });
      if (target && !target.bt) { const r = 'lock:' + target.i; sh.lock = netMark(makeLaserObj(r), r); scene.add(sh.lock); rumble(target, 0.3, 0.6, 300); }
      lockOn(car, null);
      wsfx('fire.homing', car, 1, () => tone(900, 0.5, 'sawtooth', 0.06, -500)); break;
    }
    case 'nuke': { // lobbed high at the leader: a huge red target, a long whistle, then a very big bang
      const tgt = bt || aliveOthers(car).sort((a, b) => b.prog - a.prog)[0];
      const tx = tgt ? tgt.pos.x + tgt.vel.x * 2.2 : car.pos.x + f.x * 60, tz = tgt ? tgt.pos.z + tgt.vel.y * 2.2 : car.pos.z + f.z * 60;
      const sh = addShot('shell', car, { sx: car.pos.x, sz: car.pos.z, tx, tz, dur: 2.6, life: 2.6, yRef: carY(tgt || car) + 3, R: 17, power: 34, apex: 45, nuke: true });
      sh.m.scale.setScalar(2.4);
      if (typeof makeTargetMesh === 'function') {
        const ty = groundAt(tx, tz, undefined, sh.yRef) + 0.12;
        sh.ring = netMark(makeTargetMesh(false), 'tgt'); sh.fill = netMark(makeTargetMesh(true), 'tgtfill');
        for (const m of [sh.ring, sh.fill]) { m.position.set(tx, ty, tz); scene.add(m); }
        sh.ring.scale.setScalar(17); sh.fill.scale.setScalar(0.01);
      }
      if (tgt && !tgt.bt) rumble(tgt, 0.4, 0.8, 600);
      toast(weaponPic('nuke') + ' NUKE INCOMING!');
      wsfx('fire.nuke', car, 1, () => tone(1200, 2.4, 'sine', 0.08, -1000)); break;
    }
    case 'swarm': { // four little homing missiles, one at each rival ahead (or several at the leader)
      const ahead = aliveOthers(car).filter(o => o.prog > car.prog).sort((a, b) => b.prog - a.prog);
      const targets = bt ? [bt] : ahead.length ? ahead : aliveOthers(car);
      for (let q = 0; q < 4; q++) {
        const target = targets[q % Math.max(1, targets.length)] || null, a = (q - 1.5) * 0.35;
        const sh = addShot('homing', car, { speed: 50 + q * 3, life: 4, target, vx: Math.sin(car.h + a), vz: Math.cos(car.h + a), small: true });
        sh.m.scale.setScalar(0.6);
        if (target && !target.bt && q < targets.length) { const r = 'lock:' + target.i; sh.lock = netMark(makeLaserObj(r), r); scene.add(sh.lock); }
      }
      wsfx('fire.swarm', car, 1, () => { for (let q = 0; q < 4; q++) setTimeout(() => tone(900 + q * 120, 0.3, 'sawtooth', 0.05, -500), q * 70); }); break;
    }
    case 'punch': { // the nearest rival alongside (either side) gets a glove in the door
      const left = { x: Math.cos(car.h), z: -Math.sin(car.h) }; // the car's left, in the world
      let best = null, bd = 9, side = 1;
      for (const o of aliveOthers(car)) {
        const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, along = dx * f.x + dz * f.z, lat = dx * left.x + dz * left.z;
        if (Math.abs(along) < 4.5 && Math.abs(lat) < bd && Math.abs(lat) > 0.5 && sameLevel(o, carY(car))) { bd = Math.abs(lat); best = o; side = lat > 0 ? 1 : -1; }
      }
      if (!best) { const o = rivalInCone(car, 1, 12, 0.3); if (o) { const lat = (o.pos.x - car.pos.x) * left.x + (o.pos.z - car.pos.z) * left.z; side = lat >= 0 ? 1 : -1; } }
      car.punchT = 0.45; car.punchSide = side;
      if (best) {
        shove(best, left.x * side, left.z * side, 30, 3.5, 0.3);
        burst(best.pos.x, carY(best) + 1, best.pos.z, 0xffffff, 10, 6, 4, 0.3); burst(best.pos.x, carY(best) + 1, best.pos.z, 0xffeb3b, 6, 4, 3, 0.25);
        if (typeof camShake !== 'undefined') camShake = Math.max(camShake, TUNING.weapons.shake * 0.4);
        wsfx('punch', best, 1, () => { noise(0.12, 0.3, 700); tone(140, 0.15, 'square', 0.1, -60); });
      } else wsfx('punch.miss', car, 0.5, () => noise(0.15, 0.08, 2500));
      break;
    }
    case 'gun': car.gunT = 1.2; car.gunHits = 0; wsfx('fire.gun', car, 1); break;
    case 'flame': car.flameT = TUNING.flame.time; car.vel.x += f.x * TUNING.flame.kick; car.vel.y += f.z * TUNING.flame.kick; rumble(car, 0.5, 0.6, 250); tone(110, 0.5, 'sawtooth', 0.08, 260); break;
    case 'mortar': {
      const M = TUNING.mortar, tgt = bt || rivalInCone(car, 1, 90, 0.3);
      // where everyone will be when it lands: lead by the whole flight, and never closer than 'ahead' metres
      // in front of where the firer will be by then
      const me = { x: car.pos.x + car.vel.x * M.flight, z: car.pos.z + car.vel.y * M.flight };
      let tx = tgt ? tgt.pos.x + (tgt.vel ? tgt.vel.x : 0) * M.flight : me.x + f.x * (M.ahead + 10), tz = tgt ? tgt.pos.z + (tgt.vel ? tgt.vel.y : 0) * M.flight : me.z + f.z * (M.ahead + 10);
      const fwdOf = (tx - me.x) * f.x + (tz - me.z) * f.z;
      if (fwdOf < M.ahead) { tx += f.x * (M.ahead - fwdOf); tz += f.z * (M.ahead - fwdOf); }
      const sh = addShot('shell', car, { sx: car.pos.x, sz: car.pos.z, tx, tz, dur: M.flight, life: M.flight, yRef: carY(tgt || car) + 3, apex: M.apex, spare: !!M.spare });
      // a red target where it will land, filling up as the shell comes down (same look as the chopper bombs)
      if (typeof makeTargetMesh === 'function') {
        const ty = groundAt(tx, tz, undefined, sh.yRef) + 0.12;
        sh.ring = netMark(makeTargetMesh(false), 'tgt'); sh.fill = netMark(makeTargetMesh(true), 'tgtfill');
        for (const m of [sh.ring, sh.fill]) { m.position.set(tx, ty, tz); scene.add(m); }
        sh.ring.scale.setScalar(9); sh.fill.scale.setScalar(0.01);
      }
      wsfx('fire.shell', car, 1, () => tone(300, 0.3, 'square', 0.07, 200)); break;
    }
    case 'drum': addShot('drum', car, { speed: -6, life: 7, vx: -f.x, vz: -f.z }); tone(200, 0.2, 'square', 0.05); break;
    case 'shock':
      burst(car.pos.x, carY(car) + 1, car.pos.z, 0x80d8ff, 40, 16, 3, 0.6); noise(0.4, 0.35, 900); tone(160, 0.5, 'sine', 0.12, -100);
      for (const o of aliveOthers(car)) { const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz); if (d < 16 && d > 0.1 && sameLevel(o, carY(car))) shove(o, dx / d, dz / d, 26 * (1 - d / 20), 3, 0.2); }
      break;
    case 'shield':
      car.shield = 8;
      if (!car.shieldMesh) { car.shieldMesh = netMark(new T.Mesh(new T.SphereGeometry(2.9, 20, 14), new T.MeshBasicMaterial({ color: 0x80d8ff, transparent: true, opacity: 0.22, depthWrite: false })), 'shield'); scene.add(car.shieldMesh); }
      car.shieldMesh.visible = true; tone(880, 0.3, 'triangle', 0.07, 300); break;
    case 'ram': car.ram = 3.5; car.vel.x += f.x * 18; car.vel.y += f.z * 18; tone(150, 0.6, 'sawtooth', 0.09, 300); break;
  }
  car.ammo--;
  if (car.ammo <= 0) car.item = null;
  phoneItem(car);
}

// ----- per-frame update -----
function updateWeapons(dt, now) {
  if (!settings.weapons) return;
  if (superT > 0) superT -= dt;
  if (state === 'race') smartPickups();
  // crates: spin, bob, get picked up, come back after a few seconds
  for (const c of crates) {
    if (c.gone > 0) { c.gone -= dt; if (c.gone <= 0) { c.m.visible = true; c.grow = 0; mendHideout(c); } continue; }
    if (c.hide && !c.hide.broken) { // still shut away inside its prop: the weapon floats over it like a sign; drive into it to smash it open
      c.m.visible = true; c.ph += dt; c.m.rotation.y += dt * 2.6;
      c.m.position.y = c.hide.g.position.y + c.hide.top + 1.6 + Math.sin(c.ph * 2) * 0.3;
      if (c.m.userData.model) animWeaponModel(c.m.userData.model, c.ph, dt);
      if (state === 'race' && !netClient) for (const car of cars) {
        if (!car.active || !car.alive || car.falling) continue;
        if (Math.hypot(car.pos.x - c.x, car.pos.z - c.z) < c.hide.r && sameLevel(car, c.hide.g.position.y + 0.5, 4)) { breakHideout(c, car); c.m.visible = true; c.hideGrace = 0.35; c.grab = car; break; }
      }
      continue;
    }
    if (c.hideGrace > 0) { c.hideGrace -= dt; c.m.visible = true; if (c.hideGrace <= 0) c.grab = null; } // the car that smashed it can grab it on the way through
    c.ph += dt; c.m.rotation.y += dt * (c.gold ? 2.6 : 1.6); c.m.position.y = (c.y == null ? 1.4 : c.y) + Math.sin(c.ph * 2) * 0.25;
    if (c.grow < 1) { c.grow = Math.min(1, c.grow + dt * 3); const u = c.grow; c.m.scale.setScalar(Math.max(0.01, 1 + Math.sin(u * Math.PI) * 0.35 * (1 - u) - (1 - u) * (1 - u))); } // pops back in with a bounce
    else if (c.m.scale.x !== 1) c.m.scale.setScalar(1);
    if (c.m.userData.model) animWeaponModel(c.m.userData.model, c.ph, dt);
    if (c.gold && Math.random() < dt * 6) burst(c.x + (Math.random() - 0.5) * 2, c.m.position.y + 1, c.z + (Math.random() - 0.5) * 2, 0xfff59d, 1, 1.5, 2, 0.5);
    if (state !== 'race') continue;
    for (const car of cars) {
      if (!car.active || !car.alive || car.falling) continue;
      // (a track can make one easier to catch, c.reach / c.tall, and one that swaps for what you hold, c.swap)
      const reach = c.hide ? c.hide.r : c.reach || 2.3, near = c.grab === car || Math.hypot(car.pos.x - c.x, car.pos.z - c.z) < reach;
      if (near && sameLevel(car, c.hide ? c.hide.g.position.y + 0.5 : c.y == null ? carY(car) : c.y, c.hide ? 4 : c.tall)) {
        // a weapon pickup waits for someone with empty hands; a mystery crate (hut bonus) breaks for anyone
        if (c.item && car.item && !(c.swap && car.item !== c.item)) continue;
        if (c.swap && car.item) car.item = null;
        const cy = c.m.position.y;
        c.gone = TUNING.pickups.back * (c.gold ? 2.25 : 1); c.m.visible = false; c.grab = null;
        if (c.item) { burst(c.x, cy, c.z, c.gold ? 0xffd740 : 0xffffff, 16, 7, 6, 0.5); burst(c.x, cy, c.z, 0xfff59d, 6, 3, 8, 0.7); }
        else { burst(c.x, cy, c.z, c.gold ? 0xffd740 : 0xffb300, 14, 7, 7, 0.6); burst(c.x, cy, c.z, c.gold ? 0xfffde7 : 0x8d6e63, 8, 5, 8, 0.9); } // the crate bursts into planks
        // you get the weapon you can see, except one that belongs to somebody else's vehicle (a horse's kick...)
        const other = c.item && ITEMS[c.item].veh && !(typeof VEH !== 'undefined' && VEH[car.type] && VEH[car.type].sig === c.item);
        const got = !c.item ? rollItem(car, c.gold) : other ? (roadPickup(c) ? mixFor(c, car) : c.base) : c.item;
        c.chosen = false; // it chooses afresh when it comes back
        if (roadPickup(c)) { c.visits = (c.visits || 0) + 1; car.lastRoad = got; }
        if (!car.item) { giveItem(car, got); if (ITEMS[got].super) { superT = TUNING.pickups.superEvery; toast(`${car.color ? `<b style="color:${car.color.css}">${car.color.name}</b>` : 'Someone'} grabbed a ${ITEMS[got].name.toUpperCase()}!`); } }
        else wsfx('pickup', car, 0.3);
        break;
      }
    }
  }
  updatePops(dt);
  // car states
  for (const car of cars) {
    if (!car.active) continue;
    if (car.holdT > 0) car.holdT -= dt;
    const cy = carY(car);
    if (car.shield > 0) {
      car.shield -= dt;
      if (car.shieldMesh) {
        car.shieldMesh.position.set(car.pos.x, cy + 1.1, car.pos.z);
        // blinks in its last two seconds so you know it's about to go
        car.shieldMesh.material.opacity = car.shield < 2 ? (Math.sin(now * 30) > 0 ? 0.3 : 0.05) : 0.18 + Math.sin(now * 8) * 0.06;
        if (car.shield <= 0 || !car.alive) car.shieldMesh.visible = false;
      }
      // the bubble bats away anyone who touches it
      if (car.alive && !car.falling) for (const o of aliveOthers(car)) {
        const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz);
        if (d < 3.6 && d > 0.1 && !(o.bumpT > 0)) { o.bumpT = 0.4; shove(o, dx / d, dz / d, 12, 2, 0.1); burst(car.pos.x + dx / 2, cy + 1, car.pos.z + dz / 2, 0x80d8ff, 6, 5, 2, 0.3); wsfx('shield.pop', o, 0.4, () => tone(1400, 0.08, 'triangle', 0.05, -400)); }
      }
    }
    if (car.bumpT > 0) car.bumpT -= dt;
    if (car.slip > 0) car.slip -= dt;
    if (car.ram > 0) { car.ram -= dt; if (Math.random() < 0.8) burst(car.pos.x, cy + 0.8, car.pos.z, Math.random() < 0.5 ? 0xff5722 : 0xffffff, 1, 3, 1, 0.3); }
    attach(car, 'ram', car.ram > 0 && car.alive && !car.falling);
    if (car.punchT > 0) car.punchT -= dt;
    attach(car, 'gloveL', car.punchT > 0 && car.punchSide > 0 && car.alive && !car.falling);
    attach(car, 'gloveR', car.punchT > 0 && car.punchSide < 0 && car.alive && !car.falling);
    if (car.burn > 0) { car.burn -= dt; if (Math.random() < 0.7) burst(car.pos.x, cy + 1.4, car.pos.z, Math.random() < 0.5 ? 0xff6d00 : 0x424242, 1, 1.5, 3, 0.6); }
    attach(car, 'flame', car.flameT > 0 && car.alive && !car.falling);
    if (car.arc && (!car.alive || car.falling || state !== 'race' || !THROWABLE[car.item])) { showArc(car, null); car.chargeT = -1; }
    if (car.btLock && (!car.alive || car.falling || state !== 'race')) { showBtLock(car, null); car.btT = null; }
    if (!car.alive || car.falling) { car.gunT = car.flameT = 0; car.jetMul = 1; if (car.laser) lockOn(car, null); continue; }
    // scenery lock-on, for players holding a weapon that can reach it
    car.btT = car.human && car.item && BT_WEAPONS[car.item] && state === 'race' ? breakAhead(car) : null;
    showBtLock(car, car.btT, dt);
    if (car.item === 'homing') { // lock on to a rival ahead; keep the lock a bit wider than it takes, so it doesn't flicker
      const keep = car.lockTgt && car.lockTgt.alive && !car.lockTgt.falling && inCone(car, car.lockTgt, 110, 0) ? car.lockTgt : null;
      lockOn(car, keep || rivalInCone(car, 1, 90, 0.35));
    }
    else if (car.laser) lockOn(car, null);
    const f = fwd(car);
    if (car.gunT > 0) { // machine gun: a stream of tracer rounds
      car.gunT -= dt; car.gunAcc = (car.gunAcc || 0) + dt;
      // aim assist: rounds bend up to ~12 degrees towards the nearest rival ahead, so a burst actually lands
      const tg = rivalInCone(car, 1, 40, 0.9) || (car.btT && car.btT.d < 60 ? car.btT : null);
      let ax = f.x, az = f.z;
      if (tg) {
        const ang = Math.max(-0.21, Math.min(0.21, wrapAng(Math.atan2(tg.pos.x - car.pos.x, tg.pos.z - car.pos.z) - car.h)));
        const a2 = car.h + ang; ax = Math.sin(a2); az = Math.cos(a2);
      }
      while (car.gunAcc > 0.06) {
        car.gunAcc -= 0.06;
        const b = addShot('bullet', car, { speed: 110, life: 0.5, vx: ax, vz: az }); b.m.rotation.y = Math.atan2(ax, az);
        if (!fxStyled()) burst(car.pos.x + f.x * 2.6, b.m.position.y, car.pos.z + f.z * 2.6, 0xfff59d, 1, 3, 1, 0.12); // muzzle flash
        tone(1500, 0.03, 'square', 0.025);
      }
    }
    car.jetMul = car.flameT > 0 ? TUNING.flame.top : 1;
    if (car.flameT > 0) { // flamethrower: a cone of fire behind the car, and it shoves the car along like an afterburner
      car.flameT -= dt;
      if (!car.air) { car.vel.x += f.x * TUNING.flame.push * dt; car.vel.y += f.z * TUNING.flame.push * dt; }
      if (typeof boostKick === 'function') boostKick(car, 0.3, 1); // turbo flames + motion blur (Dunes lane, 03-c-turbo.js)
      const sx = f.z, sz = -f.x; // speed streaks down both sides
      for (const sd of [-1, 1]) if (Math.random() < 0.7) burst(car.pos.x + sx * sd * 1.4 - f.x * (1 + Math.random() * 2), cy + 0.4 + Math.random() * 0.6, car.pos.z + sz * sd * 1.4 - f.z * (1 + Math.random() * 2), Math.random() < 0.5 ? 0xffffff : 0xffe082, 1, 1, 1, 0.2);
      for (let k = 0; k < 3; k++) burst(car.pos.x - f.x * (3 + Math.random() * 9), cy + 0.9, car.pos.z - f.z * (3 + Math.random() * 9), Math.random() < 0.6 ? 0xff6d00 : 0xffd54f, 1, 3, 2, 0.35);
      if (Math.random() < 0.3) noise(0.08, 0.08, 1500);
      for (const o of aliveOthers(car)) {
        const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz);
        if (d < 11 && (dx * f.x + dz * f.z) / (d || 1) < -0.75) { if (o.burn <= 0 && !shielded(o)) { o.burn = 2.2; rumble(o, 0.4, 0.8, 300); } }
      }
    }
  }
  updateLava(dt);
  // moving shots
  for (let k = shots.length - 1; k >= 0; k--) {
    const s = shots[k]; s.t += dt;
    let done = s.t > s.life, hitCar = null;
    blastBy = s.owner || null;
    if (s.kind === 'lava') done = stepLava(s, dt);
    else if (s.kind === 'lob') done = stepLob(s, dt);
    else if (s.kind === 'shell') { // lobbed: arc to the target spot
      const f2 = Math.min(1, s.t / s.dur);
      if (s.sy == null) { s.sy = groundAt(s.sx, s.sz, s.idx); s.ty = groundAt(s.tx, s.tz, undefined, s.yRef); }
      if (s.fill) s.fill.scale.setScalar(Math.max(0.01, (s.R || 9) * f2));
      if (s.ring) s.ring.visible = f2 < 0.7 || Math.sin(s.t * 40) > 0; // flashes just before it lands
      s.m.position.set(s.sx + (s.tx - s.sx) * f2, s.sy + (s.ty - s.sy) * f2 + 1 + Math.sin(f2 * Math.PI) * (s.apex || 18), s.sz + (s.tz - s.sz) * f2);
      if (s.nuke && Math.random() < 0.9) burst(s.m.position.x, s.m.position.y, s.m.position.z, 0xffeb3b, 1, 1, 0, 0.5);
      if (f2 >= 1) {
        blastSpare = s.spare ? s.owner : null; try { blast(s.tx, s.tz, s.R || 9, s.power || 18, s.nuke ? 0xffeb3b : undefined, s.ty); } finally { blastSpare = null; } done = true;
        if (s.nuke) { // a mushroom of smoke and a huge flash
          boomFx(s.tx, s.ty, s.tz, 26, 0xffffff);
          for (let q = 0; q < 4; q++) burst(s.tx, s.ty + 4 + q * 4, s.tz, q < 2 ? 0xff6d00 : 0x757575, 18, 6 + q * 2, 10, 1.6);
          if (typeof camShake !== 'undefined') camShake = Math.max(camShake, TUNING.weapons.shake * 2.2);
        }
      }
    } else {
      if (s.kind === 'homing' && s.target && (s.target.bt || (s.target.alive && !s.target.falling))) {
        const dx = s.target.pos.x - s.m.position.x, dz = s.target.pos.z - s.m.position.z, d = Math.hypot(dx, dz) || 1;
        const turn = Math.min(1, dt * 3.2); s.vx += (dx / d - s.vx) * turn; s.vz += (dz / d - s.vz) * turn;
        const l = Math.hypot(s.vx, s.vz) || 1; s.vx /= l; s.vz /= l;
      }
      if (s.kind === 'drum') {
        s.m.rotation.x += dt * 4; s.speed *= Math.exp(-0.3 * dt); s.m.rotation.y = Math.atan2(s.vx, s.vz);
        // a fizzing fuse, and beeps that speed up as it gets close to going off
        if (Math.random() < 0.7) burst(s.m.position.x, s.m.position.y + 1, s.m.position.z, Math.random() < 0.5 ? 0xffeb3b : 0xffffff, 1, 2.5, 3, 0.25);
        const left = s.life - s.t, gap = left < 1.5 ? 0.12 : left < 3 ? 0.3 : 0.6;
        s.beep = (s.beep || 0) - dt; if (s.beep <= 0) { s.beep = gap; tone(left < 1.5 ? 1500 : 1100, 0.05, 'square', 0.04); }
      }
      const sp = Math.abs(s.speed);
      const px0 = s.m.position.x, pz0 = s.m.position.z;
      s.m.position.x += s.vx * sp * dt; s.m.position.z += s.vz * sp * dt;
      if (HGT.length) { s.idx = nearestIdx(s, false); s.m.position.y = groundYAt(s.m.position.x, s.m.position.z, s.idx) + s.lift; } // ride the hills
      if (s.kind !== 'drum') s.m.rotation.y = Math.atan2(s.vx, s.vz);
      if (s.kind !== 'bullet' && !(fxStyled() && (s.kind === 'missile' || s.kind === 'homing')) && Math.random() < 0.7) burst(s.m.position.x, s.m.position.y, s.m.position.z, 0xbdbdbd, 1, 1, 0, 0.35);
      for (const o of cars) {
        if (!o.active || !o.alive || o.falling || (o === s.owner && s.t < 0.5) || !sameLevel(o, s.m.position.y - (s.lift || 1))) continue;
        // swept test along this frame's path: a fast bullet on a slow frame moves further than a car is wide
        const sx = s.m.position.x - px0, sz = s.m.position.z - pz0, L2 = sx * sx + sz * sz;
        const u = L2 > 1e-6 ? Math.max(0, Math.min(1, ((o.pos.x - px0) * sx + (o.pos.z - pz0) * sz) / L2)) : 1;
        if (Math.hypot(o.pos.x - (px0 + sx * u), o.pos.z - (pz0 + sz * u)) < (s.kind === 'drum' ? 2.4 : 2.0)) { hitCar = o; s.m.position.x = px0 + sx * u; s.m.position.z = pz0 + sz * u; break; }
      }
      // aimed at scenery: it blows up when it gets there
      const goal = s.bt || (s.target && s.target.bt ? s.target : null);
      if (!hitCar && goal && Math.hypot(goal.pos.x - s.m.position.x, goal.pos.z - s.m.position.z) < Math.max(2.5, goal.r)) {
        blast(s.m.position.x, s.m.position.z, s.small ? 5 : 7, s.small ? 14 : 18, undefined, goal.gy); done = true;
      }
      if (hitCar) {
        done = true;
        if (s.kind === 'bullet') {
          if (!shielded(hitCar)) {
            // each round shoves and slows; enough of a burst on one car rattles it into a half-spin
            hitCar.vel.x += s.vx * 5; hitCar.vel.y += s.vz * 5; hitCar.vel.multiplyScalar(0.95);
            burst(s.m.position.x, s.m.position.y, s.m.position.z, 0xffeb3b, 4, 5, 3, 0.25); burst(s.m.position.x, s.m.position.y, s.m.position.z, 0xffffff, 1, 2, 2, 0.15);
            if (s.owner) { s.owner.gunHits = (s.owner.gunHits || 0) + 1; if (s.owner.gunHits === 6) { hitCar.spin = Math.max(hitCar.spin, 0.3); rumble(hitCar, 0.5, 0.8, 250); } }
            rumble(hitCar, 0.15, 0.4, 60);
          }
        }
        else blast(s.m.position.x, s.m.position.z, s.kind === 'drum' ? 10 : s.small ? 5 : 7, s.kind === 'drum' ? 22 : s.small ? 14 : 18, undefined, s.m.position.y - s.lift);
      } else if (done && s.kind === 'drum') blast(s.m.position.x, s.m.position.z, 10, 20, undefined, s.m.position.y - s.lift);
    }
    if (s.kind === 'homing' && s.lock && s.target && (!s.target.alive || s.target.falling)) { scene.remove(s.lock); s.lock = null; }
    if (done) { scene.remove(s.m); for (const m of [s.lock, s.ring, s.fill]) if (m) scene.remove(m); shots.splice(k, 1); }
  }
  blastBy = null;
  // ground hazards
  for (let k = hazards.length - 1; k >= 0; k--) {
    const h = hazards[k]; h.t += dt;
    let done = h.t > h.life;
    if (h.kind === 'mine' && h.m.userData.led) h.m.userData.led.visible = h.t > h.armed && Math.sin(now * 10) > 0;
    for (const o of cars) {
      if (!o.active || !o.alive || o.falling || done) continue;
      const d = Math.hypot(o.pos.x - h.x, o.pos.z - h.z);
      if (d < 4 && !sameLevel(o, h.m.position.y)) continue; // oil and mines on the road above or below
      if (h.kind === 'oil' && d < 3.2 && o.slip <= 0 && !(o === h.owner && h.t < 1.5)) { o.slip = 1.4; o.spin = Math.max(o.spin, 0.35); rumble(o, 0.3, 0.6, 250); }
      if (h.kind === 'mine' && d < 2.1 && h.t > h.armed) { blastBy = h.owner || null; blast(h.x, h.z, 8, 22, undefined, h.m.position.y - 0.18); done = true; blastBy = null; }
    }
    if (h.kind === 'oil') h.m.material.opacity = Math.min(0.85, (h.life - h.t) / 3);
    if (done) { scene.remove(h.m); hazards.splice(k, 1); }
  }
}

// ----- computer drivers: when to fire -----
function aiWantsFire(car) {
  if (!car.item || car.gunT > 0 || car.flameT > 0 || car.holdT > 0) return false;
  const id = car.item;
  if (id === 'shield' || id === 'ram') return Math.random() < 0.01;
  if (id === 'shock') return aliveOthers(car).some(o => Math.hypot(o.pos.x - car.pos.x, o.pos.z - car.pos.z) < 9);
  if (id === 'flame') return !!rivalInCone(car, -1, 10, 0.7);
  car.aiThrowK = null;
  if (id === 'mine' || id === 'drum') { // a rival a fair way ahead: lob it onto them
    const a = rivalInCone(car, 1, TUNING.throw.far, 0.9), d = a && Math.hypot(a.pos.x - car.pos.x, a.pos.z - car.pos.z);
    if (a && d > TUNING.throw.near + 4 && Math.random() < 0.05) { car.aiThrowK = Math.max(0, Math.min(1, (d - TUNING.throw.near) / (TUNING.throw.far - TUNING.throw.near))); return true; }
  }
  if (id === 'oil' || id === 'mine' || id === 'drum') { // only on a rival a few lengths back, who has a chance to see it
    const r = rivalInCone(car, -1, 22, 0.7);
    return !!r && Math.hypot(r.pos.x - car.pos.x, r.pos.z - car.pos.z) > 7;
  }
  if (id === 'punch') { const left = { x: Math.cos(car.h), z: -Math.sin(car.h) }, f = fwd(car); return aliveOthers(car).some(o => { const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z; return Math.abs(dx * f.x + dz * f.z) < 3.5 && Math.abs(dx * left.x + dz * left.z) < 7; }); }
  if (id === 'nuke' || id === 'swarm') return aliveOthers(car).length > 0;
  if (id === 'homing' || id === 'mortar') return !!rivalInCone(car, 1, 70, 0.3) || Math.random() < 0.004;
  return !!rivalInCone(car, 1, id === 'gun' ? 30 : 45, 0.94);
}

// tell a phone driver what they're holding
function phoneItem(car) {
  if (settings.slots[car.i] !== 'phone') return;
  const p = phoneForSlot(car.i); if (p) phoneSend(p, { t: 'item', id: car.item || '', icon: car.item ? ITEMS[car.item].icon : '', ammo: car.ammo, name: car.item ? ITEMS[car.item].name : '' });
}
window.__weapons = { giveItem, useItem, ITEMS, get crates() { return crates.map(c => [Math.round(c.x), Math.round(c.z), c.m.visible, +c.gone.toFixed(1), c.gold ? 1 : 0]); }, crateObjs: () => crates,
  get pops() { return pops.map(p => ({ car: p.car.i, s: +p.sp.scale.x.toFixed(2) })); }, rollItem, get shots() { return shots.length; }, get hazards() { return hazards.length; },
  get lasers() { return [...lasers].filter(g => g.parent).map(g => ({ from: g.userData.lz.from ? g.userData.lz.from.i : -1, to: g.userData.lz.to.i, beam: !!g.userData.beam })); },
  surfaceAt, rayGround, carY,
  aimAt(nx, ny) { gun.mouse.set(nx, ny); gun.has = true; const ok = aimUpdate(); return { ok, x: gun.aim.x, y: gun.aim.y, z: gun.aim.z, lock: gun.lock ? gun.lock.i : -1 }; },
  rocketAt(i) { const c = cars[i]; spawnRocket(c, null, true); }, explode: (x, z, y) => explode(x, z, true, y),
  stacked() { // two bits of road on top of each other (spiral levels, bridges), if the track has any
    for (let a = 0; a < N; a += 4) for (let b = a + 60; b < N; b += 4) { if (N - (b - a) < 60) continue;
      if (Math.hypot(P[a].x - P[b].x, P[a].z - P[b].z) < 4 && Math.abs(P[a].y - P[b].y) > 7) return P[a].y < P[b].y ? { lo: a, hi: b } : { lo: b, hi: a }; }
    return null; },
  sample: k => (k >= 0 && k < N ? { x: P[k].x, y: P[k].y, z: P[k].z } : null),
  get mounts() { return cars.filter(c => c.mount).map(c => ({ car: c.i, id: c.mount.userData.id, y: c.mount.userData.model.position.y })); },
  get pickups() { return crates.filter(c => c.item).map(c => ({ item: c.item, base: c.base, smart: !!c.smart, wing: !!c.wing, good: !!c.gold, x: c.x, z: c.z, y: c.y, on: c.m.visible })); },
  get mounds() { return mounds.map(m => ({ x: m.x, z: m.z, k: m.k, h: m.h, r: m.r })); }, moundAt, superFor: i => superFor(cars[i]), clearSuper() { superT = 0; },
  WEAPON_MODEL: Object.keys(WEAPON_MODEL),
  blastAs(i, x, z, R, P) { blastBy = cars[i]; try { blast(x, z, R, P); } finally { blastBy = null; } },
  mixSample(i, visits = 10) { const car = cars[i], out = {}, was = car.lastRoad; car.lastRoad = null;
    for (const c of crates) if (roadPickup(c)) { const v0 = c.visits, k0 = c.mixKey; for (let v = 0; v < visits; v++) { c.visits = v; c.mixKey = null; const id = mixFor(c, car); out[id] = (out[id] || 0) + 1; } c.visits = v0; c.mixKey = k0; }
    car.lastRoad = was; return out; },
  get hideouts() { return crates.filter(c => c.hide).map(c => ({ ci: crates.indexOf(c), k: c.k, on: c.m.visible, propOn: c.hide.g.visible && !!c.hide.g.parent, x: c.x, z: c.z, item: c.item, broken: c.hide.broken, gone: c.gone, theme: curTrack.theme })); }, addHideout,
  breakTargets, breakAhead: i => { const t = breakAhead(cars[i]); return t && { name: t.name, x: t.pos.x, z: t.pos.z, d: t.d }; }, get btLocks() { return cars.filter(c => c.btLock).map(c => c.i); },
  fireInput, throwSpot, get arcs() { return cars.filter(c => c.arc).map(c => c.i); }, get lobs() { return shots.filter(q => q.kind === 'lob').map(q => ({ item: q.item, tx: q.tx, tz: q.tz })); },
  hazardsAt: () => hazards.map(h => ({ kind: h.kind, x: h.x, z: h.z })),
  get attached() { return cars.filter(c => c.att_flame || c.att_ram || c.att_gloveL || c.att_gloveR).map(c => ({ car: c.i, flame: !!c.att_flame, ram: !!c.att_ram, glove: !!(c.att_gloveL || c.att_gloveR) })); },
  lava(on) { lavaForce = !!on; lavaT = 0; }, get lavaBombs() { return shots.filter(q => q.kind === 'lava').map(q => ({ rolling: !!q.rolling, y: q.m.position.y })); },
  blastSpared(i, R = 9, P = 18) { const c = cars[i]; blastSpare = c; try { blast(c.pos.x, c.pos.z, R, P); } finally { blastSpare = null; } },
  get targets() { return shots.filter(q => q.fill).map(q => ({ x: q.tx, z: q.tz, fill: q.fill.scale.x })); },
  blast, groundAt, get fx() { return fxList.filter(f => f.live).map(f => ({ kind: f.kind, x: f.m.position.x, y: f.m.position.y, z: f.m.position.z })); }, get camShake() { return camShake; },
  get shotList() { return shots.map(q => ({ kind: q.kind, x: q.m.position.x, y: q.m.position.y, z: q.m.position.z })); },
  get hazardList() { return hazards.map(h => ({ kind: h.kind, x: h.x, y: h.m.position.y, z: h.z })); } };
