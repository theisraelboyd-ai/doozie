// ---------- Volcano Run: the eruption ----------
// The route is fixed (see 03-x-kit-volcano.js): laps 1 and 2 spiral up inside the crater, lap 3 goes
// over the bridge, off the rim and down the outside. This file plays the eruption around the leader:
//   calm      lap 1 (and 4, 7...): thin smoke from the summit vent
//   building  partway up lap 2: the smoke column thickens, the ground rumbles, the camera pulls out
//   erupting  as the leader nears the summit: lava fountains, red sky, the bridge shudders and
//             everyone goes over it, off the rim and down the outside (all of lap 3)
//   calm      once the leader is back at the start; three laps later it blows again, bigger
// window.__volcano = { phase, lap (1-3 within the cycle), erupted (count), heat (0..1), build (0..1),
// crater, bombs } for the camera, sound, weapons and guest lanes.
TUNING.volcano = {
  buildFrom: 0.3,    // the column starts to build this far round lap 2 (0 = the lap 2 arch)
  warnAt: 180,       // the eruption goes off when the leader is this many metres from the summit (the bridge rises then)
  rise: 3,           // seconds the eruption takes to build to full (shudder, spills)
  skyHeat: 0.75,     // how red the sky goes during an eruption (0 = not at all)
  fountains: 1,      // lava fountain particles (x normal)
  rumble: 1,         // pad rumble and ground shake while it builds and blows (x normal)
  flowSpeed: 24,     // the lava flow's speed on the level (m/s): after the eruption it chases the pack from the summit
  flowDownhill: 1.7, // ...and this much faster down the steep face (cars that land the jump badly get caught)
  flowCatch: 30,     // a car this close behind the front is swallowed (knocked out), metres
  flowLag: 55,       // the front never falls further than this behind the last car on the face, metres: always right behind you
  flowCool: 25,      // seconds the flow takes to cool to dark crust once it has stopped
  bermKeep: 0.7,     // how much of your sideways speed a berm turns into forwards speed (0 = none, 1 = all)
  spillTop: 0.45,    // top speed while you're in a lava spill on the run round the foot (x normal)
  bombs: 0,          // 1 = the weapons lane's lava bombs rain down while it erupts. Quentin (B48): far too many, so off; the spills replace them
};
TUNING_RANGES.volcano = {
  buildFrom: [0, 0.9, 0.05, 'Volcano: smoke builds from (fraction of lap 2)'], warnAt: [50, 400, 10, 'Volcano: erupts this far before the summit (m)'], rise: [0.5, 8, 0.5, 'Volcano: bridge rise time (s)'], spillTop: [0.1, 1, 0.05, 'Volcano: speed in a lava spill (x normal)'], bermKeep: [0, 1, 0.05, 'Volcano: berm keeps sideways speed'], flowSpeed: [5, 45, 1, 'Lava flow: speed (m/s)'], flowDownhill: [1, 3, 0.05, 'Lava flow: faster down the face (x)'], flowCatch: [5, 80, 1, 'Lava flow: catches cars this close (m)'], flowLag: [20, 200, 5, 'Lava flow: most it falls behind the last car (m)'], flowCool: [3, 60, 1, 'Lava flow: cools after (s)'], bombs: [0, 1, 1, 'Volcano: lava bombs (1 = on)'],
  skyHeat: [0, 1, 0.05, 'Volcano: red sky amount'], fountains: [0, 3, 0.1, 'Volcano: lava fountains'], rumble: [0, 2, 0.1, 'Volcano: rumble'],
};
const volc = { phase: 'calm', lap: 1, heat: 0, build: 0, rise: 0, fountainT: 0, rumbleT: 0,
  flow: { on: false, done: false, front: 0, stop: 0, coolT: 0, caught: 0 } };
