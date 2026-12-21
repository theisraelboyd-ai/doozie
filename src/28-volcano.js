// ---------- Volcano Run: the volcano wakes up a bit more each lap, then blows ----------
// The route is fixed (see 03-x-kit-volcano.js): laps 1 and 2 spiral up inside the crater, lap 3 goes
// over the bridge, off the rim and down the outside, then back round to the start. Quentin (12-17): the
// old lava flow that chased the pack down the face caught everyone when a round restarted on the slope,
// so now it builds up lap by lap and only blows once every car is safely on the bottom straight:
//   calm      lap 1: thin smoke from the summit vent
//   building  lap 2: the ash cloud thickens, the ground rumbles, lava spills onto the top rings
//   erupting  lap 3: fountains, red sky, the bridge shudders, lava spills on the run round the foot
//   blowing   everyone's on the bottom straight (the gate straight, the start line's on it): the big one.
//             Lava pours down the face behind you (harmless), then it all resets and the next three laps
//             build up again, a bit bigger each time.
// window.__volcano = { phase, lap (1-3 within the cycle), level (0..3 through the cycle), heat (0..1),
// build (0..1), stage ('build' | 'blown'), blowT, crater, flow } for the camera, sound and guest lanes.
TUNING.volcano = {
  buildFrom: 0.3,    // the ash cloud starts to build this far round lap 2 (0 = the lap 2 arch)
  warnAt: 180,       // lap 3's eruption starts when the leader is this many metres from the summit
  rise: 3,           // seconds the lap 3 eruption takes to build to full (the bridge shudder)
  safeBack: 60,      // the bottom straight, for the big blow: from this many metres before the start line...
  safeAhead: 200,    // ...to this many after it (the blow waits till every car is in there)
  blowTime: 7,       // seconds the big blow lasts (fountains, shake, the lava pouring down the face)
  skyHeat: 0.75,     // how red the sky goes when it blows (0 = not at all)
  fountains: 1,      // lava fountain particles (x normal)
  rumble: 1,         // pad rumble and ground shake while it builds and blows (x normal)
  flowSpeed: 24,     // the lava pouring down the face after the blow (m/s on the level; harmless, just for show)
  flowDownhill: 1.7, // ...and this much faster down the steep face
  flowCool: 25,      // seconds the lava on the face takes to cool to dark crust
  bermKeep: 0.7,     // how much of your sideways speed a berm turns into forwards speed (0 = none, 1 = all)
  spillTop: 0.45,    // top speed while you're in a lava spill (x normal)
  spillGrow: 2.5,    // seconds a lava spill takes to spread across its half of the road
  blowCam: 1,        // 1 = the eruption shot while it blows: the chase cam swings up and back to show the whole mountain going off over the pack, then back down behind the cars (the one break from the chase cam)
  blowCamUp: 85,     // ...how high above the pack (m; at least above the crater rim, to see into it)
  blowCamBack: 120,  // ...how far behind it (m)
  blowCamFov: 62,    // ...lens
  blowCamIn: 1.2,    // ...how fast it swings out and back (1 = a second)
  blowCamHold: 5.5,  // ...seconds it holds the shot (the blow lasts blowTime)
  duckCam: 1,        // 1 = under the eruption bridge (it crosses over the top rings just before the second plank bridge) the chase cam drops low behind the cars, below the deck, so the bridge never hides the road (Quentin 12-21)
  duckGap: 4,        // ...how far below the deck it stays (m)
  duckIn: 1.5,       // ...how fast it drops and comes back up (1 = a second)
  bombs: 0,          // 1 = the weapons lane's lava bombs rain down on lap 3. Quentin (B48): far too many, so off
};
TUNING_RANGES.volcano = {
  buildFrom: [0, 0.9, 0.05, 'Volcano: ash builds from (fraction of lap 2)'], warnAt: [50, 400, 10, 'Volcano: lap 3 erupts this far before the summit (m)'], rise: [0.5, 8, 0.5, 'Volcano: bridge shudder build time (s)'],
  safeBack: [0, 200, 5, 'Volcano: big blow zone starts before the line (m)'], safeAhead: [50, 400, 10, 'Volcano: big blow zone ends after the line (m)'], blowTime: [2, 20, 0.5, 'Volcano: big blow lasts (s)'],
  spillTop: [0.1, 1, 0.05, 'Volcano: speed in a lava spill (x normal)'], spillGrow: [0.2, 8, 0.1, 'Volcano: lava spill spreads in (s)'], bermKeep: [0, 1, 0.05, 'Volcano: berm keeps sideways speed'],
  flowSpeed: [5, 60, 1, 'Volcano: lava down the face after the blow (m/s)'], flowDownhill: [1, 3, 0.05, 'Volcano: lava faster down the face (x)'], flowCool: [3, 60, 1, 'Volcano: lava cools after (s)'], bombs: [0, 1, 1, 'Volcano: lava bombs (1 = on)'],
  blowCam: [0, 1, 1, 'Volcano: eruption shot (1 = on)'], blowCamUp: [10, 250, 1, 'Volcano: eruption shot height (m)'], blowCamBack: [0, 300, 1, 'Volcano: eruption shot behind the pack (m)'], blowCamFov: [35, 85, 1, 'Volcano: eruption shot lens'], blowCamIn: [0.2, 4, 0.1, 'Volcano: eruption shot swing speed'], blowCamHold: [1, 20, 0.5, 'Volcano: eruption shot holds (s)'],
  duckCam: [0, 1, 1, 'Volcano: camera ducks under the bridge (1 = on)'], duckGap: [1, 15, 0.5, 'Volcano: camera stays this far under the bridge (m)'], duckIn: [0.3, 5, 0.1, 'Volcano: camera duck speed'],
  skyHeat: [0, 1, 0.05, 'Volcano: red sky amount'], fountains: [0, 3, 0.1, 'Volcano: lava fountains'], rumble: [0, 2, 0.1, 'Volcano: rumble'],
};
const volc = { phase: 'calm', lap: 1, level: 0, stage: 'build', armed: false, cyc: 0, blowT: 0, blowK: 0, rockHits: 0, heat: 0, build: 0, rise: 0, fountainT: 0, rumbleT: 0, blows: 0,
  flow: { on: false, done: false, front: 0, stop: 0, coolT: 0 } };
