// ---------- Every weapon in the stylised look, with firing animations (Quentin 12-19: "re-design all the cars
// and weapons overnight with animations like we just went through") ----------
// The roof mounts and road pickups for all 14 weapons are rebuilt from bevelled parts in the view 3 style
// (graphite pods, amber accents, white and red rockets, chrome), one mesh per material. Animations:
//   - each weapon kicks back when it fires, puffs smoke from its muzzle, and once it's used up it folds
//     down into the roof instead of vanishing (watched from car.item / car.ammo, so joined laptops see it too)
//   - the gun's barrels spin up and shake while firing; shock rings spin; lamps blink
// Effects: every burst() of little cubes becomes soft sparks and dust (TUNING.fx.sparks), mortar shells and
// drum bombs get modelled bodies and trails, the nuke grows a mushroom cloud, the shockwave a ring that races
// over the road, the shield a glowing bubble, the ram a bevelled plough, oil and mines new looks.
// TUNING.models.styled = 0 brings back the old weapon models; TUNING.fx.sparks = 0 the old cubes.
TUNING.fx.sparks = 1;
TUNING.models.mountScale = { classic: 0.8, racer: 0.75, buggy: 1, monster: 1, van: 1.15 }; // roof weapons, per car type
TUNING_RANGES.fx.sparks = [0, 1, 1, 'Soft sparks instead of cubes (0 = old)'];

// ----- materials -----
const WS = Object.assign({}, SB_MAT, WM_STY, {
  graph: new T.MeshPhysicalMaterial({ color: 0x6a727c, metalness: 0.3, roughness: 0.4, clearcoat: 0.6 }),
  red: new T.MeshPhysicalMaterial({ color: 0xd8262e, metalness: 0.3, roughness: 0.3, clearcoat: 1 }),
  orange: new T.MeshPhysicalMaterial({ color: 0xff7a1a, metalness: 0.3, roughness: 0.32, clearcoat: 1 }),
  yellow: new T.MeshPhysicalMaterial({ color: 0xffc21a, metalness: 0.25, roughness: 0.32, clearcoat: 1 }),
  oil: new T.MeshPhysicalMaterial({ color: 0x0b0c0e, metalness: 0.6, roughness: 0.08, clearcoat: 1 }),
  glowRed: new T.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 2.2 }),
  glowBlue: new T.MeshStandardMaterial({ color: 0x8fe3ff, emissive: 0x3cc8ff, emissiveIntensity: 2.4 }),
  glowAmber: new T.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff9a1a, emissiveIntensity: 2.6 }),
  bubble: new T.MeshPhysicalMaterial({ color: 0x9be7ff, emissive: 0x1a8fd0, emissiveIntensity: 0.5, transparent: true, opacity: 0.4, roughness: 0.05, clearcoat: 1 }),
});
const cyl = (r, h, n = 18, r2) => new T.CylinderGeometry(r2 ?? r, r, h, n);
const X90 = [Math.PI / 2, 0, 0];
// build a weapon: 'parts' merge into the fixed base, 'kick' parts into the bit that recoils, 'glow' parts stay
// separate so they can blink; returns the group in g
function wsBuild(g, base, kick = [], opts = {}) {
  const add = (parent, parts) => { const geos = sbMerge(parts); for (const key in geos) { const m = new T.Mesh(geos[key], WS[key]); m.castShadow = true; parent.add(m); } };
  add(g, base);
  const k = new T.Group(); if (opts.kickAt) k.position.set(...opts.kickAt); g.add(k); add(k, kick); g.userData.kick = k; g.userData.kickHome = k.position.clone();
  if (opts.muzzle) g.userData.muzzle = new T.Vector3(...opts.muzzle);
  return k;
}
function wsLamp(parent, mat, x, y, z, r = 0.07) { const m = new T.Mesh(new T.SphereGeometry(r, 10, 8), mat); m.position.set(x, y, z); parent.add(m); return m; }
function wsRocket(P, key, x, y, z, len, r, nose = 'red', fin = 'trim') { // a rocket lying along +z
  P.push([cyl(r, len, 16), key, [x, y, z], X90], [new T.ConeGeometry(r, r * 2.4, 16), nose, [x, y, z + len / 2 + r * 1.2], X90]);
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; P.push([new T.BoxGeometry(0.025, r * 2.4, r * 1.8), fin, [x + Math.sin(a) * r * 1.1, y + Math.cos(a) * r * 1.1, z - len / 2 + r], [0, 0, -a]]); }
}
const turntable = () => [[sbBox(0.66, 0.14, 0.74, 0.05), 'graph', [0, 0.07, 0]], [sbBox(0.68, 0.04, 0.76, 0.02), 'band', [0, 0.15, 0]], [cyl(0.15, 0.18, 18, 0.12), 'chrome', [0, 0.22, 0]]]; // the launcher's pedestal