window.__volcano = volc;
volc.track = () => ({ P, N, SPACING, VOLC, SH }); // for tests and tools
volc.def = () => curTrack;
volc.crater = VOLC.crater; // where lava bombs launch from (18-weapons)
const volSky = new T.Color(), volRed = new T.Color(0x9a2c12);

function volcanoLeader() {
  const a = activeCars().filter(c => c.alive && !c.falling);
  return a.length ? a.reduce((x, y) => (y.prog > x.prog ? y : x)) : null;
}
function volcanoLapAt(k) { // 0, 1 or 2: which lap of the three-lap loop sample k is on
  const f = k / N, s = VOLC.lapStarts;
  return f >= s[2] ? 2 : f >= s[1] ? 1 : 0;
}
function volcanoSetPhase(p) {
  if (volc.phase === p) return;
  if (volc.phase === 'erupting' && p !== 'erupting') VOLC.erupted++;
  volc.phase = p; VOLC.phase = p;
  const blow = p === 'erupting';
  if (blow) {
    const g = VOLC.crater;
    for (let n = 0; n < 4; n++) burst(g.x, g.y + 2, g.z, n % 2 ? 0x2a2220 : 0xff6a1f, 18, 16, 14, 1.4);
    if (typeof sfx === 'function') sfx('volcano.erupt', { x: VOLC.crater.x, z: VOLC.crater.z }); else noise(1.2, 0.5, 180);
    if (typeof mus !== 'undefined') mus.event = 'erupt';
    toast('<b style="color:#ff6a1f">ERUPTION!</b> Over the bridge, off the rim and down the mountain!');
    for (const c of activeCars()) if (c.alive) rumble(c, 0.9 * TUNING.volcano.rumble, 0.9 * TUNING.volcano.rumble, 900);
  } else if (typeof mus !== 'undefined' && mus.event === 'erupt') mus.event = null;
  if (p === 'calm') volcanoFlowReset();
}
function volcanoFlowReset() {
  const f = volc.flow, F = VOLC.flow;
  f.on = f.done = false; f.coolT = 0;
  if (F) { F.rib.geometry.setDrawRange(0, 0); F.head.visible = false; F.fan.visible = false; F.mat.emissiveIntensity = 2.2; }
}
// the lava flow: starts at the summit once the leader is over the rim, chases the pack down the face and
// stops at the corner at the bottom. Anyone it reaches on the way is swallowed.
function volcanoFlowTick(dt, t, lead) {
  const f = volc.flow, F = VOLC.flow, V = TUNING.volcano;
  if (!F) return;
  f.stop = F.stop;
  if (!f.on && !f.done && volc.phase === 'erupting' && lead && lead.idx >= VOLC.bridgeK[1] && lead.idx < F.stop + 200) {
    f.on = true; f.front = F.from; f.caught = 0;
    if (typeof sfx === 'function') sfx('lava.hiss', { x: P[F.from].x, z: P[F.from].z });
    toast('<b style="color:#ff6a1f">The lava is coming!</b> Make the corner at the bottom!');
  }
  if (f.on && !f.done) {
    const k = Math.min(F.stop, Math.floor(f.front)), down = (GRADE[k] || 0) < -0.12;
    f.front += V.flowSpeed * (down ? V.flowDownhill : 1) * dt / SPACING;
    // never fall too far behind the last car on the way down: the lava stays right behind the pack, so it
    // only catches you when you slow down (a bad landing, a berm, a weapon), and it's always in the picture
    let last = 1e9;
    for (const c of activeCars()) if (c.alive && !c.falling && c.idx > f.front && c.idx <= F.stop) last = Math.min(last, c.idx);
    if (last < 1e9) f.front = Math.max(f.front, last - V.flowLag / SPACING);
    if (f.front >= F.stop) { f.front = F.stop; f.done = true; F.fan.visible = true; burst(F.fan.position.x, F.fan.position.y + 2, F.fan.position.z, 0xff6a1f, 30, 14, 12, 1.4); }
    // swallow anyone just behind the front
    if (state === 'race') for (const c of activeCars()) {
      if (!c.alive || c.falling || c.ghostT > 0) continue;
      const behind = (f.front - c.idx) * SPACING;
      if (c.idx >= F.from && c.idx <= F.stop && behind >= 0 && behind <= V.flowCatch) {
        f.caught++; burst(c.pos.x, (c.gy || 0) + 1, c.pos.z, 0xff4d00, 24, 10, 12, 1.2);
        knockOut(c, 'was swallowed by the lava');
      }
    }
  }
  if (f.on) {
    const k = Math.min(F.stop, Math.floor(f.front)), front = P[k];
    F.rib.geometry.setDrawRange(0, Math.max(0, (k - F.from)) * 6);
    F.head.visible = !f.done;
    if (!f.done) {
      F.head.position.set(front.x, front.y, front.z); F.head.rotation.y = Math.atan2(TAN[k].x, TAN[k].z);
      F.head.children.forEach((b, n) => { b.position.y = 1.2 + Math.sin(t * 7 + n * 1.3) * 0.5; b.rotation.y = t * (n % 2 ? 1 : -1); });
      if (Math.random() < dt * 20) burst(front.x + (Math.random() - 0.5) * 14, front.y + 2, front.z + (Math.random() - 0.5) * 14, Math.random() < 0.4 ? 0xffd166 : 0xff4d00, 4, 8, 10, 0.8);
    } else {
      f.coolT += dt; F.mat.emissiveIntensity = 2.2 * Math.max(0.08, 1 - f.coolT / V.flowCool);
    }
  }
}