window.__volcano = volc;
volc.track = () => ({ P, N, SPACING, VOLC, SH }); // for tests and tools
volc.def = () => curTrack;
volc.setDamage = (br, d) => volcanoSetDamage(br, d); // for tests and tools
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
function volcanoLevelAt(k) { // 0..3 through the three-lap cycle: lap 1 is 0-1, lap 2 is 1-2, lap 3 is 2-3
  const f = k / N, s = VOLC.lapStarts;
  return f < s[1] ? f / s[1] : f < s[2] ? 1 + (f - s[1]) / (s[2] - s[1]) : 2 + (f - s[2]) / (1 - s[2]);
}
function volcanoFromLine(k) { // metres from the start line along the road (negative = still before it)
  let d = (((k % N) + N) % N) * SPACING; const L = N * SPACING;
  if (d > L / 2) d -= L;
  return d;
}
function volcanoSafe(c) { const d = volcanoFromLine(c.idx); return d >= -TUNING.volcano.safeBack && d <= TUNING.volcano.safeAhead; }
function volcanoSetPhase(p) {
  if (volc.phase === p) return;
  volc.phase = p; VOLC.phase = p;
  if (p === 'erupting') { // lap 3: it's getting going (the big one waits for the bottom straight)
    const g = VOLC.crater;
    for (let n = 0; n < 2; n++) burst(g.x, g.y + 2, g.z, n % 2 ? 0x2a2220 : 0xff6a1f, 14, 12, 12, 1.2);
    if (typeof sfx === 'function') sfx('volcano.rumble', { x: g.x, z: g.z }, 1);
    toast('<b style="color:#ff6a1f">The volcano\'s waking up!</b> Over the bridge and down the mountain!');
    for (const c of activeCars()) if (c.alive) rumble(c, 0.5 * TUNING.volcano.rumble, 0.5 * TUNING.volcano.rumble, 600);
  }
  if (typeof mus !== 'undefined') { if (p === 'erupting' || p === 'blowing') mus.event = 'erupt'; else if (mus.event === 'erupt') mus.event = null; }
}
// the big one: everyone's on the bottom straight
function volcanoBlow() {
  const V = TUNING.volcano, g = VOLC.crater;
  volc.stage = 'blown'; volc.armed = false; volc.blowT = V.blowTime; volc.blows++; VOLC.erupted++;
  volcanoSetPhase('blowing');
  for (let n = 0; n < 8; n++) burst(g.x + (Math.random() - 0.5) * 20, g.y + 4, g.z + (Math.random() - 0.5) * 20, n % 3 ? 0xff6a1f : 0x2a2220, 30, 26, 40, 2.2);
  if (typeof sfx === 'function') sfx('volcano.erupt', { x: g.x, z: g.z }); else noise(1.2, 0.5, 180);
  if (typeof camShake !== 'undefined') camShake = Math.max(camShake, 0.6);
  toast('<b style="color:#ff6a1f">KA-BOOM!</b> The volcano blows!');
  for (const c of activeCars()) if (c.alive) rumble(c, 1 * V.rumble, 1 * V.rumble, 1200);
  // the lava pours out of the summit, over the bridge and down the face you've just come down (for show)
  const f = volc.flow, F = VOLC.flow;
  if (F) { volcanoFlowReset(); f.on = true; f.front = F.from; if (typeof sfx === 'function') sfx('lava.hiss', { x: P[F.from].x, z: P[F.from].z }); }
  volcanoPlumeStart();
}
// back to a sleepy volcano for the next three laps (a new match, or after the blow)
function volcanoReset() {
  volc.stage = 'build'; volc.armed = false; volc.cyc = 0; volc.blowT = 0; volc.level = 0;
  volcanoFlowReset();
  if (VOLC.spills) for (const sp of VOLC.spills) { sp.grow = 0; sp.g.visible = false; }
  if (typeof volcanoResetHook === 'function') volcanoResetHook();
}
function volcanoFlowReset() {
  const f = volc.flow, F = VOLC.flow;
  f.on = f.done = false; f.coolT = 0;
  if (F) { F.rib.geometry.setDrawRange(0, 0); F.head.visible = false; F.fan.visible = false; F.mat.emissiveIntensity = 2.2; }
}
// after the blow the lava pours from the summit down the face to the corner at the bottom and cools there.
// Nobody's on the face by then (the blow waits for the bottom straight) and it doesn't hurt anyone anyway.
function volcanoFlowTick(dt, t) {
  const f = volc.flow, F = VOLC.flow, V = TUNING.volcano;
  if (!F || !f.on) return;
  f.stop = F.stop;
  if (!f.done) {
    const k = Math.min(F.stop, Math.floor(f.front)), down = (GRADE[k] || 0) < -0.12;
    f.front += V.flowSpeed * (down ? V.flowDownhill : 1) * dt / SPACING;
    if (f.front >= F.stop) { f.front = F.stop; f.done = true; F.fan.visible = true; burst(F.fan.position.x, F.fan.position.y + 2, F.fan.position.z, 0xff6a1f, 30, 14, 12, 1.4); }
  }
  const k = Math.min(F.stop, Math.floor(f.front)), front = P[k];
  F.rib.geometry.setDrawRange(0, Math.max(0, (k - F.from)) * 6);
  F.head.visible = !f.done;
  if (!f.done) {
    F.head.position.set(front.x, front.y, front.z); F.head.rotation.y = Math.atan2(TAN[k].x, TAN[k].z);
    F.head.children.forEach((b, n) => { b.position.y = 1.2 + Math.sin(t * 7 + n * 1.3) * 0.5; b.rotation.y = t * (n % 2 ? 1 : -1); });
    if (Math.random() < dt * 10) burst(front.x + (Math.random() - 0.5) * 14, front.y + 2, front.z + (Math.random() - 0.5) * 14, Math.random() < 0.4 ? 0xffd166 : 0xff4d00, 4, 8, 10, 0.8);
  } else {
    f.coolT += dt; F.mat.emissiveIntensity = 2.2 * Math.max(0.08, 1 - f.coolT / V.flowCool);
  }
}

