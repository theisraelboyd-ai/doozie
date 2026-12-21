// ---------- Funny vehicles, each with its own weapon (Quentin 12-21: "articulated lorry, tractor, bicycle,
// horse, spaceship. Unique weapons for each as well") ----------
// Five new rides in the code-built stylised look of 38-styled-cars.js (bevelled parts, bold paint):
//   Lorry      cab + a trailer that really swings behind it and shoves cars it sweeps into. Weapon: JACKKNIFE
//              (the trailer whips out sideways and bats away whoever is beside or behind)
//   Tractor    big back wheels, front loader. Weapon: HAY BALES (a giant round bale sits on the loader and
//              rolls off down the road, bowling cars over; three a pickup)
//   Bicycle    a rider who pedals, leans into bends. Weapon: BELL BOOST (ding-ding! cars in front are blown
//              aside and the rider pedals like mad for a few seconds)
//   Horse      a galloping horse with a jockey in the car's colours. Weapon: BUCK KICK (the horse kicks back
//              with both hind legs and sends anyone close behind flying)
//   Spaceship  a flying saucer with an alien at the controls, hovering. Weapon: ABDUCTO-BEAM (a beam of light
//              lifts the car ahead off the road, spins it and drops it with no speed)
// The signature weapon turns up in pickups for that vehicle only (TUNING.vehicles.sig of the time); everyone
// still gets the usual weapons too. Moving parts (trailer, legs, pedals, hover) are worked out from how the
// car moves on screen, so joined laptops animate them the same; the moves go to them as 'veh' events.
// Lives in its own file; adds the types to CAR_ORDER / CAR_TYPES (01-settings.js) when it loads.
TUNING.vehicles = { sig: 0.45, trailer: 1, hornRange: 45, hornPower: 46, jackPower: 30, haySpeed: 44, bellTime: 3, bellTop: 1.35, kickPower: 40, kickRange: 22, kickLunge: 9, horseOff: 1.12, horseRoad: 0.93, reach: 3.8, beamTime: 1.4, beamLift: 4.5 };
TUNING_RANGES.vehicles = {
  sig: [0, 1, 0.05, 'Vehicles: share of pickups that are the own weapon'],
  trailer: [0, 1, 1, 'Lorry trailer pushes cars (1 = on)'],
  hornRange: [10, 90, 1, 'Super air horn: reach ahead (m)'],
  hornPower: [5, 90, 1, 'Super air horn: blast'],
  jackPower: [5, 60, 1, 'Lorry trailer: shove'],
  haySpeed: [15, 80, 1, 'Hay bale: speed (m/s)'],
  bellTime: [0.5, 6, 0.1, 'Bell boost: pedal time (s)'],
  bellTop: [1, 2, 0.05, 'Bell boost: top speed (×)'],
  kickPower: [5, 70, 1, 'Buck kick: shove'],
  kickRange: [6, 40, 1, 'Buck kick: reach behind (m)'],
  kickLunge: [0, 25, 0.5, 'Buck kick: leap forward (m/s)'],
  horseOff: [0.6, 1.6, 0.01, 'Horse: top speed off the road (x a car on the road)'],
  horseRoad: [0.6, 1.2, 0.01, 'Horse: top speed on the road (x a car)'],
  reach: [2.3, 6, 0.1, 'Horse + bike: pickup reach (m)'],
  beamTime: [0.3, 3, 0.1, 'Abducto-beam: hold time (s)'],
  beamLift: [1, 10, 0.5, 'Abducto-beam: lift height (m)'],
};

// ----- the types -----
const VEH = {
  lorry:   { sig: 'jack', name: 'Lorry',     icon: '🚛', blurb: 'huge · heavy · air horn', top: 1.0,  acc: 0.8,  grip: 1.0,  turn: 0.8,  mass: 2.3 },
  tractor: { sig: 'hay',  name: 'Tractor',   icon: '🚜', blurb: 'slow · grippy · shoves',        top: 0.87, acc: 0.95, grip: 1.2,  turn: 1.0,  mass: 1.9 },
  bike:    { sig: 'bell', name: 'Bicycle',   icon: '🚲', blurb: 'tiny · zippy · fragile',        top: 0.93, acc: 1.25, grip: 1.14, turn: 1.22, mass: 0.5 },
  horse:   { sig: 'kick', name: 'Horse',     icon: '🐎', blurb: 'quick off the line · kicks',    top: 0.95, acc: 1.22, grip: 1.1,  turn: 1.15, mass: 0.9 },
  ufo:     { sig: 'beam', name: 'Spaceship', icon: '🛸', blurb: 'fast · floaty · hovers',        top: 1.08, acc: 1.05, grip: 0.82, turn: 1.1,  mass: 0.9 },
};
for (const t in VEH) { const v = VEH[t]; CAR_TYPES[t] = { name: v.name, icon: v.icon, blurb: v.blurb, top: v.top, acc: v.acc, grip: v.grip, turn: v.turn, mass: v.mass }; }
CAR_ORDER.splice(CAR_ORDER.indexOf('random'), 0, ...Object.keys(VEH)); // 'random' stays last (setCarType relies on it)
const VEH_ITEMS = {
  jack: { icon: '📯', name: 'Super air horn', ammo: 2, veh: 'lorry' }, // id kept as 'jack' (was the Jackknife)
  hay:  { icon: '🌾', name: 'Hay bales',    ammo: 3, veh: 'tractor' },
  bell: { icon: '🔔', name: 'Bell boost',   ammo: 2, veh: 'bike' },
  kick: { icon: '🐴', name: 'Buck kick',    ammo: 2, veh: 'horse' },
  beam: { icon: '🛸', name: 'Abducto-beam', ammo: 1, veh: 'ufo' },
};
Object.assign(ITEMS, VEH_ITEMS);
for (const id in VEH_ITEMS) for (const k in ROLL) ROLL[k][id] = 0; // never in anyone's ordinary rolls
_cmOffroad.tractor = 1; // chunky tread (37-car-models.js)
TUNING.models.mountScale.lorry = 1.15; TUNING.models.mountScale.tractor = 1; TUNING.models.mountScale.bike = 0.6; TUNING.models.mountScale.horse = 0.6; TUNING.models.mountScale.ufo = 0.75;
// engines (20-sound.js): a diesel rumble, a lumpy tractor chug, a hum for the saucer, nothing for legs
Object.assign(ENGINE_KIT, {
  lorry:   { base: 24, span: 1.45, am: 0.42, drive: 1.9, body: 300, harm: [0, 1, 0.9, 0.6, 0.4, 0.25, 0.12, 0.06], whine: 0.01, vol: 1.1 },
  tractor: { base: 19, span: 1.25, am: 0.72, drive: 1.7, body: 260, harm: [0, 1, 0.8, 0.7, 0.3, 0.2, 0.1], whine: 0, vol: 1.0 },
  bike:    { base: 40, span: 1, am: 0, drive: 1, body: 400, harm: [0, 1], whine: 0, vol: 0 },
  horse:   { base: 40, span: 1, am: 0, drive: 1, body: 400, harm: [0, 1], whine: 0, vol: 0 },
  ufo:     { base: 92, span: 1.5, am: 0.04, drive: 1.1, body: 1300, harm: [0, 1, 0.25, 0.05, 0.08], whine: 0.06, vol: 0.45 },
});
const VEH_QUIET = { bike: 1, horse: 1, ufo: 1 }; // no exhaust pops

// ----- materials -----
Object.assign(SB_MAT, {
  hay: new T.MeshStandardMaterial({ color: 0xd8b24c, roughness: 0.95 }),
  hayDark: new T.MeshStandardMaterial({ color: 0xa9822e, roughness: 1 }),
  rubber: new T.MeshStandardMaterial({ color: 0x17181a, roughness: 0.85 }),
  skin: new T.MeshStandardMaterial({ color: 0xe2b08c, roughness: 0.6 }),
  leather: new T.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.6 }),
  amber: new T.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff9000, emissiveIntensity: 1.6 }),
  alien: new T.MeshStandardMaterial({ color: 0x7ee05a, roughness: 0.45, emissive: 0x1d5a10, emissiveIntensity: 0.3 }),
  eye: new T.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.05, clearcoat: 1 }),
  dome: new T.MeshPhysicalMaterial({ color: 0xc8f2ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false }),
  silver: new T.MeshPhysicalMaterial({ color: 0xc9d0d8, metalness: 0.7, roughness: 0.25, clearcoat: 1 }),
  glowY: new T.MeshStandardMaterial({ color: 0xfff2a0, emissive: 0xffe060, emissiveIntensity: 2.4 }),
  glowW: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xc8f0ff, emissiveIntensity: 2.4 }),
  gold: new T.MeshPhysicalMaterial({ color: 0xffc83a, metalness: 0.8, roughness: 0.25, clearcoat: 1, emissive: 0x6a4500, emissiveIntensity: 0.25 }),
});
const VM = SB_MAT;
const vCyl = (r, h, n = 16, rt) => new T.CylinderGeometry(rt ?? r, r, h, n);
const XR = [PI / 2, 0, 0], ZR = [0, 0, PI / 2];
// meshes from parts (sbMerge) into a group; 'paint' uses the car's paint
function vAdd(group, parts, mats) { const geos = sbMerge(parts); for (const key in geos) { const m = new T.Mesh(geos[key], (mats && mats[key]) || VM[key]); m.castShadow = true; group.add(m); } return group; }
const _vA = new T.Vector3(), _vB = new T.Vector3(), _vUp = new T.Vector3(0, 1, 0);
// a unit cylinder (height 1) stretched between two points
function vSeg(mesh, a, b) { _vA.copy(b).sub(a); const L = _vA.length() || 0.001; mesh.position.copy(a).addScaledVector(_vA, 0.5); mesh.quaternion.setFromUnitVectors(_vUp, _vA.multiplyScalar(1 / L)); mesh.scale.set(1, L, 1); }
const vUnit = r => new T.CylinderGeometry(r, r, 1, 10);
// a simple spoked wheel lying across the car (axle along x)
function vWheelGeo(r, w, spokes, thin) {
  const P = [];
  if (thin) {
    P.push([new T.TorusGeometry(r - 0.05, 0.055, 8, 36), 'rubber', [0, 0, 0], [0, PI / 2, 0]]);
    P.push([new T.TorusGeometry(r - 0.11, 0.022, 6, 36), 'chrome', [0, 0, 0], [0, PI / 2, 0]]);
    for (let i = 0; i < spokes; i++) { const a = i / spokes * PI * 2; P.push([sbBar([0, 0, 0], [0, Math.sin(a) * (r - 0.12), Math.cos(a) * (r - 0.12)], 0.009, 4), 'chrome']); }
    P.push([vCyl(0.05, 0.16, 12), 'chrome', [0, 0, 0], ZR]);
  } else {
    P.push([vCyl(r, w, 22), 'rubber', [0, 0, 0], ZR], [vCyl(r * 0.6, w + 0.03, 18), 'chrome', [0, 0, 0], ZR], [vCyl(r * 0.22, w + 0.07, 10), 'trim', [0, 0, 0], ZR]);
  }
  return P;
}
const VEH_TINY = { x: 0.5, z: 0, r: 0.001, w: 0.001 }; // the car's own wheels, shrunk away (they have their own)
// design pass 2 (Quentin 12-21 18:27: "need a heavy design revise and uplift"): more materials for the people and props
Object.assign(SB_MAT, {
  tint: new T.MeshPhysicalMaterial({ color: 0x6d8ea8, metalness: 0.1, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.36, depthWrite: false }),
  tweed: new T.MeshStandardMaterial({ color: 0x6b5a45, roughness: 0.9 }),
  denim: new T.MeshStandardMaterial({ color: 0x35507a, roughness: 0.8 }),
  shirt: new T.MeshStandardMaterial({ color: 0xb23a2e, roughness: 0.7 }),
  wicker: new T.MeshStandardMaterial({ color: 0xb08850, roughness: 0.9 }),
  bread: new T.MeshStandardMaterial({ color: 0xd99a4a, roughness: 0.8 }),
  yellowRim: new T.MeshPhysicalMaterial({ color: 0xf2b705, metalness: 0.2, roughness: 0.35, clearcoat: 0.8 }),
  boot: new T.MeshPhysicalMaterial({ color: 0x141414, roughness: 0.3, clearcoat: 1 }),
  lens: new T.MeshPhysicalMaterial({ color: 0x111820, metalness: 0.9, roughness: 0.08, clearcoat: 1 }),
  eyeW: new T.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.4 }),
  panel: new T.MeshStandardMaterial({ color: 0x252a33, roughness: 0.5, metalness: 0.4 }),
  glowG: new T.MeshStandardMaterial({ color: 0x9dff8a, emissive: 0x5cff40, emissiveIntensity: 2.2 }),
  glowR: new T.MeshStandardMaterial({ color: 0xff6a5a, emissive: 0xff2a1a, emissiveIntensity: 2.2 }),
});
// a person sitting at a wheel (lorry driver, farmer): x across, seat height, z of the hips
function vDriver(P, x, y, z, o = {}) {
  const top = o.top || 'white', cap = o.cap || 'paint';
  P.push([sbBox(0.44, 0.56, 0.3, 0.12), top, [x, y + 0.34, z]], [new T.SphereGeometry(0.16, 16, 12), 'skin', [x, y + 0.8, z + 0.02]]);
  P.push([new T.SphereGeometry(0.175, 16, 8, 0, PI * 2, 0, PI * 0.45), cap, [x, y + 0.84, z + 0.01], [0, 0, 0], [1, o.flat ? 0.55 : 1, 1]], [sbBox(0.3, 0.035, 0.16, 0.015), cap, [x, y + 0.84, z + 0.2], [-0.15, 0, 0]]);
  P.push([new T.SphereGeometry(0.024, 6, 4), 'eye', [x - 0.06, y + 0.82, z + 0.16]], [new T.SphereGeometry(0.024, 6, 4), 'eye', [x + 0.06, y + 0.82, z + 0.16]], [new T.SphereGeometry(0.04, 8, 6), 'skin', [x, y + 0.76, z + 0.18]]);
  const wy = y + 0.42, wz = z + 0.42;
  for (const s of [-1, 1]) P.push([sbBar([x + s * 0.22, y + 0.55, z], [x + s * 0.2, wy, wz - 0.05], 0.055, 8), o.arms || top]);
  P.push([new T.TorusGeometry(0.2, 0.03, 8, 24), 'trim', [x, wy, wz], [-1.0, 0, 0]], [sbBar([x, wy - 0.05, wz + 0.05], [x, y - 0.1, z + 0.75], 0.03, 6), 'trim']);
  P.push([sbBox(0.46, 0.14, 0.5, 0.06), o.legs || 'trim', [x, y + 0.06, z + 0.2]], [sbBox(0.5, 0.5, 0.5, 0.1), 'trim', [x, y - 0.2, z - 0.05]]); // lap, seat
}
// a chunky tractor tyre with chevron lugs and a painted rim (axle along x)
function vLugWheel(r, w, rim = 'yellowRim', lugs = 16) {
  const P = [[vCyl(r * 0.9, w, 26), 'rubber', [0, 0, 0], ZR], [vCyl(r * 0.6, w + 0.03, 22), rim, [0, 0, 0], ZR], [vCyl(r * 0.25, w + 0.08, 14), 'trim', [0, 0, 0], ZR]];
  for (let i = 0; i < lugs; i++) {
    const a = i / lugs * PI * 2;
    for (const s of [-1, 1]) P.push([sbBox(w * 0.5, r * 0.16, r * 0.2, 0.02), 'rubber', [s * w * 0.24, Math.sin(a) * r * 0.92, Math.cos(a) * r * 0.92], [-a, s * 0.45, 0]]);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; for (const s of [-1, 1]) P.push([vCyl(0.035, 0.05, 6), 'chrome', [s * (w / 2 + 0.04), Math.sin(a) * r * 0.17, Math.cos(a) * r * 0.17], ZR]); }
  return P;
}
// a rider (bicycle or jockey): torso group leans forward from the hips; returns { g, torso }
function vRider(paint, o = {}) {
  const g = new T.Group(), lean = o.lean ?? 0.55, jockey = !!o.jockey;
  const torso = new T.Group(); torso.position.set(0, o.hipY ?? 1.6, o.hipZ ?? -0.45); torso.rotation.x = lean; g.add(torso);
  const P = [
    [sbBox(0.44, 0.62, 0.3, 0.13), 'paint', [0, 0.32, 0]],
    [new T.SphereGeometry(0.15, 16, 12), 'skin', [0, 0.78, 0.06]], [new T.SphereGeometry(0.035, 8, 6), 'skin', [0, 0.75, 0.21]],
    [new T.SphereGeometry(0.178, 18, 10, 0, PI * 2, 0, PI * 0.55), 'paint', [0, 0.8, 0.04]],
    [sbBox(0.27, 0.07, 0.07, 0.03), 'lens', [0, 0.79, 0.19]], // sunglasses / goggles
  ];
  if (jockey) {
    P.push([sbBox(0.18, 0.18, 0.02, 0.01), 'white', [0, 0.36, 0.155], [0, 0, PI / 4]], [sbBox(0.18, 0.18, 0.02, 0.01), 'white', [0, 0.36, -0.155], [0, 0, PI / 4]]); // silks diamonds
    P.push([sbBox(0.45, 0.06, 0.31, 0.02), 'white', [0, 0.06, 0]], [new T.SphereGeometry(0.05, 8, 6), 'white', [0, 0.98, 0.04]], [sbBox(0.3, 0.035, 0.14, 0.015), 'white', [0, 0.8, 0.22], [-0.2, 0, 0]]); // belt, pompom, peak
  } else {
    P.push([sbBox(0.46, 0.07, 0.31, 0.03), 'white', [0, 0.5, 0]], [sbBox(0.46, 0.03, 0.31, 0.015), 'trim', [0, 0.44, 0]]); // a band round the jersey
    P.push([sbBox(0.22, 0.18, 0.02, 0.02), 'white', [0, 0.3, -0.155]], [sbBox(0.04, 0.1, 0.02, 0.01), 'trim', [0, 0.3, -0.165]]); // race number
    for (const x of [-0.07, 0, 0.07]) P.push([sbBox(0.03, 0.02, 0.18, 0.01), 'trim', [x, 0.97, 0.02]]); // helmet vents
  }
  vAdd(torso, P, { paint });
  return { g, torso };
}

