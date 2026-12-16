// ---------- Tsunami Beach: the wave ----------
// Once per match, at a random moment nobody can count down to, the wave comes. Fair clues first,
// then the bait, then the hit. Times are seconds relative to the moment the wave front reaches the
// TV's hard-cut camera on the bay beach ("rel": -22 means 22 s before, 0 the hit):
//   clues  (rel -clueLead): every seagull takes off at once and heads inland, the ice-cream tune sags
//   drain  (rel -drainLead): the sea pulls out of the bay over drainTime seconds, boats sit down on
//          the sand and the seabed becomes a shortcut straight across the bay (a trap)
//   wave   the wall of water is out at sea, rolling in. Chopper riders, high up, see it first
//   cut    (rel -cutLead): silence, and the TV cuts hard to a low shot from the sand looking out at
//          the wave (a cut used nowhere else in the game). It cuts back cutAfter seconds after the hit
//   hit    as the front passes each car: on the seabed you're swept away, on the low beach road you're
//          shoved and spun, up on the cliffs you're safe. Pads rumble, the sound comes back as a roar
//   after  the flood drains back out; the track counts as wrecked (wrecked layouts come next)
// The host runs it; online viewers and chopper riders get the timing through the snapshot events.
TUNING.tsunami = {
  windowFrom: 45,  // earliest the wave can hit, seconds of racing into a match
  windowTo: 130,   // latest
  clueLead: 22,    // gulls take off and the tune sags this long before the hit
  drainLead: 15,   // the sea starts pulling out
  drainTime: 5,    // how long the sea takes to drain from the bay
  cutLead: 1.7,    // the silent hard cut starts this long before the wave reaches the camera
  cutAfter: 0.6,   // ...and cuts back this long after
  speed: 42,       // how fast the wave rolls in, m/s
  height: 22,      // wave height above the drained sea, metres (the crest towers ~12 m over the beach road)
  shove: 15,       // how hard the wave throws cars on the low road, m/s
  safeHeight: 6,   // road higher than this (the cliffs) is safe
  floodY: 0.35,    // after the wave the low beach road stays under this much water for the rest of the match
  floodTop: 0.72,  // top speed in the flood (x normal)
  floodGrip: 0.4,  // tyre grip in the flood (x normal): it slides
  devRepeat: 30,   // dev builds only (Quentin tests on his phone, no keyboard): the wave comes 20-40 s into a match and again this long after each wreck; 0 = off
  holdMax: 70,     // longest the clues wait for the pack to come down to the beach, seconds
  debrisMass: 0.6, // how much a loose beach hut resists being barged (0 = paper, 1 = a car)
};
TUNING_RANGES.tsunami = {
  windowFrom: [5, 300, 1, 'Wave: earliest hit (s into a match)'], windowTo: [5, 400, 1, 'Wave: latest hit (s into a match)'],
  clueLead: [5, 40, 0.5, 'Wave: clues this long before'], drainLead: [3, 30, 0.5, 'Wave: sea pulls out this long before'],
  drainTime: [1, 15, 0.5, 'Wave: seconds to drain the bay'], cutLead: [0.5, 4, 0.1, 'Wave: hard cut lead (s)'],
  cutAfter: [0, 3, 0.1, 'Wave: cut back after the hit (s)'], speed: [15, 90, 1, 'Wave: speed (m/s)'],
  height: [6, 30, 0.5, 'Wave: height'], devRepeat: [0, 120, 5, 'Wave: dev builds repeat after (s, 0 = once)'], floodY: [0.05, 1, 0.05, 'Flood: water depth on the beach road'],
  floodTop: [0.3, 1, 0.01, 'Flood: top speed (x normal)'], floodGrip: [0.1, 1, 0.01, 'Flood: grip (x normal)'], debrisMass: [0.1, 2, 0.05, 'Flood: hut debris weight'], shove: [0, 40, 1, 'Wave: shove on the road'], safeHeight: [2, 20, 0.5, 'Wave: safe road height'],
};
const tsu = {
  on: false, mt: 0, at: 0, rel: -1e9, round: 0, wrecked: false, cut: false, clued: false, told: false, roared: false,
  hit: new Set(), greedy: new Set(), wreck: null, layout: 0, features: [], debris: [], wave: null, foam: null, origin: new T.Vector3(), dir: new T.Vector3(), camPos: new T.Vector3(), camLook: new T.Vector3(),
  bayFrom: 0, bayTo: 0, syncT: 0, masterWas: 1.6,
};
const TSU_OUT = -9.5; // sea level with the bay drained