function volcanoTick(dt, t) {
  if (!curTrack || curTrack.id !== 'volcano') { if (volRocks.length) volcanoRocksClear(); return; }
  const V = TUNING.volcano, lead = volcanoLeader();
  // a new match (or the track just built): start sleepy
  if (VOLC.fresh || (state === 'countdown' && roundNo === 1 && (volc.stage !== 'build' || volc.armed || volc.phase !== 'calm'))) { VOLC.fresh = false; volcanoReset(); volcanoSetPhase('calm'); }
  if (lead && (state === 'race' || state === 'countdown')) {
    // the cycle only moves forwards: lap 3 counts once the leader has been round lap 2 (the grid sits just
    // behind the start line, which is the end of lap 3 on the loop)
    const d = volcanoFromLine(lead.idx), raw = volcanoLapAt(lead.idx), pre = raw === 2 && volc.cyc < 1;
    if (!pre && raw > volc.cyc && raw <= volc.cyc + 1) volc.cyc = raw;
    const lap = pre ? 0 : raw, f = pre ? 0 : lead.idx / N;
    volc.lap = lap + 1;
    if (volc.stage === 'blown') {
      volc.level = 0; volc.build = 0;
      // the blow's over and the leader's off the bottom straight into lap 1: start building again
      if (volc.blowT <= 0 && d > V.safeAhead && lap === 0) { volcanoReset(); volcanoSetPhase('calm'); }
    } else {
      volc.level = pre ? 0 : volcanoLevelAt(lead.idx);
      if (lap === 2 && volc.cyc === 2 && state === 'race') volc.armed = true;
      const s = VOLC.lapStarts, top = s[2], blowAt = top - V.warnAt / (N * SPACING);
      volc.build = lap === 1 ? Math.max(0, Math.min(1, (f - s[1] - V.buildFrom * (top - s[1])) / Math.max(1e-6, blowAt - s[1] - V.buildFrom * (top - s[1])))) : lap === 2 ? 1 : 0;
      if (lap === 2 || (lap === 1 && f >= blowAt)) volcanoSetPhase('erupting');
      else if (lap === 1 && (f - s[1]) / (top - s[1]) >= V.buildFrom) volcanoSetPhase('building');
      else volcanoSetPhase('calm');
      // the big one: once everyone left is on the bottom straight (in a lap race, once the leader is: it's
      // the finish), or the leader's well past it and still somebody's lagging
      if (volc.armed && state === 'race') {
        const live = activeCars().filter(c => c.alive && !c.falling);
        const lapRace = settings.mode === 'laps';
        if ((live.length && live.every(volcanoSafe)) || (lapRace && volcanoSafe(lead)) || (d > V.safeAhead && lap === 0)) volcanoBlow();
      }
    }
  }
  if (volc.blowT > 0) { volc.blowT -= dt; if (volc.blowT <= 0) volcanoSetPhase('calm'); }
  volc.blowK = Math.max(0, Math.min(1, volc.blowT / Math.max(0.1, V.blowTime) * 1.5));
  volcanoFlowTick(dt, t);
  volcanoPlumeTick(dt);
  const blow = volc.phase === 'blowing', hot = volc.phase === 'erupting';
  volc.rise = Math.max(0, Math.min(1, volc.rise + (hot ? 1 : -0.3) * dt / Math.max(0.1, V.rise)));
  // the bridge stays in place all race (Quentin, B56: a bridge sunk out of sight left a road missing at the
  // summit and a stub of road hanging at the rim); it shudders on lap 3
  if (VOLC.bridge) { VOLC.bridge.visible = true; VOLC.bridge.position.y = hot ? Math.sin(t * 37) * 0.06 * volc.rise : 0; }
  VOLC.bombs = volc.bombs = V.bombs >= 1;
  // lava spills: each has a level it comes out at (the top rings on lap 2, the run round the foot on lap 3);
  // they spread across their half of the road, and go when it resets after the blow
  if (VOLC.spills) for (const sp of VOLC.spills) {
    const want = volc.stage !== 'blown' && volc.level >= sp.lvl;
    sp.grow = Math.max(0, Math.min(1, sp.grow + (want ? 1 : -2) * dt / Math.max(0.1, V.spillGrow)));
    sp.g.visible = sp.grow > 0.01;
    if (sp.g.visible) { const pool = sp.g.children[0]; pool.scale.z = 16 * sp.grow; pool.scale.y = 0.2 + 0.05 * Math.sin(t * 6 + sp.k); }
  }
  const bigger = 1 + Math.min(2, VOLC.erupted) * 0.35; // each cycle a bit bigger
  const heatTo = blow ? 1 : hot ? 0.55 : volc.phase === 'building' ? 0.25 * volc.build : volc.stage === 'blown' ? 0.15 : 0.05 * volc.level;
  volc.heat += (heatTo - volc.heat) * Math.min(1, dt * (blow ? 2.5 : 0.4));
  // sky and fog redden with the heat
  const sky = curTrack.sky, fancy = settings.gfx === 'fancy';
  volSky.setHex(fancy ? sky.fancy : sky.simple).lerp(volRed, volc.heat * V.skyHeat);
  if (scene.background && scene.background.isColor) scene.background.copy(volSky);
  scene.fog.color.copy(volSky);
  // the lava lake breathes; brighter as it heats up
  if (VOLC.lavaM) VOLC.lavaM.emissiveIntensity = 1.4 + Math.sin(t * 2.1) * 0.25 + volc.heat * 1.6;
  if (VOLC.craterLight) VOLC.craterLight.intensity = 2200 + Math.sin(t * 3.3) * 300 + volc.heat * 5000;
  // the ash cloud: puffs rise from the crater and loop, a bit bigger every lap, huge when it blows
  const lvl = volc.stage === 'blown' ? 0.4 : volc.level;
  const thick = (0.35 + 0.3 * lvl + 0.5 * volc.blowK) * bigger;
  if (VOLC.smoke) for (const s of VOLC.smoke) {
    const u = (s.ph + t * 0.03 * (1 + volc.heat)) % 1, sz = (14 + u * 70) * thick;
    s.m.position.set(VOLC.crater.x + Math.sin(u * 5 + s.ph * 9) * 8 + u * 40, VOLC.crater.y + 8 + u * 170 * thick, VOLC.crater.z - u * 25);
    s.m.scale.set(sz, sz, 1); s.m.quaternion.copy(camera.quaternion);
    s.m.material.opacity = 0.6 * (1 - u) * Math.min(1, u * 8) * (0.5 + Math.min(1, thick) * 0.5);
    s.m.material.color.setScalar(1 - 0.45 * Math.min(1, lvl / 3 + volc.blowK)); // darker ash as it builds
  }
  // lava fountains: a few on lap 3, a storm when it blows
  if ((hot || blow) && state !== 'menu') {
    volc.fountainT -= dt;
    if (volc.fountainT <= 0 && V.fountains > 0) {
      const k2 = blow ? 2.2 : 0.6;
      volc.fountainT = 0.12 / (V.fountains * bigger * k2);
      const a = Math.random() * 6.28, r = Math.random() * VOLC.VENT_R;
      burst(VOLC.crater.x + Math.cos(a) * r, VOLC.crater.y - 3, VOLC.crater.z + Math.sin(a) * r, Math.random() < 0.3 ? 0xffd166 : 0xff4d00, blow ? 10 : 6, 14 * bigger * (blow ? 1.6 : 1), 30 * bigger * (blow ? 1.8 : 1), 1.8);
    }
  }
  // the ground rumbles more every lap
  if ((volc.phase === 'building' && volc.build > 0.5) || hot || blow) {
    volc.rumbleT -= dt;
    if (volc.rumbleT <= 0) {
      volc.rumbleT = blow ? 0.8 : hot ? 1.8 : 2.5;
      const s = (blow ? 0.8 : hot ? 0.35 : 0.25 * volc.build) * V.rumble;
      if (state === 'race') for (const c of activeCars()) if (c.alive && c.human) rumble(c, s, s * 0.6, 500);
      if (typeof sfx === 'function') sfx('volcano.rumble', { x: VOLC.crater.x, z: VOLC.crater.z }, s);
    }
  }
  if (typeof volcanoExtraTick === 'function') volcanoExtraTick(dt, t);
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
  // in a lava spill (the top rings on lap 2, the run round the foot on lap 3): bogged down, sparks, a shudder
  if (VOLC.spills) for (const sp of VOLC.spills) {
    if (sp.grow < 0.5) continue;
    let dk = k - sp.k; if (dk > N / 2) dk -= N; if (dk < -N / 2) dk += N;
    if (Math.abs(dk) <= sp.len * sp.grow && lat * sp.side > -1 && Math.abs(lat) < ROAD_W + 1.5) {
      const sp2 = Math.hypot(car.vel.x, car.vel.y), cap = TUNING.feel.topSpeed * TUNING.volcano.spillTop;
      if (sp2 > cap) { const f = Math.max(cap / sp2, 1 - 4 * dt); car.vel.x *= f; car.vel.y *= f; }
      if (Math.random() < dt * 12) burst(car.pos.x, (car.gy || P[k].y) + 0.6, car.pos.z, Math.random() < 0.5 ? 0xffd166 : 0xff4d00, 3, 6, 6, 0.5);
      if (car.human && Math.random() < dt * 3) rumble(car, 0.3, 0.5, 150);
    }
  }
  // a burnt piece of bridge: the planks stop short on that side
  const s = Math.sign(lat) || 1, ch = VOLC.hole && VOLC.hole[k], burnt = ch && ch.side === s && ch.br.dmg > 0, e = burnt ? VOLC.CUTS[ch.br.dmg] * edge : edge;
  if (Math.abs(lat) <= e || !sd) return;
  const kind = sd[s > 0 ? 'L' : 'R'];
  if (kind === 'drop') {
    if (Math.abs(lat) > e + 0.6 && !car.falling && car.alive) { car.falling = true; car.vy = 2; knockOut(car, burnt ? 'fell through the burnt planks' : Math.hypot(P[k].x, P[k].z) < VOLC.WALL_IN ? 'fell off the plank bridge' : 'fell off the mine trestle'); }
    return;
  }
  const push = Math.abs(lat) - e;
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

// ---------- the build-up (Quentin 12-17): cracks, burning bridges and lava rocks, more each lap ----------
//  - glowing cracks open in the road in three sets (VOLC.cracks, each with the level it opens at)
//  - the plank bridges and the mine trestle burn away a strip at a time from alternate sides (VOLC.rickBridges,
//    VOLC.CUTS): the first plank bridge has lost its edges by the time you reach it on lap 1, the second is
//    half gone and on fire on lap 2, the trestle is down to a strip down the middle on lap 3. The middle is always
//    solid (VOLC.CUTS[3]): keep to it.
//    A bridge only changes when nobody is on it or near it.
//  - lava rocks arc out of the crater onto the road ahead of the pack from lap 2 (a red ring shows where; they
//    aim at the road, not at cars, and a hit only shoves you), and rain on the mountainside when it blows
// All of it goes back to new when the volcano resets after the blow.
Object.assign(TUNING.volcano, {
  burn1: 0.5,       // the bridges lose their outer planks at this level (0..3 through the three laps; lap 2 starts at 1)
  burn2: 1.25,      // ...half the planks on one side, on fire
  burn3: 2.15,      // ...all but a strip down the middle
  rocks2: 8,        // lava rocks a minute on lap 2
  rocks3: 16,       // lava rocks a minute on lap 3
  rockFlight: 1.8,  // seconds a lava rock is in the air (the red ring shows where it lands)
  rockRadius: 5,    // a rock shoves cars this close to where it lands (m)
  rockPush: 9,      // how hard (m/s)
  rockStay: 5,      // seconds a landed rock glows on the road before it sinks in
});
Object.assign(TUNING_RANGES.volcano, {
  burn1: [0, 3, 0.05, 'Volcano: bridges lose edge planks at level'], burn2: [0, 3, 0.05, 'Volcano: bridges half burnt at level'], burn3: [0, 3, 0.05, 'Volcano: bridges down to a strip at level'],
  rocks2: [0, 60, 1, 'Volcano: lava rocks a minute on lap 2'], rocks3: [0, 60, 1, 'Volcano: lava rocks a minute on lap 3'], rockFlight: [0.6, 4, 0.1, 'Volcano: lava rock flight time (s)'],
  rockRadius: [1, 12, 0.5, 'Volcano: lava rock shove radius (m)'], rockPush: [0, 30, 1, 'Volcano: lava rock shove (m/s)'], rockStay: [0, 15, 0.5, 'Volcano: lava rock stays on the road (s)'],
});
const volRocks = [];
let volRockT = 1, volRockGeo = null, volRockM = null, volFlameT = 0;
function volcanoCarNear(k0, k1) { // any car on samples k0..k1 (no wrapping: the bridges are mid-loop)
  return activeCars().some(c => c.alive && c.idx >= k0 && c.idx <= k1);
}
function volcanoSetDamage(br, d) {
  const was = br.dmg; br.dmg = d;
  for (const ch of br.chunks) {
    ch.strips.forEach((m, n) => { m.visible = d < n + 1; });
    ch.flames.forEach(f => { f.visible = d >= 2; if (d >= 2) { const k = f.userData.k; f.position.copy(trackPoint(k, ch.side * VOLC.CUTS[d] * (ROAD_W + SH[k]), 0)); } });
    if (d > was) { // planks falling away in a shower of sparks
      const m = Math.floor((ch.k0 + ch.k1) / 2), w = ROAD_W + SH[m], p = trackPoint(m, ch.side * VOLC.CUTS[d] * w, 0.5);
      burst(p.x, p.y, p.z, 0x6b4a2b, 10, 5, 3, 0.8); burst(p.x, p.y, p.z, 0xff6a1f, 8, 6, 6, 0.6);
    }
  }
  if (d > was && typeof sfx === 'function') { const m = P[Math.floor((br.k0 + br.k1) / 2)]; sfx('rock.impact', { x: m.x, z: m.z }, 0.4); }
}
function volcanoRocksClear() { for (const r of volRocks) { scene.remove(r.m); if (r.ring) scene.remove(r.ring); } volRocks.length = 0; }
function volcanoRockSpawn(p, road) {
  const V = TUNING.volcano, g = VOLC.crater;
  if (!volRockGeo) { volRockGeo = new T.DodecahedronGeometry(1.4, 0); volRockM = new T.MeshStandardMaterial({ color: 0x3a2a24, emissive: 0xff4d00, emissiveIntensity: 1.3, roughness: 0.9, flatShading: true }); }
  const m = new T.Mesh(volRockGeo, volRockM); m.position.set(g.x, g.y, g.z); m.castShadow = true; scene.add(m);
  let ring = null;
  if (road && typeof makeTargetMesh === 'function') { ring = makeTargetMesh(false); ring.position.set(p.x, p.y + 0.15, p.z); ring.scale.setScalar(V.rockRadius); scene.add(ring); }
  const dur = V.rockFlight * (road ? 1 : 0.7 + Math.random() * 0.8);
  volRocks.push({ m, ring, sx: g.x, sy: g.y + 2, sz: g.z, tx: p.x, ty: p.y, tz: p.z, t: 0, dur, road, stay: -1, apex: 25 + Math.hypot(p.x - g.x, p.z - g.z) * 0.3 });
}
function volcanoRockPick(lead) { // a spot on the road ahead of the leader, this side of the start line, away from every car
  for (let n = 0; n < 8; n++) {
    const k = lead.idx + Math.round((50 + Math.random() * 110) / SPACING);
    if (k >= N || VOLC.rickety(k) || (VOLC.hole && VOLC.hole[k])) continue;
    const p = trackPoint(k, (Math.random() * 2 - 1) * (ROAD_W - 2), 0).clone();
    if (activeCars().some(c => c.alive && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 10)) continue;
    return p;
  }
  return null;
}
function volcanoRocksTick(dt, t, lead) {
  const V = TUNING.volcano, blow = volc.phase === 'blowing';
  // new rocks: onto the road ahead on laps 2 and 3, onto the mountainside (not the road) when it blows
  const perMin = blow ? 300 : volc.stage === 'blown' || volc.level < 1 ? 0 : volc.level < 2 ? V.rocks2 : V.rocks3;
  volRockT -= dt;
  if (perMin > 0 && volRockT <= 0 && (state === 'race' || blow) && lead) {
    volRockT = 60 / perMin * (0.5 + Math.random());
    if (blow) {
      const a = Math.random() * 6.283, r = VOLC.WALL_IN * 0.5 + Math.random() * (VOLC.FOOT_R - VOLC.WALL_IN * 0.5), x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (minTrackDist(x, z) > ROAD_W + 12) volcanoRockSpawn({ x, y: VOLC.ground(x, z), z }, false);
    } else { const p = volcanoRockPick(lead); if (p) volcanoRockSpawn(p, true); }
  }
  for (let i = volRocks.length - 1; i >= 0; i--) {
    const r = volRocks[i];
    if (r.stay < 0) { // in the air
      r.t += dt; const f = Math.min(1, r.t / r.dur);
      r.m.position.set(r.sx + (r.tx - r.sx) * f, r.sy + (r.ty + 1 - r.sy) * f + Math.sin(f * Math.PI) * r.apex, r.sz + (r.tz - r.sz) * f);
      r.m.rotation.x += dt * 4; r.m.rotation.z += dt * 3;
      if (Math.random() < dt * 30) burst(r.m.position.x, r.m.position.y, r.m.position.z, Math.random() < 0.5 ? 0xff6d00 : 0x3a3030, 1, 1.5, 1, 0.7);
      if (r.ring) r.ring.visible = f < 0.75 || Math.sin(r.t * 40) > 0;
      if (f < 1) continue;
      // it lands
      if (r.ring) { scene.remove(r.ring); r.ring = null; }
      r.stay = r.road ? V.rockStay : 1.5;
      if (r.road) volc.rockHits++;
      burst(r.tx, r.ty + 0.8, r.tz, 0xff6a1f, r.road ? 16 : 8, 9, 8, 0.8); burst(r.tx, r.ty + 0.8, r.tz, 0x2a2220, 8, 6, 6, 1);
      if (typeof sfx === 'function' && (r.road || Math.random() < 0.25)) sfx('rock.impact', { x: r.tx, z: r.tz }, r.road ? 0.8 : 0.5);
      if (r.road) {
        if (typeof camShake !== 'undefined') camShake = Math.max(camShake, 0.12);
        for (const c of activeCars()) {
          if (!c.alive || c.falling) continue;
          const dx = c.pos.x - r.tx, dz = c.pos.z - r.tz, d = Math.hypot(dx, dz);
          if (d > V.rockRadius) continue;
          const k = V.rockPush * (1 - d / V.rockRadius * 0.5) / (d || 1);
          c.vel.x = c.vel.x * 0.8 + dx * k; c.vel.y = c.vel.y * 0.8 + dz * k;
          if (c.human) rumble(c, 0.6, 0.5, 300);
        }
      }
      continue;
    }
    r.stay -= dt; // glowing on the ground, then sinking in
    if (r.stay < 1) r.m.position.y = r.ty + 1 - (1 - Math.max(0, r.stay)) * 2;
    if (r.stay <= 0) { scene.remove(r.m); volRocks.splice(i, 1); }
  }
}
function volcanoExtraTick(dt, t) {
  const V = TUNING.volcano, lvl = volc.stage === 'blown' ? -1 : volc.level;
  if (VOLC.cracks) {
    for (const c of VOLC.cracks) c.m.visible = lvl >= c.lvl;
    VOLC.crackM.color.setRGB(1, 0.32 + 0.12 * Math.sin(t * 3), 0.06);
  }
  if (VOLC.rickBridges) for (const br of VOLC.rickBridges) {
    const want = lvl < 0 ? br.dmg : (lvl >= V.burn1) + (lvl >= V.burn2) + (lvl >= V.burn3);
    if (want > br.dmg && !volcanoCarNear(br.k0 - Math.round(25 / SPACING), br.k1 + Math.round(10 / SPACING))) volcanoSetDamage(br, br.dmg + 1);
    if (br.dmg >= 2) for (const ch of br.chunks) ch.flames.forEach((f, n) => { // flicker
      const s = 0.8 + 0.35 * Math.sin(t * 13 + n * 2.1 + ch.k0) + 0.15 * Math.sin(t * 31 + n);
      f.scale.set(s, s * (1.1 + 0.3 * Math.sin(t * 9 + n)), s);
    });
  }
  // embers off the burning bridges now and then
  volFlameT -= dt;
  if (volFlameT <= 0 && VOLC.rickBridges) {
    volFlameT = 0.15;
    for (const br of VOLC.rickBridges) if (br.dmg >= 2) { const ch = br.chunks[Math.floor(Math.random() * br.chunks.length)], f = ch && ch.flames[0]; if (f) burst(f.position.x, f.position.y + 2, f.position.z, Math.random() < 0.5 ? 0xffd166 : 0xff4d00, 2, 2, 5, 0.8); }
  }
  volcanoRocksTick(dt, t, volcanoLeader());
}
function volcanoResetHook() {
  volcanoRocksClear();
  if (VOLC.rickBridges) for (const br of VOLC.rickBridges) volcanoSetDamage(br, 0);
  if (VOLC.cracks) for (const c of VOLC.cracks) c.m.visible = false;
}
// computer cars keep to the solid side of a burnt bridge
const volBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  if (curTrack && curTrack.id === 'volcano' && VOLC.hole) {
    // the middle is always solid: hold it, leaning a little away from the nearest burnt side
    const look = Math.round(35 / SPACING);
    for (let o = -2; o < look; o++) {
      const ch = VOLC.hole[(car.idx + o + N) % N];
      if (ch && ch.br.dmg > 0) { const tk = (car.idx + Math.round(14 / SPACING)) % N, la = -ch.side * 0.8; return { x: P[tk].x + NRM[tk].x * la, y: 0, z: P[tk].z + NRM[tk].z * la }; }
    }
  }
  return volBaseAiTarget(car);
};

