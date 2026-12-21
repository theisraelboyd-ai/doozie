// ---------- Mouse rocket launcher ----------
const GUN_CD = 0.9, BLAST_R = 8.5, LOCK_R = 7;
const gun = { hits: 0, cd: 0, mouse: new T.Vector2(0, 0), has: false, aim: new T.Vector3(), lock: null };
const rockets = [];
const ray = new T.Raycaster(), aimV = new T.Vector3();
const ground = new T.Plane(new T.Vector3(0, 1, 0), -0.5);
const cross = new T.Group();
const crossMat = new T.MeshBasicMaterial({ color: 0xce93d8, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide });
{
  const r = new T.Mesh(new T.RingGeometry(2.2, 2.8, 32), crossMat); r.rotation.x = -Math.PI / 2; cross.add(r);
  for (let k = 0; k < 4; k++) {
    const b = new T.Mesh(new T.PlaneGeometry(0.5, 2.2), crossMat); b.rotation.x = -Math.PI / 2;
    const a = k * Math.PI / 2; b.position.set(Math.sin(a) * 3.8, 0, Math.cos(a) * 3.8); b.rotation.z = a; cross.add(b);
  }
}
cross.visible = false; scene.add(cross);
const rocketGeo = new T.ConeGeometry(0.6, 2.6, 8); rocketGeo.rotateX(Math.PI / 2);
canvas.addEventListener('mousemove', e => {
  gun.mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); gun.has = true;
});
canvas.addEventListener('mousedown', e => { e.preventDefault(); audio(); fireRocket(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('touchstart', e => {
  const t = e.touches[0]; if (!t) return;
  gun.mouse.set((t.clientX / window.innerWidth) * 2 - 1, -(t.clientY / window.innerHeight) * 2 + 1); gun.has = true;
  aimUpdate(); audio(); fireRocket(); e.preventDefault();
}, { passive: false });

function aimUpdate() {
  ray.setFromCamera(gun.mouse, camera);
  // where the mouse points on the real road surface: hills, ramps, bridges and spiral levels included
  const hit = rayGround(ray.ray.origin, ray.ray.direction, gun.aim) || ray.ray.intersectPlane(ground, gun.aim);
  if (!hit) return false;
  gun.lock = null; let best = LOCK_R;
  for (const c of cars) {
    if (!c.active || !c.alive || c.falling || !sameLevel(c, gun.aim.y, 5)) continue;
    const d = Math.hypot(c.pos.x - gun.aim.x, c.pos.z - gun.aim.z);
    if (d < best) { best = d; gun.lock = c; }
  }
  // nothing under the crosshair on the ground: lock on to a car that's under it on screen instead
  // (pointing at a car's roof puts the ground hit behind it, worst on hills seen from low down)
  if (!gun.lock) {
    let bs = 0.09;
    for (const c of cars) {
      if (!c.active || !c.alive || c.falling) continue;
      aimV.set(c.pos.x, carY(c) + 0.5, c.pos.z).project(camera);
      if (aimV.z > 1) continue;
      const d = Math.hypot((aimV.x - gun.mouse.x) * camera.aspect, aimV.y - gun.mouse.y);
      if (d < bs) { bs = d; gun.lock = c; }
    }
    if (gun.lock) gun.aim.set(gun.lock.pos.x, carY(gun.lock) - (gun.lock.y || 0), gun.lock.pos.z);
  }
  return true;
}
function fireRocket() {
  if (!settings.gunner || state !== 'race' || gun.cd > 0) return;
  if (!aimUpdate()) return;
  gun.cd = GUN_CD;
  spawnRocket(gun.lock, gun.aim.clone(), true);
}
// A rocket from the sky; byGun = fired by the mouse player (counts towards their hits)
function spawnRocket(target, point, byGun, color = 0xab47bc, glow = 0xd500f9, dur = 0.7) {
  const m = netMark(new T.Mesh(rocketGeo, new T.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: 2.5 })), 'rocket:' + color + ':' + glow);
  const start = camera.position.clone().add(new T.Vector3((Math.random() - 0.5) * 20, 10, 0));
  m.position.copy(start); scene.add(m);
  if (!point) { point = target ? target.pos.clone() : camTarget.clone(); point.y = target ? carY(target) - (target.y || 0) : groundAt(point.x, point.z); }
  rockets.push({ m, target, point, t: 0, dur, byGun });
  tone(900, 0.5, 'sawtooth', 0.06, -600);
}
const rTmp = new T.Vector3();
// y: the ground height where it lands (worked out if left out); only cars on that level are hit
function explode(x, z, byGun = true, y) {
  if (y == null) y = groundAt(x, z);
  if (typeof boomFx === 'function') boomFx(x, y, z, BLAST_R, 0xff6f00);
  if (!(typeof fxStyled === 'function' && fxStyled())) { // (stylised effects: boomFx already gives the fireball, smoke and sparks)
    burst(x, y + 1, z, 0xff6f00, 24, 12, 12, 0.8);
    burst(x, y + 1, z, 0xffeb3b, 16, 9, 10, 0.6);
    burst(x, y + 1, z, 0x616161, 10, 5, 6, 1.2);
  }
  noise(0.5, 0.45, 500); tone(110, 0.4, 'square', 0.1, -70);
  let hitNames = [];
  for (const c of cars) {
    if (!c.active || !c.alive || c.falling) continue;
    const dx = c.pos.x - x, dz = c.pos.z - z, d = Math.hypot(dx, dz);
    if (d > BLAST_R || !sameLevel(c, y, 4.5)) continue;
    const s = 1 - d / BLAST_R, nx = d > 0.01 ? dx / d : Math.random() - 0.5, nz = d > 0.01 ? dz / d : Math.random() - 0.5;
    c.vel.x = c.vel.x * 0.4 + nx * (10 + 18 * s); c.vel.y = c.vel.y * 0.4 + nz * (10 + 18 * s);
    c.vy = 6 + 9 * s; c.y = Math.max(c.y, 0.01);
    c.spin = 0.25 + 0.45 * s;
    hitNames.push(`<b style="color:${c.color.css}">${c.color.name}</b>`);
    rumble(c, 0.5 + 0.5 * s, 0.8, 300);
  }
  if (hitNames.length) { if (byGun) gun.hits += hitNames.length; toast(`Rocket hit ${hitNames.join(' & ')}!`); }
}
function updateGun(dt) {
  if (gun.cd > 0) gun.cd -= dt;
  const show = settings.gunner && state === 'race' && gun.has;
  cross.visible = show;
  document.body.classList.toggle('aiming', settings.gunner && state === 'race');
  if (show && aimUpdate()) {
    const p = gun.lock ? gun.lock.pos : gun.aim;
    cross.position.set(p.x, (gun.lock ? carY(gun.lock) - (gun.lock.y || 0) : gun.aim.y) + 0.2, p.z);
    cross.rotation.y += dt * 2;
    crossMat.color.setHex(gun.lock ? 0xff1744 : 0xce93d8);
    crossMat.opacity = gun.cd > 0 ? 0.35 : 0.95;
    cross.scale.setScalar(gun.lock ? 1.15 + 0.1 * Math.sin(wt * 12) : 1);
  }
  for (let k = rockets.length - 1; k >= 0; k--) {
    const r = rockets[k];
    r.t += dt;
    const tgt = r.target && r.target.alive && !r.target.falling ? rTmp.set(r.target.pos.x, carY(r.target) + 0.8, r.target.pos.z) : rTmp.copy(r.point);
    const left = Math.max(0.016, r.dur - r.t);
    const step = Math.min(1, dt / left);
    r.m.lookAt(tgt);
    r.m.position.lerp(tgt, step);
    if (!(typeof fxStyled === 'function' && fxStyled()) && Math.random() < 0.8) burst(r.m.position.x, r.m.position.y, r.m.position.z, 0xbdbdbd, 1, 1, 0, 0.4);
    if (r.t >= r.dur) {
      // lands on the car it chased, or on the ground where it was aimed
      const hitT = r.target && r.target.alive && !r.target.falling;
      explode(r.m.position.x, r.m.position.z, r.byGun, hitT ? carY(r.target) - (r.target.y || 0) : r.point.y);
      scene.remove(r.m); rockets.splice(k, 1);
    }
  }
}
