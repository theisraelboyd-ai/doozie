// ---------- Each weapon gets its own big moment (Quentin 12-19 18:49: "Full redesign on all weapons to be way
// more cool and fun. Mines, oil, machine gun and Nuke all need their own form of expression") ----------
//   NUKE   a yellow-and-black warning circle with a radiation sign and a red beam from the sky marks where it
//          will land, rings close in as it falls; the bomb is a fat yellow one with a fire trail. The bang
//          whites out the screen, a fireball dome swells, a dust wall races out and a mushroom cloud climbs
//          and rolls for a few seconds while bits rain down.
//   MINES  spikes pop out as it arms, it pings a red radar ring, and blinks faster and faster as a car
//          gets close. The bang is flat red shrapnel streaking out low, and its lid spins high into the air.
//   OIL    the slick splashes out and spreads with a wobble, its rainbow sheen swirls and it bubbles.
//          Cars that hit it throw up black spray and leave oily skid smears. Any explosion over a slick
//          sets it ALIGHT for a few seconds: cars driving through then catch fire (slowed, like the flamer).
//   GUN    the gun stays on the roof while it fires, brass cases fly out of its side and bounce on the road,
//          and the barrels glow hot orange and smoke once it stops.
// TUNING.fx.moments = 0 turns these off; TUNING.oilFire.on = 0 stops slicks catching fire.
TUNING.fx.moments = 1;
TUNING_RANGES.fx.moments = [0, 1, 1, 'Weapon moments: nuke, mine, oil, gun (0 = off)'];
TUNING.oilFire = { on: 1, life: 5, burn: 1.6 };
TUNING_RANGES.oilFire = { on: [0, 1, 1, 'Explosions set oil slicks alight'], life: [1, 12, 0.5, 'Burning slick lasts (s)'], burn: [0.5, 4, 0.1, 'Cars catch fire for (s)'] };
const wmOn = () => fxStyled() && TUNING.fx.moments;
let wmT = 0;
const wmR = (a, b) => a + Math.random() * (b - a);

// ----- moments travel to joined laptops as a burst() with a marker colour (old code draws nothing for it) -----
const WM_LOG = [], WM_MAGIC = 0x0badf1, WM_NAMES = ['nukeTarget', 'mineBoom', 'oilSplat', 'oilFire', 'oilSpray'];
function wmSend(name, x, y, z, a = 0) { burst(x, y, z, WM_MAGIC, 0, WM_NAMES.indexOf(name), a); }
const _wmBurst = burst;
burst = function (x, y, z, color, n, spd, up, life) {
  if (color !== WM_MAGIC) return _wmBurst.apply(this, arguments);
  WM_LOG.push(WM_NAMES[spd]); if (WM_LOG.length > 40) WM_LOG.shift();
  if (wmOn()) { const f = WM_DO[WM_NAMES[spd]]; if (f) try { f(+x, +y, +z, +up); } catch (e) {} }
  return _wmBurst.call(this, x, y, z, color, 0, spd, up, 0);
};

// ----- little canvas pictures -----
function wmCanvas(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
const WM_TEX = {
  stripes: wmCanvas(512, (x, s) => { // a hazard band round a ring: yellow and black chevrons
    x.translate(s / 2, s / 2);
    for (let i = 0; i < 36; i++) { x.fillStyle = i % 2 ? '#14161a' : '#ffc21a'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, s / 2, i / 36 * 6.283, (i + 1) / 36 * 6.283); x.fill(); }
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(0, 0, s * 0.43, 0, 6.283); x.fill();
  }),
  trefoil: wmCanvas(256, (x, s) => { // the radiation sign
    x.translate(s / 2, s / 2); x.fillStyle = 'rgba(255,194,26,0.9)'; x.beginPath(); x.arc(0, 0, s / 2, 0, 6.283); x.fill();
    x.fillStyle = '#14161a';
    for (let i = 0; i < 3; i++) { const a = i * 2.094 - Math.PI / 2; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, s * 0.44, a - 0.52, a + 0.52); x.closePath(); x.fill(); }
    x.fillStyle = 'rgba(255,194,26,1)'; x.beginPath(); x.arc(0, 0, s * 0.12, 0, 6.283); x.fill();
    x.fillStyle = '#14161a'; x.beginPath(); x.arc(0, 0, s * 0.08, 0, 6.283); x.fill();
  }),
  glowRing: wmCanvas(256, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }),
  beam: wmCanvas(64, (x, s) => { const g = x.createLinearGradient(0, 0, s, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }),
};
const wmFlat = (tex, color, opacity, add = false) => new T.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, blending: add ? T.AdditiveBlending : T.NormalBlending, toneMapped: false });
const wmDisc = (r) => new T.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2);
const WM_LIVE = []; // things with a lifetime: { t, life, tick(u, dt), end() }
function wmLive(o) { o.t = 0; WM_LIVE.push(o); return o; }

