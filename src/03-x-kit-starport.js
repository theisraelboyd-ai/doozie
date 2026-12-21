// ---------- Theme kit: Starport Loop ----------
// An elliptical causeway on the inner face of a giant spinning ring habitat (an original take on the
// ring worlds of space films and novels): fields, lakes and towns below, the ring curving up into the
// sky ahead and behind, its rim walls either side, space beyond. The road rides the ring's curve and
// rolling hills (heights from the track's height() in 03-a-tracks-data.js), broken by gaps. Before every
// gap a kicker ramp throws you over it; miss and you fall off the halo. Ships cross the track (they move
// in src/28-starport.js; they are built here so they belong to the track and go when it is rebuilt).
//   Ground under the road comes from the road itself plus starportGround below:
//   the kicker ramps, the empty gaps (the ground falls away steeply, so cars fly), and the cargo
//   hauler's deck when it is sailing through its gap.
const STARPORT = {
  lip: 1.8,        // kicker ramp height at the lip, metres
  kick: 10,        // kicker ramp length, metres
  gaps: [],        // { name, k0 (sample at the lip), x, z (lip centre), tx, tz, nx, nz, len }
  wings: [],       // narrow wing crossings: the same shape as a gap plus wing: true, off (how far the wing's middle swings across)
  wingMin: 3.4,    // half width of a wing at its narrowest, metres (the road's is 8)
  ships: [],       // docked ships to drive over: { name, k0 (foot of the ramp), x, z, tx, tz, nx, nz, len (hull over space), H, ramp, half }
  shipRamp: 34,    // length of the ramp up a ship's nose, metres
  shipHalf: 6,     // half width of a ship's deck, metres
  tube: null,      // the anti-gravity corkscrew: { k0, len } (the road twists one full turn round a glass tube)
  tubeR: 9,        // how far above the road the corkscrew's axis runs, metres
  hauler: null,    // { g (group), gap, u (lateral offset of its middle from the road), half (half length), v (m/s), on }
  shuttles: [],    // { g, trail, x, z, vx, vz, live }
  shuttleAt: null, // where the shuttle swarm crosses: { k, x, z, nx, nz, tx, tz }
  mother: null,    // { g, bay, home: {x, z}, y }
  beacons: [],     // flashing posts at the gap lips: { m, gap }
  warn: [],        // amber hauler warning lights: { m }
  swarmWarn: [],   // shuttle lane warning lights: { m }
  stars: null, planet: null, ring: null, rocks: [], floorY: null,
};
// local coordinates of a point relative to a gap's lip: s metres along the road (+ = past the lip), lat metres to the left
function spLocal(g, x, z) { const dx = x - g.x, dz = z - g.z; return [dx * g.tx + dz * g.tz, dx * g.nx + dz * g.nz]; }
// is the cargo hauler's deck under (lat) in gap g? (its middle sits u metres across the road)
// (or, given how far along it is, on a starship wing that bridges a wing crossing)
function spWingHalf(g, s) { const u = Math.max(0, Math.min(1, s / g.len)), b = Math.sin(Math.PI * u); return [g.off * b, ROAD_W - 0.5 - (ROAD_W - 0.5 - STARPORT.wingMin) * b]; } // [middle, half width]
// the corkscrew: how far round (radians) the road has rolled at sample k (0 outside it), and where a point
// lat metres left of the road's middle and y up from it really is once rolled: [lat, y]
function spRoll(k) {
  const t = STARPORT.tube; if (!t) return 0;
  let d = k - t.k0; if (d < 0) d += N; if (d > t.len) return 0;
  const u = d / t.len; return Math.PI * 2 * u * u * (3 - 2 * u);
}
// the same, smooth: from a world position (the straight tube's own distance along, not the nearest sample,
// which steps 12 degrees at a time and made cars and the camera judder round it)
function spRollAt(x, z) {
  const t = STARPORT.tube; if (!t) return 0;
  const a = P[t.k0], d = (x - a.x) * TAN[t.k0].x + (z - a.z) * TAN[t.k0].z, L = t.len * SPACING;
  if (d <= 0 || d >= L || Math.abs((x - a.x) * NRM[t.k0].x + (z - a.z) * NRM[t.k0].z) > 25) return 0;
  const u = d / L; return Math.PI * 2 * u * u * (3 - 2 * u);
}
function spRolled(th, lat, y) { const r = STARPORT.tubeR, c = Math.cos(th), sn = Math.sin(th); return [lat * c - (y - r) * sn, lat * sn + (y - r) * c + r]; }
// a docked ship near (x, z): { sh, s (metres from the foot of its ramp), lat } while you're over its ramp, hull or tail drop
function spShipAt(x, z, k) {
  for (const sh of STARPORT.ships) {
    let dk = Math.abs(k - sh.k0); if (dk > N / 2) dk = N - dk;
    if (dk * SPACING > sh.ramp + sh.len + 40) continue;
    const [s, lat] = spLocal(sh, x, z);
    if (s <= 0 || s > sh.ramp + sh.len + sh.H / 4 || Math.abs(lat) > ROAD_W + SHOULDER + 1.5) continue;
    return { sh, s, lat };
  }
  return null;
}
// ground on a ship: up the ramp, along the deck (open space either side of it), then a smooth drop off the tail
// How fast the ground falls away past a lip, a ship's tail or a deck edge, in metres per metre. The physics
// reads a ground change of over 2 m in one tick (120 a second) as a teleport and drops the car onto the new
// ground with no upward speed, so a fall of 5 m/m ate every car at 58 m/s (Track fun Speed 1.5, 12-18).
// 2 m/m keeps the jumps flying up to ~110 m/s.
const SP_FALL = 2;
function spShipGround(hit, base) {
  const { sh, s, lat } = hit, out = Math.abs(lat) - sh.half, top = base + sh.H;
  if (s < sh.ramp) return base + sh.H * Math.sin(s / sh.ramp * Math.PI / 2);  // the nose ramp: curves up and levels out onto the deck (no launch off its top)
  if (s <= sh.ramp + sh.len) return out <= 0 ? top : top + Math.max(-sh.H - 6, -5 * out); // off the side: down into space (sideways speeds are low, so this can stay steep)
  return Math.max(base, top - SP_FALL * (s - sh.ramp - sh.len));                    // off the tail: back down to the road
}
function spDeckAt(g, lat, s) {
  if (g.wing) { if (s == null) return false; const [m, w] = spWingHalf(g, s); return Math.abs(lat - m) < w; }
  const h = STARPORT.hauler;
  return !!(h && h.on && h.gap === g && Math.abs(lat - h.u) < h.half);
}
// which gap (if any) a point is over: { g, s, lat } with s from -kick (ramp start) to len (far edge)
function spGapAt(x, z, k) {
  for (const g of STARPORT.gaps) {
    let dk = Math.abs(k - g.k0); if (dk > N / 2) dk = N - dk;
    if (dk * SPACING > g.len + STARPORT.kick + 30) continue;
    const [s, lat] = spLocal(g, x, z);
    if (s < -STARPORT.kick || s > g.len) continue;
    // over the road, or out on the hauler's deck beyond it (it can carry you off the side)
    if (Math.abs(lat) < ROAD_W + SHOULDER + 1.5 || (s > 0 && spDeckAt(g, lat))) return { g, s, lat };
  }
  for (const g of STARPORT.wings) {
    let dk = Math.abs(k - g.k0); if (dk > N / 2) dk = N - dk;
    if (dk * SPACING > g.len + 30) continue;
    const [s, lat] = spLocal(g, x, z);
    if (s <= 0 || s > g.len || Math.abs(lat) > ROAD_W + SHOULDER + 1.5) continue;
    return { g, s, lat };
  }
  return null;
}
// the road's own height at (x, z) near sample k (what groundYAt gives without this track's hook)
// the road's height: a smooth curve through the samples (Catmull-Rom), not straight lines between them. The
// kinks between straight pieces, every 4.65 m, threw fast cars into tiny hops (Quentin, 12-19 on the K16 with
// Track fun Speed up: "the jumps are very erratic" and the landing sounds rattled, 73 landings in 40 s)
function spRoadY(x, z, k) {
  k = ((Math.round(k) % N) + N) % N;
  const p = P[k], t = TAN[k];
  let s = ((x - p.x) * t.x + (z - p.z) * t.z) / SPACING, k0 = k;
  while (s < 0) { s += 1; k0--; } while (s >= 1) { s -= 1; k0++; }
  const y = j => P[((j % N) + N) % N].y, a = y(k0 - 1), b = y(k0), c = y(k0 + 1), d = y(k0 + 2), u = s;
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
// Berms on the warp turns (Quentin, 12-17: "some really strong berms on that section"): the outside of the
// road curls up into a banked wall, so you can ride round the turn flat out. BERM[k] is 0..1 along the lap
// (faded in and out at each end of a warp turn); the bank starts bermFrom metres out from the middle of
// the road and reaches TUNING.starport.berm metres high at the outer edge.
const BERM = [], BERM_FROM = 3;
function spBermY(k, lat) {
  const b = BERM[k] || 0; if (!b || lat > -BERM_FROM) return 0;
  const edge = ROAD_W + SH[k], u = Math.min(1, (-lat - BERM_FROM) / (edge - BERM_FROM));
  return TUNING.starport.berm * b * u * u;
}
// how steep the berm is at a point: rise per metre outwards (0 off it)
function spBermSlope(k, lat) {
  const b = BERM[k] || 0; if (!b || lat > -BERM_FROM) return 0;
  const edge = ROAD_W + SH[k], u = Math.min(1, (-lat - BERM_FROM) / (edge - BERM_FROM));
  return 2 * TUNING.starport.berm * b * u / (edge - BERM_FROM);
}
function starportGround(x, z, k) {
  const sh = spShipAt(x, z, k);
  if (sh) return spShipGround(sh, spRoadY(x, z, k));
  const hit = spGapAt(x, z, k);
  if (!hit) {
    const kk = ((Math.round(k) % N) + N) % N;
    if (!BERM[kk]) return spRoadY(x, z, kk); // (the smooth road, everywhere on this track)
    const lat = (x - P[kk].x) * NRM[kk].x + (z - P[kk].z) * NRM[kk].z, b = spBermY(kk, lat);
    return spRoadY(x, z, kk) + b;
  }
  const { g, s, lat } = hit, L = STARPORT.lip, base = spRoadY(x, z, k);
  if (g.wing) { // off the wing's edge the ground falls away fast (smoothly: never a step) and comes back at the far end
    const [m, w] = spWingHalf(g, s), out = Math.abs(lat - m) - w;
    return out <= 0 ? base : base + Math.max(-6, -SP_FALL * out, -SP_FALL * (g.len - s));
  }
  if (s <= 0) return base + L * (s + STARPORT.kick) / STARPORT.kick; // up the kicker
  if (spDeckAt(g, lat)) return base;                                  // on the hauler's deck, flush with the road
  // nothing there: the ground falls away steeply from the lip and climbs back to the far edge, so cars
  // fly the gap (a smooth fall, never a step, so the physics never mistakes it for a teleport)
  // (only 6 m deep: a car is lost once it drops 1 m below the road, and the off-screen check looks at the ground under a car)
  // beside the hauler's deck the ground slopes away from its edge too, never a sheer step: the deck slides
  // sideways under cars at 22 m/s, and a sheer edge read as a 6 m teleport, dropping a car through the gap
  // (12-18: three computer cars lost at once as the hauler came across under them)
  const h = STARPORT.hauler, edge = h && h.on && h.gap === g ? -SP_FALL * Math.max(0, Math.abs(lat - h.u) - h.half) : -99;
  return base + Math.max(-6, L - SP_FALL * s, -SP_FALL * (g.len - s), edge);
}

// the world the halo orbits: its surface is worked out per pixel on the GPU from 3D noise (sharp at any size,
// no seam, nothing to paint at load): oceans, coasts, land, mountains, ice caps, clouds and night-side city lights
const SP_WORLD_FRAG = `
  uniform vec3 uSun; uniform float uT; varying vec3 vP; varying vec3 vN; varying vec3 vVN; varying vec3 vV;
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p, int o) { float a = 0.0, s = 0.5; for (int i = 0; i < 7; i++) { if (i >= o) break; a += vn(p) * s; p = p * 2.03 + 1.7; s *= 0.5; } return a; }
  void main() {
    vec3 p = normalize(vP), n = normalize(vN);
    float e = fbm(p * 2.2 + 7.0, 7), m = fbm(p * 3.7 + 40.0, 4);
    float cl = fbm(p * vec3(2.4, 3.4, 2.4) + vec3(uT, 0.0, uT * 0.6) + 90.0, 6);
    float polar = abs(p.y), sea = 0.5;
    vec3 deep = vec3(0.02, 0.07, 0.18), shal = vec3(0.05, 0.22, 0.38), sand = vec3(0.62, 0.55, 0.38);
    vec3 grass = vec3(0.16, 0.33, 0.13), forest = vec3(0.07, 0.2, 0.09), dry = vec3(0.5, 0.38, 0.2), rock = vec3(0.38, 0.33, 0.28), ice = vec3(0.92, 0.95, 0.98);
    vec3 c;
    if (e < sea) c = mix(deep, shal, smoothstep(sea - 0.1, sea, e));
    else { float t = (e - sea) / (1.0 - sea); vec3 land = mix(m > 0.5 ? forest : grass, dry, smoothstep(0.5, 0.0, polar) * smoothstep(0.48, 0.38, m));
      c = mix(sand, land, smoothstep(0.0, 0.03, t)); c = mix(c, rock, smoothstep(0.25, 0.5, t)); }
    c = mix(c, ice, smoothstep(0.8, 0.86, polar + (e - 0.5) * 0.4));
    float cw = smoothstep(0.6, 0.8, cl); c = mix(c, vec3(0.96, 0.97, 1.0), cw * 0.9);
    float l = dot(n, normalize(uSun)), day = smoothstep(-0.1, 0.2, l);
    vec3 lit = c * (0.015 + 0.75 * day * (0.3 + 0.7 * max(l, 0.0)));
    // a glint of sun off the sea
    vec3 hv = normalize(normalize(uSun) + normalize(vV)); lit += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, hv), 0.0), 60.0) * 0.6 * step(e, sea) * (1.0 - cw) * day;
    // city lights on the night side: coasts and lowlands, not under cloud
    float city = step(sea, e) * step(e, sea + 0.08) * smoothstep(0.75, 0.5, polar) * step(0.82, vn(p * 180.0)) * (1.0 - cw);
    lit += vec3(1.0, 0.72, 0.38) * city * (1.0 - smoothstep(-0.15, 0.02, l)) * 0.8;
    float edge = pow(1.0 - max(dot(normalize(vVN), normalize(vV)), 0.0), 3.0);
    lit = mix(lit, vec3(0.35, 0.6, 1.0) * (0.05 + day * 0.9), edge * (0.1 + 0.6 * day));
    gl_FragColor = vec4(lit, 1.0);
  }`;
// the nearby world, added to the sky group (which follows the camera and turns with the ring)
function spWorld(sky) {
  const R = 2400, at = new T.Vector3(1200, 1500, -2200); // high off the open side of the halo, over the rim, ahead (12-19: "filling up more of the sky"); 28-starport.js keeps it on whichever side is open
  const sun = new T.Vector3(1, 0.35, -0.55).normalize(); // lit from one side, so it shows a day side, a night side and the line between (more dramatic than full on)
  const U = { uSun: { value: sun }, uRot: { value: new T.Matrix3() }, uT: { value: 0 } };
  const vert = 'uniform mat3 uRot; varying vec3 vP; varying vec3 vN; varying vec3 vVN; varying vec3 vV; void main(){ vP = position; vN = uRot * normal; vVN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
  // (painted on the background, never a thing in the scene: drawn first, with no depth, so every car, ship and
  // piece of the halo is always in front of it, whatever the camera does. Quentin, 12-19: in the U-turn shot
  // it swallowed the cars)
  const m = new T.Mesh(new T.SphereGeometry(R, 128, 96), new T.ShaderMaterial({ uniforms: U, fog: false, vertexShader: vert, fragmentShader: SP_WORLD_FRAG, depthTest: false, depthWrite: false }));
  m.position.copy(at); m.rotation.set(0.35, 0, 0.2); m.updateMatrix(); U.uRot.value.setFromMatrix4(m.matrix); m.frustumCulled = false; m.renderOrder = -19; sky.add(m);
  // the air: a thin blue glow just round the edge, on the day side
  const air = new T.Mesh(new T.SphereGeometry(R * 1.015, 96, 64), new T.ShaderMaterial({
    uniforms: U, fog: false, transparent: false, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, // (drawn with the background, before anything else)
    vertexShader: vert,
    fragmentShader: `uniform vec3 uSun; varying vec3 vP; varying vec3 vN; varying vec3 vVN; varying vec3 vV;
      void main(){ float d = max(dot(normalize(vVN), normalize(vV)), 0.0), f = pow(1.0 - d, 5.0) * smoothstep(0.0, 0.08, d);
        float day = smoothstep(-0.25, 0.35, dot(normalize(vN), normalize(uSun)));
        gl_FragColor = vec4(vec3(0.35, 0.6, 1.0) * f * 1.4 * day, 1.0); }`,
  }));
  air.position.copy(at); air.frustumCulled = false; air.renderOrder = -18; sky.add(air);
  return { m, air, U, side: -1 };
}
KITS.starport = function (def) {
  curTrack.fallText = 'fell off the halo';
  curTrack.sky = { fancy: 0x050818, simple: 0x0a1028, fogNear: 1400, fogFar: 4800 }; // deep space; the ring itself ignores fog
  // the ring arcs up kilometres overhead: see much further than usual on this track (28-starport.js puts it back elsewhere)
  camera.far = 5600; // (12-19: room for the big nearby world) camera.updateProjectionMatrix();
  const S = STARPORT;
  S.gaps = []; S.wings = []; S.shuttles = []; S.beacons = []; S.warn = []; S.swarmWarn = []; S.rocks = []; S.hauler = null; S.mother = null; S.sweepShip = null; S.world = null;
  const edgeW = k => ROAD_W + SH[k];
  const secAt = (name, m) => { const s = (def.sections || []).find(x => x.name === name) || { from: 0 }; return s.from * def.length + m; };
  const kOf = d => ((Math.round(d / SPACING) % N) + N) % N;
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.3, emissive: c, emissiveIntensity: 0.08, ...o });
  const glow = (c, o = {}) => new T.MeshBasicMaterial({ color: c, ...o });
  const mesh = (geo, m, x, y, z, parent) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (parent || trackGroup).add(o); return o; };

  // ---- the gaps ----
  for (const [name, at, len] of def.gaps || []) {
    const d = secAt(name, at), k0 = kOf(d), p = P[k0];
    S.gaps.push({ name, k0, x: p.x, z: p.z, tx: TAN[k0].x, tz: TAN[k0].z, nx: NRM[k0].x, nz: NRM[k0].z, len, kEnd: kOf(d + len) });
  }
  for (const [name, at, len, off] of def.wings || []) {
    const d = secAt(name, at), k0 = kOf(d), p = P[k0];
    S.wings.push({ name, wing: true, off, k0, x: p.x, z: p.z, tx: TAN[k0].x, tz: TAN[k0].z, nx: NRM[k0].x, nz: NRM[k0].z, len, kEnd: kOf(d + len) });
  }
  S.tube = null;
  if (def.tube) { const [name, at, len] = def.tube, d = secAt(name, at); S.tube = { name, k0: kOf(d), len: Math.round(len / SPACING) }; }
  S.ships = [];
  for (const [name, at, len, H] of def.ships || []) {
    const d = secAt(name, at), k0 = kOf(d), p = P[k0];
    S.ships.push({ name, k0, x: p.x, z: p.z, tx: TAN[k0].x, tz: TAN[k0].z, nx: NRM[k0].x, nz: NRM[k0].z, len, H, ramp: S.shipRamp, half: S.shipHalf,
      kHole0: kOf(d + S.shipRamp), kHole1: kOf(d + S.shipRamp + len) });
  }
  trackGroundHook = starportGround;
  // berms: full strength round each warp turn, easing in over the 30 m before it and out over the 30 m after
  BERM.length = 0; for (let k = 0; k < N; k++) BERM.push(0);
  for (const name of []) { // (no turns on the road since the home jump: berms kept for any future bend)
    const sc = (def.sections || []).find(x => x.name === name); if (!sc) continue;
    const k0 = Math.round(sc.from * N), k1 = Math.round(sc.to * N), fade = Math.round(30 / SPACING);
    for (let k = k0 - fade; k <= k1 + fade; k++) { const u = k < k0 ? (k - (k0 - fade)) / fade : k > k1 ? ((k1 + fade) - k) / fade : 1; const kk = ((k % N) + N) % N; BERM[kk] = Math.max(BERM[kk], smooth01(u)); }
  }
  // samples with no road under them (between each lip and the far edge)
  const hole = new Uint8Array(N);
  for (const g of S.gaps.concat(S.wings)) for (let k = g.k0 + 1; ; k++) { const kk = k % N; if (kk === g.kEnd) break; hole[kk] = 1; }
  for (const sh of S.ships) for (let k = sh.kHole0 + 1; ; k++) { const kk = k % N; if (kk === sh.kHole1) break; hole[kk] = 1; } // open space under each ship's hull
  // the halo jump: no road at all (the cars fly it on a tractor line, 28-starport.js)
  S.jumps = [];
  for (const name of ['Halo jump', 'Home jump']) { const sc = (def.sections || []).find(x => x.name === name);
    if (sc) { const k0 = Math.round(sc.from * N) % N, k1 = Math.round(sc.to * N); S.jumps.push({ name, k0, len: k1 - Math.round(sc.from * N) }); for (let k = k0 + 1; k < k1; k++) hole[k % N] = 1; } }
  S.jump = S.jumps[0] || null;

  // ---- the platforms: deck plates, road, glowing edges, sides and underside, one run between gaps ----
  const runs = [];
  { let start = -1; for (let i = 0; i < N; i++) { const kk = (S.gaps.length ? (S.gaps[0].kEnd + i) : i) % N; if (!hole[kk]) { if (start < 0) start = i; } else if (start >= 0) { runs.push([start, i]); start = -1; } }
    if (start >= 0) runs.push([start, N + (S.gaps.length ? 0 : 1)]); }
  const base = S.gaps.length ? S.gaps[0].kEnd : 0;
  // a strip along a run: f1(k), f2(k) give its two edges as [x, y, z]
  const strip = (r, f1, f2, m, colorFn) => {
    const pos = [], col = [], idx = [];
    let n = 0;
    for (let i = r[0]; i <= r[1]; i++) {
      const k = (base + i) % N, a = f1(k), b = f2(k);
      pos.push(...a, ...b);
      if (colorFn) { const c = colorFn(k, i); col.push(c.r, c.g, c.b, c.r, c.g, c.b); }
      if (i < r[1]) { const j = n * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
      n++;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    if (colorFn) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const o = new T.Mesh(g, m); o.receiveShadow = true; return addTo(o);
  };
  const at = (k, lat, y) => { const th = spRoll(k); if (th) [lat, y] = spRolled(th, lat, y); return [P[k].x + NRM[k].x * lat, P[k].y + y, P[k].z + NRM[k].z * lat]; }; // (rolled round the corkscrew where there is one)
  const cDeck = new T.Color(0x56658c), cDeck2 = new T.Color(0x4a587c), cRoad = new T.Color(0x6b7699), cLine = new T.Color(0xdfe6ff);
  const deckM = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.6, metalness: 0.2, emissive: 0x1a2440, emissiveIntensity: 1 });
  const sideM = new T.MeshStandardMaterial({ color: 0x1c2133, side: T.DoubleSide, roughness: 0.7, metalness: 0.4 });
  const edgeGlow = glow(0x3ee6ff, { side: T.DoubleSide }), lipGlow = glow(0xff4fa0, { side: T.DoubleSide });
  const THICK = 2.2;
  for (const r of runs) {
    strip(r, k => at(k, -edgeW(k), 0), k => at(k, edgeW(k), 0), deckM, (k, i) => ((i >> 3) % 2 ? cDeck : cDeck2));
    strip(r, k => at(k, -ROAD_W, 0.03), k => at(k, ROAD_W, 0.03), deckM, () => cRoad);
    strip(r, k => at(k, -0.22, 0.05), k => at(k, 0.22, 0.05), deckM, (k, i) => ((i >> 2) % 2 ? cRoad : cLine));
    for (const s of [-1, 1]) {
      strip(r, k => at(k, s * (edgeW(k) - 0.6), 0.06), k => at(k, s * edgeW(k), 0.06), edgeGlow);     // glowing edge
      strip(r, k => at(k, s * ROAD_W, 0.06), k => at(k, s * (ROAD_W - 0.35), 0.06), edgeGlow);         // road edge line
      strip(r, k => at(k, s * edgeW(k), 0), k => at(k, s * edgeW(k), -THICK), sideM);                 // side wall
    }
    strip(r, k => at(k, -edgeW(k), -THICK), k => at(k, edgeW(k), -THICK), sideM);                     // underside
    // end caps where a run meets a gap
    for (const i of [r[0], r[1]]) {
      const k = (base + i) % N, w = edgeW(k);
      const cap = mesh(boxGeo, sideM, ...at(k, 0, -THICK / 2)); cap.scale.set(2 * w, THICK, 0.3); cap.rotation.y = Math.atan2(TAN[k].x, TAN[k].z);
    }
    // thruster glows under the platform
    for (let i = r[0] + 6; i < r[1] - 4; i += 22) {
      const k = (base + i) % N;
      for (const s of [-1, 1]) { const t = mesh(new T.CylinderGeometry(0.9, 1.3, 1.2, 10), glow(0x6fb8ff), ...at(k, s * (edgeW(k) - 3), -THICK - 0.6)); t.castShadow = false; }
    }
  }

  // ---- berm walls on the warp turns: a banked surface over the outer half of the road ----
  {
    // styled like the station (Quentin, 12-17): dark hull plating with glowing cyan seams, a lit vent row
    // and amber hazard bars along the foot, drawn once on a canvas and tiled along the bank
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const cx = cv.getContext('2d');
    cx.fillStyle = '#1d2238'; cx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) { cx.fillStyle = i ? '#262d48' : '#222942'; cx.fillRect(i * 128 + 4, 30, 120, 196); } // two plates
    cx.fillStyle = '#3ee6ff'; cx.fillRect(0, 0, 256, 6); cx.fillRect(0, 250, 256, 6); cx.fillRect(126, 30, 4, 196); // seams
    cx.fillStyle = 'rgba(62,230,255,0.35)'; cx.fillRect(0, 6, 256, 6); cx.fillRect(0, 244, 256, 6);
    for (let i = 0; i < 8; i++) { cx.fillStyle = '#ffd23f'; cx.beginPath(); cx.moveTo(i * 32, 30); cx.lineTo(i * 32 + 16, 30); cx.lineTo(i * 32 + 32, 14); cx.lineTo(i * 32 + 16, 14); cx.fill(); } // hazard bars
    for (let i = 0; i < 6; i++) { cx.fillStyle = '#0b0e1a'; cx.fillRect(20 + i * 38, 150, 26, 40); cx.fillStyle = '#ff4fa0'; for (let v = 0; v < 4; v++) cx.fillRect(22 + i * 38, 154 + v * 10, 22, 3); } // lit vents
    const btex = new T.CanvasTexture(cv); btex.colorSpace = T.SRGBColorSpace; btex.wrapS = T.RepeatWrapping; btex.anisotropy = 4;
    const n = 10, bermM = new T.MeshBasicMaterial({ map: btex, side: T.DoubleSide });
    const ks = []; for (let k = 0; k < N; k++) if (BERM[k] > 0.001) ks.push(k);
    // runs of consecutive samples with a berm
    const runsB = []; let cur = null;
    for (const k of ks) { if (cur && k === cur[cur.length - 1] + 1) cur.push(k); else { cur = [k]; runsB.push(cur); } }
    for (const run of runsB) {
      const pos = [], uv = [], idx = [], lip = [], lipIdx = [];
      run.forEach((k, i) => {
        const edge = ROAD_W + SH[k];
        for (let j = 0; j <= n; j++) {
          const lat = -BERM_FROM - (edge - BERM_FROM) * j / n, y = P[k].y + 0.09 + spBermY(k, lat);
          pos.push(P[k].x + NRM[k].x * lat, y, P[k].z + NRM[k].z * lat);
          uv.push(i * SPACING / 14, j / n); // one tile every 14 m along the bank, foot to top
        }
        // the lip: a glowing band along the top edge, and the back face down to the deck underside
        const top = P[k].y + spBermY(k, -edge) + 0.1;
        lip.push(P[k].x - NRM[k].x * edge, top, P[k].z - NRM[k].z * edge, P[k].x - NRM[k].x * edge, P[k].y - THICK, P[k].z - NRM[k].z * edge);
        if (i < run.length - 1) {
          const a = i * (n + 1), b = a + n + 1;
          for (let j = 0; j < n; j++) idx.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1);
          lipIdx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      addTo(new T.Mesh(g, bermM));
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lip, 3)); lg.setIndex(lipIdx); lg.computeVertexNormals();
      addTo(new T.Mesh(lg, sideM));
      // glowing rail along the top of the berm
      const rail = []; run.forEach(k => { const e = ROAD_W + SH[k], y = P[k].y + spBermY(k, -e); rail.push(P[k].x - NRM[k].x * e, y + 0.12, P[k].z - NRM[k].z * e, P[k].x - NRM[k].x * e, y + 0.9, P[k].z - NRM[k].z * e); });
      const ri = []; for (let i = 0; i < run.length - 1; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rail, 3)); rg.setIndex(ri);
      addTo(new T.Mesh(rg, edgeGlow));
    }
  }

  // ---- wing crossings: a starship parked alongside, its wing the only way across ----
  {
    const wingM = new T.MeshStandardMaterial({ color: 0x8c96b4, roughness: 0.4, metalness: 0.5, emissive: 0x1a2240, emissiveIntensity: 1, side: T.DoubleSide });
    const hazM = glow(0xffd23f, { side: T.DoubleSide }), hullM = mat(0xb8c0d6, { metalness: 0.5 }), engM = glow(0x6fd6ff);
    S.navLights = [];
    for (const g of S.wings) {
      const n = Math.max(2, Math.round(g.len / 2)), top = [], idx = [], edges = [[], []], under = [];
      const pt = (s, lat, y) => { const sx = g.x + g.tx * s + g.nx * lat, sz = g.z + g.tz * s + g.nz * lat, k = ((g.k0 + Math.round(s / SPACING)) % N + N) % N; return [sx, spRoadY(sx, sz, k) + y, sz]; };
      for (let i = 0; i <= n; i++) {
        const sv = g.len * i / n, [m, w] = spWingHalf(g, sv);
        top.push(...pt(sv, m - w, 0.04), ...pt(sv, m + w, 0.04));
        under.push(...pt(sv, m - w, -0.9), ...pt(sv, m + w, -0.9));
        edges[0].push(...pt(sv, m - w, 0.08), ...pt(sv, m - w + 0.5, 0.08)); edges[1].push(...pt(sv, m + w - 0.5, 0.08), ...pt(sv, m + w, 0.08));
        if (i < n) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
      }
      const geo = arr => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); q.setIndex(idx); q.computeVertexNormals(); return q; };
      const tg = geo(top), tuv = []; for (let i = 0; i <= n; i++) { const sv = g.len * i / n, [m, w] = spWingHalf(g, sv); tuv.push((m - w) / 14 + 0.5, sv / 14, (m + w) / 14 + 0.5, sv / 14); } // (in metres, so the plating in 35-look-starport.js)
      tg.setAttribute('uv', new T.Float32BufferAttribute(tuv, 2)); const tm = new T.Mesh(tg, wingM); tm.userData.wingTop = 1; addTo(tm); addTo(new T.Mesh(geo(under), sideM));
      for (const e of edges) addTo(new T.Mesh(geo(e), hazM));
      // nav lights along both edges (red left, green right), blinking in 28-starport.js
      for (let i = 1; i < 6; i++) { const sv = g.len * i / 6, [m, w] = spWingHalf(g, sv);
        for (const sg of [-1, 1]) { const l = mesh(new T.SphereGeometry(0.35, 8, 6), glow(sg > 0 ? 0xff3b3b : 0x3bff6a), ...pt(sv, m + sg * (w - 0.2), 0.35)); l.castShadow = false; S.navLights.push({ m: l, ph: i * 0.6 + (sg > 0 ? 0 : 0.3) }); } }
      // the ship: a long hull parked beside the road on the side away from the swing, engines glowing
      const side = g.off >= 0 ? -1 : 1, ship = new T.Group(), mid = pt(g.len / 2, side * (ROAD_W + 18), -5);
      ship.position.set(...mid); ship.rotation.y = Math.atan2(g.tx, g.tz); ship.userData.wingShip = g; addTo(ship); // (35-look-starport.js swaps in a modelled ship)
      const hull = new T.Mesh(new T.CylinderGeometry(7, 9, g.len + 40, 14), hullM); hull.rotation.x = Math.PI / 2; ship.add(hull);
      const nose = new T.Mesh(new T.ConeGeometry(7, 22, 14), hullM); nose.rotation.x = Math.PI / 2; nose.position.z = (g.len + 40) / 2 + 11; ship.add(nose);
      const fin = new T.Mesh(boxGeo, hullM); fin.scale.set(1.2, 14, 18); fin.position.set(0, 10, -(g.len + 40) / 2 + 10); ship.add(fin);
      for (const ex of [-4, 4]) { const e = new T.Mesh(new T.CylinderGeometry(3, 3.6, 3, 12), engM); e.rotation.x = Math.PI / 2; e.position.set(ex, 0, -(g.len + 40) / 2 - 1.5); ship.add(e); }
      const root = new T.Mesh(boxGeo, wingM); root.scale.set(ROAD_W + 10, 1.2, g.len * 0.5); root.position.set(-side * (ROAD_W + 18) / 2 + side * 3, 4.2, 0); ship.add(root); // the wing's root, reaching out under the crossing
    }
  }

  // ---- docked ships to drive over: a ramp up the nose, a flat deck on the hull, engines at the tail ----
  {
    const deckSM = mat(0x8a93ad, { metalness: 0.5 }), hullSM = mat(0x4b5470, { metalness: 0.6 }), rampM = mat(0x6d7896, { metalness: 0.4 });
    const stripM = glow(0x3ee6ff), hazM2 = glow(0xffd23f), engM2 = glow(0xff7a3e);
    for (const sh of S.ships) {
      const f = new T.Group(); f.position.set(sh.x, P[sh.k0].y, sh.z); f.rotation.order = 'YXZ'; f.rotation.set(-Math.atan(GRADE[sh.k0]), Math.atan2(sh.tx, sh.tz), 0); f.userData.dock = sh; addTo(f); // local +z along the road
      const W = sh.half * 2, R0 = sh.ramp, L = sh.len, H = sh.H, add = (geo, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; f.add(o); return o; };
      const ry = u => H * Math.sin(u * Math.PI / 2);
      for (let i = 0; i < 8; i++) { // the curved nose ramp, in eight plates
        const z0 = R0 * i / 8, z1 = R0 * (i + 1) / 8, y0 = ry(i / 8), y1 = ry((i + 1) / 8), ln = Math.hypot(z1 - z0, y1 - y0), a = -Math.atan2(y1 - y0, z1 - z0);
        add(boxGeo, rampM, 0, (y0 + y1) / 2 - 0.3, (z0 + z1) / 2, W, 0.6, ln + 0.1).rotation.x = a;
        for (const sx of [-1, 1]) { const e = add(boxGeo, stripM, sx * (sh.half - 0.25), (y0 + y1) / 2 + 0.02, (z0 + z1) / 2, 0.5, 0.1, ln + 0.1); e.rotation.x = a; e.castShadow = false; }
      }
      add(boxGeo, deckSM, 0, H - 0.3, R0 + L / 2, W, 0.6, L);                          // the deck you drive on
      add(boxGeo, hullSM, 0, H - 6, R0 + L / 2 + 4, W + 5, 10.5, L + 8).userData.shell = 1; // the hull under it (clear of the road: it starts where the space does)
      for (const sx of [-1, 1]) {
        add(boxGeo, stripM, sx * (sh.half - 0.2), H + 0.02, R0 + L / 2, 0.4, 0.1, L).castShadow = false; // deck edge lights
        add(boxGeo, hullSM, sx * (sh.half + 9), H - 5, R0 + L * 0.6, 14, 1.4, L * 0.4).userData.shell = 1; // stub wings
        const en = add(new T.CylinderGeometry(2.6, 3.2, 5, 14), engM2, sx * (sh.half - 1), H - 6, R0 + L + 9, 1, 1, 1); en.rotation.x = Math.PI / 2; en.castShadow = false; en.userData.shell = 1; // engines at the tail
      }
      add(boxGeo, hazM2, 0, H + 0.03, R0 + L - 0.6, W, 0.1, 1.2).castShadow = false;   // hazard bar at the tail edge: off you go
    }
  }

  // ---- the anti-gravity corkscrew (Quentin, 12-17: "anti gravity loops"): a glass tube, and inside it the
  // road twists one full turn round its axis; cars stick to it all the way round (28-starport.js rolls them) ----
  if (S.tube) {
    const { k0, len } = S.tube, k1 = (k0 + len) % N, a = P[k0], b = P[k1], r = S.tubeR;
    const L = Math.hypot(b.x - a.x, b.z - a.z), g = new T.Group(); g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + r, (a.z + b.z) / 2);
    g.rotation.order = 'YXZ'; g.rotation.set(-Math.atan2(b.y - a.y, L), Math.atan2(TAN[k0].x, TAN[k0].z), 0); addTo(g);
    const glass = new T.Mesh(new T.CylinderGeometry(r + 3, r + 3, L + 16, 40, 1, true), new T.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.07, depthWrite: false, side: T.DoubleSide }));
    glass.rotation.x = Math.PI / 2; g.add(glass);
    for (const z of [-(L + 16) / 2, (L + 16) / 2]) { const rim = new T.Mesh(new T.TorusGeometry(r + 3, 0.5, 8, 48), glow(0x3ee6ff)); rim.position.z = z; g.add(rim); } // a glowing ring at each mouth
  }

  // ---- kicker ramps and gap lips ----
  const kickM = mat(0x58607a), chevM = glow(0xffd23f), blackM = mat(0x15161c);
  for (const g of S.gaps) {
    const f = new T.Group(); f.position.set(g.x, P[g.k0].y, g.z); f.rotation.order = 'YXZ'; f.rotation.set(-Math.atan(GRADE[g.k0]), Math.atan2(g.tx, g.tz), 0); addTo(f); // local +z = along the road, +x = right
    const W = 2 * edgeW(g.k0), K = S.kick, L = S.lip, tilt = Math.atan(L / K);
    const ramp = new T.Mesh(boxGeo, kickM); ramp.scale.set(W, 0.4, K / Math.cos(tilt)); ramp.position.set(0, L / 2 - 0.2, -K / 2); ramp.rotation.x = -tilt; ramp.castShadow = ramp.receiveShadow = true; ramp.userData.kickRamp = 1; f.add(ramp);
    for (let c = 0; c < 4; c++) for (const s of [-1, 1]) { // yellow chevrons pointing over the gap
      const z = -K + 1.6 + c * 2.2, y = L * (z + K) / K + 0.05;
      const ch = new T.Mesh(boxGeo, chevM); ch.scale.set(3.2, 0.05, 0.7); ch.position.set(s * 1.8, y, z); ch.rotation.set(-tilt, s * 0.6, 0); f.add(ch);
    }
    const face = new T.Mesh(boxGeo, blackM); face.scale.set(W, L + THICK, 0.5); face.position.set(0, (L - THICK) / 2, -0.25); f.add(face);
    const lip = new T.Mesh(boxGeo, lipGlow); lip.scale.set(W, 0.18, 0.5); lip.position.set(0, L + 0.02, -0.25); f.add(lip);
    // far edge glow, so you can see where to land
    const far = new T.Group(); far.position.set(g.x + g.tx * g.len, P[g.kEnd].y, g.z + g.tz * g.len); far.rotation.order = 'YXZ'; far.rotation.set(-Math.atan(GRADE[g.kEnd]), f.rotation.y, 0); addTo(far);
    const fl = new T.Mesh(boxGeo, lipGlow); fl.scale.set(W, 0.12, 0.6); fl.position.set(0, 0.06, 0.3); far.add(fl);
    // flashing beacon posts at the lip
    for (const s of [-1, 1]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 4, 8), mat(0x9aa3bd)); post.position.set(s * (W / 2 + 0.8), 2, 0); f.add(post);
      const bulb = new T.Mesh(new T.SphereGeometry(0.6, 12, 8), glow(0xff4fa0)); bulb.position.set(s * (W / 2 + 0.8), 4.3, 0); f.add(bulb);
      bulb.userData.dynamic = true; S.beacons.push({ m: bulb, gap: g });
    }
    f.userData.dynamic = true; // beacons blink
  }

  // ---- the cargo hauler, sailing through the Hauler crossing gap ----
  const hg = S.gaps.find(g => g.name === 'Hauler drop') || S.gaps[0];
  if (hg) {
    const half = 26, wide = hg.len + 3; // deck: 52 m long (across the road), as wide as the gap plus a little
    const g = new T.Group(); g.userData.dynamic = true; addTo(g);
    const hullM = mat(0x8a5a3c, { roughness: 0.7 }), hull2 = mat(0x5e3b29), deckMt = mat(0x4b5165), stripe = glow(0xffb02e);
    const hull = mesh(boxGeo, hullM, 0, -3.2, 0, g); hull.scale.set(wide, 6, half * 2);
    const keel = mesh(boxGeo, hull2, 0, -7.4, 0, g); keel.scale.set(wide * 0.7, 2.6, half * 1.8);
    const deck = mesh(boxGeo, deckMt, 0, -0.1, 0, g); deck.scale.set(wide + 0.2, 0.2, half * 2 + 0.2);
    for (const s of [-1, 1]) { const e = mesh(boxGeo, stripe, s * (wide / 2 - 0.3), 0.02, 0, g); e.scale.set(0.5, 0.1, half * 2); }
    for (let z = -half + 6; z < half - 4; z += 8) { const c = mesh(boxGeo, stripe, 0, 0.02, z, g); c.scale.set(wide * 0.6, 0.06, 0.5); }
    // bow and stern blocks below deck level, engines at the stern
    const bow = mesh(new T.ConeGeometry(wide * 0.55, 10, 4), hullM, 0, -3.5, half + 4.5, g); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.55); hull.userData.shell = keel.userData.shell = bow.userData.shell = 1;
    for (const s of [-1, 1]) {
      const eng = mesh(new T.CylinderGeometry(1.8, 2.2, 6, 12), mat(0x3b3f4d, { metalness: 0.6 }), s * wide * 0.28, -4, -half - 2.5, g); eng.rotation.x = Math.PI / 2; eng.userData.shell = 1;
      const fl = new T.Mesh(new T.ConeGeometry(1.7, 14, 12, 1, true), glow(0x7fd0ff, { transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); fl.position.set(s * wide * 0.28, -4, -half - 12); fl.rotation.x = -Math.PI / 2; g.add(fl);
    }
    // corner running lights
    const lights = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = mesh(new T.SphereGeometry(0.45, 10, 6), glow(sz > 0 ? 0x66ff88 : 0xff5544), sx * (wide / 2 - 0.4), 0.5, sz * (half - 0.6), g); l.castShadow = false; lights.push(l); }
    g.rotation.y = Math.atan2(hg.nx, hg.nz); // its length runs across the road (along the gap's left normal)
    S.hauler = { g, gap: hg, half, wide, u: -400, v: 0, on: false, lights };
    // amber warning lights on both platforms either side of the hauler gap
    for (const sAlong of [-S.kick - 3, hg.len + 3]) for (const s of [-1, 1]) {
      const lat = s * (ROAD_W + SHOULDER + 1.2), x = hg.x + hg.tx * sAlong + hg.nx * lat, z = hg.z + hg.tz * sAlong + hg.nz * lat;
      const y0 = spRoadY(x, z, hg.k0);
      mesh(new T.CylinderGeometry(0.3, 0.3, 3, 8), mat(0x9aa3bd), x, y0 + 1.5, z);
      const b = mesh(new T.SphereGeometry(0.7, 12, 8), glow(0x553300), x, y0 + 3.4, z); b.userData.dynamic = true; b.castShadow = false; S.warn.push({ m: b });
    }
  }

  // ---- the shuttle swarm crosses the Shuttle lane, after its gap ----
  {
    const k = kOf(secAt('Shuttle run', 150));
    S.shuttleAt = { k, x: P[k].x, z: P[k].z, nx: NRM[k].x, nz: NRM[k].z, tx: TAN[k].x, tz: TAN[k].z };
    const bodyM = mat(0xdfe3ee, { metalness: 0.5 }), finM = mat(0xff4fa0), jetM = glow(0x9fe8ff, { transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false });
    for (let n = 0; n < 4; n++) {
      const g = new T.Group(); g.userData.dynamic = true; g.visible = false; addTo(g);
      const b = new T.Mesh(new T.ConeGeometry(1.3, 5, 4), bodyM); b.rotation.x = Math.PI / 2; b.rotation.z = Math.PI / 4; b.scale.set(1, 1, 0.45); b.castShadow = true; g.add(b); // nose along +z
      const w = new T.Mesh(boxGeo, finM); w.scale.set(5, 0.15, 1.6); w.position.set(0, 0, -1); g.add(w);
      const j = new T.Mesh(new T.ConeGeometry(0.6, 4, 8, 1, true), jetM); j.rotation.x = -Math.PI / 2; j.position.set(0, 0, -4.3); g.add(j);
      S.shuttles.push({ g, x: 0, z: 0, vx: 0, vz: 0, live: false, hit: new Set() });
    }
    for (const s of [-1, 1]) for (const along of [-6, 6]) {
      const lat = s * (ROAD_W + SHOULDER + 1.2), x = P[k].x + NRM[k].x * lat + TAN[k].x * along, z = P[k].z + NRM[k].z * lat + TAN[k].z * along;
      const y0 = P[k].y;
      mesh(new T.CylinderGeometry(0.3, 0.3, 3, 8), mat(0x9aa3bd), x, y0 + 1.5, z);
      const b = mesh(new T.SphereGeometry(0.6, 12, 8), glow(0x112233), x, y0 + 3.3, z); b.userData.dynamic = true; b.castShadow = false; S.swarmWarn.push({ m: b });
    }
  }

  // ---- the mothership, hanging over the middle of the loop ----
  {
    let cx = 0, cz = 0; for (const p of P) { cx += p.x; cz += p.z; } cx /= N; cz /= N;
    const g = new T.Group(); g.userData.dynamic = true; addTo(g);
    const shellM = mat(0x606a85, { metalness: 0.6, roughness: 0.4 }), darkM = mat(0x2a2f40);
    const body = new T.Mesh(new T.CylinderGeometry(34, 48, 10, 8), shellM); body.castShadow = true; g.add(body);
    const top = new T.Mesh(new T.CylinderGeometry(14, 30, 10, 8), shellM); top.position.y = 9; g.add(top);
    const tower = new T.Mesh(boxGeo, darkM); tower.scale.set(8, 14, 18); tower.position.set(0, 19, -8); g.add(tower); body.userData.shell = top.userData.shell = tower.userData.shell = 1; // (35-look-starport.js swaps the shells for a modelled ship)
    for (let a = 0; a < 8; a++) { const arm = new T.Mesh(boxGeo, darkM); arm.scale.set(4, 3, 30); arm.position.set(Math.sin(a * Math.PI / 4) * 52, -1, Math.cos(a * Math.PI / 4) * 52); arm.rotation.y = a * Math.PI / 4; arm.userData.shell = 1; g.add(arm);
      const l = new T.Mesh(new T.SphereGeometry(1.4, 10, 6), glow(a % 2 ? 0xff4fa0 : 0x3ee6ff)); l.position.set(Math.sin(a * Math.PI / 4) * 66, -1, Math.cos(a * Math.PI / 4) * 66); l.userData.shell = 1; g.add(l); }
    const bay = new T.Mesh(new T.CircleGeometry(12, 24), glow(0xffd23f, { side: T.DoubleSide })); bay.rotation.x = Math.PI / 2; bay.position.y = -5.1; g.add(bay);
    const beam = new T.Mesh(new T.CylinderGeometry(10, 16, 60, 24, 1, true), glow(0xffd23f, { transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); beam.position.y = -35; beam.userData.dropBeam = 1; g.add(beam);
    g.position.set(cx, 70, cz);
    S.mother = { g, bay, beam, home: { x: cx, z: cz }, y: 70 }; // it flies ahead of the pack (28-starport.js)
  }

  // ---- the halo: a giant high-tech ring. Its inner face is the floor far below the deck; it curves up
  // into the sky ahead and behind. 28-starport.js keeps its lowest line under the camera and turns it
  // (and the sky) as the race moves, so the straight runs read as riding round the ring. ----
  {
    const R = HALO.R, W = HALO.width, cz = HALO.turnR; // a narrow band: the rims run right beside the track (Quentin, 12-17)
    const ring = new T.Group(); ring.userData.dynamic = true; addTo(ring); // centred on the ring's axis; 28-starport.js moves and turns it
    const spin = new T.Group(); ring.add(spin);                            // everything fixed to the ring goes in here
    // floor: dark metal panels, seams and glowing light lines, painted on a tile repeated round the ring
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
    const c = cv.getContext('2d');
    c.fillStyle = '#20263a'; c.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 64) for (let x = 0; x < 1024; x += 128) { c.fillStyle = ['#262d44', '#1c2133', '#2b3350', '#232a40'][Math.floor(rnd() * 4)]; c.fillRect(x + 2, y + 2, 124, 60); }
    c.strokeStyle = '#11141f'; c.lineWidth = 3; for (let y = 0; y <= 1024; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke(); }
    for (let i = 0; i < 26; i++) { c.fillStyle = ['#3a4466', '#56607f', '#2f3a5c'][i % 3]; c.fillRect(rnd() * 1024, rnd() * 1024, 40 + rnd() * 160, 30 + rnd() * 120); } // machinery blocks
    c.fillStyle = '#3ee6ff'; for (const y of [120, 480, 860]) c.fillRect(0, y, 1024, 5);                 // light lines running round the ring
    c.fillStyle = '#ff4fa0'; for (const x of [200, 700]) c.fillRect(x, 0, 4, 1024);                       // and across it
    for (let i = 0; i < 300; i++) { c.fillStyle = rnd() < 0.5 ? '#9fe8ff' : '#ffe6a0'; c.fillRect(rnd() * 1024, rnd() * 1024, 3, 3); } // little lights
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(48, W / 700); tex.anisotropy = 4;
    // (B49 lag on the TV box: the ring is kilometres away and huge on screen, so it uses unlit or simply lit
    // materials, and its hundreds of structures are drawn as a handful of instanced batches)
    // two bands of the one giant ring (12-17): the first run rides one, the halo jump throws you across the
    // open space between them, and the second run rides the other. They sit 2 x turnR apart along the axis.
    const SEP = 2 * HALO.turnR, bands = [-SEP / 2, SEP / 2];
    const floorM = new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false });
    const rimM = new T.MeshLambertMaterial({ color: 0xb4bccf, emissive: 0x2a3040, side: T.DoubleSide, fog: false });
    const rimLt = new T.MeshBasicMaterial({ color: 0x9fe8ff, side: T.DoubleSide, fog: false });
    const fieldM = new T.MeshBasicMaterial({ color: 0x5fc8ff, transparent: true, opacity: 0.05, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const rimG = new T.RingGeometry(R - HALO.rimH, R + 30, 180, 1), rimLtG = new T.RingGeometry(R - HALO.rimH - 2, R - HALO.rimH + 2, 180, 1), fieldG = new T.RingGeometry(R - 260, R - HALO.rimH, 180, 1);
    for (const bz of bands) {
      const floor = new T.Mesh(new T.CylinderGeometry(R, R, W, 360, 1, true), floorM);
      floor.rotation.x = Math.PI / 2; floor.position.z = bz; spin.add(floor);
      // rim walls either side, lit along their tops (seen from inside, so no outer hull is needed): low (you
      // see over them), then a faint force field up towards the hub
      for (const sz of [-1, 1]) {
        const rim = new T.Mesh(rimG, rimM); rim.position.z = bz + sz * W / 2; spin.add(rim);
        const lt = new T.Mesh(rimLtG, rimLt); lt.position.z = bz + sz * (W / 2 - 1); spin.add(lt);
        const field = new T.Mesh(fieldG, fieldM); field.position.z = bz + sz * W / 2; spin.add(field);
      }
    }
    // a hub on the axis and spokes out to both bands (outside them, and between them)
    const hub = new T.Mesh(new T.CylinderGeometry(80, 80, SEP + W + 500, 24), new T.MeshLambertMaterial({ color: 0x9aa3bd, emissive: 0x1a2030, fog: false }));
    hub.rotation.x = Math.PI / 2; spin.add(hub);
    const spokeZ = [-(SEP / 2 + W / 2 + 140), 0, SEP / 2 + W / 2 + 140];
    const spokes = new T.InstancedMesh(boxGeo, rimM, 6 * spokeZ.length), dm = new T.Object3D();
    let si = 0;
    for (const z of spokeZ) for (let a = 0; a < 6; a++) {
      const ang = a * Math.PI / 3 + Math.PI / 6;
      dm.position.set(Math.sin(ang) * R / 2, -Math.cos(ang) * R / 2, z); dm.rotation.set(0, 0, ang); dm.scale.set(26, R, 26); dm.updateMatrix(); spokes.setMatrixAt(si++, dm.matrix);
    }
    spokes.frustumCulled = false; spokes.userData.dynamic = true; spin.add(spokes);
    // tech on the ring floor: towers, radiator fins, domes and beacons, all round the ring (they sweep past as
    // it turns). Kept low in the middle of each band, where they pass under the deck.
    const towM = new T.MeshLambertMaterial({ color: 0x8e97b0, emissive: 0x161b28, fog: false });
    const finM = new T.MeshLambertMaterial({ color: 0x55607e, emissive: 0x0d1018, fog: false });
    const domeM = new T.MeshLambertMaterial({ color: 0x7fd0ff, emissive: 0x1d5f88, fog: false });
    const lampM = new T.MeshBasicMaterial({ color: 0xff4fa0, fog: false }), lampM2 = new T.MeshBasicMaterial({ color: 0x3ee6ff, fog: false });
    const kinds = { tower: [], fin: [], dome: [], lampA: [], lampB: [], padA: [], padB: [] };
    // stand an item on the floor at angle ang round the ring, z along the axis (from the ring's centre), up metres off the floor, scaled sx, sy, sz
    const put = (kind, ang, z, up, sx, sy, sz) => { const r = R - up; dm.position.set(Math.sin(ang) * r, -Math.cos(ang) * r, z); dm.rotation.set(0, 0, ang); dm.scale.set(sx, sy, sz); dm.updateMatrix(); kinds[kind].push(dm.matrix.clone()); };
    for (let n = 0; n < 640; n++) {
      const bz = bands[n % 2], ang = rnd() * Math.PI * 2, dz = (rnd() - 0.5) * (W - 80), z = bz + dz, inDeck = Math.abs(dz) < 40;
      const r = rnd();
      // everything stays under 26 m tall: the whole band passes under the decks (the floor is 75 m below the start line)
      if (r < 0.3) { const h = 10 + rnd() * 16, w = 3 + rnd() * 3; put('tower', ang, z, h / 2, w, h, w); put(rnd() < 0.5 ? 'lampA' : 'lampB', ang, z, h + 1.5, 1.5, 1.5, 1.5); }
      else if (r < 0.6) { const h = 4 + rnd() * (inDeck ? 6 : 14); put('fin', ang, z, h / 2, 3, h, 20 + rnd() * 40); }
      else if (r < 0.72) { const d = 8 + rnd() * 12; put('dome', ang, z, 0, d, d, d); }
      else put(rnd() < 0.5 ? 'padA' : 'padB', ang, z, 0.5, 6, 1, 6);
    }
    const batch = (geo, m, list) => { if (!list.length) return; const im = new T.InstancedMesh(geo, m, list.length); list.forEach((mx, n) => im.setMatrixAt(n, mx)); im.frustumCulled = false; im.userData.dynamic = true; spin.add(im); };
    batch(new T.CylinderGeometry(0.4, 0.6, 1, 8), towM, kinds.tower);
    batch(new T.SphereGeometry(1, 8, 6), lampM, kinds.lampA); batch(new T.SphereGeometry(1, 8, 6), lampM2, kinds.lampB);
    batch(boxGeo, finM, kinds.fin);
    batch(new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), domeM, kinds.dome);
    batch(boxGeo, lampM, kinds.padA); batch(boxGeo, lampM2, kinds.padB);
    S.ring = { g: ring, spin, R, cz, bands: bands.map(b => b + cz) };
    ring.position.set(P[0].x, HALO.floor + R, cz);
    // (no pylons since 12-17: Quentin wanted no legs; the deck floats over the halo, drawn bent round it in 28-starport.js)
    // (the spine wall between the runs went in 12-17: each run has its own halo now)
    // boost pads (Quentin, 12-17: "flat and painted on the floor, think chevrons that glow, pulse or flash in
    // sequence"): flat glowing chevrons on the road that light up in a wave running forwards. Driving over them
    // pushes you up to boost speed (28-starport.js). They sit on the run-in to every kicker and up each warp turn.
    // (12-19: every boost area is a road-wide strip that follows the road, pulsing forwards: 03-b-boost-strip.js)
    {
      S.pads = [];
      const zone = (k0, k1, full) => {
        S.pads.push({ k0: ((k0 % N) + N) % N, len: k1 - k0, full });
        addTo(boostStrip({ k0, n: k1 - k0, half: ROAD_W - 0.3, color: full ? 0xffd23f : 0xffb020 }));
      };
      for (const name of ['Halo jump', 'Home jump']) { // the launch strip into each jump
        const sc = (def.sections || []).find(x => x.name === name); if (!sc) continue;
        zone(Math.round(sc.from * N) - Math.round(90 / SPACING), Math.round(sc.from * N), true);
      }
      for (const g of S.gaps) zone(g.k0 - Math.round((S.kick + 34) / SPACING), g.k0 - Math.round((S.kick + 4) / SPACING), false); // kicker run-ins: up to full speed, no more (faster cars spun out over the gaps)
      S.chev = null;
    }
    // the halo jump: a dotted line of light across space shows where the tractor line carries you, a launch
    // lip at the end of the road and a landing deck glowing on the other halo
    for (const J of S.jumps) {
      const { k0, len } = J, dots = [], dm2 = new T.Object3D();
      for (let i = 2; i < len - 1; i += 2) for (const lat of [-4, 4]) { const k = (k0 + i) % N, p = trackPoint(k, lat, 0); dm2.position.copy(p); dm2.scale.setScalar(0.4); dm2.updateMatrix(); dots.push(dm2.matrix.clone()); }
      const dim = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.4, fog: false }), dots.length);
      dots.forEach((m, n) => dim.setMatrixAt(n, m)); addTo(dim);
      for (const [k, c] of [[k0, 0x3ee6ff], [(k0 + len) % N, 0x7dff9a]]) {
        const w = edgeW(k), bar = mesh(boxGeo, glow(c), ...at(k, 0, 0.1)); bar.scale.set(2 * w, 0.3, 1.6); bar.rotation.y = Math.atan2(TAN[k].x, TAN[k].z); bar.castShadow = false;
        for (const sg of [-1, 1]) { const b = mesh(new T.CylinderGeometry(0.6, 0.6, 7, 8), glow(c), ...at(k, sg * (w + 0.5), 3.5)); b.castShadow = false; }
      }
    }
  }
  // stars and planets: they turn with the ring too (28-starport.js), seen past the rims and overhead
  {
    const sky = new T.Group(); sky.userData.dynamic = true; addTo(sky);
    const n = 1800, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new T.Color();
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(a) * r * 4900; pos[i * 3 + 1] = u * 4900; pos[i * 3 + 2] = Math.sin(a) * r * 4900;
      c.setHSL(0.55 + rnd() * 0.15, 0.5, 0.6 + rnd() * 0.4); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    const stars = new T.Points(g, new T.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false })); stars.frustumCulled = false; stars.renderOrder = -21; sky.add(stars); // (background: drawn before the near world, which covers them)
    const planet = (r, cols, x, y, z, ring) => {
      const pc = document.createElement('canvas'); pc.width = 512; pc.height = 256;
      const px = pc.getContext('2d'); for (let yy = 0; yy < 256; yy += 8) { px.fillStyle = cols[(yy / 8 + Math.floor(Math.sin(yy * 0.13) * 2 + 2)) % cols.length]; px.fillRect(0, yy, 512, 8 + Math.sin(yy) * 3); }
      const t = new T.CanvasTexture(pc); t.colorSpace = T.SRGBColorSpace;
      const m = new T.Mesh(new T.SphereGeometry(r, 48, 32), new T.MeshBasicMaterial({ map: t, fog: false })); m.position.set(x, y, z); m.rotation.set(0.3, 0, 0.35); m.renderOrder = -21; sky.add(m);
      if (ring) { const rg = new T.Mesh(new T.RingGeometry(r * 1.3, r * 2, 64), new T.MeshBasicMaterial({ color: 0xe8d6b0, transparent: true, opacity: 0.5, side: T.DoubleSide, fog: false })); rg.position.copy(m.position); rg.rotation.set(1.2, 0.3, 0); sky.add(rg); }
    };
    planet(600, ['#c97a4a', '#e0a46c', '#b5653b', '#f0c48c', '#9c5331', '#d98f5a'], 1900, 2600, 2700, true);
    planet(500, ['#2f6f9f', '#3d86b8', '#5aa7c9', '#244d73', '#6fc0d8'], -2600, -1800, 2900, false);
    planet(260, ['#8a5fc9', '#a982e0', '#6c45a8', '#c3a6ef'], 3800, 300, 1500, false);
    // the world the halo orbits (Quentin, 12-19: "a bigger model of a planet nearby, as if we're coasting in the
    // orbit of a nearby world"): oceans, continents, ice caps and clouds, lit by the far sun with a soft line
    // between day and night, city lights on the night side and a thin blue glow of air round the edge
    // (12-21 16:22, Quentin: the giant Earth "is not working at all... remove the Earth"; the moon and the rest of
    // the sky stay. TUNING.starport.world = 1 brings it back.)
    S.world = TUNING.starport.world ? spWorld(sky) : null;
    S.sky = sky;
  }
  // ships out in space past the rims: freighters cruising alongside, fighters overtaking, some swooping over the top
  {
    S.outside = [];
    const hullM = new T.MeshLambertMaterial({ color: 0x9aa3bd, emissive: 0x1a2030, fog: false }), darkM = new T.MeshLambertMaterial({ color: 0x3b4152, fog: false });
    const jetM = new T.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, fog: false });
    const pinkM = new T.MeshBasicMaterial({ color: 0xff4fa0, fog: false });
    const part = (g, geo, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
    const freighter = len => { const g = new T.Group(); // nose along +x
      part(g, boxGeo, hullM, 0, 0, 0, len, len * 0.16, len * 0.22);
      for (let i = 0; i < 5; i++) part(g, boxGeo, i % 2 ? darkM : hullM, -len * 0.3 + i * len * 0.14, len * 0.13, 0, len * 0.11, len * 0.1, len * 0.18); // containers
      part(g, boxGeo, darkM, len * 0.42, len * 0.1, 0, len * 0.12, len * 0.12, len * 0.14); // bridge
      for (const s of [-1, 1]) { const j = part(g, new T.ConeGeometry(1, 1, 10, 1, true), jetM, -len * 0.5 - len * 0.12, 0, s * len * 0.06, len * 0.05, len * 0.25, len * 0.05); j.rotation.z = Math.PI / 2; }
      for (let i = 0; i < 6; i++) part(g, boxGeo, pinkM, -len * 0.4 + i * len * 0.16, -len * 0.08, len * 0.112, len * 0.03, len * 0.015, 0.3);
      return g; };
    const fighter = () => { const g = new T.Group();
      const b = part(g, new T.ConeGeometry(1, 1, 4), hullM, 0, 0, 0, 1.8, 9, 1); b.rotation.z = -Math.PI / 2;
      part(g, boxGeo, pinkM, -1.5, 0, 0, 2.5, 0.2, 9);
      const j = part(g, new T.ConeGeometry(1, 1, 8, 1, true), jetM, -6.5, 0, 0, 0.8, 5, 0.8); j.rotation.z = Math.PI / 2;
      return g; };
    // { g, side (-1 open side of run 1, +1 open side of run 2), off (m along x from the camera), v (m/s relative to the camera), y, out (m beyond the rim), swoop }
    const add = (g, o) => { g.userData.dynamic = true; addTo(g); S.outside.push({ g, ...o }); };
    add(freighter(160), { side: -1, off: 300, v: -6, y: -10, out: 110 });
    add(freighter(110), { side: 1, off: -500, v: 9, y: 25, out: 140 });
    add(freighter(220), { side: -1, off: -1200, v: 4, y: 60, out: 320 });
    { const sg = freighter(280); sg.userData.dynamic = true; sg.visible = false; addTo(sg); S.sweepShip = { g: sg }; } // the ship alongside in the U-bend wide shot (28-starport.js)
    for (let i = 0; i < 6; i++) add(fighter(), { side: i % 2 ? 1 : -1, off: -800 + i * 330, v: 30 + i * 6, y: -20 + i * 9, out: 50 + i * 25, swoop: i % 3 === 0 });
  }
  // a sign on the launch pad
  const wk = Math.round(14 / SPACING), wp = trackPoint(wk, edgeW(wk) + 2.5);
  for (const o of [-1.6, 1.6]) mesh(boxGeo, mat(0x9aa3bd), wp.x + NRM[wk].x * o, P[wk].y + 1.4, wp.z + NRM[wk].z * o).scale.set(0.25, 2.8, 0.25);
  const ws = new T.Mesh(new T.PlaneGeometry(4.6, 2.9), new T.MeshBasicMaterial({ map: signTexture(['STARPORT', 'LOOP'], '#ff4fa0', '#10132a'), side: T.DoubleSide }));
  ws.position.set(wp.x, P[wk].y + 3.6, wp.z); ws.rotation.y = Math.atan2(TAN[wk].x, TAN[wk].z) + Math.PI; addTo(ws); // faces the oncoming cars

  themeTick = (dt, t) => starportTick(dt, t);
};
window.__starport = STARPORT; // for tests and the track preview tool