// ----- the wave mesh: a curling wall, extruded along its width -----
function tsunamiWaveMesh() {
  const s = new T.Shape(), H = 1; // unit height; scaled by TUNING.tsunami.height
  // profile: u = metres behind the front (negative = behind), v = height. The lip curls forward.
  const pts = [[-700, 0], [-700, 0.06], [-90, 0.1], [-45, 0.2], [-20, 0.45], [-9, 0.72], [-4, 0.9], [-1, 1.0], [2, 1.02], [4.5, 0.95], [5.5, 0.82], [4.2, 0.74], [2.6, 0.7], [1.2, 0.5], [0.4, 0.25], [0, 0]];
  s.moveTo(pts[0][0], pts[0][1] * H);
  for (const [u, v] of pts.slice(1)) s.lineTo(u, v * H);
  const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, steps: 160 });
  g.translate(0, 0, -0.5);
  g.rotateY(-Math.PI / 2); // shape u (forward) -> world +z, extrusion -> world x (unit width, scaled up)
  // along its width the wave is uneven: the crest rises and falls and the face bulges forward in places
  const pos = g.attributes.position, uv = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), v = pos.getY(i), u = pos.getZ(i);
    const bump = 1 + 0.16 * Math.sin(x * 37) + 0.09 * Math.sin(x * 113 + 1.3) + 0.05 * Math.sin(x * 271 + 0.4);
    const lift = smooth01(v * 2.5); // the base stays on the water
    pos.setY(i, v * (1 + (bump - 1) * lift));
    if (u > -50) pos.setZ(i, u + (bump - 1) * 9 * lift);
    // texture row: 0 = deep water at the base, 1 = white foam (the crest and the curling lip)
    uv.push(0.5, u > 1.5 && v > 0.6 ? 0.97 : Math.min(0.99, v));
  }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const tex = (draw) => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const c = cv.getContext('2d'); draw(c); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; };
  const map = tex(c => { const gr = c.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, '#04384a'); gr.addColorStop(0.55, '#0c7f9a'); gr.addColorStop(0.8, '#36c3d6'); gr.addColorStop(0.88, '#bff3f7'); gr.addColorStop(0.92, '#ffffff'); gr.addColorStop(1, '#ffffff'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128); });
  const glow = tex(c => { const gr = c.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, '#000000'); gr.addColorStop(0.8, '#0a2a33'); gr.addColorStop(0.9, '#cfeff3'); gr.addColorStop(1, '#ffffff'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128); });
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.05, flatShading: true, side: T.DoubleSide }));
  m.castShadow = true; m.userData.dynamic = true; m.visible = false;
  return m;
}

