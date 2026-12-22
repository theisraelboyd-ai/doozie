// ---------- Magical Forest: how the woods play ----------
// The layout and scenery are in 03-x-kit-forest.js (FOREST). This file wraps the shared game functions,
// each one checking it is on the Magical Forest first, so every other track is untouched:
//   edgeCheck     soft mossy banks you bounce off (no falling off), the hollow log's walls, the Great Oak's trunk
//   driveCar      the bouncy mushrooms throw you up, the ford slows you, Magic Mushroom low gravity
//   modeAiTarget  computer cars go straight through the hollow log and over the jumps, some take the oak's roots
//   setupCrates   a gold weapon over the brook jump, Magic Mushrooms over the last bouncy cap and in the hollow,
//                 good weapons hidden in acorn piles, giant pinecones, hollow stumps and glowing toadstools
// and forestTick (the kit's themeTick): the season changes each lap of the leader (summer, autumn, snowy
// winter, round again), Firefly Hollow goes dusky when the camera is in it, the critters cheer, deer herds
// gallop across the road in front of the pack.
// The Magic Mushroom (Quentin 12-19: "a bonus weapon magic mushroom that inverts the colours and reduces
// the gravity for 30 seconds"): fire it and for 30 s the whole picture's colours flip and every car floats.
TUNING.forest = {
  bounce: 15,         // how hard a bouncy mushroom throws a car up (m/s)
  brookKick: 19,      // extra lift off the brook bank so a fast car clears the ford (m/s up)
  lionKick: 14,       // extra lift off Lion Rock's lip
  kickSpeed: 20,      // slower than this and the bank/lip don't lift you (you splash into the ford)
  vergeTop: 27,       // top speed on the mossy verges
  fordTop: 15,        // top speed splashing through the ford
  bankBounce: 0.45,   // how hard the banks bat you back
  cutAi: 0.3,         // share of computer cars that take the secret route through the oak's roots
  herdNear: 80,       // a deer herd starts across the road when the leader is this far off (m)
  herdSpeed: 20,      // ... at this speed (m/s)
  magicTime: 30,      // Magic Mushroom: how long it lasts (s)
  magicGrav: 0.22,     // ... gravity while it lasts (x normal)
  magicWave: 1,       // ... how wavy and trippy the picture goes (0 = only inverted colours)
  magicRest: 40,      // ... and after it wears off, this long before a Magic Mushroom grows back (s)
  seasonFade: 3,      // seconds for one season to fade into the next
  dayPerLap: 2,       // times of day per lap of the leader (2 = a new one every half lap: morning, midday, dusk, night, morning...)
  night: 1,           // how dark the night gets (0 = never dark)
  dusk: 0.65,         // how dark Firefly Hollow gets (0 = not at all)
  stuckGap: 140,      // a car this far behind the leader loses its secret-route knock-out protection (m)
};
TUNING_RANGES.forest = {
  bounce: [0, 30, 0.5, 'Forest: mushroom bounce'], vergeTop: [10, 40, 1, 'Forest: top speed on the verges'], fordTop: [4, 30, 1, 'Forest: top speed in the ford'],
  bankBounce: [0, 1.5, 0.05, 'Forest: bank bounce'],
  brookKick: [0, 25, 0.5, 'Forest: brook jump lift'], lionKick: [0, 25, 0.5, 'Forest: Lion Rock lift'], kickSpeed: [0, 40, 1, 'Forest: speed needed to fly'], cutAi: [0, 1, 0.05, 'Forest: computer cars through the oak'],
  herdNear: [20, 200, 5, 'Forest: deer cross when the leader is (m) away'], herdSpeed: [5, 40, 1, 'Forest: deer speed'],
  magicTime: [5, 60, 1, 'Forest: Magic Mushroom time (s)'], magicGrav: [0.05, 1, 0.01, 'Forest: Magic Mushroom gravity'], magicWave: [0, 2, 0.1, 'Forest: Magic Mushroom waviness'], magicRest: [0, 120, 5, 'Forest: Magic Mushroom regrow wait (s)'], dayPerLap: [0, 4, 0.25, 'Forest: times of day per lap'], night: [0, 1, 0.05, 'Forest: how dark the night is'],
  seasonFade: [0.2, 10, 0.1, 'Forest: season fade (s)'], dusk: [0, 1, 0.05, 'Forest: Firefly Hollow darkness'], stuckGap: [40, 400, 5, 'Forest: stuck car protection ends (m behind)'],
};
const forestOn = () => !!(curTrack && curTrack.id === 'forest' && FOREST.L);
function forestCarLat(c) { return forestLat(c.pos.x, c.pos.z, c.idx); }
// no forest song yet: the recorded lobby tune stands in (point THEME_SONG.forest at 'forest' once docs/music has one)
if (typeof SONGS !== 'undefined') { SONGS.forest = SONGS.forest || SONGS.bright || SONGS.lobby; if (typeof THEME_SONG !== 'undefined' && !THEME_SONG.forest) THEME_SONG.forest = 'lobby'; }

