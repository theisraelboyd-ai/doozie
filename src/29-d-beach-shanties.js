// Tsunami Beach: the beach huts out front, and the people standing round them.
// (Quentin 12-19: "the sea shanties on the front of Tsunami Beach... move those more onto the beach side
// rather than the inland side. If we're going to be able to destroy them, they need to be more interactive.
// Right now they're tucked away on the side. The users never sort of meet them... more on the outside layer.
// Maybe make them a bit bigger, more interactive. Put more people there standing around. So as you get closer,
// they scatter out of the way when the cars are coming.")
// The kit (03-w) now stands the huts on the sea-side verge, bigger, and every one can be smashed (the smash
// lane's smashHut: planks + a weapon crate). Here: a car driving into a hut smashes straight through it,
// and a crowd of beach-goers stands round the huts and runs out of the way of cars.
TUNING.shanties = {
  hitR: 3.2,       // a car this close to a hut's middle smashes through it (m)
  hitSlow: 0.85,   // speed kept after smashing through a hut
  perHut: 4,       // beach-goers round each hut
  scatterR: 26,    // they run when a car comes this close (m)
  run: 7.5,        // how fast they run (m/s)
  flee: 11,        // how far from their spot they run (m)
  walk: 1.6,       // how fast they wander back once it's clear (m/s)
  calm: 2.5,       // seconds with no car near before they wander back
  panicLead: 7,    // (Quentin 12-21: "when the tsunami comes... all the people on the beach need to scream and start running
                   // away across the track and over into the hills") seconds before the wave hits that they spot it and run
  panicRun: 8.5,   // how fast they run from the wave (m/s)
  hills: 30,       // how far inland past the road they run (m, plus up to as much again)
};
TUNING_RANGES.shanties = {
  hitR: [1.5, 5, 0.1, 'Huts: smash-through reach'], hitSlow: [0.5, 1, 0.05, 'Huts: speed kept after a smash'],
  perHut: [0, 8, 1, 'Huts: people per hut (next track build)'], scatterR: [8, 50, 1, 'Huts: people scatter at'],
  run: [2, 14, 0.5, 'Huts: people run speed'], flee: [3, 25, 1, 'Huts: how far people run'],
  panicLead: [0, 15, 0.5, 'Huts: people run from the wave (s before it hits)'], panicRun: [3, 15, 0.5, 'Huts: run-from-the-wave speed'],
};
const shan = { crowd: null, list: [], hits: 0 };

// ----- a car smashes through a hut -----
function shanHutHits() {
  if (!smash.on || netClient || state !== 'race') return;
  const C = TUNING.shanties;
  smash.huts.forEach((s, n) => {
    const h = BEACH.looseHuts[n]; if (!h || s.down || s.wreck || !h.g.visible) return;
    const p = h.g.position;
    for (const car of activeCars()) {
      if (!car.alive || car.falling || Math.hypot(car.pos.x - p.x, car.pos.z - p.z) > C.hitR || Math.abs(carY(car) - p.y) > 3) continue;
      smashHut(n, true); smashSend(); shan.hits++;
      car.vel.multiplyScalar(C.hitSlow); rumble(car, 0.5, 0.5, 160);
      break;
    }
  });
}