// set up for the current track (called when a Tsunami Beach match starts)
function tsunamiReset() {
  const C = TUNING.tsunami;
  tsu.on = !!(curTrack && curTrack.theme === 'beach' && typeof BEACH !== 'undefined' && BEACH.water);
  tsu.mt = 0; tsu.rel = -1e9; tsu.wrecked = false; tsu.cut = false; tsu.clued = false; tsu.told = false; tsu.roared = false; tsu.drained = false;
  tsu.hit.clear(); tsu.greedy.clear(); tsu.greedyPicked = false;
  const dev = IS_DEV && C.devRepeat > 0;
  const lo = dev ? 20 : Math.min(C.windowFrom, C.windowTo), hi = dev ? 40 : Math.max(C.windowFrom, C.windowTo);
  tsu.at = URLQ.has('wave') ? (parseFloat(URLQ.get('wave')) || 30) : lo + Math.random() * (hi - lo);
  if (!tsu.on) return;
  const def = curTrack, sec = name => (def.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
  // the hard-cut camera stands on the sand in the middle of the bay, looking out to sea
  const bay = sec('Round the bay'), bk = Math.round((bay.from + bay.to) / 2 * N) % N;
  const dtb = sec('Down to the beach'); tsu.trigFrom = dtb.from + (dtb.to - dtb.from) * 0.3; tsu.trigTo = dtb.from + (dtb.to - dtb.from) * 0.8; tsu.go = false; tsu.hold = 0;
  tsu.bk = bk; tsu.bayFrom = sec('Beach-hut alley').from; tsu.bayTo = sec('Harbour corner').to;
  tsu.dir.set(NRM[bk].x, 0, NRM[bk].z).normalize(); // the way the wave travels: inland
  const e = ROAD_W + SH[bk] + 9;
  tsu.origin.set(P[bk].x - tsu.dir.x * e, 0, P[bk].z - tsu.dir.z * e);
  tsu.camPos.set(tsu.origin.x, BEACH.groundH(tsu.origin.x, tsu.origin.z) + 0.6, tsu.origin.z);
  tsu.camLook.set(tsu.origin.x - tsu.dir.x * 60, tsu.camPos.y + 13, tsu.origin.z - tsu.dir.z * 60);
  tsu.home = trackPoint(Math.round(tsu.bayTo * N) % N, 0); // where greedy computer cars aim across the seabed
  if (!tsu.wave || !tsu.wave.parent) { tsu.wave = tsunamiWaveMesh(); trackGroup.add(tsu.wave); }
  tsu.wave.rotation.y = Math.atan2(tsu.dir.x, tsu.dir.z);
  tsu.wave.scale.set(2400, C.height, 1);
  tsu.wave.visible = false;
  BEACH.water.position.y = BEACH.seaY;
  for (const g of BEACH.gulls) { g.flee = null; g.g.visible = true; g.g.position.copy(g.home); g.g.rotation.set(0, Math.random() * 6.28, 0); }
  for (const b of BEACH.balls) { b.swept = false; b.m.visible = true; b.m.position.set(b.x, b.y, b.z); }
  if (typeof mus !== 'undefined') mus.warp = 0;
  BEACH.water.material.opacity = 0.86;
  wreckReset();
  tsu.layout = Math.floor(Math.random() * WRECKS.length);
  trackGroundHook = tsunamiGround;
}

// how far the wave front has come: metres past the camera point, along the way it travels
const tsuFront = rel => rel * TUNING.tsunami.speed;
const tsuAlong = (x, z) => (x - tsu.origin.x) * tsu.dir.x + (z - tsu.origin.z) * tsu.dir.z;
// is the seabed open to drive on?
const tsuSeabedOpen = () => tsu.on && BEACH.water.position.y < BEACH.bayFloor - 0.4 && !tsu.wrecked;
// is this point on the bay's sea side, past the road edge?
function tsuOnSeabed(x, z, k) {
  const f = k / N; if (f < tsu.bayFrom - 0.01 || f > tsu.bayTo + 0.01) return false;
  const lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z;
  return lat < -(ROAD_W + SH[k]);
}
function tsunamiGround(x, z, k) {
  if (tsu.wreck) { const w = wreckGround(x, z, k); if (w !== null) return w; }
  if (!tsuSeabedOpen() || !tsuOnSeabed(x, z, k)) return null;
  const lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z, e = -lat - (ROAD_W + SH[k]);
  return BEACH.groundH(x, z) + 0.7 * Math.max(0, 1 - e / 5); // ease off the verge onto the sand
}

// the visual state for a given rel (host and viewers alike)
function tsunamiLook(rel, dt) {
  const C = TUNING.tsunami, B = BEACH;
  // clues: gulls lift, the tune sags
  if (rel >= -C.clueLead && !tsu.clued) {
    tsu.clued = true;
    for (const g of B.gulls) {
      const a = Math.atan2(tsu.dir.x, tsu.dir.z) + (Math.random() - 0.5) * 0.9;
      g.flee = { t: -Math.random() * 0.35, dx: Math.sin(a), dz: Math.cos(a) };
    }
    noise(0.9, 0.07, 3200); // a rush of wings
  }
  if (typeof mus !== 'undefined') mus.warp = rel >= -C.clueLead && rel < C.cutAfter ? smooth01((rel + C.clueLead) / Math.max(1, C.clueLead - C.cutLead)) : 0;
  // sea level: drain, then the flood behind the wave, then back to normal
  let sea = B.seaY;
  if (rel >= -C.drainLead && rel < 2) sea = B.seaY + (TSU_OUT - B.seaY) * smooth01((rel + C.drainLead) / C.drainTime);
  else if (rel >= 2) sea = rel < 5 ? 0.9 : 0.9 + (TUNING.tsunami.floodY - 0.9) * smooth01((rel - 5) / 6);
  B.water.position.y = sea;
  B.water.material.opacity = rel >= 2 ? 0.86 + (0.5 - 0.86) * smooth01((rel - 3) / 6) : 0.86;
  // the wreck appears as the wave runs up the land (hidden in its spray)
  if (rel >= 1.2 && !tsu.wreck) wreckApply(tsu.layout);
  // the wave: visible from out at sea until it has rolled up the land and sunk away
  const front = tsuFront(rel), w = tsu.wave;
  if (w) {
    w.visible = rel > -C.drainLead + 2 && front < 160;
    if (w.visible) {
      const sink = smooth01((front - 30) / 130); // loses height as it runs up the land
      w.position.set(tsu.origin.x + tsu.dir.x * front, TSU_OUT + 0.5 - sink * 2, tsu.origin.z + tsu.dir.z * front);
      w.scale.y = C.height * (1 - sink * 0.85);
      // spray where the front meets the beach
      // spray off the crest in front of the hard-cut camera
      if (tsu.cut) for (let k = 0; k < 3; k++) {
        const side = (Math.random() - 0.5) * 90, rx = -tsu.dir.z, rz = tsu.dir.x;
        burst(w.position.x + rx * side + tsu.dir.x * 3, w.position.y + w.scale.y * (0.95 + Math.random() * 0.1), w.position.z + rz * side + tsu.dir.z * 3, 0xffffff, 6, 6, 7, 1.2);
      }
      if (front > -25 && front < 120 && Math.random() < 0.8) {
        const side = (Math.random() - 0.5) * 260, rx = -tsu.dir.z, rz = tsu.dir.x;
        burst(w.position.x + rx * side, w.position.y + w.scale.y * 0.9, w.position.z + rz * side, 0xffffff, 10, 10, 9, 1.1);
      }
    }
  }
  // the flood washes the beach balls away
  if (front > -5) for (const b of B.balls) if (!b.swept && tsuAlong(b.x, b.z) < front) { b.swept = true; b.m.visible = false; }
}

// the host's clock and the hits
function tsunamiTick(dt) {
  if (!curTrack || curTrack.theme !== 'beach') return;
  if (netClient) return; // viewers follow tsunamiSync
  // a new match on the beach: reset (the wave comes once per match)
  if (roundNo < tsu.round || (roundNo === 1 && tsu.round !== 1) || !tsu.wave || !tsu.wave.parent) { tsu.round = roundNo; tsunamiReset(); }
  tsu.round = roundNo;
  if (!tsu.on || state === 'menu' || state === 'paused') return;
  const C = TUNING.tsunami;
  // the calm part of the match only counts racing time; once it starts, it plays out
  // between rounds the sequence holds still, except once the hard cut has begun: that always plays out
  // (Quentin, B20: first wave hit nobody, the pack was up on the cliffs) once the random time is up, the clues
  // wait (up to holdMax s) for the leader to come down off the cliffs, so the sea drains as the pack reaches the
  // beach, the bay is open as they pass it and the wave lands with them on or beside it
  if (state === 'race' && tsu.mt >= tsu.at - C.clueLead && !tsu.go) {
    const alive = activeCars().filter(c => c.alive && !c.falling), lead = alive.length ? alive.reduce((a, b) => (b.prog > a.prog ? b : a)) : null;
    const f = lead ? lead.idx / N : 0;
    tsu.hold = (tsu.hold || 0) + dt;
    if ((f >= tsu.trigFrom && f <= tsu.trigTo) || tsu.hold > C.holdMax) tsu.go = true;
    else { tsu.rel = tsu.mt - tsu.at; return; }
  }
  if (state === 'race' || tsu.mt - tsu.at >= -C.cutLead) tsu.mt += dt;
  tsu.rel = tsu.mt - tsu.at;
  const rel = tsu.rel;
  if (rel < -C.clueLead - 1) return;
  tsunamiLook(rel, dt);
  // greedy computer cars take the seabed shortcut, about half of them
  if (tsuSeabedOpen() && !tsu.greedyPicked) { tsu.greedyPicked = true; for (const c of activeCars()) if (!c.human && Math.random() < 0.5) tsu.greedy.add(c); }
  // chopper riders see it first
  if (!tsu.told && rel > -C.drainLead + 3) {
    tsu.told = true;
    if (typeof chopperRiders === 'function') for (const p of chopperRiders()) phoneSend(p, { t: 'msg', text: '🌊 Look out to sea… something BIG is coming in!' });
  }
  // silence, then the roar
  if (rel >= -C.cutLead && rel < C.cutAfter) {
    if (!tsu.cut) { tsu.cut = true; if (masterBus) { tsu.masterWas = masterBus.gain.value || 1.6; masterBus.gain.cancelScheduledValues(actx.currentTime); masterBus.gain.setValueAtTime(0, actx.currentTime); } }
  }
  if (rel >= 0 && !tsu.roared) {
    tsu.roared = true;
    if (masterBus) { masterBus.gain.cancelScheduledValues(actx.currentTime); masterBus.gain.setValueAtTime(tsu.masterWas, actx.currentTime); }
    noise(2.8, 0.7, 260); noise(1.4, 0.45, 1800); tone(48, 2.2, 'sawtooth', 0.25, -18);
    for (const c of activeCars()) if (c.human) rumble(c, 1, 1, 1100);
  }
  if (rel >= C.cutAfter && tsu.cut) {
    tsu.cut = false;
    if (masterBus && !tsu.roared) masterBus.gain.setValueAtTime(tsu.masterWas, actx.currentTime);
  }
  // the hits, as the front passes each car
  const front = tsuFront(rel);
  if (front > -40 && front < 200 && state === 'race') {
    for (const c of activeCars()) {
      if (!c.alive || c.falling || tsu.hit.has(c) || tsuAlong(c.pos.x, c.pos.z) > front) continue;
      tsu.hit.add(c);
      if ((c.gy || 0) >= C.safeHeight) continue; // up on the cliffs: safe
      if (tsuOnSeabed(c.pos.x, c.pos.z, c.idx)) {
        c.lost = true; c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = false;
        curTrack.lostColors = [0xffffff, 0x4fc3f7];
        knockOut(c, 'was swept out to sea');
      } else {
        c.vel.x += tsu.dir.x * C.shove; c.vel.y += tsu.dir.z * C.shove;
        c.spin = Math.max(c.spin || 0, 0.7); c.vy = Math.max(c.vy || 0, 5); c.y = Math.max(c.y || 0, 0.3); c.air = true;
        rumble(c, 1, 1, 700);
      }
      if (state !== 'race') break;
    }
  }
  if (rel > 3 && !tsu.wrecked) tsu.wrecked = true;
  // dev builds: put the beach back together and arm the next wave (it plays again 20-40 s of racing later)
  if (IS_DEV && C.devRepeat > 0 && rel > C.devRepeat && state === 'race' && !netClient) { tsunamiReset(); return; }
  wreckTick(dt);
  // tell online viewers (a few times a second)
  tsu.syncT -= dt;
  if (tsu.syncT <= 0 && typeof netEvents !== 'undefined' && typeof netPlayers === 'function' && netPlayers().length) { tsu.syncT = 0.25; netEvents.push(['tsu', [Math.round(rel * 100) / 100, tsu.at, tsu.layout, tsu.debris.map(d => [r2(d.x), r2(d.z), r2(d.g.rotation.y)])]]); }
}
// viewers: follow the host's clock
function tsunamiSync(rel, at, layout, debris) {
  if (!curTrack || curTrack.theme !== 'beach') return;
  if (!tsu.wave || !tsu.wave.parent || at !== tsu.syncAt) { tsunamiReset(); tsu.syncAt = at; }
  tsu.rel = rel; tsu.syncWall = performance.now(); tsu.layout = layout | 0;
  if (debris && tsu.wreck) debris.forEach((d, n) => { const o = tsu.debris[n]; if (o) { o.x = d[0]; o.z = d[1]; o.g.rotation.y = d[2]; o.g.position.x = d[0]; o.g.position.z = d[1]; } });
}
function tsunamiViewerTick() {
  if (!netClient || !tsu.on || tsu.syncWall == null) return;
  const rel = tsu.rel + (performance.now() - tsu.syncWall) / 1000;
  if (rel > -TUNING.tsunami.clueLead - 1) tsunamiLook(rel, 0);
}

// ----- after the wave: the wrecked track, for the rest of the match -----
// The low beach road stays flooded (slow, floaty, slidey). On top of that, one of a few layouts:
// a fishing boat thrown across the road as a ramp, a washed-out gap with a broken kicker before it,
// and loose beach huts strewn over the road to barge through. A different one each match.
//   feature: { k0 (road sample), kind 'boat' | 'gap', lat0, lat1, s0, s1 } in metres along / across the road
const WRECKS = [
  { name: 'Boat on the prom', boat: ['Seafront promenade', 0.45], huts: 1 },
  { name: 'Washed-out road', gap: ['Harbour corner', 0.5], huts: 1 },
  { name: 'Boat and washout', boat: ['Harbour corner', 0.45], gap: ['Seafront promenade', 0.5], huts: 0.6 },
];
const GAP_LEN = 9, KICK_LEN = 9, KICK_H = 1.4, BOAT_LEN = 7, BOAT_H = 1.9;
function wreckReset() {
  if (tsu.wreck && tsu.wreck.parent) tsu.wreck.parent.remove(tsu.wreck);
  tsu.wreck = null; tsu.features = []; tsu.debris = [];
  for (const h of BEACH.looseHuts) { h.g.position.copy(h.home); h.g.rotation.set(0, h.yaw, 0); }
}
function wreckLocal(x, z, k0) { const p = P[k0], t = TAN[k0], n = NRM[k0], dx = x - p.x, dz = z - p.z; return [dx * t.x + dz * t.z, dx * n.x + dz * n.z]; }
function wreckSample(name, f) {
  const sec = (curTrack.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
  return Math.round((sec.from + (sec.to - sec.from) * f) * N) % N;
}
function wreckApply(layout) {
  const L = WRECKS[layout % WRECKS.length], g = new T.Group(); g.userData.dynamic = true; trackGroup.add(g);
  tsu.wreck = g; tsu.features = []; tsu.debris = [];
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
  const part = (parent, sx, sy, sz, c, x, y, z, rx = 0, ry = 0, rz = 0, o) => {
    const m = new T.Mesh(boxGeo, mat(c, o)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const at = k0 => { const f = new T.Group(); f.position.set(P[k0].x, P[k0].y, P[k0].z); f.rotation.y = Math.atan2(TAN[k0].x, TAN[k0].z); g.add(f); return f; }; // local +z = along the road, local +x = to the right
  if (L.boat) {
    const k0 = wreckSample(...L.boat), f = at(k0), w = 10.5, mid = -(-7.5 + 3) / 2; // spans lat -7.5..3 (local x = -lat)
    tsu.features.push({ kind: 'boat', k0, lat0: -7.5, lat1: 3, s0: 0, s1: BOAT_LEN + 1.2, vis: f });
    const tilt = Math.atan(BOAT_H / BOAT_LEN);
    part(f, w, 0.35, BOAT_LEN / Math.cos(tilt), 0xd84315, mid, BOAT_H / 2, BOAT_LEN / 2, -tilt);               // the hull side you drive up
    part(f, w + 0.1, 0.12, 0.5, 0xffffff, mid, BOAT_H * 0.55, BOAT_LEN * 0.55, -tilt);                          // white stripe
    part(f, w, BOAT_H, 1.2, 0x8d2a0c, mid, BOAT_H / 2, BOAT_LEN + 0.6, 0.25);                                    // the keel edge it drops off
    part(f, 2.4, 2, 3, 0xfafafa, mid - w / 2 - 1.2, 1, BOAT_LEN * 0.6, 0.3, 0.6, 1.2);                           // wheelhouse, knocked off
    part(f, 0.2, 0.2, 9, 0x8d6e63, mid + 1, 0.3, BOAT_LEN + 4, 0, 1.1, 0);                                       // mast lying in the road
    const bow = new T.Mesh(new T.ConeGeometry(BOAT_LEN * 0.5, 4.5, 4), new T.MeshStandardMaterial({ color: 0xd84315, roughness: 0.7, flatShading: true }));
    bow.rotation.set(-tilt, 0, Math.PI / 2); bow.scale.set(1, 1, 0.25); bow.position.set(mid - w / 2 - 2.2, BOAT_H / 2, BOAT_LEN / 2); bow.castShadow = true; f.add(bow); // the pointed bow sticking out
    part(f, 0.6, 0.4, BOAT_LEN, 0x3e2723, mid, BOAT_H / 2 + 0.25, BOAT_LEN / 2, -tilt, 0, Math.PI / 2 * 0);     // keel strip
    for (const lx of [-3, 0, 3]) part(f, 0.25, 0.08, BOAT_LEN * 0.9, 0xffffff, mid + lx, BOAT_H / 2 + 0.2, BOAT_LEN / 2, -tilt); // planks
  }
  if (L.gap) {
    const k0 = wreckSample(...L.gap), f = at(k0), W = 2 * (ROAD_W + SH[k0]);
    tsu.features.push({ kind: 'gap', k0, lat0: -W / 2 - 1, lat1: W / 2 + 1, s0: -KICK_LEN, s1: GAP_LEN, vis: f });
    const tilt = Math.atan(KICK_H / KICK_LEN);
    part(f, ROAD_W * 2, 0.4, KICK_LEN / Math.cos(tilt), 0x55585e, 0, KICK_H / 2 - 0.1, -KICK_LEN / 2, -tilt);    // a slab of road heaved up
    for (let n = 0; n < 6; n++) part(f, 1.8 + Math.random() * 2, 0.3, 0.6, 0xc79a63, (Math.random() - 0.5) * W, KICK_H * 0.6, -Math.random() * 4, Math.random(), Math.random() * 3, Math.random()); // broken planks
    const hole = new T.Mesh(boxGeo, new T.MeshStandardMaterial({ color: 0x07324a, roughness: 0.2 })); hole.scale.set(W + 1, 0.1, GAP_LEN); hole.position.set(0, TUNING.tsunami.floodY + 0.03, GAP_LEN / 2); f.add(hole);
    for (const side of [-1, 1]) part(f, W, 1.2, 0.8, 0x6d6f73, 0, -0.4, side < 0 ? 0.2 : GAP_LEN - 0.2, side * 0.35, 0, 0); // ragged road edges
  }
  // loose huts, tumbled across the road through hut alley
  const ha = (curTrack.sections || []).find(x => x.name === 'Beach-hut alley'), rb = (curTrack.sections || []).find(x => x.name === 'Round the bay');
  const k0 = Math.round(ha.from * N), k1 = Math.round((rb.from + (rb.to - rb.from) * 0.3) * N);
  const huts = BEACH.looseHuts.slice().sort(() => Math.random() - 0.5).slice(0, Math.round(7 * L.huts));
  huts.forEach((h, n) => {
    const k = Math.round(k0 + (k1 - k0) * (n + 0.5 + (Math.random() - 0.5) * 0.6) / huts.length), lat = (Math.random() - 0.5) * 2 * (ROAD_W - 2);
    const p = trackPoint(k, lat);
    h.g.position.set(p.x, p.y, p.z); h.g.rotation.set(0, Math.random() * 6.28, (Math.random() - 0.5) * 0.25);
    tsu.debris.push({ g: h.g, x: p.x, z: p.z, vx: 0, vz: 0, spin: 0, k });
  });
}
function tsuFeatureAt(x, z, k) {
  for (const f of tsu.features) {
    if (f.off) continue;
    let dk = Math.abs(k - f.k0); if (dk > N / 2) dk = N - dk;
    if (dk > 14) continue;
    const [s, lat] = wreckLocal(x, z, f.k0);
    if (s >= f.s0 && s <= f.s1 && lat >= f.lat0 && lat <= f.lat1) return { f, s, lat };
  }
  return null;
}
function wreckGround(x, z, k) {
  const hit = tsuFeatureAt(x, z, k); if (!hit) return null;
  const { f, s } = hit, base = P[f.k0].y;
  if (f.kind === 'boat') return base + (s < BOAT_LEN ? BOAT_H * s / BOAT_LEN : BOAT_H * Math.max(0, 1 - (s - BOAT_LEN) / 1.2));
  if (s < 0) return base + KICK_H * (s + KICK_LEN) / KICK_LEN;
  return base - 6; // the washout: nothing under you
}
function tsuInGap(car) { const h = tsu.wreck && tsuFeatureAt(car.pos.x, car.pos.z, car.idx); return !!(h && h.f.kind === 'gap' && h.s >= 0); }
// driving in the flood: slower and slidey, with spray
function floodDrive(car, inp, dt) {
  const F = TUNING.feel, C = TUNING.tsunami, was = [F.topSpeed, F.vergeTop, F.tyreGrip, F.grip];
  F.topSpeed *= C.floodTop; F.vergeTop *= C.floodTop; F.tyreGrip *= C.floodGrip; F.grip *= C.floodGrip;
  try { tsuBaseDriveCar(car, inp, dt); } finally { [F.topSpeed, F.vergeTop, F.tyreGrip, F.grip] = was; }
  const sp = car.vel.length();
  if (sp > 8 && Math.random() < dt * 14) burst(car.pos.x - Math.sin(car.h) * 2, (car.gy || 0) + C.floodY + 0.2, car.pos.z - Math.cos(car.h) * 2, 0xe8f8ff, 3, 3 + sp * 0.12, 3, 0.45);
}
function wreckTick(dt) {
  if (!tsu.wreck) return;
  // a round can't start on top of a wreck: features under the starting grid sit that round out
  if (state === 'countdown') for (const f of tsu.features) {
    f.off = activeCars().some(c => { const [s, lat] = wreckLocal(c.pos.x, c.pos.z, f.k0); return s > f.s0 - 25 && s < f.s1 + 12 && Math.abs(lat) < 20; });
    f.vis.visible = !f.off;
  }
  if (state !== 'race') return;
  // the washout swallows anyone who drops into it
  for (const c of activeCars()) {
    if (!c.alive || c.falling) continue;
    if (tsuInGap(c) && (c.gy || 0) + (c.y || 0) < P[c.idx].y - 1.2) { c.falling = true; c.vy = -2; knockOut(c, 'dropped into the washout'); }
  }
  // loose huts: barge them out of the way
  const C = TUNING.tsunami;
  for (const d of tsu.debris) {
    for (const c of activeCars()) {
      if (!c.alive || c.falling || (c.y || 0) > 1.5) continue;
      const dx = d.x - c.pos.x, dz = d.z - c.pos.z, dist = Math.hypot(dx, dz), R = 3.9;
      if (dist >= R || dist === 0) continue;
      const nx = dx / dist, nz = dz / dist, over = R - dist, m = C.debrisMass, share = m / (1 + m);
      c.pos.x -= nx * over * share; c.pos.z -= nz * over * share; d.x += nx * over * (1 - share); d.z += nz * over * (1 - share);
      const rv = c.vel.x * nx + c.vel.y * nz;
      if (rv > 0) {
        d.vx += nx * rv * (1.4 - share); d.vz += nz * rv * (1.4 - share); d.spin += (Math.random() - 0.5) * rv * 0.3;
        c.vel.x -= nx * rv * share * 1.3; c.vel.y -= nz * rv * share * 1.3;
        if (rv > 6) { burst(d.x, 2, d.z, 0xffffff, 8, 6, 5, 0.5); noise(0.18, Math.min(0.3, rv / 60), 500); rumble(c, 0.5, 0.4, 120); }
      }
    }
    const fr = Math.exp(-dt * 1.8);
    d.vx *= fr; d.vz *= fr; d.spin *= fr;
    d.x += d.vx * dt; d.z += d.vz * dt;
    d.g.position.x = d.x; d.g.position.z = d.z; d.g.rotation.y += d.spin * dt;
    const k = nearestOnTrack(d.x, d.z).i; d.g.position.y = groundYAt(d.x, d.z, k);
  }
}

// ----- hooks into the shared game, kept here so the other lanes' files stay untouched -----
// beach scenery tick → also run the wave
const tsuBaseBeachTick = beachTick;
beachTick = function (dt, t) { tsuBaseBeachTick(dt, t); tsunamiTick(dt); tsunamiViewerTick(); };
// off the road on the open seabed is allowed (no "went for a paddle")
const tsuBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (tsuSeabedOpen() && tsuOnSeabed(car.pos.x, car.pos.z, car.idx)) return;
  tsuBaseEdgeCheck(car, dt);
};
// hard wet sand: full speed on the open seabed (normally off-road is slow), so the bait is worth taking
const tsuBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (tsu.wrecked && !car.air && (car.gy || 0) < TUNING.tsunami.floodY - 0.05 && !tsuInGap(car)) return floodDrive(car, inp, dt);
  if (!(tsuSeabedOpen() && tsuOnSeabed(car.pos.x, car.pos.z, car.idx))) return tsuBaseDriveCar(car, inp, dt);
  const F = TUNING.feel, was = F.vergeTop;
  F.vergeTop = F.topSpeed;
  try { tsuBaseDriveCar(car, inp, dt); } finally { F.vergeTop = was; }
};
// greedy computer cars cut straight across the open seabed
const tsuBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  if (tsu.greedy.has(car) && tsuSeabedOpen()) {
    const f = car.idx / N;
    if (f > tsu.bayFrom + 0.015 && f < tsu.bayTo - 0.02) return tsu.home;
  }
  return tsuBaseAiTarget(car);
};
// the hard cut: a low shot from the sand, used nowhere else in the game
const tsuBaseUpdateCamera = updateCamera;
updateCamera = function (dt) {
  tsuBaseUpdateCamera(dt);
  if (!tsu.cut || netClient) return;
  const rel = tsu.rel, C = TUNING.tsunami;
  camera.position.copy(tsu.camPos);
  // a tiny tremble that grows as the wave arrives
  const tr = smooth01((rel + C.cutLead) / C.cutLead) * 0.12;
  camera.position.x += (Math.random() - 0.5) * tr; camera.position.y += (Math.random() - 0.5) * tr;
  camera.up.set(0, 1, 0); camera.lookAt(tsu.camLook);
  const fov = 58 - 10 * smooth01((rel + C.cutLead) / C.cutLead);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  // nobody is knocked out for being off screen while the TV is looking at the wave
  for (const c of cars) if (c.alive) c.off = -5;
};

window.__tsu = { tsu, reset: tsunamiReset, wrecks: WRECKS, now() { tsu.at = tsu.mt + TUNING.tsunami.clueLead; } }; // for tests and the dev menu
window.__tsuP = k => ({ x: P[k].x, y: P[k].y, z: P[k].z, tx: TAN[k].x, tz: TAN[k].z, nx: NRM[k].x, nz: NRM[k].z }); // for the preview script
// dev builds: Shift+W starts the wave sequence now
addEventListener('keydown', e => { if (IS_DEV && e.shiftKey && e.code === 'KeyW' && tsu.on && tsu.rel < -TUNING.tsunami.clueLead) window.__tsu.now(); });
