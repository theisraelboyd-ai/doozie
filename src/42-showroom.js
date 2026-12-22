// ---------- Showroom: every car and every weapon, one at a time (Quentin 12-21: "Can I see each after being upgraded?") ----------
// Open the game with ?showroom (or ?showroom=<track id>, e.g. ?showroom=starport). It runs a normal race on that
// track with four computer cars, but parks them on a straight and stages each thing on its own:
//   Cars:    the car turns slowly on the spot, then drives off with the chase camera, then the next car.
//   Weapons: RED holds the weapon on its roof, fires it at the other three cars, and the camera watches it land.
// It tours by itself (good for leaving on the TV or a phone). Pad: D-pad left/right = previous/next, A = again,
// D-pad up = cars/weapons, Y = pause the tour, D-pad down = drive it yourself (RT/LT/A/X as normal; Y = next,
// D-pad down = back to the tour). Keys: arrows, Enter, Tab, P, G. The buttons on the panel work by touch too.
// Nothing here changes a real race: every hook below passes straight through unless the showroom is on.
const SHOWROOM = { on: false, page: 'cars', i: 0, t: 0, auto: true, drive: false, k0: 0, base: 0, cam: new T.Vector3(), look: new T.Vector3(), camOk: false, el: null, prev: {}, padPrev: {} };
// one entry per car: turntable seconds, then driving seconds
const SR_CAR = { spin: 5, drive: 7 };
const srCars = () => CAR_ORDER.filter(t => t !== 'random'); // the five cars, then the funny vehicles (43-vehicles.js)
const SR_BIG = { monster: 1.35, van: 1.12, lorry: 1.75, tractor: 1.12, bike: 0.85, ufo: 1.15 }; // turntable distance per body
// one entry per weapon, in the order they show. tg: target cars as [metres ahead (- = behind), metres to the side];
// thr: throttle for RED and for the targets; fire: seconds at which RED uses it (one per shot); len: seconds on show;
// cam: [metres behind RED (- = in front, looking back), to the side, up, look this far ahead of RED]
const SR_WEAPONS = [
  { id: 'missile', tg: [[22, 0], [27, -4], [27, 4]], fire: [1.4], len: 5.5, cam: [9, 4.5, 4.2, 11], look: 'The launcher kicks back, a smoke trail, then the fireball, sparks and debris' },
  { id: 'homing', tg: [[24, -5], [29, 5], [34, 0]], thr: [0, 0.3], fire: [1.6], len: 6.5, cam: [9, -5, 5, 13], look: 'A red laser locks on first, then the missile curves to find its car' },
  { id: 'gun', tg: [[13, 0], [17, -3.5], [17, 3.5]], fire: [1.2], len: 5, cam: [7, 4, 3.6, 8], look: 'The gun lifts up, barrels glow hot, brass cases spill out, sparks on the car it hits' },
  { id: 'flame', tg: [[-8, 0], [-12, -3.5], [-12, 3.5]], thr: [1, 1], fire: [0.9], len: 4.5, cam: [3, 12, 5, -4], look: 'An afterburner: RED shoots forward and the cars behind get the flames' },
  { id: 'mortar', tg: [[22, 0], [27, -4], [32, 4]], fire: [1.2, 2.2, 3.2], len: 7.5, cam: [9, 8, 8, 15], look: 'Three shells lob high, a red target fills up where each will land' },
  { id: 'drum', tg: [[-14, 0], [-18, -3.5], [-18, 3.5]], thr: [0, 0.25], fire: [1], len: 7, cam: [-8, 9, 6, -8], look: 'A drum rolls out the back with its fuse fizzing and beeping, then a big bang' },
  { id: 'oil', tg: [[-11, 0], [-15, -3], [-15, 3]], thr: [0.35, 0.45], fire: [0.7], len: 6, cam: [1, -11, 6, -8], look: 'A glossy slick splashes out behind; cars that hit it spin and smear black' },
  { id: 'mine', blind: true, tg: [[-20, 0], [-25, 0.5], [-24, 3.5]], thr: [0.38, 0.42], fire: [0.6, 1.3], len: 6.5, cam: [0, 14, 7, -13], look: 'Spikes pop out as it arms, a red radar ping that blinks faster as cars get near' },
  { id: 'shock', tg: [[7, 0], [0, -7], [0, 7], [-7, 0]], fire: [1.4], len: 4.5, cam: [11, 6, 9, 0], look: 'A blue ring bursts out and throws every car near RED away' },
  { id: 'shield', tg: [[-22, 0], [-29, -2], [-36, 2]], thr: [0, 1], fire: [0.5], len: 7, cam: [-10, 8, 5.5, -9], look: 'A glassy bubble with a rim of light; cars that drive into RED bounce off' },
  { id: 'ram', blind: true, tg: [[24, 0], [29, -3], [29, 3]], thr: [1, 0], fire: [0.6], len: 5, cam: [10, 5, 4.5, 14], look: 'A glowing plough on the nose and a shove forward; RED bulldozes through' },
  { id: 'punch', tg: [[0, 3.8], [0.5, -3.8], [30, 0]], thr: [0.35, 0.35], fire: [1.2, 2.4], len: 4.5, cam: [9, 0.01, 6.5, 2], look: 'A boxing glove on a spring shoves the car alongside, both sides' },
  { id: 'swarm', tg: [[26, -6], [32, 6], [38, 0]], thr: [0, 0.3], fire: [1.4], len: 7, cam: [10, 5, 6.5, 16], look: 'Four little missiles fan out, each one locks on to a car' },
  // each funny vehicle's own weapon, shown on that vehicle (veh)
  { id: 'jack', veh: 'lorry', tg: [[16, 0], [22, -3], [28, 3]], thr: [0.4, 0.2], fire: [1.4, 3.4], len: 6, cam: [12, 6, 5, 16], look: 'BRRRR! The lorry\'s super air horn sends a shock wave down the road and throws every car in front aside' },
  { id: 'hay', veh: 'tractor', tg: [[24, 0], [30, -3], [36, 3]], fire: [1.0, 2.0, 3.0], len: 7, cam: [9, 5, 5, 14], look: 'Three round hay bales roll off the tractor\'s loader and bowl down the road' },
  { id: 'bell', veh: 'bike', tg: [[10, 0], [13, -2.5], [13, 2.5]], thr: [0.5, 0.15], fire: [1.2], len: 6, cam: [8, 4, 3.5, 10], look: 'Ding-ding! The cars in front of the bicycle are blown aside, then the rider pedals like mad' },
  { id: 'kick', veh: 'horse', tg: [[-5, 0], [-7, -2.5], [-7, 2.5]], fire: [1.4, 3.4], len: 5.5, cam: [-2, 10, 4.5, -4], look: 'The horse bucks: both back legs kick out and the cars behind go flying' },
  { id: 'beam', veh: 'ufo', tg: [[18, 0], [30, -4], [30, 4]], fire: [1.2], len: 6, cam: [10, 6, 6, 12], look: 'The spaceship\'s beam lifts the car ahead off the road, spins it and drops it with no speed' },
  { id: 'nuke', tg: [[44, 0], [48, -4], [48, 4]], fire: [1.2], len: 10, cam: [16, 12, 13, 26], look: 'Hazard circle and a sky beam on the target, a white flash, fireball dome, dust wall and mushroom cloud' },
];
function srStraight() { // the straightest, flattest stretch of the lap (90 m of road), where everything is staged
  const a = Math.round(55 / SPACING), b = Math.round(45 / SPACING), step = Math.max(1, Math.round(3 / SPACING));
  let best = 0, bs = Infinity;
  for (let k = 0; k < N; k += step) {
    let s = 0;
    for (let j = -b; j <= a; j += step) {
      const p = ((k + j) % N + N) % N, q = ((k + j + step) % N + N) % N;
      s += Math.abs(Math.atan2(TAN[q].x, TAN[q].z) - Math.atan2(TAN[p].x, TAN[p].z)) % (Math.PI * 2) * 8 + Math.abs(GRADE[p] || 0) * 2 + Math.abs((GRADE[q] || 0) - (GRADE[p] || 0)) * 20 + (NARROW[p] || 0) * 3;
    }
    if (s < bs) { bs = s; best = k; }
  }
  return best;
}
function srPut(c, along, lat) { // a car on the straight: metres along the road from the staging spot, metres to the side
  const k = ((SHOWROOM.k0 + Math.round(along / SPACING)) % N + N) % N;
  c.idx = k; c.pos.set(P[k].x + NRM[k].x * lat, 0, P[k].z + NRM[k].z * lat); c.h = Math.atan2(TAN[k].x, TAN[k].z);
  c.vel.set(0, 0); c.y = 0; c.vy = 0; settleCar(c); c.alive = true; c.falling = false; c.lost = false; c.off = 0; c.gapT = 0; c.warn = 0; c.spin = 0; c.boostCd = 0;
  c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = true; c.mesh.group.rotation.set(0, c.h, 0);
  c.prog = SHOWROOM.base + Math.round(along / SPACING);
}
function srHidePickups() { for (const e of crates) { e.gone = 1e9; e.m.visible = false; } }
function srArm(c, id) { c.item = id; c.ammo = ITEMS[id].ammo; c.holdT = 0; wsfx('pickup', c, 1); phoneItem(c); } // like giveItem, without the big icon over the car
function srWeapon() { return SR_WEAPONS[SHOWROOM.i % SR_WEAPONS.length]; }
// set up the current car or weapon from the start
function srStage() {
  const S = SHOWROOM, red = cars[0];
  resetWeapons(); srHidePickups();
  for (const c of cars) { c.ghostT = 0; c.ai.rev = 0; c.ai.stuck = 0; }
  S.t = 0; S.shot = 0; S.camOk = false;
  if (S.page === 'cars') {
    setCarType(red, srCars()[S.i % srCars().length]); applyGfx();
    srPut(red, 0, 0);
    cars.forEach((c, i) => { if (i) srPut(c, 160 + i * 9, (i - 2) * 3.6); }); // out of the way, far up the road
  } else {
    const w = srWeapon();
    if (red.type !== (w.veh || 'classic')) { setCarType(red, w.veh || 'classic'); applyGfx(); }
    srPut(red, 0, 0);
    cars.forEach((c, i) => { if (!i) return; const p = w.tg[i - 1]; if (p) srPut(c, p[0], p[1]); else srPut(c, 200 + i * 9, 0); });
    srArm(red, w.id);
  }
  srPanel();
}
function srNext(d) {
  const S = SHOWROOM, n = S.page === 'cars' ? srCars().length : SR_WEAPONS.length;
  S.i = ((S.i + d) % n + n) % n; srStage();
}
function srSwitch() { const S = SHOWROOM; S.page = S.page === 'cars' ? 'weapons' : 'cars'; S.i = 0; srStage(); }
function srDrive(on) {
  const S = SHOWROOM, red = cars[0];
  S.drive = on;
  const ps = navigator.getGamepads ? [...navigator.getGamepads()] : [], p = ps.find(q => q && q.connected);
  settings.slots[0] = on ? (p ? 'pad' : 'keys') : 'cpu'; settings.padOf[0] = on && p ? p.index : null; red.human = on;
  if (on) toast(p ? 'You drive RED · RT gas · A fire · X boost · LB drift · Y next · D-pad down = back to the tour' : 'You drive RED · W A S D · E fire · Q boost · G = back to the tour');
  srStage();
}