function volcanoTick(dt, t) {
  if (!curTrack || curTrack.id !== 'volcano') return;
  const V = TUNING.volcano, lead = volcanoLeader();
  // which phase: from where the leader is on the three-lap loop
  if (lead && (state === 'race' || state === 'countdown')) {
    const lap = volcanoLapAt(lead.idx), f = lead.idx / N;
    volc.lap = lap + 1;
    if (lap === 1) { // lap 2: it builds as you climb, and blows as the leader nears the summit
      const s = VOLC.lapStarts[1], top = VOLC.lapStarts[2], into = (f - s) / Math.max(1e-6, top - s);
      const blowAt = top - V.warnAt / (N * SPACING);
      if (f >= blowAt) volcanoSetPhase('erupting');
      else if (into >= V.buildFrom) volcanoSetPhase('building');
      volc.build = Math.max(0, Math.min(1, (f - s - V.buildFrom * (top - s)) / Math.max(1e-6, blowAt - s - V.buildFrom * (top - s))));
    } else if (lap === 2) { volcanoSetPhase('erupting'); volc.build = 1; }
    else { volcanoSetPhase('calm'); volc.build = 0; }
  }
  volcanoFlowTick(dt, t, lead);
  const blow0 = volc.phase === 'erupting';
  volc.rise = Math.max(0, Math.min(1, volc.rise + (blow0 ? 1 : -0.3) * dt / Math.max(0.1, V.rise)));
  // the bridge stays in place all race (Quentin, B56: a bridge sunk out of sight left a road missing at the
  // summit and a stub of road hanging at the rim); it shudders while the volcano erupts
  if (VOLC.bridge) { VOLC.bridge.visible = true; VOLC.bridge.position.y = blow0 ? Math.sin(t * 37) * 0.06 * (1 - volc.rise) : 0; }
  VOLC.bombs = volc.bombs = V.bombs >= 1;
  if (VOLC.spills) for (const sp of VOLC.spills) { sp.g.visible = volc.rise > 0.5; if (sp.g.visible) sp.g.children[0].scale.y = 0.2 + 0.05 * Math.sin(t * 6 + sp.k); }
  const blow = blow0, bigger = 1 + Math.min(2, VOLC.erupted) * 0.35; // each eruption a bit bigger
  volc.heat += ((blow ? 1 : volc.phase === 'building' ? 0.25 * volc.build : 0) - volc.heat) * Math.min(1, dt * (blow ? 1.5 : 0.4));
  // sky and fog redden with the heat
  const sky = curTrack.sky, fancy = settings.gfx === 'fancy';
  volSky.setHex(fancy ? sky.fancy : sky.simple).lerp(volRed, volc.heat * V.skyHeat);
  if (scene.background && scene.background.isColor) scene.background.copy(volSky);
  scene.fog.color.copy(volSky);
  // the lava lake breathes; brighter while it blows
  if (VOLC.lavaM) VOLC.lavaM.emissiveIntensity = 1.4 + Math.sin(t * 2.1) * 0.25 + volc.heat * 1.6;
  if (VOLC.craterLight) VOLC.craterLight.intensity = 2200 + Math.sin(t * 3.3) * 300 + volc.heat * 5000;
  // the smoke column: puffs rise from the crater and loop, thicker as it builds
  const thick = 0.35 + 0.65 * Math.max(volc.heat, volc.build) * bigger;
  if (VOLC.smoke) for (const s of VOLC.smoke) {
    const u = (s.ph + t * 0.03 * (1 + volc.heat)) % 1, sz = (14 + u * 70) * thick;
    s.m.position.set(VOLC.crater.x + Math.sin(u * 5 + s.ph * 9) * 8 + u * 40, VOLC.crater.y + 8 + u * 170 * thick, VOLC.crater.z - u * 25);
    s.m.scale.set(sz, sz, 1); s.m.quaternion.copy(camera.quaternion);
    s.m.material.opacity = 0.6 * (1 - u) * Math.min(1, u * 8) * (0.5 + thick * 0.5);
  }
  // lava fountains and falling embers while it blows
  if (blow && state !== 'menu') {
    volc.fountainT -= dt;
    if (volc.fountainT <= 0 && V.fountains > 0) {
      volc.fountainT = 0.12 / (V.fountains * bigger);
      const a = Math.random() * 6.28, r = Math.random() * VOLC.VENT_R;
      burst(VOLC.crater.x + Math.cos(a) * r, VOLC.crater.y - 3, VOLC.crater.z + Math.sin(a) * r, Math.random() < 0.3 ? 0xffd166 : 0xff4d00, 6, 14 * bigger, 30 * bigger, 1.8);
    }
  }
  // the ground rumbles as it builds
  if ((volc.phase === 'building' && volc.build > 0.5) || blow) {
    volc.rumbleT -= dt;
    if (volc.rumbleT <= 0) {
      volc.rumbleT = blow ? 1.2 : 2.5;
      const s = (blow ? 0.5 : 0.25 * volc.build) * V.rumble;
      if (state === 'race') for (const c of activeCars()) if (c.alive && c.human) rumble(c, s, s * 0.6, 500);
      if (typeof sfx === 'function') sfx('volcano.rumble', { x: VOLC.crater.x, z: VOLC.crater.z }, s);
    }
  }
}

