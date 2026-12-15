// ---------- Chopper riders: guests watch from a helicopter door and drop bombs ----------
// A guest who picks "Chopper" on their phone opens the full game page (?room=ABCD&chopper=1),
// joins as an online viewer and rides one of the helicopters circling the race. They look out
// of the side door (drag, or tilt the phone) and drop a barrel bomb where the crosshair points.
// The HOST owns everything: chopper flight, where bombs land and who gets hit. A bomb is
// telegraphed on the road (a red target that fills up while the bomb falls) so drivers can steer
// out of it. Choppers only exist while someone is riding, so a normal game pays nothing.
// More riders = more choppers: one chopper per TUNING.chopper.perRider riders, up to max.
TUNING.chopper = {
  perRider: 2,     // riders sharing one chopper before another one takes off
  max: 4,          // most choppers in the air
  height: 24,      // metres above the road they hover
  orbit: 30,       // how far out to the side of their car they circle
  circle: 0.1,     // how fast they circle round (radians per second)
  spring: 1.1,     // how eagerly they chase their spot (higher = twitchier)
  maxSpeed: 42,    // fastest they fly, m/s
  cooldown: 7,     // seconds between one rider's bombs
  warn: 1.7,       // seconds the target shows on the road before the bomb lands
  radius: 8,       // blast radius, metres (the red target shows exactly this)
  power: 24,       // how hard the blast throws cars
  maxLive: 3,      // most bombs falling at once (all riders together)
};
TUNING_RANGES.chopper = {
  perRider: [1, 6, 1, 'Riders per chopper'],
  max: [1, 6, 1, 'Most choppers'],
  height: [8, 60, 1, 'Chopper height'],
  orbit: [5, 80, 1, 'Chopper distance from its car'],
  circle: [0, 0.6, 0.01, 'Chopper circling speed'],
  spring: [0.3, 4, 0.1, 'Chopper chase eagerness'],
  maxSpeed: [10, 90, 1, 'Chopper top speed'],
  cooldown: [1, 20, 0.5, 'Bomb cooldown (s)'],
  warn: [0.5, 4, 0.1, 'Bomb warning time (s)'],
  radius: [3, 16, 0.5, 'Bomb blast radius'],
  power: [5, 60, 1, 'Bomb blast power'],
  maxLive: [1, 8, 1, 'Most bombs at once'],
};
const HELI_COLORS = [0xff7043, 0x29b6f6, 0xffca28, 0x66bb6a, 0xab47bc, 0xec407a];
const HELI_NAMES = ['Orange', 'Blue', 'Yellow', 'Green', 'Purple', 'Pink'];
const HELI_DOOR = new T.Vector3(-1.75, 0.15, 0.4); // where a rider's eyes are: just outside the right-hand door

