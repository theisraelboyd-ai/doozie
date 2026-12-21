// ---------- Tsunami Beach: the "BEACH THIS WAY >>>" sign, and more houses ----------
// (Quentin, 12-18) "On the Cliff Hairpins, there needs to be a big wooden sign that we can destroy at
// the top that falls towards us and makes a ramp over the whole cliff and we skip the hairpins."
//   (16:05) The sign now stands just round the first hairpin, leaning out over the drop to the road
//   below, so the shortcut only skips the second hairpin and the cars that drive it can still keep up. Hit it (a car's missile, gun, mortar, drum or mine blast, or a spectator's rocket or bomb)
//   and it topples towards the pack: its board lands on the road and its posts hold the far end up, so
//   it's a ramp. Drive up it and you fly off the cliff edge, over both hairpins, and land on the road
//   down to the beach. The flight is aimed (a set arc to a set landing spot), so every car that goes up
//   it at speed lands on the road. It stays down for the rest of the match.
//   Car weapons can also crack and topple the lighthouse now (Quentin: a chase view on the Harbour
//   corner "would allow users to target the lighthouse"), on top of the spectators' rockets and bombs.
//   Houses: more of the island is lived in, a row along the beach front and a scatter inland.
// Host runs it; viewers get the state in a 'bsign' snapshot event. All hooks are wraps, from this file.
TUNING.beachSign = {
  len: 15.5,      // the sign board: how tall it stands, and how long a ramp it makes lying down (m)
  half: 7.5,      // half the board's width (m)
  flight: 1.8,    // seconds in the air from the lip to the landing
  lean: 0.3,      // how far the standing sign leans out over the cliff edge (radians)
  minSpeed: 12,   // slower than this up the ramp and you don't fly, you roll off the cliff
  aiShare: 0.5,   // share of computer cars that take the ramp once it's down
  rocketSpeed: 60, // the sign rocket from the missile row: how fast it flies at the sign (m/s)
  fall: 1.3,      // seconds it takes to topple
};
TUNING_RANGES.beachSign = {
  len: [8, 24, 0.5, 'Sign: board height / ramp length'], half: [4, 12, 0.5, 'Sign: half width'],
  flight: [1.5, 4, 0.1, 'Sign: seconds in the air'], minSpeed: [0, 30, 1, 'Sign: speed needed to fly'], aiShare: [0, 1, 0.05, 'Sign: computer cars that take it'],
  fall: [0.4, 3, 0.1, 'Sign: seconds to topple'], rocketSpeed: [30, 120, 5, 'Sign: rocket speed'],
};
const bsign = { on: false, st: 0, t: 0, hp: 1, g: null, board: null, L: null, F: null, u: null, G: null, kL: 0, baseY: 0, h0: 0, h1: 0, greedy: new Set(), syncT: 0, sent: '' };

// where it goes (Quentin, 12-18 14:18: "It needs to be on the outer wall of the beach side so we can
// jump over the cliff onto the next piece of track... We'd shoot it, fall away, and then collapse into a
// bridge, and then we jump over that bridge"): standing on the outer (sea-side) edge at the end of the
// cliff-top straight, facing the cars. Shot, it falls away from them out over the cliff edge and lands
// on a rock stack, a sloping bridge pointing at the road down to the beach. Its lip is bsign.lip.
function bsignPlace() {
  // (Quentin 16:40, the new cliff top) the sign stands across the entrance to the first mansion roof route
  // (29-b-beach-roofs.js), where the road bends inland and the old straight line carries straight on. Shot,
  // it falls away from the cars onto the edge of the first mansion's roof: a bridge up onto the roofs.
  const C = TUNING.beachSign, r = mansions.routes.find(x => x.start === 'sign');
  if (!r) { bsign.F = null; return; }
  // its foot sits on the ground the route has there (a ramp starting above the ground is a step, and a
  // step throws cars into the sky)
  const m = r.mans[0]; let horiz = 14, sF = m.a + 0.6 - horiz;
  for (let it = 0; it < 3; it++) {
    bsign.baseY = roofTerr(r, sF, 0); bsign.rampH = Math.max(1.5, m.Y - bsign.baseY + 0.15);
    horiz = Math.sqrt(Math.max(1, C.len * C.len - bsign.rampH * bsign.rampH)); sF = m.a + 0.6 - horiz;
  }
  const F = { x: r.A.x + r.ux * sF, z: r.A.z + r.uz * sF };
  bsign.F = F; bsign.u = { x: r.ux, z: r.uz }; bsign.horiz = horiz;
  bsign.lip = { x: F.x + r.ux * horiz, z: F.z + r.uz * horiz };
  bsign.L = { x: F.x, z: F.z }; // where the sign stands (what weapons aim at)
  bsign.kF = (r.kA + Math.round(sF / SPACING)) % N; bsign.kL = r.kB; bsign.G = null; // no scripted flight: you drive up onto the roof
}
// height the lying sign adds at (x, z), 0 off it (and 0 while it's standing)
function bsignRampAt(x, z) {
  if (bsign.st !== 2 || !bsign.F) return 0;
  const C = TUNING.beachSign, rx = x - bsign.F.x, rz = z - bsign.F.z, s = rx * bsign.u.x + rz * bsign.u.z, l = Math.abs(-rx * bsign.u.z + rz * bsign.u.x);
  if (s < 0 || s > bsign.horiz || l > C.half + 1.2) return 0;
  const side = Math.min(1, (C.half + 1.2 - l) / 1.2); // its edges slope down, so there's no step to hit from the side
  return bsign.rampH * smooth01(s / bsign.horiz) * side; // eases in and out: no kick at the foot, no launch at the top (Quentin 12-19: "so high that you skip the first couple of jumps")
}
// along / across the ramp line for a point
function bsignLocal(x, z) { const rx = x - bsign.F.x, rz = z - bsign.F.z; return [rx * bsign.u.x + rz * bsign.u.z, -rx * bsign.u.z + rz * bsign.u.x]; }