// ----- the banks, the log, the oak -----
const forestBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (!forestOn()) return forestBaseEdgeCheck(car, dt);
  const F = FOREST, k = car.idx, lat = forestCarLat(car), [lo, hi] = forestLanes(k);
  // the Great Oak's trunk is solid except for the tunnel through its roots
  const O = F.oak;
  if (O) {
    const dx = car.pos.x - O.x, dz = car.pos.z - O.z, r = Math.hypot(dx, dz), across = Math.abs(dx * -O.tz + dz * O.tx);
    if (r < O.r + 1.5 && across > O.tunnel) {
      const nx = dx / (r || 1), nz = dz / (r || 1), push = O.r + 1.5 - r; car.pos.x += nx * push; car.pos.z += nz * push;
      const vn = car.vel.x * nx + car.vel.y * nz; if (vn < 0) { car.vel.x -= nx * vn * 1.4; car.vel.y -= nz * vn * 1.4; if (vn < -6 && typeof sfx === 'function') sfx('bump', car, 0.5); }
    }
  }
  if (lat >= lo && lat <= hi) return;
  const e = lat < lo ? lo : hi, s = Math.sign(lat - e), nx = NRM[k].x, nz = NRM[k].z, push = lat - e;
  car.pos.x -= nx * push; car.pos.z -= nz * push;
  const vn = car.vel.x * nx + car.vel.y * nz;
  if (vn * s > 0) { const b = 1 + TUNING.forest.bankBounce; car.vel.x -= nx * vn * b; car.vel.y -= nz * vn * b; car.vel.x *= 0.97; car.vel.y *= 0.97;
    if (Math.abs(vn) > 6) { burst(car.pos.x, carY(car) + 0.5, car.pos.z, 0x6a9a3a, 8, 5, 3, 0.6); if (typeof rumble === 'function') rumble(car, Math.min(0.6, Math.abs(vn) / 30), 0.3, 90); } }
};

// ----- the Magic Mushroom -----
const forestMagic = { t: 0, by: null, rest: 0 };
function forestMagicStart(car) {
  forestMagic.t = TUNING.forest.magicTime; forestMagic.by = car;
  forestMagic.age = 0; forestMagicLook(0);
  if (typeof toast === 'function') toast(`${car && car.color ? `<b style="color:${car.color.css}">${car.color.name}</b>` : 'Someone'} ate a MAGIC MUSHROOM! Low gravity!`);
  if (typeof sfx === 'function') sfx('boost.pad', car, 1);
  if (car) burst(car.pos.x, carY(car) + 1.5, car.pos.z, 0xff7ad8, 40, 12, 10, 1);
}
function forestMagicStop() { forestMagic.t = 0; forestMagic.by = null; forestMagic.rest = 0; forestMagic.k = 0; const el = renderer && renderer.domElement; if (el && (el.style.filter || el.style.transform)) { el.style.filter = ''; el.style.transform = ''; } }
// the trip: inverted colours that keep cycling through the rainbow, and the whole picture swaying and warping
// (CSS on the game canvas: cheap on the K16's graphics chip), with the camera breathing and rolling (forestMagicCam)
function forestMagicLook(t) {
  const M = forestMagic, C = TUNING.forest, el = renderer && renderer.domElement; if (!el) return;
  const k = Math.min(1, M.age / 1.2, Math.max(0, M.t) / 2), w = k * C.magicWave; M.k = k;
  el.style.filter = `invert(${k.toFixed(3)}) hue-rotate(${Math.round((t * 70) % 360)}deg) saturate(${(1 + 0.9 * k).toFixed(2)})`;
  el.style.transform = `scale(${(1 + 0.15 * w).toFixed(3)}) rotate(${(Math.sin(t * 1.3) * 2.6 * w).toFixed(2)}deg) skew(${(Math.sin(t * 1.9) * 6 * w).toFixed(2)}deg, ${(Math.cos(t * 1.55) * 3.5 * w).toFixed(2)}deg)`;
}
const forestMagicCam = { fov: 0, roll: 0 };
if (typeof updateCamera === 'function') { const forestBaseUpdateCamera = updateCamera; updateCamera = function (dt) {
  const mc = forestMagicCam; if (mc.fov) { camera.fov -= mc.fov; mc.fov = 0; } if (mc.roll) { camera.rotateZ(-mc.roll); mc.roll = 0; }
  const r = forestBaseUpdateCamera.apply(this, arguments);
  if (forestOn() && forestMagic.t > 0 && forestMagic.k > 0) { const t = performance.now() / 1000, w = forestMagic.k * TUNING.forest.magicWave;
    mc.fov = Math.sin(t * 2.1) * 9 * w; mc.roll = Math.sin(t * 1.4) * 0.09 * w; camera.fov += mc.fov; camera.rotateZ(mc.roll); }
  camera.updateProjectionMatrix(); return r; }; }
if (typeof ITEMS !== 'undefined') {
  ITEMS.magic = { icon: '🍄', name: 'Magic mushroom', ammo: 1 };
  for (const k of ['front', 'back', 'gold']) if (ROLL[k]) ROLL[k].magic = 0; // only ever found on the forest's own spots
}
if (typeof WEAPON_MODEL !== 'undefined') WEAPON_MODEL.magic = g => { // a spotty purple toadstool
  const cap = new T.Mesh(new T.SphereGeometry(0.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0xb04ae0, emissive: 0x6a1a9a, emissiveIntensity: 0.6, roughness: 0.5 }));
  cap.scale.y = 0.75; cap.position.y = 0.55; g.add(cap);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, d = new T.Mesh(new T.SphereGeometry(0.12, 6, 5), new T.MeshBasicMaterial({ color: 0xffffff })); d.position.set(Math.cos(a) * 0.45, 0.85, Math.sin(a) * 0.45); g.add(d); }
  const stem = new T.Mesh(new T.CylinderGeometry(0.22, 0.3, 0.6, 10), new T.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.7 })); stem.position.y = 0.3; g.add(stem);
};
const forestBaseUseItem = useItem;
useItem = function (car, opts) {
  if (car && car.item === 'magic' && settings.weapons) { car.ammo--; if (car.ammo <= 0) car.item = null; if (typeof phoneItem === 'function') phoneItem(car); forestMagicStart(car); return; }
  return forestBaseUseItem(car, opts);
};
const forestBaseAiWantsFire = aiWantsFire;
aiWantsFire = function (car) { if (car.item === 'magic') return Math.random() < 0.01; return forestBaseAiWantsFire(car); };