const STYLED_WEAPONS = {
  missile: styledLauncher,
  homing(g) {
    const k = wsBuild(g, [...turntable(), [sbBox(0.34, 0.2, 1.5, 0.06), 'graph', [0, 0.38, 0]], [sbBox(0.3, 0.3, 0.36, 0.08), 'graph', [0.42, 0.42, 0.35]], [cyl(0.09, 0.05, 14), 'trim', [0.42, 0.42, 0.55], X90]],
      (() => { const P = []; wsRocket(P, 'white', 0, 0, 0, 1.5, 0.21, 'red'); P.push([cyl(0.215, 0.12, 16), 'red', [0, 0, -0.3], X90]); return P; })(), { kickAt: [0, 0.68, 0], muzzle: [0, 0.68, 1.1] });
    g.userData.blink = wsLamp(g, WS.glowRed, 0.42, 0.42, 0.58, 0.07); // the lock-on eye
    wsLamp(k, WS.glowRed, 0, 0, 1.25, 0.05);
  },
  gun(g) {
    wsBuild(g, [...turntable(), [sbBox(0.42, 0.42, 0.5, 0.08), 'yellow', [0.62, 0.48, -0.1]], [sbBox(0.08, 0.08, 0.5, 0.03), 'chrome', [0.42, 0.62, 0.05], [0, -0.6, 0]]],
      [[sbBox(0.78, 0.52, 0.86, 0.12), 'graph', [0, 0, -0.05]], [cyl(0.24, 0.14, 20), 'trim', [0, 0, 0.44], X90], [sbBox(0.82, 0.08, 0.6, 0.03), 'band', [0, 0.27, -0.1]],
        [sbBox(0.62, 0.36, 0.05, 0.03), 'trim', [0, 0, -0.49]], [cyl(0.13, 0.08, 18), 'chrome', [0, 0, -0.53], X90], [cyl(0.07, 0.1, 12), 'glowRed', [0, 0, -0.54], X90], ...[-0.24, 0.24].flatMap(x => [[sbBar([x, 0.14, -0.5], [x, 0.14, -0.72], 0.03, 6), 'graph'], [sbBar([x, 0.18, -0.72], [x, -0.16, -0.72], 0.05, 8), 'trim']]), // back plate and spade grips
        ...[0, 1, 2, 3, 4].map(i => [cyl(0.035, 0.24, 8), 'yellow', [0.36 + i * 0.05, 0.06 + 0.1 * Math.sin(i * 0.8), 0.12], X90])], { kickAt: [0, 0.52, 0], muzzle: [0, 0.52, 1.45] });
    const barrels = new T.Group(); barrels.position.set(0, 0.52, 0.45); g.add(barrels); g.userData.spinZ = barrels;
    const P = [];
    for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; P.push([cyl(0.055, 1.1, 10), 'trim', [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.55], X90]); }
    P.push([cyl(0.21, 0.08, 20), 'chrome', [0, 0, 0.35], X90], [cyl(0.2, 0.08, 20), 'chrome', [0, 0, 1.02], X90]);
    const geos = sbMerge(P); for (const key in geos) barrels.add(new T.Mesh(geos[key], WS[key]));
  },
  flame(g) {
    const P = [...turntable()];
    for (const x of [-0.3, 0.3]) { P.push([cyl(0.26, 1.0, 18), 'red', [x, 0.48, 0], X90], [new T.SphereGeometry(0.26, 18, 10), 'red', [x, 0.48, 0.5]], [new T.SphereGeometry(0.26, 18, 10), 'red', [x, 0.48, -0.5]]); for (const z of [-0.25, 0.25]) P.push([cyl(0.27, 0.06, 18), 'chrome', [x, 0.48, z], X90]); }
    P.push([sbBox(0.3, 0.12, 0.9, 0.04), 'graph', [0, 0.8, 0]], [cyl(0.05, 0.6, 10), 'chrome', [0, 0.62, -0.75], [-Math.PI / 2 - 0.15, 0, 0]], [new T.ConeGeometry(0.17, 0.4, 14), 'graph', [0, 0.57, -1.12], [-Math.PI / 2, 0, 0]]);
    wsBuild(g, P, [], { muzzle: [0, 0.57, -1.3] });
    g.userData.blink = wsLamp(g, WS.glowAmber, 0, 0.57, -1.36, 0.09); // pilot light
  },
  mortar(g) {
    wsBuild(g, [[sbBox(1.05, 0.22, 1.05, 0.08), 'graph', [0, 0.11, 0]], [sbBox(1.08, 0.06, 1.08, 0.03), 'band', [0, 0.22, 0]], [sbBar([-0.35, 0.22, 0.35], [0, 0.9, 0.5], 0.04), 'chrome'], [sbBar([0.35, 0.22, 0.35], [0, 0.9, 0.5], 0.04), 'chrome']],
      [[cyl(0.3, 1.2, 20), 'graph', [0, 0.45, 0]], [cyl(0.34, 0.12, 20), 'chrome', [0, 1.02, 0]], [cyl(0.31, 0.1, 20), 'band', [0, 0.2, 0]], [new T.CircleGeometry(0.27, 18), 'hole', [0, 1.06, 0], [-Math.PI / 2, 0, 0]]], { kickAt: [0, 0.3, -0.05], muzzle: [0, 1.4, 0.6] });
    g.userData.kick.rotation.x = 0.6;
  },
  drum(g) {
    const P = [[cyl(0.5, 1.0, 22), 'red', [0, 0.52, 0]], [cyl(0.53, 0.07, 22), 'chrome', [0, 0.06, 0]], [cyl(0.53, 0.07, 22), 'chrome', [0, 1.0, 0]]];
    for (const y of [0.3, 0.74]) P.push([cyl(0.515, 0.12, 22), 'yellow', [0, y, 0]]);
    P.push([cyl(0.14, 0.08, 14), 'chrome', [0.18, 1.07, 0]], [sbBar([0.18, 1.08, 0], [0.3, 1.38, 0.05], 0.025), 'trim']);
    wsBuild(g, P);
    g.userData.blink = wsLamp(g, WS.glowAmber, 0.3, 1.4, 0.05, 0.08); // fizzing fuse
    g.userData.fuse = true;
  },
  oil(g) {
    wsBuild(g, [[cyl(0.44, 0.95, 22), 'oil', [0, 0.5, 0]], [cyl(0.47, 0.06, 22), 'chrome', [0, 0.06, 0]], [cyl(0.47, 0.06, 22), 'chrome', [0, 0.97, 0]], [cyl(0.455, 0.05, 22), 'chrome', [0, 0.5, 0]],
      [cyl(0.08, 0.14, 12), 'chrome', [-0.2, 1.05, -0.1]], [sbBox(0.32, 0.22, 0.02, 0.01), 'band', [0, 0.62, 0.445]], [new T.SphereGeometry(0.11, 12, 8), 'oil', [0.32, 0.9, 0.32], [0, 0, 0], [1, 1.4, 1]]]);
  },
  mine(g) {
    const P = [[cyl(0.66, 0.22, 24, 0.72), 'graph', [0, 0.11, 0]], [cyl(0.5, 0.16, 24, 0.62), 'trim', [0, 0.3, 0]], [cyl(0.67, 0.05, 24), 'band', [0, 0.2, 0]], [new T.SphereGeometry(0.22, 16, 8, 0, 6.29, 0, Math.PI / 2), 'chrome', [0, 0.38, 0]]];
    for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; P.push([cyl(0.05, 0.14, 8), 'chrome', [Math.cos(a) * 0.48, 0.42, Math.sin(a) * 0.48]]); }
    wsBuild(g, P);
    g.userData.blink = wsLamp(g, WS.glowRed, 0, 0.62, 0, 0.1);
  },
  shock(g) {
    const P = [[cyl(0.38, 0.26, 22, 0.44), 'graph', [0, 0.13, 0]], [cyl(0.4, 0.05, 22), 'band', [0, 0.27, 0]]];
    for (let q = 0; q < 3; q++) P.push([new T.TorusGeometry(0.2, 0.035, 8, 20), 'chrome', [0, 0.34 + q * 0.08, 0], [Math.PI / 2, 0, 0]]);
    wsBuild(g, P);
    const orb = new T.Mesh(new T.SphereGeometry(0.3, 20, 14), WS.glowBlue); orb.position.y = 0.78; g.add(orb); g.userData.pulse = orb;
    const rings = new T.Group(); rings.position.y = 0.78; g.add(rings); g.userData.spinY = rings;
    const R = sbMerge([[new T.TorusGeometry(0.58, 0.045, 8, 32), 'chrome', [0, 0, 0], [Math.PI / 2 + 0.4, 0, 0]], [new T.TorusGeometry(0.58, 0.045, 8, 32), 'chrome', [0, 0, 0], [Math.PI / 2 - 0.4, 0.8, 0]]]);
    rings.add(new T.Mesh(R.chrome, WS.chrome));
  },
  shield(g) {
    wsBuild(g, [[cyl(0.62, 0.16, 26, 0.66), 'graph', [0, 0.08, 0]], [cyl(0.64, 0.05, 26), 'band', [0, 0.17, 0]], [cyl(0.12, 0.35, 12), 'chrome', [0, 0.32, 0]]]);
    const dome = new T.Mesh(new T.SphereGeometry(0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), WS.bubble); dome.position.y = 0.18; g.add(dome);
    const core = new T.Mesh(new T.IcosahedronGeometry(0.18, 1), WS.glowBlue); core.position.y = 0.55; g.add(core); g.userData.spinY = core; g.userData.pulse = core;
  },
  nuke(g) {
    const P = [[sbBox(1.1, 0.16, 1.5, 0.05), 'graph', [0, 0.08, 0]]];
    for (const z of [-0.45, 0.45]) P.push([sbBox(0.9, 0.3, 0.14, 0.05), 'trim', [0, 0.3, z]]);
    const K = [[cyl(0.42, 1.3, 26), 'yellow', [0, 0, 0], X90], [new T.SphereGeometry(0.42, 26, 14), 'yellow', [0, 0, 0.65]], [new T.ConeGeometry(0.42, 0.5, 26), 'trim', [0, 0, -0.9], [-Math.PI / 2, 0, 0]],
      [cyl(0.43, 0.08, 26), 'trim', [0, 0, 0.35], X90], [cyl(0.43, 0.08, 26), 'trim', [0, 0, -0.4], X90]];
    for (let q = 0; q < 3; q++) { const a = q * 2.094; K.push([new T.BoxGeometry(0.03, 0.42, 0.34), 'trim', [Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0.05], [0, 0, -a]]); }
    for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; K.push([new T.BoxGeometry(0.03, 0.5, 0.36), 'graph', [Math.sin(a) * 0.4, Math.cos(a) * 0.4, -0.95], [0, 0, -a]]); }
    wsBuild(g, P, K, { kickAt: [0, 0.75, 0], muzzle: [0, 0.75, 1.1] });
    g.userData.blink = wsLamp(g.userData.kick, WS.glowRed, 0, 0.44, 0.25, 0.09);
  },
  swarm(g) {
    const K = [[sbBox(1.3, 0.82, 1.05, 0.12, 4), 'graph', [0, 0, 0]], [sbBox(1.33, 0.84, 0.12, 0.05), 'band', [0, 0, -0.3]]];
    for (const [x, y] of [[-0.4, 0.2], [0, 0.2], [0.4, 0.2], [-0.4, -0.18], [0, -0.18], [0.4, -0.18]]) {
      K.push([cyl(0.13, 0.1, 16, 0.13), 'chrome', [x, y, 0.53], X90], [new T.CircleGeometry(0.12, 16), 'hole', [x, y, 0.5]], [new T.ConeGeometry(0.085, 0.2, 14), 'red', [x, y, 0.5], X90]);
    }
    K.push([sbBox(1.14, 0.66, 0.05, 0.03), 'trim', [0, 0, -0.53]]); // the back: six glowing nozzles
    for (const x of [-0.36, 0, 0.36]) for (const y of [-0.16, 0.16]) K.push([new T.CylinderGeometry(0.12, 0.09, 0.12, 16, 1, true), 'chrome', [x, y, -0.58], X90], [new T.CircleGeometry(0.09, 16), 'glowAmber', [x, y, -0.56], [0, Math.PI, 0]]);
    for (const y of [-0.36, 0.36]) K.push([sbBox(1.16, 0.05, 0.04, 0.015), 'band', [0, y, -0.53]]);
    wsBuild(g, turntable(), K, { kickAt: [0, 0.68, 0], muzzle: [0, 0.68, 0.7] });
    g.userData.blink = wsLamp(g.userData.kick, WS.glowRed, 0.56, 0.36, 0.5, 0.06);
  },
  punch(g) {
    const P = [[sbBox(0.9, 0.22, 0.9, 0.07), 'graph', [0, 0.11, 0]], [sbBox(0.92, 0.05, 0.14, 0.02), 'band', [0, 0.22, -0.3]]];
    for (const sx of [-1, 1]) {
      for (let q = 0; q < 4; q++) P.push([new T.TorusGeometry(0.15, 0.035, 8, 14), 'chrome', [sx * (0.48 + q * 0.11), 0.5, 0], [0, Math.PI / 2, 0]]);
      P.push([sbBox(0.42, 0.5, 0.56, 0.18), 'red', [sx * 1.12, 0.5, 0.02]], [sbBox(0.2, 0.2, 0.26, 0.09), 'red', [sx * 1.05, 0.62, 0.3]], [cyl(0.2, 0.16, 16), 'white', [sx * 0.86, 0.5, 0], [0, 0, Math.PI / 2]]);
    }
    wsBuild(g, P);
  },
  ram(g) {
    const plough = sideBody(s => { s.moveTo(0.75, 0.05); s.lineTo(-0.1, 0.05); s.lineTo(-0.1, 0.65); s.quadraticCurveTo(0.35, 0.6, 0.75, 0.05); }, 1.3, 0.05, 8);
    const P = [[plough, 'graph', [0, 0.05, 0.25]], [sbBox(1.32, 0.12, 0.08, 0.03), 'band', [0, 0.35, 0.55], [-0.85, 0, 0]], [sbBox(1.32, 0.08, 0.06, 0.02), 'chrome', [0, 0.12, 1.0]]];
    for (const x of [-0.45, 0.45]) P.push([sbBox(0.12, 0.12, 1.2, 0.04), 'chrome', [x, 0.25, -0.35]]);
    P.push([sbBox(1.1, 0.12, 0.12, 0.04), 'chrome', [0, 0.25, -0.9]]);
    wsBuild(g, P);
  },
};
for (const id in STYLED_WEAPONS) {
  const old = WEAPON_MODEL[id], styled = STYLED_WEAPONS[id];
  if (id === 'missile') continue; // (38-styled-cars.js already did the launcher)
  WEAPON_MODEL[id] = g => (TUNING.models.styled ? styled : old)(g);
}
for (const k of Object.keys(weaponProto)) delete weaponProto[k];
let _wsWas = TUNING.models.styled;
function wsRefresh() { // the pickups and roof mounts already on show change when the slider moves
  if (_wsWas === TUNING.models.styled) return; _wsWas = TUNING.models.styled;
  for (const k of Object.keys(weaponProto)) delete weaponProto[k];
  for (const c of crates) { const old = c.m && c.m.userData.model; if (!old || !c.item) continue; const w = makeWeaponModel(c.item); w.scale.copy(old.scale); w.position.copy(old.position); w.rotation.copy(old.rotation); c.m.remove(old); c.m.add(w); c.m.userData.model = w; }
  for (const c of cars) if (c.mount) { scene.remove(c.mount); c.mount = null; }
}