// ----- the sign itself -----
let bsignTex = null;
function bsignTexture() {
  if (bsignTex) return bsignTex;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#c8955a'; c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) { c.fillStyle = y % 128 ? '#b9864d' : '#d29f63'; c.fillRect(0, y, 512, 62); c.fillStyle = '#7b5230'; c.fillRect(0, y + 62, 512, 2); } // planks
  c.strokeStyle = '#5d3b1e'; c.lineWidth = 18; c.strokeRect(9, 9, 494, 494);
  c.fillStyle = '#fffbe6'; c.strokeStyle = '#3b2412'; c.lineWidth = 10; c.textAlign = 'center'; c.font = 'bold 118px Arial Black, Arial';
  for (const [t, y] of [['BEACH', 150], ['THIS', 280], ['WAY', 410]]) { c.strokeText(t, 256, y); c.fillText(t, 256, y); }
  c.fillStyle = '#ffd23f'; c.font = 'bold 84px Arial Black, Arial'; c.strokeText('>>>', 256, 492); c.fillText('>>>', 256, 492);
  bsignTex = new T.CanvasTexture(cv); bsignTex.colorSpace = T.SRGBColorSpace;
  // the back reads the right way up once the board has fallen towards you
  bsignTex.back = bsignTex.clone(); bsignTex.back.center.set(0.5, 0.5); bsignTex.back.rotation = Math.PI; bsignTex.back.needsUpdate = true;
  return bsignTex;
}
function bsignBuild() {
  const C = TUNING.beachSign;
  if (bsign.g && bsign.g.parent) bsign.g.parent.remove(bsign.g);
  bsignPlace();
  if (!bsign.F) { bsign.on = false; bsign.g = null; return; }
  const g = new T.Group(); g.position.set(bsign.F.x, bsign.baseY, bsign.F.z); g.rotation.y = Math.atan2(bsign.u.x, bsign.u.z); // local +z: away from the cars
  g.userData.dynamic = true; trackGroup.add(g); bsign.g = g;
  const wood = new T.MeshStandardMaterial({ color: 0x8d5a2b, roughness: 0.9 }), face = new T.MeshStandardMaterial({ map: bsignTexture(), roughness: 0.85 }), back = new T.MeshStandardMaterial({ map: bsignTexture().back, roughness: 0.85 });
  // the board stands on its bottom edge, hinged at the ground, and falls away from the cars
  const pivot = new T.Group(); pivot.position.set(0, 0.3, 0); g.add(pivot); bsign.board = pivot;
  // (one material per mesh: the track teardown can't take material arrays) a plain board, a painted face each side
  const board = new T.Mesh(boxGeo, wood); board.scale.set(C.half * 2, C.len, 0.6); board.position.set(0, C.len / 2, 0); board.castShadow = board.receiveShadow = true; pivot.add(board);
  for (const [m, z, ry] of [[face, -0.31, Math.PI], [back, 0.31, 0]]) { const pl = new T.Mesh(new T.PlaneGeometry(C.half * 2, C.len), m); pl.position.set(0, C.len / 2, z); pl.rotation.y = ry; pivot.add(pl); }
  for (const sx of [-1, 1]) { const b = new T.Mesh(boxGeo, wood); b.scale.set(0.5, C.len + 2, 0.5); b.position.set(sx * C.half * 0.7, C.len / 2 - 1, 0.5); pivot.add(b); } // the legs behind it
}
function bsignUp() {
  bsign.st = 0; bsign.t = 0; bsign.hp = 1; bsign.greedy.clear();
  if (bsign.board) bsign.board.rotation.set(TUNING.beachSign.lean, 0, 0); // leaning out over the edge
}
// a hit: dmg 1 = a missile or blast, less for a bullet
function bsignHit(dmg, host = true) {
  if (!bsign.on || bsign.st !== 0) return false;
  bsign.hp -= dmg;
  const L = bsign.L, y = bsign.baseY + 6;
  burst(L.x, y, L.z, 0xc8955a, 8, 6, 6, 0.8);
  if (bsign.hp > 0) return true;
  bsign.st = 1; bsign.t = 0;
  if (host) {
    noise(0.9, 0.3, 300); tone(80, 1, 'sawtooth', 0.07, -40);
    toast('🪧 <b>BEACH THIS WAY</b>… the sign is coming down! Ride it off the cliff!');
    for (const c of activeCars()) if (!c.human && Math.random() < TUNING.beachSign.aiShare) bsign.greedy.add(c);
    bsignSend();
  }
  return true;
}
function bsignTick(dt, host) {
  const C = TUNING.beachSign;
  if (bsign.st !== 1) return;
  bsign.t += dt;
  const u = Math.min(1, bsign.t / C.fall), e = u * u, end = Math.PI / 2 - Math.asin(Math.min(0.95, bsign.rampH / C.len)); // away from the cars, the far end up on the rocks
  bsign.board.rotation.x = C.lean + (end - C.lean) * e;
  if (u < 1) return;
  bsign.st = 2;
  const F = bsign.F, L = bsign.lip;
  for (let s = 0; s <= 1; s += 0.25) burst(F.x + (L.x - F.x) * s, bsign.baseY + 1, F.z + (L.z - F.z) * s, 0xd7b98a, 8, 7, 6, 1.2);
  if (!host) return;
  wsfx('explode.big', { x: F.x, z: F.z }, 0.8, () => { noise(1.2, 0.5, 250); tone(45, 1.2, 'sine', 0.25, -15); });
  if (typeof camShake !== 'undefined') camShake = Math.max(camShake, TUNING.weapons.shake * 1.4);
  // anyone it lands on is shoved clear (not knocked out)
  for (const c of activeCars()) {
    if (!c.alive || c.falling) continue;
    const [s, l] = bsignLocal(c.pos.x, c.pos.z);
    if (s < -1 || s > bsign.horiz + 1 || Math.abs(l) > C.half + 1.5) continue;
    const sg = l >= 0 ? 1 : -1; shove(c, -bsign.u.z * sg, bsign.u.x * sg, 14, 6, 0.4);
  }
  toast('🪧 <b>RAMP!</b> Hit it flat out to skip the hairpins!');
  bsignSend();
}