// ===== the models (used on the host and on riders' phones) =====
const heliMats = {};
function heliMat(c) { return heliMats[c] || (heliMats[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.2 })); }
const heliDark = new T.MeshStandardMaterial({ color: 0x263238, roughness: 0.6 });
const heliGlass = new T.MeshStandardMaterial({ color: 0x81d4fa, roughness: 0.1, metalness: 0.5, emissive: 0x0d47a1, emissiveIntensity: 0.3 });
function makeChopperMesh(k) {
  const g = new T.Group(); g.rotation.order = 'YXZ';
  const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new T.SphereGeometry(1, 14, 10), heliMat(HELI_COLORS[k % HELI_COLORS.length]), 0, 0, 0).scale.set(1.5, 1.35, 2.5);
  const glass = add(new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), heliGlass, 0, 0.25, 1.5);
  glass.scale.set(1.25, 1.05, 1.3); glass.rotation.x = Math.PI / 2;
  add(new T.CylinderGeometry(0.22, 0.4, 5, 8).rotateX(Math.PI / 2), heliMat(HELI_COLORS[k % HELI_COLORS.length]), 0, 0.35, -4);
  add(new T.BoxGeometry(0.15, 1.5, 0.9), heliDark, 0, 1, -6.3);
  add(new T.BoxGeometry(0.12, 1.4, 1.7), heliDark, -1.45, 0, 0.3); // the open door (right-hand side)
  for (const s of [-1, 1]) { add(new T.BoxGeometry(0.16, 0.16, 4.4), heliDark, s * 1.2, -1.65, 0.1); add(new T.BoxGeometry(0.12, 0.7, 0.12), heliDark, s * 1.1, -1.3, 0.9); add(new T.BoxGeometry(0.12, 0.7, 0.12), heliDark, s * 1.1, -1.3, -0.8); }
  const rotor = new T.Group(); rotor.position.set(0, 1.55, 0); g.add(rotor);
  for (const r of [0, Math.PI / 2]) { const b = new T.Mesh(new T.BoxGeometry(11, 0.07, 0.42), heliDark); b.rotation.y = r; rotor.add(b); }
  rotor.add(new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 0.4, 8), heliDark));
  const tail = new T.Mesh(new T.BoxGeometry(0.08, 1.8, 0.22), heliDark); tail.position.set(0.22, 1, -6.3); g.add(tail);
  g.userData.rotor = rotor; g.userData.tail = tail;
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function makeHeliShadow() {
  const m = new T.Mesh(new T.CircleGeometry(3.4, 18), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}
// the target on the road: a red ring the blast size, and a disc that fills it as the bomb falls
const tgtRingMat = new T.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide });
const tgtFillMat = new T.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide });
const waveMat = new T.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide });
function makeTargetMesh(fill) {
  const m = new T.Mesh(fill ? new T.CircleGeometry(1, 32) : new T.RingGeometry(0.72, 1, 40), fill ? tgtFillMat : tgtRingMat);
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m;
}
function makeWaveMesh() { const m = new T.Mesh(new T.RingGeometry(0.8, 1, 40), waveMat); m.rotation.x = -Math.PI / 2; return m; }
function makeBombMesh() {
  const g = new T.Group();
  const body = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 1.7, 12), new T.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5, metalness: 0.3, emissive: 0x420000 }));
  g.add(body);
  const band = new T.Mesh(new T.CylinderGeometry(0.78, 0.78, 0.3, 12), new T.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0x6d5c00 }));
  g.add(band);
  return g;
}

// ===== host side =====
const choppers = [];   // { k, pos, vel, h, roll, pitch, mesh, shadow }
const drops = [];      // bombs on the way down: { x, y, z, t, k, sx, sy, sz, ring, fill, bomb, p }
const waves = [];      // the yellow shock rings after a bang
let heliT = 0, heliCount = 0;
// a rider counts while their phone keeps checking in (a closed or locked phone can leave the link
// looking open for a long time, and an empty chopper shouldn't keep flying)
function chopperRiders() { const now = performance.now(); return [...phones.values()].filter(p => p.chopper && p.net && p.conn && p.conn.open && now - (p.heard || 0) < 5000); }
function heliTell(p) {
  const h = choppers[p.heli]; if (!h) return;
  const mates = chopperRiders().filter(q => q.heli === p.heli).length;
  phoneSend(p, { t: 'heli', k: h.k, n: choppers.length, name: HELI_NAMES[h.k % HELI_NAMES.length], riders: mates });
}
function addChopper(k) {
  const i = Math.floor((k * N) / 4) % N;
  const h = { k, pos: new T.Vector3(P[i].x, P[i].y + TUNING.chopper.height + 20, P[i].z), vel: new T.Vector3(), lastVel: new T.Vector3(), h: 0, roll: 0, pitch: 0 };
  h.mesh = netMark(makeChopperMesh(k), 'heli:' + k); h.mesh.position.copy(h.pos); scene.add(h.mesh);
  h.shadow = netMark(makeHeliShadow(), 'hshadow'); scene.add(h.shadow);
  choppers.push(h);
  if (state !== 'menu') toast(`🚁 The <b>${HELI_NAMES[k % HELI_NAMES.length]}</b> chopper is in the air`);
}
function removeChopper(h) { scene.remove(h.mesh); scene.remove(h.shadow); }
function clearDrops() {
  for (const d of drops) { scene.remove(d.ring); scene.remove(d.fill); scene.remove(d.bomb); }
  drops.length = 0;
}

