// ---------- Guests: fly a chopper (a spaceship on Starport) over the race and bomb the cars ----------
// A guest who picks "Fly & bomb" on their phone types their name and opens the full game page
// (?room=ABCD&chopper=1&name=Jo) as an online viewer. Their chopper flies just ahead of the car
// they're chasing and looks back at it, so the cars race towards them. They TAP A CAR (or the road)
// to drop a bomb; a tap near a car aims where that car will be when the bomb lands. A friendly
// pilot talks them through it. The phone is landscape only, and the only other buttons are the
// cars to chase.
// The HOST owns everything: flight, where bombs land and who gets hit. A bomb is telegraphed on the
// road (a red target that fills up while it falls) so drivers can steer out of it. The TV shows
// each guest's name over their chopper and in the hit messages.
// Choppers only exist while someone is riding, so a normal game pays nothing.
TUNING.chopper = {
  perRider: 1,     // riders sharing one chopper before another one takes off
  max: 4,          // most choppers in the air
  height: 15,      // metres above the road they fly
  lead: 20,        // how far ahead of their car they fly (metres, when the car is stopped)
  leadSpeed: 0.3,  // extra lead per m/s of car speed (keeps up with Starport's fast cars)
  side: 6,         // how far off to the side of the road
  spring: 3,       // how tightly they hold their spot (higher = tighter, still smooth)
  maxSpeed: 160,   // fastest they fly, m/s
  cooldown: 5,     // seconds between one rider's bombs
  warn: 1.7,       // seconds the target shows on the road before the bomb lands
  radius: 8,       // blast radius, metres (the red target shows exactly this)
  power: 24,       // how hard the blast throws cars
  maxLive: 4,      // most bombs falling at once (all riders together)
  assist: 0.2,     // a tap this close to a car (fraction of screen height) aims at that car
  giftCd: 9,       // seconds between one rider's weapon throws (🎁: a weapon for the car you tap)
  boostCd: 6,      // seconds between one rider's boosts (⚡: a speed kick for the car you tap)
  boostKick: 20,   // how hard a boost shoves the car forward, m/s
};
TUNING_RANGES.chopper = {
  perRider: [1, 6, 1, 'Riders per chopper'],
  max: [1, 6, 1, 'Most choppers'],
  height: [6, 50, 1, 'Chopper height'],
  lead: [0, 60, 1, 'Chopper: distance ahead of its car'],
  leadSpeed: [0, 1, 0.02, 'Chopper: extra lead with speed'],
  side: [0, 30, 1, 'Chopper: off to the side'],
  spring: [0.5, 8, 0.1, 'Chopper: hold its spot'],
  maxSpeed: [20, 250, 5, 'Chopper top speed'],
  cooldown: [1, 20, 0.5, 'Bomb cooldown (s)'],
  warn: [0.5, 4, 0.1, 'Bomb warning time (s)'],
  radius: [3, 16, 0.5, 'Bomb blast radius'],
  power: [5, 60, 1, 'Bomb blast power'],
  maxLive: [1, 8, 1, 'Most bombs at once'],
  assist: [0, 0.5, 0.01, 'Tap help: snap to a car'],
  giftCd: [1, 30, 0.5, 'Guest weapon throw cooldown (s)'],
  boostCd: [1, 30, 0.5, 'Guest boost cooldown (s)'],
  boostKick: [4, 50, 1, 'Guest boost strength'],
};
const HELI_COLORS = [0xff7043, 0x29b6f6, 0xffca28, 0x66bb6a, 0xab47bc, 0xec407a];
const HELI_NAMES = ['Orange', 'Blue', 'Yellow', 'Green', 'Purple', 'Pink'];
const SHIP_TRACKS = ['starport']; // tracks where guests fly spaceships instead of choppers
function heliIsShip() { return !!(curTrack && SHIP_TRACKS.includes(curTrack.id)); }
function heliCss(k) { return '#' + HELI_COLORS[k % HELI_COLORS.length].toString(16).padStart(6, '0'); }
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

// the Starport spaceship: a little racer with wings and glowing engines (same colours as the choppers)
const shipGlow = new T.MeshBasicMaterial({ color: 0x80deea });
function makeShipMesh(k) {
  const g = new T.Group(); g.rotation.order = 'YXZ';
  const col = heliMat(HELI_COLORS[k % HELI_COLORS.length]);
  const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new T.ConeGeometry(1.1, 5.5, 10).rotateX(Math.PI / 2), col, 0, 0, 1.6); // nose (points +z)
  add(new T.CylinderGeometry(1.1, 1.25, 3, 10).rotateX(Math.PI / 2), col, 0, 0, -2.6);
  const glass = add(new T.SphereGeometry(0.85, 12, 8), heliGlass, 0, 0.6, 0.6); glass.scale.set(0.9, 0.7, 1.8);
  for (const s of [-1, 1]) {
    const w = add(new T.BoxGeometry(4.2, 0.18, 2.4), col, s * 2.6, -0.2, -1.8); w.rotation.z = s * 0.12; w.rotation.y = s * 0.25;
    add(new T.BoxGeometry(0.2, 1.3, 1.4), heliDark, s * 4.6, 0.25, -2.4); // wing-tip fins
    add(new T.CylinderGeometry(0.45, 0.55, 2.4, 10).rotateX(Math.PI / 2), heliDark, s * 1.5, -0.35, -3.2);
    add(new T.CircleGeometry(0.42, 12).rotateY(Math.PI), shipGlow, s * 1.5, -0.35, -4.42);
  }
  add(new T.BoxGeometry(0.15, 1.6, 1.6), heliDark, 0, 1.2, -3.4); // tail fin
  add(new T.CircleGeometry(0.9, 14).rotateY(Math.PI), shipGlow, 0, 0, -4.12);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function makeGuestCraft(k, ship) { return ship ? makeShipMesh(k) : makeChopperMesh(k); }
// the name over a chopper on the TV: a pill in the chopper's colour
function makeHeliTag() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), depthWrite: false, transparent: true }));
  s.scale.set(13, 3.25, 1); s.position.set(0, 4.5, 0); s.renderOrder = 5; s.userData.cv = cv;
  return s;
}
function drawHeliTag(s, text, css) {
  const cv = s.userData.cv, c = cv.getContext('2d');
  c.clearRect(0, 0, 512, 128);
  c.font = '900 64px system-ui, sans-serif';
  const w = Math.min(500, c.measureText(text).width + 60), x = (512 - w) / 2;
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.roundRect(x + 4, 18, w, 96, 48); c.fill();
  c.fillStyle = css; c.beginPath(); c.roundRect(x, 12, w, 96, 48); c.fill();
  c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 62, 470);
  s.material.map.needsUpdate = true;
}