// ----- flying off it -----
function bsignLaunch(car) {
  const C = TUNING.beachSign, gr = TUNING.feel.gravity, T_ = C.flight;
  const x0 = car.pos.x, z0 = car.pos.z, H = carGround(car) + (car.y || 0), G = bsign.G;
  const vx = (G.x - x0) / T_, vz = (G.z - z0) / T_, vy = (G.y - H + 0.5 * gr * T_ * T_) / T_;
  let d = bsign.kL - car.idx; if (d < -N / 2) d += N; if (d > N / 2) d -= N;
  car.prog += d; car.idx = bsign.kL; car.bsSkip = d; // the skipped road counts as driven
  car.bsFly = { t: 0, x0, z0, H, vx, vz, vy, h0: car.h };
  bsign.greedy.delete(car);
  burst(x0, H, z0, 0xc8955a, 10, 8, 6, 0.6); rumble(car, 0.5, 0.6, 200);
  if (car.human) noise(0.6, 0.2, 900);
}
function bsignFly(car, dt) {
  const f = car.bsFly, gr = TUNING.feel.gravity, T_ = TUNING.beachSign.flight;
  f.t = Math.min(T_, f.t + dt);
  const t = f.t, x = f.x0 + f.vx * t, z = f.z0 + f.vz * t, Y = f.H + f.vy * t - 0.5 * gr * t * t;
  car.pos.x = x; car.pos.z = z; car.vel.set(f.vx, f.vz);
  const k = smooth01(t / T_); car.h = f.h0 + wrapAng(bsign.h1 - f.h0) * k;
  const gy = groundYAt(x, z, car.idx);
  car.y = Math.max(0, Y - gy); car.vy = f.vy - gr * t; car.air = true; car.gyTick = gy; car.load = 0;
  if (t < T_) return;
  // touchdown on the road down to the beach, pointing down it
  car.bsFly = null; car.y = 0; car.vy = 0; car.air = false; car.load = 1; car.gyTick = gy; car.h = bsign.h1;
  const sp = Math.min(Math.hypot(f.vx, f.vz), TUNING.feel.topSpeed), k2 = bsign.kL;
  car.vel.set(TAN[k2].x * sp, TAN[k2].z * sp);
  burst(x, gy + 0.5, z, 0xd7b98a, 14, 8, 6, 0.7); rumble(car, 0.7, 0.7, 250);
  if (car.alive) noise(0.12, 0.25, 400);
}

// ----- car weapons and spectators break it (and car weapons break the lighthouse) -----
function bsignNearSign(x, z, r) {
  if (!bsign.on || bsign.st !== 0 || !bsign.L) return false;
  const rx = x - bsign.L.x, rz = z - bsign.L.z, s = rx * bsign.u.x + rz * bsign.u.z, l = -rx * bsign.u.z + rz * bsign.u.x;
  return Math.abs(s) < 7 + r && Math.abs(l) < TUNING.beachSign.half + 3 + r; // generous: it's a big target
}
function bsignLhHit(x, z, r) {
  if (typeof smash === 'undefined' || !smash.on || smash.lh.st >= 2 || !BEACH.lighthouse) return false;
  const L = BEACH.lighthouse; if (Math.hypot(L.x - x, L.z - z) > 5 + r) return false;
  const now = performance.now() / 1000; if (now - smash.lh.last <= 1) return true;
  smash.lh.last = now; smash.lh.hits++; smashLhHit(true); smashSend();
  return true;
}
const bsBaseBlast = blast;
blast = function (x, z, R, power, color, y) {
  bsBaseBlast(x, z, R, power, color, y);
  if (netClient || state !== 'race' || !bsign.on) return;
  if (bsignNearSign(x, z, R * 0.7)) bsignHit(1);
  bsignLhHit(x, z, R * 0.7);
};
const bsBaseSmashAt = smashAt;
smashAt = function (x, z, R, who = {}) {
  const hits = bsBaseSmashAt(x, z, R, who);
  if (!netClient && state === 'race' && !who.car && bsignNearSign(x, z, R * 0.7) && bsignHit(1)) hits.push('the beach sign'); // car blasts hit the sign in blast() above
  return hits;
};
// missiles and bullets fly straight on: they stop on the sign or the lighthouse instead of passing through
function bsignShots(dt) {
  for (const s of shots) {
    if (s.kind !== 'missile' && s.kind !== 'homing' && s.kind !== 'bullet') continue;
    const x = s.m.position.x, z = s.m.position.z, hitSign = bsignNearSign(x, z, 0.5);
    // a missile with no car to chase curls onto the standing sign when it's ahead (the weapons lane's
    // auto-aim at breakables can take this over; it reads breakables())
    if (!hitSign && s.kind !== 'bullet' && bsign.on && bsign.st === 0 && !(s.target && s.target.alive)) {
      const dx = bsign.L.x - x, dz = bsign.L.z - z, d = Math.hypot(dx, dz) || 1;
      if (d < 170 && (dx * s.vx + dz * s.vz) / d > 0.6) { const turn = Math.min(1, dt * 3); s.life = Math.max(s.life, s.t + d / Math.max(20, Math.abs(s.speed || 70)) + 0.3); /* and it flies on until it gets there */ s.vx += (dx / d - s.vx) * turn; s.vz += (dz / d - s.vz) * turn; const l = Math.hypot(s.vx, s.vz) || 1; s.vx /= l; s.vz /= l; }
    }
    const L = BEACH.lighthouse, hitLh = typeof smash !== 'undefined' && smash.on && smash.lh.st < 2 && L && Math.hypot(L.x - x, L.z - z) < 4;
    if (!hitSign && !hitLh) continue;
    s.life = 0; // gone next tick
    if (s.kind === 'bullet') { burst(x, s.m.position.y, z, 0xffeb3b, 3, 4, 3, 0.2); if (hitSign) bsignHit(0.25); else if (Math.random() < 0.15) bsignLhHit(x, z, 1); }
    else blast(x, z, s.small ? 5 : 7, s.small ? 14 : 18, undefined, s.m.position.y - (s.lift || 1)); // the blast does the damage
  }
}