function choppersTick(dt) {
  if (netClient) return;
  const C = TUNING.chopper, riders = chopperRiders();
  const want = riders.length ? Math.max(1, Math.min(C.max, Math.ceil(riders.length / C.perRider))) : 0;
  while (choppers.length < want) addChopper(choppers.length);
  while (choppers.length > want) removeChopper(choppers.pop());
  if (!choppers.length && !drops.length && !waves.length) return;
  // put every rider in a chopper (the emptiest one), and tell them if anything changed
  const load = choppers.map(() => 0);
  for (const p of riders) { if (p.heli >= 0 && p.heli < choppers.length) load[p.heli]++; else p.heli = -1; }
  for (const p of riders) if (p.heli < 0) { p.heli = load.indexOf(Math.min(...load)); load[p.heli]++; p.heliSaid = ''; }
  for (const p of riders) { const said = choppers.length + ':' + p.heli + ':' + load[p.heli]; if (p.heliSaid !== said) { p.heliSaid = said; heliTell(p); } }

  heliT += dt;
  const pack = activeCars().filter(c => c.alive && !c.falling && c.mesh.group.visible).sort((a, b) => b.prog - a.prog);
  for (const h of choppers) {
    // each chopper shadows a different car (leader first) and circles out to its side
    let tx, ty, tz;
    const c = state !== 'menu' && pack.length ? pack[h.k % pack.length] : null;
    if (c) { tx = c.pos.x + c.vel.x * 0.8; tz = c.pos.z + c.vel.y * 0.8; ty = c.gy || 0; }
    else { const i = Math.floor((heliT * 6 + (h.k * N) / 4) % N); tx = P[i].x; ty = P[i].y; tz = P[i].z; }
    const a = heliT * C.circle + h.k * 2.4;
    const gx = tx + Math.cos(a) * C.orbit, gz = tz + Math.sin(a) * C.orbit, gy = ty + C.height;
    const sp = C.spring, k1 = sp * sp, k2 = 2 * sp;
    h.lastVel.copy(h.vel);
    h.vel.x += ((gx - h.pos.x) * k1 - h.vel.x * k2) * dt;
    h.vel.y += ((gy - h.pos.y) * k1 - h.vel.y * k2) * dt;
    h.vel.z += ((gz - h.pos.z) * k1 - h.vel.z * k2) * dt;
    if (h.vel.length() > C.maxSpeed) h.vel.setLength(C.maxSpeed);
    h.pos.addScaledVector(h.vel, dt);
    // never sink into a hill
    const under = nearestOnTrack(h.pos.x, h.pos.z), floor = groundYAt(h.pos.x, h.pos.z, under.i);
    if (h.pos.y < floor + 10) { h.pos.y = floor + 10; h.vel.y = Math.max(0, h.vel.y); }
    // turn so the open door (right-hand side) faces the car, and lean into speed changes
    const face = Math.atan2(tx - h.pos.x, tz - h.pos.z) + Math.PI / 2;
    h.h = wrapAng(h.h + wrapAng(face - h.h) * Math.min(1, dt * 1.5));
    const ax = (h.vel.x - h.lastVel.x) / Math.max(dt, 1e-3), az = (h.vel.z - h.lastVel.z) / Math.max(dt, 1e-3);
    const fwdA = ax * Math.sin(h.h) + az * Math.cos(h.h), sideA = ax * -Math.cos(h.h) + az * Math.sin(h.h);
    const ease = Math.min(1, dt * 3);
    h.pitch += (Math.max(-0.3, Math.min(0.3, fwdA * 0.03 + 0.03)) - h.pitch) * ease;
    h.roll += (Math.max(-0.35, Math.min(0.35, sideA * 0.03)) - h.roll) * ease;
    h.mesh.position.copy(h.pos);
    h.mesh.rotation.set(h.pitch, h.h, h.roll);
    h.mesh.userData.rotor.rotation.y += dt * 28; h.mesh.userData.tail.rotation.x += dt * 40;
    h.shadow.position.set(h.pos.x, floor + 0.12, h.pos.z);
    h.shadow.scale.setScalar(Math.max(0.5, 1.4 - (h.pos.y - floor) / 60));
  }
  dropsTick(dt);
}