// clone() loses links to parts in userData: find the kicking and pulsing parts again (as makeWeaponModel does for blink)
const _wsMake = makeWeaponModel;
makeWeaponModel = function (id) {
  const g = _wsMake.apply(this, arguments), p = weaponProto[id]; if (!p) return g;
  for (const key of ['kick', 'pulse']) if (p.userData[key]) { const path = []; let o = p.userData[key]; while (o && o !== p) { path.unshift(o.parent.children.indexOf(o)); o = o.parent; } let q = g; for (const n of path) q = q && q.children[n]; g.userData[key] = q; }
  if (p.userData.kickHome) g.userData.kickHome = p.userData.kickHome.clone();
  if (p.userData.muzzle) g.userData.muzzle = p.userData.muzzle.clone();
  return g;
};
// ----- animations -----
const _wsAnim = animWeaponModel;
animWeaponModel = function (g, t, dt) {
  _wsAnim.apply(this, arguments);
  const u = g.userData;
  if (u.kick && u.kickT > 0) { // recoil: snap back, spring forward
    u.kickT = Math.max(0, u.kickT - dt); const e = u.kickT / 0.35, back = Math.sin(e * Math.PI) * 0.28 * e;
    u.kick.position.copy(u.kickHome); u.kick.translateZ(-back);
  } else if (u.kick && u.firing) { u.kick.position.copy(u.kickHome); u.kick.position.x += (Math.random() - 0.5) * 0.03; u.kick.position.y += (Math.random() - 0.5) * 0.03; } // the gun judders
  else if (u.kick && u.kickHome) u.kick.position.copy(u.kickHome);
  if (u.pulse) u.pulse.scale.setScalar(1 + 0.12 * Math.sin(t * 7));
  if (u.fuse && fxStyled() && Math.random() < 0.3) { const p = u.blink.getWorldPosition(_wsV); fxEmit({ add: true, kind: 'glow', x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, grav: -9, life: 0.35, s0: 0.22, s1: 0.06, c0: 0xffe9a0, c1: 0xff6a00 }); }
};
const _wsV = new T.Vector3(), _wsQ = new T.Quaternion(), _wsS = new T.Vector3();
// watch every car: a shot makes its weapon kick; the last one folds the weapon down into the roof
const wsSpent = [];
function wsMuzzle(holder) {
  const w = holder.userData.model; if (!w || !fxStyled()) return;
  const m = w.userData.muzzle || new T.Vector3(0, 0.6, 0.8); const p = w.localToWorld(_wsV.copy(m));
  fxEmit({ add: true, kind: 'glow', x: p.x, y: p.y, z: p.z, life: 0.12, s0: 1.4, s1: 2.6, c0: 0xfff0c0, c1: 0xffa040, a0: 0.9 });
  for (let i = 0; i < fxCount(6); i++) fxEmit({ kind: 'puff', x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 3, vy: 0.5 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 3, drag: 0.2, life: 0.8 + Math.random() * 0.5, s0: 0.5, s1: 2, c0: 0xf2f2f2, c1: 0xdddddd, a0: 0.75 });
}
function wsWatch(dt) {
  for (const c of cars) {
    const st = c._ws || (c._ws = { item: null, ammo: 0, mount: null });
    const shot = st.item && (c.item !== st.item || c.ammo < st.ammo) && c.alive;
    if (shot && st.mount) {
      if (st.mount.parent && c.mount === st.mount) { st.mount.userData.model.userData.kickT = 0.35; wsMuzzle(st.mount); }
      else if (!st.mount.parent && TUNING.models.styled && st.item !== 'shield') { // used up: it folds away
        scene.add(st.mount); st.mount.userData.model.userData.kickT = 0.35; wsMuzzle(st.mount); wsSpent.push({ h: st.mount, car: c, t: 0, y0: st.mount.userData.model.position.y, item: st.item }); if (st.item === 'gun') c._ws.held = st.mount;
      }
    }
    st.item = c.item; st.ammo = c.ammo; st.mount = c.mount;
  }
  for (let i = wsSpent.length - 1; i >= 0; i--) {
    const s = wsSpent[i]; s.t += dt; const w = s.h.userData.model, b = s.car.mesh.group.userData.body;
    if (s.t > 0.55 || !s.car.alive || !b) { scene.remove(s.h); wsSpent.splice(i, 1); if (s.car._ws.held === s.h) s.car._ws.held = null; continue; }
    // the machine gun stays up while its burst lasts (joined laptops only see the rounds: 38d-weapon-moments.js marks _wmGunAt)
    const hold = s.item === 'gun' && !s.done && (s.car.gunT > 0 || (typeof wmT !== 'undefined' && wmT - (s.car._wmGunAt ?? -9) < 0.2)) && (s.age = (s.age || 0) + dt) < 2;
    if (hold) { s.t = 0; w.userData.firing = true; } else { w.userData.firing = false; s.done = true; }
    b.updateWorldMatrix(true, false); b.matrixWorld.decompose(s.h.position, s.h.quaternion, _wsS);
    const u = Math.max(0, (s.t - 0.2) / 0.35); w.position.y = s.y0 - u * u * 0.9; w.scale.setScalar(Math.max(0.01, 1.15 * (TUNING.models.mountScale[s.car.type] ?? 1) * (1 - u * u)));
    animWeaponModel(w, s.t, dt);
  }
}

