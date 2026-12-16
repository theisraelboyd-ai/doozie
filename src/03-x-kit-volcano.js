// ---------- Volcano Run (Quentin's camera showpiece) ----------
// Two laps spiralling up the outside of the volcano, into the crater past the lava lake, and home
// down the lava tube. On lap three the crater erupts: the tube floods, a ramp opens in the south
// rim and you launch over the edge and plunge straight down the face, over the start straight on
// a bridge, round the black-sand beach and back to the start. It settles, and every third lap it
// blows again.
//
// How the route changes every third lap: the engine has one closed loop of samples (P[]), so this
// track's loop is three laps long ("lapsPerLoop: 3"): lap 1 (tube), lap 2 (tube), lap 3 (plunge).
// The parts the laps share (start straight, spiral, crater) are laid down three times on exactly
// the same spot, and a car always follows its own copy because nearestIdx() only looks a few
// samples either side of where the car already is. Laps are cut at def.lapStarts (19-modes).
// Roads cross over and under each other the same way: the tube passes under the spiral, the plunge
// crosses the spiral and flies over the start straight on a bridge.
//
// Layout: the volcano is centred on (0, 0). The spiral starts at ground level due south and climbs
// anticlockwise one and a half turns, from 180 m out to 72 m out and 60 m up, ending due north.
const VOLC = {
  R0: 180, R1: 72, TURN: 540, PHI0: -90, TOP: 60, // the spiral: outer and inner radius, degrees turned, start angle, height at the top
  RIM_R: 50, RIM_Y: 66,         // crater rim
  FLOOR_R: 38, FLOOR_Y: 44,     // caldera floor
  LAKE: { x: 12, z: -2, r: 14, y: 43.2 }, // the lava lake, beside the crater road
  crater: { x: 12, y: 43.2, z: -2 }, // where lava bombs come from (18-weapons)
  START_X: -100, ROW_Z: -180,   // start line on the straight along the south foot
  MERGE_X: -160,                // where the tube and the beach loop join the straight (60 m before the line)
  lapStarts: [0, 0, 0],         // sample fractions where laps 2 and 3 begin (filled in by volcanoLayout)
  forkK: [0, 0, 0],             // sample index of the crater fork on each lap
  legB: [0, 0],                 // sample range of the eruption leg (fork to merge), lap 3
  side: null,                   // per sample: 'wallL', 'wallR', 'walls' or '' (edges that bounce instead of dropping you)
  phase: 'calm', erupted: 0,    // set by 28-volcano.js
};
const volEase = u => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI); // 0..1, flat at both ends, steepest mid-climb (2x average)
function volSpiral(s) { // s = degrees along the spiral -> {x, z, y, r}
  const u = s / VOLC.TURN, r = VOLC.R0 - (VOLC.R0 - VOLC.R1) * u, a = (VOLC.PHI0 + s) * Math.PI / 180;
  return { x: r * Math.cos(a), z: r * Math.sin(a), y: VOLC.TOP * volEase(u), r };
}

// turtle pieces from a pose, same language as expandPath: ['S', len, opts] / ['L'|'R', deg, radius, opts]
function volTurtle(pose, pieces, step = 2) {
  let { x, z, h, y } = pose, d = 0;
  const pts = [], segs = [];
  for (const s of pieces) {
    const o = (s[0] === 'S' ? s[2] : s[3]) || {};
    const len = s[0] === 'S' ? s[1] : Math.abs(s[1]) * Math.PI / 180 * s[2];
    const turn = s[0] === 'S' ? 0 : (s[0] === 'L' ? 1 : -1) * s[1] * Math.PI / 180 / len;
    const y0 = y, y1 = o.y === undefined ? y : o.y, n = Math.max(1, Math.ceil(len / step));
    for (let k = 1; k <= n; k++) {
      const ds = len / n, hm = h + turn * ds / 2;
      x += Math.cos(hm) * ds; z += Math.sin(hm) * ds; h += turn * ds; d += ds;
      const u = k / n, e = u * u * (3 - 2 * u);
      pts.push([x, z, y0 + (y1 - y0) * e, d]);
    }
    y = y1;
    segs.push({ from: d - len, to: d, o });
  }
  return { pts, segs, end: { x, z, h, y }, length: d };
}

