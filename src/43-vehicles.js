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
TUNING.vehicles = { sig: 0.45, trailer: 1, jackPower: 30, haySpeed: 44, bellTime: 3, bellTop: 1.35, kickPower: 36, beamTime: 1.4, beamLift: 4.5 };
TUNING_RANGES.vehicles = {
  sig: [0, 1, 0.05, 'Vehicles: share of pickups that are the own weapon'],
  trailer: [0, 1, 1, 'Lorry trailer pushes cars (1 = on)'],
  jackPower: [5, 60, 1, 'Jackknife: shove'],
  haySpeed: [15, 80, 1, 'Hay bale: speed (m/s)'],
  bellTime: [0.5, 6, 0.1, 'Bell boost: pedal time (s)'],
  bellTop: [1, 2, 0.05, 'Bell boost: top speed (×)'],
  kickPower: [5, 70, 1, 'Buck kick: shove'],
  beamTime: [0.3, 3, 0.1, 'Abducto-beam: hold time (s)'],
  beamLift: [1, 10, 0.5, 'Abducto-beam: lift height (m)'],
};

// ----- the types -----
const VEH = {
  lorry:   { sig: 'jack', name: 'Lorry',     icon: '🚛', blurb: 'huge · heavy · trailer swings', top: 1.0,  acc: 0.8,  grip: 1.0,  turn: 0.8,  mass: 2.3 },
  tractor: { sig: 'hay',  name: 'Tractor',   icon: '🚜', blurb: 'slow · grippy · shoves',        top: 0.87, acc: 0.95, grip: 1.2,  turn: 1.0,  mass: 1.9 },
  bike:    { sig: 'bell', name: 'Bicycle',   icon: '🚲', blurb: 'tiny · zippy · fragile',        top: 0.93, acc: 1.25, grip: 1.14, turn: 1.22, mass: 0.5 },
  horse:   { sig: 'kick', name: 'Horse',     icon: '🐎', blurb: 'quick off the line · kicks',    top: 0.95, acc: 1.22, grip: 1.1,  turn: 1.15, mass: 0.9 },
  ufo:     { sig: 'beam', name: 'Spaceship', icon: '🛸', blurb: 'fast · floaty · hovers',        top: 1.08, acc: 1.05, grip: 0.82, turn: 1.1,  mass: 0.9 },
};
for (const t in VEH) { const v = VEH[t]; CAR_TYPES[t] = { name: v.name, icon: v.icon, blurb: v.blurb, top: v.top, acc: v.acc, grip: v.grip, turn: v.turn, mass: v.mass }; }
CAR_ORDER.splice(CAR_ORDER.indexOf('random'), 0, ...Object.keys(VEH)); // 'random' stays last (setCarType relies on it)
const VEH_ITEMS = {
  jack: { icon: '🚛', name: 'Jackknife',    ammo: 2, veh: 'lorry' },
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
const VEH_TINY = { x: 0.5, z: 0, r: 0.001, w: 0.001 }; // the car's own wheels, shrunk away (horse, saucer, bike's are its own)

// a rider: jersey in the car's paint, a helmet in paint, returns { g, legs } (legs: hip points for IK)
function vRider(paint, o = {}) {
  const g = new T.Group(), lean = o.lean ?? 0.55;
  const torso = new T.Group(); torso.position.set(0, o.hipY ?? 1.6, o.hipZ ?? -0.45); torso.rotation.x = lean; g.add(torso);
  vAdd(torso, [
    [sbBox(0.44, 0.62, 0.3, 0.12), 'paint', [0, 0.32, 0]], [sbBox(0.46, 0.08, 0.32, 0.03), 'white', [0, 0.5, 0]],
    [new T.SphereGeometry(0.15, 14, 10), 'skin', [0, 0.78, 0.05]],
    [new T.SphereGeometry(0.175, 16, 10, 0, PI * 2, 0, PI * 0.55), 'paint', [0, 0.8, 0.03]], // helmet
    [sbBox(0.26, 0.05, 0.12, 0.02), 'trim', [0, 0.82, 0.18], [-0.2, 0, 0]], // peak
    [new T.SphereGeometry(0.025, 6, 4), 'eye', [-0.06, 0.78, 0.18]], [new T.SphereGeometry(0.025, 6, 4), 'eye', [0.06, 0.78, 0.18]],
  ], { paint });
  return { g, torso };
}

// ----- the bodies -----
Object.assign(STYLED, {
  lorry: {
    wheels: { f: { x: 1.0, z: 1.6, r: 0.55, w: 0.36 }, r: { x: 1.0, z: -0.55, r: 0.55, w: 0.5 } }, roof: { y: 3.22, z: 1.45 },
    parts() {
      const P = [];
      P.push([sideBody(s => {
        s.moveTo(2.52, 0.8); s.lineTo(2.46, 0.44); sbArch(s, 1.6, 0.55, 0.68, 0.44); s.lineTo(0.78, 0.44); s.lineTo(0.76, 2.98);
        s.quadraticCurveTo(0.76, 3.16, 0.98, 3.16); s.lineTo(2.25, 3.16); s.quadraticCurveTo(2.54, 3.12, 2.55, 2.85); s.lineTo(2.52, 0.8);
      }, 2.3, 0.1), 'paint']);
      P.push([new T.BoxGeometry(2.0, 1.02, 0.05), 'glass', [0, 2.42, 2.56], [-0.06, 0, 0]]); // windscreen
      P.push([sbBox(1.72, 0.85, 0.06, 0.04), 'trim', [0, 1.2, 2.56]]); // grille
      for (const y of [0.95, 1.15, 1.35]) P.push([sbBox(1.6, 0.05, 0.04, 0.02), 'chrome', [0, y, 2.6]]);
      P.push([sbBox(2.36, 0.36, 0.36, 0.1), 'trim', [0, 0.52, 2.5]]);
      P.push([sbBox(2.2, 0.08, 0.5, 0.03), 'trim', [0, 3.2, 2.2]]); // sun visor
      for (const x of [-1, 1]) {
        P.push([sbBox(0.04, 0.78, 0.95, 0.03), 'glass', [x * 1.16, 2.45, 1.85]]); // door windows
        P.push([new T.BoxGeometry(0.02, 0.16, 1.62), 'white', [x * 1.16, 1.45, 1.65]]); // stripe
        P.push([new T.CylinderGeometry(0.14, 0.14, 0.06, 18), 'head', [x * 0.85, 0.82, 2.6], XR]);
        P.push([sbBox(0.12, 0.42, 0.1, 0.03), 'trim', [x * 1.28, 2.25, 2.3]]); // big mirrors
        P.push([vCyl(0.3, 1.0, 16), 'chrome', [x * 0.98, 0.78, 0.2], XR]); // fuel tanks
        P.push([sbBar([x * 1.06, 0.95, 0.66], [x * 1.06, 3.75, 0.66], 0.085, 12), 'chrome']); // exhaust stacks
        P.push([sbBox(0.6, 0.1, 1.35, 0.04), 'trim', [x * 1.0, 1.15, -0.55]]); // rear mudguards
        P.push([sbBox(0.3, 0.14, 0.05, 0.03), 'tail', [x * 0.75, 0.78, -1.62]]);
        P.push([sbBar([x * 0.88, 3.17, 0.95], [x * 0.88, 3.3, 0.95], 0.05, 8), 'trim'], [vCyl(0.07, 0.55, 12, 0.13), 'chrome', [x * 0.88, 3.32, 1.15], [-PI / 2, 0, 0]]); // air horns
      }
      for (const x of [-0.6, -0.2, 0.2, 0.6]) P.push([sbBox(0.22, 0.12, 0.14, 0.04), 'amber', [x, 3.24, 2.38]]); // roof beacons
      P.push([sbBox(1.3, 0.34, 2.7, 0.06), 'trim', [0, 0.66, -0.35]]); // chassis
      P.push([vCyl(0.62, 0.12, 22), 'trim', [0, 0.92, -0.6]]); // fifth wheel
      return P;
    },
  },
  tractor: {
    wheels: { f: { x: 0.86, z: 1.45, r: 0.5, w: 0.36 }, r: { x: 1.02, z: -0.85, r: 0.95, w: 0.62 } }, roof: { y: 2.98, z: -0.6 },
    parts() {
      const P = [];
      P.push([sideBody(s => { s.moveTo(2.08, 1.0); s.lineTo(2.02, 0.62); s.lineTo(-0.3, 0.62); s.lineTo(-0.3, 1.6); s.lineTo(1.72, 1.6); s.quadraticCurveTo(2.08, 1.55, 2.08, 1.0); }, 1.12, 0.08), 'paint']); // bonnet
      P.push([sbBox(1.5, 0.5, 1.7, 0.08), 'paint', [0, 1.38, -0.6]]); // cab floor / tub
      P.push([sbBox(0.96, 0.72, 0.06, 0.04), 'trim', [0, 1.1, 2.08]]);
      for (const y of [0.9, 1.1, 1.3]) P.push([sbBox(0.86, 0.04, 0.04, 0.02), 'chrome', [0, y, 2.12]]);
      P.push([sbBox(1.05, 0.42, 0.36, 0.06), 'trim', [0, 0.64, 2.25]]); // front weights
      P.push([sbBar([0.34, 1.55, 1.25], [0.34, 2.95, 1.25], 0.075, 12), 'chrome'], [vCyl(0.1, 0.16, 12), 'trim', [0.34, 3.0, 1.25]]); // exhaust stack
      P.push([sbBox(1.8, 0.14, 1.85, 0.06), 'paint', [0, 2.92, -0.6]]); // cab roof
      for (const x of [-1, 1]) {
        for (const z of [0.25, -1.42]) P.push([sbBar([x * 0.76, 1.6, z], [x * 0.76, 2.88, z], 0.05, 8), 'trim']);
        P.push([sbBox(0.04, 1.15, 1.5, 0.03), 'glass', [x * 0.76, 2.25, -0.58]]);
        P.push([new T.CylinderGeometry(1.1, 1.1, 0.7, 24, 1, true, 0, PI).rotateZ(PI / 2), 'paint', [x * 1.02, 0.95, -0.85]]); // rear fenders
        P.push([new T.CylinderGeometry(0.11, 0.11, 0.06, 16), 'head', [x * 0.36, 1.38, 2.11], XR]);
        P.push([sbBox(0.16, 0.12, 0.05, 0.03), 'tail', [x * 1.15, 1.6, -1.6]]);
        // front loader arms: from the cab sides down to the fork frame
        P.push([sbBar([x * 0.68, 1.75, -0.2], [x * 0.68, 1.95, 1.0], 0.07, 8), 'trim'], [sbBar([x * 0.68, 1.95, 1.0], [x * 0.68, 1.0, 2.55], 0.07, 8), 'trim']);
        P.push([sbBar([x * 0.68, 1.0, 2.55], [x * 0.68, 0.72, 2.75], 0.06, 8), 'chrome']);
      }
      P.push([new T.BoxGeometry(1.45, 1.1, 0.04), 'glass', [0, 2.25, 0.25]], [new T.BoxGeometry(1.45, 1.1, 0.04), 'glass', [0, 2.25, -1.42]]);
      P.push([sbBox(0.6, 0.55, 0.5, 0.1), 'trim', [0, 1.85, -0.95]]); // seat
      P.push([sbBar([-0.7, 0.72, 2.75], [0.7, 0.72, 2.75], 0.06, 8), 'chrome'], [sbBar([-0.68, 1.0, 2.55], [0.68, 1.0, 2.55], 0.06, 8), 'trim']);
      for (const x of [-0.45, 0, 0.45]) P.push([sbBar([x, 0.72, 2.75], [x, 0.78, 3.5], 0.04, 6), 'chrome']); // bale spikes
      P.push([sbBox(0.4, 0.2, 0.3, 0.05), 'trim', [0, 0.55, -1.65]]); // tow hitch
      return P;
    },
  },
  bike: {
    wheels: { f: VEH_TINY, r: VEH_TINY }, roof: { y: 1.12, z: -0.92 },
    parts() {
      const P = [], R = [0, 0.62, -0.95], BB = [0, 0.5, -0.15], S = [0, 1.33, -0.42], H1 = [0, 1.42, 0.62], H2 = [0, 1.12, 0.71], F = [0, 0.62, 0.95];
      P.push([sbBar(S, BB, 0.045), 'paint'], [sbBar(BB, H2, 0.055), 'paint'], [sbBar(S, H1, 0.045), 'paint'], [sbBar(H1, H2, 0.06), 'paint']);
      for (const x of [-0.07, 0.07]) {
        P.push([sbBar([x, BB[1], BB[2]], [x, R[1], R[2]], 0.025), 'paint'], [sbBar([x, S[1], S[2]], [x, R[1], R[2]], 0.025), 'paint']);
        P.push([sbBar([x, H2[1], H2[2]], [x, F[1], F[2]], 0.03), 'chrome']);
        P.push([sbBar([x * 2, 1.05, -0.6], [x * 2, 1.05, -1.25], 0.02), 'trim'], [sbBar([x * 2, 1.05, -1.25], [x * 2, R[1], R[2]], 0.02), 'trim']); // rack
      }
      P.push([sbBox(0.3, 0.03, 0.66, 0.01), 'trim', [0, 1.06, -0.92]]);
      P.push([sbBar(H1, [0, 1.62, 0.55], 0.035), 'trim'], [sbBar([-0.34, 1.62, 0.55], [0.34, 1.62, 0.55], 0.025), 'chrome']);
      for (const x of [-0.34, 0.34]) P.push([vCyl(0.035, 0.12, 8), 'rubber', [x * 0.95, 1.62, 0.55], ZR]);
      P.push([sbBar(S, [0, 1.5, -0.47], 0.025), 'chrome'], [sbBox(0.2, 0.08, 0.34, 0.04), 'leather', [0, 1.53, -0.5]]);
      P.push([sbBox(0.1, 0.06, 0.05, 0.02), 'head', [0, 1.35, 0.78]], [sbBox(0.12, 0.05, 0.04, 0.02), 'tail', [0, 1.02, -1.27]]);
      P.push([new T.CylinderGeometry(0.17, 0.17, 0.02, 20), 'chrome', [0, 0.5, -0.13], ZR]); // chain ring
      P.push([sbBar([0.04, 0.5, -0.15], [0.04, 0.62, -0.95], 0.012, 4), 'trim']); // chain
      return P;
    },
  },
  horse: { wheels: { f: VEH_TINY, r: VEH_TINY }, roof: { y: 1.98, z: -0.95 }, parts() { return []; } },
  ufo: {
    wheels: { f: VEH_TINY, r: VEH_TINY }, roof: { y: 1.62, z: -1.15 },
    parts() {
      const P = [];
      const low = [[0.02, 0], [0.55, 0.03], [1.25, 0.17], [1.72, 0.42], [1.84, 0.52]].map(([r, y]) => new T.Vector2(r, y));
      const up = [[1.84, 0.54], [1.7, 0.62], [1.2, 0.76], [0.8, 0.84], [0.02, 0.86]].map(([r, y]) => new T.Vector2(r, y));
      P.push([new T.LatheGeometry(low, 40), 'silver'], [new T.LatheGeometry(up, 40), 'paint']);
      P.push([new T.TorusGeometry(1.83, 0.07, 8, 48), 'silver', [0, 0.53, 0], XR]);
      P.push([new T.SphereGeometry(0.74, 28, 12, 0, PI * 2, 0, PI / 2), 'dome', [0, 0.84, 0.05]]);
      P.push([vCyl(0.3, 0.3, 16, 0.24), 'trim', [0, 0.98, 0.05]]); // the pilot's seat
      P.push([new T.SphereGeometry(0.2, 18, 12), 'alien', [0, 1.3, 0.1], [0, 0, 0], [1, 1.2, 1]], [sbBox(0.2, 0.3, 0.16, 0.07), 'alien', [0, 1.1, 0.08]]);
      for (const x of [-1, 1]) {
        P.push([new T.SphereGeometry(0.075, 10, 8), 'eye', [x * 0.085, 1.33, 0.27], [0, x * 0.4, 0.5 * x], [1, 1.5, 0.6]]);
        P.push([sbBar([x * 0.06, 1.5, 0.08], [x * 0.14, 1.72, 0.05], 0.012, 4), 'alien'], [new T.SphereGeometry(0.04, 8, 6), 'glowY', [x * 0.14, 1.73, 0.05]]);
        P.push([vCyl(0.13, 0.32, 14, 0.07), 'trim', [x * 0.55, 0.62, -1.5], [-PI / 2 - 0.15, 0, 0]], [new T.CircleGeometry(0.12, 14), 'glowW', [x * 0.55, 0.58, -1.67], [0, PI, 0]]); // thrusters
      }
      for (const x of [-0.45, 0.45]) P.push([sbBox(0.28, 0.07, 0.06, 0.03), 'head', [x, 0.5, 1.75], [0, x * 0.5, 0]]);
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
    vAdd(tr, [
      [sbBox(2.42, 2.4, 6.3, 0.1), 'white', [0, 2.35, -3.55]], [sbBox(0.08, 0.1, 6.32, 0.03), 'trim', [-1.2, 3.52, -3.55]], [sbBox(0.08, 0.1, 6.32, 0.03), 'trim', [1.2, 3.52, -3.55]],
      [sbBox(1.2, 0.3, 6.0, 0.06), 'trim', [0, 1.02, -3.5]], [sbBox(2.44, 0.18, 6.3, 0.05), 'paint', [0, 1.2, -3.55]],
      [sbBox(2.36, 2.3, 0.05, 0.03), 'trim', [0, 2.35, -6.7]], [sbBox(2.2, 2.14, 0.05, 0.03), 'white', [0, 2.35, -6.73]], [sbBox(0.04, 2.14, 0.03, 0.01), 'trim', [0, 2.35, -6.77]],
      ...[-0.55, 0.55].map(x => [sbBar([x, 1.4, -6.78], [x, 3.3, -6.78], 0.025, 6), 'chrome']),
      [sbBox(2.3, 0.22, 0.24, 0.06), 'trim', [0, 0.6, -6.6]],
      ...[-1, 1].flatMap(x => [
        [sbBox(0.3, 0.14, 0.05, 0.03), 'tail', [x * 0.85, 0.75, -6.74]], [sbBox(0.08, 0.7, 0.08, 0.02), 'trim', [x * 0.75, 0.6, -1.6]],
        [sbBox(0.5, 0.1, 2.3, 0.04), 'trim', [x * 1.0, 1.12, -5.7]], [sbBox(0.45, 0.5, 0.04, 0.02), 'rubber', [x * 1.0, 0.55, -6.95]],
      ]),
    ], mats);
    const dm = new T.MeshStandardMaterial({ map: vehDecal(info.color), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const x of [-1, 1]) { const d = new T.Mesh(new T.PlaneGeometry(6.0, 1.5), dm); d.position.set(x * 1.222, 2.4, -3.55); d.rotation.y = x * PI / 2; tr.add(d); }
    rig.tw = [];
    for (const z of [-5.25, -6.2]) { const w = new T.Group(); w.position.set(0, 0.55, z); vAdd(w, [...vWheelGeo(0.55, 0.46).map(p => { p[2] = [-1.0, 0, 0]; return p; }), ...vWheelGeo(0.55, 0.46).map(p => { p[2] = [1.0, 0, 0]; return p; })]); tr.add(w); rig.tw.push(w); }
    rig.beacons = info.model.children.filter(m => m.material === VM.amber);
  } else if (type === 'tractor') {
    const bale = new T.Group(); bale.position.set(0, 1.05, 3.1); vAdd(bale, vBaleParts(0.78, 1.15)); bale.visible = false; root.add(bale); rig.bale = bale;
  } else if (type === 'bike') {
    rig.wf = vAdd(new T.Group(), vWheelGeo(0.62, 0, 18, true)); rig.wf.position.set(0, 0.62, 0.95);
    rig.wr = vAdd(new T.Group(), vWheelGeo(0.62, 0, 18, true)); rig.wr.position.set(0, 0.62, -0.95);
    root.add(rig.wf, rig.wr);
    rig.crank = vAdd(new T.Group(), [[sbBar([0.13, 0, 0], [0.13, 0.18, 0], 0.02), 'chrome'], [sbBar([-0.13, 0, 0], [-0.13, -0.18, 0], 0.02), 'chrome'], [vCyl(0.03, 0.3, 8), 'chrome', [0, 0, 0], ZR]]);
    rig.crank.position.set(0, 0.5, -0.15); root.add(rig.crank);
    rig.bell = vAdd(new T.Group(), [[new T.SphereGeometry(0.07, 14, 8, 0, PI * 2, 0, PI / 2), 'chrome'], [vCyl(0.02, 0.05, 6), 'trim', [0, -0.02, 0]]]);
    rig.bell.position.set(0.22, 1.66, 0.55); root.add(rig.bell);
    const r = vRider(paint, { hipY: 1.58, hipZ: -0.45, lean: 0.6 }); root.add(r.g); rig.rider = r;
    const arms = [-1, 1].map(() => new T.Mesh(vUnit(0.05), paint)), legs = [];
    for (const a of arms) { a.castShadow = true; root.add(a); }
    for (let i = 0; i < 4; i++) { const m = new T.Mesh(vUnit(i % 2 ? 0.055 : 0.075), i % 2 ? VM.skin : VM.trim); m.castShadow = true; root.add(m); legs.push(m); }
    const shoes = [0, 1].map(() => { const m = new T.Mesh(sbBox(0.1, 0.07, 0.2, 0.03), VM.trim); root.add(m); return m; });
    Object.assign(rig, { arms, legs, shoes });
    vAnimBike({ item: null }, info, rig, { ph: 0.6, yaw: 0, t: 0 }, 0, 0, null, 0); // a pose for the car pictures
  } else if (type === 'horse') {
    const hash = (info.color >>> 0) % 997, coat = VEH_COATS[hash % VEH_COATS.length];
    const cm = new T.MeshPhysicalMaterial({ color: coat[0], roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 }), mm = new T.MeshStandardMaterial({ color: coat[1], roughness: 0.8 });
    const hoof = new T.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.5, metalness: 0.1 });
    const hm = { paint, coat: cm, mane: mm, hoof };
    const body = new T.Group(); root.add(body); rig.body = body;
    vAdd(body, [
      [new T.SphereGeometry(1, 24, 16), 'coat', [0, 1.4, 0], [0, 0, 0], [0.5, 0.52, 1.05]],
      [new T.SphereGeometry(1, 20, 14), 'coat', [0, 1.45, 0.72], [0, 0, 0], [0.47, 0.55, 0.5]],
      [new T.SphereGeometry(1, 20, 14), 'coat', [0, 1.5, -0.75], [0, 0, 0], [0.5, 0.55, 0.55]],
      [sbBox(1.02, 0.1, 0.95, 0.04), 'paint', [0, 1.88, -0.05]], [sbBox(1.04, 0.42, 0.06, 0.02), 'white', [0, 1.7, 0.4]], // saddle cloth + number board
      [sbBox(0.6, 0.12, 0.55, 0.06), 'leather', [0, 1.97, -0.02]],
      ...[-1, 1].flatMap(x => [[sbBar([x * 0.3, 1.95, 0.0], [x * 0.34, 1.35, 0.12], 0.012, 4), 'trim'], [sbBox(0.08, 0.04, 0.14, 0.02), 'chrome', [x * 0.34, 1.34, 0.12]]]),
    ], hm);
    const neck = new T.Group(); neck.position.set(0, 1.6, 0.95); body.add(neck); rig.neck = neck;
    vAdd(neck, [
      [sbBox(0.36, 0.9, 0.5, 0.17), 'coat', [0, 0.38, 0.12], [0.55, 0, 0]],
      [sbBox(0.08, 0.8, 0.2, 0.04), 'mane', [0, 0.52, -0.06], [0.55, 0, 0]],
      [sbBox(0.3, 0.3, 0.72, 0.13), 'coat', [0, 0.84, 0.5], [0.62, 0, 0]],
      [sbBox(0.26, 0.24, 0.24, 0.1), 'mane', [0, 0.62, 0.8], [0.62, 0, 0]], // muzzle
      ...[-1, 1].flatMap(x => [[new T.ConeGeometry(0.055, 0.15, 8), 'coat', [x * 0.1, 1.1, 0.2], [-0.5, 0, x * 0.25]], [new T.SphereGeometry(0.04, 8, 6), 'eye', [x * 0.15, 0.98, 0.42]]]),
      [sbBar([-0.15, 0.66, 0.72], [-0.25, 1.38, 0.0], 0.012, 4), 'leather'], [sbBar([0.15, 0.66, 0.72], [0.25, 1.38, 0.0], 0.012, 4), 'leather'], // reins
    ], hm);
    const tail = new T.Group(); tail.position.set(0, 1.72, -1.25); body.add(tail); rig.tail = tail;
    vAdd(tail, [[new T.ConeGeometry(0.16, 0.9, 10), 'mane', [0, -0.35, -0.2], [PI - 0.45, 0, 0]]], hm);
    rig.legs = [];
    for (const [x, z, y, hind] of [[-0.24, 0.72, 1.22, 0], [0.24, 0.72, 1.22, 0], [-0.24, -0.78, 1.28, 1], [0.24, -0.78, 1.28, 1]]) {
      const up = new T.Group(); up.position.set(x, y, z); body.add(up);
      vAdd(up, [[sbBox(0.2, 0.62, 0.26, 0.09), 'coat', [0, -0.25, 0]]], hm);
      const lo = new T.Group(); lo.position.set(0, -0.55, 0); up.add(lo);
      vAdd(lo, [[sbBox(0.12, 0.52, 0.14, 0.05), 'coat', [0, -0.25, 0]], [sbBox(0.15, 0.12, 0.18, 0.04), 'hoof', [0, -0.6, 0.02]]], hm);
      rig.legs.push({ up, lo, hind });
    }
    rig.hoof = hoof;
    const r = vRider(paint, { hipY: 2.02, hipZ: -0.1, lean: 0.85 }); body.add(r.g); rig.rider = r;
    vAdd(body, [...[-1, 1].flatMap(x => [[sbBar([x * 0.2, 2.02, -0.1], [x * 0.3, 1.75, 0.18], 0.07, 8), 'trim'], [sbBar([x * 0.3, 1.75, 0.18], [x * 0.3, 1.42, 0.08], 0.055, 8), 'trim'], [sbBox(0.1, 0.08, 0.22, 0.03), 'trim', [x * 0.32, 1.38, 0.12]],
      [sbBar([x * 0.18, 2.42, 0.45], [x * 0.12, 2.15, 0.85], 0.045, 8), 'paint']])], { paint }); // legs in short stirrups, arms to the reins
  } else if (type === 'ufo') {
    const glow = new T.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
    const ring = new T.Mesh(new T.RingGeometry(0.5, 1.35, 40).rotateX(PI / 2), glow); ring.position.y = 0.01; root.add(ring); rig.glow = ring;
    const lights = new T.Group(); lights.position.y = 0.53; root.add(lights); rig.lights = lights;
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, m = new T.Mesh(new T.SphereGeometry(0.085, 10, 8), i % 2 ? VM.glowY : VM.glowW); m.position.set(Math.sin(a) * 1.83, 0, Math.cos(a) * 1.83); lights.add(m); }
    rig.beamGlow = new T.MeshBasicMaterial({ color: 0x8dff7a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const cone = new T.Mesh(new T.CylinderGeometry(0.6, 1.3, 1.2, 24, 1, true).translate(0, -0.6, 0), rig.beamGlow); root.add(cone);
    info.model.position.y += 0.85; // hovering from the start (car pictures too); vAnimUfo bobs it
  }
  return rig;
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
const _vP = new T.Vector3(), _vQ = new T.Vector3(), _vK = new T.Vector3();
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
    else if (rig.type === 'tractor') rig.bale.visible = c.item === 'hay' && c.alive;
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
  const blink = c.item === 'jack' && c.alive && Math.sin(A.t * 14) > 0;
  for (const b of rig.beacons) b.visible = c.item !== 'jack' || blink;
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
    vSeg(rig.arms[s], sh, _vK.set(side * 0.31, 1.62, 0.55));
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
  A.ph += Math.abs(fw) * dt / 3.4 * PI * 2; // one stride every 3.4 m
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
    // swing towards whoever is closest beside or behind
    const left = vLeft(car); let side = Math.random() < 0.5 ? 1 : -1, bd = 14;
    for (const o of aliveOthers(car)) { const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz); if (d < bd && dx * f.x + dz * f.z < 3) { bd = d; side = (dx * left.x + dz * left.z) > 0 ? -1 : 1; } }
    car._jackT = 0; car._jackSide = car.type === 'lorry' ? side : 0; car._jackHit = new Set();
    vehMove(car.i, 'jack', side);
    sfx('veh.horn', car, 1);
    if (car.type !== 'lorry') { for (const o of aliveOthers(car)) { const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz); if (d < 9 && d > 0.1) shove(o, dx / d, dz / d, V.jackPower * 0.7, 2, 0.3); } }
    rumble(car, 0.6, 0.8, 300);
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
    let hit = 0;
    for (const o of aliveOthers(car)) {
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz), along = (dx * f.x + dz * f.z) / (d || 1);
      if (!sameLevel(o, cy)) continue;
      if ((d < 14 && along < -0.45) || d < 4.2) { shove(o, dx / (d || 1), dz / (d || 1), V.kickPower * (1 - d / 20), 7, 0.7); burst(o.pos.x, carY(o) + 1.2, o.pos.z, 0xffffff, 10, 6, 4, 0.3); hit++; }
    }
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
updateWeapons = function (dt) { const r = _vUpdW.apply(this, arguments); if (!netClient) vehTick(dt); return r; };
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
  if (id === 'jack') { const f = fwd(car); return aliveOthers(car).some(o => { const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z; return Math.hypot(dx, dz) < 8 && dx * f.x + dz * f.z < 1; }); }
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

window.__vehicles = {
  VEH, VEH_ITEMS, get shots() { return vShots.map(s => ({ kind: s.kind, x: s.x, z: s.z, t: s.t })); },
  rig: i => { const info = cars[i].mesh.group.userData.styled; return info && info.rig ? { type: info.rig.type, trailer: info.rig.trailer ? +info.rig.trailer.rotation.y.toFixed(3) : null, children: info.rig.root.children.length } : null; },
  use: (i, id) => { const c = cars[i]; c.item = id; c.ammo = ITEMS[id].ammo; c.holdT = 0; useItem(c); },
  pickupFor: (ci, i) => pickupFor(crates[ci], cars[i]), anim: vehAnim, make: (color, type) => makeCarMesh(color, type),
};