// ---------- the eruption shot (Quentin 12-18: "a big explosion cutscene" on the bottom straight) ----------
// The camera is a plain chase cam on every track (TUNING.camera.onlyChase), so the blow happened behind the
// camera's back. While it blows, the chase cam swings up and back over the pack, looking past the cars at the
// crater so the whole mountain going off fills the picture, holds it, then swings back down behind the cars.
// Everyone is safe on the straight and in the shot, so nobody is knocked out as off screen while it's up.
const volCam = { w: 0, hold: 0, pos: new T.Vector3(), look: new T.Vector3(), want: new T.Vector3(), aim: new T.Vector3(), dir: new T.Vector3() };
function volcanoBlowCam(dt) {
  const V = TUNING.volcano, H = volCam;
  if (!curTrack || curTrack.id !== 'volcano' || V.blowCam <= 0) { H.w = 0; H.hold = 0; return; }
  if (volc.phase === 'blowing' && volc.blowT > V.blowTime - 0.2) H.hold = V.blowCamHold; // it just blew
  H.hold -= dt;
  const on = H.hold > 0 && state !== 'menu';
  H.w = Math.max(0, Math.min(1, H.w + (on ? 1 : -1) * dt * V.blowCamIn));
  if (H.w <= 0) return;
  // the pack's middle, and the way from it to the crater
  let x = 0, y = 0, z = 0, n = 0;
  for (const c of activeCars()) if (c.alive && !c.falling) { x += c.pos.x; y += (c.gy || 0); z += c.pos.z; n++; }
  if (!n) return;
  x /= n; y /= n; z /= n;
  const g = VOLC.crater; let dx = g.x - x, dz = g.z - z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  H.want.set(x - dx * V.blowCamBack, Math.max(y + V.blowCamUp, VOLC.RIM_Y + 15), z - dz * V.blowCamBack);
  // aim halfway (by angle) between the pack and the top of the eruption: the cars low in the picture, the
  // crater and the plume above them
  const ax = x - H.want.x, ay = y - H.want.y, az = z - H.want.z, al = Math.hypot(ax, ay, az) || 1;
  const bx = g.x - H.want.x, by = g.y + 90 - H.want.y, bz = g.z - H.want.z, bl = Math.hypot(bx, by, bz) || 1;
  H.aim.set(ax / al + bx / bl, ay / al + by / bl, az / al + bz / bl).normalize().multiplyScalar(120).add(H.want);
  const e = H.w * H.w * (3 - 2 * H.w);
  camera.getWorldDirection(H.dir);
  H.look.copy(camera.position).addScaledVector(H.dir, Math.max(10, camera.position.distanceTo(camTarget)));
  H.look.lerp(H.aim, e);
  camera.position.lerp(H.want, e); camera.lookAt(H.look);
  const fov = camera.fov + (V.blowCamFov - camera.fov) * e;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  if (e > 0.3 && !netClient) for (const c of cars) if (c.alive) c.off = Math.min(c.off || 0, 0);
}
const volBaseUpdateCamera = updateCamera;
updateCamera = function (dt) { volBaseUpdateCamera(dt); volcanoDuckCam(dt); volcanoBlowCam(dt); };