// ----- the crowd -----
function shanBuild() {
  shan.list = []; shan.crowd = null;
  const huts = BEACH.looseHuts || []; if (!huts.length || !BEACH.hutLat) return;
  let seed = 777; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shirts = [0xff5252, 0xffd23f, 0x40c4ff, 0x69f0ae, 0xff80ab, 0xffffff, 0xff9100, 0xb388ff], skins = [0xf1c27d, 0xe0ac69, 0x8d5524, 0xc68642, 0xffdbac];
  for (const h of huts) {
    const k0 = h.k;
    for (let n = 0; n < TUNING.shanties.perHut; n++) {
      // round the hut: on the sand behind it, beside it on the verge, a couple chatting out front
      const behind = n % 2 === 1, k = (k0 + Math.round((behind ? r() - 0.5 : (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.2)) * 12 / SPACING) + N) % N, lat = behind ? BEACH.hutLat(k) - 4 - r() * 6 : -(ROAD_W + 1.5 + r() * 4); // on the sand behind the hut, or on the verge beside it
      const p = trackPoint(k, lat);
      if (BEACH.groundH(p.x, p.z) < BEACH.seaY + 0.3 && Math.abs(lat) > ROAD_W + SH[k]) continue; // not in the sea
      shan.list.push({ hx: p.x, hz: p.z, x: p.x, z: p.z, k, y: 0, vy: 0, jy: 0, face: r() * 6.28, ph: r() * 6.28, calm: 0, shirt: shirts[Math.floor(r() * shirts.length)], skin: skins[Math.floor(r() * skins.length)], run: 0 });
    }
  }
  if (!shan.list.length) return;
  const n = shan.list.length;
  const HD = typeof beachPersonGeo === 'function' && typeof beachHDOn === 'function' && beachHDOn(), hdM = HD && new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }); // (modelled people: 41-beach-polish.js)
  const body = HD ? new T.InstancedMesh(beachPersonGeo('body'), hdM, n) : new T.InstancedMesh(new T.CylinderGeometry(0.32, 0.26, 1.15, 7), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), n);
  const legs = HD ? new T.InstancedMesh(beachPersonGeo('legs'), hdM, n) : new T.InstancedMesh(new T.CylinderGeometry(0.24, 0.2, 0.8, 6), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), n);
  const head = HD ? new T.InstancedMesh(beachPersonGeo('head'), hdM, n) : new T.InstancedMesh(new T.SphereGeometry(0.27, 8, 6), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), n);
  const c = new T.Color();
  shan.list.forEach((p, i) => { body.setColorAt(i, c.setHex(p.shirt)); legs.setColorAt(i, c.setHex(p.skin)); head.setColorAt(i, c.setHex(p.skin)); });
  for (const m of [body, legs, head]) { m.castShadow = true; m.frustumCulled = false; m.userData.dynamic = true; trackGroup.add(m); }
  shan.crowd = { body, legs, head };
}
function shanGround(p) {
  const k = p.k, lat = (p.x - P[k].x) * NRM[k].x + (p.z - P[k].z) * NRM[k].z;
  return Math.abs(lat) <= ROAD_W + SH[k] + 0.5 ? P[k].y : BEACH.groundH(p.x, p.z);
}
const shM4 = new T.Matrix4(), shQ = new T.Quaternion(), shV = new T.Vector3(), shS = new T.Vector3(), shE = new T.Euler();
function shanCrowdTick(dt, t) {
  const W = shan.crowd; if (!W) return;
  const C = TUNING.shanties, live = activeCars().filter(c => c.alive && !c.falling && c.mesh && c.mesh.group.visible);
  const water = BEACH.water ? BEACH.water.position.y : -1e9;
  // the wave's coming: everyone screams and runs inland, across the road and up into the hills
  const panic = tsu.on && tsu.go && tsu.rel > -C.panicLead, front = panic ? tsuFront(tsu.rel) : 0;
  if (panic && !shan.screamed) { shan.screamed = true; shanScream(); }
  shan.list.forEach((p, i) => {
    if (panic) {
      const k = p.k, lat = (p.x - P[k].x) * NRM[k].x + (p.z - P[k].z) * NRM[k].z, edge = ROAD_W + SH[k];
      if (!p.swept && lat < edge + 4 && tsuAlong(p.x, p.z) < front - 2) p.swept = true; // the wave caught them
      if (!p.goal) p.goal = edge + C.hills * (1 + ((p.ph * 7.3) % 1)); // (somewhere up the hill, different for each)
      const togo = p.goal - lat, sp = C.panicRun * (0.8 + ((p.ph * 3.1) % 0.4)) * smooth01(Math.min(1, (tsu.rel + C.panicLead) * 2 + ((p.ph * 5.7) % 0.5) - 0.5));
      if (togo > 0.3 && !p.swept && sp > 0) {
        let mx = NRM[k].x, mz = NRM[k].z; // inland
        for (const c of live) { const dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz); if (d < 6) { mx += dx / d * 0.6; mz += dz / d * 0.6; if (d < 3.5 && p.jy <= 0 && p.vy === 0) p.vy = 6.5; } } // (dodging cars on the way over the road)
        const ml = Math.hypot(mx, mz); p.x += mx / ml * Math.min(togo, sp * dt); p.z += mz / ml * Math.min(togo, sp * dt);
        const da = ((Math.atan2(mx, mz) - p.face) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; p.face += Math.max(-dt * 10, Math.min(dt * 10, da));
        p.run = Math.min(1, p.run + dt * 4);
      } else if (!p.swept) { // safe up the hill: turn round and watch, arms waving
        p.run = Math.max(0, p.run - dt * 2);
        const da = ((Math.atan2(-NRM[k].x, -NRM[k].z) - p.face) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; p.face += Math.max(-dt * 3, Math.min(dt * 3, da));
      }
      if (p.vy !== 0 || p.jy > 0) { p.jy += p.vy * dt; p.vy -= 22 * dt; if (p.jy <= 0) { p.jy = 0; p.vy = 0; } }
      shanPose(W, p, i, t, false, p.swept, water);
      return;
    }
    // the nearest car coming, and which way is away from it: off to the side of its path, and away from the road
    let best = null, bd = C.scatterR;
    for (const c of live) { const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z); if (d < bd) { bd = d; best = c; } }
    let mx = 0, mz = 0, sp = 0;
    if (best) {
      const vx = best.vel.x, vz = best.vel.y, v = Math.hypot(vx, vz) || 1, ux = vx / v, uz = vz / v;
      const rx = p.x - best.pos.x, rz = p.z - best.pos.z, side = -rx * uz + rz * ux >= 0 ? 1 : -1;
      const sx = -uz * side, sz = ux * side, k = p.k, ox = -NRM[k].x, oz = -NRM[k].z; // out to sea (the - side)
      mx = sx + ox * 0.8 + rx / (bd || 1) * 0.4; mz = sz + oz * 0.8 + rz / (bd || 1) * 0.4; sp = C.run; p.calm = C.calm; p.run = Math.min(1, p.run + dt * 4);
      // too close to get away: a leap out of the way
      if (bd < 3.5 && p.jy <= 0 && p.vy === 0) p.vy = 6.5;
    } else {
      p.calm -= dt; p.run = Math.max(0, p.run - dt * 2);
      if (p.calm <= 0) { mx = p.hx - p.x; mz = p.hz - p.z; const d = Math.hypot(mx, mz); sp = d > 0.3 ? Math.min(C.walk, d) : 0; }
    }
    const ml = Math.hypot(mx, mz);
    if (ml > 1e-3 && sp > 0) {
      let nx = p.x + mx / ml * sp * dt, nz = p.z + mz / ml * sp * dt;
      const fx = nx - p.hx, fz = nz - p.hz, fd = Math.hypot(fx, fz);
      if (fd > C.flee) { nx = p.hx + fx / fd * C.flee; nz = p.hz + fz / fd * C.flee; }
      p.x = nx; p.z = nz;
      const da = ((Math.atan2(mx, mz) - p.face) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; p.face += Math.max(-dt * 8, Math.min(dt * 8, da));
    }
    if (p.vy !== 0 || p.jy > 0) { p.jy += p.vy * dt; p.vy -= 22 * dt; if (p.jy <= 0) { p.jy = 0; p.vy = 0; } }
    shanPose(W, p, i, t, !best && p.calm <= 0, (tsu.wrecked && !p.goal) || p.swept, water);
  });
  W.body.instanceMatrix.needsUpdate = W.legs.instanceMatrix.needsUpdate = W.head.instanceMatrix.needsUpdate = true;
}
// one person's matrices (hidden: washed off the beach by the wave; they're back for the next match)
function shanPose(W, p, i, t, idle, gone, water) {
  const g = shanGround(p), hide = gone || g < water - 0.4 ? 0.0001 : 1;
  const bob = p.run > 0.1 ? Math.abs(Math.sin(t * 14 + p.ph)) * 0.25 * p.run : Math.sin(t * 2 + p.ph) * 0.03;
  const lean = p.run * 0.35, wave = idle || (p.goal && p.run < 0.1) ? Math.sin(t * (p.goal ? 9 : 3) + p.ph) * (p.goal ? 0.15 : 0.06) : 0;
  shE.set(lean, p.face, wave, 'YXZ'); shQ.setFromEuler(shE);
  shV.set(p.x, g + 0.4 + bob + p.jy, p.z); shS.set(hide, hide, hide); shM4.compose(shV, shQ, shS); W.legs.setMatrixAt(i, shM4);
  shV.set(p.x, g + 1.35 + bob + p.jy, p.z); shM4.compose(shV, shQ, shS); W.body.setMatrixAt(i, shM4);
  shV.set(p.x + Math.sin(p.face) * lean * 0.5, g + 2.2 + bob + p.jy, p.z + Math.cos(p.face) * lean * 0.5); shM4.compose(shV, shQ, shS); W.head.setMatrixAt(i, shM4);
}
// the scream: from the bunch of beach-goers nearest the camera (a recording if there is one, 'crowd.scream'
// from the sound studio; otherwise a synth crowd shriek), and a second wave of it a moment later
function shanScream() {
  if (typeof sfx !== 'function' || !shan.list.length) return;
  const cp = typeof camera !== 'undefined' && camera ? camera.position : { x: 0, z: 0 };
  let best = shan.list[0], bd = 1e18; for (const p of shan.list) { const d = (p.x - cp.x) ** 2 + (p.z - cp.z) ** 2; if (d < bd) { bd = d; best = p; } }
  sfx('crowd.scream', { x: best.x, z: best.z }, 1);
  setTimeout(() => { if (shan.screamed) sfx('crowd.scream', { x: best.x, z: best.z }, 0.7); }, 1600);
}
if (typeof SFX !== 'undefined' && !SFX['crowd.scream']) SFX['crowd.scream'] = { gap: 1, v: 0.9, f(t, o, k) {
  // a bank of shrieking voices through an 'aah' vowel, each jumping up, wobbling and tailing off, with breathy noise
  for (let i = 0; i < 9; i++) {
    const st = t + Math.random() * 0.7, len = 0.7 + Math.random() * 0.7, f0 = 380 + Math.random() * 420;
    const g = aG(o, 0.0001); g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.05 * k, st + 0.06); g.gain.setValueAtTime(0.05 * k, st + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, st + len);
    const f1 = aF('bandpass', 850 + Math.random() * 250, 3, g), f2 = aF('bandpass', 1700 + Math.random() * 600, 4, aG(g, 0.5));
    const v = aO('sawtooth', f0, st, len, f1); v.connect(f2);
    v.frequency.setValueAtTime(f0, st); v.frequency.exponentialRampToValueAtTime(f0 * 1.35, st + 0.12); v.frequency.exponentialRampToValueAtTime(f0 * 0.75, st + len);
    aO('sine', 5.5 + Math.random() * 3, st, len, aG(v.frequency, f0 * 0.04)); // (the wobble)
  }
  const n = aEnv(aG(o), t, 0.08, 0.06 * k, 1.4); aN(t, 1.6, aF('bandpass', 2400, 0.8, n));
} };
function shanReset() { shan.screamed = false; for (const p of shan.list) { p.x = p.hx; p.z = p.hz; p.jy = 0; p.vy = 0; p.calm = 0; p.run = 0; p.goal = 0; p.swept = false; } }