// ===== NUKE =====
const WM_NUKE_R = 17;
const WM_DO = {};
WM_DO.nukeTarget = (x, y, z, dur) => {
  const g = new T.Group(); g.position.set(x, y + 0.15, z); scene.add(g);
  const band = new T.Mesh(wmDisc(WM_NUKE_R), wmFlat(WM_TEX.stripes, 0xffffff, 0.95)); band.renderOrder = 3; g.add(band);
  const sign = new T.Mesh(wmDisc(6), wmFlat(WM_TEX.trefoil, 0xffffff, 0.85)); sign.position.y = 0.02; sign.renderOrder = 3; g.add(sign);
  const fill = new T.Mesh(wmDisc(WM_NUKE_R * 0.86), wmFlat(WM_TEX.glowRing, 0xff2a1a, 0.5, true)); fill.position.y = 0.01; g.add(fill);
  const closers = [0, 1, 2].map(() => { const m = new T.Mesh(wmDisc(1), wmFlat(WM_TEX.glowRing, 0xff3020, 0.9, true)); m.position.y = 0.05; g.add(m); return m; });
  const beam = new T.Mesh(new T.PlaneGeometry(1.6, 140), wmFlat(WM_TEX.beam, 0xff3020, 0.7, true)); beam.position.y = 70; g.add(beam);
  const beam2 = beam.clone(); beam2.rotation.y = Math.PI / 2; g.add(beam2);
  wmLive({ life: dur, tick(u, dt) {
    band.rotation.y += dt * (0.6 + u * 3); sign.rotation.y -= dt * 0.8;
    sign.scale.setScalar(1 + 0.12 * Math.sin(this.t * (6 + u * 14)));
    fill.material.opacity = 0.25 + 0.35 * u + 0.2 * Math.sin(this.t * (8 + u * 30));
    closers.forEach((m, i) => { const f = (this.t * (0.7 + u * 1.6) + i / 3) % 1; m.scale.setScalar(WM_NUKE_R * (2.4 - 1.4 * f)); m.material.opacity = 0.9 * f; });
    const fl = 0.5 + 0.5 * Math.sin(this.t * 40); beam.material.opacity = beam2.material.opacity = (0.35 + 0.4 * u) * (0.8 + 0.2 * fl);
    beam.scale.x = beam2.scale.x = 1 + u * 1.5;
    beam.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z); beam2.rotation.y = beam.rotation.y + Math.PI / 2;
    band.visible = u < 0.8 || Math.sin(this.t * 40) > 0; // flashes just before it lands
  }, end() { scene.remove(g); g.traverse(o => { if (o.material) o.material.dispose(); }); } });
};
// the bomb itself: fat, yellow, a black nose and black trefoil fins
const WM_NUKE_GEO = lookGeo([
  [new T.SphereGeometry(0.62, 22, 14), 0xffc21a, [0, 0, 0], [1, 1, 1.5]], [cyl(0.64, 0.14, 22), 0x14161a, [0, 0, 0.35], [1, 1, 1], X90], [cyl(0.64, 0.14, 22), 0x14161a, [0, 0, -0.35], [1, 1, 1], X90],
  [new T.SphereGeometry(0.3, 14, 10), 0x14161a, [0, 0, 0.82]], [cyl(0.3, 0.6, 16, 0.18), 0x3a4048, [0, 0, -1.05], [1, 1, 1], X90],
  ...[0, 1, 2, 3].map(q => { const a = q * Math.PI / 2 + Math.PI / 4; return [new T.BoxGeometry(0.05, 0.7, 0.5), 0x14161a, [Math.sin(a) * 0.45, Math.cos(a) * 0.45, -1.05], [1, 1, 1], [0, 0, -a]]; }),
]);
function wmNukeShells(dt) {
  if (!netClient) for (const s of shots) if (s.nuke && !s._wm) { // tell every screen where it's going to land
    s._wm = 1; const ty = groundAt(s.tx, s.tz, undefined, s.yRef); wmSend('nukeTarget', s.tx, ty, s.tz, s.dur);
  }
  if (!netClient) for (const s of shots) if (s.nuke && wmOn()) { if (s.ring) s.ring.visible = false; if (s.fill) s.fill.visible = false; } // our circle replaces the plain red one
  for (const m of WS_TRAIL) { // big shells are nukes (joined laptops only see the size)
    if (m.userData.wsKind !== 'shell' || m.scale.x < 2) continue;
    if (!m.userData.wmNuke && TUNING.models.styled) { m.userData.wmNuke = 1; m.geometry = WM_NUKE_GEO; m.scale.setScalar(m.scale.x * 0.85); }
    if (!wmOn()) continue;
    m.rotateZ(dt * 5);
    for (let i = 0; i < fxCount(3); i++) fxEmit({ add: true, kind: 'fire', x: m.position.x + wmR(-0.4, 0.4), y: m.position.y + wmR(-0.4, 0.4), z: m.position.z + wmR(-0.4, 0.4), vy: 1, drag: 0.5, life: wmR(0.3, 0.6), s0: 2.4, s1: 0.8, c0: 0xffe9a0, c1: 0xff4a00, a0: 0.9 });
  }
}
// the flash that whites out the screen
const WM_FLASH = (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#fffaf0;opacity:0;pointer-events:none;z-index:50'; document.body.appendChild(d); return d; })();
let wmFlashA = 0;
function wmNukeBoom(x, y, z) {
  wmFlashA = 1;
  if (typeof camShake !== 'undefined') camShake = Math.max(camShake, TUNING.weapons.shake * 2.6);
  // a fireball dome that swells and fades
  const dome = new T.Mesh(new T.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
  dome.position.set(x, y, z); scene.add(dome);
  wmLive({ life: 1.1, tick(u) { const e = 1 - (1 - u) * (1 - u); dome.scale.set(26 * e + 1, 18 * e + 1, 26 * e + 1); dome.material.opacity = 1 - u; dome.material.color.setHSL(0.1 - u * 0.06, 1, 0.85 - u * 0.4); }, end() { scene.remove(dome); dome.geometry.dispose(); dome.material.dispose(); } });
  // a wall of dust racing out along the ground
  for (let i = 0; i < fxCount(60); i++) { const a = i / 60 * 6.283 + wmR(0, 0.1); fxEmit({ kind: 'puff', x: x + Math.cos(a) * 3, y: y + 1, z: z + Math.sin(a) * 3, vx: Math.cos(a) * wmR(30, 40), vy: wmR(0.5, 2.5), vz: Math.sin(a) * wmR(30, 40), drag: 1.1, life: wmR(1.8, 2.6), s0: 3, s1: 9, c0: 0xd9c7a8, c1: 0xece4d8, a0: 0.75 }); }
  // the mushroom cloud: a stem and a rolling cap, fed for a few seconds
  wmLive({ life: 3.6, acc: 0, tick(u, dt) {
    this.acc += dt * 90 * TUNING.fx.amount;
    const top = 6 + 30 * Math.min(1, u * 1.6);
    while (this.acc >= 1) {
      this.acc -= 1;
      const a = Math.random() * 6.283, h = Math.random();
      if (u < 0.8) fxEmit({ kind: 'puff', x: x + Math.cos(a) * 2.2, y: y + h * top, z: z + Math.sin(a) * 2.2, vx: Math.cos(a) * 0.8, vy: 7, vz: Math.sin(a) * 0.8, drag: 0.7, life: wmR(1.4, 2), s0: 6, s1: 9, c0: h < 0.3 ? 0xff7a2a : 0x8a7262, c1: 0xb8aca0, a0: 0.85 });
      const rr = wmR(5, 11); // the cap rolls: out along the top, then curls down
      fxEmit({ kind: 'puff', x: x + Math.cos(a) * rr * 0.5, y: y + top, z: z + Math.sin(a) * rr * 0.5, vx: Math.cos(a) * rr * 0.9, vy: wmR(1, 4), vz: Math.sin(a) * rr * 0.9, drag: 0.6, life: wmR(2, 3), s0: 6, s1: 12, c0: u < 0.4 ? 0xffa040 : 0x9a8878, c1: 0xcfc6bc, a0: 0.9 });
      if (Math.random() < 0.5 && u < 0.6) fxEmit({ add: true, kind: 'fire', x: x + Math.cos(a) * rr * 0.4, y: y + top - 2, z: z + Math.sin(a) * rr * 0.4, vx: Math.cos(a) * 4, vy: 2, vz: Math.sin(a) * 4, drag: 0.5, life: 0.9, s0: 6, s1: 10, c0: 0xffd070, c1: 0xff3a00, a0: 0.7 * (1 - u) });
    }
    if (u > 0.15 && !this.ring) { this.ring = 1; wsRing(x, y + top * 0.55, z, 16, 0xfff0e0, 0xffffff, 0xd8d0c8, true); } // a ring of cloud round the stem
  } });
  fxDebris(x, y, z, fxCount(20), 22);
  wsRing(x, y, z, 40, 0xffd8a0, 0xffffff, 0xff9040);
}
const _wmBoom = boomFx;
boomFx = function (x, y, z, R) { const r = _wmBoom.apply(this, arguments); if (wmOn() && R >= 20) wmNukeBoom(x, y, z); return r; };

// ===== MINES =====
const WM_SPIKE_GEO = (() => { const P = []; for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; P.push([new T.ConeGeometry(0.07, 0.42, 8), 'chrome', [Math.cos(a) * 0.62, 0.32, Math.sin(a) * 0.62], [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2]]); } return sbMerge(P).chrome; })();
const WM_LID_GEO = (() => { const g = sbMerge([[cyl(0.5, 0.16, 20, 0.62), 'trim', [0, 0, 0]], [new T.SphereGeometry(0.22, 14, 8, 0, 6.29, 0, Math.PI / 2), 'chrome', [0, 0.08, 0]]]); return g; })();
const WM_MINES = new Set();
const _wmHaz = makeHazardMesh;
makeHazardMesh = function (kind) {
  const m = _wmHaz.apply(this, arguments);
  if (kind === 'mine' && TUNING.models.styled) {
    const sp = new T.Mesh(WM_SPIKE_GEO, WS.chrome); sp.position.y = -0.18; sp.scale.setScalar(0.01); m.add(sp);
    const ping = new T.Mesh(wmDisc(1), wmFlat(WM_TEX.glowRing, 0xff2a1a, 0, true)); ping.position.y = -0.12; m.add(ping);
    m.userData.wm = { sp, ping, born: wmT }; WM_MINES.add(m);
  }
  if (kind === 'oil' && TUNING.models.styled) { m.userData.wmOil = { born: wmT }; WM_OILS.add(m); m.scale.setScalar(0.2); }
  return m;
};
function wmMines(dt) {
  for (const m of WM_MINES) {
    if (!m.parent) { WM_MINES.delete(m); continue; }
    const u = m.userData.wm, age = wmT - u.born, arm = Math.min(1, Math.max(0, (age - 0.3) / 0.5));
    u.sp.scale.setScalar(Math.max(0.01, arm < 1 ? arm * 1.25 - 0.25 * arm * arm * arm : 1)); u.sp.rotation.y += dt * (arm < 1 ? 8 : 0.3);
    let near = 99; for (const c of cars) if (c.active && c.alive) near = Math.min(near, Math.hypot(c.pos.x - m.position.x, c.pos.z - m.position.z));
    const rate = near < 9 ? 6 + (9 - near) * 3 : 3; // blinks and pings faster as a car gets close
    u.ph = (u.ph || 0) + dt * rate;
    if (m.userData.led) m.userData.led.visible = arm >= 1 && Math.sin(u.ph * 3.14) > 0;
    const f = (u.ph / 3) % 1; u.ping.scale.setScalar(0.6 + 3.4 * f); u.ping.material.opacity = arm >= 1 && wmOn() ? 0.8 * (1 - f) * (near < 9 ? 1 : 0.5) : 0;
  }
}
WM_DO.mineBoom = (x, y, z) => {
  fxEmit({ add: true, kind: 'glow', x, y: y + 0.5, z, life: 0.15, s0: 4, s1: 14, c0: 0xffffff, c1: 0xff3020, a0: 1 });
  for (let i = 0; i < fxCount(46); i++) { // shrapnel: hot streaks flying out low and flat
    const a = Math.random() * 6.283, s = wmR(22, 38);
    fxEmit({ add: true, kind: 'glow', x, y: y + 0.6, z, vx: Math.cos(a) * s, vy: wmR(0.5, 5), vz: Math.sin(a) * s, grav: -14, drag: 1.8, life: wmR(0.35, 0.6), s0: 0.6, s1: 0.15, c0: 0xffffff, c1: 0xff4a20, a0: 1 });
  }
  for (let i = 0; i < fxCount(18); i++) { const a = i / 18 * 6.283; fxEmit({ kind: 'puff', x, y: y + 0.4, z, vx: Math.cos(a) * 14, vy: 1, vz: Math.sin(a) * 14, drag: 1.4, life: 1.2, s0: 1, s1: 3.5, c0: 0x5a5450, c1: 0xa8a098, a0: 0.8 }); }
  const lid = new T.Mesh(WM_LID_GEO.trim, WS.trim), dome = new T.Mesh(WM_LID_GEO.chrome, WS.chrome); lid.add(dome); lid.position.set(x, y + 0.4, z); scene.add(lid);
  const v = new T.Vector3(wmR(-3, 3), 24, wmR(-3, 3)), spin = new T.Vector3(wmR(8, 14), wmR(-4, 4), wmR(6, 12));
  wmLive({ life: 2.6, tick(u, dt) {
    v.y -= 26 * dt; lid.position.addScaledVector(v, dt); lid.rotation.x += spin.x * dt; lid.rotation.z += spin.z * dt;
    if (lid.position.y < y + 0.1 && v.y < 0) { lid.position.y = y + 0.1; v.y = Math.abs(v.y) * 0.3; v.x *= 0.5; v.z *= 0.5; spin.multiplyScalar(0.4); }
    if (Math.random() < 0.6 && u < 0.5) fxEmit({ kind: 'puff', x: lid.position.x, y: lid.position.y, z: lid.position.z, life: 0.7, s0: 0.4, s1: 1.2, c0: 0x4a4440, a0: 0.6 });
  }, end() { scene.remove(lid); } });
  wsRing(x, y, z, 10, 0xff5a30, 0xffd0a0, 0xff3010);
};

// ===== OIL =====
const WM_OILS = new Set();
function wmOils(dt) {
  for (const m of WM_OILS) {
    if (!m.parent) { WM_OILS.delete(m); continue; }
    const u = m.userData.wmOil, age = wmT - u.born;
    if (!netClient && age < 0.7) { const e = age / 0.7; m.scale.setScalar(0.2 + 0.8 * (1 + Math.sin(e * Math.PI) * 0.18) * e); } // splashes out wider, settles back (the size is sent to joined laptops)
    else if (!netClient && m.scale.x !== 1 && age >= 0.7) m.scale.setScalar(1);
    m.rotation.z += dt * 0.05; // the sheen slowly swirls
    if (wmOn() && Math.random() < dt * 3) { const a = Math.random() * 6.283, r = Math.random() * 2.4 * m.scale.x; fxEmit({ kind: 'puff', x: m.position.x + Math.cos(a) * r, y: m.position.y + 0.1, z: m.position.z + Math.sin(a) * r, vy: 0.4, life: 0.45, s0: 0.2, s1: 0.5, c0: 0x2a2c30, a0: 0.9 }); } // a bubble pops
  }
}
WM_DO.oilSplat = (x, y, z) => {
  for (let i = 0; i < fxCount(30); i++) { const a = Math.random() * 6.283, s = wmR(4, 11); fxEmit({ kind: 'puff', x, y: y + 0.4, z, vx: Math.cos(a) * s, vy: wmR(3, 8), vz: Math.sin(a) * s, grav: -24, drag: 0.4, life: wmR(0.45, 0.8), s0: 0.6, s1: 0.3, c0: 0x0c0d10, c1: 0x1a1c20, a0: 1, a1: 0.8 }); }
};
WM_DO.oilSpray = (x, y, z, ci) => { // a car skids into it: black spray, then oily smears behind it for a second
  for (let i = 0; i < fxCount(36); i++) { const a = Math.random() * 6.283, s = wmR(3, 9); fxEmit({ kind: 'puff', x, y: y + 0.5, z, vx: Math.cos(a) * s, vy: wmR(4, 10), vz: Math.sin(a) * s, grav: -24, drag: 0.3, life: wmR(0.5, 0.9), s0: 0.9, s1: 0.5, c0: 0x0c0d10, a0: 1, a1: 0.8 }); }
  const c = cars[ci]; if (!c) return;
  wmLive({ life: 1.3, tick(u) {
    if (!c.alive) return; const gy = c.mesh.group.position.y;
    for (const sd of [-1, 1]) if (Math.random() < 0.8) { const h = c.h, sx = Math.cos(h) * sd * 1.1, sz = -Math.sin(h) * sd * 1.1; fxEmit({ kind: 'puff', x: c.pos.x + sx - Math.sin(h) * 1.4, y: gy + 0.15, z: c.pos.z + sz - Math.cos(h) * 1.4, vy: 0.2, drag: 1, life: 1.6, s0: 0.9, s1: 1.3, c0: 0x101114, a0: 0.75 * (1 - u) }); }
  } });
};
WM_DO.oilFire = (x, y, z, life) => {
  fxEmit({ add: true, kind: 'glow', x, y: y + 1, z, life: 0.3, s0: 4, s1: 12, c0: 0xffd070, c1: 0xff4a00, a0: 0.9 });
  wmLive({ life, acc: 0, tick(u, dt) {
    this.acc += dt * 110 * TUNING.fx.amount * (1 - u * 0.6);
    while (this.acc >= 1) {
      this.acc -= 1; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 2.9;
      fxEmit({ add: true, kind: 'fire', x: x + Math.cos(a) * r, y: y + 1.1, z: z + Math.sin(a) * r, vx: wmR(-0.5, 0.5), vy: wmR(2.5, 5), vz: wmR(-0.5, 0.5), drag: 0.3, life: wmR(0.5, 0.9), s0: wmR(2, 3.2), s1: 0.8, c0: 0xffa030, c1: 0xe02a00, a0: 0.85 });
      if (Math.random() < 0.08) fxEmit({ add: true, kind: 'glow', x: x + Math.cos(a) * r, y: y + 0.6, z: z + Math.sin(a) * r, life: 0.25, s0: 5, s1: 6, c0: 0xffb050, c1: 0xff5a10, a0: 0.5 });
      if (Math.random() < 0.15) fxEmit({ kind: 'puff', x: x + Math.cos(a) * r, y: y + 2.5, z: z + Math.sin(a) * r, vy: 4, drag: 0.3, life: 1.6, s0: 1.2, s1: 3.5, c0: 0x2a2624, c1: 0x6a6460, a0: 0.6 });
    }
  } });
};
// explosions light up slicks they reach
const _wmBlast = blast;
blast = function (x, z, R) {
  const r = _wmBlast.apply(this, arguments);
  if (!netClient && TUNING.oilFire.on && TUNING.models.styled) for (const h of hazards) {
    if (h.kind !== 'oil' || h.fire > 0 || Math.hypot(h.x - x, h.z - z) > (R || 8) + 3) continue;
    const L = TUNING.oilFire.life; h.fire = L; h.life = Math.min(h.life, h.t + L + 0.3);
    wmSend('oilFire', h.x, h.m.position.y, h.z, L);
  }
  return r;
};
// the host: new slicks splash, cars that hit one spray, burning slicks set cars alight, mines that went off
const wmSeen = new WeakSet(), wmMinesLive = new Map();
function wmHazards(dt) {
  if (netClient) return;
  const live = new Set();
  for (const h of hazards) {
    if (!wmSeen.has(h)) { wmSeen.add(h); if (h.kind === 'oil') wmSend('oilSplat', h.x, h.m.position.y, h.z); }
    if (h.kind === 'mine') { live.add(h); wmMinesLive.set(h, [h.x, h.m.position.y - 0.18, h.z, h.t < h.life - 0.05]); }
    if (h.kind === 'oil' && h.fire > 0) {
      h.fire -= dt; h.m.material.color && h.m.material.color.lerp(_wmBurnt, Math.min(1, dt * 0.8)); // charred as it burns
      for (const o of cars) if (o.active && o.alive && !o.falling && !(o.burn > 0) && Math.hypot(o.pos.x - h.x, o.pos.z - h.z) < 3.4 && sameLevel(o, h.m.position.y) && !shielded(o)) { o.burn = TUNING.oilFire.burn; rumble(o, 0.4, 0.8, 300); }
    }
  }
  for (const [h, p] of wmMinesLive) if (!live.has(h)) { wmMinesLive.delete(h); if (p[3] && state === 'race') wmSend('mineBoom', p[0], p[1], p[2]); }
  for (const c of cars) { // the moment a car starts sliding on oil
    const was = c._wmSlip || 0; c._wmSlip = c.slip;
    if (c.slip > 1.2 && was <= 0 && c.alive) wmSend('oilSpray', c.pos.x, c.mesh.group.position.y, c.pos.z, c.i);
  }
}
const _wmBurnt = new T.Color(0x553322);

// ===== MACHINE GUN =====
// brass cases: one instanced mesh, each case tumbles and bounces on the road
const WM_BRASS_N = 120;
const WM_BRASS = (() => {
  const m = new T.InstancedMesh(cyl(0.08, 0.26, 8), new T.MeshStandardMaterial({ color: 0xe0a83a, metalness: 0.9, roughness: 0.25, emissive: 0x3a2400 }), WM_BRASS_N);
  m.count = 0; m.frustumCulled = false; m.castShadow = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); return { m, P: [] };
})();
const _wmM = new T.Matrix4(), _wmQ = new T.Quaternion(), _wmE = new T.Euler(), _wmS1 = new T.Vector3(1, 1, 1), _wmP = new T.Vector3(), _wmV = new T.Vector3();
function wmBrass(car) {
  const h = car.mount || (car._ws && car._ws.held); if (!h || !h.userData.model) return;
  const w = h.userData.model; w.updateWorldMatrix(true, false);
  const p = w.localToWorld(_wmP.set(0.62, 0.62, -0.1)), side = _wmV.set(1, 0, 0).applyQuaternion(h.quaternion);
  if (WM_BRASS.P.length >= WM_BRASS_N) WM_BRASS.P.shift();
  WM_BRASS.P.push({ p: p.clone(), v: new T.Vector3(side.x * wmR(4, 7) + car.vel.x * 0.8, wmR(4, 7), side.z * wmR(4, 7) + car.vel.y * 0.8), r: new T.Vector3(wmR(0, 6), wmR(0, 6), 0), w: new T.Vector3(wmR(10, 20), wmR(-8, 8), wmR(10, 20)), t: 0, floor: car.mesh.group.position.y + 0.06, b: 0 });
}
function wmBrassTick(dt) {
  const B = WM_BRASS; if (!B.m.parent && B.P.length) scene.add(B.m);
  let n = 0;
  for (const c of B.P) {
    c.t += dt; if (c.t > 1.6) continue;
    c.v.y -= 24 * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt);
    if (c.p.y < c.floor) { c.p.y = c.floor; c.v.y = Math.abs(c.v.y) * 0.4; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.6); if (c.b++ > 3) { c.v.set(0, 0, 0); c.w.set(0, 0, 0); c.r.x = Math.PI / 2; } }
    _wmM.compose(c.p, _wmQ.setFromEuler(_wmE.set(c.r.x, c.r.y, c.r.z)), _wmS1); B.m.setMatrixAt(n++, _wmM);
  }
  B.P = B.P.filter(c => c.t <= 1.6);
  B.m.count = n; B.m.instanceMatrix.needsUpdate = true;
}
// which car fired each new round (works on joined laptops too: they see the rounds, not the trigger)
const wmRounds = new WeakSet();
function wmGun(dt) {
  for (const b of FX.bullets) {
    if (wmRounds.has(b)) continue; wmRounds.add(b);
    let best = null, bd = 6;
    for (const c of cars) { if (!c.alive) continue; const d = Math.hypot(c.pos.x - b.position.x, c.pos.z - b.position.z); if (d < bd) { bd = d; best = c; } }
    if (best) { best._wmGunAt = wmT; if (wmOn()) wmBrass(best); }
  }
  for (const c of cars) { // hot barrels: glow while firing, cool and smoke after
    const h = c.mount && c.mount.userData.id === 'gun' ? c.mount : c._ws && c._ws.held; const w = h && h.userData.model; if (!w || !w.userData.spinZ) continue;
    const firing = wmT - (c._wmGunAt ?? -9) < 0.15;
    const u = w.userData; u.heat = Math.max(0, Math.min(1, (u.heat || 0) + (firing ? dt * 0.9 : -dt * 0.4)));
    if (!u.hotMat) { u.hotMat = WS.trim.clone(); u.hotMat.emissive = new T.Color(0xff5a10); w.userData.spinZ.traverse(o => { if (o.isMesh && o.material === WS.trim) o.material = u.hotMat; }); }
    u.hotMat.emissiveIntensity = u.heat * u.heat * 2.2 * (wmOn() ? 1 : 0);
    if (!firing && u.heat > 0.25 && wmOn() && Math.random() < u.heat * 0.5) { const p = w.localToWorld(_wmP.set(0, 0.52, 1.5)); fxEmit({ kind: 'puff', x: p.x, y: p.y, z: p.z, vy: 1.6, drag: 0.4, life: 1.2, s0: 0.3, s1: 1.2, c0: 0xdcdcdc, a0: 0.5 }); }
  }
}

