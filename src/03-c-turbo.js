// ---------- Turbo (Quentin 12-19): boosts must feel like you're "really getting sped up":
// "Turbo coming out the back of the car, some sort of blur effect". Any lane calls
//   boostKick(car, secs, power)
// while a car is being boosted (boost strips on every track, the flamethrower's afterburner...). For that long
// the car shows twin turbo flames out of the back, a motion blur (see-through copies of the car trailing
// behind it), wind streaks rushing past and sparks. Effects only: the speed itself is up to the caller.
// The effects are updated from updateWeaponFx (run every frame by the main loop and by phone guests).
TUNING.turbo = {
  on: 1,          // 0 = no turbo effects
  flame: 1,       // flame size
  ghosts: 3,      // see-through copies of the car trailing behind (motion blur)
  ghostGap: 0.035,// ... how far apart, in seconds of travel
  ghostAlpha: 0.32,
  streaks: 8,     // wind streaks rushing past each boosted car
};
TUNING_RANGES.turbo = {
  on: [0, 1, 1, 'Turbo: effects on'], flame: [0, 3, 0.05, 'Turbo: flame size'],
  ghosts: [0, 5, 1, 'Turbo: motion blur copies'], ghostGap: [0.01, 0.1, 0.005, 'Turbo: blur spacing (s)'],
  ghostAlpha: [0, 1, 0.02, 'Turbo: blur strength'], streaks: [0, 16, 1, 'Turbo: wind streaks'],
};

function boostKick(car, secs = 1, power = 1) {
  if (!car) return;
  if (!(car.turbo > 0.15)) car.turboNew = true;
  car.turbo = Math.max(car.turbo || 0, secs);
  car.turboP = Math.max(car.turbo > 0.15 && car.turboP ? car.turboP * 0.98 : 0, power);
}