// ----- speed and air: bouncy mushrooms, the ford, low gravity -----
function forestInFord(car) { const x = forestIn(car.idx, 'Babbling Brook'); return x > FOREST.ford - 12 && x < FOREST.ford + 12 && !car.air && Math.abs(forestCarLat(car)) < FOREST.verge; }
const forestBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (!forestOn()) return forestBaseDriveCar(car, inp, dt);
  const Fe = TUNING.feel, C = TUNING.forest, was = [Fe.topSpeed, Fe.vergeTop, Fe.gravity];
  Fe.vergeTop = C.vergeTop;
  const wet = forestInFord(car);
  if (wet) { Fe.topSpeed = Math.min(Fe.topSpeed, C.fordTop); Fe.vergeTop = Math.min(Fe.vergeTop, C.fordTop); }
  if (forestMagic.t > 0) Fe.gravity *= C.magicGrav;
  try { forestBaseDriveCar(car, inp, dt); } finally { [Fe.topSpeed, Fe.vergeTop, Fe.gravity] = was; }
  // the bouncy mushrooms: cross one on the road and it throws you up
  // (car.idx moves outside driveCar, so compare with where the car was last frame)
  const d1 = car.idx * SPACING, L = FOREST.L, d0 = car.fD == null ? d1 : car.fD; car.fD = d1;
  let step = d1 - d0; if (step < -L / 2) step += L;
  if (car.alive && !car.falling && step > 0 && step < 30 && Math.abs(forestCarLat(car)) < FOREST.road + 2.5) for (const b of FOREST.live.bouncers) {
    let x = b.d - d0; if (x < 0) x += L;
    if (x > 0 && x <= step + 0.01 && !(car.y > 1.5)) {
      car.vy = Math.max(car.vy || 0, C.bounce); car.y = Math.max(car.y || 0, 0.08); car.air = true; b.t = performance.now() / 1000;
      if (typeof sfx === 'function') sfx('boost.pad', car, 0.6); if (typeof rumble === 'function') rumble(car, 0.4, 0.3, 120);
      burst(car.pos.x, carY(car) + 0.3, car.pos.z, 0xfbf3e4, 10, 6, 5, 0.5);
    }
  }
  // the brook bank and Lion Rock's lip throw a fast car up and over
  if (car.alive && !car.falling && step > 0 && step < 30 && !(car.y > 3) && car.vel.length() > C.kickSpeed) {
    const F = FOREST, kicks = [[F.S['Babbling Brook'].from + F.kickEnd - 3, C.brookKick], [F.S['Lion Rock'].from + F.lionLip - 3, C.lionKick]];
    for (const [kd, vy] of kicks) { let x = kd - d0; if (x < 0) x += L; if (x > 0 && x <= step + 0.01) { car.vy = Math.max(car.vy || 0, vy); car.y = Math.max(car.y || 0, 0.08); car.air = true; } }
  }
  if (wet && car.alive) {
    const sp = car.vel.length();
    if (!car.fWet && sp > 8) { burst(car.pos.x, FOREST.waterY + 0.5, car.pos.z, 0x9be7ff, 26, 10, 9, 0.9); if (typeof sfx === 'function') sfx('land', car, 0.8); }
    if (Math.random() < dt * 14) burst(car.pos.x, FOREST.waterY + 0.3, car.pos.z, 0xd6f6ff, 2, 3, 4, 0.5);
  }
  car.fWet = wet;
};

// ----- computer drivers -----
const forestBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  const base = forestBaseAiTarget(car);
  if (base || !forestOn()) return base;
  const F = FOREST, sp = car.vel.length(), ti = (car.idx + Math.round((14 + sp * 0.55) / SPACING)) % N;
  const at = lat => ({ x: P[ti].x + NRM[ti].x * lat, z: P[ti].z + NRM[ti].z * lat });
  const sw = forestIn(ti, 'Squirrel Woods'); if (sw >= F.hollowLog - F.hollowLen / 2 - 45 && sw < F.hollowLog + F.hollowLen / 2) return at(0);
  const bb = forestIn(ti, 'Babbling Brook'); if (bb >= F.kickEnd - F.kickLen - 30 && bb < F.kickEnd + 2) return at(0);
  const lr = forestIn(ti, 'Lion Rock'); if (lr >= F.lionLip - F.lionLen - 20 && lr < F.lionLip + 2) return at(0);
  const u = forestOakU(ti);
  if (u >= 0) {
    if (car.fCutLap !== car.prog - (car.prog % N)) { car.fCutLap = car.prog - (car.prog % N); car.fCut = Math.random() < TUNING.forest.cutAi; }
    if (car.fCut && u > F.cutFrom && u < F.cutTo) return at(forestCutLat(u));
  }
  return null;
};