// The three-lap loop. Returns what expandPath returns ({ pts: [x, z, y, d], length, zones, sections })
// plus where each lap starts; buildTrack resamples it evenly into N samples.
function volcanoLayout(def) {
  const out = [], segs = [], legMark = [];
  let D = 0;
  const add = (pts, sg, base) => {
    for (const p of pts) out.push([p[0], p[1], p[2], base + p[3]]);
    for (const s of sg) segs.push({ from: base + s.from, to: base + s.to, o: s.o });
  };
  // shared front: start line -> straight -> spiral -> crater notch -> past the lava lake -> fork
  const front = () => {
    const pts = [], sg = [];
    let d = 0, px = VOLC.START_X, pz = VOLC.ROW_Z;
    const push = (x, z, y) => { d += Math.hypot(x - px, z - pz); px = x; pz = z; pts.push([x, z, y, d]); };
    const s0 = volSpiral(0);
    for (let x = VOLC.START_X + 2; x < s0.x; x += 2) push(x, VOLC.ROW_Z, 0);
    sg.push({ from: 0, to: d, o: { name: 'Start straight' } });
    const climbFrom = d;
    for (let s = 0; s <= VOLC.TURN + 1e-6; s += 0.75) { const p = volSpiral(s); push(p.x, p.z, p.y); }
    // name the spiral in thirds for the camera: the foot, round the back, the top ring
    const spiralLen = d - climbFrom;
    sg.push({ from: climbFrom, to: climbFrom + spiralLen / 3, o: { name: 'The climb' } });
    sg.push({ from: climbFrom + spiralLen / 3, to: climbFrom + spiralLen * 2 / 3, o: { name: 'Round the back' } });
    sg.push({ from: climbFrom + spiralLen * 2 / 3, to: d, o: { name: 'Top ring' } });
    const a = pts[pts.length - 2], b = pts[pts.length - 1];
    const h0 = Math.atan2(b[1] - a[1], b[0] - a[0]), turn = ((1.5 * Math.PI - h0) * 180 / Math.PI + 720) % 360; // turn in to head due south
    const t = volTurtle({ x: b[0], z: b[1], h: h0, y: b[2] }, [
      ['L', turn, 22, { y: 58, name: 'Crater notch', narrow: true }],
      ['S', 12, { y: 50 }],
      ['S', 60, { y: 46, name: 'Lava lake' }],
    ]);
    for (const p of t.pts) pts.push([p[0], p[1], p[2], d + p[3]]);
    for (const s of t.segs) sg.push({ from: d + s.from, to: d + s.to, o: s.o });
    return { pts, sg, end: t.end, length: d + t.length };
  };
  // the two ways home from the fork, each ends heading east at the merge point on the start straight
  const tube = [
    ['R', 70, 40, { y: 37, name: 'Lava tube' }],
    ['S', 130, { y: 2 }],
    ['L', 160, 40, { y: 0, name: 'Tube mouth' }],
  ];
  const plunge = [
    ['S', 16, { y: 54, name: 'Eruption ramp' }],
    ['S', 70, { y: 47, name: 'The plunge' }],
    ['S', 16],
    ['S', 56, { y: 8 }],
    ['S', 16, { name: 'Bridge' }],
    ['S', 40, { y: 0 }],
    ['R', 90, 40, { name: 'Black sand beach' }],
    ['S', 100],
    ['R', 90, 40],
    ['S', 16],
    ['R', 90, 40],
  ];
  const tail = () => { // merge point -> start line
    const pts = [];
    for (let x = VOLC.MERGE_X + 2, d = 2; x <= VOLC.START_X + 1e-6; x += 2, d += 2) pts.push([x, VOLC.ROW_Z, 0, d]);
    return { pts, sg: [{ from: 0, to: VOLC.START_X - VOLC.MERGE_X, o: { name: 'Home straight' } }], length: VOLC.START_X - VOLC.MERGE_X };
  };
  const lapStartD = [];
  for (let lap = 0; lap < 3; lap++) {
    lapStartD.push(D);
    const f = front();
    add(f.pts, f.sg, D); D += f.length;
    legMark.push({ forkD: D });
    // the leg, then spread its closing gap along it so it meets the merge point exactly
    const leg = volTurtle(f.end, lap < 2 ? tube : plunge);
    const gx = VOLC.MERGE_X - leg.end.x, gz = VOLC.ROW_Z - leg.end.z;
    for (const p of leg.pts) { const w = p[3] / leg.length; p[0] += gx * w; p[1] += gz * w; p[2] = Math.max(0, p[2] * (1 - w * w * w)); }
    if (!volcanoLayout.quiet && (Math.hypot(gx, gz) > 8)) console.warn('Volcano Run: leg', lap, 'closing gap', gx.toFixed(1), gz.toFixed(1), 'fork', f.end.x.toFixed(1), f.end.z.toFixed(1), (f.end.h * 180 / Math.PI).toFixed(1));
    add(leg.pts, leg.segs, D); D += leg.length;
    legMark[lap].mergeD = D;
    const t = tail();
    add(t.pts, t.sg, D); D += t.length;
  }
  out.pop(); // the last point is the start line again
  const zones = [], sections = [];
  for (const s of segs) if (s.o.narrow) zones.push({ type: 'narrow', from: s.from / D, to: s.to / D });
  const named = segs.filter(s => s.o.name);
  named.forEach((s, k) => sections.push({ name: s.o.name, from: s.from / D, to: (k + 1 < named.length ? named[k + 1].from : D) / D }));
  def.lapStarts = lapStartD.map(d => d / D);
  def.legMarks = legMark.map(m => ({ fork: m.forkD / D, merge: m.mergeD / D }));
  return { pts: out, length: D, zones, sections };
}