// ---------- ducking under the eruption bridge (Quentin 12-21) ----------
// Lap 3's eruption bridge runs out over the top rings, about 40 m above the road, just before the second
// plank bridge. The chase cam rides higher than that, so the deck crossed the picture and hid the road
// underneath. Where the road runs under it (VOLC.under[k] = the lowest deck height over sample k), the camera
// drops below the deck, still behind the cars and still looking at them, and comes back up after.
const volDuck = { w: 0, on: false, top: 1e9, look: new T.Vector3(), dir: new T.Vector3(), key: null };
function volcanoUnderMap() { // for each road sample, the lowest bit of road passing over it (or Infinity); VOLC.over marks the bits overhead
  const U = new Float32Array(N).fill(Infinity), R = ROAD_W + 14; VOLC.over = new Uint8Array(N);
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j += 2) {
    let dk = Math.abs(j - k); dk = Math.min(dk, N - dk);
    if (dk < 40 || P[j].y - P[k].y < 8) continue;
    if (Math.abs(P[j].x - P[k].x) < R && Math.abs(P[j].z - P[k].z) < R && Math.hypot(P[j].x - P[k].x, P[j].z - P[k].z) < R) { U[k] = Math.min(U[k], P[j].y - 1.5); for (let q = j - 30; q <= j + 30; q++) VOLC.over[(q + N) % N] = 1; }
  }
  return U;
}
function volcanoDuckCam(dt) {
  const V = TUNING.volcano, D = volDuck;
  if (!curTrack || curTrack.id !== 'volcano' || V.duckCam <= 0) { D.w = 0; return; }
  if (D.key !== P) { VOLC.under = volcanoUnderMap(); D.key = P; }
  const U = VOLC.under, back = Math.round(45 / SPACING), ahead = Math.round(70 / SPACING); // (looks 45 m ahead of each car for the bridge, and 70 m behind: the camera trails the cars, so it's still under the bridge after they're out)
  // on (or coming up to) the stretch under the bridge: the lowest deck over any car's bit of road
  let top = Infinity;
  for (const c of activeCars()) {
    if (!c.alive || c.falling) continue;
    for (let o = -ahead; o <= back; o++) { const u = U[((c.idx + o) % N + N) % N]; if (u < top) top = u; }
  }
  if (top < Infinity) D.top = top;
  D.on = top < Infinity;
  D.w = Math.max(0, Math.min(1, D.w + (D.on ? 1 : -1) * dt * V.duckIn));
  if (D.w <= 0) return;
  const cap = D.top - V.duckGap;
  if (camera.position.y <= cap) return;
  const e = D.w * D.w * (3 - 2 * D.w);
  camera.getWorldDirection(D.dir);
  D.look.copy(camera.position).addScaledVector(D.dir, Math.max(10, camera.position.distanceTo(camTarget)));
  camera.position.y += (cap - camera.position.y) * e; // keep the aim on the cars while it drops
  camera.lookAt(D.look); camera.updateMatrixWorld();
}
volc.cam = volCam;

