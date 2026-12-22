// ---------- Main loop ----------
let last = performance.now(), wt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let rdt = Math.max(0, Math.min(0.067, (now - last) / 1000)); last = now; wt += rdt; // under 15 fps the game slows rather than jumps
  devTick(); if (!devMenuOpen) pollPads(); fpsTick(rdt); perfTick(rdt); soundTick(rdt);
  phonesTick(rdt); netHostTick();
  if (netClient && netClient.live) { if (toastT > 0) { toastT -= rdt; if (toastT <= 0) document.getElementById('toast').style.opacity = 0; } netClientFrame(rdt); return; }
  if (toastT > 0) { toastT -= rdt; if (toastT <= 0) document.getElementById('toast').style.opacity = 0; }
  if (state === 'paused' || state === 'menu') {
    if (state === 'menu') updateMenuCamera(rdt, Math.floor((wt * 25) % N)); // idle flyover
    animateWorld(rdt);
    draw();
    return;
  }
  if (slowT > 0) { slowT -= rdt; timeScale = 0.35; } else timeScale = 1;
  const dt = rdt * timeScale;

  if (state === 'countdown') {
    const before = Math.ceil(stateT / 0.8);
    stateT -= rdt;
    const after = Math.ceil(stateT / 0.8);
    if (after !== before && after > 0) { bigMsg(String(after), roundNo === 1 ? MODE_TAGS[settings.mode] : ''); sfx('count.tick'); }
    if (stateT <= 0) { state = 'race'; bigMsg('GO!', ''); sfx('count.go'); setTimeout(() => { if (state === 'race') bigMsg('', ''); }, 700); }
  }

  const racing = state === 'race' || state === 'roundEnd' || state === 'matchEnd';
  if (state === 'race') raceT += dt;
  for (const c of cars) {
    if (!c.active) continue;
    if (c.falling) {
      c.vy -= 30 * dt; c.y += c.vy * dt; c.pos.x += c.vel.x * dt * 0.5; c.pos.z += c.vel.y * dt * 0.5;
      c.mesh.group.rotation.x += dt * 2;
      if (c.y < (curTrack.edge === 'woods' ? -40 : -6)) { c.falling = false; c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = false; }
    } else if (c.alive || (c === lastWinner && state !== 'race')) {
      let inp = { thr: 0, st: 0, boost: false };
      if (state === 'race') inp = c.human ? humanInput(c) : aiInput(c, dt);
      else if (racing) inp = { thr: 0, st: 0, boost: false };
      driveCar(c, inp, dt);
      if (state === 'race') fireInput(c, !!inp.fire, dt); // tap to fire; hold a bomb to aim a throw (18-weapons.js)
      // jump height (c.y above the road), crests and landings are worked out inside driveCar (09-physics.js)
      const ni = nearestIdx(c, false);
      let d = ni - c.idx; if (d < -N / 2) d += N; if (d > N / 2) d -= N;
      c.prog += d; c.idx = ni;
      if (state === 'race') edgeCheck(c, dt);
    }
  }
  if (state === 'race') collide();
  modesTick(dt, rdt);
  if (state === 'race' || state === 'roundEnd') { ambientCreatures(dt); updateCreature(dt); updateWeapons(dt, wt); }

  // knock-out by camera
  updateCamera(rdt);
  if (state === 'race' && raceT > 2) {
    const KO = TUNING.ko, racing = activeCars().filter(c => c.alive && !c.falling);
    const leadProg = racing.length ? Math.max(...racing.map(c => c.prog)) : 0;
    for (const c of activeCars()) {
      if (!c.alive || c.falling) continue;
      tmpV.set(c.pos.x, (c.gy || 0) + 1, c.pos.z).project(camera);
      const e = Math.max(Math.abs(tmpV.x), Math.abs(tmpV.y));
      c.warn = e > 0.84 ? Math.min(1, (e - 0.84) / 0.16 + c.off) : 0;
      // while the camera is swinging round a bend, the timer runs slower so it stays fair
      if (e > 1.0) c.off += dt * (camSwing > 0.4 ? 0.45 : 1); else c.off = c.off < 0 ? Math.min(0, c.off + dt) : Math.max(0, c.off - dt * 2); // c.off < 0 = a lane's immunity (jump, seabed): keep it on screen too, wearing off in real time
      if (c.warn > 0 && Math.floor(wt * 3) !== c.wb) { c.wb = Math.floor(wt * 3); rumble(c, 0.15, 0.35, 90); }
      // too far behind the leader: out, wherever the camera is (c.off < 0 = a lane's own immunity, e.g. the seabed)
      const gapM = KO.maxGap > 0 && racing.length > 1 && c.off >= 0 && !respawnMode() ? (leadProg - c.prog) * SPACING : 0;
      if (gapM > KO.maxGap * KO.warnAt) c.warn = Math.max(c.warn, Math.min(1, (gapM / KO.maxGap - KO.warnAt) / (1 - KO.warnAt)));
      if (c.off > KO.offGrace) knockOut(c, 'got left behind');
      else {
        c.gapT = gapM > KO.maxGap ? (c.gapT || 0) + dt : 0;
        if (c.gapT > KO.gapGrace) { c.gapT = 0; knockOut(c, 'dropped too far back'); }
      }
      if (state !== 'race') break;
    }
  }

  if (state === 'roundEnd') {
    stateT -= rdt;
    if (stateT <= 0) {
      const champ = activeCars().find(c => c.points >= settings.target);
      if (champ) endMatch(champ);
      else newRound(lastWinner.idx);
    }
  }

  // sync meshes
  for (const c of cars) {
    if (!c.active || !c.mesh.group.visible) continue;
    // hills: the car rides on the road height (c.y is only jump / fall height above it). A falling
    // car keeps the height of the road it left. Pitch follows the slope along the car's heading.
    if (!c.falling) c.gy = groundYAt(c.pos.x, c.pos.z, c.idx);
    const gy = c.gy || 0;
    c.mesh.group.position.set(c.pos.x, gy + c.y, c.pos.z);
    c.mesh.group.rotation.order = 'YXZ'; // turn first, then tip the nose up or down the hill
    c.mesh.group.rotation.y = c.h;
    if (!c.falling) carBodyPose(c); // slope, side tilt, body lean and air tumble (09b-body.js)
    c.mesh.shadow.position.set(c.pos.x, gy + 0.09, c.pos.z); c.mesh.shadow.rotation.z = c.h;
    c.mesh.shadow.visible = !c.falling && settings.gfx !== 'fancy';
    c.mesh.ring.position.set(c.pos.x, gy + 0.1 + Math.abs(GRADE[c.idx] || 0) * 2.2, c.pos.z); // flat ring: lift it clear of a slope
    const ringOn = c.alive && !c.falling;
    c.mesh.ring.visible = ringOn;
    if (ringOn) {
      if (c.warn > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(wt * 20);
        c.mesh.ring.material.color.setHex(pulse > 0.5 ? 0xff1744 : 0xffffff);
        c.mesh.ring.scale.setScalar(1 + 0.25 * pulse);
      } else { c.mesh.ring.material.color.setHex(c.color.ring); c.mesh.ring.scale.setScalar(1); }
    }
  }
  if (state === 'matchEnd' && Math.random() < 0.3) {
    const ch = camFocus; burst(ch.pos.x + (Math.random() - 0.5) * 16, 10, ch.pos.z + (Math.random() - 0.5) * 16, [0xe53935, 0x1e88e5, 0x43a047, 0xfbc02d][Math.floor(Math.random() * 4)], 3, 3, 2, 2);
  }
  updateGun(dt);
  updateParts(dt);
  updateWeaponFx(dt);
  animateWorld(rdt);
  hudT -= rdt; if (hudT <= 0) { hudT = 0.1; updateHud(false); }
  draw();
}
function animateWorld(dt) {
  if (waterNormal) { waterNormal.offset.x += dt * 0.004; waterNormal.offset.y += dt * 0.0025; }
  for (const b of bobbers) { b.ph += dt; b.m.position.y = b.y + Math.sin(b.ph * 1.5) * 0.15; b.m.rotation.z = Math.sin(b.ph) * 0.05; }
  if (themeTick) themeTick(dt, wt);
}
camTarget.copy(P[0]);
applyGfx();
requestAnimationFrame(frame);
window.__shunt = { screen: (x, z) => { const v = new T.Vector3(x, 0.5, z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, cars, settings, startMatch, knock: i => knockOut(cars[i], 'was zapped'), get state() { return state; }, get raceT() { return raceT; }, get spacing() { return SPACING; }, get N() { return N; }, get trackId() { return curTrack && curTrack.id; }, trackPoint, tuning: TUNING, renderer, scene, camera, buildTrack };