TRACKS.push({
  id: 'volcano', name: 'Volcano Run', theme: 'volcano', samples: 2700, lapsPerLoop: 3, expand: volcanoLayout,
});
{ // plain points for track maps (vote screen): lap 1 plus the eruption leg
  const t = TRACKS[TRACKS.length - 1]; volcanoLayout.quiet = true;
  const ex = volcanoLayout(t), L = ex.length, a = t.lapStarts[1] * L, b0 = t.legMarks[2].fork * L, b1 = t.legMarks[2].merge * L;
  volcanoLayout.quiet = false;
  let last = -1e9; // a point every 20 m, like the other tracks
  t.points = ex.pts.filter(p => (p[3] < a || (p[3] > b0 && p[3] < b1)) && p[3] - last >= 20 && (last = p[3], true)).map(p => [p[0], p[1], p[2]]);
}

// ---------- Theme kit: Volcano Run ----------
// Dark basalt terraces cut into a cone, a caldera with a lava lake, a slot-canyon lava tube with
// rock arches over it, and a black-sand beach. Evening sky; the lava lights everything near it.
function volBaseHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r <= VOLC.FLOOR_R) return VOLC.FLOOR_Y;
  if (r <= VOLC.RIM_R) return VOLC.FLOOR_Y + (VOLC.RIM_Y - VOLC.FLOOR_Y) * smooth01((r - VOLC.FLOOR_R) / (VOLC.RIM_R - VOLC.FLOOR_R));
  let phi = Math.atan2(z, x) * 180 / Math.PI - VOLC.PHI0; phi = ((phi % 360) + 360) % 360;
  const rings = [];
  for (let s = phi; s <= VOLC.TURN; s += 360) rings.push(volSpiral(s)); // outer ring first
  const W = ROAD_W + SHOULDER;
  // inside the innermost ring: the cone rises to the rim
  const inner = rings[rings.length - 1];
  if (r < inner.r - W) return inner.y + (VOLC.RIM_Y - inner.y) * smooth01((inner.r - W - r) / Math.max(1, inner.r - W - VOLC.RIM_R));
  for (let k = 0; k < rings.length; k++) {
    const g = rings[k];
    if (Math.abs(r - g.r) <= W) return g.y; // a ledge: the road and its verge
    if (k + 1 < rings.length && r < g.r - W && r > rings[k + 1].r + W) { // the cliff up to the next ring in
      const h = rings[k + 1];
      return g.y + (h.y - g.y) * smooth01((g.r - W - r) / (g.r - h.r - 2 * W));
    }
  }
  // outside the outermost ring: down to the plain
  const o = rings[0];
  return Math.max(0, o.y - (r - o.r - W) * 0.9);
}