// ----- the bodies -----
Object.assign(STYLED, {
  lorry: {
    wheels: { f: { x: 1.0, z: 1.6, r: 0.56, w: 0.38 }, r: { x: 1.0, z: -0.55, r: 0.56, w: 0.52 } }, roof: { y: 3.98, z: 1.05 },
    parts() {
      const P = [];
      P.push([sideBody(s => {
        s.moveTo(2.58, 0.85); s.lineTo(2.52, 0.46); sbArch(s, 1.6, 0.56, 0.7, 0.46); s.lineTo(0.8, 0.46); s.lineTo(0.78, 3.05);
        s.quadraticCurveTo(0.78, 3.2, 0.98, 3.2); s.lineTo(2.3, 3.2); s.quadraticCurveTo(2.6, 3.18, 2.62, 2.9); s.lineTo(2.64, 1.9); s.lineTo(2.58, 0.85);
      }, 2.34, 0.12), 'paint']);
      // roof fairing: the big swoop over the cab
      P.push([sideBody(s => { s.moveTo(0.84, 3.1); s.lineTo(2.3, 3.1); s.quadraticCurveTo(1.75, 3.2, 1.38, 3.76); s.quadraticCurveTo(1.16, 3.93, 0.88, 3.93); s.quadraticCurveTo(0.8, 3.92, 0.82, 3.6); s.lineTo(0.84, 3.1); }, 2.24, 0.1), 'paint']);
      P.push([sideBody(s => { s.moveTo(1.5, 3.5); s.quadraticCurveTo(1.22, 3.86, 0.86, 3.86); s.lineTo(0.86, 3.8); s.quadraticCurveTo(1.2, 3.79, 1.44, 3.48); s.lineTo(1.5, 3.5); }, 2.27, 0.02), 'white']);
      // windscreen in two panes with a rubber frame and wipers
      for (const x of [-1, 1]) {
        P.push([sbBox(0.98, 1.0, 0.05, 0.03), 'glass', [x * 0.52, 2.46, 2.78]], [sbBox(0.5, 0.05, 0.03, 0.02), 'white', [x * 0.38, 2.82, 2.81], [0, 0, x * -0.5]], [sbBar([x * 0.8, 2.0, 2.82], [x * 0.25, 2.5, 2.82], 0.016, 4), 'trim']); // glass, a sky glint, wipers
        P.push([sbBox(0.05, 1.08, 0.06, 0.02), 'trim', [x * 1.04, 2.46, 2.78]]);
      }
      P.push([sbBox(0.08, 1.05, 0.07, 0.02), 'paint', [0, 2.46, 2.79]], [sbBox(2.12, 0.06, 0.07, 0.02), 'trim', [0, 2.98, 2.78]], [sbBox(2.12, 0.06, 0.07, 0.02), 'trim', [0, 1.94, 2.79]]);
      // grille, badge, lights, bumper
      P.push([sbBox(1.86, 0.96, 0.08, 0.06), 'chrome', [0, 1.32, 2.71]], [sbBox(1.7, 0.82, 0.06, 0.04), 'trim', [0, 1.32, 2.74]]);
      for (let i = 0; i < 5; i++) P.push([sbBox(1.62, 0.06, 0.06, 0.02), 'chrome', [0, 1.0 + i * 0.16, 2.8]]);
      P.push([vCyl(0.14, 0.05, 20), 'gold', [0, 1.86, 2.75], XR], [new T.TorusGeometry(0.14, 0.025, 6, 20), 'chrome', [0, 1.86, 2.78]]);
      for (const x of [-1, 1]) {
        P.push([sbBox(0.56, 0.3, 0.14, 0.06), 'chrome', [x * 0.86, 0.86, 2.71]], [sbBox(0.36, 0.18, 0.04, 0.03), 'head', [x * 0.8, 0.86, 2.79]], [sbBox(0.12, 0.18, 0.04, 0.02), 'amber', [x * 1.06, 0.86, 2.79]]);
        P.push([vCyl(0.08, 0.05, 14), 'head', [x * 0.62, 0.48, 2.88], XR]); // fog lights
        P.push([sbBox(0.04, 0.78, 0.95, 0.03), 'glass', [x * 1.19, 2.45, 1.85]], [sbBox(0.05, 0.86, 1.02, 0.02), 'trim', [x * 1.175, 2.45, 1.85]]); // door windows
        P.push([new T.BoxGeometry(0.02, 0.15, 1.7), 'white', [x * 1.18, 1.62, 1.68]], [new T.BoxGeometry(0.02, 0.05, 1.7), 'trim', [x * 1.18, 1.45, 1.68]]); // stripes
        P.push([sbBox(0.05, 0.05, 0.16, 0.02), 'chrome', [x * 1.19, 1.9, 1.3]]); // door handle
        P.push([sbBox(0.28, 0.06, 0.42, 0.02), 'chrome', [x * 1.12, 0.72, 0.98]], [sbBox(0.28, 0.06, 0.42, 0.02), 'chrome', [x * 1.12, 1.08, 0.98]]); // steps
        P.push([sbBar([x * 1.17, 2.8, 2.3], [x * 1.42, 2.7, 2.45], 0.025, 6), 'trim'], [sbBox(0.12, 0.52, 0.24, 0.05), 'trim', [x * 1.46, 2.42, 2.45]], [new T.BoxGeometry(0.01, 0.44, 0.18), 'chrome', [x * 1.46, 2.42, 2.33]]); // mirrors
        P.push([vCyl(0.3, 1.0, 18), 'chrome', [x * 0.98, 0.8, 0.22], XR], [vCyl(0.315, 0.06, 18), 'trim', [x * 0.98, 0.8, 0.55], XR], [vCyl(0.315, 0.06, 18), 'trim', [x * 0.98, 0.8, -0.1], XR]); // fuel tanks + straps
        P.push([sbBar([x * 1.1, 1.0, 0.66], [x * 1.1, 4.05, 0.66], 0.085, 14), 'chrome'], [vCyl(0.09, 0.14, 14), 'trim', [x * 1.1, 4.1, 0.66]]); // exhaust stacks
        P.push([sbBox(0.62, 0.1, 1.35, 0.04), 'trim', [x * 1.0, 1.17, -0.55]], [sbBox(0.42, 0.45, 0.04, 0.02), 'rubber', [x * 1.0, 0.72, -1.25]]); // rear guards + flaps
        P.push([sbBox(0.3, 0.14, 0.05, 0.03), 'tail', [x * 0.72, 0.8, -1.62]]);
      }
      for (const x of [-0.66, -0.22, 0.22, 0.66]) P.push([sbBox(0.24, 0.12, 0.14, 0.05), 'amber', [x, 3.27, 2.4]]); // roof beacons
      P.push([sbBox(2.44, 0.38, 0.42, 0.13), 'silver', [0, 0.5, 2.65]], [sbBox(2.2, 0.08, 0.1, 0.03), 'trim', [0, 0.64, 2.88]]);
      P.push([sbBox(1.3, 0.34, 2.7, 0.06), 'trim', [0, 0.66, -0.35]], [vCyl(0.62, 0.12, 24), 'trim', [0, 0.92, -0.6]]);
      vDriver(P, -0.5, 1.82, 1.55, { top: 'white', cap: 'paint' }); // driver on the right, UK style
      return P;
    },
  },
  tractor: {
    wheels: { f: VEH_TINY, r: VEH_TINY }, roof: { y: 3.2, z: -0.6 },
    parts() {
      const P = [];
      P.push([sideBody(s => { s.moveTo(2.14, 1.08); s.quadraticCurveTo(2.16, 0.64, 1.9, 0.62); s.lineTo(-0.3, 0.62); s.lineTo(-0.3, 1.62); s.lineTo(1.55, 1.68); s.quadraticCurveTo(2.12, 1.66, 2.14, 1.08); }, 1.14, 0.13), 'paint']); // bonnet
      for (const x of [-1, 1]) {
        for (let i = 0; i < 5; i++) P.push([sbBox(0.03, 0.05, 0.6, 0.02), 'trim', [x * 0.575, 1.18 + i * 0.08, 1.3]]); // side vents
        P.push([new T.BoxGeometry(0.02, 0.06, 2.0), 'white', [x * 0.575, 0.98, 0.85]], [sbBox(0.03, 0.18, 0.42, 0.04), 'white', [x * 0.575, 1.3, 0.55]]); // stripe, name panel
        P.push([vCyl(0.14, 0.06, 18), 'chrome', [x * 0.34, 1.44, 2.13], XR], [vCyl(0.105, 0.05, 18), 'head', [x * 0.34, 1.44, 2.17], XR]); // round headlamps
        for (const z of [0.3, -1.5]) P.push([sbBar([x * 0.8, 1.62, z], [x * 0.8, 2.98, z], 0.055, 10), 'paint']); // cab posts
        P.push([sbBox(0.04, 1.2, 1.66, 0.03), 'tint', [x * 0.8, 2.3, -0.6]], [sbBox(0.05, 0.05, 1.7, 0.02), 'trim', [x * 0.8, 1.7, -0.6]]); // side glass
        P.push([new T.CylinderGeometry(1.12, 1.12, 0.72, 26, 1, true, 0, PI).rotateZ(PI / 2), 'paint', [x * 1.03, 0.98, -0.85]], [sbBox(0.74, 0.05, 0.25, 0.02), 'paint', [x * 1.03, 1.38, -1.98], [0.6, 0, 0]]); // rear fenders
        P.push([sbBox(0.14, 0.12, 0.1, 0.03), 'tail', [x * 1.25, 1.78, -1.7]], [sbBox(0.14, 0.1, 0.1, 0.03), 'amber', [x * 1.25, 1.95, -0.1]]);
        P.push([sbBar([x * 0.7, 1.75, -0.2], [x * 0.7, 2.0, 1.0], 0.085, 10), 'paint'], [sbBar([x * 0.7, 2.0, 1.0], [x * 0.7, 1.0, 2.6], 0.085, 10), 'paint']); // loader arms
        P.push([sbBar([x * 0.62, 1.4, 0.2], [x * 0.62, 1.8, 1.55], 0.035, 6), 'chrome'], [sbBar([x * 0.7, 1.0, 2.6], [x * 0.7, 0.72, 2.8], 0.07, 8), 'trim']); // ram, fork mount
        P.push([sbBox(0.3, 0.05, 0.22, 0.02), 'trim', [x * 0.95, 1.42, 0.45]], [sbBox(0.3, 0.05, 0.22, 0.02), 'trim', [x * 0.95, 1.1, 0.45]]); // steps
        P.push([sbBox(0.16, 0.12, 0.08, 0.03), 'head', [x * 0.6, 2.98, 0.42]]); // work lights
      }
      P.push([sbBox(1.0, 0.82, 0.06, 0.06), 'chrome', [0, 1.12, 2.13]], [sbBox(0.86, 0.68, 0.06, 0.04), 'trim', [0, 1.12, 2.15]]);
      for (let i = 0; i < 5; i++) P.push([sbBox(0.8, 0.04, 0.03, 0.015), 'chrome', [0, 0.86 + i * 0.13, 2.19]]);
      P.push([sbBox(1.55, 0.16, 0.22, 0.05), 'trim', [0, 0.5, 1.45]]); // front axle
      for (let i = 0; i < 3; i++) P.push([sbBox(1.05, 0.13, 0.38, 0.04), i % 2 ? 'paint' : 'trim', [0, 0.52 + i * 0.15, 2.32]]); // weights
      P.push([sbBox(1.56, 0.5, 1.76, 0.1), 'paint', [0, 1.38, -0.6]]); // cab tub
      P.push([sbBox(1.95, 0.16, 2.05, 0.07), 'paint', [0, 3.04, -0.6]], [sbBox(1.8, 0.06, 1.9, 0.03), 'white', [0, 3.14, -0.6]]); // roof
      P.push([vCyl(0.1, 0.08, 14), 'trim', [0.6, 3.2, -1.25]], [new T.SphereGeometry(0.12, 14, 10, 0, PI * 2, 0, PI / 2), 'amber', [0.6, 3.23, -1.25]]); // beacon
      P.push([new T.BoxGeometry(1.5, 1.2, 0.04), 'tint', [0, 2.3, 0.3]], [new T.BoxGeometry(1.5, 1.2, 0.04), 'tint', [0, 2.3, -1.5]]);
      P.push([sbBar([0.34, 1.6, 1.3], [0.34, 3.0, 1.3], 0.075, 12), 'chrome'], [vCyl(0.09, 0.12, 12), 'trim', [0.34, 3.05, 1.3]], [sbBox(0.18, 0.02, 0.18, 0.01), 'trim', [0.34, 3.12, 1.3], [0.3, 0, 0]]); // exhaust + flap
      P.push([sbBar([-0.72, 0.72, 2.8], [0.72, 0.72, 2.8], 0.06, 8), 'chrome'], [sbBar([-0.7, 1.0, 2.6], [0.7, 1.0, 2.6], 0.07, 8), 'paint']);
      for (const x of [-0.45, 0, 0.45]) P.push([sbBar([x, 0.72, 2.8], [x, 0.8, 3.55], 0.04, 6), 'chrome'], [new T.ConeGeometry(0.04, 0.12, 6), 'chrome', [x, 0.8, 3.6], [PI / 2 - 0.1, 0, 0]]); // bale spikes
      P.push([sbBox(0.4, 0.2, 0.3, 0.05), 'trim', [0, 0.55, -1.65]]);
      vDriver(P, 0, 1.85, -0.78, { top: 'denim', arms: 'shirt', cap: 'tweed', flat: 1, legs: 'denim' }); // the farmer, flat cap and overalls
      return P;
    },
  },
  bike: {
    wheels: { f: VEH_TINY, r: VEH_TINY }, roof: { y: 1.14, z: -0.95 },
    parts() {
      const P = [], R = [0, 0.62, -0.95], BB = [0, 0.5, -0.15], S = [0, 1.33, -0.42], H1 = [0, 1.42, 0.62], H2 = [0, 1.12, 0.71], F = [0, 0.62, 0.95];
      P.push([sbBar(S, BB, 0.05), 'paint'], [sbBar(BB, H2, 0.062), 'paint'], [sbBar(S, H1, 0.05), 'paint'], [sbBar(H1, H2, 0.07), 'paint']);
      P.push([sbBar([0, 0.73, 0.15], [0, 0.85, 0.32], 0.066), 'white'], [sbBar([0, 1.36, 0.2], [0, 1.38, 0.32], 0.054), 'white']); // decal bands
      for (const x of [-0.07, 0.07]) {
        P.push([sbBar([x, BB[1], BB[2]], [x, R[1], R[2]], 0.028), 'paint'], [sbBar([x, S[1], S[2]], [x, R[1], R[2]], 0.028), 'paint']);
        P.push([sbBar([x, H2[1], H2[2]], [x, F[1], F[2]], 0.032), 'chrome']);
        P.push([sbBar([x * 2, 1.05, -0.6], [x * 2, 1.05, -1.25], 0.02), 'trim'], [sbBar([x * 2, 1.05, -1.25], [x * 2, R[1], R[2]], 0.02), 'trim']); // rack
      }
      P.push([new T.TorusGeometry(0.68, 0.045, 6, 22, 1.7), 'paint', [0, 0.62, -0.95], [0, PI / 2, 0]], [new T.TorusGeometry(0.68, 0.045, 6, 22, 1.5), 'paint', [0, 0.62, 0.95], [0, -PI / 2, 0]]); // mudguards
      P.push([sbBox(0.3, 0.03, 0.66, 0.01), 'trim', [0, 1.06, -0.92]]);
      P.push([sbBar(H1, [0, 1.62, 0.55], 0.035), 'trim'], [sbBar([-0.34, 1.62, 0.55], [0.34, 1.62, 0.55], 0.026), 'chrome']);
      for (const x of [-0.34, 0.34]) P.push([vCyl(0.036, 0.13, 8), 'rubber', [x * 0.95, 1.62, 0.55], ZR]);
      P.push([sbBar(S, [0, 1.5, -0.47], 0.026), 'chrome'], [sideBody(s => { s.moveTo(-0.2, 0); s.quadraticCurveTo(-0.22, 0.08, -0.1, 0.08); s.lineTo(0.18, 0.05); s.quadraticCurveTo(0.22, 0.02, 0.18, 0); s.lineTo(-0.2, 0); }, 0.18, 0.03), 'leather', [0, 1.5, -0.5]]); // saddle
      // a wicker basket on the bars, with a baguette and some flowers in it
      P.push([sbBox(0.44, 0.3, 0.36, 0.05), 'wicker', [0, 1.4, 0.96]], [sbBox(0.38, 0.04, 0.3, 0.01), 'leather', [0, 1.54, 0.96]]);
      for (const y of [1.3, 1.42]) P.push([sbBox(0.46, 0.025, 0.38, 0.01), 'leather', [0, y, 0.96]]);
      P.push([vCyl(0.055, 0.62, 10, 0.045), 'bread', [0.08, 1.62, 0.96], [0.5, 0, 0.35]]);
      for (const [x, z, c] of [[-0.1, 0.9, 'tail'], [-0.05, 1.04, 'glowY'], [-0.15, 1.0, 'white']]) P.push([sbBar([x, 1.5, z], [x - 0.03, 1.72, z + 0.02], 0.01, 4), 'alien'], [new T.SphereGeometry(0.045, 8, 6), c, [x - 0.03, 1.74, z + 0.02]]);
      P.push([sbBox(0.1, 0.06, 0.05, 0.02), 'head', [0, 1.3, 1.15]], [sbBox(0.12, 0.05, 0.04, 0.02), 'tail', [0, 1.02, -1.27]]);
      P.push([new T.CylinderGeometry(0.17, 0.17, 0.02, 22), 'chrome', [0.05, 0.5, -0.13], ZR], [sbBar([0.06, 0.5, -0.15], [0.06, 0.62, -0.95], 0.013, 4), 'trim']); // chain ring + chain
      P.push([vCyl(0.035, 0.2, 10), 'white', [0, 0.86, 0.12], [-0.85, 0, 0]], [vCyl(0.025, 0.03, 8), 'trim', [0, 0.95, 0.2], [-0.85, 0, 0]]); // bottle
      return P;
    },
  },
  horse: { wheels: { f: VEH_TINY, r: VEH_TINY }, roof: { y: 2.02, z: -0.98 }, parts() { return []; } },
  ufo: {
    wheels: { f: VEH_TINY, r: VEH_TINY }, roof: { y: 1.62, z: -1.15 },
    parts() {
      const P = [];
      const low = [[0.02, -0.04], [0.5, -0.02], [1.2, 0.15], [1.7, 0.4], [1.86, 0.52]].map(([r, y]) => new T.Vector2(r, y));
      const up = [[1.86, 0.54], [1.72, 0.62], [1.25, 0.76], [0.85, 0.84], [0.02, 0.86]].map(([r, y]) => new T.Vector2(r, y));
      P.push([new T.LatheGeometry(low, 48), 'silver'], [new T.LatheGeometry(up, 48), 'paint']);
      P.push([new T.TorusGeometry(1.85, 0.075, 8, 56), 'silver', [0, 0.53, 0], XR], [new T.TorusGeometry(1.3, 0.025, 6, 48), 'white', [0, 0.765, 0], XR], [new T.TorusGeometry(0.9, 0.02, 6, 40), 'silver', [0, 0.84, 0], XR]);
      P.push([new T.TorusGeometry(1.0, 0.03, 6, 40), 'trim', [0, 0.06, 0], XR], [new T.TorusGeometry(0.6, 0.05, 6, 32), 'silver', [0, 0.0, 0], XR]); // rings underneath
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; P.push([sbBox(0.03, 0.02, 0.32, 0.01), 'trim', [Math.sin(a) * 1.5, 0.71, Math.cos(a) * 1.5], [0.27, a, 0]]); } // panel seams
      for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI / 3; P.push([new T.SphereGeometry(0.16, 12, 8), 'panel', [Math.sin(a) * 1.05, 0.05, Math.cos(a) * 1.05], [0, 0, 0], [1, 0.5, 1]]); } // landing pods
      P.push([new T.SphereGeometry(0.76, 32, 14, 0, PI * 2, 0, PI / 2), 'dome', [0, 0.84, 0.05]], [new T.TorusGeometry(0.76, 0.04, 8, 40), 'silver', [0, 0.85, 0.05], XR]);
      P.push([vCyl(0.32, 0.26, 18, 0.26), 'panel', [0, 0.97, -0.08]]); // the seat
      // the pilot: a big head, big shiny eyes, two antennae, hands on the controls
      P.push([new T.SphereGeometry(0.23, 22, 16), 'alien', [0, 1.36, 0.05], [0, 0, 0], [1, 1.15, 0.95]], [sbBox(0.24, 0.3, 0.18, 0.08), 'alien', [0, 1.1, 0.02]], [sbBox(0.2, 0.08, 0.02, 0.02), 'trim', [0, 1.22, 0.2]]);
      for (const x of [-1, 1]) {
        P.push([new T.SphereGeometry(0.085, 14, 10), 'eye', [x * 0.095, 1.38, 0.24], [0, x * 0.45, x * 0.5], [1, 1.5, 0.55]], [new T.SphereGeometry(0.02, 6, 4), 'eyeW', [x * 0.08, 1.42, 0.285]]);
        P.push([sbBar([x * 0.07, 1.58, 0.05], [x * 0.17, 1.8, 0.02], 0.012, 4), 'alien'], [new T.SphereGeometry(0.04, 8, 6), x > 0 ? 'glowY' : 'glowR', [x * 0.17, 1.81, 0.02]]);
        P.push([sbBar([x * 0.14, 1.18, 0.05], [x * 0.12, 1.08, 0.36], 0.03, 6), 'alien'], [new T.SphereGeometry(0.04, 8, 6), 'alien', [x * 0.12, 1.08, 0.38]]); // arms
        P.push([vCyl(0.14, 0.34, 16, 0.08), 'trim', [x * 0.6, 0.62, -1.52], [-PI / 2 - 0.15, 0, 0]], [new T.CircleGeometry(0.12, 16), 'glowW', [x * 0.6, 0.58, -1.69], [0, PI, 0]]); // thrusters
        P.push([sideBody(s => { s.moveTo(-0.35, 0); s.lineTo(0.25, 0); s.lineTo(-0.15, 0.32); s.lineTo(-0.35, 0.3); s.lineTo(-0.35, 0); }, 0.05, 0.02), 'paint', [x * 0.95, 0.66, -1.05], [0, 0, x * -0.25]]); // tail fins
      }
      P.push([sbBox(0.5, 0.12, 0.2, 0.04), 'panel', [0, 1.0, 0.42], [-0.4, 0, 0]], [sbBox(0.08, 0.04, 0.03, 0.01), 'glowR', [-0.14, 1.06, 0.48], [-0.4, 0, 0]], [sbBox(0.08, 0.04, 0.03, 0.01), 'glowG', [0.0, 1.06, 0.48], [-0.4, 0, 0]], [sbBox(0.08, 0.04, 0.03, 0.01), 'glowY', [0.14, 1.06, 0.48], [-0.4, 0, 0]]); // control panel
      for (const x of [-0.45, 0.45]) P.push([sbBox(0.3, 0.07, 0.06, 0.03), 'head', [x, 0.5, 1.77], [0, x * 0.5, 0]]);
      return P;
    },
  },
});