// (Quentin 18:50: "the weapons need to be moved, adjusted so that we can actually shoot down the sign")
// On the cliff top the standing sign is what your weapon locks on to, even with rivals ahead (it sits
// straight on along the straight, where the road bends away), and a row of missiles waits on the straight.
const bsBaseBreakAhead = breakAhead;
breakAhead = function (car, range) {
  if (bsign.on && bsign.st === 0 && bsign.L && car && car.alive) {
    const f = fwd(car), dx = bsign.L.x - car.pos.x, dz = bsign.L.z - car.pos.z, d = Math.hypot(dx, dz);
    if (d > 6 && d < 170 && (dx * f.x + dz * f.z) / d > 0.5)
      return { bt: true, name: 'sign', pos: { x: bsign.L.x, z: bsign.L.z }, vel: { x: 0, y: 0 }, alive: true, falling: false, gy: bsign.baseY, y: 4, i: -1, prog: 0, r: TUNING.beachSign.half, d };
  }
  return bsBaseBreakAhead(car, range);
};
const bsBaseSetupCrates = setupCrates;
setupCrates = function () {
  for (const e of crates) if (e.beam && e.beam.parent) e.beam.parent.remove(e.beam);
  bsBaseSetupCrates();
  if (!curTrack || curTrack.theme !== 'beach') return;
  const sec = (curTrack.sections || []).find(x => x.name === 'Cliff top'); if (!sec) return;
  const k = (Math.round(sec.from * N) + Math.round(35 / SPACING)) % N;
  for (const lat of [-4.2, 0, 4.2]) {
    // base null: the weapons lane's pickup mix must never swap these for something else
    const p = trackPoint(k, lat, 0), e = { m: makePickup('missile', false), x: p.x, z: p.z, y: 0, k, lat, gold: false, smart: false, base: null, item: 'missile', gone: 0, grow: 1, ph: Math.random() * 6, signRow: true };
    e.y = groundAt(e.x, e.z, k) + 1.4; e.m.position.set(e.x, e.y, e.z); scene.add(e.m); crates.push(e);
    // a tall amber beam over each one so you can't miss them
    const beam = new T.Mesh(new T.CylinderGeometry(1.1, 1.4, 16, 16, 1, true), new T.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    beam.position.set(e.x, e.y - 1.4 + 8, e.z); trackGroup.add(beam); e.beam = beam;
  }
};
// The sign rocket (Quentin 12-19: "an obvious weapon... always a rocket that you can use and then fire.
// It goes directly at the sign"). Driving through the missile row always hands you one, even if you hold
// something else, and while the sign stands it homes straight onto the sign wherever you fire it.
function bsignTarget() {
  return { bt: true, name: 'sign', pos: { x: bsign.L.x, z: bsign.L.z }, vel: { x: 0, y: 0 }, alive: true, falling: false, gy: bsign.baseY, y: 4, i: -1, prog: 0, r: Math.max(3, TUNING.beachSign.half * 0.6) };
}
function bsignRowTick(dt) {
  for (const e of crates) {
    if (!e.signRow) continue;
    if (e.beam) { e.beam.visible = e.m.visible && e.gone <= 0 && bsign.st === 0; e.beam.material.opacity = 0.2 + 0.12 * Math.sin(e.ph * 4); }
    if (state !== 'race' || e.gone > 0 || !settings.weapons) continue;
    for (const car of activeCars()) {
      if (!car.alive || car.falling || Math.hypot(car.pos.x - e.x, car.pos.z - e.z) > 3 || !sameLevel(car, e.y)) continue;
      if (car.item !== 'missile') giveItem(car, 'missile'); // swaps whatever you had
      car.signRocket = true; car.holdT = car.human ? 0 : 0.4 + Math.random() * 0.6;
      e.gone = TUNING.pickups.back; e.m.visible = false; burst(e.x, e.m.position.y, e.z, 0xffd740, 16, 7, 6, 0.5);
      break;
    }
  }
}
const bsBaseUseItem = useItem;
useItem = function (car, opts) {
  if (car && car.signRocket && car.item === 'missile' && settings.weapons && bsign.on && bsign.st === 0 && bsign.L && !(opts && opts.throwK != null)) {
    const t = bsignTarget(), dx = t.pos.x - car.pos.x, dz = t.pos.z - car.pos.z, d = Math.hypot(dx, dz) || 1;
    const sh = addShot('homing', car, { speed: TUNING.beachSign.rocketSpeed, life: Math.max(2.5, d / TUNING.beachSign.rocketSpeed * 1.6 + 1), target: t, signRocket: true });
    sh.vx = dx / d; sh.vz = dz / d; sh.m.scale.setScalar(1.5);
    car.ammo--; if (car.ammo <= 0) { car.item = null; car.signRocket = false; } phoneItem(car);
    wsfx('fire.homing', car, 1, () => tone(900, 0.5, 'sawtooth', 0.06, -500));
    return;
  }
  if (car && car.item !== 'missile') car.signRocket = false;
  return bsBaseUseItem(car, opts);
};
// the flamethrower: a car blowing fire at the sign from close in front of it burns it down
function bsignFlames(dt) {
  if (bsign.st !== 0) return;
  for (const c of activeCars()) {
    if (!(c.flameT > 0) || !c.alive) continue;
    const fx = c.pos.x + Math.sin(c.h) * 8, fz = c.pos.z + Math.cos(c.h) * 8;
    if (bsignNearSign(fx, fz, 4)) bsignHit(dt * 1.2);
  }
}
// Everything a car's weapon can break on this track, for weapons to aim at when there's no rival
// ahead (Quentin, 12-18: "if there's no player in front, any weapon you have will automatically target
// what can be destroyed in front of the user"). Each: { id, x, y, z, r, hit(dmg) }; y is the middle of it.
function breakables() {
  const out = [];
  if (bsign.on && bsign.st === 0 && bsign.L) out.push({ id: 'beachSign', x: bsign.L.x, y: bsign.baseY + TUNING.beachSign.len / 2, z: bsign.L.z, r: TUNING.beachSign.half + 3, hit: (d = 1) => bsignHit(d) });
  const L = typeof BEACH !== 'undefined' && BEACH.lighthouse;
  if (L && typeof smash !== 'undefined' && smash.on && smash.lh.st < 2) out.push({ id: 'lighthouse', x: L.x, y: L.y + 10, z: L.z, r: 5, hit: () => bsignLhHit(L.x, L.z, 1) });
  return out;
}

// ----- the fallen lighthouse (Quentin 15:30: "needs to cover more of the track... make another jump") -----
// It falls straight across the road (not at an angle along it), long enough to reach past the far
// side, and lies as a jump: rubble ramps up to it on the side you come from, and it drops away sharp
// on the far side, so at speed you fly off it. Slow, you just bump over.
TUNING.smash.humpH = 2.4;
function lhCover() { const L = BEACH.lighthouse, k = L.k, d = Math.hypot(P[k].x - L.x, P[k].z - L.z); return d + ROAD_W + SH[k] + 3; } // foot to past the far verge
const bsBaseLhUp = smashLhUp;
smashLhUp = function () {
  bsBaseLhUp();
  const L = BEACH.lighthouse; if (!L) return;
  const k = L.k, nx = P[k].x - L.x, nz = P[k].z - L.z, nl = Math.hypot(nx, nz) || 1;
  smash.dir = { x: nx / nl, z: nz / nl }; smash.len = lhCover();
  smQ.down.setFromUnitVectors(Y_UP, new T.Vector3(smash.dir.x, 0, smash.dir.z));
  smQ.crack.setFromUnitVectors(Y_UP, new T.Vector3(smash.dir.x * 0.08, 1, smash.dir.z * 0.08).normalize());
  if (smash.lhRamp) smash.lhRamp.visible = false;
};
// lying down: stretched to reach across, sunk so its top is the jump's lip, with its rubble ramp
function lhLieDown() {
  const L = BEACH.lighthouse; if (!L) return;
  smash.lh.st = 3; smash.lh.hits = TUNING.smash.lhHits;
  L.g.quaternion.copy(smQ.down);
  const sq = 0.7, roadY = P[L.k].y, H = TUNING.smash.humpH;
  L.g.scale.set(sq, smash.len / 22.4, sq); L.g.position.set(L.x, roadY + H - 2.6 * sq, L.z);
  if (BEACH.beam) BEACH.beam.visible = false;
  // the rubble ramp up to it, on the side the cars come from
  if (!smash.lhRamp || smash.lhRamp.parent !== trackGroup) {
    const g = new T.Group(); g.userData.dynamic = true; trackGroup.add(g); smash.lhRamp = g;
    const m = new T.MeshStandardMaterial({ color: 0xbcaaa4, roughness: 1, flatShading: true }), w = new T.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.9, flatShading: true });
    const slab = new T.Mesh(boxGeo, m); slab.scale.set(1, 0.5, LH_RUN / Math.cos(Math.atan(H / LH_RUN))); slab.position.set(0, H / 2 - 0.2, -LH_RUN / 2); slab.rotation.x = -Math.atan(H / LH_RUN); g.add(slab); smash.lhSlab = slab;
    for (let i = 0; i < 10; i++) { const r = new T.Mesh(new T.DodecahedronGeometry(0.7 + (i % 3) * 0.3), i % 2 ? m : w); r.position.set(0, 0.3, -LH_RUN * (0.2 + 0.08 * i)); r.userData.u = i / 9; g.add(r); }
  }
  const g = smash.lhRamp, t = TAN[L.k], d = smash.dir;
  g.visible = true; g.position.set(L.x + d.x * smash.len / 2, roadY, L.z + d.z * smash.len / 2);
  g.rotation.y = Math.atan2(t.x, t.z); // local +z = along the road, -z = the side you come from
  smash.lhSlab.scale.x = smash.len;
  g.children.forEach(o => { if (o.userData.u != null) o.position.x = (o.userData.u - 0.5) * smash.len * 0.9; });
}
const LH_RUN = 7; // metres of rubble ramp before the lip
lhHump = function (x, z) {
  if (smash.lh.st !== 3) return 0;
  const L = BEACH.lighthouse, d = smash.dir, rx = x - L.x, rz = z - L.z, s = rx * d.x + rz * d.z, H = TUNING.smash.humpH;
  if (s < 0 || s > smash.len) return 0;
  const t = TAN[L.k], side = Math.sign(-t.x * d.z + t.z * d.x) || 1, w = (-rx * d.z + rz * d.x) * side; // along the road, + = the way cars go
  let h;
  if (w < -LH_RUN || w > 1.6) return 0;
  if (w <= 0) h = H * (w + LH_RUN) / LH_RUN; // up the rubble
  else h = H * (1 - w / 1.6); // off the far side (under 2 m a tick, so it launches, never swallows)
  return h * Math.min(1, (smash.len - s) / 1.5, s / 1.5 + 0.2);
};
const bsBaseLhTick = lhTick;
lhTick = function (dt, host) {
  const was = smash.lh.st;
  bsBaseLhTick(dt, host);
  if (was === 2 && smash.lh.st === 3) lhLieDown();
};