// ----- weapons: floating gold over the brook, Magic Mushrooms, hideouts in forest things -----
function forestPickup(x, z, k, item, gold, y) {
  const m = makePickup(item, gold), c = { m, x, z, y: 0, k, lat: 0, gold, base: item, item, gone: 0, grow: 1, ph: Math.random() * 6, forest: true };
  c.y = y != null ? y : groundAt(x, z, k) + (gold ? 1.7 : 1.4); m.position.set(x, c.y, z); scene.add(m); m.visible = settings.weapons; crates.push(c); return c;
}
const forestBaseSetupCrates = setupCrates;
setupCrates = function () {
  forestBaseSetupCrates();
  if (!forestOn()) return;
  const F = FOREST, S = F.S, kd = d => ((Math.round(d / SPACING) % N) + N) % N;
  // over the brook jump, on a flying car's line
  { const k = kd(S['Babbling Brook'].from + F.kickEnd + 15); forestPickup(P[k].x, P[k].z, k, 'mortar', true, P[k].y + 9.5); } // (the jump peaks ~10 m over the ford)
  // Magic Mushrooms: in the secret short cut through the Great Oak's roots (Quentin: the one over the last bouncy cap was too hard to get) and on the edge of Firefly Hollow
  { const sO = S['Great Oak Bend'], k = kd(sO.from + 0.5 * (sO.to - sO.from)), lat = forestCutLat(0.5); forestPickup(P[k].x + NRM[k].x * lat, P[k].z + NRM[k].z * lat, k, 'magic', true); }
  { const k = kd(S['Firefly Hollow'].from + 150), lat = F.road + 4; forestPickup(P[k].x + NRM[k].x * lat, P[k].z + NRM[k].z * lat, k, 'magic', true); }
  if (typeof addHideout !== 'function') { const rnd = seededRand2('forest-hide'); for (const q of forestHideSpots()) forestPickup(q.x, q.z, q.k, PICKUPS.good[Math.floor(rnd() * PICKUPS.good.length)], true); }
};
// good weapons hidden in things that belong in the woods: [kind, section, metres in, lat]
const FOREST_HIDE = [
  ['acorns', 'Toadstool Village', 60, -12], ['acorns', 'Squirrel Woods', 150, 12], ['cone', 'Squirrel Woods', 230, -12], ['cone', 'Deer Meadow', 190, 12],
  ['stump', 'Great Oak Bend', 120, -12], ['toad', 'Great Oak Bend', 300, 30], ['stump', 'Babbling Brook', 60, 12], ['cone', 'Lion Rock', 230, -12],
  ['toad', 'Firefly Hollow', 60, -12], ['toad', 'Firefly Hollow', 250, 12], ['acorns', 'Village bend', 40, -12],
];
function forestHideSpots() {
  const S = FOREST.S, out = [];
  for (const [kind, name, x, lat] of FOREST_HIDE) { const s = S[name]; if (!s) continue; const k = ((Math.round((s.from + x) / SPACING) % N) + N) % N; out.push({ kind, k, x: P[k].x + NRM[k].x * lat, z: P[k].z + NRM[k].z * lat }); }
  return out;
}
function forestProp(kind, rnd) {
  const g = new T.Group(), std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }), capG = new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const add = (m) => { m.castShadow = true; g.add(m); return m; };
  if (kind === 'acorns') { // the squirrels' stash: a heap of giant acorns
    for (let i = 0; i < 7; i++) { const a = new T.Group(), nut = new T.Mesh(new T.SphereGeometry(0.7, 12, 10), std(0xa8743f)); nut.scale.set(1, 1.25, 1); a.add(nut);
      const cp = new T.Mesh(capG, std(0x6b4a2a)); cp.scale.set(0.76, 0.5, 0.76); cp.position.y = 0.32; a.add(cp);
      a.position.set((i % 3 - 1) * 1.3, 0.9 + (i > 4 ? 1.3 : 0), ((i / 3 | 0) % 2) * 0.9 - 0.45); a.rotation.z = (rnd() - 0.5) * 0.8; a.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.add(a); }
  } else if (kind === 'cone') { // a giant pinecone lying by the road
    const c = new T.Group();
    if (typeof forestDetailPinecone === 'function') { const m = new T.Mesh(forestDetailPinecone(), std(0xffffff, { vertexColors: true })); m.castShadow = true; c.add(m); } // (35c: overlapping woody scales in a spiral)
    else for (let i = 0; i < 7; i++) { const r = new T.Mesh(new T.ConeGeometry(1.7 - i * 0.2, 1.1, 10), std(i % 2 ? 0x8a5a2a : 0x6b4224)); r.position.y = 0.7 + i * 0.75; r.castShadow = true; c.add(r); }
    c.rotation.z = 1.2; c.position.y = 1.4; g.add(c);
  } else if (kind === 'stump') { // a hollow stump with a gold glow inside
    add(new T.Mesh(new T.CylinderGeometry(1.7, 2.1, 2.2, 14, 1, true), std(0x7a5232, { side: T.DoubleSide }))).position.y = 1.1;
    const glow = new T.Mesh(new T.CircleGeometry(1.6, 16), new T.MeshBasicMaterial({ color: 0xffd447 })); glow.rotation.x = -Math.PI / 2; glow.position.y = 1.8; g.add(glow);
    const moss = add(new T.Mesh(new T.SphereGeometry(1, 8, 6), std(0x5f9a3a))); moss.scale.set(1, 0.4, 1); moss.position.set(1.3, 2.2, 0);
  } else { // a big glowing toadstool
    add(new T.Mesh(new T.CylinderGeometry(0.5, 0.7, 3, 10), new T.MeshBasicMaterial({ color: 0xe6f4ff }))).position.y = 1.5;
    const cp = add(new T.Mesh(capG, new T.MeshStandardMaterial({ color: 0x7fe7ff, emissive: 0x2fb7ff, emissiveIntensity: 0.9 }))); cp.scale.set(2.4, 1.6, 2.4); cp.position.y = 2.9;
  }
  return g;
}
if (typeof HIDEOUT_PROPS !== 'undefined') HIDEOUT_PROPS.forest = rnd => forestProp(['acorns', 'cone', 'stump', 'toad'][Math.floor((rnd ? rnd() : Math.random()) * 4)], rnd || Math.random);
const forestBaseResetWeapons = resetWeapons;
resetWeapons = function () {
  forestBaseResetWeapons.apply(this, arguments);
  forestMagicStop();
  if (!forestOn() || typeof addHideout !== 'function') return;
  const rnd = seededRand2('forest-hide');
  for (const q of forestHideSpots()) addHideout({ x: q.x, z: q.z, r: 3, prop: forestProp(q.kind, rnd) });
};
const forestBaseBuildTrack = buildTrack;
buildTrack = function (id) { forestMagicStop(); return forestBaseBuildTrack(id); };

