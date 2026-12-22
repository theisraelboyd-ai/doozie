// ---------- Starport Loop: ships, low gravity, jumps ----------
// The track itself (platforms, kicker ramps, gaps, the ships' meshes) is built in 03-x-kit-starport.js.
// This file makes it move:
//   the trick     two straight runs, yet it reads as riding round a giant ring: the ring (and the sky)
//                 is kept centred under the camera and turned as the camera moves along, so the floor
//                 below stays put while the far side of the ring rolls round overhead
//   fast          top speed and acceleration are higher than on any other track (TUNING.starport.speed)
//   low gravity   every jump is long and floaty (TUNING.starport.gravity instead of the normal one)
//   the gaps      miss a jump (drop below the road over a gap) and you fall off the halo
//   cargo hauler  sails across the track through the Hauler crossing gap, back and forth. Its deck is
//                 flush with the road: land on it and it carries you sideways; stay on too long and it
//                 carries you off the road. Amber lights flash and it hums before it arrives.
//   shuttle swarm four little ships zip across the Shuttle lane, low, and shove anyone they clip.
//                 Blue lights flash first.
//   mothership    hangs over the middle of the loop; every weapon crate arrives dropped from its bay.
// Ship timings run on this device's clock: online viewers see the same kind of thing, not the same moment.
TUNING.starport = {
  turboSparks: 0,    // sparks out of boosted exhausts (12-21: Quentin, "the sparks have returned behind the cars"; flames stay)
  world: 0,          // the giant nearby Earth (12-21: Quentin had it removed; 1 = back)
  gravity: 13,       // gravity on this track (normal is TUNING.feel.gravity, 30): long floaty jumps
  haulerSpeed: 22,   // how fast the cargo hauler crosses, m/s
  haulerWait: 6,     // seconds it waits out in space before crossing back
  haulerWarn: 3,     // seconds of flashing amber lights before its bow reaches the road
  swarmEvery: 9,     // seconds between shuttle swarms
  swarmSpeed: 48,    // shuttle speed, m/s
  swarmShove: 13,    // how hard a shuttle shoves a car sideways, m/s
  swarmWarn: 1.8,    // seconds of flashing blue lights before a swarm
  dropTime: 1.3,     // seconds for a crate to fall from the mothership to the road
  berm: 5,           // height of the banked berm on the outside of the warp turns, metres
  bermPush: 26,      // how hard the berm turns a car back in (m/s² per unit of slope)
  padBoost: 1.5,     // boost pads push you up to this much of top speed (Quentin 12-19: "a lot faster")
  padPlain: 1.2,     // ... and the plain (orange) strips up to this much
  speed: 1.35,       // top speed and acceleration on this track (x normal): it's the fast one
  launchMin: 24,     // the kicker ramps are launch pads: a car pointing forwards leaves the lip at least this fast, m/s (0 = off)
  slingSpeed: 80,    // halo jump: the tractor line carries you across space this fast, m/s
  slingLand: 50,     // ...easing down to this by the time you touch down on the other halo
  bend: 1,           // bend the world round the halo (1 = exactly the ring's curve, 0 = flat)
  airRail: 1,        // 1 = in the air the road edge is a soft rail (no falling off mid-air), 0 = off
  aiBleed: 14,       // a computer car over top speed slows back to it at this many m/s per second (12-19: Hard cars ran away)
  maxFlight: 90,     // no take-off flies further than this, metres (keeps landings on the road at any Track fun Speed/Jumps; 0 = off)
  slingLane: 5,      // round the halo jumps the tractor line holds each car in its lane, at most this far off the middle (m)
  jumpCut: 0,        // (0 = off: Quentin, 12-18, nobody can be knocked out round the U-bend, it's on autopilot) halo jump: a car that reaches the launch more than this many seconds after the leader did is lost in space (12-18: a distance cut was unfair: the leader on the tractor line pulls away at 80 m/s)
};
TUNING_RANGES.starport = {
  world: [0, 1, 1, 'Starport: giant Earth (needs a new race)'], turboSparks: [0, 1, 1, 'Starport: sparks from boosted exhausts'],
  gravity: [4, 30, 0.5, 'Starport: gravity (jumps)'], haulerSpeed: [6, 50, 1, 'Starport: cargo hauler speed'],
  haulerWait: [0, 30, 0.5, 'Starport: hauler wait between crossings (s)'], haulerWarn: [0.5, 8, 0.1, 'Starport: hauler warning (s)'],
  swarmEvery: [3, 30, 0.5, 'Starport: seconds between shuttle swarms'], swarmSpeed: [15, 90, 1, 'Starport: shuttle speed'],
  swarmShove: [0, 30, 0.5, 'Starport: shuttle shove'], swarmWarn: [0.5, 5, 0.1, 'Starport: shuttle warning (s)'],
  dropTime: [0.3, 4, 0.1, 'Starport: crate drop time (s)'], speed: [0.8, 2, 0.05, 'Starport: speed (x normal)'], berm: [0, 10, 0.25, 'Starport: warp-turn berm height (m)'], padBoost: [1, 2, 0.05, 'Starport: boost pad speed (x top speed)'], padPlain: [1, 2, 0.05, 'Starport: plain boost strip speed (x top speed)'], bermPush: [0, 80, 1, 'Starport: berm push back in'], launchMin: [0, 40, 1, 'Starport: launch pad minimum speed'],
  slingSpeed: [40, 140, 1, 'Starport: halo jump speed'], slingLand: [30, 90, 1, 'Starport: halo jump landing speed'], slingLane: [0, 7, 0.25, 'Starport: halo jump lanes (m off the middle)'], jumpCut: [0, 10, 0.1, 'Starport: halo jump cut-off behind leader (s)'], maxFlight: [0, 200, 5, 'Starport: longest jump (m)'], aiBleed: [0, 60, 1, 'Starport: computer cars slow back to top speed'], airRail: [0, 1, 1, 'Starport: no falling off the edge mid-air'], bend: [0, 1, 0.05, 'Starport: bend the world round the halo'],
};
const sp = { t: 0, haulerDir: 1, haulerWait: 0, hummed: false, swarmT: 4, swarmSide: 1, flown: false, drops: new Map(), prevGone: new Map(), prevState: '', lost: [], cut: [], kos: [] }; // lost: who dropped into which gap, for tests
const spOn = () => !!(curTrack && curTrack.id === 'starport');
const spSfx = (name, at) => { if (typeof sfx === 'function') try { sfx(name, at); } catch (e) {} };
if (typeof TRACK_BLURB !== 'undefined') TRACK_BLURB.starport = 'Flat out round a giant halo in space · always falling, jumps over and onto ships';