// ---------- the plume: what the eruption shot looks at ----------
// A fountain of big glowing lava blobs thrown high out of the crater (they fall back), and a dark ash cloud
// boiling up above it, all billboards so it reads from anywhere (and in Low detail, where the smoke is off).
const volPlume = { parts: [], group: null };
function volcanoPlumeStart() {
  const P2 = volPlume, g = VOLC.crater;
  if (!P2.group || P2.group.parent !== scene) {
    P2.group = new T.Group(); scene.add(P2.group); P2.parts.length = 0;
    const lavaT = softTexture(255, 120, 30), ashT = softTexture(45, 38, 36);
    for (let n = 0; n < 91; n++) {
      const lava = n < 40 || n === 90, m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: lava ? lavaT : ashT, transparent: true, depthWrite: false, blending: lava ? T.AdditiveBlending : T.NormalBlending, fog: !lava }));
      m.visible = false; P2.group.add(m); P2.parts.push({ m, lava, v: new T.Vector3(), life: 0, age: 0, size: 1 });
    }
  }
  for (const p of P2.parts) {
    const a = Math.random() * 6.283, sp = p.lava ? 10 + Math.random() * 30 : 4 + Math.random() * 14;
    p.v.set(Math.cos(a) * sp, p.lava ? 60 + Math.random() * 70 : 35 + Math.random() * 45, Math.sin(a) * sp);
    p.m.position.set(g.x + Math.cos(a) * 4, g.y, g.z + Math.sin(a) * 4);
    p.age = -Math.random() * (p.lava ? 2.5 : 1.5); p.life = p.lava ? 4 + Math.random() * 2 : 7 + Math.random() * 3;
    p.size = p.lava ? 18 + Math.random() * 20 : 70 + Math.random() * 70; p.m.visible = false;
    if (p === P2.parts[90]) { p.flash = true; p.v.set(0, 12, 0); p.age = 0; p.life = 2.2; p.size = 260; } // the fireball
  }
}
function volcanoPlumeTick(dt) {
  const P2 = volPlume;
  if (!P2.group) return;
  if (!curTrack || curTrack.id !== 'volcano') { scene.remove(P2.group); P2.group = null; return; }
  for (const p of P2.parts) {
    if (p.life <= 0) continue;
    p.age += dt;
    if (p.age < 0) { p.m.visible = false; continue; }
    if (p.age > p.life) { p.life = 0; p.m.visible = false; continue; }
    const u = p.age / p.life, m = p.m;
    m.visible = true;
    if (p.flash) { p.v.y *= 1 - dt; } else if (p.lava) p.v.y -= 22 * dt; else { p.v.multiplyScalar(1 - 0.35 * dt); p.v.y += 1.5 * dt; }
    m.position.addScaledVector(p.v, dt);
    const sz = p.size * (p.flash ? 0.5 + u : p.lava ? 1 - u * 0.5 : 0.4 + u * 1.8);
    m.scale.set(sz, sz, 1); m.quaternion.copy(camera.quaternion);
    m.material.opacity = (p.lava ? 1 - u * u : 1 - u * u) * Math.min(1, p.age * 4);
  }
}

// The camera keeps itself above the highest road near it (14-camera's camRoadTop), which under the bridge is the
// bridge: that's what lifted it over the deck. While the cars are under it, the bridge doesn't count as a floor.
const volBaseRoadTop = camRoadTop;
camRoadTop = function (x, z, pad) {
  if (!curTrack || curTrack.id !== 'volcano' || !volDuck.on || !VOLC.over || TUNING.volcano.duckCam <= 0) return volBaseRoadTop(x, z, pad);
  let top = -1e9;
  for (let i = 0; i < N; i += 2) {
    if (VOLC.over[i]) continue;
    const p = P[i], r = ROAD_W + (SH[i] || SHOULDER) + pad, dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz < r * r && (p.y || 0) > top) top = p.y || 0;
  }
  return top === -1e9 ? 0 : top;
};