// ----- hooks -----
// set up with every new match / wave reset (and rebuilt if the track was)
// (Quentin 15:30: "once it's shot down, it stays down, same as the lighthouse") a new match puts the
// sign and the lighthouse back up; nothing else does (dev builds repeat the wave every 30 s, and each
// wave used to stand them both back up)
const bsBaseStartMatch = startMatch;
startMatch = function (...a) { bsign.newMatch = true; if (typeof tsu !== 'undefined') tsu.round = 1e9; return bsBaseStartMatch(...a); }; // (tsu.round: a one-round match never reset the beach for the next match)
bsign.newMatch = true;
const bsBaseTsuReset = tsunamiReset;
tsunamiReset = function () {
  const keep = !bsign.newMatch && !netClient, signWas = bsign.st, lhWas = typeof smash !== 'undefined' && smash.lh ? smash.lh.st : 0;
  bsign.newMatch = false;
  bsBaseTsuReset();
  if (keep && lhWas >= 2 && typeof smash !== 'undefined' && smash.on) lhLieDown();
  bsign.on = !!(tsu.on && curTrack && curTrack.theme === 'beach');
  for (const c of cars) c.bsFly = null;
  if (!bsign.on) return;
  const rebuilt = !bsign.g || bsign.g.parent !== trackGroup;
  if (rebuilt) bsignBuild();
  if (!bsign.on) return;
  bsignUp();
  if (keep && !rebuilt && signWas >= 1) { bsign.st = 2; bsign.board.rotation.x = Math.PI / 2 - Math.asin(Math.min(0.95, bsign.rampH / TUNING.beachSign.len)); }
};
// the ramp is ground
const bsBaseGround = tsunamiGround;
tsunamiGround = function (x, z, k) {
  const g = bsBaseGround(x, z, k), h = bsignRampAt(x, z);
  if (h > 0) return Math.max(g === null ? -1e9 : g, bsign.baseY + h);
  return g;
};
// on the ramp or flying off it: not off the road
const bsBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (car.bsFly) return;
  // the ramp, and the grass run-in in front of it, are safe to drive on
  if (bsign.st === 2) { const [s, l] = bsignLocal(car.pos.x, car.pos.z); if (s > -30 && s < bsign.horiz + 2.5 && Math.abs(l) < TUNING.beachSign.half + 1.5) return; }
  // (Quentin 12-21: "there's a death zone in front of the sign... that needs to be all solid floor") the whole
  // cliff-top grass in front of the sign and round it is solid, and its cliff edge is a soft wall you bounce off
  if (bsign.F && BEACH.groundH) {
    const [s, l] = bsignLocal(car.pos.x, car.pos.z);
    if (s > -70 && s < bsign.horiz + 4 && Math.abs(l) < 40) {
      if (BEACH.groundH(car.pos.x, car.pos.z) > bsign.baseY - 2.5) { car.bsSafe = { x: car.pos.x, z: car.pos.z }; return; }
      const p = car.bsSafe;
      if (p && !car.air && Math.hypot(p.x - car.pos.x, p.z - car.pos.z) < 6) {
        const dx = car.pos.x - p.x, dz = car.pos.z - p.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, vn = car.vel.x * nx + car.vel.y * nz;
        car.pos.x = p.x; car.pos.z = p.z;
        if (vn > 0) { car.vel.x -= nx * vn * 1.4; car.vel.y -= nz * vn * 1.4; if (vn > 6) { noise(0.1, 0.12, 400); rumble(car, 0.35, 0.3, 90); } }
        return;
      }
    }
  }
  bsBaseEdgeCheck(car, dt);
};
// the flight, and the launch at the lip
const bsBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (car.bsFly) return bsignFly(car, dt);
  bsBaseDriveCar(car, inp, dt);
  if (bsign.st !== 2 || netClient || !car.alive || car.falling) return;
  const [s, l] = bsignLocal(car.pos.x, car.pos.z), sp = Math.hypot(car.vel.x, car.vel.y);
  const along = (car.vel.x * bsign.u.x + car.vel.y * bsign.u.z) / (sp || 1);
  if (bsign.G && s > bsign.horiz - 2 && s < bsign.horiz + 2.5 && Math.abs(l) < TUNING.beachSign.half && sp > TUNING.beachSign.minSpeed && along > 0.5) bsignLaunch(car);
};
// mid-air the car keeps the landing spot as its place on the track
const bsBaseNearestIdx = nearestIdx;
nearestIdx = function (car, full) { return car && car.bsFly ? car.idx : bsBaseNearestIdx(car, full); };
// computer cars that fancy it line up and floor it
const bsBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  car.bsLine = false;
  if (bsign.st === 2 && bsign.greedy.has(car) && !car.bsFly) {
    const [s, l] = bsignLocal(car.pos.x, car.pos.z);
    if (s > -130 && s < bsign.horiz && Math.abs(l) < 40) {
      car.bsLine = true; const t = Math.min(bsign.horiz + 6, Math.max(s, -60) + 25);
      return { x: bsign.F.x + bsign.u.x * t, y: 0, z: bsign.F.z + bsign.u.z * t };
    }
  }
  return bsBaseAiTarget(car);
};
const bsBaseAiInput = aiInput;
aiInput = function (car, dt) { const o = bsBaseAiInput(car, dt); if (car.bsLine && o.thr < 1) o.thr = 1; return o; };
// flying cars and cars on the ramp are never knocked out as left behind (they're the ones in front)
const bsBaseUpdateCamera = updateCamera;
updateCamera = function (dt) {
  bsBaseUpdateCamera(dt);
  if (!netClient) for (const c of cars) if (c.alive && c.bsFly) c.off = Math.min(c.off || 0, -0.3);
};
// every frame
const bsBaseBeachTick = beachTick;
beachTick = function (dt, t) {
  bsBaseBeachTick(dt, t);
  if (!bsign.on) return;
  const host = !netClient;
  bsignTick(dt, host);
  if (!host) return;
  bsignRowTick(dt);
  if (state === 'race') { bsignShots(dt); bsignFlames(dt); }
  bsign.syncT -= dt; if (bsign.syncT <= 0) { bsign.syncT = 1; bsignSend(true); }
};
// viewers
function bsignSend(quiet) {
  if (netClient || typeof netPlayers !== 'function' || !netPlayers().length) return;
  const key = String(bsign.st);
  if (quiet && key === bsign.sent && Math.random() < 0.8) return;
  bsign.sent = key; netEvents.push(['bsign', [bsign.st]]);
}
function bsignSync(st) {
  if (!bsign.on) return;
  if (st === 0 && bsign.st !== 0) bsignUp();
  else if (st >= 1 && bsign.st === 0) { bsign.st = 1; bsign.t = 0; }
}
const bsBaseOnSnap = onSnap;
onSnap = function (m) {
  bsBaseOnSnap(m);
  for (const [name, a] of (m && m.ev) || []) if (name === 'bsign') { try { bsignSync(...a); } catch (e) {} }
};