// ----- the seasons: one per lap of the leader, carried on through the match -----
const FOREST_SEASONS = [
  { name: 'summer', sky: 0xa8dcf0, fog: 0xcfe9ef, canopy: [0x4f9a3a, 0x3f8a35, 0x66a83e, 0x357d3a, 0x7ab648], pine: 0x2f6a3a, road: 0xb48a5a, water: 0x3f9fc0, wO: 0.86, part: 0xfff3a0, ps: 0.5, pv: 0.4, flowers: 1, bf: 1 },
  { name: 'autumn', sky: 0xf2dcb4, fog: 0xf0dcc0, canopy: [0xd9662a, 0xe8a12a, 0xc8402a, 0xb8862a, 0xe0c040], pine: 0x335f36, road: 0xb07a4a, water: 0x4f8fa8, wO: 0.86, part: 0xe0782a, ps: 1.1, pv: 2, flowers: 1, bf: 0 },
  { name: 'winter', sky: 0xcbdbe9, fog: 0xdbe6ef, canopy: [0xf2f7fa, 0xe2ecf2, 0xd4e2ea, 0xeaf1f5, 0xdbe7ee], pine: 0x7fa39a, road: 0xd8e0e6, water: 0xd2e9f5, wO: 1, part: 0xffffff, ps: 1, pv: 6, flowers: 0, bf: 0 },
].map(s => ({ ...s, skyC: new T.Color(s.sky), fogC: new T.Color(s.fog), canopyC: s.canopy.map(c => new T.Color(c)), pineC: new T.Color(s.pine), roadC: new T.Color(s.road), waterC: new T.Color(s.water), partC: new T.Color(s.part) }));
const forestClock = { lap: 0, lead: null, from: 0, to: 0, f: 1, shown: -1 };
function forestSeasonTick(dt) {
  const ck = forestClock;
  if (state === 'menu') { ck.lap = 0; ck.lead = null; }
  else {
    if (state === 'countdown' && typeof roundNo !== 'undefined' && roundNo <= 1 && ck.round !== 1) ck.lap = 0;
    if (typeof roundNo !== 'undefined') ck.round = roundNo;
    const run = activeCars().filter(c => c.alive && !c.falling);
    if (run.length && (state === 'race' || state === 'roundEnd')) {
      const lead = Math.max(...run.map(c => c.prog - (c.startProg || 0)));
      if (ck.lead != null) { const d = (lead - ck.lead) / N; if (d > 0 && d < 0.2) ck.lap += d; }
      ck.lead = lead;
    } else ck.lead = null;
  }
  const want = Math.floor(ck.lap + 1e-6) % 3;
  if (want !== ck.to) { ck.from = forestSeasonMix(); ck.to = want; ck.f = 0; }
  if (ck.f < 1 || ck.shown < 0) { ck.f = Math.min(1, ck.f + dt / Math.max(0.05, TUNING.forest.seasonFade)); forestApplySeason(); }
}
function forestSeasonMix() { return forestClock.f >= 1 ? forestClock.to : forestClock.from; } // (mid-fade: start again from where it came from)
const fsC = new T.Color(), fsC2 = new T.Color();
function forestApplySeason() {
  const F = FOREST, ck = forestClock, a = FOREST_SEASONS[ck.from], b = FOREST_SEASONS[ck.to], e = ck.f * ck.f * (3 - 2 * ck.f);
  ck.shown = ck.to;
  if (F.ground) { const A = F.ground.cols[ck.from], B = F.ground.cols[ck.to], out = F.ground.geo.attributes.color.array; for (let i = 0; i < out.length; i++) out[i] = A[i] + (B[i] - A[i]) * e; F.ground.geo.attributes.color.needsUpdate = true; }
  for (const cp of F.live.canopy) {
    if (cp.mat) { cp.mat.color.copy(a.canopyC[cp.ci]).lerp(b.canopyC[cp.ci], e); continue; }
    cp.list.forEach((q, i) => cp.inst.setColorAt(i, fsC.copy(a.canopyC[q.ci]).lerp(b.canopyC[q.ci], e)));
    if (cp.inst.instanceColor) cp.inst.instanceColor.needsUpdate = true;
  }
  if (F.pineM) F.pineM.color.copy(a.pineC).lerp(b.pineC, e);
  if (F.roadM) F.roadM.color.copy(a.roadC).lerp(b.roadC, e);
  if (F.cutM) F.cutM.color.copy(a.roadC).lerp(b.roadC, e).lerp(fsC2.set(0xd8b070), 0.22);
  if (F.waterM) { F.waterM.color.copy(a.waterC).lerp(b.waterC, e); F.waterM.opacity = a.wO + (b.wO - a.wO) * e; }
  if (F.parts) { F.parts.material.color.copy(a.partC).lerp(b.partC, e); F.parts.material.size = a.ps + (b.ps - a.ps) * e; }
  if (F.flowers) F.flowers.visible = (a.flowers + (b.flowers - a.flowers) * e) > 0.5;
  if (F.bflies) F.bflies.m.visible = (a.bf + (b.bf - a.bf) * e) > 0.5;
}
function forestSeason() { const ck = forestClock, a = FOREST_SEASONS[ck.from], b = FOREST_SEASONS[ck.to], e = ck.f * ck.f * (3 - 2 * ck.f); return { a, b, e, name: (e > 0.5 ? b : a).name }; }