// what each car does this frame (computer cars only: RED when you drive it goes through humanInput)
function srInput(c, dt, base) {
  const S = SHOWROOM, out = base(c, dt);
  out.fire = false; out.boost = false;
  if (S.page === 'cars') {
    if (c !== cars[0] || S.drive) { out.thr = 0; out.st = 0; return out; }
    if (S.t < SR_CAR.spin) { out.thr = 0; out.st = 0; } else { out.thr = 0.9; out.boost = S.t > SR_CAR.spin + 2.5 && S.t < SR_CAR.spin + 3.5; }
    return out;
  }
  const w = srWeapon(), thr = w.thr || [0, 0];
  out.thr = c === cars[0] ? thr[0] : (c.i <= w.tg.length ? thr[1] : 0);
  if (!out.thr || (w.blind && S.t < 2.5)) out.st = 0; // blind: straight on at first (they'd steer round a mine, and RED round the cars it should ram)
  return out;
}
// the tour itself: timers, firing, moving on
function srTick(dt) {
  const S = SHOWROOM, red = cars[0];
  S.t += dt; srHidePickups(); srKeys();
  for (const c of cars) if (c !== red) { c.item = null; c.ammo = 0; }
  if (S.page === 'weapons') {
    const w = srWeapon();
    if (S.drive) { // drive it yourself: the weapon comes back a moment after you use it
      if (!red.item && !(red.flameT > 0) && !(red.gunT > 0)) { S.refill = (S.refill || 0) + dt; if (S.refill > 1.2) { S.refill = 0; srArm(red, w.id); } }
    } else if (S.shot < w.fire.length && S.t >= w.fire[S.shot]) {
      if (red.item !== w.id) { red.item = w.id; red.ammo = 1; }
      useItem(red); S.shot++;
    }
    if (!S.drive && S.auto && S.t > w.len) srNext(1);
  } else if (!S.drive && S.auto && S.t > SR_CAR.spin + SR_CAR.drive) srNext(1);
  else if (S.drive && S.t > 2 && (red.falling || !red.alive)) srStage();
  srProgress();
}
// the camera: a turntable orbit for cars, a set angle per weapon, a chase camera when you drive
function srCamera(dt) {
  const S = SHOWROOM, red = cars[0], gy = red.mesh.group.position.y;
  // weapons: angles are set in the road's frame at the staging spot, so a car spun by a hit doesn't swing the camera
  const f = S.page === 'weapons' && !S.drive ? { x: TAN[S.k0].x, z: TAN[S.k0].z } : fwd(red), r = { x: f.z, z: -f.x };
  const want = new T.Vector3(), look = new T.Vector3();
  let fov = 46, k = 4;
  if (S.drive || (S.page === 'cars' && S.t >= SR_CAR.spin)) { // chase, a little lower and closer than the race camera
    const v = Math.hypot(red.vel.x, red.vel.y);
    want.set(red.pos.x - f.x * (9 + v * 0.05), gy + 4.2, red.pos.z - f.z * (9 + v * 0.05));
    look.set(red.pos.x + f.x * 8, gy + 1.2, red.pos.z + f.z * 8); fov = 52; k = 8;
  } else if (S.page === 'cars') {
    const big = SR_BIG[red.type] || 1, a = red.h + 2.3 + S.t * 0.55, rad = 8.2 * big;
    want.set(red.pos.x + Math.sin(a) * rad, gy + 1.9 * big + Math.sin(S.t * 0.4) * 0.4, red.pos.z + Math.cos(a) * rad);
    look.set(red.pos.x, gy + 0.9 * big, red.pos.z); fov = 40; k = 6;
  } else {
    const c = srWeapon().cam, drift = Math.sin(S.t * 0.35) * 1.2;
    want.set(red.pos.x - f.x * c[0] + r.x * (c[1] + drift), gy + c[2], red.pos.z - f.z * c[0] + r.z * (c[1] + drift));
    look.set(red.pos.x + f.x * c[3], gy + 1.2, red.pos.z + f.z * c[3]);
  }
  if (!S.camOk) { S.cam.copy(want); S.look.copy(look); S.camOk = true; }
  const e = 1 - Math.exp(-k * dt); S.cam.lerp(want, e); S.look.lerp(look, e);
  const sh = typeof camShake !== 'undefined' ? camShake : 0;
  camera.position.copy(S.cam); if (sh > 0.01) camera.position.add(new T.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
  camera.lookAt(S.look);
  // the panel sits bottom left, so the picture's centre moves right: the car stays clear of it
  const W = innerWidth, H = innerHeight, v = camera.view;
  if (Math.abs(camera.fov - fov) > 0.01 || !v || !v.enabled || v.fullWidth !== W || v.fullHeight !== H) { camera.fov = fov; camera.setViewOffset(W, H, -W * 0.13, H * 0.06, W, H); }
  camTarget.copy(S.look); camLook.copy(S.look);
  if (typeof camShake !== 'undefined') camShake = Math.max(0, camShake - dt * 2.5);
}

// ----- the panel: what's on show, what to look for, and the controls -----
function srPanel() {
  const S = SHOWROOM;
  if (!S.el) {
    const st = document.createElement('style');
    st.textContent = `body.showroom #hud,body.showroom #camRow{display:none!important}
#showroom{position:fixed;left:1.6vw;bottom:2.4vh;z-index:40;width:clamp(15rem,27vw,30rem);background:rgba(18,20,24,.84);border:1px solid rgba(255,255,255,.08);border-left:4px solid #ffb300;border-radius:10px;padding:clamp(8px,1vw,14px) clamp(10px,1.2vw,18px);color:#eef0f2;font-family:Barlow,system-ui,sans-serif;font-size:clamp(11px,.95vw,17px);box-shadow:0 8px 30px rgba(0,0,0,.45)}
#showroom .sr-tab{font:700 .8em 'Barlow Condensed',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#ffb300}
#showroom h2{margin:.1em 0 .2em;font:800 italic 2em/1 'Barlow Condensed',sans-serif}
#showroom .sr-look{line-height:1.3;color:#c9cdd2;min-height:2.6em}
#showroom .sr-dots{display:flex;gap:4px;margin:.7em 0 .5em}#showroom .sr-dots i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.14)}#showroom .sr-dots i.on{background:#ffb300}#showroom .sr-dots i.done{background:rgba(255,179,0,.4)}
#showroom .sr-bar{height:3px;background:rgba(255,255,255,.08);border-radius:2px;overflow:hidden}#showroom .sr-bar b{display:block;height:100%;width:0;background:#ffb300}
#showroom .sr-btns{display:flex;gap:4px;margin-top:.7em;flex-wrap:wrap}#showroom button{font:700 .85em 'Barlow Condensed',sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#eef0f2;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:6px;padding:.35em .65em;cursor:pointer;touch-action:manipulation}#showroom button:hover{border-color:#ffb300}
#showroom .sr-keys{margin-top:.5em;font-size:.78em;color:#8b9097}#showroom .st-stat{display:flex;align-items:center;gap:.5em;font-size:.82em;color:#aeb3b9;margin:1px 0}#showroom .st-stat span{width:4.5em}#showroom .st-stat i{flex:1;height:4px;background:rgba(255,255,255,.1);border-radius:3px;overflow:hidden}#showroom .st-stat b{display:block;height:100%;background:#ffb300}`;
    document.head.appendChild(st);
    S.el = document.createElement('div'); S.el.id = 'showroom'; document.body.appendChild(S.el);
    S.el.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'prev') srNext(-1); else if (a === 'next') srNext(1); else if (a === 'again') srStage(); else if (a === 'page') srSwitch();
      else if (a === 'auto') { S.auto = !S.auto; srPanel(); } else if (a === 'drive') srDrive(!S.drive);
    });
  }
  const cars5 = S.page === 'cars', n = cars5 ? srCars().length : SR_WEAPONS.length;
  let name, look;
  if (cars5) { const ct = CAR_TYPES[srCars()[S.i % srCars().length]]; name = ct.name; look = `<div style="margin-bottom:4px">${ct.blurb}</div>${carStatBars(ct)}`; }
  else { const w = srWeapon(); name = ITEMS[w.id].name + (ITEMS[w.id].super ? ' <span style="font-size:15px;color:#ffb300;font-style:normal">SUPER</span>' : ''); look = w.look; }
  S.el.innerHTML = `<div class="sr-tab">Showroom · ${cars5 ? 'Cars' : 'Weapons'} ${S.i + 1} of ${n}${S.drive ? ' · you drive' : S.auto ? '' : ' · paused'}</div>
<h2>${name}</h2><div class="sr-look">${look}</div>
<div class="sr-dots">${Array.from({ length: n }, (_, j) => `<i class="${j === S.i ? 'on' : j < S.i ? 'done' : ''}"></i>`).join('')}</div>
<div class="sr-bar"><b></b></div>
<div class="sr-btns"><button data-a="prev">◀ Back</button><button data-a="again">↻ Again</button><button data-a="next">Next ▶</button><button data-a="page">${cars5 ? 'Weapons' : 'Cars'}</button><button data-a="auto">${S.auto ? 'Pause tour' : 'Play tour'}</button><button data-a="drive">${S.drive ? 'Back to tour' : 'Drive it'}</button></div>
<div class="sr-keys">${S.drive ? 'Driving: RT gas · LT brake · A fire · X boost · LB drift · Y next · D-pad ▼ back to the tour' : 'Pad: ◀ ▶ choose · A again · ▲ cars / weapons · Y pause · ▼ drive it'}</div>`;
  S.bar = S.el.querySelector('.sr-bar b');
}
function srProgress() {
  const S = SHOWROOM; if (!S.bar) return;
  const len = S.page === 'cars' ? SR_CAR.spin + SR_CAR.drive : srWeapon().len;
  S.bar.style.width = (S.drive || !S.auto ? 0 : Math.min(100, S.t / len * 100)) + '%';
}
// pad and keys, on the press only
function srKeys() {
  const S = SHOWROOM, now = {};
  const ps = navigator.getGamepads ? [...navigator.getGamepads()] : [];
  for (const p of ps) if (p && p.connected) for (const b of [0, 1, 3, 12, 13, 14, 15]) if (p.buttons[b] && p.buttons[b].pressed) now['p' + b] = 1;
  for (const k of ['ArrowLeft', 'ArrowRight', 'Enter', 'Space', 'Tab', 'KeyP', 'KeyG', 'KeyN']) if (keys[k]) now[k] = 1;
  const hit = k => now[k] && !S.padPrev[k];
  const held = ps.some(p => p && p.connected && p.buttons[4] && p.buttons[4].pressed && p.buttons[5] && p.buttons[5].pressed); // LB+RB = the dev menu / Track fun
  if (!held) {
    if (S.drive) {
      if (hit('p3') || hit('KeyN')) srNext(1);
      if (hit('p13') || hit('KeyG')) srDrive(false);
    } else {
      if (hit('p14') || hit('ArrowLeft')) srNext(-1);
      if (hit('p15') || hit('ArrowRight')) srNext(1);
      if (hit('p0') || hit('Enter') || hit('Space')) srStage();
      if (hit('p12') || hit('Tab')) srSwitch();
      if (hit('p3') || hit('KeyP')) { S.auto = !S.auto; srPanel(); }
      if (hit('p13') || hit('KeyG')) srDrive(true);
    }
  }
  S.padPrev = now;
}