// ===== host side =====
const choppers = [];   // { k, ship, car, pick, pos, vel, h, roll, pitch, u, mesh, shadow, tag }
const drops = [];      // bombs on the way down: { x, y, z, t, k, sx, sy, sz, ring, fill, bomb, p }
const waves = [];      // the yellow shock rings after a bang
let heliT = 0;
// a rider counts while their phone keeps checking in (a closed or locked phone can leave the link
// looking open for a long time, and an empty chopper shouldn't keep flying)
function chopperRiders() { const now = performance.now(); return [...phones.values()].filter(p => p.chopper && p.net && p.conn && p.conn.open && now - (p.heard || 0) < 5000); }
function riderName(p) { return p.name || 'Guest'; }
function heliCarOk(i) { const c = cars[i]; return !!(c && c.active && c.alive && !c.falling); }
function heliTell(p) {
  const h = choppers[p.heli]; if (!h) return;
  const mates = chopperRiders().filter(q => q.heli === p.heli);
  phoneSend(p, { t: 'heli', k: h.k, n: choppers.length, name: HELI_NAMES[h.k % HELI_NAMES.length], riders: mates.length, mates: mates.filter(q => q !== p).map(riderName), car: h.car, ship: h.ship, hits: p.hits || 0 });
}
function addChopper(k) {
  const i = Math.floor((k * N) / 4) % N, ship = heliIsShip();
  const h = { k, ship, car: -1, pick: -1, u: i, pos: new T.Vector3(P[i].x, P[i].y + TUNING.chopper.height + 20, P[i].z), vel: new T.Vector3(), lastVel: new T.Vector3(), h: 0, roll: 0, pitch: 0, tagSaid: '', fresh: true };
  heliBuildMesh(h);
  h.shadow = netMark(makeHeliShadow(), 'hshadow'); scene.add(h.shadow);
  choppers.push(h);
}
function heliBuildMesh(h) {
  if (h.mesh) scene.remove(h.mesh);
  h.mesh = netMark(makeGuestCraft(h.k, h.ship), 'heli:' + h.k + (h.ship ? ':ship' : ''));
  h.tag = makeHeliTag(); h.mesh.add(h.tag); h.tagSaid = ''; // the tag is TV-only (children don't go over the network)
  h.mesh.position.copy(h.pos); scene.add(h.mesh);
}
function removeChopper(h) { scene.remove(h.mesh); scene.remove(h.shadow); }
function clearDrops() {
  for (const d of drops) { scene.remove(d.ring); scene.remove(d.fill); scene.remove(d.bomb); scene.remove(d.tag); }
  drops.length = 0;
}

function choppersTick(dt) {
  if (netClient) return;
  const C = TUNING.chopper, riders = chopperRiders();
  const want = riders.length ? Math.max(1, Math.min(C.max, Math.ceil(riders.length / C.perRider))) : 0;
  while (choppers.length < want) addChopper(choppers.length);
  while (choppers.length > want) removeChopper(choppers.pop());
  if (!choppers.length && !drops.length && !waves.length && !gifts.length) { if (heliTvSaid) heliTvPanel([]); return; }
  // put every rider in a chopper (the emptiest one)
  const load = choppers.map(() => 0);
  for (const p of riders) { if (p.heli >= 0 && p.heli < choppers.length) load[p.heli]++; else p.heli = -1; }
  for (const p of riders) if (p.heli < 0) {
    p.heli = load.indexOf(Math.min(...load)); load[p.heli]++; p.heliSaid = '';
    if (state !== 'menu') toast(`${heliIsShip() ? '🚀' : '🚁'} <b>${riderName(p)}</b> is flying the <b style="color:${heliCss(p.heli)}">${HELI_NAMES[p.heli % HELI_NAMES.length]}</b> ${heliIsShip() ? 'spaceship' : 'chopper'}`);
  }
  // a Starport race swaps choppers for spaceships (and back)
  const ship = heliIsShip();
  for (const h of choppers) if (h.ship !== ship) { h.ship = ship; heliBuildMesh(h); }

  // which car each chopper chases: the rider's pick, else a car nobody else is chasing (leader first)
  const racing = state !== 'menu';
  const pack = activeCars().filter(c => c.alive && !c.falling && c.mesh.group.visible).sort((a, b) => b.prog - a.prog);
  for (const h of choppers) {
    let c = -1;
    if (racing && heliCarOk(h.pick)) c = h.pick;
    else if (racing && heliCarOk(h.car)) c = h.car;
    else if (racing && pack.length) { const free = pack.find(q => !choppers.some(o => o !== h && o.car === q.i)); c = (free || pack[h.k % pack.length]).i; }
    if (c !== h.car) { h.car = c; for (const p of riders) if (p.heli === h.k) p.heliSaid = ''; }
  }
  // tell riders when anything changed; name tags on the TV
  for (const p of riders) { const h = choppers[p.heli], said = [choppers.length, p.heli, load[p.heli], h.car, h.ship, p.hits || 0].join(':'); if (p.heliSaid !== said) { p.heliSaid = said; heliTell(p); } }
  for (const h of choppers) {
    const in_ = riders.filter(p => p.heli === h.k), hits = in_.reduce((s, p) => s + (p.hits || 0), 0);
    const text = (in_.map(riderName).join(' & ') || HELI_NAMES[h.k % HELI_NAMES.length]).toUpperCase() + (hits ? `  💥${hits}` : '');
    if (text !== h.tagSaid) { h.tagSaid = text; drawHeliTag(h.tag, text, heliCss(h.k)); }
  }

  heliTvPanel(riders);
  heliT += dt;
  const step = Math.max(0.1, SPACING); // metres between centre-line samples
  for (const h of choppers) {
    // fly just ahead of the car along the road, off to one side, and look back at it
    const c = h.car >= 0 ? cars[h.car] : null;
    let ka, fvx = 0, fvz = 0, sp = 0;
    if (c) {
      fvx = c.vel.x; fvz = c.vel.y; sp = Math.hypot(fvx, fvz);
      ka = c.idx + Math.round((C.lead + sp * C.leadSpeed) / step);
    } else { h.u += (10 / step) * dt; ka = Math.floor(h.u); } // between races: cruise round the track
    ka = ((ka % N) + N) % N;
    const kb = (ka + 3) % N, A = P[ka];
    let ex = P[kb].x - A.x, ez = P[kb].z - A.z; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
    if (!c) { fvx = ex * 10; fvz = ez * 10; }
    const side = (h.k % 2 ? 1 : -1) * C.side;
    const gx = A.x + ez * side, gz = A.z - ex * side, gy = A.y + C.height + sp * 0.06;
    if (h.fresh || h.pos.distanceTo(tmpHeli.set(gx, gy, gz)) > 150) { h.pos.set(gx, gy + 6, gz); h.vel.set(fvx, 0, fvz); h.fresh = false; }
    // a spring towards the spot that also matches the car's speed, so even Starport's cars can't outrun it
    const k1 = C.spring * C.spring, k2 = 2 * C.spring;
    h.lastVel.copy(h.vel);
    h.vel.x += ((gx - h.pos.x) * k1 + (fvx - h.vel.x) * k2) * dt;
    h.vel.y += ((gy - h.pos.y) * k1 - h.vel.y * k2) * dt;
    h.vel.z += ((gz - h.pos.z) * k1 + (fvz - h.vel.z) * k2) * dt;
    if (h.vel.length() > C.maxSpeed) h.vel.setLength(C.maxSpeed);
    h.pos.addScaledVector(h.vel, dt);
    // never sink into a hill
    const under = nearestOnTrack(h.pos.x, h.pos.z), floor = groundYAt(h.pos.x, h.pos.z, under.i);
    if (h.pos.y < floor + 8) { h.pos.y = floor + 8; h.vel.y = Math.max(0, h.vel.y); }
    // nose the way it's flying, and lean into speed changes
    const hv = Math.hypot(h.vel.x, h.vel.z), face = hv > 2 ? Math.atan2(h.vel.x, h.vel.z) : Math.atan2(ex, ez);
    h.h = wrapAng(h.h + wrapAng(face - h.h) * Math.min(1, dt * 3));
    const ax = (h.vel.x - h.lastVel.x) / Math.max(dt, 1e-3), az = (h.vel.z - h.lastVel.z) / Math.max(dt, 1e-3);
    const fwdA = ax * Math.sin(h.h) + az * Math.cos(h.h), sideA = ax * -Math.cos(h.h) + az * Math.sin(h.h);
    const ease = Math.min(1, dt * 3);
    h.pitch += (Math.max(-0.3, Math.min(0.3, fwdA * 0.02 + (h.ship ? 0 : 0.03 + hv * 0.003))) - h.pitch) * ease;
    h.roll += (Math.max(-0.5, Math.min(0.5, sideA * (h.ship ? 0.05 : 0.03)))- h.roll) * ease;
    h.mesh.position.copy(h.pos);
    h.mesh.rotation.set(h.pitch, h.h, h.roll);
    if (h.mesh.userData.rotor) { h.mesh.userData.rotor.rotation.y += dt * 28; h.mesh.userData.tail.rotation.x += dt * 40; }
    h.shadow.position.set(h.pos.x, floor + 0.12, h.pos.z);
    h.shadow.scale.setScalar(Math.max(0.5, 1.4 - (h.pos.y - floor) / 60));
  }
  dropsTick(dt);
  giftsTick(dt);
}
const tmpHeli = new T.Vector3();
// TV corner: who's up there and how many cars they've hit
let heliTvEl = null, heliTvSaid = '';
function heliTvPanel(riders) {
  if (!heliTvEl) {
    heliTvEl = document.createElement('div'); heliTvEl.id = 'heliTv';
    heliTvEl.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:12;display:flex;flex-direction:column;gap:6px;pointer-events:none;font:900 18px system-ui,sans-serif';
    document.body.appendChild(heliTvEl);
  }
  const icon = heliIsShip() ? '🚀' : '🚁';
  const html = state === 'menu' ? '' : riders.map(p => `<div style="background:${heliCss(p.heli)};color:#111;border:3px solid #fff;border-radius:999px;padding:3px 14px;box-shadow:0 3px 0 rgba(0,0,0,.4)">${icon} ${riderName(p).toUpperCase()}${p.hits ? ' · 💥' + p.hits : ''}${p.gifts ? ' 🎁' + p.gifts : ''}${p.boosts ? ' ⚡' + p.boosts : ''}</div>`).join('');
  if (html !== heliTvSaid) { heliTvSaid = html; heliTvEl.innerHTML = html; }
}