// ----- moving parts for each vehicle (built on the styled model; animated in vehAnim) -----
const VEH_COATS = [[0x8a4b22, 0x3a2414], [0x5a3418, 0x1c120c], [0x2a221d, 0x14100d], [0xd4cfc6, 0x9a9590], [0xd9a95a, 0xf1e6cf]];
const vehDecalTex = new Map();
function vehDecal(color) {
  if (vehDecalTex.has(color)) return vehDecalTex.get(color);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d'), css = '#' + color.toString(16).padStart(6, '0');
  x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = css; x.fillRect(0, 196, 1024, 34); x.fillRect(0, 238, 1024, 10);
  x.beginPath(); x.moveTo(0, 196); x.lineTo(180, 196); x.lineTo(110, 60); x.lineTo(0, 60); x.fill(); // a swoosh at the front
  x.font = 'italic 900 112px "Barlow Condensed", "Arial Black", sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#1b1e23'; x.fillText('DOOZIE!', 210, 108);
  x.font = '700 44px "Barlow Condensed", Arial, sans-serif'; x.fillStyle = css; x.fillText('HAULAGE · NO JOB TOO BIG', 216, 168);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; vehDecalTex.set(color, t); return t;
}
function vehRig(info) {
  const type = info.type, root = new T.Group(), paint = info.model.children.find(m => m.material && m.material.color && m.material.clearcoat === 1 && m.material.emissiveIntensity === 0.08)?.material || sbPaint(info.color);
  const mats = { paint }, rig = { type, root };
  info.model.add(root);
  if (type === 'lorry') {
    const tr = new T.Group(); tr.position.set(0, 0, -0.6); root.add(tr); rig.trailer = tr;
    const TP = [
      [sbBox(2.44, 2.5, 6.3, 0.08), 'white', [0, 2.4, -3.55]], [sbBox(2.48, 0.18, 6.32, 0.05), 'paint', [0, 1.24, -3.55]],
      [sbBox(1.2, 0.3, 6.0, 0.06), 'trim', [0, 1.0, -3.5]], [sbBox(2.3, 0.22, 0.26, 0.06), 'trim', [0, 0.6, -6.62]],
      [sbBox(2.3, 2.32, 0.05, 0.03), 'silver', [0, 2.4, -6.7]], [sbBox(1.08, 2.2, 0.05, 0.03), 'white', [-0.56, 2.4, -6.73]], [sbBox(1.08, 2.2, 0.05, 0.03), 'white', [0.56, 2.4, -6.73]],
    ];
    for (const x of [-0.85, -0.3, 0.3, 0.85]) TP.push([sbBar([x, 1.35, -6.79], [x, 3.45, -6.79], 0.025, 6), 'chrome'], [sbBox(0.08, 0.1, 0.05, 0.02), 'trim', [x, 2.3, -6.8]]);
    for (const x of [-1, 1]) {
      TP.push([sbBox(0.08, 0.1, 6.34, 0.03), 'silver', [x * 1.22, 3.64, -3.55]], [sbBox(0.08, 0.08, 6.34, 0.03), 'silver', [x * 1.22, 1.36, -3.55]]); // rails
      for (const z of [-0.42, -6.68]) TP.push([sbBox(0.1, 2.5, 0.1, 0.03), 'silver', [x * 1.21, 2.4, z]]); // corner posts
      for (let i = 0; i < 5; i++) TP.push([sbBox(0.04, 0.08, 0.12, 0.02), 'amber', [x * 1.24, 3.5, -0.8 - i * 1.4]]); // marker lights
      TP.push([sbBox(0.05, 0.55, 2.9, 0.02), 'trim', [x * 1.14, 0.86, -3.05]]); // side skirts
      TP.push([sbBox(0.08, 0.72, 0.08, 0.02), 'trim', [x * 0.75, 0.6, -1.6]], [sbBox(0.2, 0.04, 0.24, 0.02), 'trim', [x * 0.75, 0.24, -1.6]]); // landing legs
      TP.push([sbBox(0.52, 0.1, 2.3, 0.04), 'trim', [x * 1.0, 1.14, -5.7]], [sbBox(0.45, 0.5, 0.04, 0.02), 'rubber', [x * 1.0, 0.55, -6.95]]);
      TP.push([sbBox(0.2, 0.14, 0.05, 0.03), 'tail', [x * 0.98, 0.62, -6.77]], [sbBox(0.16, 0.14, 0.05, 0.03), 'amber', [x * 0.74, 0.62, -6.77]], [sbBox(0.16, 0.14, 0.05, 0.03), 'tail', [x * 0.52, 0.62, -6.77]]);
    }
    vAdd(tr, TP, mats);
    const dm = new T.MeshStandardMaterial({ map: vehDecal(info.color), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const x of [-1, 1]) { const d = new T.Mesh(new T.PlaneGeometry(6.0, 1.55), dm); d.position.set(x * 1.222, 2.45, -3.55); d.rotation.y = x * PI / 2; tr.add(d); }
    rig.tw = [];
    const tw = r => { const P = []; for (const x of [-1, 1]) P.push([vCyl(r, 0.46, 24), 'rubber', [x, 0, 0], ZR], [vCyl(r * 0.64, 0.48, 22), 'silver', [x, 0, 0], ZR], [vCyl(r * 0.26, 0.52, 12), 'trim', [x, 0, 0], ZR], [vCyl(r * 0.1, 0.56, 8), 'chrome', [x, 0, 0], ZR]); return P; };
    for (const z of [-5.25, -6.2]) { const w = new T.Group(); w.position.set(0, 0.56, z); vAdd(w, tw(0.56)); tr.add(w); rig.tw.push(w); }
    rig.beacons = info.model.children.filter(m => m.material === VM.amber);
  } else if (type === 'tractor') {
    const bale = new T.Group(); bale.position.set(0, 1.05, 3.1); vAdd(bale, vBaleParts(0.78, 1.15)); bale.visible = false; root.add(bale); rig.bale = bale;
    rig.tw = []; rig.steer = [];
    for (const [x, z, r, w, front] of [[-1.03, -0.85, 0.98, 0.62, 0], [1.03, -0.85, 0.98, 0.62, 0], [-0.86, 1.45, 0.52, 0.38, 1], [0.86, 1.45, 0.52, 0.38, 1]]) {
      const hold = new T.Group(); hold.position.set(x, r, z); root.add(hold);
      const spin = vAdd(new T.Group(), vLugWheel(r, w, 'yellowRim', front ? 12 : 18)); hold.add(spin);
      rig.tw.push({ spin, r }); if (front) rig.steer.push(hold);
    }
  } else if (type === 'bike') {
    rig.wf = vAdd(new T.Group(), vWheelGeo(0.62, 0, 20, true)); rig.wf.position.set(0, 0.62, 0.95);
    rig.wr = vAdd(new T.Group(), vWheelGeo(0.62, 0, 20, true)); rig.wr.position.set(0, 0.62, -0.95);
    root.add(rig.wf, rig.wr);
    rig.crank = vAdd(new T.Group(), [[sbBar([0.13, 0, 0], [0.13, 0.18, 0], 0.022), 'chrome'], [sbBar([-0.13, 0, 0], [-0.13, -0.18, 0], 0.022), 'chrome'], [vCyl(0.03, 0.3, 8), 'chrome', [0, 0, 0], ZR],
      [sbBox(0.1, 0.03, 0.08, 0.01), 'trim', [0.18, 0.18, 0]], [sbBox(0.1, 0.03, 0.08, 0.01), 'trim', [-0.18, -0.18, 0]]]);
    rig.crank.position.set(0, 0.5, -0.15); root.add(rig.crank);
    rig.bell = vAdd(new T.Group(), [[new T.SphereGeometry(0.07, 14, 8, 0, PI * 2, 0, PI / 2), 'chrome'], [vCyl(0.02, 0.05, 6), 'trim', [0, -0.02, 0]]]);
    rig.bell.position.set(0.22, 1.66, 0.55); root.add(rig.bell);
    const r = vRider(paint, { hipY: 1.58, hipZ: -0.45, lean: 0.6 }); root.add(r.g); rig.rider = r;
    const arms = [], legs = [];
    for (let i = 0; i < 4; i++) { const m = new T.Mesh(vUnit(i % 2 ? 0.045 : 0.06), i % 2 ? VM.skin : paint); m.castShadow = true; root.add(m); arms.push(m); } // upper arm in the jersey, bare forearm
    for (let i = 0; i < 4; i++) { const m = new T.Mesh(vUnit(i % 2 ? 0.055 : 0.078), i % 2 ? VM.skin : VM.trim); m.castShadow = true; root.add(m); legs.push(m); }
    const shoes = [0, 1].map(() => { const m = new T.Mesh(sbBox(0.11, 0.08, 0.22, 0.035), VM.white); m.castShadow = true; root.add(m); return m; });
    const gloves = [0, 1].map(() => { const m = new T.Mesh(new T.SphereGeometry(0.055, 10, 8), VM.trim); root.add(m); return m; });
    Object.assign(rig, { arms, legs, shoes, gloves });
    vAnimBike({ item: null }, info, rig, { ph: 0.6, yaw: 0, t: 0 }, 0, 0, null, 0); // a pose for the car pictures
  } else if (type === 'horse') vHorseRig(info, rig, root, paint);
  else if (type === 'ufo') {
    const glow = new T.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
    const ring = new T.Mesh(new T.RingGeometry(0.62, 1.3, 48).rotateX(PI / 2), glow); ring.position.y = -0.05; root.add(ring); rig.glow = ring;
    const core = new T.Mesh(new T.CircleGeometry(0.5, 32).rotateX(PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false })); core.position.y = -0.045; root.add(core);
    const lights = new T.Group(); lights.position.y = 0.53; root.add(lights); rig.lights = lights;
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, m = new T.Mesh(new T.SphereGeometry(0.085, 10, 8), i % 3 === 0 ? VM.glowY : i % 3 === 1 ? VM.glowW : VM.glowG); m.position.set(Math.sin(a) * 1.85, 0, Math.cos(a) * 1.85); lights.add(m); }
    rig.beamGlow = new T.MeshBasicMaterial({ color: 0x8dff7a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const cone = new T.Mesh(new T.CylinderGeometry(0.6, 1.3, 1.2, 24, 1, true).translate(0, -0.6, 0), rig.beamGlow); root.add(cone);
    info.model.position.y += 0.85; // hovering from the start (car pictures too); vAnimUfo bobs it
  }
  return rig;
}
// a smooth tube through elliptical rings [y, z, half width, half depth] along a path in the car's side plane
function vLoft(rings, n = 16, sub = 4) {
  const cv = k => new T.CatmullRomCurve3(rings.map(r => new T.Vector3(r[k], r[k + 1], 0)), false, 'centripetal'), c = cv(0), m = (rings.length - 1) * sub, pos = [], idx = [];
  const lerpR = (t, k) => { const f = t * (rings.length - 1), i = Math.min(rings.length - 2, Math.floor(f)), u = f - i, s = u * u * (3 - 2 * u); return rings[i][k] + (rings[i + 1][k] - rings[i][k]) * s; };
  const p = new T.Vector3(), q = new T.Vector3();
  for (let i = 0; i <= m; i++) {
    const t = i / m; c.getPoint(t, p); c.getTangent(t, q); const L = Math.hypot(q.x, q.y) || 1, ty = q.x / L, tz = q.y / L, rx = lerpR(t, 2), ry = lerpR(t, 3);
    for (let j = 0; j < n; j++) { const a = j / n * PI * 2, s = Math.sin(a) * ry; pos.push(Math.cos(a) * rx, p.x + tz * s, p.y - ty * s); }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const [e, flip] of [[0, 1], [m, 0]]) { const k = pos.length / 3, r = rings[e ? rings.length - 1 : 0]; pos.push(0, r[0], r[1]); for (let j = 0; j < n; j++) { const a = e * n + j, b = e * n + (j + 1) % n; idx.push(...(flip ? [k, b, a] : [k, a, b])); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// the horse: a sculpted side outline pushed out and rounded (body, then neck + head), tapered legs, mane, bridle
function vHorseRig(info, rig, root, paint) {
  const hash = (info.color >>> 0) % 997, coat = VEH_COATS[hash % VEH_COATS.length];
  const cm = new T.MeshPhysicalMaterial({ color: coat[0], roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35 }), mm = new T.MeshStandardMaterial({ color: coat[1], roughness: 0.75 });
  const dark = new T.MeshStandardMaterial({ color: new T.Color(coat[0]).multiplyScalar(0.55), roughness: 0.6 });
  const hoof = new T.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.5, metalness: 0.1 });
  const hm = { paint, coat: cm, mane: mm, hoof, dark };
  const body = new T.Group(); root.add(body); rig.body = body;
  // smooth tubes swept through rings (vLoft): barrel, chest and rump in one piece, a crested neck that grows out of it
  vAdd(body, [
    [vLoft([[1.6, -1.16, 0.05, 0.07], [1.58, -1.1, 0.2, 0.24], [1.54, -0.92, 0.33, 0.38], [1.51, -0.62, 0.385, 0.425], [1.44, -0.2, 0.365, 0.385], [1.43, 0.15, 0.37, 0.405], [1.48, 0.5, 0.36, 0.44], [1.53, 0.78, 0.29, 0.4], [1.57, 0.95, 0.18, 0.28], [1.58, 1.03, 0.05, 0.08]]), 'coat'],
    [new T.CylinderGeometry(0.405, 0.405, 0.86, 24, 1, true, 1.99, 2.3), 'paint', [0, 1.43, -0.06], [PI / 2, 0, 0], [0.97, 1, 1.04]], [sbBox(0.8, 0.2, 0.28, 0.02), 'white', [0, 1.52, -0.3]], // saddle cloth + number patch
    [sideBody(s => { s.moveTo(-0.32, 0); s.quadraticCurveTo(-0.34, 0.14, -0.22, 0.14); s.quadraticCurveTo(0, 0.06, 0.2, 0.15); s.quadraticCurveTo(0.32, 0.12, 0.28, 0); s.lineTo(-0.32, 0); }, 0.55, 0.05), 'leather', [0, 1.84, -0.05]], // saddle
    [new T.TorusGeometry(0.4, 0.03, 6, 28), 'leather', [0, 1.43, 0.24], [0, 0, 0], [0.95, 1.05, 2]], // girth
    ...[-1, 1].flatMap(x => [[sbBar([x * 0.3, 1.84, 0.0], [x * 0.4, 1.32, 0.1], 0.012, 4), 'trim'], [new T.TorusGeometry(0.06, 0.012, 4, 12), 'chrome', [x * 0.4, 1.27, 0.1], [0, PI / 2, 0]]]), // stirrups
  ], hm);
  const neck = new T.Group(); neck.position.set(0, 1.58, 0.82); body.add(neck); rig.neck = neck;
  const NP = [
    [vLoft([[-0.22, -0.26, 0.16, 0.3], [0.02, -0.08, 0.17, 0.33], [0.3, 0.13, 0.145, 0.27], [0.6, 0.32, 0.12, 0.215], [0.86, 0.46, 0.11, 0.175], [1.0, 0.54, 0.09, 0.12], [1.05, 0.57, 0.03, 0.04]]), 'coat'], // neck
    [vLoft([[1.04, 0.4, 0.05, 0.06], [1.03, 0.46, 0.105, 0.13], [0.96, 0.58, 0.132, 0.178], [0.85, 0.74, 0.118, 0.16], [0.71, 0.91, 0.088, 0.115], [0.6, 1.04, 0.082, 0.098], [0.53, 1.12, 0.075, 0.08], [0.5, 1.155, 0.03, 0.03]]), 'coat'], // head
    [vLoft([[0.635, 1.0, 0.087, 0.103], [0.57, 1.075, 0.086, 0.094], [0.52, 1.135, 0.07, 0.07], [0.495, 1.165, 0.02, 0.02]]), 'dark'], // muzzle
    [vLoft([[1.035, 0.74, 0.02, 0.02], [0.95, 0.86, 0.035, 0.03], [0.82, 1.0, 0.03, 0.03], [0.74, 1.08, 0.01, 0.01]]), 'white'], // blaze down the face
    [new T.TorusGeometry(0.105, 0.016, 6, 20), 'paint', [0, 0.69, 0.94], [0.9, 0, 0], [0.95, 1.2, 1.3]], [new T.TorusGeometry(0.14, 0.016, 6, 20), 'paint', [0, 0.97, 0.56], [0.75, 0, 0], [0.98, 1.3, 1.3]], // bridle in the team colour
    [vLoft([[1.17, 0.46, 0.05, 0.03], [1.16, 0.6, 0.06, 0.035], [1.06, 0.74, 0.035, 0.03], [0.99, 0.8, 0.008, 0.008]]), 'mane'], // forelock
    [vLoft([[0.18, -0.34, 0.03, 0.05], [0.42, -0.12, 0.045, 0.1], [0.7, 0.14, 0.05, 0.12], [0.95, 0.32, 0.05, 0.1], [1.14, 0.46, 0.035, 0.05]]), 'mane'], // crest of the mane
  ];
  for (let i = 0; i < 9; i++) { const u = i / 8, y = 0.26 + u * 0.82, z = -0.24 + u * 0.66; NP.push([new T.ConeGeometry(0.075, 0.34, 8), 'mane', [0.13 + 0.03 * (i % 2), y - 0.12, z + 0.03], [0.25, 0, PI + 0.32], [0.55, 1, 1.15]]); } // locks falling to one side
  for (const x of [-1, 1]) {
    NP.push([new T.ConeGeometry(0.055, 0.2, 10), 'coat', [x * 0.085, 1.2, 0.47], [-0.25, 0, x * -0.22], [1, 1, 0.7]], [new T.ConeGeometry(0.03, 0.12, 6), 'dark', [x * 0.085, 1.19, 0.495], [-0.25, 0, x * -0.22], [1, 1, 0.5]]);
    NP.push([new T.SphereGeometry(0.046, 12, 10), 'eyeW', [x * 0.108, 0.95, 0.68]], [new T.SphereGeometry(0.036, 10, 8), 'eye', [x * 0.128, 0.95, 0.69]]);
    NP.push([sbBar([x * 0.09, 0.66, 0.95], [x * 0.22, 0.72, -0.1], 0.012, 4), 'leather']); // reins, back to the jockey's hands
    NP.push([new T.SphereGeometry(0.02, 6, 4), 'trim', [x * 0.05, 0.545, 1.145]]); // nostrils
  }
  vAdd(neck, NP, hm);
  const tail = new T.Group(); tail.position.set(0, 1.7, -1.06); body.add(tail); rig.tail = tail;
  vAdd(tail, [[vLoft([[0, 0.04, 0.05, 0.05], [0.0, -0.12, 0.07, 0.07], [-0.14, -0.28, 0.1, 0.09], [-0.45, -0.4, 0.125, 0.1], [-0.8, -0.44, 0.1, 0.08], [-1.02, -0.42, 0.05, 0.04], [-1.12, -0.4, 0.01, 0.01]]), 'mane']], hm);
  rig.legs = [];
  for (const [x, z, y, hind] of [[-0.2, 0.7, 1.22, 0], [0.2, 0.7, 1.22, 0], [-0.22, -0.78, 1.32, 1], [0.22, -0.78, 1.32, 1]]) {
    const up = new T.Group(); up.position.set(x, y, z); body.add(up);
    vAdd(up, [[vLoft(hind ? [[0.3, 0.02, 0.04, 0.08], [0.2, 0.02, 0.13, 0.24], [0.0, 0.0, 0.145, 0.25], [-0.2, -0.03, 0.115, 0.17], [-0.42, -0.05, 0.075, 0.095], [-0.56, -0.02, 0.066, 0.082], [-0.62, 0, 0.03, 0.04]] : [[0.24, 0, 0.04, 0.08], [0.12, 0, 0.115, 0.18], [-0.08, 0, 0.115, 0.165], [-0.3, 0, 0.082, 0.1], [-0.5, 0, 0.066, 0.076], [-0.6, 0, 0.03, 0.035]]), 'coat']], hm);
    const lo = new T.Group(); lo.position.set(0, -0.56, 0); up.add(lo);
    vAdd(lo, [[vLoft([[0.07, 0, 0.03, 0.03], [0.0, 0, 0.068, 0.078], [-0.12, -0.01, 0.05, 0.056], [-0.34, -0.01, 0.043, 0.05], [-0.4, 0, 0.05, 0.058]]), 'coat'], [vLoft([[-0.36, 0, 0.046, 0.053], [-0.46, 0, 0.06, 0.068], [-0.55, 0.03, 0.056, 0.064], [-0.6, 0.05, 0.05, 0.06]]), 'white'], [new T.CylinderGeometry(0.066, 0.095, 0.12, 14), 'hoof', [0, -0.605, 0.055], [-0.12, 0, 0], [1, 1, 1.15]]], hm); // fetlock, sock, hoof
    rig.legs.push({ up, lo, hind });
  }
  rig.hoof = hoof;
  const r = vRider(paint, { hipY: 2.02, hipZ: -0.1, lean: 0.85, jockey: true }); body.add(r.g); rig.rider = r;
  vAdd(body, [...[-1, 1].flatMap(x => [[sbBar([x * 0.2, 2.02, -0.1], [x * 0.32, 1.76, 0.2], 0.075, 8), 'white'], [sbBar([x * 0.32, 1.76, 0.2], [x * 0.34, 1.38, 0.1], 0.06, 8), 'boot'], [sbBox(0.1, 0.08, 0.22, 0.03), 'boot', [x * 0.35, 1.3, 0.14]],
    [sbBar([x * 0.18, 2.42, 0.45], [x * 0.14, 2.2, 0.82], 0.048, 8), 'paint'], [new T.SphereGeometry(0.05, 8, 6), 'white', [x * 0.14, 2.18, 0.86]]])], { paint }); // white breeches, boots in short stirrups, arms to the reins
}

function vBaleParts(r, w) {
  const P = [[vCyl(r, w, 26), 'hay', [0, 0, 0], ZR]];
  for (const x of [-1, 1]) for (const k of [0.3, 0.55, 0.8]) P.push([new T.TorusGeometry(r * k, 0.025, 4, 24), 'hayDark', [x * (w / 2 + 0.005), 0, 0], [0, PI / 2, 0]]);
  for (let i = 0; i < 3; i++) P.push([new T.TorusGeometry(r + 0.01, 0.018, 4, 28), 'hayDark', [(i - 1) * w * 0.3, 0, 0], [0, PI / 2, 0]]); // twine
  return P;
}
const _vFit = styledFit;
styledFit = function (g) {
  _vFit(g);
  const info = g.userData.styled; if (!info || !info.model || info.rig || !VEH[info.type]) return;
  info.rig = vehRig(info);
};
// rebuild the roof-mount table now that there are more types (38-styled-cars.js keeps the old values for "styled off")
for (const t in VEH) { _sbMountY[t] = STYLED[t].roof.y; _sbMountZ[t] = STYLED[t].roof.z; }
styledMounts();

// ----- signature weapons: road pickup and on-car looks -----
WEAPON_MODEL.hay = g => { vAdd(g, vBaleParts(0.55, 0.8)).children.forEach(m => { m.position.y += 0.55; }); };
WEAPON_MODEL.bell = g => {
  const s = new T.Group(); g.add(s); g.userData.spinY = s;
  vAdd(s, [[new T.SphereGeometry(0.5, 24, 12, 0, PI * 2, 0, PI / 2), 'gold', [0, 0.35, 0]], [vCyl(0.5, 0.1, 24), 'gold', [0, 0.35, 0]], [vCyl(0.08, 0.35, 10), 'chrome', [0, 0.17, 0]], [sbBox(0.35, 0.12, 0.12, 0.04), 'trim', [0.35, 0.6, 0]]]);
};
WEAPON_MODEL.kick = g => {
  const s = new T.Group(); s.position.y = 0.7; g.add(s); g.userData.spinY = s;
  vAdd(s, [[new T.TorusGeometry(0.45, 0.11, 10, 28, PI * 1.5), 'gold', [0, 0, 0], [0, 0, -PI * 0.25]], ...[0, 1, 2, 3, 4, 5].map(i => { const a = -PI * 0.25 + (i + 0.5) / 6 * PI * 1.5; return [new T.SphereGeometry(0.05, 6, 4), 'trim', [Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.1]]; })]);
};
WEAPON_MODEL.beam = g => {
  const s = new T.Group(); s.position.y = 0.55; g.add(s); g.userData.spinY = s;
  vAdd(s, [[new T.LatheGeometry([[0.02, -0.12], [0.6, 0], [0.75, 0.06], [0.4, 0.16], [0.02, 0.18]].map(([r, y]) => new T.Vector2(r, y)), 28), 'silver'], [new T.SphereGeometry(0.28, 16, 8, 0, PI * 2, 0, PI / 2), 'glowY', [0, 0.16, 0]]]);
  const b = new T.Mesh(new T.CylinderGeometry(0.15, 0.6, 0.9, 20, 1, true), new T.MeshBasicMaterial({ color: 0x8dff7a, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); b.position.y = -0.55; s.add(b);
};
WEAPON_MODEL.jack = g => {
  vAdd(g, [[sbBox(0.7, 0.18, 0.5, 0.06), 'trim', [0, 0.09, 0]], ...[-0.18, 0.18].flatMap(x => [[vCyl(0.1, 1.1, 16, 0.26), 'gold', [x, 0.42, 0.1], [-PI / 2, 0, 0]], [new T.CircleGeometry(0.24, 16), 'trim', [x, 0.42, 0.66]]])]);
};

// ----- where the moving parts go, every frame (TV and joined laptops: worked out from the car's motion) -----
const _vP = new T.Vector3(), _vQ = new T.Vector3(), _vK = new T.Vector3(), _vE = new T.Vector3();
function vehAnim(dt) {
  dt = Math.min(0.1, dt || 0);
  for (const c of cars) {
    const g = c.mesh && c.mesh.group, info = g && g.userData.styled, rig = info && info.rig;
    if (!rig || !g.visible || rig.type !== c.type || !info.model.visible) continue;
    const A = c._va || (c._va = { h: g.rotation.y, yaw: 0, ph: 0, t: 0 }), m = c._vm;
    const sp = Math.hypot(c.vel.x, c.vel.y), fw = c.vel.x * Math.sin(g.rotation.y) + c.vel.y * Math.cos(g.rotation.y);
    const yawRate = dt > 0 ? wrapAng(g.rotation.y - A.h) / dt : 0; A.h = g.rotation.y; A.yaw += (yawRate - A.yaw) * Math.min(1, dt * 8); A.t += dt;
    if (m) m.t += dt;
    const move = m && m.t < 2 ? m : null;
    if (rig.type === 'lorry') vAnimLorry(c, g, rig, A, fw, move, dt);
    else if (rig.type === 'tractor') vAnimTractor(c, rig, A, fw, dt);
    else if (rig.type === 'bike') vAnimBike(c, info, rig, A, fw, sp, move, dt);
    else if (rig.type === 'horse') vAnimHorse(c, info, rig, A, fw, sp, move, dt);
    else if (rig.type === 'ufo') vAnimUfo(c, info, rig, A, sp, move, dt);
  }
}
const JACK = { up: 0.22, hold: 0.45, down: 1.1, ang: 1.25 };
function jackOffset(move) {
  if (!move || move.move !== 'jack') return 0;
  const t = move.t, e = t < JACK.up ? Math.sin(t / JACK.up * PI / 2) : t < JACK.hold ? 1 : t < JACK.down ? 0.5 + 0.5 * Math.cos((t - JACK.hold) / (JACK.down - JACK.hold) * PI) : 0;
  return (move.a || 1) * JACK.ang * e;
}
// the trailer: its axles are dragged along behind the hitch (the way a real one follows), never more than ~75° round
function vAnimLorry(c, g, rig, A, fw, move, dt) {
  const h = g.rotation.y, L = 5.7, hx = g.position.x - Math.sin(h) * 0.6, hz = g.position.z - Math.cos(h) * 0.6;
  if (!A.tr || Math.hypot(A.tr.x - hx, A.tr.z - hz) > L * 2) A.tr = { x: hx - Math.sin(h) * L, z: hz - Math.cos(h) * L };
  let dx = A.tr.x - hx, dz = A.tr.z - hz, d = Math.hypot(dx, dz) || 1;
  A.tr.x = hx + dx / d * L; A.tr.z = hz + dz / d * L;
  let rel = wrapAng(Math.atan2(hx - A.tr.x, hz - A.tr.z) - h);
  const lim = 1.3; if (Math.abs(rel) > lim) { rel = Math.sign(rel) * lim; A.tr.x = hx - Math.sin(h + rel) * L; A.tr.z = hz - Math.cos(h + rel) * L; }
  A.rel = rel; A.jack = jackOffset(move);
  rig.trailer.rotation.y = rel + A.jack;
  rig.trailer.rotation.z = -A.jack * 0.08; // it leans as it whips round
  for (const w of rig.tw) w.rotation.x += fw * dt / 0.55;
  // exhaust smoke from the two stacks, drifting off behind; a darker puff when it pulls away
  if (c.alive && !c.falling && Math.random() < dt * (5 + Math.min(10, Math.abs(fw) * 0.3))) {
    const sx = Math.sin(h), sz = Math.cos(h), side = Math.random() < 0.5 ? -1.1 : 1.1;
    const x = g.position.x + sz * side + sx * 0.66, z = g.position.z - sx * side + sz * 0.66;
    const dark = A.lastFw != null && fw - A.lastFw > 0.08 ? 0x3a3a3a : 0x8a8a8a;
    burst(x, g.position.y + 4.3, z, dark, 2, 1.2, 2.5, 1.1);
  }
  A.lastFw = fw;
  const blink = c.item === 'jack' && c.alive && Math.sin(A.t * 14) > 0;
  for (const b of rig.beacons) b.visible = c.item !== 'jack' || blink;
}
function vAnimTractor(c, rig, A, fw, dt) {
  rig.bale.visible = c.item === 'hay' && c.alive;
  for (const t of rig.tw) t.spin.rotation.x += fw * dt / t.r;
  const st = Math.max(-0.45, Math.min(0.45, A.yaw * 0.25)); // front wheels steer into the bend
  for (const h of rig.steer) h.rotation.y += (st - h.rotation.y) * Math.min(1, dt * 10);
}
function vAnimBike(c, info, rig, A, fw, sp, move, dt) {
  const turbo = move && move.move === 'bell' && move.t < TUNING.vehicles.bellTime;
  rig.wf.rotation.x += fw * dt / 0.62; rig.wr.rotation.x += fw * dt / 0.62;
  A.ph += (fw * dt / 0.62) * (turbo ? 1.7 : 0.75); // a low gear, and frantic in a bell boost
  rig.crank.rotation.x = A.ph;
  // lean into the bend; the whole bike tips round its tyres
  const lean = Math.max(-0.55, Math.min(0.55, A.yaw * Math.min(1, sp / 12) * 0.45));
  info.model.rotation.z += (lean - info.model.rotation.z) * Math.min(1, dt * 8);
  rig.bell.scale.setScalar(c.item === 'bell' ? 2.2 + 0.2 * Math.sin(A.t * 10) : 1);
  rig.bell.children.forEach(o => { o.userData.m0 = o.userData.m0 || o.material; o.material = c.item === 'bell' ? VM.gold : o.userData.m0; });
  // rider: bob with the pedals, legs on the cranks (two-bone, knees forward)
  const bob = turbo ? 0.06 * Math.sin(A.ph * 2) : 0.015 * Math.sin(A.ph * 2);
  rig.rider.torso.position.y = 1.58 + bob; rig.rider.torso.rotation.z = turbo ? 0.12 * Math.sin(A.ph) : 0;
  rig.rider.torso.rotation.x = turbo ? 0.85 : 0.6;
  const tq = rig.rider.torso;
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1, a = A.ph + (s ? PI : 0);
    const hip = _vP.set(side * 0.12, tq.position.y + 0.02, tq.position.z + 0.02);
    const pedal = _vQ.set(side * 0.16, 0.5 + Math.sin(a) * 0.18, -0.15 + Math.cos(a) * 0.18);
    const knee = vKnee(hip, pedal, 0.56, 0.54, _vK);
    vSeg(rig.legs[s * 2], hip, knee); vSeg(rig.legs[s * 2 + 1], knee, pedal);
    rig.shoes[s].position.set(pedal.x, pedal.y - 0.02, pedal.z + 0.04);
    // arms from the shoulders to the grips
    const sh = _vB.set(0, 0.52, 0.02); sh.applyEuler(tq.rotation).add(tq.position); sh.x = side * 0.22;
    const grip = _vK.set(side * 0.31, 1.62, 0.55);
    const el = _vE.copy(sh).add(grip).multiplyScalar(0.5); el.x += side * 0.08; el.y -= 0.07; // elbows out and a little down
    vSeg(rig.arms[s * 2], sh, el); vSeg(rig.arms[s * 2 + 1], el, grip);
    rig.gloves[s].position.copy(grip);
  }
}
// where a knee goes between hip and foot, bending forward (+z)
function vKnee(h, f, a, b, out) {
  const dx = f.z - h.z, dy = f.y - h.y; let d = Math.hypot(dx, dy); d = Math.min(d, a + b - 0.01);
  const base = Math.atan2(dy, dx), al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const k1 = base + al, k2 = base - al, z1 = Math.cos(k1), z2 = Math.cos(k2), k = z1 > z2 ? k1 : k2;
  return out.set((h.x + f.x) / 2, h.y + Math.sin(k) * a, h.z + Math.cos(k) * a);
}
function vAnimHorse(c, info, rig, A, fw, sp, move, dt) {
  const run = Math.min(1, Math.abs(fw) / 12);
  const sv = Math.abs(fw); A.ph += Math.min(sv / 3.4, 1.0 + sv * 0.035) * dt * PI * 2; // a rolling canter: strides lengthen with speed, never more than ~2.2 a second
  const kick = move && move.move === 'kick' ? move.t : -1, kk = kick >= 0 && kick < 0.75 ? Math.sin(kick / 0.75 * PI) : 0;
  const OFF = [0, 0.55, 3.2, 3.75];
  rig.legs.forEach((l, i) => {
    const p = A.ph + OFF[i];
    let up = 0.5 * run * Math.sin(p), lo = l.hind ? -0.75 * run * Math.max(0, Math.sin(p + 1.2)) : 0.9 * run * Math.max(0, Math.sin(p - 1.3));
    if (l.hind && kk) { up = up * (1 - kk) + 1.45 * kk; lo = lo * (1 - kk) - 0.2 * kk; } // both hind legs straight out behind
    if (!l.hind && kk) { up *= 1 - kk; lo = lo * (1 - kk) + 0.5 * kk; }
    l.up.rotation.x = up; l.lo.rotation.x = lo;
  });
  // the body rocks with the gallop, dives nose-down for a kick
  rig.body.position.y = 0.07 * run * Math.sin(A.ph * 2) + 0.3 * kk; rig.body.rotation.x = 0.05 * run * Math.sin(A.ph) + 0.35 * kk;
  rig.body.position.z = -0.25 * kk;
  rig.neck.rotation.x = 0.12 * run * Math.sin(A.ph + 0.8) - 0.2 * kk;
  rig.tail.rotation.x = -0.5 * run + 0.15 * Math.sin(A.t * 3); rig.tail.rotation.z = 0.25 * Math.sin(A.t * 2.2);
  rig.rider.torso.position.y = 2.02 - 0.05 * run * Math.sin(A.ph * 2);
  const lean = Math.max(-0.35, Math.min(0.35, A.yaw * Math.min(1, sp / 12) * 0.3));
  info.model.rotation.z += (lean - info.model.rotation.z) * Math.min(1, dt * 6);
  const gold = c.item === 'kick' && c.alive;
  rig.hoof.color.setHex(gold ? 0xffc83a : 0x2a2420); rig.hoof.emissive.setHex(gold ? 0x8a5a00 : 0); rig.hoof.metalness = gold ? 0.8 : 0.1;
  // hoof beats (host only: they reach laptops as sounds)
  if (!netClient && state === 'race' && Math.abs(fw) > 3) { const beat = Math.floor(A.ph / (PI * 2)); if (beat !== A.beat) { A.beat = beat; sfx('veh.hoof', c, 0.35 + 0.4 * run); } }
}
function vAnimUfo(c, info, rig, A, sp, move, dt) {
  const pivot = c.mesh.group.userData.body.userData.pivot;
  info.model.position.y = -pivot + 0.85 + 0.12 * Math.sin(A.t * 2.6 + c.i);
  info.model.rotation.z = Math.max(-0.4, Math.min(0.4, A.yaw * Math.min(1, sp / 12) * 0.28)); // banks into bends
  rig.lights.rotation.y += dt * (1.5 + sp * 0.12);
  const beaming = move && move.move === 'beam' && move.t < TUNING.vehicles.beamTime + 0.3, held = c.item === 'beam' && c.alive;
  rig.beamGlow.opacity = beaming ? 0.7 : held ? 0.25 + 0.2 * Math.sin(A.t * 8) : 0;
  rig.glow.material.opacity = 0.4 + 0.15 * Math.sin(A.t * 5);
}

// ----- the moves (host does the hitting; vehMove plays the looks on every screen) -----
function vehMove(i, move, a) { const c = cars[i]; if (c) c._vm = { move, t: 0, a }; }
vehMove = netWrap('veh', vehMove);
const _vOnSnap = onSnap;
onSnap = function (m) {
  for (const [name, a] of (m && m.ev) || []) if (name === 'veh') { try { vehMove(+a[0], String(a[1]), +a[2] || 0); } catch (e) {} }
  return _vOnSnap.apply(this, arguments);
};
const vShots = [];
function vNetMesh(r) {
  if (r === 'bale') { const g = new T.Group(); vAdd(g, vBaleParts(0.85, 1.25)); g.rotation.order = 'YXZ'; return g; }
  if (r === 'ring') { const m = new T.Mesh(new T.TorusGeometry(1, 0.08, 6, 40), new T.MeshBasicMaterial({ color: 0xfff176, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); return m; }
  if (r === 'wave') { const m = new T.Mesh(new T.TorusGeometry(1, 0.3, 8, 48, Math.PI * 1.1).rotateZ(-0.05 * Math.PI), new T.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); return m; }
  if (r === 'beam') { const m = new T.Mesh(new T.CylinderGeometry(1.4, 2.6, 16, 28, 1, true).translate(0, 8, 0), new T.MeshBasicMaterial({ color: 0x8dff7a, transparent: true, opacity: 0.38, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); return m; }
  return new T.Object3D();
}
const _vNetObj = makeNetObj;
makeNetObj = function (r) { const [kind, a] = String(r).split(':'); if (kind === 'veh') return vNetMesh(a); return _vNetObj.apply(this, arguments); };
function vSpawn(kind, x, y, z) { const m = netMark(vNetMesh(kind), 'veh:' + kind); m.position.set(x, y, z); scene.add(m); return m; }
function vLeft(car) { return { x: Math.cos(car.h), z: -Math.sin(car.h) }; }

function vehUse(car, id) {
  const f = fwd(car), V = TUNING.vehicles, cy = carY(car);
  if (id === 'jack') {
    // SUPER AIR HORN: a huge BRRRR, and a shock wave rolls down the road ahead throwing everyone aside
    vehMove(car.i, 'horn', 1);
    sfx('veh.airhorn', car, 1);
    const left = vLeft(car), R = V.hornRange;
    for (let k = 0; k < 4; k++) { const m = vSpawn('wave', car.pos.x + f.x * 4, cy + 1.2, car.pos.z + f.z * 4); m.rotation.y = car.h; vShots.push({ kind: 'wave', m, owner: car, t: -k * 0.1, life: 0.9, dx: f.x, dz: f.z, y: cy }); }
    for (const x of [-1.1, 1.1]) burst(car.pos.x + left.x * x + f.x * 0.66, cy + 4.2, car.pos.z + left.z * x + f.z * 0.66, 0x555555, 10, 4, 6, 0.7); // the stacks belch smoke
    for (let k = 1; k <= 6; k++) burst(car.pos.x + f.x * k * 6, cy + 0.4, car.pos.z + f.z * k * 6, 0xd8cfc0, 6, 9, 3, 0.6); // dust whipped off the road
    let hit = 0;
    for (const o of aliveOthers(car)) {
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz), along = dx * f.x + dz * f.z;
      if (d > R || along < 1 || along / (d || 1) < 0.5 || !sameLevel(o, cy, 4) || shielded(o)) continue;
      const lat = dx * left.x + dz * left.z, sd = Math.abs(lat) < 0.4 ? (o.i % 2 ? 1 : -1) : Math.sign(lat), k = Math.max(0.45, 1 - d / (R * 1.2));
      shove(o, left.x * sd * 0.8 + f.x * 0.6, left.z * sd * 0.8 + f.z * 0.6, V.hornPower * k, 9 * k, 0.9);
      burst(o.pos.x, carY(o) + 1, o.pos.z, 0xffffff, 10, 7, 4, 0.35); rumble(o, 0.8, 1, 500); hit++;
    }
    rumble(car, 0.7, 0.9, 700);
    if (typeof camShake !== 'undefined') camShake = Math.max(camShake, TUNING.weapons.shake * (hit ? 1 : 0.6));
  } else if (id === 'hay') {
    const s = Math.max(0, car.vel.x * f.x + car.vel.y * f.z) + V.haySpeed;
    const x = car.pos.x + f.x * 3.2, z = car.pos.z + f.z * 3.2;
    const m = vSpawn('bale', x, cy + 1, z);
    vShots.push({ kind: 'bale', m, owner: car, x, z, dx: f.x, dz: f.z, s, idx: car.idx, t: 0, life: 4, r: 0.85, roll: 0, y: cy + 1, vy: 3 });
    sfx('veh.bale', car, 1);
  } else if (id === 'bell') {
    car._turboT = V.bellTime; car.vel.x += f.x * 10; car.vel.y += f.z * 10;
    if (!car.air) { car.vy = Math.max(car.vy || 0, 6); car.y = Math.max(car.y || 0, 0.06); } // a little bunny hop
    vehMove(car.i, 'bell', 1);
    sfx('veh.bell', car, 1);
    for (let k = 0; k < 3; k++) { const m = vSpawn('ring', car.pos.x + f.x * 3, cy + 1.6, car.pos.z + f.z * 3); m.rotation.y = car.h; vShots.push({ kind: 'ring', m, owner: car, t: -k * 0.12, life: 0.7, dx: f.x, dz: f.z }); }
    const left = vLeft(car);
    for (const o of aliveOthers(car)) {
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz), along = dx * f.x + dz * f.z;
      if (d < 20 && along > 0 && along / (d || 1) > 0.55 && sameLevel(o, cy)) { const lat = dx * left.x + dz * left.z, sd = lat >= 0 ? 1 : -1; shove(o, left.x * sd * 0.85 + f.x * 0.5, left.z * sd * 0.85 + f.z * 0.5, 24 * (1 - d / 26), 3, 0.25); }
    }
  } else if (id === 'kick') {
    vehMove(car.i, 'kick', 1);
    sfx('veh.neigh', car, 1);
    setTimeout(() => sfx('veh.kick', car, 1), 180);
    burst(car.pos.x - f.x * 2.5, cy + 0.4, car.pos.z - f.z * 2.5, 0xc8b08a, 16, 6, 3, 0.6);
    // a dust shock fans out behind, so you see the kick land even when it misses
    for (let k = 0; k < 7; k++) { const a2 = car.h + PI + (k - 3) * 0.22; burst(car.pos.x + Math.sin(a2) * 4, cy + 0.3, car.pos.z + Math.cos(a2) * 4, 0xd8c39a, 4, 7, 3, 0.7); }
    let hit = 0; const R = V.kickRange;
    for (const o of aliveOthers(car)) {
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz), along = (dx * f.x + dz * f.z) / (d || 1);
      if (!sameLevel(o, cy, 3) || shielded(o)) continue;
      if ((d < R && along < -0.25) || d < 5.5) {
        const k = Math.max(0.35, 1 - d / (R * 1.3)), ux = dx / (d || 1), uz = dz / (d || 1);
        shove(o, ux * 0.8 - f.x * 0.4, uz * 0.8 - f.z * 0.4, V.kickPower * k, 8, 0.8);
        o.vel.x *= 0.45; o.vel.y *= 0.45; // the kick stops them in their tracks
        burst(o.pos.x, carY(o) + 1.2, o.pos.z, 0xffffff, 12, 7, 4, 0.35); rumble(o, 0.7, 1, 400); hit++;
      }
    }
    car.vel.x += f.x * V.kickLunge; car.vel.y += f.z * V.kickLunge; // and the horse bounds forward off the kick
    if (hit && typeof camShake !== 'undefined') camShake = Math.max(camShake, TUNING.weapons.shake * 0.6);
  } else if (id === 'beam') {
    const tgt = rivalInCone(car, 1, 55, 0.6) || aliveOthers(car).filter(o => o.prog > car.prog && o.prog - car.prog < 60 / SPACING).sort((a, b) => a.prog - b.prog)[0] || null;
    vehMove(car.i, 'beam', 1);
    sfx('veh.beam', car, 1);
    if (tgt && !shielded(tgt)) {
      const m = vSpawn('beam', tgt.pos.x, tgt.gy || 0, tgt.pos.z);
      vShots.push({ kind: 'beam', m, owner: car, tgt, t: 0, life: V.beamTime });
      rumble(tgt, 0.5, 0.9, 600);
      toast(`🛸 ${tgt.color ? `<b style="color:${tgt.color.css}">${tgt.color.name}</b>` : 'Someone'} got abducted!`);
    } else burst(car.pos.x + f.x * 6, cy + 0.5, car.pos.z + f.z * 6, 0x8dff7a, 14, 5, 4, 0.5);
  }
}
const _vUse = useItem;
useItem = function (car, opts) {
  if (!car || !VEH_ITEMS[car.item] || !settings.weapons) return _vUse.apply(this, arguments);
  vehUse(car, car.item);
  car.ammo--; if (car.ammo <= 0) car.item = null;
  phoneItem(car);
};

// ----- host, each tick of a race -----
// the horse is happiest off the tarmac: on grass, sand or verge it outruns the cars on the road
function vHorseGround(car, V, dt) {
  const F = TUNING.feel, P0 = P[car.idx], n = NRM[car.idx];
  if (!P0 || !n) return;
  const off = Math.abs((car.pos.x - P0.x) * n.x + (car.pos.z - P0.z) * n.z) > ROAD_W;
  const st = (car.stats && car.stats.top) || 1;
  // multiply onto whatever the weapons code left (flamethrower etc.), never onto our own last value:
  // with weapons off nothing resets jetMul each frame, and it used to snowball (Quentin: "double the distance")
  const base = car._hSet != null && car.jetMul === car._hSet ? car._hBase : (car.jetMul || 1);
  car._hBase = base; car.jetMul = car._hSet = base * (off ? F.topSpeed * V.horseOff / F.vergeTop : V.horseRoad / st);
  car._hOff = off;
  if (off && !car.air && Math.random() < dt * 14 * Math.min(1, Math.hypot(car.vel.x, car.vel.y) / 20)) burst(car.pos.x - Math.sin(car.h) * 1.4, carY(car) + 0.2, car.pos.z - Math.cos(car.h) * 1.4, 0xcbb48a, 2, 3, 1.5, 0.5); // kicked-up turf
}
function vehTick(dt) {
  const V = TUNING.vehicles;
  for (const car of cars) {
    if (!car.active) continue;
    if (car._turboT > 0) { // bell boost: pedalling like mad
      car._turboT -= dt;
      if (car.alive && !car.falling) {
        car.jetMul = Math.max(car.jetMul || 1, V.bellTop);
        if (!car.air) { const f = fwd(car); car.vel.x += f.x * 16 * dt; car.vel.y += f.z * 16 * dt; }
        if (Math.random() < 0.4) burst(car.pos.x - Math.sin(car.h) * 1.2, carY(car) + 0.3, car.pos.z - Math.cos(car.h) * 1.2, 0xffffff, 1, 2, 1, 0.3);
      }
    }
    if (car.type === 'horse' && car.alive && !car.falling) vHorseGround(car, V, dt);
    if (car._jackT != null) { car._jackT += dt; if (car._jackT > JACK.down) car._jackT = null; }
    if (car.type === 'lorry' && car.alive && !car.falling && V.trailer) vTrailerHits(car, dt);
    if (car.type === 'tractor' && car.alive && Math.random() < dt * 2.5 && Math.hypot(car.vel.x, car.vel.y) > 2) { // puffs from the stack
      const f = fwd(car), l = vLeft(car); burst(car.pos.x + f.x * 1.25 - l.x * 0.34, carY(car) + 3.1, car.pos.z + f.z * 1.25 - l.z * 0.34, 0x5a5a5a, 1, 1.2, 2.5, 0.8);
    }
  }
  for (let k = vShots.length - 1; k >= 0; k--) {
    const s = vShots[k]; s.t += dt;
    let done = s.t > s.life;
    if (s.kind === 'bale') done = vStepBale(s, dt) || done;
    else if (s.kind === 'wave') { const u = Math.max(0, s.t / s.life), on = s.t >= 0; s.m.visible = on; s.m.position.x += s.dx * 48 * dt * on; s.m.position.z += s.dz * 48 * dt * on; s.m.scale.set(2 + u * 12, 1.2 + u * 5, 1); s.m.material.opacity = (1 - u * u); }
    else if (s.kind === 'ring') { const u = Math.max(0, s.t / s.life); s.m.visible = s.t >= 0; s.m.position.x += s.dx * 30 * dt * (s.t >= 0); s.m.position.z += s.dz * 30 * dt * (s.t >= 0); s.m.scale.setScalar(0.6 + u * 4.5); }
    else if (s.kind === 'beam') {
      const o = s.tgt;
      if (!o.alive || o.falling) done = true;
      else {
        o.y = Math.max(o.y || 0, 0.06); o.vy = (V.beamLift - o.y) * 3 + TUNING.feel.gravity * dt; // float up and hang there
        o.vel.multiplyScalar(Math.exp(-3.5 * dt)); o.spin = Math.max(o.spin || 0, 0.15);
        s.m.position.set(o.pos.x, o.gy || 0, o.pos.z); s.m.scale.setScalar(0.85 + 0.15 * Math.sin(s.t * 20));
        if (Math.random() < 0.6) burst(o.pos.x + (Math.random() - 0.5) * 3, (o.gy || 0) + Math.random() * 6, o.pos.z + (Math.random() - 0.5) * 3, 0x8dff7a, 1, 1, 3, 0.5);
      }
      if (done && o.alive) { o.vy = -2; sfx('veh.drop', o, 1); }
    }
    if (done) { scene.remove(s.m); vShots.splice(k, 1); }
  }
}
// the trailer sweeps: cars it overlaps get pushed off it, and in a jackknife they get batted away
function vTrailerHits(car, dt) {
  const A = car._va; if (!A || A.rel == null) return;
  const V = TUNING.vehicles, jack = car._jackT != null ? jackOffset({ move: 'jack', t: car._jackT, a: car._jackSide }) : 0;
  const a = car.h + A.rel + jack, hx = car.pos.x - Math.sin(car.h) * 0.6, hz = car.pos.z - Math.cos(car.h) * 0.6, bx = -Math.sin(a), bz = -Math.cos(a);
  const swing = car._jackT != null && car._jackT < JACK.hold + 0.2;
  for (const o of aliveOthers(car)) {
    if (!sameLevel(o, carY(car))) continue;
    const dx = o.pos.x - hx, dz = o.pos.z - hz, t = dx * bx + dz * bz;
    if (t < 0.4 || t > 7) continue;
    const px = dx - bx * t, pz = dz - bz * t, d = Math.hypot(px, pz) || 0.01, nx = px / d, nz = pz / d;
    if (d > 2.4) continue;
    if (swing && !car._jackHit.has(o)) { car._jackHit.add(o); shove(o, nx, nz, V.jackPower * (0.6 + t / 14), 4, 0.6); sfx('bump', o, 1); continue; }
    o.pos.x += nx * (2.4 - d) * 0.6; o.pos.z += nz * (2.4 - d) * 0.6; // pushed out of the side of it
    const vn = o.vel.x * nx + o.vel.y * nz; if (vn < 4) { o.vel.x += nx * (4 - vn); o.vel.y += nz * (4 - vn); }
  }
}
// a round bale bowling down the road: it follows the bends a little, bounces, and flattens whoever it meets
function vStepBale(s, dt) {
  s.idx = nearestIdx({ pos: { x: s.x, z: s.z }, idx: s.idx }, false);
  const t = TAN[s.idx], sg = t.x * s.dx + t.z * s.dz >= 0 ? 1 : -1;
  const lat = (s.x - P[s.idx].x) * NRM[s.idx].x + (s.z - P[s.idx].z) * NRM[s.idx].z; // keep it on the road
  let wx = t.x * sg - NRM[s.idx].x * lat * 0.08, wz = t.z * sg - NRM[s.idx].z * lat * 0.08; const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
  const k = Math.min(1, dt * 2.2); s.dx += (wx - s.dx) * k; s.dz += (wz - s.dz) * k; const dl = Math.hypot(s.dx, s.dz) || 1; s.dx /= dl; s.dz /= dl;
  s.x += s.dx * s.s * dt; s.z += s.dz * s.s * dt; s.s *= Math.exp(-0.12 * dt);
  const gy = groundYAt(s.x, s.z, s.idx);
  s.vy -= 30 * dt; s.y += s.vy * dt;
  if (s.y < gy + s.r) { s.y = gy + s.r; s.vy = Math.abs(s.vy) > 3 ? -s.vy * 0.4 : 0; if (Math.random() < 0.3) burst(s.x, gy + 0.2, s.z, 0xd8b24c, 3, 3, 2, 0.4); }
  s.roll += s.s * dt / s.r;
  s.m.position.set(s.x, s.y, s.z); s.m.rotation.set(s.roll, Math.atan2(s.dx, s.dz), 0);
  for (const o of activeCars()) {
    if (!o.alive || o.falling || (o === s.owner && s.t < 0.6) || sameTeam(o, s.owner)) continue;
    const d = Math.hypot(o.pos.x - s.x, o.pos.z - s.z);
    if (d < 2.4 && Math.abs(carY(o) + 0.8 - s.y) < 2.5) {
      shove(o, s.dx * 0.7 + (o.pos.x - s.x) / (d || 1) * 0.5, s.dz * 0.7 + (o.pos.z - s.z) / (d || 1) * 0.5, 26, 6, 0.6);
      vBaleBurst(s); sfx('veh.thump', o, 1); return true;
    }
  }
  if (typeof hideoutsHit === 'function') hideoutsHit(s.x, s.z, 2);
  if (s.t > s.life - 0.05) { vBaleBurst(s); return true; }
  return false;
}
function vBaleBurst(s) { burst(s.x, s.y, s.z, 0xd8b24c, 26, 9, 6, 1.0); burst(s.x, s.y, s.z, 0xa9822e, 12, 6, 4, 0.8); }

// ----- hooks -----
const _vUpdW = updateWeapons;
updateWeapons = function (dt) {
  // the horse and the bike are narrow, so they get a longer reach for pickups on the road
  const grabbed = [];
  if (!netClient && state === 'race') for (const car of cars) {
    if ((car.type !== 'horse' && car.type !== 'bike') || !car.active || !car.alive || car.falling || car.item) continue;
    for (const c of crates) if (!c.grab && c.item && c.gone <= 0 && (!c.hide || c.hide.broken) && Math.hypot(car.pos.x - c.x, car.pos.z - c.z) < TUNING.vehicles.reach) { c.grab = car; grabbed.push(c); }
  }
  const r = _vUpdW.apply(this, arguments);
  for (const c of grabbed) if (c.grab && !c.hideGrace) c.grab = null; // missed it (another level): let go
  if (!netClient) vehTick(dt); return r;
};
const _vFx = updateWeaponFx;
updateWeaponFx = function (dt) { const r = _vFx.apply(this, arguments); vehAnim(dt); return r; };
const _vReset = resetWeapons;
resetWeapons = function () { const r = _vReset.apply(this, arguments); for (const s of vShots) scene.remove(s.m); vShots.length = 0; for (const c of cars) { c._turboT = 0; c._jackT = null; c._vm = null; if (c._va) c._va.tr = null; } return r; };
// signature weapons on the roof would look wrong: they show on the vehicle itself (bale on the loader, gold bell, gold hooves...)
const _vMounts = updateMounts;
updateMounts = function () {
  const held = []; for (const c of cars) if (VEH_ITEMS[c.item]) { held.push([c, c.item]); c.item = null; }
  try { return _vMounts.apply(this, arguments); } finally { for (const [c, id] of held) c.item = id; }
};
// pickups: the vehicle's own weapon some of the time (fixed per visit, so what you see is what you get)
const _vPickup = pickupFor;
pickupFor = function (c, car) {
  const id = _vPickup.apply(this, arguments), v = car && VEH[car.type];
  if (!v || (ITEMS[id] && ITEMS[id].super) || car.lastRoad === v.sig) return id;
  return hash01(crates.indexOf(c) + 11, car.i + 5, (c.visits || 0) * 7 + 3) < TUNING.vehicles.sig ? v.sig : id;
};
const _vRoll = rollItem;
rollItem = function (car) {
  const v = car && VEH[car.type]; if (v && Math.random() < TUNING.vehicles.sig) return v.sig;
  let id = _vRoll.apply(this, arguments);
  for (let n = 0; n < 6 && VEH_ITEMS[id]; n++) id = _vRoll.apply(this, arguments); // someone else's own weapon: roll again
  return VEH_ITEMS[id] ? 'missile' : id;
};
// computer drivers
const _vAi = aiWantsFire;
aiWantsFire = function (car) {
  const id = car.item;
  if (!VEH_ITEMS[id]) return _vAi.apply(this, arguments);
  if (car.holdT > 0 || car._turboT > 0) return false;
  const near = (rng, cosMin, dir) => !!rivalInCone(car, dir, rng, cosMin);
  if (id === 'jack') return near(32, 0.8, 1);
  if (id === 'hay') return near(55, 0.92, 1);
  if (id === 'bell') return near(16, 0.7, 1) || Math.random() < 0.004;
  if (id === 'kick') return near(11, 0.6, -1);
  if (id === 'beam') return near(50, 0.7, 1);
  return false;
};
// no exhaust pops from legs, pedals or saucers
const _vSfx = sfx;
sfx = function (name, at) { if (name === 'backfire' && at && VEH_QUIET[at.type]) return; return _vSfx.apply(this, arguments); };

// ----- sounds -----
Object.assign(SFX, {
  'veh.horn': { v: 0.55, f(t, o, k) { // a lorry air horn: two low brassy notes
    const g = aEnv(aG(o), t, 0.04, 0.4 * k, 0.35, 0.55), lp = aF('lowpass', 1600, 1.2, g);
    for (const f of [155, 196, 233]) { const s = aO('sawtooth', f * 0.96, t, 1.0, lp); s.frequency.linearRampToValueAtTime(f, t + 0.08); }
  } },
  'veh.airhorn': { v: 0.9, f(t, o, k) { // SUPER AIR HORN: a deep, brassy BRRRR chord, buzzing and huge, then a rumble
    const g = aEnv(aG(o), t, 0.05, 0.55 * k, 0.45, 1.15), lp = aF('lowpass', 1400, 1.4, g);
    for (const f of [73, 110, 147, 185]) { const s = aO('sawtooth', f * 0.92, t, 1.7, lp); s.frequency.linearRampToValueAtTime(f, t + 0.12); aLfo(26, t, 1.7, s.frequency, f * 0.035, 'square'); } // the BRRR flutter
    aO('square', 55, t, 1.6, aF('lowpass', 300, 1, aEnv(aG(o), t, 0.04, 0.3 * k, 0.5, 1.0)));
    aN(t + 0.05, 1.4, aF('lowpass', 500, 0.8, aEnv(aG(o), t + 0.05, 0.2, 0.25 * k, 0.9, 0.4)), 0.5); // the shock wave's rumble
  } },
  'veh.bell': { v: 0.6, f(t, o, k) { aBell(2350, t, 0.5, 0.3 * k, o, 2.76, 1.4); aBell(2350, t + 0.16, 0.7, 0.3 * k, o, 2.76, 1.4); } },
  'veh.neigh': { v: 0.6, f(t, o, k) { // a whinny: a buzzy voice sliding up and wobbling down
    const g = aEnv(aG(o), t, 0.03, 0.32 * k, 0.5, 0.35), bp = aF('bandpass', 1100, 2.2, g), b2 = aF('bandpass', 2400, 3, g);
    const s = aO('sawtooth', 420, t, 0.95, bp); s.connect(b2); s.frequency.linearRampToValueAtTime(820, t + 0.15); s.frequency.linearRampToValueAtTime(560, t + 0.9);
    aLfo(14, t, 0.95, s.frequency, 60);
  } },
  'veh.kick': { v: 0.7, f(t, o, k) { const g = aEnv(aG(o), t, 0.002, 0.7 * k, 0.25); aO('sine', 140, t, 0.3, g).frequency.exponentialRampToValueAtTime(50, t + 0.25); aN(t, 0.06, aF('lowpass', 2000, 1, aEnv(aG(o), t, 0.001, 0.4 * k, 0.06))); } },
  'veh.hoof': { gap: 0.05, v: 0.35, f(t, o, k) { aN(t, 0.03, aF('bandpass', 1300, 3, aEnv(aG(o), t, 0.001, 0.25 * k, 0.03))); aO('sine', 210, t, 0.06, aEnv(aG(o), t, 0.001, 0.25 * k, 0.05)).frequency.exponentialRampToValueAtTime(120, t + 0.05); } },
  'veh.bale': { v: 0.6, f(t, o, k) { aN(t, 0.25, aF('lowpass', 700, 1, aEnv(aG(o), t, 0.005, 0.5 * k, 0.22))); const b = aO('triangle', 180, t, 0.35, aEnv(aG(o), t, 0.01, 0.25 * k, 0.3)); b.frequency.exponentialRampToValueAtTime(420, t + 0.12); b.frequency.exponentialRampToValueAtTime(140, t + 0.3); } },
  'veh.thump': { v: 0.7, f(t, o, k) { aN(t, 0.35, aF('lowpass', 900, 0.8, aEnv(aG(o), t, 0.003, 0.6 * k, 0.32))); aO('sine', 90, t, 0.3, aEnv(aG(o), t, 0.003, 0.6 * k, 0.25)).frequency.exponentialRampToValueAtTime(40, t + 0.25); } },
  'veh.beam': { v: 0.55, f(t, o, k) { // a sci-fi warble rising
    const g = aEnv(aG(o), t, 0.08, 0.28 * k, 0.6, 0.9), s = aO('sine', 300, t, 1.6, g); s.frequency.exponentialRampToValueAtTime(1400, t + 1.4); aLfo(9, t, 1.6, s.frequency, 120);
    const s2 = aO('triangle', 600, t, 1.6, aG(g, 0.4)); s2.frequency.exponentialRampToValueAtTime(2800, t + 1.4);
  } },
  'veh.drop': { v: 0.5, f(t, o, k) { const g = aEnv(aG(o), t, 0.005, 0.3 * k, 0.5), s = aO('sine', 1200, t, 0.55, g); s.frequency.exponentialRampToValueAtTime(150, t + 0.5); } },
});

window.__vehicles = { sideways: (i, m) => { const c = cars[i], p = P[c.idx], n = NRM[c.idx]; c.pos.x = p.x + n.x * m; c.pos.z = p.z + n.z * m; }, horse: i => ({ off: !!cars[i]._hOff, top: (cars[i]._hOff ? TUNING.feel.vergeTop : TUNING.feel.topSpeed * cars[i].stats.top) * cars[i].jetMul }),
  VEH, VEH_ITEMS, get shots() { return vShots.map(s => ({ kind: s.kind, x: s.x, z: s.z, t: s.t })); },
  rig: i => { const info = cars[i].mesh.group.userData.styled; return info && info.rig ? { type: info.rig.type, trailer: info.rig.trailer ? +info.rig.trailer.rotation.y.toFixed(3) : null, children: info.rig.root.children.length } : null; },
  use: (i, id) => { const c = cars[i]; c.item = id; c.ammo = ITEMS[id].ammo; c.holdT = 0; useItem(c); },
  pickupFor: (ci, i) => pickupFor(crates[ci], cars[i]), anim: vehAnim, make: (color, type) => makeCarMesh(color, type),
};