// ----- the time of day: morning, midday, dusk, night, then morning again (a new one every half lap of the leader) -----
const FOREST_TOD = [
  { name: 'morning', sunC: 0xffe0b8, sunI: 0.95, hI: 0.95, sky: 0xffd6b0, skyK: 0.3, night: 0, exp: 1 },
  { name: 'midday', sunC: 0xffffff, sunI: 1.05, hI: 1.05, sky: 0xbfe3ff, skyK: 0, night: 0, exp: 1 },
  { name: 'dusk', sunC: 0xff7a40, sunI: 0.5, hI: 0.42, sky: 0xe0604e, skyK: 0.8, night: 0.3, exp: 0.72 },
  { name: 'night', sunC: 0x8fa3ff, sunI: 0.22, hI: 0.26, sky: 0x0a1230, skyK: 0.95, night: 1, exp: 0.68 }, // (Quentin 12-21: a touch less black, so the cars stay easy to see)
].map(k => ({ ...k, sunC: new T.Color(k.sunC), sky: new T.Color(k.sky) }));
const forestDayClock = { day: 0, lead: null, round: -1 };
const fdOut = { sunC: new T.Color(), sky: new T.Color(), sunI: 1, hI: 1, skyK: 0, night: 0, exp: 1, name: 'morning' };
function forestDay(x) {
  const n = FOREST_TOD.length, v = (((x == null ? forestDayClock.day : x) % n) + n) % n, i = Math.floor(v), f0 = v - i, f = f0 * f0 * (3 - 2 * f0), a = FOREST_TOD[i], b = FOREST_TOD[(i + 1) % n];
  fdOut.sunC.copy(a.sunC).lerp(b.sunC, f); fdOut.sky.copy(a.sky).lerp(b.sky, f);
  for (const k of ['sunI', 'hI', 'skyK', 'night', 'exp']) fdOut[k] = a[k] + (b[k] - a[k]) * f;
  // (the morning sky fades in from the night's, midday needs no tint: skyK 0 keeps the season's own sky)
  if (b.skyK === 0) fdOut.sky.copy(a.sky); if (a.skyK === 0) fdOut.sky.copy(b.sky);
  fdOut.name = (f < 0.5 ? a : b).name; return fdOut;
}
function forestDayTick(dt) {
  const ck = forestDayClock;
  if (state === 'menu') { ck.day = 0.8; ck.lead = null; return; }
  if (state === 'countdown' && typeof roundNo !== 'undefined' && roundNo <= 1 && ck.round !== 1) ck.day = 0;
  if (typeof roundNo !== 'undefined') ck.round = roundNo;
  const run = activeCars().filter(c => c.alive && !c.falling);
  if (!run.length || (state !== 'race' && state !== 'roundEnd')) { ck.lead = null; return; }
  const lead = Math.max(...run.map(c => c.prog - (c.startProg || 0)));
  if (ck.lead != null) { const d = (lead - ck.lead) / N; if (d > 0 && d < 0.2) ck.day = (ck.day + d * TUNING.forest.dayPerLap) % FOREST_TOD.length; }
  ck.lead = lead;
}
// the track's own daylight (set by applyGfx) is what the times of day scale from
if (typeof applyGfx === 'function') { const forestBaseApplyGfx = applyGfx; applyGfx = function () { forestBaseApplyGfx.apply(this, arguments); fBase.sun = null; }; }