// ----- hooks -----
const shBaseKit = KITS.beach;
KITS.beach = function (def) { shBaseKit(def); try { shanBuild(); } catch (e) { console.warn('beach crowd', e); } };
const shBaseBuildTrack = buildTrack;
buildTrack = function (...a) { shan.list = []; shan.crowd = null; return shBaseBuildTrack(...a); };
const shBaseBeachTick = beachTick;
beachTick = function (dt, t) {
  shBaseBeachTick(dt, t);
  if (!curTrack || curTrack.theme !== 'beach') return;
  shanHutHits();
  shanCrowdTick(dt, t == null ? performance.now() / 1000 : t);
};
const shBaseTsuReset = tsunamiReset;
tsunamiReset = function (...a) { const r = shBaseTsuReset(...a); shanReset(); return r; };
window.__shanties = { shan, build: () => { shanBuild(); return shan.list.length; }, huts: () => (BEACH.looseHuts || []).map((h, n) => { const k = h.k, p = h.g.position; return { k, lat: (p.x - P[k].x) * NRM[k].x + (p.z - P[k].z) * NRM[k].z, edge: ROAD_W + SH[k], down: !!(smash.huts[n] && smash.huts[n].down), x: p.x, z: p.z }; }) };
// (the first track was built before these beach hooks loaded: src/39-beach-sky.js, the last beach file, builds it again)