// a rider asked to drop a bomb at (x, z)
function chopperDrop(p, m) {
  const C = TUNING.chopper, h = choppers[p.heli];
  if (!h) return;
  const now = performance.now() / 1000;
  if (state !== 'race') { phoneSend(p, { t: 'msg', text: 'Bombs drop once the race is on' }); return; }
  if ((p.dropCd || 0) > now) return;
  if (drops.length >= C.maxLive) { phoneSend(p, { t: 'msg', text: 'The sky is full of bombs – wait a second' }); return; }
  let x = Number(m.x), z = Number(m.z);
  if (!isFinite(x) || !isFinite(z)) return;
  const dx = x - h.pos.x, dz = z - h.pos.z, d = Math.hypot(dx, dz), reach = 180;
  if (d > reach) { x = h.pos.x + (dx / d) * reach; z = h.pos.z + (dz / d) * reach; }
  const k = nearestOnTrack(x, z).i, y = groundYAt(x, z, k) + 0.15 + Math.abs(GRADE[k] || 0) * C.radius;
  const ring = netMark(makeTargetMesh(false), 'tgt'), fill = netMark(makeTargetMesh(true), 'tgtfill'), bomb = netMark(makeBombMesh(), 'bomb');
  ring.position.set(x, y, z); ring.scale.setScalar(C.radius);
  fill.position.set(x, y + 0.02, z); fill.scale.setScalar(0.01);
  bomb.position.copy(h.pos).y -= 1.5;
  scene.add(ring); scene.add(fill); scene.add(bomb);
  drops.push({ x, y, z, t: 0, k: h.k, sx: bomb.position.x, sy: bomb.position.y, sz: bomb.position.z, ring, fill, bomb, p, warn: C.warn });
  tone(1500, C.warn, 'sine', 0.05, -1150); // the falling whistle
  p.dropCd = now + C.cooldown;
  phoneSend(p, { t: 'cool', k: 'drop', s: C.cooldown });
}
function dropsTick(dt) {
  const C = TUNING.chopper;
  if (state !== 'race' && state !== 'roundEnd') clearDrops();
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.t += dt;
    const u = Math.min(1, d.t / d.warn), fall = u * u; // speeds up as it falls
    d.bomb.position.set(d.sx + (d.x - d.sx) * u, d.sy + (d.y - d.sy) * fall, d.sz + (d.z - d.sz) * u);
    d.bomb.rotation.x += dt * 3; d.bomb.rotation.z += dt * 2;
    d.fill.scale.setScalar(Math.max(0.01, C.radius * u));
    heliPulse(u);
    if (u < 1) continue;
    // BANG: throw everything in the circle outwards, and tell the rider who they got
    const hit = activeCars().filter(c => c.alive && !c.falling && Math.hypot(c.pos.x - d.x, c.pos.z - d.z) < C.radius);
    blast(d.x, d.z, C.radius, C.power, 0xff1744);
    burst(d.x, d.y + 1, d.z, 0xffffff, 10, 14, 14, 0.5);
    const w = netMark(makeWaveMesh(), 'wave'); w.position.set(d.x, d.y + 0.05, d.z); w.scale.setScalar(1); scene.add(w);
    waves.push({ m: w, t: 0 });
    scene.remove(d.ring); scene.remove(d.fill); scene.remove(d.bomb); drops.splice(i, 1);
    const names = hit.map(c => c.color.name);
    phoneSend(d.p, { t: 'hit', n: hit.length, names });
    if (hit.length) toast(`🚁 <b>${HELI_NAMES[d.k % HELI_NAMES.length]} chopper</b> bombed ${hit.map(c => `<b style="color:${c.color.css}">${c.color.name}</b>`).join(' + ')}!`);
  }
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; w.t += dt;
    w.m.scale.setScalar(1 + w.t * C.radius * 5);
    if (w.t > 0.45) { scene.remove(w.m); waves.splice(i, 1); }
  }
}
// the target ring flashes red/white, faster as the bomb gets close (shared material, so every target flashes)
function heliPulse(u) {
  const on = Math.floor(performance.now() / (u > 0.6 ? 70 : 140)) % 2 === 0;
  tgtRingMat.color.setHex(on ? 0xff1744 : 0xffffff);
}
function chopperNext(p) {
  if (!choppers.length) return;
  p.heli = ((p.heli < 0 ? 0 : p.heli) + 1) % choppers.length; p.heliSaid = '';
}