// ----- shots: mortar shells and drum bombs get modelled bodies -----
const WS_SHOT = {
  shell: lookGeo([[new T.SphereGeometry(0.5, 16, 12), 0x3a4048, [0, 0, 0], [1, 1, 1.25]], [cyl(0.51, 0.12, 16), 0xffb020, [0, 0, 0.15], [1, 1, 1], X90], [new T.SphereGeometry(0.2, 10, 8), 0xff6a1a, [0, 0, 0.6]],
    ...[0, 1, 2, 3].map(q => { const a = q * Math.PI / 2; return [new T.BoxGeometry(0.03, 0.42, 0.34), 0x1b1e23, [Math.sin(a) * 0.3, Math.cos(a) * 0.3, -0.6], [1, 1, 1], [0, 0, -a]]; })]),
  drum: lookGeo([[cyl(0.9, 1.6, 22), 0xd8262e, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]], ...[-0.5, 0.5].map(x => [cyl(0.92, 0.2, 22), 0xffc21a, [x, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]]),
    ...[-0.82, 0.82].map(x => [cyl(0.95, 0.1, 22), 0xdfe3e8, [x, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]])]),
};
const WS_SHOTMAT = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.35 });
const _wsOld = { shell: [shotGeo.shell, shotMat.shell], drum: [shotGeo.drum, shotMat.drum] };
function wsSwapShots() { const on = !!TUNING.models.styled; for (const k of ['shell', 'drum']) { shotGeo[k] = on ? WS_SHOT[k] : _wsOld[k][0]; shotMat[k] = on ? WS_SHOTMAT : _wsOld[k][1]; } }
wsSwapShots();
// trails for shells (they arc, so the trail follows the way they moved) and fizzing drums
const WS_TRAIL = new Set();
const _wsAddShot = addShot;
addShot = function (kind, car) { const s = _wsAddShot.apply(this, arguments); if (kind === 'shell' || kind === 'drum') { s.m.userData.wsKind = kind; WS_TRAIL.add(s.m); } return s; };
const _wsNetObj = makeNetObj;
makeNetObj = function (r) {
  const o = _wsNetObj.apply(this, arguments), [kind, a] = String(r).split(':');
  if (kind === 'shot' && (a === 'shell' || a === 'drum')) { o.userData.wsKind = a; WS_TRAIL.add(o); }
  if (kind === 'shield') wsShieldLook(o);
  return o;
};
function wsTrails() {
  if (!fxStyled()) return;
  for (const m of WS_TRAIL) {
    if (!m.parent) { WS_TRAIL.delete(m); continue; }
    const prev = m.userData.wsPrev || m.position.clone(); m.userData.wsPrev = m.position.clone();
    if (m.userData.wsKind === 'shell') {
      const d = prev.distanceTo(m.position); if (d > 0.01) m.lookAt(_wsV.copy(m.position).multiplyScalar(2).sub(prev)); // nose along its flight
      const s = m.scale.x, n = Math.min(12, Math.ceil(d / 0.5));
      for (let i = 1; i <= n; i++) { const u = i / n; fxEmit({ kind: 'puff', x: prev.x + (m.position.x - prev.x) * u, y: prev.y + (m.position.y - prev.y) * u, z: prev.z + (m.position.z - prev.z) * u, vy: 0.3, drag: 0.3, life: 0.9 * TUNING.fx.smoke + 0.1, s0: 0.5 * s, s1: 1.6 * s, c0: 0xffffff, c1: 0xeeeeee, a0: 0.8 }); }
      fxEmit({ add: true, kind: 'glow', x: m.position.x, y: m.position.y, z: m.position.z, life: 0.05, s0: 1.4 * s, s1: 1, c0: 0xffe0a0, c1: 0xff8030, a0: 0.7 });
    } else if (Math.random() < 0.6) { // the drum's fuse fizzes
      fxEmit({ add: true, kind: 'glow', x: m.position.x, y: m.position.y + 1.1, z: m.position.z, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, grav: -9, life: 0.4, s0: 0.3, s1: 0.08, c0: 0xffe9a0, c1: 0xff6a00 });
    }
  }
}