// a rider picked a car to chase
function chopperChase(p, m) {
  const h = choppers[p.heli], i = Math.floor(Number(m.car));
  if (!h || !(i >= 0 && i < cars.length) || !cars[i].active) return;
  h.pick = i; p.heliSaid = '';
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
  const sf = surfaceAt(x, z, isFinite(Number(m.y)) ? Number(m.y) + 2 : Infinity); // the level the rider aimed at (spirals, bridges)
  const k = sf.k, gy = sf.y, y = gy + 0.15 + Math.abs(GRADE[k] || 0) * C.radius;
  const ring = netMark(makeTargetMesh(false), 'tgt'), fill = netMark(makeTargetMesh(true), 'tgtfill'), bomb = netMark(makeBombMesh(), 'bomb');
  ring.position.set(x, y, z); ring.scale.setScalar(C.radius);
  fill.position.set(x, y + 0.02, z); fill.scale.setScalar(0.01);
  bomb.position.copy(h.pos).y -= 1.5;
  const tag = makeHeliTag(); drawHeliTag(tag, '💣 ' + riderName(p).toUpperCase(), heliCss(h.k)); // TV only: whose bomb it is
  tag.scale.set(10, 2.5, 1); tag.position.set(x, y + 4, z);
  scene.add(ring); scene.add(fill); scene.add(bomb); scene.add(tag);
  drops.push({ x, y, z, gy, t: 0, k: h.k, sx: bomb.position.x, sy: bomb.position.y, sz: bomb.position.z, ring, fill, bomb, tag, p, warn: C.warn });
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
    const hit = activeCars().filter(c => c.alive && !c.falling && Math.hypot(c.pos.x - d.x, c.pos.z - d.z) < C.radius && sameLevel(c, d.gy, Math.max(4, C.radius * 0.5)));
    blast(d.x, d.z, C.radius, C.power, 0xff1744, d.gy);
    burst(d.x, d.y + 1, d.z, 0xffffff, 10, 14, 14, 0.5);
    const w = netMark(makeWaveMesh(), 'wave'); w.position.set(d.x, d.y + 0.05, d.z); w.scale.setScalar(1); scene.add(w);
    waves.push({ m: w, t: 0 });
    scene.remove(d.ring); scene.remove(d.fill); scene.remove(d.bomb); scene.remove(d.tag); drops.splice(i, 1);
    d.p.hits = (d.p.hits || 0) + hit.length;
    phoneSend(d.p, { t: 'hit', n: hit.length, names: hit.map(c => c.color.name), cars: hit.map(c => c.i), hits: d.p.hits });
    if (hit.length) toast(`💥 <b style="color:${heliCss(d.k)}">${riderName(d.p)}</b> bombed ${hit.map(c => `<b style="color:${c.color.css}">${c.color.name}</b>`).join(' + ')}!`);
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
// 🎁 a rider threw a weapon to a car: it flies over from the chopper and lands in the car's hands
const gifts = []; // { m, car, id, t, sx, sy, sz, p, k }
function chopperGive(p, m) {
  const C = TUNING.chopper, h = choppers[p.heli], i = Math.floor(Number(m.car)), c = cars[i];
  if (!h || !heliCarOk(i)) return;
  const now = performance.now() / 1000;
  if (state !== 'race') { phoneSend(p, { t: 'msg', text: 'Weapons can be thrown once the race is on' }); return; }
  if (!settings.weapons) { phoneSend(p, { t: 'msg', text: 'Weapons are switched off for this match' }); return; }
  if ((p.giftCd || 0) > now) return;
  const id = rollItem(c, true), w = netMark(makeWeaponModel(id), 'lobm:' + id);
  w.scale.setScalar(1.6); w.position.copy(h.pos); scene.add(w);
  gifts.push({ m: w, car: c, id, t: 0, sx: h.pos.x, sy: h.pos.y - 1, sz: h.pos.z, p, k: h.k });
  sfx('ui.select');
  p.giftCd = now + C.giftCd;
  phoneSend(p, { t: 'cool', k: 'gift', s: C.giftCd });
}
function giftsTick(dt) {
  for (let i = gifts.length - 1; i >= 0; i--) {
    const g = gifts[i]; g.t += dt;
    const u = Math.min(1, g.t / 0.8), c = g.car, cy = carY(c) + 1.5;
    // an arc from the chopper to the car (chasing it as it drives)
    g.m.position.set(g.sx + (c.pos.x - g.sx) * u, g.sy + (cy - g.sy) * u + Math.sin(u * Math.PI) * 6, g.sz + (c.pos.z - g.sz) * u);
    g.m.rotation.y += dt * 8;
    if (u < 1 && state === 'race') continue;
    scene.remove(g.m); gifts.splice(i, 1);
    if (state !== 'race' || !c.alive || c.falling) continue;
    giveItem(c, g.id);
    burst(c.pos.x, cy, c.pos.z, 0xffd54f, 14, 6, 5, 0.5);
    g.p.gifts = (g.p.gifts || 0) + 1;
    phoneSend(g.p, { t: 'gave', car: c.i, id: g.id, icon: ITEMS[g.id].icon, name: ITEMS[g.id].name, gifts: g.p.gifts });
    toast(`🎁 <b style="color:${heliCss(g.k)}">${riderName(g.p)}</b> threw <b style="color:${c.color.css}">${c.color.name}</b> a ${ITEMS[g.id].icon} ${ITEMS[g.id].name}!`);
  }
}
// ⚡ a rider boosted a car: a shove forward and sparks
function chopperZap(p, m) {
  const C = TUNING.chopper, h = choppers[p.heli], i = Math.floor(Number(m.car)), c = cars[i];
  if (!h || !heliCarOk(i)) return;
  const now = performance.now() / 1000;
  if (state !== 'race') { phoneSend(p, { t: 'msg', text: 'Boosts work once the race is on' }); return; }
  if ((p.zapCd || 0) > now) return;
  c.vel.x += Math.sin(c.h) * C.boostKick; c.vel.y += Math.cos(c.h) * C.boostKick;
  burst(c.pos.x, carY(c) + 1, c.pos.z, 0x40c4ff, 22, 8, 6, 0.7);
  burst(h.pos.x, h.pos.y - 1, h.pos.z, 0x40c4ff, 8, 4, 3, 0.4);
  sfx('boost', c, 0.9); rumble(c, 0.3, 0.6, 200);
  p.zapCd = now + C.boostCd;
  p.boosts = (p.boosts || 0) + 1;
  phoneSend(p, { t: 'cool', k: 'boost', s: C.boostCd });
  phoneSend(p, { t: 'zapped', car: i, boosts: p.boosts });
  toast(`⚡ <b style="color:${heliCss(h.k)}">${riderName(p)}</b> boosted <b style="color:${c.color.css}">${c.color.name}</b>!`);
}
function chopperNext(p) {
  if (!choppers.length) return;
  p.heli = ((p.heli < 0 ? 0 : p.heli) + 1) % choppers.length; p.heliSaid = '';
}

// ===== rider side (this phone is flying a chopper) =====
const heliView = {
  k: 0, n: 0, name: '', riders: 1, mates: [], car: -1, ship: false, hits: 0, gifts: 0, boosts: 0, ui: false,
  view: 'front', off: new T.Vector3(), loff: new T.Vector3(), camCar: -1,
  mode: 'bomb', cd: { bomb: 0, gift: 0, boost: 0 }, // which power is picked, and when each one is ready again
  me: String(URLQ.get('name') || '').replace(/[^\w '\-]/g, '').slice(0, 12) || 'Guest',
  cp: new T.Vector3(), lp: new T.Vector3(), camOn: false, aim: null, zone: null,
  drops: 0, idle: 0, said: {}, phase: '', guideT: 0, chipKey: '', confirm: false,
};
const hvDir = new T.Vector3(), hvV = new T.Vector3(), hvW = new T.Vector3(), hvS = new T.Vector3();

function chopperRiderStart() {
  document.body.classList.add('chopper');
  const css = document.createElement('style');
  css.textContent = `
  body.chopper > :not(canvas):not(#heli):not(#heli-turn):not(#hud):not(#toast):not(#big):not(script):not(style) { display: none !important; } /* no dev buttons or menus on a guest's phone */
  body.chopper #menu, body.chopper #joinDlg, body.chopper #rotate, body.chopper #touchpad, body.chopper #tpPause, body.chopper #pause, body.chopper #liveJoin, body.chopper #flagDlg { display: none !important; }
  body.chopper #hud { z-index: 16; top: 4px; transform: scale(.7); transform-origin: top center; pointer-events: none; }
  body.chopper #toast { z-index: 30; top: 16vh; bottom: auto; font-size: 15px; white-space: normal; max-width: 70vw; text-align: center; pointer-events: none; }
  body.chopper #big { z-index: 17; pointer-events: none; }
  #heli { position: fixed; inset: 0; z-index: 14; touch-action: none; user-select: none; -webkit-user-select: none; font-family: system-ui, sans-serif; color: #fff; --heli: #ff7043; }
  #heli-look { position: absolute; inset: 0; }
  #heli-vig { position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 12vmin rgba(0,0,0,.55); }
  #heli-me { position: absolute; left: 10px; top: 8px; display: flex; gap: 6px; align-items: center; pointer-events: none; }
  #heli-me .hl-name { background: var(--heli); color: #111; border: 3px solid #fff; border-radius: 999px; padding: 4px 14px; font-weight: 900; font-size: 18px; box-shadow: 0 3px 0 rgba(0,0,0,.35); }
  #heli-me .hl-hits { background: rgba(10,20,35,.8); border-radius: 999px; padding: 5px 12px; font-weight: 900; font-size: 18px; }
  #heli-leave { position: absolute; right: 10px; top: 8px; width: 34px; height: 34px; border-radius: 50%; border: 2px solid rgba(255,255,255,.4); background: rgba(10,20,35,.6); color: #fff; font: 900 15px system-ui; opacity: .7; }
  #heli-sure { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(5,10,20,.7); z-index: 5; }
  #heli-sure > div { background: #13233a; border: 3px solid #fff; border-radius: 20px; padding: 18px 22px; text-align: center; font-weight: 900; font-size: 20px; }
  #heli-sure button { font: 900 18px system-ui; border: 0; border-radius: 14px; padding: 12px 22px; margin: 12px 6px 0; }
  #heli-stay { background: #66bb6a; color: #111; } #heli-go { background: #546e7a; color: #fff; }
  #heli-powers { position: absolute; right: 12px; top: 56px; display: flex; flex-direction: column; gap: 10px; align-items: flex-end; }
  .hl-pow { --pc: #ff1744; width: 68px; height: 68px; border-radius: 50%; border: 3px solid rgba(255,255,255,.5); background: conic-gradient(var(--pc) var(--fill, 100%), #37474f 0); color: #fff; font: 900 11px system-ui; box-shadow: 0 5px 0 rgba(0,0,0,.4); display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.05; opacity: .75; transition: transform .15s, opacity .15s; }
  .hl-pow b { font-size: 30px; } .hl-pow.on { opacity: 1; border: 4px solid #fff; transform: scale(1.18); box-shadow: 0 5px 0 rgba(0,0,0,.4), 0 0 22px var(--pc); margin-right: 8px; }
  .hl-pow.cool { color: #cfd8dc; }
  #heli-pow-gift { --pc: #ffb300; } #heli-pow-boost { --pc: #00b0ff; }
  #heli-views { position: absolute; left: 10px; top: 54px; display: flex; gap: 6px; align-items: center; }
  #heli-views .lbl { font-weight: 900; font-size: 18px; }
  .hl-view { border: 2px solid rgba(255,255,255,.4); border-radius: 12px; padding: 6px 10px; background: rgba(10,20,35,.75); color: #fff; font: 900 12px system-ui; min-height: 34px; }
  .hl-view.on { background: #fff; color: #13233a; border-color: #fff; }
  #heli-chips { position: absolute; left: 50%; bottom: 10px; transform: translateX(-54%); display: flex; gap: 8px; align-items: center; }
  #heli-chips .lbl { font-weight: 900; font-size: 13px; background: rgba(10,20,35,.7); border-radius: 999px; padding: 4px 10px; }
  .hl-chip { border: 3px solid rgba(255,255,255,.35); border-radius: 16px; padding: 6px 12px 6px 8px; background: rgba(10,20,35,.75); color: #fff; font: 900 14px system-ui; display: flex; align-items: center; gap: 6px; min-height: 44px; }
  .hl-chip i { width: 22px; height: 22px; border-radius: 50%; background: var(--c); border: 2px solid #fff; display: inline-block; }
  .hl-chip.on { border-color: #fff; background: var(--c); color: #111; transform: scale(1.08); box-shadow: 0 0 16px var(--c); }
  .hl-chip.out { opacity: .4; }
  #heli-guide { position: absolute; left: 10px; bottom: 74px; display: flex; align-items: flex-end; gap: 6px; max-width: min(46vw, 360px); pointer-events: none; transition: opacity .3s, transform .3s; }
  #heli-guide .pilot { font-size: 46px; line-height: 1; filter: drop-shadow(0 3px 0 rgba(0,0,0,.4)); }
  #heli-guide .say { background: #fff; color: #13233a; border-radius: 18px 18px 18px 4px; padding: 10px 14px; font-weight: 800; font-size: 17px; line-height: 1.25; box-shadow: 0 4px 0 rgba(0,0,0,.3); }
  #heli-guide .say b { color: #d81b60; }
  #heli-guide.hide { opacity: 0; transform: translateY(10px); }
  #heli-guide.pop .say { animation: hlpop .35s; }
  @keyframes hlpop { 0% { transform: scale(.7); } 60% { transform: scale(1.08); } 100% { transform: scale(1); } }
  #heli-finger { position: absolute; left: 0; top: 0; font-size: 54px; pointer-events: none; display: none; filter: drop-shadow(0 3px 0 rgba(0,0,0,.5)); animation: hltap 1s infinite; margin: -6px 0 0 -20px; }
  @keyframes hltap { 0%, 100% { transform: translateY(14px) scale(1); } 50% { transform: translateY(0) scale(.88); } }
  .hl-ripple { position: absolute; width: 20px; height: 20px; margin: -10px; border-radius: 50%; border: 4px solid #ffeb3b; pointer-events: none; animation: hlrip .5s forwards; }
  @keyframes hlrip { to { transform: scale(5); opacity: 0; } }
  #heli-hit { position: absolute; left: 50%; top: 34%; transform: translate(-50%, -50%) scale(.6); font-weight: 900; font-size: 38px; color: #ffeb3b; text-shadow: 0 4px 0 #000, 0 0 18px #000; opacity: 0; transition: opacity .2s, transform .25s; pointer-events: none; text-align: center; white-space: nowrap; }
  #heli-hit.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  #heli-wait { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 10px; background: radial-gradient(circle at 50% 40%, rgba(30,60,100,.55), rgba(5,10,20,.85)); text-align: center; pointer-events: none; }
  #heli-wait .big { font-size: 64px; animation: hlbob 1.6s ease-in-out infinite; }
  #heli-wait .t1 { font-size: 26px; font-weight: 900; } #heli-wait .t2 { font-size: 16px; font-weight: 700; opacity: .85; max-width: 80vw; }
  @keyframes hlbob { 50% { transform: translateY(-10px) rotate(-4deg); } }
  #heli-fs { position: absolute; left: 50%; top: 40%; transform: translateX(-50%); background: #ffca28; color: #13233a; font-weight: 900; font-size: 18px; border-radius: 999px; padding: 8px 18px; box-shadow: 0 4px 0 rgba(0,0,0,.35); pointer-events: none; z-index: 4; animation: hlbob 1.6s ease-in-out infinite; white-space: nowrap; }
  #heli-turn { position: fixed; inset: 0; z-index: 60; display: none; align-items: center; justify-content: center; flex-direction: column; gap: 16px; background: #0d1b2a; color: #ffca28; font: 900 26px system-ui; text-align: center; padding: 20px; }
  #heli-turn .ph { font-size: 80px; animation: hlturn 1.8s ease-in-out infinite; }
  @keyframes hlturn { 0%, 30% { transform: rotate(0); } 60%, 100% { transform: rotate(-90deg); } }
  @media (orientation: portrait) { #heli-turn { display: flex; } }`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'heli';
  el.innerHTML = `<div id="heli-look"></div><div id="heli-vig"></div>
    <div id="heli-me"><span class="hl-name" id="heli-name">🚁 ${heliView.me.toUpperCase()}</span><span class="hl-hits" id="heli-hits">💥 0</span></div>
    <button id="heli-leave" aria-label="Leave">✕</button>
    <div id="heli-views"><span class="lbl">🎥</span><button class="hl-view on" data-v="front">IN FRONT</button><button class="hl-view" data-v="side">SIDE</button><button class="hl-view" data-v="behind">BEHIND</button></div>
    <div id="heli-chips"></div>
    <div id="heli-powers">
      <button class="hl-pow on" id="heli-pow-bomb" data-k="bomb"><b>💣</b><span>BOMB</span></button>
      <button class="hl-pow" id="heli-pow-gift" data-k="gift"><b>🎁</b><span>WEAPON</span></button>
      <button class="hl-pow" id="heli-pow-boost" data-k="boost"><b>⚡</b><span>BOOST</span></button>
    </div>
    <div id="heli-guide" class="hide"><span class="pilot">🧑‍✈️</span><span class="say" id="heli-say"></span></div>
    <div id="heli-finger">👆</div>
    <div id="heli-hit"></div>
    <div id="heli-fs">⛶ Tap anywhere for full screen</div>
    <div id="heli-wait"><div class="big" id="heli-wait-icon">🚁</div><div class="t1" id="heli-wait-t1">Climbing aboard…</div><div class="t2" id="heli-wait-t2">Joining room ${URLQ.get('room') || ''}</div></div>
    <div id="heli-sure"><div>Leave the chopper?<br><button id="heli-stay">Keep flying</button><button id="heli-go">Leave</button></div></div>`;
  document.body.appendChild(el);
  const turn = document.createElement('div'); turn.id = 'heli-turn';
  turn.innerHTML = '<div class="ph">📱</div><div>Turn your phone sideways!</div>';
  document.body.appendChild(turn);
  heliView.ui = true;
  const $ = id => document.getElementById(id);
  // TAP to drop a bomb there
  $('heli-look').addEventListener('pointerdown', e => { audio(); heliTap(e.clientX, e.clientY); });
  // pick a power; tapping the picked one again uses it on the car you're chasing
  document.querySelectorAll('.hl-pow').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); audio(); const k = b.dataset.k;
    if (heliView.mode === k) { heliUseOnCar(); return; }
    heliView.mode = k; heliView.idle = 0;
    document.querySelectorAll('.hl-pow').forEach(x => x.classList.toggle('on', x.dataset.k === k));
    heliSay(HELI_POW[k].pick, 3000);
  }));
  // the view: in front of the car looking back at it, from the side, or behind it
  document.querySelectorAll('.hl-view').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); heliView.view = b.dataset.v;
    document.querySelectorAll('.hl-view').forEach(x => x.classList.toggle('on', x === b));
  }));
  $('heli-leave').addEventListener('pointerup', e => { e.stopPropagation(); $('heli-sure').style.display = 'flex'; });
  $('heli-stay').addEventListener('pointerup', e => { e.stopPropagation(); $('heli-sure').style.display = 'none'; });
  $('heli-go').addEventListener('pointerup', e => {
    e.stopPropagation();
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (x) {}
    const q = new URLSearchParams({ join: URLQ.get('room') || '' });
    if (URLQ.get('peerhost')) { q.set('peerhost', URLQ.get('peerhost')); q.set('peerport', URLQ.get('peerport') || '9000'); }
    netSend({ t: 'bye' }); heliView.leaving = true;
    location.href = location.pathname + '?' + q.toString();
  });
  // first tap anywhere: full screen, lock sideways and keep the screen awake
  // (a phone only allows full screen from the END of a tap – pointerup/click, not pointerdown – and
  // it's lost when the controller page opens this one, so keep asking until it sticks)
  // (not for the leave buttons: going full screen mid-tap moved them, so Leave never got its tap)
  for (const ev of ['pointerup', 'click']) document.addEventListener(ev, e => { if (!document.fullscreenElement && !heliView.leaving && !(e.target.closest && e.target.closest('#heli-leave, #heli-sure'))) heliGrabScreen(); }, true);
  camera.near = 0.3; camera.updateProjectionMatrix();
  settings.sound = 'sfx'; // the TV plays the music; the phone only makes its own bangs and blips (not saved)
  setInterval(heliUiTick, 200);
  setInterval(() => netSend({ t: 'hb' }), 1000); // still here
  window.addEventListener('pagehide', () => netSend({ t: 'bye' }));
}
function heliGrabScreen() {
  try {
    const d = document.documentElement;
    const lock = () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
    if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(lock).catch(() => {}); else lock();
  } catch (e) {}
  try { if (navigator.wakeLock && !heliView.lock) heliView.lock = navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
}
// the pilot's speech bubble. Says each line for a while; a "once" line is only ever said once.
function heliSay(text, ms = 4000, once) {
  if (once) { if (heliView.said[once]) return; heliView.said[once] = true; }
  const g = document.getElementById('heli-guide'); if (!g) return;
  document.getElementById('heli-say').innerHTML = text;
  g.classList.remove('hide', 'pop'); void g.offsetWidth; g.classList.add('pop');
  heliView.guideT = performance.now() + ms;
}
const HELI_POW = {
  bomb: { icon: '💣', label: 'BOMB', pick: '💣 <b>Bombs!</b> Tap a car to drop one on it.', idle: 'Your bomb is ready! Tap a car! 👆' },
  gift: { icon: '🎁', label: 'WEAPON', pick: '🎁 <b>Weapons!</b> Tap a car to throw it a weapon – help your favourite!', idle: 'Tap a car to throw it a weapon 🎁' },
  boost: { icon: '⚡', label: 'BOOST', pick: '⚡ <b>Boosts!</b> Tap a car to give it a burst of speed!', idle: 'Tap a car to boost it ⚡' },
};
function heliCarName(i) { return (hudNames[i] || (COLORS[i] && COLORS[i].name) || 'a car'); }
function heliCarTag(i) { const c = COLORS[i]; return c ? `<b style="color:${c.css}">${heliCarName(i)}</b>` : 'a car'; }
function heliMsg(m) {
  const hit = document.getElementById('heli-hit');
  if (m.t === 'heli') {
    const was = heliView.car;
    Object.assign(heliView, { k: m.k, n: m.n, name: m.name, riders: m.riders, mates: m.mates || [], car: Number.isInteger(m.car) ? m.car : -1, ship: !!m.ship, hits: m.hits || heliView.hits });
    const icon = m.ship ? '🚀' : '🚁';
    document.getElementById('heli-name').textContent = `${icon} ${heliView.me.toUpperCase()}${heliView.mates.length ? ' & ' + heliView.mates.join(' & ').toUpperCase() : ''}`;
    document.getElementById('heli').style.setProperty('--heli', heliCss(m.k));
    heliTally();
    if (was !== heliView.car && heliView.car >= 0 && heliView.phase === 'race' && heliView.drops) heliSay(`Now chasing ${heliCarTag(heliView.car)}!`, 2500);
  } else if (m.t === 'cool' && (m.k === 'drop' || m.k === 'gift' || m.k === 'boost')) heliView.cd[m.k === 'drop' ? 'bomb' : m.k] = performance.now() + m.s * 1000;
  else if (m.t === 'gave') {
    heliView.gifts = m.gifts || heliView.gifts + 1;
    heliSay(`${String(m.icon || '🎁')} ${heliCarTag(m.car)} caught a <b>${clean(m.name || 'weapon')}</b>! Thanks, ${heliView.me}!`, 3000);
    heliTally();
  } else if (m.t === 'zapped') {
    heliView.boosts = m.boosts || heliView.boosts + 1;
    heliSay(['⚡ ZOOM!', `⚡ ${heliCarTag(m.car)} is flying!`, '⚡ Whoosh! Go go go!'][heliView.boosts % 3], 2000);
    heliTally();
    try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
  }
  else if (m.t === 'msg') heliSay(clean(m.text), 2500);
  else if (m.t === 'hit') {
    heliView.hits = m.hits != null ? m.hits : heliView.hits + (m.n || 0);
    heliTally();
    const who = (m.cars || []).map(heliCarTag);
    hit.textContent = m.n ? `💥 BOOM! GOT ${(m.cars || []).map(i => heliCarName(i).toUpperCase()).join(' + ') || m.names.map(String).join(' + ').toUpperCase()}!` : 'So close!';
    hit.style.color = m.n ? '#ffeb3b' : '#b0bec5';
    hit.classList.add('show'); setTimeout(() => hit.classList.remove('show'), 1400);
    if (m.n) heliSay(heliView.hits === 1 ? `YES! You got ${who.join(' and ')}! 🎉 Your next bomb is nearly ready…` : ['Brilliant shot! 🎉', 'Kaboom! 💥', `Ha! ${who.join(' and ')} didn't see that coming!`, 'You\'re a natural! ⭐'][heliView.hits % 4], 3000);
    else heliSay(heliView.drops < 4 ? 'So close! Tap the road <b>just in front</b> of a car – they drive into it!' : ['Missed! Try again 💪', 'Nearly! 🙈', 'They dodged it! Sneaky…'][heliView.drops % 3], 3000);
    try { if (m.n && navigator.vibrate) navigator.vibrate([60, 40, 160]); } catch (e) {}
  }
}
function heliTally() { document.getElementById('heli-hits').textContent = `💥 ${heliView.hits}` + (heliView.gifts ? `  🎁 ${heliView.gifts}` : '') + (heliView.boosts ? `  ⚡ ${heliView.boosts}` : ''); }
// the "chase" buttons: one per car in the race
function heliChips() {
  const box = document.getElementById('heli-chips'), list = cars.filter(c => c.active);
  const key = list.map(c => c.i + ':' + heliCarName(c.i) + ':' + (c.alive ? 1 : 0)).join(',') + '|' + heliView.car;
  if (key === heliView.chipKey) return; heliView.chipKey = key;
  box.innerHTML = '<span class="lbl">CHASE</span>' + list.map(c => `<button class="hl-chip${c.i === heliView.car ? ' on' : ''}${c.alive ? '' : ' out'}" data-i="${c.i}" style="--c:${c.color.css}"><i></i>${heliCarName(c.i).toUpperCase()}</button>`).join('');
  box.querySelectorAll('.hl-chip').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); audio(); const i = Number(b.dataset.i);
    netSend({ t: 'chase', car: i }); heliView.car = i; heliView.chipKey = ''; heliSay(`OK! Chasing ${heliCarTag(i)} 🎯`, 2000);
  }));
}
function heliUiTick() {
  const nc = netClient, s = nc && nc.live && nc.snap ? nc.snap.s : 'menu', now = performance.now(), C = TUNING.chopper;
  const $ = id => document.getElementById(id);
  const live = !!(nc && nc.live && nc.snap && s !== 'menu');
  const icon = heliView.ship ? '🚀' : '🚁';
  // waiting screen
  $('heli-wait').style.display = live ? 'none' : 'flex';
  $('heli-fs').style.display = document.fullscreenElement || !document.documentElement.requestFullscreen ? 'none' : '';
  if (!live) {
    $('heli-wait-icon').textContent = icon;
    if (!nc) { $('heli-wait-t1').textContent = 'Climbing aboard…'; $('heli-wait-t2').textContent = document.getElementById('joinStatus').textContent || 'Joining room ' + (URLQ.get('room') || ''); }
    else { $('heli-wait-t1').textContent = `Hi ${heliView.me}! You're the pilot 🧑‍✈️`; $('heli-wait-t2').textContent = 'We take off when the next race starts. Then tap a car to drop a bomb on it!'; }
  }
  // the pilot talks you through it
  const phase = !live ? 'wait' : s === 'countdown' ? 'count' : s === 'race' ? 'race' : (s === 'roundEnd' || s === 'matchEnd') ? 'end' : s;
  if (phase !== heliView.phase) {
    heliView.phase = phase;
    if (phase === 'count') heliSay(`Hi <b>${heliView.me}</b>! I'm your pilot. When the race starts, <b>tap a car</b> to drop a bomb on it! 💣`, 6000);
    else if (phase === 'race') heliSay(heliView.drops ? `Here we go again! Tap a car! 💣` : `GO! <b>Tap a car</b> to bomb it! 👆`, 5000);
    else if (phase === 'end') heliSay(heliView.hits ? `Great flying, ${heliView.me}! You've hit <b>${heliView.hits}</b> car${heliView.hits === 1 ? '' : 's'} so far! ⭐` : `Nice flying, ${heliView.me}! Next race, aim just in front of the cars 😉`, 7000);
  }
  if (phase === 'race') {
    heliView.idle += 0.2;
    if (heliView.drops >= 3) heliSay('Psst… tap a car at the bottom to <b>chase someone else</b> 🎯', 4500, 'chips');
    if (heliView.drops >= 6 && heliView.ship) heliSay('Starport is FAST – aim well ahead of them! 🚀', 4000, 'fast');
    if (heliView.drops >= 5) heliSay('Tap 🎥 at the top to watch from <b>the side</b> or <b>behind</b>!', 4500, 'views');
    if (heliView.drops >= 2) heliSay('Try 🎁 and ⚡ on the right – you can <b>help</b> a car too!', 4500, 'powers');
    if (heliView.idle > 14 && heliView.cd[heliView.mode] < now) { heliView.idle = 0; heliSay(heliView.mode === 'bomb' ? ['Your bomb is ready! Tap a car! 👆', 'Go on, bomb someone! 😈', `Tap ${heliCarTag(heliView.car)} – I dare you!`][Math.floor(Math.random() * 3)] : HELI_POW[heliView.mode].idle, 3500); }
  }
  if (heliView.guideT < now) $('heli-guide').classList.add('hide');
  // each power button fills up as it reloads
  const full = { bomb: C.cooldown, gift: C.giftCd, boost: C.boostCd };
  for (const k of ['bomb', 'gift', 'boost']) {
    const left = Math.max(0, heliView.cd[k] - now) / 1000, b = $('heli-pow-' + k);
    b.style.setProperty('--fill', (100 - (left / full[k]) * 100).toFixed(0) + '%');
    b.classList.toggle('cool', left > 0);
    b.innerHTML = left > 0 ? `<b>${Math.ceil(left)}</b><span>${HELI_POW[k].label}</span>` : `<b>${HELI_POW[k].icon}</b><span>${HELI_POW[k].label}</span>`;
  }
  $('heli-powers').style.display = live ? '' : 'none';
  $('heli-chips').style.display = live ? '' : 'none';
  if (live) heliChips();
}
// where the chased car will be when a bomb lands (the yellow "drop zone")
function heliLead(c, out) {
  const g = c.mesh && c.mesh.group ? c.mesh.group.position : null; if (!g) return null;
  const w = TUNING.chopper.warn * 0.85;
  const x = g.x + c.vel.x * w, z = g.z + c.vel.y * w, sf = surfaceAt(x, z, g.y + 2);
  return out.set(x, sf.y, z);
}
function heliCarOkHere(c) { return c && c.active && c.alive && !c.falling && c.mesh.group.visible; }
// a tap on the view uses the picked power. A bomb lands on that spot – or, near a car, where that car
// is about to be. A weapon or a boost goes to the car nearest the tap.
function heliTap(sx, sy) {
  if (!netClient || !netClient.live || state !== 'race') return;
  heliView.idle = 0;
  const mode = heliView.mode;
  if (heliView.cd[mode] > performance.now()) { heliSay('Reloading… nearly there! ⏳', 1500); return; }
  const W = innerWidth, H = innerHeight;
  let best = null, bd = H * TUNING.chopper.assist * (mode === 'bomb' ? 1 : 2);
  for (const c of cars) {
    if (!heliCarOkHere(c)) continue;
    for (const p of [c.mesh.group.position, heliLead(c, hvW)]) {
      if (!p) continue;
      hvS.copy(p).project(camera); if (hvS.z > 1) continue;
      const d = Math.hypot((hvS.x + 1) / 2 * W - sx, (1 - hvS.y) / 2 * H - sy);
      if (d < bd) { bd = d; best = c; }
    }
  }
  if (mode !== 'bomb') {
    if (!best) { heliSay(`Tap right on a car to ${mode === 'gift' ? 'throw it a weapon 🎁' : 'boost it ⚡'}`, 2000); return; }
    heliRipple(sx, sy); heliUse(mode, best); return;
  }
  let g = null;
  if (best) g = heliLead(best, hvV);
  else { hvDir.set((sx / W) * 2 - 1, -(sy / H) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize(); g = rayGround(camera.position, hvDir, hvV); }
  if (!g) return;
  heliRipple(sx, sy);
  heliSend(g);
}
// the picked power's button pressed again: use it on the car you're chasing
function heliUseOnCar() {
  if (!netClient || !netClient.live || state !== 'race') return;
  heliView.idle = 0;
  if (heliView.cd[heliView.mode] > performance.now()) { heliSay('Reloading… nearly there! ⏳', 1500); return; }
  const c = cars[heliView.car];
  if (!heliCarOkHere(c)) return;
  if (heliView.mode !== 'bomb') { heliUse(heliView.mode, c); return; }
  const g = heliLead(c, hvV); if (g) heliSend(g);
}
function heliUse(mode, c) {
  netSend({ t: mode === 'gift' ? 'give' : 'zap', car: c.i });
  heliView.cd[mode] = performance.now() + 400; // until the host says how long the reload is
  if (mode === 'gift') heliSay(`🎁 Catch, ${heliCarTag(c.i)}!`, 1500);
}
function heliSend(g) {
  netSend({ t: 'drop', x: r2(g.x), z: r2(g.z), y: r2(g.y) });
  heliView.cd.bomb = performance.now() + 400; // until the host says how long the reload is
  heliView.drops++;
  if (heliView.drops === 1) heliSay('Bombs away! 💣 Watch the <b>red circle</b>…', 2500);
}
function heliRipple(x, y) {
  const r = document.createElement('div'); r.className = 'hl-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px';
  document.getElementById('heli').appendChild(r); setTimeout(() => r.remove(), 600);
}
function myChopperObj() {
  const nc = netClient; if (!nc) return null;
  for (const o of nc.objs.values()) { const r = String(o.userData.r || '').split(':'); if (r[0] === 'heli' && r[1] === String(heliView.k)) return o; }
  return null;
}
// every frame on the rider's phone (from netClientFrame): ride just behind the chopper's nose and look at the car
function chopperCamera(rdt) {
  const nc = netClient;
  for (const o of nc.objs.values()) if (o.userData.rotor) { o.userData.rotor.rotation.y += rdt * 28; o.userData.tail.rotation.x += rdt * 40; }
  // target rings flash red/white, faster as the bomb gets close
  let near = 0; for (const o of nc.objs.values()) if (o.userData.r === 'tgtfill') near = Math.max(near, o.scale.x / TUNING.chopper.radius);
  heliPulse(near);
  const h = myChopperObj();
  if (!h) return;
  // my own craft isn't drawn: the camera sits in it
  if (!h.userData.mine) { h.userData.mine = true; h.traverse(o => o.layers.set(1)); }
  const c = cars[heliView.car];
  if (heliCarOkHere(c)) {
    // the camera hangs off the car you're chasing, along the road: in front looking back, beside it, or behind it
    const g = c.mesh.group.position, k0 = c.idx, k1 = (k0 + Math.max(1, Math.round(4 / Math.max(0.1, SPACING)))) % N;
    let fx = P[k1].x - P[k0].x, fz = P[k1].z - P[k0].z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const sp = Math.hypot(c.vel.x, c.vel.y), v = heliView.view;
    let ox, oy, oz, lx, ly, lz;
    if (v === 'side') { const d = 4 + sp * 0.15; ox = fx * d + fz * 15; oz = fz * d - fx * 15; oy = 7; lx = fx * 5; lz = fz * 5; ly = 0.5; }
    else if (v === 'behind') { ox = -fx * 14; oz = -fz * 14; oy = 8; lx = fx * 9; lz = fz * 9; ly = 0; }
    else { const d = 18 + sp * 0.3; ox = fx * d + fz * 4; oz = fz * d - fx * 4; oy = 13; lx = ox * 0.3; lz = oz * 0.3; ly = 0; }
    hvW.set(ox, oy, oz); hvV.set(lx, ly, lz);
    if (heliView.camCar !== heliView.car || !heliView.camOn) { heliView.off.copy(hvW); heliView.loff.copy(hvV); heliView.camCar = heliView.car; heliView.camOn = true; }
    heliView.off.lerp(hvW, 1 - Math.exp(-4 * rdt)); heliView.loff.lerp(hvV, 1 - Math.exp(-4 * rdt));
    heliView.cp.copy(g).add(heliView.off);
    const floor = groundYAt(heliView.cp.x, heliView.cp.z, nearestOnTrack(heliView.cp.x, heliView.cp.z).i) + 3;
    if (heliView.cp.y < floor) heliView.cp.y = floor;
    heliView.lp.copy(g).add(heliView.loff);
  } else {
    // no car to chase (between races): ride in the chopper and look down the road
    hvW.copy(h.position); hvW.y -= 1;
    hvV.set(h.position.x, h.position.y - 14, h.position.z).addScaledVector(hvDir.set(0, 0, 1).applyQuaternion(h.quaternion).setY(0), -12);
    if (!heliView.camOn || heliView.cp.distanceTo(hvW) > 40) { heliView.cp.copy(hvW); heliView.lp.copy(hvV); heliView.camOn = true; }
    heliView.cp.lerp(hvW, 1 - Math.exp(-10 * rdt));
    heliView.lp.lerp(hvV, 1 - Math.exp(-6 * rdt));
    heliView.camCar = -1;
  }
  camera.position.copy(heliView.cp);
  camera.up.set(0, 1, 0);
  camera.lookAt(heliView.lp);
  const fov = 60;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, rdt * 6); camera.updateProjectionMatrix(); }
  // the finger shows new riders where to tap (until they've dropped a couple), and comes back when they go quiet
  const f = document.getElementById('heli-finger');
  const showF = state === 'race' && heliView.cd[heliView.mode] < performance.now() && (heliView.drops < 2 || heliView.idle > 10) && heliCarOkHere(c);
  if (showF && (heliView.mode === 'bomb' ? heliLead(c, hvS) : hvS.copy(c.mesh.group.position))) {
    hvS.project(camera);
    if (hvS.z < 1 && Math.abs(hvS.x) < 0.95 && Math.abs(hvS.y) < 0.95) { f.style.display = 'block'; f.style.left = ((hvS.x + 1) / 2 * innerWidth).toFixed(0) + 'px'; f.style.top = ((1 - hvS.y) / 2 * innerHeight).toFixed(0) + 'px'; }
    else f.style.display = 'none';
  } else f.style.display = 'none';
  // the yellow drop zone: where a tap on the chased car (or the DROP button) will land
  if (!heliView.zone) {
    heliView.zone = new T.Mesh(new T.RingGeometry(0.85, 1, 40), new T.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }));
    heliView.zone.rotation.x = -Math.PI / 2; heliView.zone.renderOrder = 3; scene.add(heliView.zone);
  }
  const z = heliView.zone, ready = state === 'race' && heliView.mode === 'bomb' && heliView.cd.bomb < performance.now() && heliCarOkHere(c);
  z.visible = ready && !!heliLead(c, hvS);
  if (z.visible) { z.position.set(hvS.x, hvS.y + 0.3, hvS.z); z.scale.setScalar(TUNING.chopper.radius * (0.9 + Math.sin(performance.now() / 160) * 0.08)); }
}

window.__chopper = { get choppers() { return choppers; }, get drops() { return drops; }, view: heliView, riders: chopperRiders, tap: heliTap };
if (URLQ.has('chopper') && URLQ.get('room')) chopperRiderStart();