// ----- hooks into the game (each passes straight through unless the showroom is on) -----
const _srAi = aiInput;
aiInput = function (c, dt) { return SHOWROOM.on && state === 'race' ? srInput(c, dt, _srAi) : _srAi.apply(this, arguments); };
const _srCam = updateCamera;
updateCamera = function (dt) {
  if (!SHOWROOM.on || state !== 'race') return _srCam.apply(this, arguments);
  try { srTick(dt); srCamera(dt); } catch (e) { console.error('showroom', e); }
};
const _srKo = knockOut;
knockOut = function (car) { if (SHOWROOM.on && state === 'race') { car.off = 0; car.gapT = 0; return; } return _srKo.apply(this, arguments); };

function srOpen(trackId) {
  const S = SHOWROOM;
  const id = TRACKS.some(t => t.id === trackId) ? trackId : 'thistle';
  S.on = true; document.body.classList.add('showroom'); S.page = URLQ.get('page') === 'weapons' ? 'weapons' : 'cars'; S.i = 0;
  if (TUNING.thistle) TUNING.thistle.story = 0; // no army or dragon breathing fire over the cars
  settings.track = id; settings.mode = 'knockout'; settings.weapons = true; settings.gunner = false;
  settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; settings.padOf = [null, null, null, null];
  settings.carOf = ['classic', 'classic', 'racer', 'van'];
  buildMenu(); startMatch(); // (waits for the track's music to load first, so the rest happens once the countdown starts)
  const go = () => {
    if (state !== 'countdown' && state !== 'race') return setTimeout(go, 100);
    S.k0 = srStraight(); S.base = 50 * N + S.k0; // prog stays positive; further ahead of RED = bigger
    state = 'race'; stateT = 0; raceT = 0; bigMsg('', '');
    srStage();
    toast('Showroom · every car and weapon in turn');
  };
  go();
}
// ?showroom or ?showroom=<track>: straight in, on the menu's first frame
if (URLQ.has('showroom') && !URLQ.has('join') && !URLQ.has('room')) setTimeout(() => { if (state === 'menu') srOpen(URLQ.get('showroom')); }, 0);
window.__showroom = { get ready() { return SHOWROOM.on && !!SHOWROOM.el && state === 'race'; }, S: SHOWROOM, open: srOpen, next: srNext, stage: srStage, page: srSwitch, drive: srDrive, WEAPONS: SR_WEAPONS };