// ----- every little cube burst becomes soft sparks (bright colours) or dust (dull ones) -----
const _wsC = new T.Color(), _wsHSL = {};
function wsSparks(x, y, z, color, n, spd, up, life = 0.9) {
  _wsC.set(color); _wsC.getHSL(_wsHSL);
  const bright = _wsHSL.l > 0.45 && (_wsHSL.s > 0.35 || _wsHSL.l > 0.8);
  const N = fxCount(n);
  for (let k = 0; k < N; k++) {
    const a = Math.random() * Math.PI * 2, s = spd * Math.random(), L = life * (0.6 + Math.random() * 0.6);
    if (bright) fxEmit({ add: true, kind: 'glow', x, y, z, vx: Math.cos(a) * s, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * s, grav: -22, drag: 0.6, life: L, s0: 0.45, s1: 0.12, c0: color, c1: color, a0: 1, a1: 0.3 });
    else fxEmit({ kind: 'puff', x, y, z, vx: Math.cos(a) * s * 0.6, vy: up * 0.4 * (0.5 + Math.random()), vz: Math.sin(a) * s * 0.6, drag: 0.3, life: L * 1.6, s0: 0.6, s1: 2.2, c0: color, c1: _wsC.clone().lerp(new T.Color(0xffffff), 0.4).getHex(), a0: 0.7 });
  }
  if (color === 0x80d8ff && n >= 30) wsRing(x, y - 1, z, 18); // the shockwave: a ring races out over the road
}
const _wsBurst = burst;
burst = function (x, y, z, color, n, spd, up, life) {
  if (!(fxStyled() && TUNING.fx.sparks)) return _wsBurst.apply(this, arguments);
  // a negative count tells joined laptops (which also run this) to draw sparks, and the old code to draw nothing
  wsSparks(x, y, z, color, Math.abs(n), spd, up, life);
  return _wsBurst.call(this, x, y, z, color, -Math.abs(n), spd, up, life);
};
const WS_RINGS = [];
const wsRingGeo = new T.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
function wsRing(x, y, z, R, col = 0x8fe3ff, c0 = 0xcff4ff, c1 = 0x3cc8ff, air = false) {
  const m = new T.Mesh(wsRingGeo, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  m.position.set(x, (air || typeof groundAt !== 'function' ? y : groundAt(x, z)) + 0.3, z); scene.add(m); WS_RINGS.push({ m, t: 0, R });
  for (let i = 0; i < fxCount(36); i++) { const a = i / 36 * Math.PI * 2; fxEmit({ add: true, kind: 'glow', x: x + Math.cos(a), y: m.position.y + 0.3, z: z + Math.sin(a), vx: Math.cos(a) * R * 2.2, vy: 1, vz: Math.sin(a) * R * 2.2, drag: 0.02, life: 0.45, s0: 0.8, s1: 0.3, c0, c1 }); }
}
function wsRingsTick(dt) {
  for (let i = WS_RINGS.length - 1; i >= 0; i--) { const r = WS_RINGS[i]; r.t += dt; const u = r.t / 0.45; if (u >= 1) { scene.remove(r.m); r.m.material.dispose(); WS_RINGS.splice(i, 1); continue; } r.m.scale.setScalar(1 + r.R * (1 - (1 - u) * (1 - u))); r.m.material.opacity = 0.9 * (1 - u); }
}

// ----- the nuke: a mushroom cloud on top of the fireball -----
const _wsBoom = boomFx;
boomFx = function (x, y, z, R, color) {
  const r = _wsBoom.apply(this, arguments);
  if (fxStyled() && R >= 20) {
    for (let i = 0; i < fxCount(26); i++) { const h = i / 26; fxEmit({ kind: 'puff', x: x + (Math.random() - 0.5) * 3, y: y + 2 + h * 4, z: z + (Math.random() - 0.5) * 3, vy: 6 + h * 10, drag: 0.5, life: 3.2, s0: 3, s1: 7, c0: 0x8a6a50, c1: 0xd8d0c8, a0: 0.8 }); }
    for (let i = 0; i < fxCount(30); i++) { const a = Math.random() * 6.28, rr = Math.random(); fxEmit({ kind: 'puff', x: x + Math.cos(a) * rr * 4, y: y + 14, z: z + Math.sin(a) * rr * 4, vx: Math.cos(a) * 7, vy: 7 + Math.random() * 3, vz: Math.sin(a) * 7, drag: 0.4, life: 3.6, s0: 4, s1: 11, c0: 0xff8a30, c1: 0xb8b0a8, a0: 0.85 }); }
    for (let i = 0; i < fxCount(12); i++) fxEmit({ add: true, kind: 'fire', x: x + (Math.random() - 0.5) * 6, y: y + 12 + Math.random() * 6, z: z + (Math.random() - 0.5) * 6, vy: 8, drag: 0.4, life: 1.4, s0: 4, s1: 9, c0: 0xffd070, c1: 0xff3a00, a0: 0.8 });
    wsRing(x, y, z, 30);
  }
  return r;
};

// ----- shield bubble: a glowing rim that's clearer in the middle, with sparkles running over it -----
function wsShieldLook(m) {
  if (!m || !m.isMesh || m.userData.ws) return; m.userData.ws = true;
  const mat = new T.MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: m.material.opacity, depthWrite: false, blending: T.AdditiveBlending });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRim;').replace('#include <project_vertex>', '#include <project_vertex>\n  vec3 wsN = normalize(normalMatrix * normal); vRim = 1.0 - abs(dot(wsN, normalize(-mvPosition.xyz)));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRim;').replace('#include <opaque_fragment>', 'diffuseColor.a *= 0.35 + 3.5 * pow(vRim, 2.5);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'ws-shield';
  m.material = mat;
}
function wsShields() {
  for (const c of cars) {
    const m = c.shieldMesh; if (!m) continue;
    if (TUNING.models.styled) wsShieldLook(m);
    if (m.visible && m.parent && fxStyled() && Math.random() < 0.5) {
      const a = Math.random() * 6.28, b = Math.random() * 3.14, r = 2.9 * m.scale.x;
      fxEmit({ add: true, kind: 'glow', x: m.position.x + Math.sin(b) * Math.cos(a) * r, y: m.position.y + Math.cos(b) * r, z: m.position.z + Math.sin(b) * Math.sin(a) * r, life: 0.35, s0: 0.5, s1: 0.1, c0: 0xcff4ff, c1: 0x3cc8ff });
    }
  }
}