// ===== rider side (this phone is riding in a chopper) =====
const heliView = { k: 0, n: 0, name: '', riders: 1, yaw: 0, pitch: -0.55, zoom: false, fov: 62, tilt: false, cal: null, devYaw: 0, devPitch: 0, idle: 0, aim: null, aimT: 0, cool: 0, reticle: null, ui: false };
const hvEuler = new T.Euler(0, 0, 0, 'YXZ'), hvQ = new T.Quaternion(), hvV = new T.Vector3(), hvDir = new T.Vector3();
const hvQ1 = new T.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), hvZ = new T.Vector3(0, 0, 1), hvQs = new T.Quaternion(), hvE2 = new T.Euler();

function chopperRiderStart() {
  document.body.classList.add('chopper');
  const css = document.createElement('style');
  css.textContent = `
  body.chopper #menu, body.chopper #joinDlg, body.chopper #rotate, body.chopper #touchpad, body.chopper #tpPause, body.chopper #pause, body.chopper #liveJoin { display: none !important; }
  body.chopper #hud { z-index: 16; top: 4px; transform: scale(.8); transform-origin: top center; }
  body.chopper #toast { z-index: 30; top: auto; bottom: 22vh; font-size: 15px; white-space: normal; max-width: 86vw; text-align: center; }
  body.chopper #big { z-index: 17; }
  #heli { position: fixed; inset: 0; z-index: 14; touch-action: none; user-select: none; -webkit-user-select: none; font-family: system-ui, sans-serif; color: #fff; }
  #heli-look { position: absolute; inset: 0; }
  #heli-frame { position: absolute; inset: 7vmin 4vmin 9vmin 11vmin; border-radius: 6vmin; box-shadow: 0 0 0 100vmax #1f2a33, inset 0 0 30px rgba(0,0,0,.55); pointer-events: none; }
  #heli-frame::before { content: ''; position: absolute; left: -11vmin; top: -7vmin; bottom: -9vmin; width: 3vmin; background: repeating-linear-gradient(180deg, #37474f 0 5vmin, #2b3940 5vmin 6vmin); }
  #heli-frame::after { content: ''; position: absolute; left: 0; right: 0; bottom: -2.6vmin; height: 2.2vmin; background: repeating-linear-gradient(45deg, #ffca28 0 2vmin, #212121 2vmin 4vmin); }
  #heli-strap { position: absolute; left: 22vmin; top: 0; width: 1.6vmin; height: 34vh; background: linear-gradient(90deg, #8d6e63, #5d4037); border-radius: 0 0 1vmin 1vmin; transform-origin: top center; pointer-events: none; }
  #heli-x { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border: 3px solid rgba(255,255,255,.85); border-radius: 50%; box-shadow: 0 0 0 2px rgba(0,0,0,.35); pointer-events: none; }
  #heli-x::after { content: ''; position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px; border-radius: 50%; background: #ff1744; }
  #heli-top { position: absolute; left: 12vmin; bottom: 1.6vmin; right: 30vmin; display: flex; gap: 8px; align-items: center; font-weight: 900; font-size: 14px; pointer-events: none; }
  #heli-top .hl-name { background: var(--heli, #ff7043); color: #111; border-radius: 999px; padding: 3px 12px; }
  #heli-top .hl-sub { opacity: .85; font-weight: 700; }
  .hl-btn { position: absolute; border: 0; border-radius: 14px; background: rgba(10,20,35,.82); color: #fff; font: 800 14px system-ui; padding: 10px 12px; border: 2px solid rgba(255,255,255,.25); }
  .hl-btn.on { background: #ffca28; color: #111; }
  #heli-drop { right: 5vmin; bottom: 11vmin; width: 22vmin; height: 22vmin; max-width: 130px; max-height: 130px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ff5252, #b71c1c); border: 4px solid #fff; font-size: 17px; box-shadow: 0 6px 0 #5d0000, 0 0 30px rgba(255,23,68,.5); }
  #heli-drop.cool { background: #455a64; box-shadow: 0 6px 0 #1c262b; color: #cfd8dc; }
  #heli-drop b { display: block; font-size: 30px; line-height: 1.1; }
  #heli-next { right: 2vmin; top: 7.5vmin; } #heli-zoom { right: 2vmin; top: calc(7.5vmin + 50px); } #heli-tilt { right: 2vmin; top: calc(7.5vmin + 100px); }
  #heli-leave { left: 1.2vmin; bottom: 1.2vmin; padding: 6px 9px; font-size: 12px; border-radius: 10px; }
  #heli-wait { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); background: rgba(10,20,35,.88); border-radius: 18px; padding: 16px 22px; font-weight: 900; font-size: 18px; text-align: center; max-width: 80vw; pointer-events: none; }
  #heli-wait small { display: block; font-weight: 600; font-size: 13px; opacity: .8; margin-top: 6px; }
  #heli-hit { position: absolute; left: 50%; top: 30%; transform: translate(-50%, -50%) scale(.6); font-weight: 900; font-size: 30px; color: #ffeb3b; text-shadow: 0 3px 0 #000, 0 0 16px #000; opacity: 0; transition: opacity .2s, transform .2s; pointer-events: none; text-align: center; white-space: nowrap; }
  #heli-hit.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  #heli-help { position: absolute; left: 50%; top: 9vmin; transform: translateX(-50%); font-size: 13px; font-weight: 700; background: rgba(10,20,35,.7); border-radius: 999px; padding: 5px 14px; pointer-events: none; transition: opacity 1s; white-space: nowrap; }`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'heli';
  el.innerHTML = `<div id="heli-look"></div><div id="heli-frame"></div><div id="heli-strap"></div><div id="heli-x"></div>
    <div id="heli-top"><span class="hl-name" id="heli-name">🚁 CHOPPER</span><span class="hl-sub" id="heli-sub">taking off…</span></div>
    <button class="hl-btn" id="heli-leave">✕</button>
    <button class="hl-btn" id="heli-next">🔁 Next chopper</button>
    <button class="hl-btn" id="heli-zoom">🔭 Zoom</button>
    <button class="hl-btn" id="heli-tilt">📱 Tilt</button>
    <button class="hl-btn" id="heli-drop"><b>💣</b>DROP</button>
    <div id="heli-wait">🚁 Climbing aboard…<small>Joining room ${URLQ.get('room') || ''}</small></div>
    <div id="heli-hit"></div>
    <div id="heli-help">Drag to look around · aim the circle · DROP</div>`;
  document.body.appendChild(el);
  heliView.ui = true;
  const $ = id => document.getElementById(id);
  // look around: drag anywhere (double-tap to zoom)
  const look = $('heli-look'), pts = new Map();
  let lastTap = 0;
  look.addEventListener('pointerdown', e => {
    audio(); pts.set(e.pointerId, [e.clientX, e.clientY]); try { look.setPointerCapture(e.pointerId); } catch (x) {}
    const now = performance.now(); if (now - lastTap < 300) heliZoom(); lastTap = now;
  });
  look.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const s = (heliView.zoom ? 0.0022 : 0.005), dx = e.clientX - p[0], dy = e.clientY - p[1];
    p[0] = e.clientX; p[1] = e.clientY;
    heliView.yaw = Math.max(-1.9, Math.min(1.9, heliView.yaw + dx * s));
    heliView.pitch = Math.max(-1.45, Math.min(0.35, heliView.pitch + dy * s));
    heliView.idle = 0; $('heli-help').style.opacity = 0;
  });
  const up = e => pts.delete(e.pointerId);
  look.addEventListener('pointerup', up); look.addEventListener('pointercancel', up);
  $('heli-drop').onclick = () => { audio(); heliDrop(); };
  $('heli-next').onclick = () => { netSend({ t: 'heliNext' }); };
  $('heli-zoom').onclick = () => heliZoom();
  $('heli-tilt').onclick = () => heliTilt();
  $('heli-leave').onclick = () => {
    const q = new URLSearchParams({ join: URLQ.get('room') || '' });
    if (URLQ.get('peerhost')) { q.set('peerhost', URLQ.get('peerhost')); q.set('peerport', URLQ.get('peerport') || '9000'); }
    netSend({ t: 'bye' });
    location.href = location.pathname + '?' + q.toString();
  };
  // first tap anywhere: full screen + keep the screen awake, like the controller does
  el.addEventListener('pointerdown', () => {
    try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
    try { if (navigator.wakeLock && !heliView.lock) heliView.lock = navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
  }, { once: true });
  camera.near = 0.3; camera.updateProjectionMatrix();
  setInterval(heliUiTick, 200);
  setInterval(() => netSend({ t: 'hb' }), 1000); // still here
  window.addEventListener('pagehide', () => netSend({ t: 'bye' }));
}
function heliZoom() { heliView.zoom = !heliView.zoom; document.getElementById('heli-zoom').classList.toggle('on', heliView.zoom); }
function heliTilt() {
  if (heliView.tilt) { heliView.tilt = false; document.getElementById('heli-tilt').classList.remove('on'); return; }
  const go = () => {
    heliView.tilt = true; heliView.cal = null; document.getElementById('heli-tilt').classList.add('on');
    if (!heliView.tiltHooked) { heliView.tiltHooked = true; window.addEventListener('deviceorientation', heliOrient); }
  };
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === 'function') D.requestPermission().then(r => { if (r === 'granted') go(); else toast('Tilt needs motion access'); }).catch(() => toast('Tilt needs motion access'));
  else if (D) go(); else toast('This phone has no tilt sensor');
}
// phone attitude → a look direction (same maths as three.js's old DeviceOrientationControls)
function heliOrient(e) {
  if (!heliView.tilt || e.alpha == null) return;
  const r = Math.PI / 180, orient = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * r;
  hvE2.set(e.beta * r, e.alpha * r, -e.gamma * r, 'YXZ');
  hvQ.setFromEuler(hvE2).multiply(hvQ1).multiply(hvQs.setFromAxisAngle(hvZ, -orient));
  hvE2.setFromQuaternion(hvQ, 'YXZ');
  if (!heliView.cal) heliView.cal = { yaw: hvE2.y, pitch: hvE2.x, yaw0: heliView.yaw, pitch0: heliView.pitch };
  const c = heliView.cal;
  heliView.yaw = Math.max(-1.9, Math.min(1.9, c.yaw0 + wrapAng(hvE2.y - c.yaw)));
  heliView.pitch = Math.max(-1.45, Math.min(0.35, c.pitch0 + (hvE2.x - c.pitch)));
  heliView.idle = 0;
}
function heliMsg(m) {
  const hit = document.getElementById('heli-hit');
  if (m.t === 'heli') {
    Object.assign(heliView, { k: m.k, n: m.n, name: m.name, riders: m.riders });
    document.getElementById('heli-name').textContent = `🚁 ${String(m.name).toUpperCase()} CHOPPER`;
    document.getElementById('heli').style.setProperty('--heli', '#' + HELI_COLORS[m.k % HELI_COLORS.length].toString(16).padStart(6, '0'));
    document.getElementById('heli-sub').textContent = `${m.riders > 1 ? `you + ${m.riders - 1} more` : 'just you'} · ${m.n} chopper${m.n === 1 ? '' : 's'} up`;
    document.getElementById('heli-next').style.display = m.n > 1 ? '' : 'none';
  } else if (m.t === 'cool' && m.k === 'drop') heliView.cool = performance.now() + m.s * 1000;
  else if (m.t === 'msg') toast(clean(m.text));
  else if (m.t === 'hit') {
    hit.textContent = m.n ? `💥 GOT ${m.names.map(String).join(' + ').toUpperCase()}!` : 'Missed!';
    hit.style.color = m.n ? '#ffeb3b' : '#b0bec5';
    hit.classList.add('show'); setTimeout(() => hit.classList.remove('show'), 1300);
    try { if (m.n && navigator.vibrate) navigator.vibrate([60, 40, 120]); } catch (e) {}
  }
}
function heliUiTick() {
  const nc = netClient, live = !!(nc && nc.live && nc.snap && nc.snap.s !== 'menu');
  const wait = document.getElementById('heli-wait');
  if (!nc) wait.innerHTML = `🚁 Climbing aboard…<small>${document.getElementById('joinStatus').textContent || 'Joining room ' + (URLQ.get('room') || '')}</small>`;
  else if (!live) wait.innerHTML = '🚁 Engines running…<small>You take off when the next race starts</small>';
  wait.style.display = live ? 'none' : '';
  const b = document.getElementById('heli-drop'), left = Math.ceil((heliView.cool - performance.now()) / 1000);
  b.classList.toggle('cool', left > 0 || !heliView.aim);
  b.innerHTML = left > 0 ? `<b>${left}</b>reloading` : '<b>💣</b>DROP';
}
function heliDrop() {
  if (heliView.cool > performance.now() || !heliView.aim) return;
  netSend({ t: 'drop', x: r2(heliView.aim.x), z: r2(heliView.aim.z) });
}
// where the crosshair ray meets the road (marches out from the door, then homes in)
function heliGroundHit(o, d) {
  let prevT = 0;
  const ground = (x, z) => groundYAt(x, z, nearestOnTrack(x, z).i);
  for (let t = 2; t < 260; t += 3) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y <= ground(x, z)) {
      let a = prevT, b = t;
      for (let j = 0; j < 6; j++) { const m = (a + b) / 2; if (o.y + d.y * m <= ground(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return { x: o.x + d.x * b, y: o.y + d.y * b, z: o.z + d.z * b };
    }
    prevT = t;
  }
  return null;
}
function myChopperObj() {
  const nc = netClient; if (!nc) return null;
  for (const o of nc.objs.values()) if (o.userData.r === 'heli:' + heliView.k) return o;
  return null;
}
// every frame on the rider's phone (from netClientFrame): sit in the door and look out
function chopperCamera(rdt) {
  const nc = netClient;
  for (const o of nc.objs.values()) if (o.userData.rotor) { o.userData.rotor.rotation.y += rdt * 28; o.userData.tail.rotation.x += rdt * 40; }
  // target rings flash red/white, faster as the bomb gets close
  let near = 0; for (const o of nc.objs.values()) if (o.userData.r === 'tgtfill') near = Math.max(near, o.scale.x / TUNING.chopper.radius);
  heliPulse(near);
  const h = myChopperObj();
  if (!h) return;
  hvV.copy(HELI_DOOR).applyQuaternion(h.quaternion).add(h.position);
  camera.position.copy(hvV);
  hvEuler.setFromQuaternion(h.quaternion, 'YXZ');
  // nobody touching for a while: drift back to looking at the chopper's car
  heliView.idle += rdt;
  if (heliView.idle > 4 && !heliView.tilt) {
    const k = Math.min(1, rdt * 0.6);
    heliView.yaw += (0 - heliView.yaw) * k; heliView.pitch += (-0.55 - heliView.pitch) * k;
  }
  const doorH = hvEuler.y - Math.PI / 2;
  camera.quaternion.setFromEuler(hvE2.set(heliView.pitch + hvEuler.x * 0.3, doorH + Math.PI + heliView.yaw, hvEuler.z * 0.5, 'YXZ'));
  const fov = heliView.zoom ? 24 : 62;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, rdt * 6); camera.updateProjectionMatrix(); }
  const strap = document.getElementById('heli-strap');
  if (strap) strap.style.transform = `rotate(${(-hvEuler.z * 40 + Math.sin(performance.now() / 700) * 3).toFixed(1)}deg)`;
  // aim: where the crosshair lands, shown as a yellow ring the size of the blast
  heliView.aimT -= rdt;
  if (heliView.aimT <= 0) {
    heliView.aimT = 0.1;
    hvDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    heliView.aim = heliGroundHit(camera.position, hvDir);
    if (!heliView.reticle) {
      heliView.reticle = new T.Mesh(new T.RingGeometry(0.9, 1, 40), new T.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide }));
      heliView.reticle.rotation.x = -Math.PI / 2; heliView.reticle.renderOrder = 3; scene.add(heliView.reticle);
    }
    const r = heliView.reticle;
    r.visible = !!heliView.aim;
    if (heliView.aim) { r.position.set(heliView.aim.x, heliView.aim.y + 0.25, heliView.aim.z); r.scale.setScalar(TUNING.chopper.radius); }
  }
}

window.__chopper = { get choppers() { return choppers; }, get drops() { return drops; }, view: heliView, riders: chopperRiders };
if (URLQ.has('chopper') && URLQ.get('room')) chopperRiderStart();