function volRibbon(k0, k1, inner, outer, y, colorFn, mat) { // a ribbon along samples k0..k1 (no wrap)
  const pos = [], col = [], idx = [];
  for (let k = k0, n = 0; k <= k1; k++, n++) {
    const p = P[k], q = NRM[k], a = inner(k), b = outer(k);
    pos.push(p.x + q.x * a, p.y + y, p.z + q.z * a, p.x + q.x * b, p.y + y, p.z + q.z * b);
    const c = colorFn(k, n); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (k < k1) { const j = n * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, mat || new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.85, metalness: 0 }));
  m.receiveShadow = true;
  return addTo(m);
}

KITS.volcano = function (def) {
  curTrack.fallText = 'fell off the volcano';
  curTrack.sky = { fancy: 0x6d6f9c, simple: 0x7a7aa8, fogNear: 420, fogFar: 1300 };
  const K = f => Math.round(f * N);
  const lap1 = K(def.lapStarts[1]), forkC = K(def.legMarks[2].fork), mergeC = K(def.legMarks[2].merge);
  VOLC.lapStarts = def.lapStarts.slice();
  VOLC.forkK = def.legMarks.map(m => K(m.fork));
  VOLC.legB = [forkC, mergeC];
  const secs = def.sections || [];
  const inSec = (k, name) => { const f = k / N; return secs.some(s => s.name === name && f >= s.from && f < s.to); };
  // which edges are walls (bounce) and which drop you off (knock-out). Left = towards the mountain on the spiral.
  VOLC.side = new Array(N).fill('');
  for (let k = 0; k < N; k++) {
    if (inSec(k, 'The climb') || inSec(k, 'Round the back') || inSec(k, 'Top ring')) VOLC.side[k] = 'wallL';
    else if (inSec(k, 'Crater notch') || inSec(k, 'Lava tube') || inSec(k, 'Tube mouth')) VOLC.side[k] = 'walls';
    else if (inSec(k, 'Lava lake')) VOLC.side[k] = 'wallR'; // the lake is on the left: no wall
  }
  // the first 60 m of each leg: a wall on the side where the other leg branches off
  for (let lap = 0; lap < 3; lap++) {
    const f = VOLC.forkK[lap];
    for (let k = f - Math.round(10 / SPACING); k < f + Math.round(60 / SPACING); k++) { const j = (k + N) % N; VOLC.side[j] = lap < 2 ? (VOLC.side[j] === 'walls' ? 'walls' : 'wallL') : 'wallR'; }
  }

  // ---- the ground: base cone, with every road cut or filled into it ----
  const draw = [[0, lap1 - 1], [forkC, mergeC]]; // sample ranges drawn (lap 1 is the whole shared road + the tube)
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of P) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const G = 3, x0 = minX - 90, z0 = minZ - 90, nx = Math.ceil((maxX - minX + 180) / G), nz = Math.ceil((maxZ - minZ + 180) / G);
  const hs = new Float32Array((nx + 1) * (nz + 1)), foot = new Float32Array(hs.length).fill(1e9), blend = new Float32Array(hs.length).fill(1e9);
  for (let a = 0; a <= nz; a++) for (let b = 0; b <= nx; b++) hs[a * (nx + 1) + b] = volBaseHeight(x0 + b * G, z0 + a * G);
  // stamp each road sample: under the road and verge the ground sits just below the road, then blends
  // back to the mountain over MARGIN metres. Where roads overlap the lower one wins (bridges float).
  const MARGIN = 5;
  for (const [k0, k1] of draw) for (let k = k0; k <= k1; k++) {
    const p = P[k], e = ROAD_W + SH[k], wall = VOLC.side[k] === 'walls' ? 1.5 : MARGIN, R = e + wall;
    const b0 = Math.max(0, Math.floor((p.x - R - x0) / G)), b1 = Math.min(nx, Math.ceil((p.x + R - x0) / G));
    const a0 = Math.max(0, Math.floor((p.z - R - z0) / G)), a1 = Math.min(nz, Math.ceil((p.z + R - z0) / G));
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      const vx = x0 + b * G - p.x, vz = z0 + a * G - p.z;
      const lat = Math.abs(vx * NRM[k].x + vz * NRM[k].z), al = vx * TAN[k].x + vz * TAN[k].z;
      if (Math.abs(al) > SPACING + G || lat > R) continue;
      const j = a * (nx + 1) + b, ry = p.y + al * GRADE[k] - 0.35; // the road's height carried along its slope to this point
      if (lat <= e) foot[j] = Math.min(foot[j], ry);
      else blend[j] = Math.min(blend[j], ry + (hs[j] - ry) * smooth01((lat - e) / wall));
    }
  }
  for (let j = 0; j < hs.length; j++) { if (foot[j] < 1e9) hs[j] = foot[j]; else if (blend[j] < 1e9) hs[j] = blend[j]; }
  VOLC.ground = (x, z) => { // terrain height anywhere on the mesh (bilinear)
    const fb = (x - x0) / G, fa = (z - z0) / G, b = Math.max(0, Math.min(nx - 1, Math.floor(fb))), a = Math.max(0, Math.min(nz - 1, Math.floor(fa)));
    const u = Math.min(1, Math.max(0, fb - b)), v = Math.min(1, Math.max(0, fa - a)), j = a * (nx + 1) + b;
    return (hs[j] * (1 - u) + hs[j + 1] * u) * (1 - v) + (hs[j + nx + 1] * (1 - u) + hs[j + nx + 2] * u) * v;
  };
  const pos = [], col = [], idx = [], c = new T.Color();
  const cAsh = new T.Color(0x4a4040), cRock = new T.Color(0x2b2424), cSand = new T.Color(0x2e2b2b), cHot = new T.Color(0x7a2a12), cMoss = new T.Color(0x46523a);
  for (let a = 0; a <= nz; a++) for (let b = 0; b <= nx; b++) {
    const j = a * (nx + 1) + b, h = hs[j], x = x0 + b * G, z = z0 + a * G;
    const hx = hs[a * (nx + 1) + Math.min(nx, b + 1)] - hs[a * (nx + 1) + Math.max(0, b - 1)];
    const hz = hs[Math.min(nz, a + 1) * (nx + 1) + b] - hs[Math.max(0, a - 1) * (nx + 1) + b];
    const steep = Math.hypot(hx, hz) / (2 * G), r = Math.hypot(x, z);
    c.copy(h < 1 ? cSand : cAsh).lerp(cMoss, smooth01((h - 2) / 6) * (1 - smooth01((h - 30) / 10)) * 0.35);
    c.lerp(cRock, smooth01((steep - 0.5) / 0.5));
    if (r < VOLC.RIM_R + 6) c.lerp(cHot, 0.55 * (1 - smooth01((r - VOLC.FLOOR_R) / 18)));
    pos.push(x, h, z); col.push(c.r, c.g, c.b);
    if (a < nz && b < nx) idx.push(j, j + nx + 1, j + 1, j + 1, j + nx + 1, j + nx + 2);
  }
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  tg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  tg.setIndex(idx); tg.computeVertexNormals();
  const terrain = new T.Mesh(tg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  terrain.receiveShadow = true; addTo(terrain);
  // black-sand plain and the sea beyond the mesh
  const plain = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: 0x2a2727, roughness: 1 }));
  plain.rotation.x = -Math.PI / 2; plain.position.y = -0.6; addTo(plain);
  waterNormal = makeWaterNormal(80);
  const sea = new T.Mesh(new T.RingGeometry(380, 3000, 64, 1), new T.MeshStandardMaterial({ color: 0x1d3c5a, roughness: 0.1, metalness: 0.1, normalMap: waterNormal, normalScale: new T.Vector2(0.5, 0.5) }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(-60, -0.3, -60); sea.receiveShadow = true; addTo(sea);

  // ---- the road: basalt tarmac, orange / black kerbs, drawn once for the shared parts ----
  const cRoad = new T.Color(0x34302f), cVerge = new T.Color(0x5b4a40), cOrange = new T.Color(0xff6a1f), cBlack = new T.Color(0x151212), cLine = new T.Color(0xe9dccb);
  const legMat = () => { const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); return m; };
  for (const [k0, k1] of draw) {
    const mat = k0 === forkC ? legMat : () => undefined;
    volRibbon(k0, k1, k => -(ROAD_W + SH[k]), k => ROAD_W + SH[k], 0, () => cVerge, mat());
    volRibbon(k0, k1, () => -ROAD_W, () => ROAD_W, 0.03, () => cRoad, mat());
    volRibbon(k0, k1, () => ROAD_W - 0.9, () => ROAD_W, 0.06, (k, i) => ((i >> 1) % 2 ? cOrange : cBlack), mat());
    volRibbon(k0, k1, () => -ROAD_W, () => -ROAD_W + 0.9, 0.06, (k, i) => ((i >> 1) % 2 ? cOrange : cBlack), mat());
    volRibbon(k0, k1, () => -0.2, () => 0.2, 0.05, (k, i) => ((i >> 2) % 2 ? cRoad : cLine), mat());
  }
  // bridge decks and piers wherever the road is well above the ground (spiral over the tube, plunge over the straight)
  const deckM = new T.MeshStandardMaterial({ color: 0x3a3532, roughness: 0.9 });
  for (const [k0, k1] of draw) for (let k = k0; k <= k1; k += 2) {
    const p = P[k], gy = VOLC.ground(p.x, p.z);
    if (p.y - gy < 3) continue;
    const yaw = Math.atan2(TAN[k].x, TAN[k].z), w = (ROAD_W + SH[k]) * 2;
    const d = new T.Mesh(boxGeo, deckM); d.scale.set(w, 1.2, SPACING * 2 + 0.2); d.position.set(p.x, p.y - 0.65, p.z); d.rotation.y = yaw; d.castShadow = d.receiveShadow = true; addTo(d);
  }
  // rock walls along the edges that bounce you (inner side of the spiral, the tube, the notch)
  const wallM = new T.MeshStandardMaterial({ color: 0x241e1d, roughness: 1, flatShading: true });
  for (const [k0, k1] of draw) for (let k = k0; k <= k1; k += 3) {
    const s = VOLC.side[k]; if (!s) continue;
    const yaw = Math.atan2(TAN[k].x, TAN[k].z);
    for (const sg of [1, -1]) {
      if (s === 'wallL' && sg < 0) continue; if (s === 'wallR' && sg > 0) continue;
      const w = sg * (ROAD_W + SH[k] + 0.6), m = new T.Mesh(boxGeo, wallM);
      m.scale.set(1.4, 1.6, SPACING * 3 + 0.3); m.position.set(P[k].x + NRM[k].x * w, P[k].y + 0.6, P[k].z + NRM[k].z * w); m.rotation.y = yaw; m.castShadow = true; addTo(m);
    }
  }
  // rock arches over the lava tube, so it reads as a tube from above without hiding the cars
  const archM = new T.MeshStandardMaterial({ color: 0x1d1716, roughness: 1, flatShading: true });
  for (let k = 0; k < lap1; k += Math.round(34 / SPACING)) {
    if (!inSec(k, 'Lava tube')) continue;
    const yaw = Math.atan2(TAN[k].x, TAN[k].z), gy = VOLC.ground(P[k].x + NRM[k].x * 20, P[k].z + NRM[k].z * 20);
    if (gy - P[k].y < 5) continue;
    const m = new T.Mesh(boxGeo, archM); m.scale.set((ROAD_W + SH[k]) * 2 + 6, 2.2, 3.5); m.position.set(P[k].x, P[k].y + 9, P[k].z); m.rotation.y = yaw; m.castShadow = true; addTo(m);
  }

  // ---- lava: the lake, glowing channels in the tube, the crater light ----
  const lavaM = new T.MeshStandardMaterial({ color: 0xff5a14, emissive: 0xff3d00, emissiveIntensity: 1.6, roughness: 0.6 });
  lavaM.userData.keep = true;
  const lake = new T.Mesh(new T.CircleGeometry(VOLC.LAKE.r, 40), lavaM);
  lake.rotation.x = -Math.PI / 2; lake.position.set(VOLC.LAKE.x, VOLC.LAKE.y, VOLC.LAKE.z); lake.userData.dynamic = true; addTo(lake);
  const craterLight = new T.PointLight(0xff6a1f, 2500, 160, 1.6); craterLight.position.set(VOLC.LAKE.x, VOLC.FLOOR_Y + 14, VOLC.LAKE.z); addTo(craterLight);
  for (let k = 0; k < lap1; k += 2) if (inSec(k, 'Lava tube')) for (const sg of [1, -1]) {
    const w = sg * (ROAD_W + SH[k] - 0.8), m = new T.Mesh(boxGeo, lavaM);
    m.scale.set(1.2, 0.1, SPACING * 2 + 0.1); m.position.set(P[k].x + NRM[k].x * w, P[k].y + 0.08, P[k].z + NRM[k].z * w); m.rotation.y = Math.atan2(TAN[k].x, TAN[k].z); addTo(m);
  }
  const tubeLight = new T.PointLight(0xff5a14, 900, 90, 1.6);
  { const k = Math.round((secs.find(s => s.name === 'Lava tube') || { from: 0 }).from * N) + Math.round(80 / SPACING); tubeLight.position.copy(trackPoint(k, 0, 6)); addTo(tubeLight); }

  // ---- the gates at the fork: cooled rock blocks the ramp on normal laps, a lava flow plugs the tube on eruption laps ----
  const gate = (k, lat, mat, w) => {
    const g = new T.Group(); g.userData.dynamic = true;
    const yaw = Math.atan2(TAN[k].x, TAN[k].z);
    for (let n = 0; n < 5; n++) {
      const m = new T.Mesh(new T.DodecahedronGeometry(2.2 + (n % 2) * 0.8), mat);
      m.position.set((n - 2) * w / 4.5, 1.2, 0); m.castShadow = true; g.add(m);
    }
    g.position.copy(trackPoint(k, lat, 0)); g.rotation.y = yaw; addTo(g); return g;
  };
  const rockM = new T.MeshStandardMaterial({ color: 0x2a2220, roughness: 1, flatShading: true });
  const plugM = new T.MeshStandardMaterial({ color: 0xff4d00, emissive: 0xff3300, emissiveIntensity: 1.8, roughness: 0.5, flatShading: true });
  VOLC.rampGate = gate(forkC + Math.round(14 / SPACING), 0, rockM, 18);   // across the eruption ramp
  VOLC.tubeGate = gate(VOLC.forkK[0] + Math.round(26 / SPACING), 0, plugM, 18); // across the tube entrance
  VOLC.tubeGate.visible = false;

  // ---- smoke column from the crater (grows before an eruption) ----
  const smokeTex = softTexture(70, 64, 62), smoke = [];
  for (let n = 0; n < 16; n++) {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: smokeTex, transparent: true, opacity: 0.55, depthWrite: false }));
    m.userData.dynamic = true; m.userData.detail = true; addTo(m);
    smoke.push({ m, ph: n / 16 });
  }
  VOLC.smoke = smoke; VOLC.lake = lake; VOLC.craterLight = craterLight; VOLC.lavaM = lavaM;
  // scattered boulders on the plain and the lower slopes
  const boulderM = new T.MeshStandardMaterial({ color: 0x2f2928, roughness: 1, flatShading: true });
  for (let n = 0; n < 120; n++) {
    const x = minX - 60 + rnd() * (maxX - minX + 120), z = minZ - 60 + rnd() * (maxZ - minZ + 120);
    if (minTrackDist(x, z) < ROAD_W + SHOULDER + 6) continue;
    const m = new T.Mesh(new T.DodecahedronGeometry(1 + rnd() * 2.5), boulderM);
    m.position.set(x, VOLC.ground(x, z) + 0.5, z); m.rotation.set(rnd() * 3, rnd() * 3, 0); m.castShadow = true; addTo(m);
  }
  themeTick = (dt, t) => { if (typeof volcanoTick === 'function') volcanoTick(dt, t); };
};