// ----- the ram: a bevelled steel plough with amber stripes, sparks off the nose -----
const _wsAtt = makeAttObj;
makeAttObj = function (kind) {
  if (kind !== 'ram' || !TUNING.models.styled) return _wsAtt.apply(this, arguments);
  const g = new T.Group(), holder = new T.Group(); holder.position.set(0, -0.5, 2.55); holder.scale.set(2.2, 1.6, 1.4); g.add(holder);
  STYLED_WEAPONS.ram(holder); g.userData.wsRam = true; WS_RAMS.add(g);
  return g;
};
const WS_RAMS = new Set();
function wsRams() {
  for (const g of WS_RAMS) {
    if (!g.parent) { WS_RAMS.delete(g); continue; }
    if (!fxStyled() || Math.random() > 0.6) continue;
    const h = g.rotation.y, fx = Math.sin(h), fz = Math.cos(h), x = g.position.x + fx * 4, z = g.position.z + fz * 4;
    fxEmit({ add: true, kind: 'glow', x: x + (Math.random() - 0.5) * 2.4, y: g.position.y - 0.7, z: z, vx: -fx * 8 + (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 3, vz: -fz * 8 + (Math.random() - 0.5) * 6, grav: -20, life: 0.35, s0: 0.35, s1: 0.1, c0: 0xffe9a0, c1: 0xff6a00 });
  }
}

// ----- oil and mines on the road -----
const _wsHaz = makeHazardMesh;
makeHazardMesh = function (kind) {
  if (!TUNING.models.styled || (kind !== 'oil' && kind !== 'mine')) return _wsHaz.apply(this, arguments);
  if (kind === 'oil') { // an irregular glossy slick with a rainbow sheen at the edge
    // a fan of rings so the colour can change from the middle out: black and glossy, a thin rainbow sheen at the rim
    const n = 48, rings = [0, 0.5, 0.78, 0.9, 1], pos = [], col = [], idx = [], c = new T.Color();
    const edge = a => 3.2 * (0.86 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7 + 2) + 0.03 * Math.sin(a * 11));
    for (let k = 0; k < rings.length; k++) for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, r = edge(a) * rings[k]; pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      if (k < 2) c.setRGB(0.012, 0.013, 0.016); else c.setHSL((a / 6.28 * 2 + k * 0.2) % 1, 0.55, k === 4 ? 0.06 : 0.035 + 0.1 * (k === 3)); col.push(c.r, c.g, c.b);
      if (k) { const p = (k - 1) * n, q = k * n, i2 = (i + 1) % n; idx.push(p + i, q + i, q + i2, p + i, q + i2, p + i2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('normal', new T.Float32BufferAttribute(new Array(pos.length / 3).fill(0).flatMap(() => [0, 0, 1]), 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const m = new T.Mesh(g, new T.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.92 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    return m;
  }
  const m = new T.Group(), body = new T.Group(); m.add(body); STYLED_WEAPONS.mine(body); body.position.y = -0.18; body.scale.setScalar(1.1);
  m.userData.led = body.userData.blink; body.userData.blink = null;
  return m;
};

const _wsUpdate = updateWeaponFx;
updateWeaponFx = function (dt) {
  if (_wsWas !== TUNING.models.styled) { wsRefresh(); wsSwapShots(); }
  const r = _wsUpdate.apply(this, arguments);
  if (TUNING.models.styled) for (const c of cars) { const w = c.mount && c.mount.userData.model; if (w) w.scale.multiplyScalar(TUNING.models.mountScale[c.type] ?? 1); } // sized to suit each car
  wsWatch(dt); wsTrails(); wsShields(); wsRams(); wsRingsTick(dt);
  return r;
};
window.__styledWeapons = {
  STYLED_WEAPONS, spent: wsSpent, ids: Object.keys(STYLED_WEAPONS),
  // every weapon in a grid in front of the camera target, for tools: returns a PNG data URL
  grid(o = {}) {
    const grp = new T.Group(), ids = o.ids || Object.keys(STYLED_WEAPONS), c = camTarget.clone(), cols = o.cols || 5;
    ids.forEach((id, i) => { const w = makeWeaponModel(id); w.scale.setScalar(1.15); w.position.set(c.x + (i % cols - (cols - 1) / 2) * 2.6, c.y + 0.1, c.z - Math.floor(i / cols) * 2.8); w.rotation.y = o.ry ?? 0.5; grp.add(w); });
    const hid = cars.filter(q => q.mesh.group.visible); for (const q of hid) q.mesh.group.visible = q.mesh.ring.visible = false;
    scene.add(grp); camera.position.set(c.x + (o.cam ? o.cam[0] : 0), c.y + (o.cam ? o.cam[1] : 6), c.z + (o.cam ? o.cam[2] : 9)); camera.lookAt(c.x, c.y + 0.5, c.z - 2.8);
    draw(); const url = renderer.domElement.toDataURL('image/png'); scene.remove(grp);
    for (const q of hid) q.mesh.group.visible = q.mesh.ring.visible = true; return url;
  },
};
