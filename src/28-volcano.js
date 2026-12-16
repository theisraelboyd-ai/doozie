// ---------- Volcano Run: the eruption ----------
// The route itself changes by geometry (see 03-x-kit-volcano.js: lap 3 of every three is the
// plunge). This file plays the eruption around the leader:
//   calm      laps 1 and 2 (and 4, 5...): thin smoke, the ramp in the south rim is blocked by cooled rock
//   building  the leader starts an eruption lap: the smoke column thickens, the ground rumbles
//   erupting  the leader nears the crater on that lap: lava fountains, red sky, the ramp's rocks are
//             blown away and a lava flow plugs the tube, so everyone takes the plunge
//   calm      once the leader is home the sky clears; three laps later it blows again, bigger
// window.__volcano = { phase, lap (1-3 within the cycle), erupted (count), heat (0..1) } for the
// camera, sound and guest lanes. Camera lane: the sections are named in 03-x-kit-volcano.js.
TUNING.volcano = {
  buildFrom: 0.35,   // the column starts to build this far round the eruption lap (0 = start line)
  warnAt: 250,       // the eruption goes off when the leader is this many metres from the crater fork
  skyHeat: 0.75,     // how red the sky goes during an eruption (0 = not at all)
  fountains: 1,      // lava fountain particles (x normal)
  rumble: 1,         // pad rumble and ground shake while it builds and blows (x normal)
};
TUNING_RANGES.volcano = {
  buildFrom: [0, 0.9, 0.05, 'Volcano: smoke builds from (fraction of lap 3)'], warnAt: [50, 600, 10, 'Volcano: erupts this far before the crater (m)'],
  skyHeat: [0, 1, 0.05, 'Volcano: red sky amount'], fountains: [0, 3, 0.1, 'Volcano: lava fountains'], rumble: [0, 2, 0.1, 'Volcano: rumble'],
};
const volc = { phase: 'calm', lap: 1, heat: 0, build: 0, cool: 0, fountainT: 0, rumbleT: 0, said: false };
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
  if (VOLC.rampGate) VOLC.rampGate.visible = !blow;
  if (VOLC.tubeGate) VOLC.tubeGate.visible = blow;
  if (blow) {
    const g = VOLC.rampGate ? VOLC.rampGate.position : new T.Vector3();
    for (let n = 0; n < 4; n++) burst(g.x, g.y + 2, g.z, n % 2 ? 0x2a2220 : 0xff6a1f, 18, 16, 14, 1.4);
    if (typeof sfx === 'function') sfx('volcano.erupt', { x: VOLC.LAKE.x, z: VOLC.LAKE.z }); else noise(1.2, 0.5, 180);
    if (typeof mus !== 'undefined') mus.event = 'erupt';
    toast('<b style="color:#ff6a1f">ERUPTION!</b> Over the rim and down the mountain!');
    for (const c of activeCars()) if (c.alive) rumble(c, 0.9 * TUNING.volcano.rumble, 0.9 * TUNING.volcano.rumble, 900);
  } else if (typeof mus !== 'undefined' && mus.event === 'erupt') mus.event = null;
}

function volcanoTick(dt, t) {
  if (!curTrack || curTrack.id !== 'volcano') return;
  const V = TUNING.volcano, lead = volcanoLeader();
  // which phase: from where the leader is on the three-lap loop
  if (lead && (state === 'race' || state === 'countdown')) {
    const lap = volcanoLapAt(lead.idx), f = lead.idx / N;
    volc.lap = lap + 1;
    if (lap === 2) {
      const s = VOLC.lapStarts[2], fork = VOLC.forkK[2] / N, into = (f - s) / Math.max(1e-6, fork - s);
      const blowAt = fork - V.warnAt / (N * SPACING);
      if (f >= blowAt) volcanoSetPhase('erupting');
      else if (into >= V.buildFrom) volcanoSetPhase('building');
      volc.build = Math.max(0, Math.min(1, (into - V.buildFrom) / Math.max(0.05, (blowAt - s) / Math.max(1e-6, fork - s) - V.buildFrom)));
    } else volcanoSetPhase('calm');
  }
  const blow = volc.phase === 'erupting', bigger = 1 + Math.min(2, VOLC.erupted) * 0.35; // each eruption a bit bigger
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
    s.m.position.set(VOLC.LAKE.x + Math.sin(u * 5 + s.ph * 9) * 8 + u * 40, VOLC.FLOOR_Y + 10 + u * 170 * thick, VOLC.LAKE.z - u * 25);
    s.m.scale.set(sz, sz, 1); s.m.quaternion.copy(camera.quaternion);
    s.m.material.opacity = 0.6 * (1 - u) * Math.min(1, u * 8) * (0.5 + thick * 0.5);
  }
  // lava fountains and falling embers while it blows
  if (blow && state !== 'menu') {
    volc.fountainT -= dt;
    if (volc.fountainT <= 0 && V.fountains > 0) {
      volc.fountainT = 0.12 / (V.fountains * bigger);
      const a = Math.random() * 6.28, r = Math.random() * VOLC.LAKE.r;
      burst(VOLC.LAKE.x + Math.cos(a) * r, VOLC.LAKE.y + 1, VOLC.LAKE.z + Math.sin(a) * r, Math.random() < 0.3 ? 0xffd166 : 0xff4d00, 6, 14 * bigger, 30 * bigger, 1.8);
    }
  }
  // the ground rumbles as it builds
  if ((volc.phase === 'building' && volc.build > 0.5) || blow) {
    volc.rumbleT -= dt;
    if (volc.rumbleT <= 0) {
      volc.rumbleT = blow ? 1.2 : 2.5;
      const s = (blow ? 0.5 : 0.25 * volc.build) * V.rumble;
      if (state === 'race') for (const c of activeCars()) if (c.alive && c.human) rumble(c, s, s * 0.6, 500);
      if (typeof sfx === 'function') sfx('volcano.rumble', { x: VOLC.LAKE.x, z: VOLC.LAKE.z }, s);
    }
  }
}

// Edges: the mountain side of the spiral, the tube and the notch are rock walls you bounce off;
// the outer edge of the spiral, the lava lake and the plunge drop you off (knock-out).
const volBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (!curTrack || curTrack.id !== 'volcano' || !VOLC.side) return volBaseEdgeCheck(car, dt);
  const k = car.idx, side = VOLC.side[k];
  const lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, edge = ROAD_W + SH[k];
  const wall = Math.abs(lat) > edge && (side === 'walls' || (side === 'wallL' && lat > 0) || (side === 'wallR' && lat < 0));
  if (!wall) return volBaseEdgeCheck(car, dt);
  const s = Math.sign(lat), push = Math.abs(lat) - edge;
  car.pos.x -= NRM[k].x * s * push; car.pos.z -= NRM[k].z * s * push;
  const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z;
  if (vn * s > 0) {
    car.vel.x -= NRM[k].x * vn * 1.5; car.vel.y -= NRM[k].z * vn * 1.5;
    if (Math.abs(vn) > 8) { burst(car.pos.x, (car.gy || P[k].y) + 0.8, car.pos.z, 0x5b4a40, 6, 5, 4, 0.5); rumble(car, 0.4, 0.3, 120); }
  }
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