// ----- every frame -----
const _wmUpdate = updateWeaponFx;
updateWeaponFx = function (dt) {
  const r = _wmUpdate.apply(this, arguments);
  wmT += dt;
  wmNukeShells(dt); wmMines(dt); wmOils(dt); wmHazards(dt); wmGun(dt); wmBrassTick(dt);
  for (let i = WM_LIVE.length - 1; i >= 0; i--) { const o = WM_LIVE[i]; o.t += dt; const u = Math.min(1, o.t / o.life); if (o.tick) o.tick(u, dt); if (u >= 1) { if (o.end) o.end(); WM_LIVE.splice(i, 1); } }
  if (wmFlashA > 0) { wmFlashA = Math.max(0, wmFlashA - dt * 1.4); WM_FLASH.style.opacity = (wmFlashA * wmFlashA * 0.9).toFixed(3); }
  return r;
};
const _wmClear = clearWeaponFx;
clearWeaponFx = function () {
  _wmClear.apply(this, arguments);
  for (const o of WM_LIVE) if (o.end) o.end(); WM_LIVE.length = 0;
  WM_BRASS.P.length = 0; WM_BRASS.m.count = 0; wmFlashA = 0; WM_FLASH.style.opacity = 0;
};
window.__moments = { log: WM_LOG, WM_DO, send: wmSend, boom: (x, y, z, R) => boomFx(x, y, z, R, 0xffffff), ground: (x, z) => groundAt(x, z), live: WM_LIVE, brass: WM_BRASS, mines: WM_MINES, oils: WM_OILS };