// ----- bend the world (Quentin, 12-17: "is there a way to actually have the track continuously rising...
// a clever trick... so it looks like we're actually traveling along a halo"). Everything on the track is
// drawn wrapped round the halo's curve about the camera: a point dx metres along from the camera and h up
// from the ring floor is drawn on a circle of radius R - h, dx / R round from the bottom. So the road ahead
// climbs the ring just like the ring itself, while the physics, the camera's target and the driving all
// stay on the straight road. The ring, the sky and the ships outside are real curved geometry already and
// are left alone (noBend). Off this track uBendOn is 0 and every shader draws as before.
const BEND = { on: { value: 0 }, c: { value: new T.Vector2() }, r: { value: HALO.R } };
const BEND_VS = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 bendW = modelMatrix * mvPosition;
if ( uBendOn > 0.5 ) {
  float bendA = ( bendW.x - uBendC.x ) / uBendR, bendRad = uBendR - ( bendW.y - uBendC.y );
  bendW.x = uBendC.x + bendRad * sin( bendA ); bendW.y = uBendC.y + uBendR - bendRad * cos( bendA );
}
mvPosition = viewMatrix * bendW;
gl_Position = projectionMatrix * mvPosition;
`;
function spBendHook(mat) {
  if (!mat || mat.userData.spBend !== undefined) return;
  if (mat.userData.noBend || mat.isShaderMaterial || mat.isRawShaderMaterial) { mat.userData.spBend = false; return; }
  mat.userData.spBend = true;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    if (!sh.vertexShader.includes('#include <project_vertex>')) return;
    sh.uniforms.uBendOn = BEND.on; sh.uniforms.uBendC = BEND.c; sh.uniforms.uBendR = BEND.r;
    sh.vertexShader = 'uniform float uBendOn;\nuniform vec2 uBendC;\nuniform float uBendR;\n' + sh.vertexShader.replace('#include <project_vertex>', BEND_VS);
  };
  mat.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|spbend'; };
  mat.needsUpdate = true;
}
function spNoBend(o) { if (o) o.traverse(x => { for (const m of [].concat(x.material || [])) m.userData.noBend = true; }); }
let spBendScan = 0;
function spBendTick() {
  const S = STARPORT;
  BEND.on.value = TUNING.starport.bend > 0 ? 1 : 0; BEND.r.value = HALO.R / Math.max(0.05, TUNING.starport.bend || 1);
  BEND.c.value.set(camTarget.x, HALO.floor);
  if (--spBendScan > 0) return; spBendScan = 20; // new things (weapons, sparks) get hooked within a third of a second
  if (S.ring) spNoBend(S.ring.g); spNoBend(S.sky); for (const o of S.outside || []) spNoBend(o.g); if (S.sweepShip) spNoBend(S.sweepShip.g);
  scene.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) spBendHook(m); if (!o.isPoints && !o.isSprite) o.frustumCulled = false; }); // (bent, things far ahead are drawn high up where their unbent bounds aren't)
}

const _spWA = new T.Vector3(), _spWB = new T.Vector3();
function starportTick(dt, t) {
  if (STARPORT.world) { // the world sits on the open side of whichever halo you're on (the other halo hides the far side), up ahead
    const w = STARPORT.world, bs = STARPORT.ring && STARPORT.ring.bands, mid = bs && bs.length > 1 ? (bs[0] + bs[1]) / 2 : 220, want = camTarget.z < mid ? -1 : 1;
    if (w.lastZ == null || Math.abs(camTarget.z - w.lastZ) > 100) w.side = want; w.lastZ = camTarget.z; // (a new round or a jump cut: straight there)
    w.side += Math.max(-dt * 0.25, Math.min(dt * 0.25, want - w.side)); // (slides across while the U-turn shot circles the cars)
    // (12-21, Quentin: in the second U-turn the world "comes completely through the screen": sliding straight
    // across, it passed within 1500 m of the camera, inside its own 2400 m radius. Now it swings over the top on
    // an arc that keeps its distance, rising up one side and setting on the other.)
    const sd = w.side, u = (sd + 1) / 2, A = _spWA.set(1200, 1500, -2200), Bv = _spWB.set(-1200, 1500, 2200), th = Math.acos(A.dot(Bv) / A.lengthSq());
    const ka = Math.sin((1 - u) * th) / Math.sin(th), kb = Math.sin(u * th) / Math.sin(th), px = A.x * ka + Bv.x * kb, py = A.y * ka + Bv.y * kb, pz = A.z * ka + Bv.z * kb;
    w.m.position.set(px, py, pz); w.air.position.set(px, py, pz);
    w.U.uSun.value.set(-sd * 0.9 + sd * 0.12, 0.05, -sd * 0.5 - sd * 0.22).normalize(); // (lit from the side, a little towards you: day, night and the line between all in view)
  }
  if (STARPORT.world) { const w = STARPORT.world; w.m.rotation.y += dt * 0.004; w.m.updateMatrix(); w.U.uRot.value.setFromMatrix4(w.m.matrix); w.U.uT.value += dt * 0.003; } // the world turns, slowly
  spBendTick();
  const S = STARPORT, C = TUNING.starport;
  sp.t += dt;
  // ---- scenery ----
  // the trick: keep the ring's lowest line under the camera and turn it by how far the camera has come,
  // so the floor near the cars stays still while the rest of the ring (and the sky) rolls round
  if (S.ring) {
    const x = camTarget.x, ang = -x / S.ring.R;
    S.ring.g.position.set(x, HALO.floor + S.ring.R, S.ring.cz); S.ring.spin.rotation.z = ang;
    if (S.sky) { S.sky.position.copy(camera.position); S.sky.rotation.z = ang + sp.t * 0.004; }
    // ships outside the rims: they keep pace with the camera, drifting forwards or back past it; fighters
    // that swoop climb up over the ring and drop back down the other side
    const W = HALO.width, bs = S.ring.bands || [S.ring.cz], cz = bs.reduce((a, b) => Math.abs(b - camTarget.z) < Math.abs(a - camTarget.z) ? b : a); // ships fly beside whichever halo you're on
    for (const o of S.outside || []) {
      o.off += o.v * dt; if (o.off > 1600) o.off -= 3200; if (o.off < -1600) o.off += 3200;
      let z = cz + o.side * (W / 2 + o.out), y = camera.position.y + o.y;
      if (o.swoop) { const u = (o.off + 1600) / 3200, a = Math.sin(u * Math.PI); z = cz + o.side * (W / 2 + o.out) * Math.cos(u * Math.PI); y += a * 140; }
      o.g.position.set(x + o.off, y, z);
      o.g.rotation.set(0, 0, o.swoop ? Math.sin((o.off + 1600) / 3200 * Math.PI * 2) * 0.4 : 0);
    }
  }
  // the corkscrew: cars inside it are drawn rolled round the tube with the road (the physics stays flat)
  if (S.tube) for (const c of cars) {
    if (!c.active || !c.mesh.group.visible) continue;
    const th = c.falling ? 0 : spRollAt(c.pos.x, c.pos.z), m = c.mesh.group;
    if (!th) { if (c.spRolled) { c.spRolled = false; m.rotation.z = 0; } continue; }
    const k = c.idx, lat = (c.pos.x - P[k].x) * NRM[k].x + (c.pos.z - P[k].z) * NRM[k].z, [l2, y2] = spRolled(th, lat, c.y || 0);
    m.position.set(c.pos.x + NRM[k].x * (l2 - lat), (c.gy || 0) + y2, c.pos.z + NRM[k].z * (l2 - lat));
    const side = Math.cos(c.h) * NRM[k].x - Math.sin(c.h) * NRM[k].z; // the car's own +x against the road's left
    m.rotation.z = th * (side >= 0 ? 1 : -1); c.spRolled = true;
    // the weapon on the roof goes round with the car (Quentin, 12-19: they stayed in the middle of the tube):
    // it rides the car's body, so set it again from the rolled body (the weapons code placed it before the roll)
    if (c.mount) {
      const b = m.userData.body; m.updateMatrixWorld(true);
      if (b) { b.matrixWorld.decompose(c.mount.position, c.mount.quaternion, c.mount.scale); c.mount.scale.set(1, 1, 1); }
      else { c.mount.position.copy(m.position); c.mount.quaternion.copy(m.quaternion); }
    }
    c.mesh.shadow.visible = false; c.mesh.ring.visible = false;
  }
  // in the air, draw the car at its true height (Quentin, 12-21 21:30: "a pull down and pop up after every jump
  // linked to speed"). The physics measures the height above the ground where the car stood at the start of its
  // last tick; the mesh was put at that height above the ground where the car is NOW, a tick further on. Over a
  // gap the ground falls and climbs 2 m per metre, so the drawn car sank up to a metre leaving the lip and
  // jumped up crossing the far edge, more the faster you went. The flight itself was smooth all along.
  for (const c of cars) {
    if (!c.active || !c.air || c.falling || c.spRolled || c.gyTick == null || !c.mesh.group.visible) continue;
    const dy = c.gyTick - (c.gy || 0); if (!dy || Math.abs(dy) > 4) continue;
    c.mesh.group.position.y += dy; if (c.mount) c.mount.position.y += dy;
  }
  for (const r of S.rocks) { r.m.rotation.x += r.sx * dt; r.m.rotation.y += r.sy * dt; }
  for (const l of S.navLights || []) l.m.visible = Math.sin(t * 5 + l.ph * 4) > -0.2;
  for (const b of S.beacons) b.m.material.color.setHex(Math.sin(t * 6 + b.gap.k0) > 0 ? 0xff4fa0 : 0x5a1035);
  // boost pads: a wave of light runs forwards along each strip of chevrons
  if (S.chev) {
    const { im, order } = S.chev, c = sp.col || (sp.col = new T.Color());
    for (let n = 0; n < order.length; n++) {
      const w = Math.max(0, Math.sin(t * 9 - order[n] * 0.8));
      c.setRGB(0.35 + 0.65 * w, 0.22 + 0.6 * w, 0.05 + 0.3 * w * w); im.setColorAt(n, c);
    }
    im.instanceColor.needsUpdate = true;
  }

  // ---- the cargo hauler: across, wait, back again ----
  const h = S.hauler;
  if (h) {
    const U = 380, road = ROAD_W + SHOULDER + 2, uMax = 18; // it comes in from the open side and turns back before the spine wall
    if (sp.haulerWait > 0) { sp.haulerWait -= dt; h.v = 0; }
    else {
      h.v = C.haulerSpeed * sp.haulerDir; h.u += h.v * dt;
      if (h.u < -U || h.u > uMax) { h.u = Math.max(-U, Math.min(uMax, h.u)); sp.haulerDir = -sp.haulerDir; sp.haulerWait = h.u < 0 ? C.haulerWait : 1.2; if (h.u < 0) sp.hummed = false; }
    }
    h.on = true;
    const g = h.gap, mid = g.len / 2;
    const hx = g.x + g.tx * mid, hz = g.z + g.tz * mid;
    h.g.position.set(hx + g.nx * h.u, spRoadY(hx, hz, g.k0), hz + g.nz * h.u);
    h.g.rotation.y = Math.atan2(g.nx * sp.haulerDir, g.nz * sp.haulerDir); // bow first
    // seconds until the bow reaches the road (Infinity if it's leaving or parked)
    const toRoad = h.u < 0 && sp.haulerDir > 0 ? (sp.haulerWait > 0 ? sp.haulerWait : 0) + (-h.u - h.half - road) / C.haulerSpeed : Infinity;
    const over = Math.abs(h.u) < h.half + road;
    const warn = over || (toRoad >= 0 && toRoad < C.haulerWarn);
    for (const w of S.warn) w.m.material.color.setHex(warn && Math.sin(t * 12) > 0 ? 0xffb02e : 0x553300);
    for (const [n, l] of h.lights.entries()) l.visible = Math.sin(t * 5 + n) > -0.3;
    if (warn && !sp.hummed) { sp.hummed = true; spSfx('space.hum', { x: g.x, z: g.z }); }
    if (over && !h.flew) { h.flew = true; spSfx('ship.flyby', { x: g.x, z: g.z }); }
    if (!over) h.flew = false;
  }

  // ---- the shuttle swarm ----
  const at = S.shuttleAt;
  if (at && S.shuttles.length) {
    sp.swarmT -= dt;
    const lightsOn = sp.swarmT < C.swarmWarn && sp.swarmT > 0;
    for (const w of S.swarmWarn) w.m.material.color.setHex(lightsOn && Math.sin(t * 14) > 0 ? 0x3ee6ff : 0x112233);
    if (sp.swarmT <= 0) {
      sp.swarmT = C.swarmEvery; sp.swarmSide = 1; sp.flown = false; // always in from the open side; they pull up over the spine
      S.shuttles.forEach((s, n) => {
        const along = (n - 1.5) * 6, start = 200 + n * 9; // staggered: each one a little further out
        s.x = at.x + at.tx * along - at.nx * start * sp.swarmSide; s.z = at.z + at.tz * along - at.nz * start * sp.swarmSide;
        s.vx = at.nx * C.swarmSpeed * sp.swarmSide; s.vz = at.nz * C.swarmSpeed * sp.swarmSide;
        s.live = true; s.hit.clear(); s.g.visible = true;
        s.g.rotation.y = Math.atan2(s.vx, s.vz);
      });
    }
    for (const s of S.shuttles) {
      if (!s.live) continue;
      s.x += s.vx * dt; s.z += s.vz * dt;
      const lat = (s.x - at.x) * at.nx + (s.z - at.z) * at.nz;
      if (lat > 160) { s.live = false; s.g.visible = false; continue; }
      if (!sp.flown && Math.abs(lat) < 40) { sp.flown = true; spSfx('ship.flyby', { x: at.x, z: at.z }); }
      s.g.position.set(s.x, P[at.k].y + 1.4 + Math.max(0, lat - 16) * 0.9 + Math.sin(t * 9 + s.vx) * 0.25, s.z);
      s.g.rotation.z = Math.sin(t * 7) * 0.25;
      if (state !== 'race') continue;
      for (const c of activeCars()) {
        if (!c.alive || c.falling || s.hit.has(c) || (c.y || 0) > 3) continue;
        if (Math.hypot(c.pos.x - s.x, c.pos.z - s.z) > 3.6) continue;
        s.hit.add(c);
        const k = C.swarmShove / C.swarmSpeed;
        c.vel.x += s.vx * k; c.vel.y += s.vz * k; c.h += (Math.random() - 0.5) * 0.9;
        burst(c.pos.x, 1.2, c.pos.z, 0x9fe8ff, 12, 7, 4, 0.5); rumble(c, 0.7, 0.5, 160); noise(0.12, 0.2, 900);
        spSfx('shuttle.nudge', c);
      }
    }
  }

  // ---- the mothership drifts, and drops every crate ----
  const m = S.mother;
  if (m) {
    // it flies along above the race, a little ahead of the camera
    const k = nearestOnTrack(camTarget.x, camTarget.z).i, ax = P[k].x + TAN[k].x * 90, az = P[k].z + NRM[k].z * 0 + TAN[k].z * 90, ay = P[k].y + m.y;
    const e = Math.min(1, dt * 0.8);
    m.g.position.set(m.g.position.x + (ax - m.g.position.x) * e, m.g.position.y + (ay - m.g.position.y) * e + Math.sin(sp.t * 0.4) * 0.02, m.g.position.z + (az - m.g.position.z) * e);
    m.g.rotation.y = sp.t * 0.02;
    starportDrops(dt, m);
  }

  // ---- the gaps: anyone below the road over a gap is lost to space ----
  if (state === 'race' && !(typeof netClient !== 'undefined' && netClient)) {
    for (const c of activeCars()) {
      if (!c.alive || c.falling) continue;
      const hit = spGapAt(c.pos.x, c.pos.z, c.idx);
      if (!hit || hit.s <= 0 || spDeckAt(hit.g, hit.lat, hit.s)) continue;
      if ((c.gy || 0) + (c.y || 0) < spRoadY(c.pos.x, c.pos.z, c.idx) - 1) {
        c.falling = true; c.vy = Math.min(c.vy || 0, -1);
        spSfx('space.fall', c);
        sp.lost.push({ gap: hit.g.name + (hit.g.wing ? ' wing' : ''), speed: +Math.hypot(c.vel.x, c.vel.y).toFixed(1), deck: !!c.spDeck });
        knockOut(c, 'fell off the halo');
      }
    }
  }
  // ...and off the side of a docked ship's hull
  if (state === 'race' && !(typeof netClient !== 'undefined' && netClient)) for (const c of activeCars()) {
    if (!c.alive || c.falling) continue;
    const hs = spShipAt(c.pos.x, c.pos.z, c.idx);
    if (!hs || hs.s < hs.sh.ramp || hs.s > hs.sh.ramp + hs.sh.len) continue;
    if ((c.gy || 0) + (c.y || 0) < spRoadY(c.pos.x, c.pos.z, c.idx) - 1) {
      c.falling = true; c.vy = Math.min(c.vy || 0, -1); spSfx('space.fall', c);
      sp.lost.push({ gap: hs.sh.name + ' ship', speed: +Math.hypot(c.vel.x, c.vel.y).toFixed(1), deck: false });
      knockOut(c, 'fell off the halo');
    }
  }
  // nobody is 'left behind' while the track itself carries them out of shot: on a halo jump's tractor line,
  // over a docked ship, or flying a jump (Quentin, 12-17: a Ram boost over the halo jump, or flying over a
  // ship, popped the car: the camera can't keep a car that fast or that high in frame). They're judged
  // again the moment they land.
  for (const c of cars) if (c.active && c.alive && !c.falling && (c.air || spJumpU(c.idx) >= 0 || spShipAt(c.pos.x, c.pos.z, c.idx) || spChasing(c))) c.off = Math.min(c.off || 0, -0.1);
  // (-0.1, not -0.001: the main loop adds this frame's time off screen before it judges, so a hair under 0 went
  // over 0 and the too-far-back rule judged cars on the tractor line itself. 12-22: two of three cars that came
  // into the Home jump together were knocked out on the line, off screen in the wide shot)
  // lost cars fall slowly in the low gravity, still spinning (the main loop pulls them down at normal gravity)
  for (const c of cars) if (c.active && c.falling) { c.vy += (30 - 9) * dt; c.mesh.group.rotation.z += dt * 2.5; }
}

// Crates come from the mothership: at the start of each round all of them, and each one again when
// it comes back after being picked up. While falling a crate can't be picked up (crate rules are the
// weapons lane's, in 18-weapons.js: here only where and how they arrive).
function starportDrops(dt, m) {
  if (typeof crates === 'undefined' || !settings.weapons) return;
  const C = TUNING.starport, bay = { x: m.g.position.x, y: m.g.position.y - 6, z: m.g.position.z };
  const begin = (c, delay) => { sp.drops.set(c, { u: -delay }); c.gone = 1; c.m.visible = false; };
  if (state === 'countdown' && sp.prevState !== 'countdown') crates.forEach((c, n) => begin(c, 0.15 * n));
  sp.prevState = state;
  for (const c of crates) {
    const prev = sp.prevGone.get(c) || 0;
    if (!sp.drops.has(c) && prev > 0 && c.gone <= 0) begin(c, 0);
    const d = sp.drops.get(c);
    if (d) {
      d.u += dt / C.dropTime;
      c.gone = 1; // not up for grabs while it falls
      if (d.u >= 0) {
        const u = Math.min(1, d.u), e = u * u, y0 = c.y == null ? 1.4 : c.y;
        if (!d.sent) { d.sent = true; spSfx('crate.drop', { x: c.x, z: c.z }); }
        c.m.visible = true;
        c.m.position.set(bay.x + (c.x - bay.x) * u, bay.y + (y0 - bay.y) * e, bay.z + (c.z - bay.z) * u);
        c.m.rotation.x += dt * 4; c.m.rotation.y += dt * 3;
        if (u >= 1) { sp.drops.delete(c); c.gone = 0; c.m.rotation.x = 0; burst(c.x, y0, c.z, 0xffd23f, 10, 5, 4, 0.5); }
      }
    }
    sp.prevGone.set(c, c.gone);
  }
  if (m.beam) m.beam.material.opacity = sp.drops.size ? 0.3 : 0.12;
}

// how far through the halo jump sample k is (0..1), or -1 if it isn't
function spJumpAt(k) { for (const j of STARPORT.jumps || []) { let d = k - j.k0; if (d < 0) d += N; if (d <= j.len) return { j, u: d / j.len }; } return null; }
// is this car chasing the leader into a halo jump, inside the jump's own cut-off time? Then only the jump's
// cut judges it (the leader on the tractor line pulls 80 m/s away; a metres-behind rule would pop the chasers)
function spChasing(c) {
  for (const J of STARPORT.jumps || []) {
    if (J.leadT == null || sp.t - J.leadT > (TUNING.starport.jumpCut > 0 ? TUNING.starport.jumpCut : 8)) continue;
    let d = J.k0 - c.idx; if (d < 0) d += N;
    if (d * SPACING < 220) return true;
  }
  return false;
}
function C_AIR_RAIL() { return TUNING.starport.airRail > 0; }
function spJumpU(k) { const h = spJumpAt(k); return h ? h.u : -1; }

// ----- hooks into the shared game, kept here so the other lanes' files stay untouched -----
// low gravity, and the hauler's deck carries whoever is on it
const spBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (!spOn()) return spBaseDriveCar(car, inp, dt);
  if (window.__sp.noSteer === car) inp = { thr: 1, st: 0, boost: false }; // tests: hold one car straight, foot down
  // computer cars (Quentin, 12-19: on Hard they ran "like 130% of speed" and nobody could catch them): on these
  // long straights they fired their boost every time it recharged. Here they boost only to catch up, never in
  // the lead, and never while already at top speed
  if (!car.human && inp && inp.boost && spOn()) {
    let lead = null; for (const o of activeCars()) if (o.alive && !o.falling && (!lead || o.prog > lead.prog)) lead = o;
    const f = Math.hypot(car.vel.x, car.vel.y), top = TUNING.feel.topSpeed * TUNING.starport.speed * ((TUNING.fun && TUNING.fun.speed) || 1);
    if (lead === car || f > top * 0.92 || (car.warn || 0) <= 0.3 && (lead.prog - car.prog) * SPACING < 40) inp = Object.assign({}, inp, { boost: false });
  }
  // round the U-bend jumps the tractor line drives: autopilot, and no weapons (Quentin, 12-18, for the wide shot)
  if (spJumpU(car.idx) >= 0 && car.alive) { if (inp) inp.fire = false; inp = { thr: 1, st: 0, boost: false }; }
  const F = TUNING.feel, C = TUNING.starport, was = [F.gravity, F.topSpeed, F.accel, F.vergeTop], wasAir = !!car.air;
  // Track fun's Jumps slider divides gravity; past 2x the floaty cars drift off the ships' 12 m decks, so here it stops at 2x
  const fj = (TUNING.fun && TUNING.fun.jumps) || 1;
  F.gravity = spJumpU(car.idx) >= 0 ? 80 : C.gravity * Math.max(1, fj / 2); F.topSpeed *= C.speed; F.accel *= C.speed; F.vergeTop *= C.speed; // (on the tractor line gravity is strong: held to its arc)
  try { spBaseDriveCar(car, inp, dt); } finally { [F.gravity, F.topSpeed, F.accel, F.vergeTop] = was; }
  car.spDeck = false;
  // ...and a computer car well over top speed (a boost, a pad, a long fall) eases back to it, faster than a person's car would
  if (!car.human && !car.air && car.alive && spJumpU(car.idx) < 0 && !car.spPad && !(car.ram > 0)) {
    const f = Math.hypot(car.vel.x, car.vel.y), top = F.topSpeed * C.speed * ((TUNING.fun && TUNING.fun.speed) || 1) * (typeof SKILL_SPEED !== "undefined" ? SKILL_SPEED[settings.skill] : 1) * ((car.stats && car.stats.top) || 1);
    if (f > top * 1.05) { const k = Math.max(top * 1.05, f - C.aiBleed * dt) / f; car.vel.x *= k; car.vel.y *= k; }
  }
  // launch pads: a car on a kicker ramp, pointing forwards, is boosted up to launchMin along the road, so a
  // computer car that was spun or bumped just before a gap still makes it (B35: they crawled into the First jump)
  const lm = TUNING.starport.launchMin;
  if (lm > 0 && !car.air && car.alive) {
    const kh = spGapAt(car.pos.x, car.pos.z, car.idx);
    if (kh && !kh.g.wing && kh.s <= 0 && Math.sin(car.h) * kh.g.tx + Math.cos(car.h) * kh.g.tz > 0.6) {
      const f = car.vel.x * kh.g.tx + car.vel.y * kh.g.tz;
      if (f < lm) { const add = Math.min(lm - f, 60 * dt); car.vel.x += kh.g.tx * add; car.vel.y += kh.g.tz * add; car.spBoost = true; }
    }
  }
  // ...and once over a gap, a car hit mid-flight (a missile, a punch, a ram from behind) still carries on to the far side
  if (lm > 0 && car.air && car.alive && !car.falling) {
    const kh = spGapAt(car.pos.x, car.pos.z, car.idx);
    if (kh && !kh.g.wing && kh.s > 0 && !spDeckAt(kh.g, kh.lat)) {
      const f = car.vel.x * kh.g.tx + car.vel.y * kh.g.tz;
      if (f < lm) { const add = Math.min(lm - f, 80 * dt); car.vel.x += kh.g.tx * add; car.vel.y += kh.g.tz * add; }
    }
  }
  const h = STARPORT.hauler;
  if (h && !car.air && h.v) {
    const hit = spGapAt(car.pos.x, car.pos.z, car.idx);
    if (hit && hit.s > 0 && spDeckAt(hit.g, hit.lat)) {
      car.spDeck = true;
      car.pos.x += h.gap.nx * h.v * dt; car.pos.z += h.gap.nz * h.v * dt;
    }
  }
  // boost pads: on a strip of chevrons, pointing forwards, you're pushed up to boost speed
  if (!car.air && car.alive && STARPORT.pads) {
    const k = car.idx, F2 = TUNING.feel;
    for (const pd of STARPORT.pads) {
      let d = k - pd.k0; if (d < 0) d += N;
      if (d > pd.len) continue;
      const lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z;
      if (Math.abs(lat) > ROAD_W) break;
      const fx = TAN[k].x, fz = TAN[k].z, f = car.vel.x * fx + car.vel.y * fz, want = F2.topSpeed * C.speed * (pd.full ? C.padBoost : C.padPlain);
      if (Math.sin(car.h) * fx + Math.cos(car.h) * fz > 0.5 && f < want) {
        const add = Math.min(want - f, 120 * dt); car.vel.x += fx * add; car.vel.y += fz * add;
        if (!car.spPad) { car.spPad = true; spSfx('boost.pad', car); }
      }
      // turbo flames and sparks only on the big launch strips into the halo jumps, where you really are boosted
      // (12-19: on every kicker run-in too, cars spent a fifth of the race spitting sparks: "every car has sparks
      // out the back, which looks strange"); the run-ins only bring you up to top speed
      if (pd.full && Math.sin(car.h) * fx + Math.cos(car.h) * fz > 0.5 && typeof boostKick === 'function') boostKick(car, 1.1, 1.2);
      break;
    }
    if (car.spPad && !STARPORT.pads.some(pd => { let d = car.idx - pd.k0; if (d < 0) d += N; return d <= pd.len; })) car.spPad = false;
  }
  // the berm on the warp turns pushes you back in, harder the steeper the bank where you are
  {
    const k = car.idx;
    if (!car.air && BERM[k]) {
      const lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, sl = spBermSlope(k, lat);
      if (sl > 0) { const a = TUNING.starport.bermPush * sl * dt; car.vel.x += NRM[k].x * a; car.vel.y += NRM[k].z * a; }
    }
  }
  // the halo jump (Quentin, 12-17: "throw all the cars outside of the halo and they land on another halo going
  // the other direction, cars that aren't within a certain limit of the first car get wiped out"): past the
  // launch lip a tractor line carries every car across space at sling speed; you can drift side to side.
  {
    const u = spJumpU(car.idx);
    if (u >= 0 && car.alive && !car.falling) {
      if (!car.spSling) {
        car.spSling = true;
        { const k = car.idx; car.spLane = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z; } // the line keeps each car in the lane it came in on
        // the first car in (or the race leader) starts the clock; anyone launching more than jumpCut seconds later is lost
        const J = spJumpAt(car.idx).j;
        let lead = null; for (const o of activeCars()) if (o.alive && !o.falling && (!lead || o.prog > lead.prog)) lead = o;
        if (lead === car || J.leadT == null || sp.t - J.leadT > 25) { J.leadT = sp.t; spSfx('halo.sling', car); }
        else if (C.jumpCut > 0 && sp.t - J.leadT > C.jumpCut) { sp.cut.push(car); spSfx('space.fall', car); knockOut(car, 'was left behind in space'); }
        else spSfx('halo.sling', car);
      }
      if (car.alive) {
        const k = car.idx, tx = TAN[k].x, tz = TAN[k].z, nx = NRM[k].x, nz = NRM[k].z;
        let f = car.vel.x * tx + car.vel.y * tz, l = car.vel.x * nx + car.vel.y * nz;
        const want = u < 0.7 ? C.slingSpeed : C.slingSpeed + (C.slingLand - C.slingSpeed) * (u - 0.7) / 0.3;
        f += Math.max(-40 * dt, Math.min(60 * dt, want - f));
        const lat = (car.pos.x - P[k].x) * nx + (car.pos.z - P[k].z) * nz, lim = ROAD_W - 1;
        // held in its lane, well inside the edge (12-22: round the bend every car slid to the outside and rode the
        // edge, all of them in one spot, bumping, and left the line there, flying on past the edge of the landing:
        // three cars came round level and two died). Lanes ease in towards the middle for the landing.
        const band = TUNING.starport.slingLane * (u < 0.75 ? 1 : 1 - 0.5 * (u - 0.75) / 0.25), lane = Math.max(-band, Math.min(band, car.spLane || 0));
        l = Math.max(-8, Math.min(8, (lane - lat) * 4));
        if (Math.abs(lat) > lim) { const d = Math.sign(lat) * lim - lat; car.pos.x += nx * d; car.pos.z += nz * d; if (l * lat > 0) l = 0; }
        car.vel.x = tx * f + nx * l; car.vel.y = tz * f + nz * l;
        let dh = Math.atan2(tx, tz) - car.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); car.h += dh * Math.min(1, 6 * dt);
      }
    } else if (u < 0 && car.spSling) { car.spSling = false; car.spLandT = sp.t; }
  }
  // a take-off never flies further than about maxFlight metres: with Track fun's Speed and Jumps both high a
  // kicker threw cars 160 m, past the landing and off the narrow wing beyond (12-18)
  // on the tractor line the car rides the line's own smooth arc: never a crest that throws it up and a drop back
  // onto the invisible road (Quentin, 12-18: "a small mini jump in the air... it grounds us and kicks us back up";
  // at sling speed 140 the arc's top was sharper than gravity could follow)
  if (spJumpU(car.idx) >= 0 && car.alive && !car.falling) {
    const g0 = groundYAt(car.pos.x, car.pos.z, car.idx), g1 = groundYAt(car.pos.x + car.vel.x * 0.02, car.pos.z + car.vel.y * 0.02, car.idx);
    car.y = 0; car.vy = (g1 - g0) / 0.02; car.air = false; car.load = 1; car.gyTick = g0;
  }
  if (!wasAir && car.air && car.alive && spJumpU(car.idx) < 0 && C.maxFlight > 0) {
    const g = C.gravity / Math.max(0.1, Math.min(2, fj)), v = Math.hypot(car.vel.x, car.vel.y);
    if (v > 1) car.vy = Math.min(car.vy || 0, g * C.maxFlight / (2 * v));
  }
  // jump sounds only for real flights: a launch that leaves the road properly, a landing after a proper time up
  // (12-19: tiny hops at speed fired 73 landing sounds in 40 s and the sound broke up)
  if (car.air) car.spAirT = (car.spAirT || 0) + dt;
  if (car.air && car.alive && !car.spLaunched && (car.y || 0) > 0.6 && (car.vy || 0) > 2) { car.spLaunched = true; spSfx('jump.launch', car); }
  if (!car.air) { if (wasAir && car.alive && car.spLaunched && (car.spAirT || 0) > 0.35) spSfx('jump.land', car); car.spAirT = 0; car.spLaunched = false; }
};
// riding the hauler's deck out over space is allowed (until it carries you clear of the road)
const spBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (spOn() && car.spDeck) return;
  if (spOn() && !car.falling && spJumpU(car.idx) >= 0) return; // on the tractor line: no edges to fall off
  if (spOn() && !car.falling && spRoll(car.idx)) { // in the corkscrew the glass is a wall: slide along it
    const k = car.idx, lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, lim = ROAD_W + SH[k] - 1;
    if (Math.abs(lat) > lim) {
      const d = Math.sign(lat) * lim - lat; car.pos.x += NRM[k].x * d; car.pos.z += NRM[k].z * d;
      const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z; if (vn * lat > 0) { car.vel.x -= NRM[k].x * vn * 1.3; car.vel.y -= NRM[k].z * vn * 1.3; }
    }
    return;
  }
  // the berm's top edge is a wall: slide along it, never over it
  if (spOn() && BERM[car.idx] > 0.3) {
    const k = car.idx, lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, wall = -(ROAD_W + SH[k] - 0.3);
    if (lat < wall) {
      car.pos.x += NRM[k].x * (wall - lat); car.pos.z += NRM[k].z * (wall - lat);
      const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z;
      if (vn < 0) { car.vel.x -= NRM[k].x * vn * 1.2; car.vel.y -= NRM[k].z * vn * 1.2; }
    }
  }
  // in the air the road's edge is a soft rail: a car thrown up by a weapon, a boost or a jump drifts back over
  // the road instead of dying the moment it passes the edge metres up (Quentin, 12-18: "constantly getting blown
  // up as you go over them"). On the ground the edge still knocks you off.
  if (spOn() && car.air && !car.falling && car.alive && C_AIR_RAIL()) {
    const k = car.idx, lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, lim = ROAD_W + SH[k] - 0.5;
    if (Math.abs(lat) > lim) {
      const d = Math.sign(lat) * lim - lat; car.pos.x += NRM[k].x * d; car.pos.z += NRM[k].z * d;
      const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z; if (vn * lat > 0) { car.vel.x -= NRM[k].x * vn * 1.3; car.vel.y -= NRM[k].z * vn * 1.3; }
    }
  }
  const was = car.falling;
  spBaseEdgeCheck(car, dt);
  if (spOn() && car.falling && !was) { const f = car.idx / N, sec = (curTrack.sections || []).find(x => f >= x.from && f < x.to); sp.lost.push({ edge: sec ? sec.name : '?', air: !!car.air, speed: +Math.hypot(car.vel.x, car.vel.y).toFixed(1) }); }
};
// the ring arcs up kilometres overhead, so this track draws much further than the rest (set in its kit);
// every other track goes back to the normal view distance
const spBaseBuildTrack = buildTrack;
buildTrack = function (id) {
  spBaseBuildTrack(id);
  if (!spOn()) { camera.far = 1000; camera.updateProjectionMatrix(); BEND.on.value = 0; }
};
// ----- round starts and knock-outs (Quentin, 12-17: cars sometimes drop from the sky at the start, knocked-out
// cars hang in the air, and sometimes a car never appears) -----
// 1) Placing a car on the grid moved it without telling the physics, so a small height difference between where
//    it was and the grid read as the road shooting upwards at 60 m/s: in this low gravity it flew 100 m up (and
//    off screen, so it was out before the race began). Every placed car now counts as a fresh landing. (This
//    wrap covers every track: the same glitch is there, just smaller in normal gravity.)
function spSettle(c) { c.gyTick = null; c.air = false; c.load = 1; c.pitch = 0; c.vy = 0; c.y = 0; c.spDeck = false; }
const spBasePlaceCars = placeCars;
placeCars = function (atIdx) { spBasePlaceCars(atIdx); for (const c of cars) spSettle(c); };
// 4) Lap races: nobody respawns while the pack is in a halo jump or still in the air after one (Quentin, 12-18:
//    "you respawn on the other side and it completely ruins the effect"); they reappear once everyone has landed
function spJumpBusy() {
  for (const o of activeCars()) if (o.alive && !o.falling && (spJumpU(o.idx) >= 0 || (o.spLandT != null && sp.t - o.spLandT < 1.5 && sp.t >= o.spLandT))) return true;
  return spJumpU(nearestOnTrack(camTarget.x, camTarget.z).i) >= 0; // or the camera is still over the jump
}
if (typeof finishRespawn === 'function') { const base = finishRespawn; finishRespawn = function (car) {
  if (spOn() && state === 'race' && spJumpBusy()) { car.respawnT = 0.25; return; }
  base(car); spSettle(car);
  // back at the speed of the race, not 12 m/s: a car rejoining behind a pack doing 60 m/s fell straight out of
  // the picture again (Quentin, 12-19: "you're just constantly getting blown up"); and two seconds to settle in
  if (spOn()) {
    let lead = null; for (const o of activeCars()) if (o !== car && o.alive && !o.falling && (!lead || o.prog > lead.prog)) lead = o;
    const k = car.idx, v = lead ? Math.max(12, Math.min(Math.hypot(lead.vel.x, lead.vel.y), TUNING.feel.topSpeed * TUNING.starport.speed * ((TUNING.fun && TUNING.fun.speed) || 1)) * 0.95) : 12;
    car.vel.set(TAN[k].x * v, TAN[k].z * v); car.off = -2;
  }
}; }
// 2) A round starts where the last winner was, which can be on a kicker, over a gap or round a warp turn here:
//    move the grid back to the nearest flat stretch of road before it
function spSafeStart(k) {
  const bad = j => {
    j = ((j % N) + N) % N;
    if (BERM[j] > 0) return true;
    if (spRoll(j)) return true; // not in the corkscrew
    for (const sh of STARPORT.ships) { let d = j - sh.k0; if (d < -N / 2) d += N; if (d > N / 2) d -= N; if (d * SPACING > -25 && d * SPACING < sh.ramp + sh.len + 50) return true; } // not on a ship
    for (const g of STARPORT.wings) { let d = j - g.k0; if (d < -N / 2) d += N; if (d > N / 2) d -= N; if (d * SPACING > -25 && d * SPACING < g.len + 30) return true; } // not on a wing
    for (const J of STARPORT.jumps || []) { let d = j - J.k0; if (d < 0) d += N; if (d <= J.len + Math.round(40 / SPACING)) return true; } // not in a halo jump or its landing
    for (const pd of STARPORT.pads || []) { let d = j - pd.k0; if (d < 0) d += N; if (d <= pd.len + Math.round(30 / SPACING)) return true; } // never on a boost pad (or just past one)
    for (const g of STARPORT.gaps) { let d = j - g.k0; if (d < -N / 2) d += N; if (d > N / 2) d -= N; if (d * SPACING > -STARPORT.kick - 25 && d * SPACING < g.len + 40) return true; }
    return false;
  };
  const span = Math.round(20 / SPACING); // the grid's two rows reach back about 7 m, plus room in front
  for (let back = 0; back < N; back++) { const j = k - back; let ok = true; for (let o = -span; o <= span && ok; o++) if (bad(j + o)) ok = false; if (ok) return ((j % N) + N) % N; }
  return k;
}
// computer cars line up on a wing crossing and follow its middle (left alone they wander across the road)
const spBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  if (spOn()) for (const sh of STARPORT.ships) { // up the middle of a ship's ramp and along its deck
    const [s, lat] = spLocal(sh, car.pos.x, car.pos.z);
    if (s < -45 || s > sh.ramp + sh.len || Math.abs(lat) > 20) continue;
    const t = Math.max(0, s) + 14; return { x: sh.x + sh.tx * t, y: 0, z: sh.z + sh.tz * t };
  }
  if (spOn()) for (const g of STARPORT.wings) {
    const [s, lat] = spLocal(g, car.pos.x, car.pos.z);
    if (s < -50 || s > g.len || Math.abs(lat) > 20) continue;
    const t = Math.min(g.len + 8, Math.max(0, s) + 12), m = t <= g.len ? spWingHalf(g, t)[0] : 0;
    return { x: g.x + g.tx * t + g.nx * m, y: 0, z: g.z + g.tz * t + g.nz * m };
  }
  return spBaseAiTarget(car);
};
// a car coming back mid-jump would have no road under it: it rejoins on the landing deck instead
const spBaseRespawnPoint = respawnPoint;
respawnPoint = function () {
  const k = spBaseRespawnPoint();
  const jh = spOn() ? spJumpAt(k) : null; if (jh) return (jh.j.k0 + jh.j.len + Math.round(30 / SPACING)) % N;
  if (spOn()) for (const sh of STARPORT.ships) { let d = k - sh.k0; if (d < 0) d += N; if (d * SPACING < sh.ramp + sh.len + 10) return (sh.kHole1 + Math.round(40 / SPACING)) % N; } // not on a ship's hull
  if (spOn()) for (const g of STARPORT.wings) { let d = k - g.k0; if (d < 0) d += N; if (d * SPACING < g.len + 5) return (g.kEnd + Math.round(15 / SPACING)) % N; } // not on a wing either
  return k;
};
const spBaseNewRound = newRound;
newRound = function (atIdx) { spBaseNewRound(spOn() ? spSafeStart(atIdx) : atIdx); };
// 3) A car knocked out on the road (off the picture, not falling) stayed where it was, frozen, even in mid-air
//    over a jump: on this track it pops in a burst of light and is gone
const spBaseKnockOut = knockOut;
knockOut = function (car, why) {
  const was = car.alive;
  if (spOn() && was) { const f = car.idx / N, sec = (curTrack.sections || []).find(q => f >= q.from && f < q.to); sp.kos.push({ who: car.idx0 != null ? car.idx0 : cars.indexOf(car), why, at: sec ? sec.name : '?', k: car.idx, air: !!car.air, sling: spJumpU(car.idx) >= 0, t: +sp.t.toFixed(1) }); if (sp.kos.length > 60) sp.kos.shift(); } // for tests and probes
  spBaseKnockOut(car, why);
  if (spOn() && was && !car.alive && !car.falling && !car.lost && car.mesh.group.visible) {
    const y = (car.gy || 0) + (car.y || 0);
    burst(car.pos.x, y + 1, car.pos.z, car.color.hex, 26, 12, 10, 1); burst(car.pos.x, y + 1, car.pos.z, 0xffffff, 14, 8, 8, 0.7);
    car.mesh.group.visible = car.mesh.shadow.visible = car.mesh.ring.visible = false;
  }
};
// for the camera lane: the gaps (where cars fly) and where the hauler is. null off this track.
function starportJumps() {
  if (!spOn()) return null;
  const h = STARPORT.hauler;
  return { gaps: STARPORT.gaps.map(g => ({ name: g.name, k: g.k0, x: g.x, z: g.z, len: g.len })), hauler: h ? { x: h.g.position.x, z: h.g.position.z, crossing: Math.abs(h.u) < h.half + ROAD_W + SHOULDER } : null };
}
window.__sp = { sp, jumps: starportJumps, bermY: spBermY, newRound: k => newRound(k), safeStart: k => spSafeStart(k), jumpU: k => spJumpU(k), rollAt: (x, z) => spRollAt(x, z), bend: BEND };

// ----- the sweep (Quentin, 12-18): round each big U-bend jump the cars are on autopilot (the tractor line drives,
// weapons are off) and the camera leaves the chase for one big wide shot: from inside the bend, out past the
// sweeping pack to the halo's edge and a big ship cruising alongside out in space. (An agreed exception to
// the chase-only camera; TUNING.starport.sweepCam 0 turns it off.)
Object.assign(TUNING.starport, {
  sweepCam: 1,      // 1 = the wide shot round the U-bend jumps, 0 = plain chase all the way
  sweepIn: 1.4,     // how fast the shot blends in and out (per second)
  sweepR: 42,       // the camera circles the pack this far out, m (Quentin, 12-18: swing right round, a full view)
  sweepTurns: 1,    // ...this many times round over the whole bend
  sweepUp: 14,      // ...this high above the pack, m
  sweepFov: 64,
  sweepShip: 1,     // 1 = a big freighter cruises alongside out in space during the shot
});
Object.assign(TUNING_RANGES.starport, {
  sweepCam: [0, 1, 1, 'Starport: U-bend wide shot'], sweepIn: [0.3, 5, 0.1, 'Starport: wide shot blend speed'],
  sweepR: [10, 200, 2, 'Starport: wide shot circle size (m)'], sweepTurns: [0, 3, 0.25, 'Starport: wide shot turns round the pack'],
  sweepUp: [0, 120, 2, 'Starport: wide shot height (m)'],
  sweepFov: [35, 90, 1, 'Starport: wide shot lens'], sweepShip: [0, 1, 1, 'Starport: ship alongside in the wide shot'],
});
const SW = { w: 0, get ship() { return STARPORT.sweepShip; }, pos: new T.Vector3(), look: new T.Vector3(), want: new T.Vector3(), aim: new T.Vector3(), dir: new T.Vector3(), q: null, endT: 0 };
// is the pack in a U-bend jump? -> { J, cx, cz, a } (the bend's centre, the pack's angle round it)
function spSweepAt() {
  if (!spOn() || !STARPORT.jumps || state !== 'race') return null;
  const alive = activeCars().filter(c => c.alive && !c.falling);
  for (const J of STARPORT.jumps) {
    const inJ = alive.filter(c => { let d = c.idx - J.k0; if (d < 0) d += N; return d <= J.len; });
    if (!inJ.length) continue;
    const a0 = P[J.k0], a1 = P[(J.k0 + J.len) % N], cx = (a0.x + a1.x) / 2, cz = (a0.z + a1.z) / 2;
    let sx = 0, sz = 0, sy = 0, su = 0; for (const c of inJ) { let d = c.idx - J.k0; if (d < 0) d += N; sx += c.pos.x; sz += c.pos.z; sy += (c.gy || 0) + (c.y || 0); su += d / J.len; }
    return { J, cx, cz, x: sx / inJ.length, z: sz / inJ.length, y: sy / inJ.length, u: su / inJ.length };
  }
  return null;
}
function spSweepCam(dt) {
  const C = TUNING.starport, q = C.sweepCam > 0 ? spSweepAt() : null;
  if (q) { SW.q = q; SW.endT = 0.8; } else if (SW.endT > 0) SW.endT -= dt; // hold a moment after the last car lands
  const on = !!q || (SW.endT > 0 && SW.q);
  SW.w = Math.max(0, Math.min(1, SW.w + (on ? 1 : -1) * dt * C.sweepIn));
  const sh = SW.ship;
  if (SW.w <= 0 || !SW.q) { if (sh) sh.g.visible = false; SW.q = SW.w > 0 ? SW.q : null; SW.u = 0; SW.focus = null; return; }
  // the camera circles the leading car (followed exactly: smoothing a target doing 80 m/s left it trailing)
  // (one car for the whole shot: switching to whoever leads now made the camera jump when two cars swapped places)
  let lead = SW.focus && SW.focus.alive && !SW.focus.falling ? SW.focus : null;
  if (!lead) for (const c of activeCars()) if (c.alive && !c.falling && (!lead || c.prog > lead.prog)) lead = c;
  SW.focus = lead;
  if (!lead) { SW.w = 0; return; }
  const Q = SW.q, Fx = lead.pos.x, Fz = lead.pos.z, Fy = (lead.gy || 0) + (lead.y || 0);
  const rx = Fx - Q.cx, rz = Fz - Q.cz, rl = Math.hypot(rx, rz) || 1, ux = rx / rl, uz = rz / rl;
  const kq = lead.idx, tx = TAN[kq].x, tz = TAN[kq].z;
  // circle the pack: starting behind it (where the chase camera is), all the way round, and back behind it as it lands
  if (q) SW.u = Math.max(SW.u || 0, Math.min(1, Q.u)); else if (!on) SW.u = 0;
  const uu = q ? SW.u : 1, sm = uu * uu * (3 - 2 * uu), th = Math.atan2(-tz, -tx) + Math.PI * 2 * C.sweepTurns * sm;
  SW.want.set(Math.cos(th) * C.sweepR, C.sweepUp, Math.sin(th) * C.sweepR);
  if (SW.cut || SW.off == null) { SW.off = SW.want.clone(); SW.cut = false; }
  SW.off.lerp(SW.want, Math.min(1, dt * 4));
  SW.pos.set(Fx + SW.off.x, Fy + SW.off.y, Fz + SW.off.z);
  SW.look.set(Fx + tx * 6, Fy + 1.5, Fz + tz * 6);
  const e = SW.w * SW.w * (3 - 2 * SW.w);
  camera.getWorldDirection(SW.dir);
  const look = camera.position.clone().addScaledVector(SW.dir, Math.max(10, camera.position.distanceTo(camTarget))).lerp(SW.look, e);
  camera.position.lerp(SW.pos, e); camera.lookAt(look);
  const fov = camera.fov + (C.sweepFov - camera.fov) * e;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  // a big freighter cruises alongside out in space, keeping pace with the pack
  if (sh) {
    sh.g.visible = C.sweepShip > 0;
    const d = 420, sx = Fx + ux * d + tx * 60, sz = Fz + uz * d + tz * 60;
    sh.g.position.set(sx, Fy + 50 + Math.sin(sp.t * 0.5) * 3, sz); sh.g.rotation.set(0, Math.atan2(-tz, tx), 0);
  }
  // everyone is in this shot: nobody is knocked out as off screen while it's up
  if (e > 0.3 && !(typeof netClient !== 'undefined' && netClient)) for (const c of cars) if (c.alive) c.off = Math.min(c.off || 0, -0.1);
}
// The corkscrew with the plain chase camera (Quentin, 12-18: chase cam all race; the tunnel cam glitched): while
// cars are in it the chase camera is drawn in towards the tube's axis, so it looks down the tube at them and never
// sits outside the twisting deck (above the tube, the deck rolled over the top hid the cars) or through it
const TB = { w: 0, off: new T.Vector3(), look: new T.Vector3(), dir: new T.Vector3() };
function spTubeCam(dt) {
  const t = STARPORT.tube; if (!t || (TUNING.camera && TUNING.camera.tubeCam > 0)) { TB.w = 0; return; }
  const near = k => { let d = k - t.k0; if (d < -N / 2) d += N; if (d > N / 2) d -= N; return d >= -40 / SPACING && d <= t.len + 25 / SPACING; };
  const alive = activeCars().filter(c => c.alive && !c.falling), any = alive.some(c => near(c.idx));
  TB.w = Math.max(0, Math.min(1, TB.w + (any ? 1 : -1) * dt * 2.5));
  if (TB.w <= 0 || !alive.length) { TB.off.set(0, 0, 0); return; }
  const e = TB.w * TB.w * (3 - 2 * TB.w), cp = camera.position;
  // where the chase camera was looking, and the cars where they're drawn (rolled round the tube)
  camera.getWorldDirection(TB.dir);
  const look0 = cp.clone().addScaledVector(TB.dir, Math.max(10, cp.distanceTo(camTarget)));
  let n = 0; TB.look.set(0, 0, 0);
  for (const c of alive) if (near(c.idx)) { TB.look.add(c.mesh.group.position); n++; }
  if (n) TB.look.multiplyScalar(1 / n); else TB.look.copy(look0);
  // (eased against the chase camera's own aim: as each car came out of the tube the middle of the rest jumped, and the picture snapped round up to 25 degrees in one frame)
  TB.off.lerp(TB.look.sub(camTarget), 1 - Math.exp(-4 * dt)); TB.look.copy(camTarget).add(TB.off);
  // the camera's own spot, pulled towards the axis: never more than 6 m off it, level with it
  const kc = nearestOnTrack(cp.x, cp.z).i, R = STARPORT.tubeR, ay = P[kc].y + R;
  const lat = (cp.x - P[kc].x) * NRM[kc].x + (cp.z - P[kc].z) * NRM[kc].z;
  let dy = cp.y - ay, dl = lat; const r = Math.hypot(dy, dl), lim = 6;
  if (r > lim) { dy *= lim / r; dl *= lim / r; }
  const wx = cp.x - NRM[kc].x * (lat - dl), wz = cp.z - NRM[kc].z * (lat - dl), wy = ay + dy;
  cp.set(cp.x + (wx - cp.x) * e, cp.y + (wy - cp.y) * e, cp.z + (wz - cp.z) * e);
  // never at something under or behind the camera (a last car still on its way in pulled the aim down between the wheels and the picture flipped)
  const fw = (TB.look.x - cp.x) * TAN[kc].x + (TB.look.z - cp.z) * TAN[kc].z; if (fw < 22) { TB.look.x += TAN[kc].x * (22 - fw); TB.look.z += TAN[kc].z * (22 - fw); }
  camera.lookAt(look0.lerp(TB.look, e)); camera.updateMatrixWorld();
  // the view is pulled in tight down the tube: nobody near it is knocked out as off screen meanwhile
  if (e > 0.3 && !(typeof netClient !== 'undefined' && netClient)) for (const c of alive) if (near(c.idx) || c.prog < Math.max(...alive.map(o => o.prog))) c.off = Math.min(c.off || 0, -0.001);
}
const spBaseUpdateCamera = updateCamera;
updateCamera = function (dt) { spBaseUpdateCamera(dt); if (spOn()) spTubeCam(dt); if (spOn()) spSweepCam(dt); else if (SW.w) { SW.w = 0; SW.q = null; } };
window.__sp.sweep = SW; window.__sp.bend = BEND; // (the bend: for tools/camera-audit.mjs)

// On the tractor line cars don't bump (Quentin, 12-19: two cars that bumped just before the U-turn kept bumping
// all the way round it, the line holding them together: the bump sound, sparks and rumble juddered through the
// whole shot). They're eased apart sideways instead, quietly.
const spBaseCollide = collide;
collide = function () {
  if (!spOn()) return spBaseCollide();
  const held = [];
  for (const c of cars) if (c.active && c.alive && !c.falling && spJumpU(c.idx) >= 0 && !(c.ghostT > 0)) { held.push([c, c.ghostT]); c.ghostT = 1e-9; }
  try { spBaseCollide(); } finally { for (const [c, g] of held) c.ghostT = g; }
  for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) {
    const A = held[i][0], B = held[j][0], dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, d = Math.hypot(dx, dz);
    if (d >= 3.5) continue;
    const k = A.idx, nx = NRM[k].x, nz = NRM[k].z, side = (dx * nx + dz * nz) >= 0 ? 1 : -1, push = Math.min(0.08, (3.5 - d) * 0.05);
    A.pos.x -= nx * side * push; A.pos.z -= nz * side * push; B.pos.x += nx * side * push; B.pos.z += nz * side * push;
  }
};