const TURBO = { list: new Map(), geo: null };
function turboGeo() {
  if (TURBO.geo) return TURBO.geo;
  const cone = new T.ConeGeometry(1, 1, 12, 1, true); cone.translate(0, 0.5, 0); cone.rotateX(-Math.PI / 2); // base at 0, tip 1 m back (-z)
  const streak = new T.PlaneGeometry(1, 1); streak.rotateX(-Math.PI / 2); // flat, 1 m long along z
  const add = c => new T.MeshBasicMaterial({ color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide });
  TURBO.geo = { cone, streak, outer: add(0xff6a10), inner: add(0xfff0a0), wind: add(0xffffff) };
  return TURBO.geo;
}
// a see-through copy of the car, sharing its shapes (no lights, one plain see-through paint)
// (each copy keeps its own paint for good, so a track's shader hooks, like Starport's world bend, take hold once)
function turboGhost(car, fx, i) {
  // clone the car's shape without its userData: three's clone deep-copies userData through JSON, and the car
  // group keeps its parts there (body, wheels, styled kit), which serialised to ~20 MB, textures and all, per copy.
  // 4 cars x 3 copies on Starport's launch strips froze the game for seconds (Quentin, 12-22)
  const keep = []; car.mesh.group.traverse(o => { if (o.userData && Object.keys(o.userData).length) { keep.push([o, o.userData]); o.userData = {}; } });
  let g; try { g = car.mesh.group.clone(true); } finally { for (const [o, u] of keep) o.userData = u; }
  const m = fx.gMats[i] || (fx.gMats[i] = new T.MeshBasicMaterial({ color: car.color && car.color.hex != null ? car.color.hex : 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  const drop = [];
  g.traverse(o => { if (o.isLight) drop.push(o); else if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } else if (o.material) drop.push(o); });
  for (const o of drop) o.parent && o.parent.remove(o);
  g.visible = false; g.userData.mat = m;
  return g;
}
function turboFor(car) {
  let fx = TURBO.list.get(car);
  if (!fx) {
    const G = turboGeo(), grp = new T.Group();
    const flames = [-1, 1].map(() => { const o = new T.Mesh(G.cone, G.outer.clone()), i = new T.Mesh(G.cone, G.inner.clone()); i.scale.set(0.55, 0.55, 0.6); o.add(i); o.renderOrder = 5; grp.add(o); return o; });
    const streaks = [];
    for (let i = 0; i < 16; i++) { const s = new T.Mesh(G.streak, G.wind.clone()); s.visible = false; grp.add(s); streaks.push({ m: s, t: Math.random(), lat: 0, y: 0, len: 4 }); }
    fx = { grp, flames, streaks, ghosts: [], mesh: null, rear: -1.3, wide: 0.45, low: 0.4, spark: 0, a: 0, gMats: [] };
    TURBO.list.set(car, fx);
  }
  if (fx.grp.parent !== scene) scene.add(fx.grp);
  return fx;
}
// where the car's tail is, from its own shape (cars come in several sizes)
function turboMeasure(fx, car) {
  const g = car.mesh.group, keep = [g.position.clone(), g.rotation.clone()];
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(g.children[0] || g);
  g.position.copy(keep[0]); g.rotation.copy(keep[1]); g.updateMatrixWorld(true);
  if (isFinite(b.min.z)) { fx.rear = b.min.z + 0.05; fx.wide = Math.min(0.6, (b.max.x - b.min.x) * 0.22); fx.low = b.min.y + (b.max.y - b.min.y) * 0.3; }
  fx.mesh = car.mesh;
}
const turboV = new T.Vector3();
function updateTurbo(dt) {
  const C = TUNING.turbo;
  for (const car of cars) {
    const on = C.on && car.turbo > 0 && car.alive !== false && car.mesh && car.mesh.group.visible;
    let fx = TURBO.list.get(car);
    if (!on) {
      if (car.turbo > 0) car.turbo -= dt;
      if (fx && fx.a > 0) { fx.a = Math.max(0, fx.a - dt * 4); if (fx.a === 0) { fx.grp.visible = false; for (const g of fx.ghosts) g.visible = false; } }
      if (!fx || fx.a === 0) continue;
    } else {
      car.turbo -= dt;
      fx = turboFor(car);
      fx.a = Math.min(1, fx.a + dt * 8);
    }
    const g = car.mesh.group, P0 = car.turboP || 1, a = fx.a * Math.min(1, Math.max(0, car.turbo) / 0.35 + (on ? 0.25 : 0));
    if (fx.mesh !== car.mesh) { turboMeasure(fx, car); for (const gh of fx.ghosts) scene.remove(gh); fx.ghosts = []; }
    fx.grp.visible = true;
    g.updateMatrixWorld();
    // twin flames out of the back, flickering, longer the harder the boost
    const fl = C.flame * (0.75 + 0.25 * P0);
    fx.flames.forEach((f, i) => {
      turboV.set((i ? 1 : -1) * fx.wide, fx.low, fx.rear).applyMatrix4(g.matrixWorld);
      f.position.copy(turboV); f.quaternion.setFromRotationMatrix(g.matrixWorld);
      const len = (2.2 + Math.random() * 1.2) * fl * (0.4 + 0.6 * a), r = 0.32 * fl * (0.6 + 0.4 * a);
      f.scale.set(r, r, len);
      f.material.opacity = 0.85 * a; f.children[0].material.opacity = 0.95 * a;
    });
    // wind streaks rushing past
    const sp = Math.hypot(car.vel.x, car.vel.y), hx = Math.sin(car.h), hz = Math.cos(car.h), y0 = carY(car);
    fx.streaks.forEach((s, i) => {
      if (i >= C.streaks || !on) { s.m.visible = false; return; }
      s.t += dt * (1.6 + 0.4 * P0);
      if (s.t >= 1) { s.t -= 1; const side = Math.random() < 0.5 ? -1 : 1; s.lat = side * (1.1 + Math.random() * 1.6); s.y = 0.2 + Math.random() * 1.4; s.len = 2.5 + Math.random() * 3 + sp * 0.04; }
      const along = 5 - s.t * 13; // from ahead of the car to well behind it
      s.m.visible = true;
      s.m.position.set(car.pos.x + hx * along + hz * s.lat, y0 + s.y, car.pos.z + hz * along - hx * s.lat);
      s.m.rotation.set(0, car.h, 0); s.m.scale.set(0.07, 1, s.len);
      s.m.material.opacity = a * 0.55 * Math.sin(Math.PI * s.t);
    });
    // motion blur: see-through copies of the car, a moment behind along its path
    const nG = on ? C.ghosts : 0;
    if (car.turboNew || fx.ghosts.length < nG) { for (const gh of fx.ghosts) scene.remove(gh); fx.ghosts = []; for (let i = 0; i < C.ghosts; i++) { const gh = turboGhost(car, fx, i); fx.ghosts.push(gh); scene.add(gh); } }
    fx.ghosts.forEach((gh, i) => {
      if (i >= nG) { gh.visible = false; return; }
      if (gh.parent !== scene) scene.add(gh);
      const back = (i + 1) * C.ghostGap * (0.8 + 0.4 * P0);
      gh.visible = true;
      gh.position.set(g.position.x - car.vel.x * back, g.position.y - (car.vy || 0) * back, g.position.z - car.vel.y * back);
      gh.quaternion.copy(g.quaternion); gh.scale.copy(g.scale);
      gh.userData.mat.opacity = C.ghostAlpha * a * (1 - i / (nG + 0.5));
    });
    // sparks and a puff of flame from the exhausts
    fx.spark -= dt;
    const noSparks = curTrack && curTrack.id === 'starport' && TUNING.starport && !TUNING.starport.turboSparks; // (Starport: flames and blur, no sparks)
    if (on && !noSparks && fx.spark <= 0 && typeof burst === 'function') {
      fx.spark = 0.06;
      turboV.set(0, fx.low, fx.rear - 0.4).applyMatrix4(g.matrixWorld);
      burst(turboV.x, turboV.y, turboV.z, Math.random() < 0.5 ? 0xffa030 : 0xffe080, 2, 4, 1.5, 0.3);
    }
    if (car.turboNew && typeof burst === 'function') { if (!noSparks) burst(g.position.x, y0 + 0.5, g.position.z, 0xffc040, 16, 9, 3, 0.45); if (car.human && typeof rumble === 'function') rumble(car, 0.5, 0.8, 180); }
    car.turboNew = false;
  }
}
// run every frame with the weapon effects
const turboBaseWeaponFx = updateWeaponFx;
updateWeaponFx = function (dt) { turboBaseWeaponFx(dt); try { updateTurbo(dt); } catch (e) { if (!TURBO.err) { TURBO.err = 1; console.warn('turbo', e); } } };