// ----- a solid edge down on the beach (Quentin 12-19: "if you go off the beach on the main track, you can
// actually fall down into the sand... that needs to be a fixed solid course all the way around there so that
// you can't die that way"). Where the road runs low (beach level), the outside of the verge is a soft wall
// you slide along instead of a drop. The cliff roads keep their drop; the open seabed and the roof routes
// keep their own rules.
TUNING.beachWall = { below: 3.5, bounce: 1.4 };
TUNING_RANGES.beachWall = { below: [0, 25, 0.5, 'Beach wall: on where the road is lower than (m)'], bounce: [1, 2, 0.05, 'Beach wall: bounce back'] };
const bwBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (curTrack && curTrack.theme === 'beach' && car.alive && !car.falling) {
    const k = car.idx, C = TUNING.beachWall;
    if (HGT[k] < C.below && !(tsuSeabedOpen() && tsuOnSeabed(car.pos.x, car.pos.z, k)) && !(mansions.routes.length && roofAt(car.pos.x, car.pos.z))) {
      const lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, edge = ROAD_W + SH[k] + 0.3;
      if (Math.abs(lat) > edge) {
        const sg = Math.sign(lat), push = Math.abs(lat) - edge;
        car.pos.x -= NRM[k].x * sg * push; car.pos.z -= NRM[k].z * sg * push;
        const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z;
        if (vn * sg > 0) { car.vel.x -= NRM[k].x * vn * C.bounce; car.vel.y -= NRM[k].z * vn * C.bounce; if (Math.abs(vn) > 6) { noise(0.1, 0.12, 400); rumble(car, 0.35, 0.3, 90); } }
        car.beachWallT = 0.5;
      }
    }
  }
  bwBaseEdgeCheck(car, dt);
};
// ----- houses: a beach-front row and a scatter inland (Quentin: "so the island looks inhabited") -----
const bsBaseKit = KITS.beach;
KITS.beach = function (def) {
  bsBaseKit(def);
  const B = BEACH; if (!B.groundH) return;
  try { bsignPlace(); } catch (e) {} // where the sign goes, so no house stands there
  let seed = 4242; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pastel = [0xff8fb1, 0x8fe3c4, 0xffe27a, 0x8cc8ff, 0xc9a4ff, 0xffb37a, 0xfafafa];
  const spots = [], clear = (x, z) => { const n = nearestOnTrack(x, z), d = Math.hypot(x - P[n.i].x, z - P[n.i].z); return d > ROAD_W + SH[n.i] + 9 && !mansions.routes.some(r => { const [s, l] = roofLocal(r, x, z); return s > -15 && s < r.len + 15 && Math.abs(l) < TUNING.roofs.half + 14; }); }; // and off the mansion routes
  const free = (x, z) => spots.every(s => Math.hypot(s.x - x, s.z - z) > 9);
  const flat = (x, z, h) => [[3, 3], [-3, 3], [3, -3], [-3, -3]].every(([a, b]) => Math.abs(B.groundH(x + a, z + b) - h) < 1.6);
  const tryAt = (x, z) => {
    const h = B.groundH(x, z);
    if (h < B.seaY + 2 || !clear(x, z) || !free(x, z) || !flat(x, z, h)) return;
    if (B.cut && Math.abs(-(x - B.cut.a.x) * B.cut.dz + (z - B.cut.a.z) * B.cut.dx) < 20 && h < 0) return;
    if (B.lighthouse && Math.hypot(x - B.lighthouse.x, z - B.lighthouse.z) < 18) return;
    if (bsign.L && Math.hypot(x - bsign.L.x, z - bsign.L.z) < 30) return;
    spots.push({ x, z, h });
  };
  // the beach front: a row along the land side of the promenade, the hut alley and the road down to the beach
  const sec = name => (def.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
  for (const [name, a, b] of [['Seafront promenade', 0, 1], ['Beach-hut alley', 0, 1], ['Down to the beach', 0.35, 1]]) {
    const s = sec(name);
    for (let f = s.from + (s.to - s.from) * a; f < s.from + (s.to - s.from) * b; f += 11 / (N * SPACING)) {
      const k = Math.round(f * N) % N;
      for (const side of [1, -1]) { const p = trackPoint(k, side * (ROAD_W + SH[k] + 13 + r() * 4)); tryAt(p.x, p.z); }
    }
  }
  // inland: the land inside the loop and behind the town
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of P) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  for (let n = 0; n < 500 && spots.length < 150; n++) tryAt(minX + r() * (maxX - minX), minZ + r() * (maxZ - minZ));
  if (!spots.length) return;
  // two instanced meshes (walls, roofs) and one for doors: cheap however many there are
  const wallM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), roofM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true });
  const roofG = new T.ConeGeometry(3.6, 2.4, 4); roofG.rotateY(Math.PI / 4);
  const walls = new T.InstancedMesh(boxGeo, wallM, spots.length), roofs = new T.InstancedMesh(roofG, roofM, spots.length), doors = new T.InstancedMesh(boxGeo, new T.MeshStandardMaterial({ color: 0x5d4037 }), spots.length);
  if (typeof beachHDOn === 'function' && beachHDOn()) { // (35-look-beach.js: modelled houses, the same random draws)
    bhBegin(); const list = [];
    spots.forEach(s => { const tall = 3.5 + r() * 3, ry = r() * 6.28, wall = pastel[Math.floor(r() * pastel.length)], roof = r() < 0.5 ? 0xc0573a : 0x3d6f9e; list.push({ x: s.x, y: s.h, z: s.z, ry, tall, wall, roof }); });
    bhHouses(trackGroup, list); bhFlush(); BEACH.houses = spots.length; return;
  }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();
  spots.forEach((s, i) => {
    const tall = 3.5 + r() * 3, ry = r() * 6.28; e.set(0, ry, 0); q.setFromEuler(e);
    m4.compose(new T.Vector3(s.x, s.h + tall / 2 - 0.3, s.z), q, new T.Vector3(5, tall, 5)); walls.setMatrixAt(i, m4); walls.setColorAt(i, c.setHex(pastel[Math.floor(r() * pastel.length)]));
    m4.compose(new T.Vector3(s.x, s.h + tall + 0.9, s.z), q, new T.Vector3(1, 1, 1)); roofs.setMatrixAt(i, m4); roofs.setColorAt(i, c.setHex(r() < 0.5 ? 0xc0573a : 0x3d6f9e));
    m4.compose(new T.Vector3(s.x + Math.sin(ry) * 2.52, s.h + 0.8, s.z + Math.cos(ry) * 2.52), q, new T.Vector3(1.1, 2, 0.1)); doors.setMatrixAt(i, m4);
  });
  for (const im of [walls, roofs, doors]) { im.castShadow = im.receiveShadow = true; im.userData.dynamic = true; trackGroup.add(im); } // instanced already: keep them out of the scenery bake
  BEACH.houses = spots.length;
};

window.__bsign = { bsign, breakables, newMatch: () => { bsign.newMatch = true; tsunamiReset(); }, signRow: () => crates.filter(c => c.signRow).length, lockOn: i => { const t = breakAhead(cars[i]); return t ? t.name : null; }, spacing: SPACING, hit: d => bsignHit(d == null ? 1 : d), ramp: bsignRampAt, local: bsignLocal, missile: i => addShot('missile', cars[i], { speed: 70, life: 2.2 }), blast: (x, z) => blast(x, z, 7, 18), gy: (x, z, k) => groundYAt(x, z, k), fire: i => useItem(cars[i]), row: () => crates.filter(c => c.signRow).map(c => ({ x: c.x, z: c.z, y: c.y, gone: c.gone, beam: !!(c.beam && c.beam.parent) })), edge: k => ROAD_W + SH[k], sec: k => { const f = k / N; let n = ''; for (const s of curTrack.sections || []) if (f >= s.from) n = s.name; return n; } }; // for tests
// (the first beach build ran before these hooks: src/29-d-beach-shanties.js, the last beach file, rebuilds it)