// ----- every frame -----
const fO3 = new T.Object3D(), fDark = new T.Color(0x16203a), fBase = { sun: null, hemi: null };
let fDarkEnv = null, fDarkFor = 0;
function forestDarkEnv(env) {
  if (!env || !env.image || !env.image.height) return null; // Simple and Low have no reflections anyway
  const h = env.image.height; // the shaders depend on the size, so black must match the real one
  if (fDarkEnv && fDarkFor === h) return fDarkEnv;
  if (fDarkEnv) fDarkEnv.dispose();
  const t = new T.DataTexture(new Uint8Array(h * (h / 2) * 4), h, h / 2), pm = new T.PMREMGenerator(renderer);
  t.mapping = T.EquirectangularReflectionMapping; t.needsUpdate = true;
  fDarkEnv = pm.fromEquirectangular(t).texture; fDarkFor = h; pm.dispose(); t.dispose();
  return fDarkEnv;
}
function forestTick(dt, t) {
  if (!forestOn()) return;
  const F = FOREST, C = TUNING.forest, L = F.live;
  forestSeasonTick(dt);
  // the Magic Mushroom wears off
  if (forestMagic.t > 0) { forestMagic.t -= dt; forestMagic.age = (forestMagic.age || 0) + dt; forestMagicLook(t); if (forestMagic.t <= 0 || state === 'menu') { forestMagicStop(); forestMagic.rest = state === 'menu' ? 0 : TUNING.forest.magicRest; } }
  else if (forestMagic.rest > 0) forestMagic.rest -= dt;
  // no second Magic Mushroom while one is working, nor for a while after
  if (forestMagic.t > 0 || forestMagic.rest > 0) for (const c of crates) if (c.forest && c.base === 'magic') { c.gone = Math.max(c.gone, 0.5); c.m.visible = false; }
  // sky and light: the season's sky, the time of day on top, and Firefly Hollow goes dusky round the camera
  forestDayTick(dt);
  const H = F.hollow, cd = Math.hypot(camera.position.x - H.x, camera.position.z - H.z), dim = (1 - fsm(60, 160, cd)) * C.dusk;
  const D = forestDay(), night = D.night * C.night, dark = Math.max(dim, night);
  if (fBase.sun == null) { fBase.sun = sun.intensity; fBase.hemi = hemi.intensity; fBase.sunC = sun.color.clone(); fBase.hemiC = hemi.color.clone(); fBase.env = scene.environment; fBase.exp = renderer.toneMappingExposure; forestDarkEnv(fBase.env); }
  // (Fancy's sky reflections light everything up: they go out after dusk, and the exposure comes down)
  // (after dark it swaps to a pitch-black reflection rather than none: taking it away made three.js rebuild
  // about 30 surfaces at once, a long freeze at nightfall)
  scene.environment = night > 0.2 ? forestDarkEnv(fBase.env) : fBase.env; renderer.toneMappingExposure = fBase.exp * (1 - (1 - D.exp) * C.night) * (1 - dim * 0.25);
  const nightK = 1 - (1 - D.sunI) * C.night, hemiK = 1 - (1 - D.hI) * C.night;
  sun.intensity = fBase.sun * nightK * (1 - dim * 0.85); hemi.intensity = fBase.hemi * hemiK * (1 - dim * 0.7);
  sun.color.copy(fBase.sunC).multiply(D.sunC); hemi.color.copy(fBase.hemiC).lerp(D.sky, 0.6 * D.skyK);
  const S2 = forestSeason();
  fsC.copy(S2.a.skyC).lerp(S2.b.skyC, S2.e).lerp(D.sky, D.skyK * (D.night > 0.01 ? C.night : 1)).lerp(fDark, dim);
  if (scene.background && scene.background.isColor) scene.background.copy(fsC); else scene.background = fsC.clone();
  if (scene.fog) { scene.fog.color.copy(S2.a.fogC).lerp(S2.b.fogC, S2.e).lerp(D.sky, D.skyK * 0.9 * (D.night > 0.01 ? C.night : 1)).lerp(fDark, dim); }
  // after dark: fairy lights along the road, fireflies everywhere, lanterns brighter, headlights on
  if (F.nightLights) { F.nightLights.visible = night > 0.05; F.nightLights.material.opacity = Math.min(1, night * 1.2); F.nightLights.material.size = 3.2 + Math.sin(t * 2) * 0.3; }
  if (F.nightFlies) { const nf = F.nightFlies; nf.visible = night > 0.05; nf.material.opacity = night * (0.6 + 0.3 * Math.sin(t * 3));
    if (nf.visible) { nf.position.set(Math.round(camera.position.x / 160) * 160, groundAt(camera.position.x, camera.position.z) + 0.5, Math.round(camera.position.z / 160) * 160);
      const a = nf.geometry.attributes.position, b = nf.userData.base; for (let i = 0; i < a.count; i += 2) a.setXYZ(i, b[i * 3] + Math.sin(t * 0.7 + i) * 2, b[i * 3 + 1] + Math.sin(t * 1.1 + i) * 1, b[i * 3 + 2] + Math.cos(t * 0.6 + i) * 2); a.needsUpdate = true; } }
  if (L.lant) L.lant.material.size = 4 * (1 + dark * 0.8);
  const lights = night > 0.45 || dim > 0.5, fancy = settings.gfx === 'fancy';
  for (const c of cars) { const hl = c.mesh && c.mesh.group.userData.headlight; if (hl && hl.visible !== lights) { hl.visible = lights; hl.intensity = lights ? (fancy ? 320 : 240) : 0; } }
  if (L.fire) { const a = L.fire.geometry.attributes.position, b = L.fire.userData.base; for (let i = 0; i < a.count; i++) a.setXYZ(i, b[i * 3] + Math.sin(t * 0.7 + i) * 2, b[i * 3 + 1] + Math.sin(t * 1.1 + i * 2) * 1.2, b[i * 3 + 2] + Math.cos(t * 0.6 + i) * 2); a.needsUpdate = true; L.fire.material.opacity = (0.45 + 0.35 * Math.sin(t * 3)) * (0.5 + dark); }
  if (F.fallsM && F.fallsM.map) F.fallsM.map.offset.y -= dt * 1.2;
  // the cheering critters hop
  for (const { list, m } of L.crowd) { list.forEach((q, i) => { const h = Math.max(0, Math.sin(t * 5 + q.ph)) * (q.kind === 'hedgehog' ? 0.25 : 0.7); fO3.position.set(q.x, q.y + q.stump + h, q.z); fO3.rotation.set(0, q.face + Math.sin(t * 2 + q.ph) * 0.2, 0); fO3.scale.setScalar(q.s); fO3.updateMatrix(); m.setMatrixAt(i, fO3.matrix); }); m.instanceMatrix.needsUpdate = true; }
  // bouncy caps wobble after a bounce
  const now = performance.now() / 1000;
  for (const b of L.bouncers) { const u = now - b.t, w = u < 1.2 ? Math.sin(u * 18) * Math.exp(-u * 4) : 0; b.cap.scale.y = 1.3 * (1 - w * 0.6); b.cap.scale.x = (F.road + 1.5) * (1 + w * 0.12); }
  // butterflies
  if (F.bflies && F.bflies.m.visible) { const { m, list } = F.bflies; list.forEach((q, i) => { fO3.position.set(q.x + Math.sin(t * 0.4 + q.ph) * 6, q.y + Math.sin(t * 1.3 + q.ph) * 1.2, q.z + Math.cos(t * 0.3 + q.ph) * 6); fO3.rotation.set(0, t * 0.5 + q.ph, 0); fO3.scale.set(Math.abs(Math.cos(t * 14 + q.ph)) + 0.1, 1, 1); fO3.updateMatrix(); m.setMatrixAt(i, fO3.matrix); }); m.instanceMatrix.needsUpdate = true; }
  // season particles drift round the camera
  if (F.parts) { const a = F.parts.geometry.attributes.position, S3 = S2.e > 0.5 ? S2.b : S2.a, sp = S3.pv, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let i = 0; i < a.count; i++) { let x = a.getX(i) + Math.sin(t + i) * dt * (S3.name === 'autumn' ? 2 : 0.4), y = a.getY(i) - sp * dt, z = a.getZ(i);
      if (y < cy - 40) y += 110; if (y > cy + 70) y -= 110; if (x < cx - 150) x += 300; if (x > cx + 150) x -= 300; if (z < cz - 150) z += 300; if (z > cz + 150) z -= 300; a.setXYZ(i, x, y, z); }
    a.needsUpdate = true; }
  forestDeerTick(dt, t);
  // the secret route through the oak runs far out of the chase camera's view: no off-screen knock-out there
  if (state === 'race') { const lead = Math.max(0, ...cars.filter(c => c.active && c.alive).map(c => c.prog));
    for (const c of cars) { if (!c.active || !c.alive || (lead - c.prog) * SPACING > C.stuckGap) continue; if (forestOakU(c.idx) >= 0 && forestCarLat(c) > F.verge - 2) c.off = Math.min(c.off || 0, -1); } }
}
// deer: the meadow herd grazes and scatters from cars; the running herds gallop across the road in front of the pack
function forestDeerTick(dt, t) {
  const F = FOREST, C = TUNING.forest;
  const run = state === 'race' ? cars.filter(c => c.active && c.alive && !c.falling) : [];
  const lead = run.length ? run.reduce((a, c) => (c.prog > a.prog ? c : a), run[0]) : null;
  for (const h of F.herds || []) {
    if (lead) { let d = (h.k - lead.idx) * SPACING; if (d < 0) d += F.L; const lap = Math.floor(lead.prog / N); if (h.t < 0 && d > 10 && d < C.herdNear && h.lap !== lap) { h.lap = lap; h.t = 0; h.dir = -h.dir; } }
    if (h.t >= 0) { h.t += dt; if (h.t * C.herdSpeed > 170) h.t = -1; }
    const kk = h.k, side = h.dir; // dir +1 runs from the right bank to the left, -1 back again
    for (const d of h.list) {
      const o = d.off, along = h.t >= 0 ? Math.min(170, h.t * C.herdSpeed * o.sp) : 170, lat = side * (-85 + along) + o.l;
      d.tx = P[kk].x + NRM[kk].x * lat + TAN[kk].x * o.a; d.tz = P[kk].z + NRM[kk].z * lat + TAN[kk].z * o.a;
      d.run = h.t >= 0 && along < 170; d.runFace = Math.atan2(NRM[kk].x * side, NRM[kk].z * side);
    }
  }
  for (const d of F.deer || []) {
    if (d.herd != null) {
      if (d.bx == null) { d.bx = 0; d.bz = 0; }
      d.bx *= Math.max(0, 1 - dt * 0.8); d.bz *= Math.max(0, 1 - dt * 0.8);
      d.x = d.tx + d.bx; d.z = d.tz + d.bz; d.face = d.run ? d.runFace : d.face;
      if (d.run && d.h <= 0) { d.vy = 6 + Math.random() * 2; d.h = 0.01; }
    } else {
      let fx = (d.hx - d.x) * 0.15, fz = (d.hz - d.z) * 0.15;
      for (const c of run) { const dx = d.x - c.pos.x, dz = d.z - c.pos.z, r = Math.hypot(dx, dz) || 1; if (r < 34) { fx += dx / r * 180 * (1 - r / 34); fz += dz / r * 180 * (1 - r / 34); } }
      d.vx += (fx - d.vx) * Math.min(1, dt * 2); d.vz += (fz - d.vz) * Math.min(1, dt * 2); d.x += d.vx * dt; d.z += d.vz * dt;
      const sp = Math.hypot(d.vx, d.vz); if (sp > 4) { d.face = Math.atan2(d.vx, d.vz); if (d.h <= 0) { d.vy = 6; d.h = 0.01; } }
    }
    if (d.h > 0) { d.vy -= 24 * dt; d.h += d.vy * dt; if (d.h < 0) d.h = 0; }
    // a car that hits a deer shoves it aside and loses a little speed: a deer never walls a car in
    if (state === 'race') for (const c of run) {
      if (c.air) continue;
      const dx = d.x - c.pos.x, dz = d.z - c.pos.z, dd = Math.hypot(dx, dz), R = 3;
      if (dd < R) { const nx = dd > 0.01 ? dx / dd : 1, nz = dd > 0.01 ? dz / dd : 0;
        if (d.herd != null) { d.bx += nx * (R - dd + 0.8); d.bz += nz * (R - dd + 0.8); } else { d.x += nx * (R - dd + 0.8); d.z += nz * (R - dd + 0.8); }
        if (!d.hitT || t - d.hitT > 0.6) { c.vel.multiplyScalar(0.88); d.hitT = t; if (typeof sfx === 'function') sfx('bump', { x: d.x, z: d.z }, 0.4); } }
    }
  }
  for (const { list, m } of F.live.deer) { list.forEach((q, i) => { fO3.position.set(q.x, F.gH(q.x, q.z) + q.h, q.z); fO3.rotation.set(q.h > 0 ? -q.vy * 0.03 : 0, q.face, 0); fO3.scale.setScalar(q.s); fO3.updateMatrix(); m.setMatrixAt(i, fO3.matrix); }); m.instanceMatrix.needsUpdate = true; }
}
window.__forestPlay = { applySeason: () => forestApplySeason(), clock: forestClock, magic: forestMagic, magicStart: forestMagicStart, magicStop: forestMagicStop, lanes: forestLanes, lat: forestLat, sec: forestIn, cutLat: forestCutLat, oakU: forestOakU, season: () => forestSeason().name, day: forestDayClock, tod: () => forestDay().name };