// Edges (Quentin, B56): every edge keeps you on the road except the rickety bits. A berm on the outside of a
// bend carries you round it (no bounce, most of your speed kept); a rock wall bounces you; on the plank
// bridges and the mine trestle there are no sides, and over you go (even with falling-off set to Bouncy:
// those are the knock-off spots).
const volBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (!curTrack || curTrack.id !== 'volcano' || !VOLC.side) return volBaseEdgeCheck(car, dt);
  const k = car.idx, sd = VOLC.side[k];
  const lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, edge = ROAD_W + SH[k];
  // in a lava spill (eruption lap, the run round the foot): bogged down, sparks, a shudder
  if (VOLC.spills && volc.rise > 0.5) for (const sp of VOLC.spills) {
    let dk = k - sp.k; if (dk > N / 2) dk -= N; if (dk < -N / 2) dk += N;
    if (Math.abs(dk) <= sp.len && lat * sp.side > -1 && Math.abs(lat) < ROAD_W + 1.5) {
      const sp2 = Math.hypot(car.vel.x, car.vel.y), cap = TUNING.feel.topSpeed * TUNING.volcano.spillTop;
      if (sp2 > cap) { const f = Math.max(cap / sp2, 1 - 4 * dt); car.vel.x *= f; car.vel.y *= f; }
      if (Math.random() < dt * 12) burst(car.pos.x, (car.gy || P[k].y) + 0.6, car.pos.z, Math.random() < 0.5 ? 0xffd166 : 0xff4d00, 3, 6, 6, 0.5);
      if (car.human && Math.random() < dt * 3) rumble(car, 0.3, 0.5, 150);
    }
  }
  // driving through the flow's hot trail (behind the front, before it cools): bogged down like a spill
  const fl = volc.flow;
  if (fl.on && VOLC.flow && k >= VOLC.flow.from && k < fl.front - TUNING.volcano.flowCatch / SPACING && fl.coolT < TUNING.volcano.flowCool * 0.6) {
    const sp2 = Math.hypot(car.vel.x, car.vel.y), cap = TUNING.feel.topSpeed * TUNING.volcano.spillTop;
    if (sp2 > cap) { const f = Math.max(cap / sp2, 1 - 3 * dt); car.vel.x *= f; car.vel.y *= f; }
  }
  if (Math.abs(lat) <= edge || !sd) return;
  const s = Math.sign(lat), kind = sd[s > 0 ? 'L' : 'R'];
  if (kind === 'drop') {
    if (Math.abs(lat) > edge + 0.6 && !car.falling && car.alive) { car.falling = true; car.vy = 2; knockOut(car, VOLC.rickety && Math.hypot(P[k].x, P[k].z) < VOLC.WALL_IN ? 'fell off the plank bridge' : 'fell off the mine trestle'); }
    return;
  }
  const push = Math.abs(lat) - edge;
  car.pos.x -= NRM[k].x * s * push; car.pos.z -= NRM[k].z * s * push;
  const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z;
  if (vn * s <= 0) return;
  if (kind === 'berm') { // banked: the sideways speed turns into forwards speed
    const vt = car.vel.x * TAN[k].x + car.vel.y * TAN[k].z, keep = TUNING.volcano.bermKeep;
    const nt = Math.sign(vt || 1) * Math.sqrt(vt * vt + keep * vn * vn);
    car.vel.x = TAN[k].x * nt; car.vel.y = TAN[k].z * nt;
    if (Math.abs(vn) > 10 && car.human) rumble(car, 0.2, 0.3, 90);
    return;
  }
  car.vel.x -= NRM[k].x * vn * 1.5; car.vel.y -= NRM[k].z * vn * 1.5;
  if (Math.abs(vn) > 8) { burst(car.pos.x, (car.gy || P[k].y) + 0.8, car.pos.z, 0x5b4a40, 6, 5, 4, 0.5); rumble(car, 0.4, 0.3, 120); }
};

// Respawn: the laps share the same road, so pick the copy of the respawn spot on the leader's lap,
// not just the first one found (which could put a car a whole lap out).
const volBaseRespawnPoint = respawnPoint;
respawnPoint = function () {
  if (!curTrack || curTrack.id !== 'volcano') return volBaseRespawnPoint();
  const lead = volcanoLeader(), ref = lead ? lead.idx : 0, span = Math.round(N / 6);
  let best = 1e18, bi = ref;
  for (let o = -span; o <= Math.round(40 / SPACING); o++) {
    const k = ((ref + o) % N + N) % N, dx = camTarget.x - P[k].x, dz = camTarget.z - P[k].z, d = dx * dx + dz * dz;
    if (d < best) { best = d; bi = k; }
  }
  return ((bi - Math.round(10 / SPACING)) % N + N) % N;
};
