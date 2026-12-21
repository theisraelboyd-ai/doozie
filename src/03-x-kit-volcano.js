// ---------- Volcano Run (Quentin's camera showpiece) ----------
// Quentin's pitch: on laps 1 and 2 you spiral up INSIDE the volcano to the centre at the top. On lap 3
// it blows: you cross a bridge out from the summit, jump over the rim and go straight down
// the outside edge, then loop round the foot of the mountain and back in through the crater gate to
// the start. It settles, and every third lap it blows again.
//
// So the whole three-lap cycle is ONE clean route with no forks: the track's loop of samples is three
// laps long (lapsPerLoop: 3) and the laps are cut at def.lapStarts (19-modes):
//   lap 1  start line outside the gate -> in through the crater wall -> first turn of the spiral
//   lap 2  the upper turns of the spiral, tightening to the summit vent in the middle
//   lap 3  the eruption: over the bridge, off the rim, down the outside, round the foot, back to the gate
// The only crossing is the bridge, high over one ring of the spiral.
//
// Layout: the volcano is centred on (0, 0). A terraced cone stands inside the crater, ringed by a lava
// moat and the crater wall (rim 74 m up). The spiral climbs anticlockwise from the foot of the cone
// (175 m out) to the summit (40 m out, 60 m up), 1.75 turns around a lava vent in the very middle.
const VOLC = {
  R0: 175, R1: 40, TURN: 630, TOP: 60, // the spiral: outer and inner radius, degrees turned, height at the top
  GATE: -150,                    // bearing of the crater gate and the start of the spiral (degrees, x = cos, z = sin)
  WALL_IN: 206, RIM_R: 240, RIM_Y: 74, FOOT_R: 370, // crater wall: inner foot, rim, outer foot
  MOAT_Y: -3,                    // the lava moat round the foot of the cone, inside the crater wall (lava surface 1.4 m above)
  MOAT_FLOOR: -11,               // the ground under the lava: deep, so the banks cross the lava surface steeply (no saw-tooth edge)
  VENT_R: 18, VENT_Y: 56,        // the lava vent in the middle of the summit
  crater: { x: 0, y: 56, z: 0 }, // where lava bombs and fountains come from (18-weapons)
  lapStarts: [0, 0, 0],          // sample fractions where laps 2 and 3 begin (filled in by volcanoLayout)
  bridgeK: [0, 0],               // sample range of the eruption bridge
  PLANKS: [[95, 128], [300, 330]], // the two plank bridges on the spiral (degrees along it): one on lap 1, one on lap 2
  BERM: 2.4,                     // berm height on the outside of bends (it keeps you on the road)
  side: null,                    // per sample: { L, R } edge types: 'wall' (bounce), 'berm' (banked: carries you round) or 'drop' (knock-out)
  phase: 'calm', erupted: 0,     // set by 28-volcano.js
};
const turnOutDeg = def => def.turnOut || 90;
// lay a box along the road at sample k: yawed with the road AND pitched with its slope, so walls, decks
// and rails follow a steep hill instead of stepping down it in level blocks (they stuck out like stairs)
function volAlong(m, k, len) {
  const g = GRADE[k] || 0;
  m.rotation.order = 'YXZ'; m.rotation.set(-Math.atan(g), Math.atan2(TAN[k].x, TAN[k].z), m.rotation.z);
  m.scale.z = len * Math.sqrt(1 + g * g);
  return m;
}
const volEase = u => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI); // 0..1, flat at both ends, steepest mid-climb (2x average)
function volSpiral(s) { // s = degrees along the spiral -> {x, z, y, r}
  const u = s / VOLC.TURN, r = VOLC.R0 - (VOLC.R0 - VOLC.R1) * u, a = (VOLC.GATE + s) * Math.PI / 180;
  return { x: r * Math.cos(a), z: r * Math.sin(a), y: VOLC.TOP * volEase(u), r };
}

// turtle pieces from a pose, same language as expandPath: ['S', len, opts] / ['L'|'R', deg, radius, opts]
// opts.lin: height changes at a steady grade (no easing), so a steep piece after a flat one is a jump lip
function volTurtle(pose, pieces, step = 2) {
  let { x, z, h, y } = pose, d = 0;
  const pts = [], segs = [];
  for (const s of pieces) {
    const o = (s[0] === 'S' ? s[2] : s[3]) || {};
    const len = s[0] === 'S' ? s[1] : Math.abs(s[1]) * Math.PI / 180 * s[2];
    const turn = s[0] === 'S' ? 0 : (s[0] === 'L' ? 1 : -1) * s[1] * Math.PI / 180 / Math.max(1e-6, len);
    const y0 = y, y1 = o.y === undefined ? y : o.y, n = Math.max(1, Math.ceil(len / step));
    for (let k = 1; k <= n; k++) {
      const ds = len / n, hm = h + turn * ds / 2;
      x += Math.cos(hm) * ds; z += Math.sin(hm) * ds; h += turn * ds; d += ds;
      const u = k / n, e = o.lin ? u : u * u * (3 - 2 * u);
      pts.push([x, z, y0 + (y1 - y0) * e, d]);
    }
    y = y1;
    segs.push({ from: d - len, to: d, o });
  }
  return { pts, segs, end: { x, z, h, y }, length: d };
}

// The three-lap loop. Returns what expandPath returns ({ pts: [x, z, y, d], length, zones, sections });
// buildTrack resamples it evenly into N samples.
function volcanoLayout(def) {
  const pts = [], segs = [];
  let d = 0, px = 0, pz = 0;
  // the spiral, from the gate bearing at the foot of the cone up to the summit
  const s0 = volSpiral(0); px = s0.x; pz = s0.z; pts.push([s0.x, s0.z, s0.y, 0]);
  let lap2 = 0;
  const at = {}; // distance along the spiral at a few bearings (degrees along it)
  for (let s = 0.75; s <= VOLC.TURN + 1e-6; s += 0.75) {
    const p = volSpiral(s); d += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; pts.push([p.x, p.z, p.y, d]);
    if (!lap2 && s >= 170) lap2 = d; // lap 2 starts a third of a turn up, so laps 1 and 2 are about the same length
    for (const m of VOLC.PLANKS.flat()) if (at[m] === undefined && s >= m) at[m] = d;
  }
  const spiralLen = d;
  // rickety plank bridges over gaps in the ledge (lava below, no walls): the knock-off spots on the climb
  const [[pa0, pa1], [pb0, pb1]] = VOLC.PLANKS;
  segs.push({ from: 0, to: at[pa0], o: { name: 'The climb' } });
  segs.push({ from: at[pa0], to: at[pa1], o: { name: 'Plank bridge', rickety: true } });
  segs.push({ from: at[pa1], to: lap2, o: { name: 'The climb' } });
  segs.push({ from: lap2, to: at[pb0], o: { name: 'Upper rings' } });
  segs.push({ from: at[pb0], to: at[pb1], o: { name: 'Plank bridge', rickety: true } });
  segs.push({ from: at[pb1], to: spiralLen * 0.82, o: { name: 'Upper rings' } });
  segs.push({ from: spiralLen * 0.82, to: spiralLen, o: { name: 'Summit' } });
  // lap 3: turn out from the summit, over the bridge, off the rim, down the outside, round the foot,
  // back in through the gate. Its closing gap is spread over the run round the foot.
  const a = pts[pts.length - 2], b = pts[pts.length - 1], hEnd = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const outB = Math.atan2(b[1], b[0]); // bearing of the summit point: the bridge runs straight out along it
  const turnOut = (((hEnd - outB) * 180 / Math.PI) % 360 + 360) % 360; // right turn from the spiral's heading to straight out
  const rimDist = VOLC.RIM_R - Math.hypot(b[0], b[1]) - 22;
  def.turnOut = turnOut;
  const leg = [
    ['R', turnOut, 24, { y: VOLC.TOP + 1, name: 'Eruption bridge' }],
    ['S', rimDist, { y: VOLC.RIM_Y + 1 }],
    ['S', 8, { y: VOLC.RIM_Y + 2.5, name: 'Over the rim' }], // the lip
    ['S', 120, { y: 4, lin: true }],                          // straight down the outside edge (a jump off the lip)
    ['S', 30, { y: 0 }],
  ];
  // round the foot: a quarter turn onto the foot road, an arc anticlockwise round the mountain, a left
  // turn in through the crater gate, a straight through the wall and a right turn onto the spiral. The
  // arc's sweep and the gate straight are solved so the loop closes (coarse search, then a fine one).
  const foot = (sweep, gate) => [
    ['L', 90, 50, { name: 'Round the foot' }],
    ['L', sweep * 0.45, VOLC.FOOT_R + 50],
    ['L', sweep * 0.12, VOLC.FOOT_R + 50, { name: 'Mine trestle', rickety: true }], // a rickety wooden trestle over a ravine, through a mine shack
    ['L', sweep * 0.43, VOLC.FOOT_R + 50, { name: 'Round the foot' }],
    ['L', 90, 40, { name: 'Crater gate' }],
    ['S', gate],
    ['R', 90, 40],
  ];
  const pose = { x: b[0], z: b[1], h: hEnd, y: b[2] };
  const legEnd = volTurtle(pose, leg, 10).end;
  let best = { e: 1e18, sw: 60, g: 150 };
  const tryIt = (sw, g) => { const e = volTurtle(legEnd, foot(sw, g), 10).end, d = (e.x - s0.x) ** 2 + (e.z - s0.z) ** 2; if (d < best.e) best = { e: d, sw, g }; };
  for (let sw = 5; sw <= 300; sw += 5) for (let g = 20; g <= 320; g += 10) tryIt(sw, g);
  const c0 = best;
  for (let sw = c0.sw - 5; sw <= c0.sw + 5; sw += 0.25) for (let g = c0.g - 10; g <= c0.g + 10; g += 0.5) tryIt(sw, g);
  const t = volTurtle(pose, [...leg, ...foot(best.sw, best.g)]);
  const footFrom = t.segs[leg.length - 1].to;
  // close the gap: spread it over the run round the foot and in through the gate
  const gx = s0.x - t.end.x, gz = s0.z - t.end.z;
  if (!volcanoLayout.quiet && Math.hypot(gx, gz) > 25) console.warn('Volcano Run: closing gap', gx.toFixed(1), gz.toFixed(1));
  for (const p of t.pts) if (p[3] > footFrom) { const w = (p[3] - footFrom) / (t.length - footFrom), e = w * w * (3 - 2 * w); p[0] += gx * e; p[1] += gz * e; }
  t.pts.pop(); // the last point is the spiral start again
  for (const p of t.pts) pts.push([p[0], p[1], p[2], spiralLen + p[3]]);
  for (const s of t.segs) segs.push({ from: spiralLen + s.from, to: spiralLen + s.to, o: s.o });
  const L = spiralLen + t.length;
  // the start line: on the gate straight, outside the crater wall
  const gateSeg = t.segs.find(x => x.o.name === 'Crater gate'), startD = spiralLen + gateSeg.to + 10;
  // rotate everything so distance 0 is the start line
  const rot = v => ((v - startD) % L + L) % L;
  const out = pts.map(p => [p[0], p[1], p[2], rot(p[3])]).sort((p, q) => p[3] - q[3]);
  const named = segs.filter(s => s.o.name).map(s => ({ name: s.o.name, from: rot(s.from) })).sort((p, q) => p.from - q.from);
  if (named[0].from > 1) named.unshift({ name: 'Crater gate', from: 0 });
  // rickety sections: narrow verges (03-track zones) and no walls; def.rickety lists them as lap fractions
  const zones = [];
  def.rickety = segs.filter(x => x.o.rickety).map(x => ({ name: x.o.name, from: rot(x.from) / L, to: rot(x.to) / L }));
  for (const z of def.rickety) zones.push({ type: 'narrow', from: z.from, to: z.to });
  const sections = named.map((s, k) => ({ name: s.name, from: s.from / L, to: (k + 1 < named.length ? named[k + 1].from : L) / L }));
  def.lapStarts = [0, rot(lap2) / L, rot(spiralLen) / L];
  def.bridge = [rot(spiralLen) / L, rot(spiralLen + t.segs[2].from) / L];
  def.lip = rot(spiralLen + t.segs[2].to) / L;
  return { pts: out, length: L, zones, sections };
}

TRACKS.push({
  id: 'volcano', name: 'Volcano Run', theme: 'volcano', samples: 1400, lapsPerLoop: 3, expand: volcanoLayout,
});
{ // plain points for track maps (vote screen), every 20 m
  const t = TRACKS[TRACKS.length - 1]; volcanoLayout.quiet = true;
  const ex = volcanoLayout(t); volcanoLayout.quiet = false;
  let last = -1e9;
  t.points = ex.pts.filter(p => p[3] - last >= 20 && (last = p[3], true)).map(p => [p[0], p[1], p[2]]);
}

// ---------- Theme kit: Volcano Run ----------
// Inside the crater: a dark terraced cone with the road spiralling up it, a lava moat round its foot,
// a lava vent at the summit, and the crater wall all round. Outside: ash slopes down to a black-sand
// plain. Evening sky; the lava lights everything near it.
function volBaseHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r <= VOLC.VENT_R) return VOLC.VENT_Y - 6;
  // the crater wall and the outside of the mountain
  if (r >= VOLC.WALL_IN) {
    if (r <= VOLC.RIM_R) return VOLC.MOAT_FLOOR + (VOLC.RIM_Y - VOLC.MOAT_FLOOR) * smooth01((r - VOLC.WALL_IN) / (VOLC.RIM_R - VOLC.WALL_IN));
    return Math.max(0, VOLC.RIM_Y * (1 - Math.pow(Math.min(1, (r - VOLC.RIM_R) / (VOLC.FOOT_R - VOLC.RIM_R)), 0.8)));
  }
  let phi = Math.atan2(z, x) * 180 / Math.PI - VOLC.GATE; phi = ((phi % 360) + 360) % 360;
  const rings = [];
  for (let s = phi; s <= VOLC.TURN; s += 360) rings.push(volSpiral(s)); // outer ring first
  const W = ROAD_W + SHOULDER;
  if (!rings.length) return VOLC.MOAT_FLOOR;
  // between the outermost ring and the crater wall: a short steep bank down into the lava moat
  const o = rings[0];
  if (r > o.r + W) return o.y + (VOLC.MOAT_FLOOR - o.y) * smooth01((r - o.r - W) / 6);
  // inside the innermost ring: up to a flat summit plateau just BELOW the summit road (Quentin, B48: the
  // old dome buried the road at the top so you couldn't see the turn), then down into the vent
  const inner = rings[rings.length - 1];
  if (r < inner.r - W) {
    const plateau = VOLC.TOP - 1.5;
    if (r < VOLC.VENT_R + 6) return VOLC.VENT_Y - 6 + (plateau - VOLC.VENT_Y + 6) * smooth01((r - VOLC.VENT_R) / 6);
    return Math.min(plateau, inner.y + (plateau - inner.y) * smooth01((inner.r - W - r) / Math.max(1, inner.r - W - (VOLC.R1 + W))));
  }
  for (let k = 0; k < rings.length; k++) {
    const g = rings[k];
    if (Math.abs(r - g.r) <= W) return g.y; // a ledge: the road and its verge
    if (k + 1 < rings.length && r < g.r - W && r > rings[k + 1].r + W) { // the cliff up to the next ring in
      const h = rings[k + 1];
      return g.y + (h.y - g.y) * smooth01((g.r - W - r) / (g.r - h.r - 2 * W));
    }
  }
  return o.y;
}

function volRibbon(k0, k1, inner, outer, y, colorFn) { // a ribbon along samples k0..k1 (wraps past N)
  const pos = [], col = [], idx = [];
  for (let i = k0, n = 0; i <= k1; i++, n++) {
    const k = ((i % N) + N) % N, p = P[k], q = NRM[k], a = inner(k), b = outer(k);
    pos.push(p.x + q.x * a, p.y + y, p.z + q.z * a, p.x + q.x * b, p.y + y, p.z + q.z * b);
    const c = colorFn(k, n); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < k1) { const j = n * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.85, metalness: 0 }));
  m.receiveShadow = true;
  return m;
}

KITS.volcano = function (def) {
  curTrack.fallText = 'fell into the lava';
  curTrack.sky = { fancy: 0x6d6f9c, simple: 0x7a7aa8, fogNear: 520, fogFar: 1500 };
  const K = f => Math.round(f * N) % N;
  VOLC.lapStarts = def.lapStarts.slice(); VOLC.fresh = true; // 28-volcano.js starts the volcano sleepy
  const br0 = K(def.bridge[0]), br1 = K(def.bridge[1]), br1u = br1 < br0 ? br1 + N : br1;
  VOLC.bridgeK = [br0, br1];
  const secs = def.sections || [];
  const inSec = (k, ...names) => { const f = k / N; return secs.some(s => names.includes(s.name) && f >= s.from && f < s.to); };
  const bridgeIn = k => { const u = k < br0 ? k + N : k; return u >= br0 && u < br1u; };
  // Edges (Quentin, B56: falling off all the time is annoying): every edge keeps you on, with a berm on the
  // outside of bends and a low rock wall elsewhere, except the rickety sections (plank bridges, mine
  // trestle), which have no sides at all: those are the places you can be knocked off.
  // L is the +NRM side (the inside of a left-hand bend).
  const rick = k => { const f = k / N; return (def.rickety || []).some(z => z.from < z.to ? f >= z.from && f < z.to : f >= z.from || f < z.to); };
  VOLC.rickety = rick;
  // burning bridges (28-volcano.js): the plank bridges and the trestle lose planks as the volcano wakes up.
  // Each is cut into 10 m pieces; every other piece (never the ends) can burn away from one side, the sides
  // taking turns, in three steps. VOLC.CUTS[d] = the share of the half-width left on that side at damage d.
  VOLC.CUTS = [1, 0.65, 0.42, 0.25]; // at the worst there's still a strip down the middle, a bit wider than a car
  VOLC.hole = new Array(N).fill(null); VOLC.rickBridges = [];
  for (const z of def.rickety || []) {
    const k0 = K(z.from), k1 = K(z.to), br = { name: z.name, k0, k1, dmg: 0, chunks: [] }, n = Math.round(10 / SPACING);
    for (let a = k0, j = 0; a < k1; a += n, j++) {
      if (j % 2 === 0 || a + n > k1 - 2) continue;
      const ch = { k0: a, k1: a + n, side: (j >> 1) % 2 ? 1 : -1, strips: [], flames: [], br };
      for (let k = ch.k0; k <= ch.k1; k++) VOLC.hole[k] = ch;
      br.chunks.push(ch);
    }
    VOLC.rickBridges.push(br);
  }
  VOLC.side = new Array(N);
  for (let k = 0; k < N; k++) {
    if (rick(k)) { VOLC.side[k] = { L: 'drop', R: 'drop' }; continue; }
    const a = TAN[(k + N - 4) % N], b = TAN[(k + 4) % N], cross = a.x * b.z - a.z * b.x, bend = Math.abs(cross) / (8 * SPACING);
    const out = bend > 1 / 600 ? (cross > 0 ? 'R' : 'L') : '';
    VOLC.side[k] = { L: out === 'L' ? 'berm' : 'wall', R: out === 'R' ? 'berm' : 'wall' };
  }
  const isGate = k => inSec(k, 'Crater gate') && Math.hypot(P[k].x, P[k].z) > VOLC.WALL_IN - 12 && Math.hypot(P[k].x, P[k].z) < VOLC.RIM_R + 25;

  // ---- the ground: base mountain, with the road cut or filled into it ----
  const E = VOLC.FOOT_R + 120;
  const G = 3, x0 = -E, z0 = -E, nx = Math.ceil(2 * E / G), nz = nx;
  const hs = new Float32Array((nx + 1) * (nz + 1)), foot = new Float32Array(hs.length).fill(1e9), blend = new Float32Array(hs.length).fill(1e9);
  for (let a = 0; a <= nz; a++) for (let b = 0; b <= nx; b++) hs[a * (nx + 1) + b] = volBaseHeight(x0 + b * G, z0 + a * G);
  // stamp each road sample (except the bridge, which floats): under the road and verge the ground sits just
  // below the road, then blends back to the mountain over a few metres. Where roads overlap the lower one wins.
  const MARGIN = 5;
  for (let k = 0; k < N; k++) {
    if (bridgeIn(k) || rick(k)) continue; // bridges float over the ground
    const p = P[k], e = ROAD_W + SH[k], wall = isGate(k) ? 1.5 : MARGIN, R = e + wall;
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
  // the gaps under the rickety sections: lava below the plank bridges, a dark ravine under the trestle
  for (let k = 0; k < N; k++) {
    if (!rick(k)) continue;
    const p = P[k], e = ROAD_W + SH[k] + 7, inside = Math.hypot(p.x, p.z) < VOLC.WALL_IN, floor = inside ? VOLC.MOAT_FLOOR : -18;
    const b0 = Math.max(0, Math.floor((p.x - e - 8 - x0) / G)), b1 = Math.min(nx, Math.ceil((p.x + e + 8 - x0) / G));
    const a0 = Math.max(0, Math.floor((p.z - e - 8 - z0) / G)), a1 = Math.min(nz, Math.ceil((p.z + e + 8 - z0) / G));
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      const vx = x0 + b * G - p.x, vz = z0 + a * G - p.z, lat = Math.abs(vx * NRM[k].x + vz * NRM[k].z), al = Math.abs(vx * TAN[k].x + vz * TAN[k].z);
      if (al > SPACING + G) continue;
      const j = a * (nx + 1) + b;
      hs[j] = Math.min(hs[j], floor + (hs[j] - floor) * smooth01((lat - e) / 8));
    }
  }
  VOLC.ground = (x, z) => { // terrain height anywhere on the mesh (bilinear)
    const fb = (x - x0) / G, fa = (z - z0) / G, b = Math.max(0, Math.min(nx - 1, Math.floor(fb))), a = Math.max(0, Math.min(nz - 1, Math.floor(fa)));
    const u = Math.min(1, Math.max(0, fb - b)), v = Math.min(1, Math.max(0, fa - a)), j = a * (nx + 1) + b;
    return (hs[j] * (1 - u) + hs[j + 1] * u) * (1 - v) + (hs[j + nx + 1] * (1 - u) + hs[j + nx + 2] * u) * v;
  };
  const pos = [], col = [], idx = [], c = new T.Color();
  const cAsh = new T.Color(0x4a4040), cRock = new T.Color(0x2b2424), cSand = new T.Color(0x2e2b2b), cHot = new T.Color(0x8a2c10);
  for (let a = 0; a <= nz; a++) for (let b = 0; b <= nx; b++) {
    const j = a * (nx + 1) + b, h = hs[j], x = x0 + b * G, z = z0 + a * G;
    const hx = hs[a * (nx + 1) + Math.min(nx, b + 1)] - hs[a * (nx + 1) + Math.max(0, b - 1)];
    const hz = hs[Math.min(nz, a + 1) * (nx + 1) + b] - hs[Math.max(0, a - 1) * (nx + 1) + b];
    const steep = Math.hypot(hx, hz) / (2 * G), r = Math.hypot(x, z);
    c.copy(h < 1 && r > VOLC.RIM_R ? cSand : cAsh).lerp(cRock, smooth01((steep - 0.5) / 0.5));
    if (r < VOLC.WALL_IN + 4 && h < 0) c.copy(cHot);                 // round the moat
    if (r < VOLC.VENT_R + 14) c.lerp(cHot, 0.7 * (1 - smooth01((r - VOLC.VENT_R) / 14))); // round the vent
    pos.push(x, h, z); col.push(c.r, c.g, c.b);
    if (a < nz && b < nx) idx.push(j, j + nx + 1, j + 1, j + 1, j + nx + 1, j + nx + 2);
  }
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  tg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  tg.setIndex(idx); tg.computeVertexNormals();
  const terrain = new T.Mesh(tg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  terrain.receiveShadow = true; addTo(terrain); VOLC.terrain = terrain; VOLC.groundGrid = { hs, x0, z0, nx, nz, G };
  // the plain round the mountain: a ring, so it never covers the lava inside the crater (it hid the moat before)
  const plain = new T.Mesh(new T.RingGeometry(VOLC.RIM_R + 10, 3000, 96, 1), new T.MeshStandardMaterial({ color: 0x2a2727, roughness: 1 }));
  plain.rotation.x = -Math.PI / 2; plain.position.y = -0.6; addTo(plain); VOLC.plain = plain;

  // ---- lava: the moat round the cone, the summit vent, glow lights ----
  const lavaM = new T.MeshStandardMaterial({ color: 0xff5a14, emissive: 0xff3d00, emissiveIntensity: 1.6, roughness: 0.6 });
  lavaM.userData.keep = true;
  const moat = new T.Mesh(new T.CircleGeometry(VOLC.WALL_IN + 12, 120), lavaM); // one disc under the whole crater: the cone stands up out of it
  moat.rotation.x = -Math.PI / 2; moat.position.y = VOLC.MOAT_Y + 1.4; moat.userData.dynamic = true; addTo(moat); VOLC.moat = moat;
  const vent = new T.Mesh(new T.CircleGeometry(VOLC.VENT_R + 3, 40), lavaM);
  vent.rotation.x = -Math.PI / 2; vent.position.set(0, VOLC.VENT_Y - 4.5, 0); vent.userData.dynamic = true; addTo(vent);
  const craterLight = new T.PointLight(0xff6a1f, 2500, 180, 1.6); craterLight.position.set(0, VOLC.VENT_Y + 10, 0); addTo(craterLight);
  for (let n = 0; n < 4; n++) { // the moat lights the foot of the cone and the inside of the wall
    const a = n * Math.PI / 2 + 0.4, l = new T.PointLight(0xff5a14, 1200, 120, 1.6);
    l.position.set(Math.cos(a) * 205, 8, Math.sin(a) * 205); addTo(l);
  }

  // ---- the road: basalt tarmac, orange / black kerbs ----
  const cRoad = new T.Color(0x3d3a3b), cVerge = new T.Color(0x5b4a40), cOrange = new T.Color(0xff6a1f), cBlack = new T.Color(0x151212), cLine = new T.Color(0xe9dccb);
  const kerb = (k, i) => ((i >> 1) % 2 ? cOrange : cBlack);
  const cWood = new T.Color(0x7a5532), cWood2 = new T.Color(0x5c3d22);
  const plank = (k, i) => ((i >> 0) % 3 ? cWood : cWood2);
  // on a burnable piece of bridge the fixed planks stop short on the hole's side (the rest are strips that burn away)
  const clip = (k, v) => { const ch = VOLC.hole[k]; if (!ch) return v; const lim = VOLC.CUTS[3] * (ROAD_W + SH[k]); return ch.side > 0 ? Math.min(v, lim) : Math.max(v, -lim); };
  const rb = (k0, k1, a, b, y, col) => volRibbon(k0, k1, k => clip(k, a(k)), k => clip(k, b(k)), y, col);
  const road = (k0, k1, grp) => {
    grp.add(rb(k0, k1, k => -(ROAD_W + SH[k]), k => ROAD_W + SH[k], 0, (k, i) => (rick(k) ? plank(k, i) : cVerge)));
    grp.add(crispStrip(rb(k0, k1, () => -ROAD_W, () => ROAD_W, 0.03, (k, i) => (rick(k) ? plank(k, i) : cRoad))));
    grp.add(crispStrip(rb(k0, k1, () => ROAD_W - 0.9, () => ROAD_W, 0.06, (k, i) => (rick(k) ? plank(k, i) : kerb(k, i)))));
    grp.add(crispStrip(rb(k0, k1, () => -ROAD_W, () => -ROAD_W + 0.9, 0.06, (k, i) => (rick(k) ? plank(k, i) : kerb(k, i)))));
    grp.add(volRibbon(k0, k1, () => -0.2, () => 0.2, 0.05, (k, i) => ((i >> 2) % 2 ? cRoad : cLine)));
  };
  // everything but the bridge is solid road; the bridge is its own group so it can shudder while it erupts
  const ground = new T.Group(); addTo(ground);
  road(br1, br0 + N, ground);
  const bridge = new T.Group(); bridge.userData.dynamic = true; addTo(bridge);
  road(br0, br1u, bridge);
  const deckM = new T.MeshStandardMaterial({ color: 0x3a3532, roughness: 0.9 });
  const pierM = new T.MeshStandardMaterial({ color: 0x241e1d, roughness: 1, flatShading: true });
  for (let i = br0; i <= br1u; i += 2) {
    const k = i % N, p = P[k], w = (ROAD_W + SH[k]) * 2;
    const d = new T.Mesh(boxGeo, deckM); d.scale.set(w, 1.4, 1); d.position.set(p.x, p.y - 0.8, p.z); volAlong(d, k, SPACING * 2 + 0.2); d.castShadow = true; bridge.add(d);
    if ((i - br0) % 24 === 12) { const gy = VOLC.ground(p.x, p.z), h = p.y - gy; if (h > 4 && !P.some((q, j) => p.y - q.y > 12 && Math.hypot(q.x - p.x, q.z - p.z) < ROAD_W + SH[j] + 14)) { /* (none right beside the rings below: it stood between the race camera and the cars) */ const m = new T.Mesh(boxGeo, pierM); m.scale.set(3, h, 3); m.position.set(p.x, gy + h / 2 - 1.5, p.z); m.castShadow = true; bridge.add(m); } }
  }
  VOLC.bridge = bridge;
  // glowing chevron boards round the outside of the summit turn, so the turn onto the bridge reads from the camera
  {
    const chevTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d');
      g.fillStyle = '#1b1212'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#ffb347';
      for (let n = 0; n < 3; n++) { const x = 14 + n * 36; g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 22, 32); g.lineTo(x, 56); g.lineTo(x + 12, 56); g.lineTo(x + 34, 32); g.lineTo(x + 12, 8); g.fill(); }
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; })();
    const chevM = new T.MeshStandardMaterial({ map: chevTex, emissive: 0xffffff, emissiveMap: chevTex, emissiveIntensity: 0.9, side: T.DoubleSide });
    const turnEnd = Math.round(24 * (turnOutDeg(def)) * Math.PI / 180 / SPACING);
    for (let n = 0; n < 5; n++) {
      const i = br0 + Math.round((n + 0.5) / 5 * turnEnd), k = i % N, w = ROAD_W + SH[k] + 1.5;
      const m = new T.Mesh(new T.PlaneGeometry(5, 2.5), chevM); m.position.copy(trackPoint(k, w, 2.2));
      // face the oncoming cars, arrows pointing into the turn (the board's right is the road's +NRM side)
      m.rotation.y = Math.atan2(TAN[k].x, TAN[k].z) + Math.PI; m.scale.x = -1; bridge.add(m);
      const post = new T.Mesh(boxGeo, pierM); post.scale.set(0.4, 2.2, 0.4); post.position.copy(trackPoint(k, w, 0.9)); bridge.add(post);
    }
  }
  // ---- lava spills (28-volcano.js): the volcano spills a bit more lava onto the road each lap. A stream
  // runs down the slope and pools across half the road, so you pick your line; driving through one bogs
  // you down and spits sparks, no knock-out. lvl = how far through the three-lap cycle it comes out
  // (1 = lap 2 starts, 2 = lap 3 starts): two on the top rings on lap 2 (from the summit cone, inner
  // half), two on the run round the foot on lap 3 (from the rim, inner half then outer half).
  VOLC.spills = [];
  {
    const spillM = new T.MeshStandardMaterial({ color: 0xff5a14, emissive: 0xff3d00, emissiveIntensity: 2, roughness: 0.5 }); VOLC.spillM = spillM;
    spillM.userData.keep = true;
    const mk = (k, side, lvl, r0, r1) => {
      const g = new T.Group(); g.userData.dynamic = true;
      const pool = new T.Mesh(boxGeo, spillM); pool.scale.set(ROAD_W + 1, 0.25, 16); // across half the road
      pool.position.copy(trackPoint(k, side * (ROAD_W + 1) / 2, 0.1)); pool.rotation.y = Math.atan2(TAN[k].x, TAN[k].z); g.add(pool);
      const a = Math.atan2(P[k].z, P[k].x); // the stream: straight down the slope (radius r0 to r1) to the road edge
      for (let r = r0; r < r1; r += 4) {
        const x = Math.cos(a) * r, z = Math.sin(a) * r, seg = new T.Mesh(boxGeo, spillM);
        seg.scale.set(3.2, 0.5, 4.4); seg.position.set(x, VOLC.ground(x, z) + 0.2, z); seg.rotation.y = -a + Math.PI / 2; g.add(seg);
      }
      g.visible = false; addTo(g);
      VOLC.spills.push({ k, side, g, lvl, grow: 0, len: Math.round(8 / SPACING) });
    };
    const foot = secs.find(x => x.name === 'Round the foot');
    [[0.35, 1], [0.7, -1]].forEach(([at, side]) => { const k = K(foot.from + (foot.to - foot.from) * at); mk(k, side, 2.05, VOLC.RIM_R + 4, Math.hypot(P[k].x, P[k].z) - ROAD_W); });
    const top = secs.filter(x => x.name === 'Upper rings').pop();
    [0.3, 0.75].forEach((at, n) => {
      const k = K(top.from + (top.to - top.from) * at), inSide = NRM[k].x * -P[k].x + NRM[k].z * -P[k].z > 0 ? 1 : -1, r = Math.hypot(P[k].x, P[k].z) - ROAD_W - SH[k];
      mk(k, inSide, 1.1 + n * 0.25, r - 24, r);
    });
  }
  // ---- the lava flow (28-volcano.js): after the eruption it pours out of the summit and chases the pack
  // over the bridge, off the rim and down the face, and stops at the corner at the bottom ('Round the foot'),
  // where it spills off into a lava fan on the outside of the bend. Revealed sample by sample (drawRange).
  {
    const sec = secs.find(x => x.name === 'Round the foot'), stop = K(sec.from) + Math.round(40 / SPACING);
    const flowM = new T.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, emissive: 0xff4d00, emissiveIntensity: 2.2, roughness: 0.5 });
    flowM.userData.keep = true;
    const cA = new T.Color(0xff6a1f), cB = new T.Color(0xffb347);
    const rib = volRibbon(br0, stop, k => -(ROAD_W + SH[k] + 0.6), k => ROAD_W + SH[k] + 0.6, 0.14, (k, i) => (((i >> 1) + (k % 5)) % 3 ? cA : cB));
    rib.material.dispose(); rib.material = flowM; rib.receiveShadow = false; rib.userData.dynamic = true;
    rib.geometry.setDrawRange(0, 0); rib.frustumCulled = false; addTo(rib);
    // the front: a row of glowing blobs that rolls along ahead of the ribbon
    const head = new T.Group(); head.userData.dynamic = true; head.visible = false;
    const blobM = new T.MeshStandardMaterial({ color: 0xff7a1f, emissive: 0xff5500, emissiveIntensity: 2.4, roughness: 0.4, flatShading: true });
    blobM.userData.keep = true;
    for (let n = -3; n <= 3; n++) { const b = new T.Mesh(new T.IcosahedronGeometry(2.6, 1), blobM); b.position.set(n * 3.2, 1.2, 0); b.scale.set(1, 0.7, 1.3); head.add(b); }
    addTo(head);
    // where it ends: a fan of lava pouring off the outside of the corner
    const ks = stop, a = TAN[ks], outSide = VOLC.side[ks].L === 'berm' ? 1 : -1;
    const fan = new T.Mesh(new T.CircleGeometry(26, 32), flowM); fan.rotation.x = -Math.PI / 2;
    fan.position.copy(trackPoint(ks, outSide * (ROAD_W + SH[ks] + 24), 0.2)).add(new T.Vector3(a.x * 18, 0, a.z * 18));
    fan.userData.dynamic = true; fan.visible = false; addTo(fan);
    VOLC.flow = { from: br0, stop, rib, head, fan, mat: flowM, blob: blobM };
  }
  // other bits of road well above the ground get a deck under them
  for (let k = 0; k < N; k += 2) {
    if (bridgeIn(k) || rick(k)) continue;
    const p = P[k], gy = VOLC.ground(p.x, p.z);
    if (p.y - gy < 3) continue;
    const d = new T.Mesh(boxGeo, deckM); d.scale.set((ROAD_W + SH[k]) * 2, 1.2, 1); d.position.set(p.x, p.y - 0.7, p.z); volAlong(d, k, SPACING * 2 + 0.2); addTo(d);
  }
  // ---- the edges: low rock walls, berms on the outside of bends, nothing on the rickety bits ----
  const wallM = new T.MeshStandardMaterial({ color: 0x241e1d, roughness: 1, flatShading: true });
  for (let k = 0; k < N; k += 3) {
    if (bridgeIn(k)) continue; // the bridge has its own low rails (below)
    for (const sg of [1, -1]) {
      if (VOLC.side[k][sg > 0 ? 'L' : 'R'] !== 'wall') continue;
      const w = sg * (ROAD_W + SH[k] + 0.6), m = new T.Mesh(boxGeo, wallM);
      m.scale.set(1.4, 1.6, 1); m.position.set(P[k].x + NRM[k].x * w, P[k].y + 0.6, P[k].z + NRM[k].z * w); volAlong(m, k, SPACING * 3 + 0.3); m.castShadow = true; m.userData.volWall = { k, sg }; addTo(m);
    }
  }
  // berms: a banked lip rising from the road edge, striped so the bend reads from far off
  {
    const cB1 = new T.Color(0xff6a1f), cB2 = new T.Color(0x2a2020), pos = [], col = [], idx = [];
    const add = (k0, k1, sg) => {
      const base = pos.length / 3;
      for (let i = k0, n = 0; i <= k1; i++, n++) {
        const k = i % N, p = P[k], q = NRM[k], e = sg * (ROAD_W + SH[k]), o = sg * (ROAD_W + SH[k] + 4.5);
        pos.push(p.x + q.x * e, p.y + 0.04, p.z + q.z * e, p.x + q.x * o, p.y + VOLC.BERM, p.z + q.z * o);
        const c = (n >> 2) % 2 ? cB1 : cB2; col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (i < k1) { const j = base + n * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
      }
    };
    for (const [side, sg] of [['L', 1], ['R', -1]]) {
      let run = -1;
      for (let k = 0; k <= N; k++) {
        const on = k < N && !bridgeIn(k) && VOLC.side[k][side] === 'berm';
        if (on && run < 0) run = k;
        if (!on && run >= 0) { if (k - run > 2) add(run, k, sg); run = -1; }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8 })); m.receiveShadow = true; addTo(crispStrip(m));
  }
  // the eruption bridge: low steel rails
  for (let i = br0; i <= br1u; i += 3) {
    const k = i % N;
    for (const sg of [1, -1]) { const m = new T.Mesh(boxGeo, pierM); m.scale.set(0.5, 1.1, 1); m.position.copy(trackPoint(k, sg * (ROAD_W + SH[k] + 0.3), 0.5)); volAlong(m, k, SPACING * 3 + 0.2); bridge.add(m); }
  }
  // the rickety bits: wobbly plank decks on thin stilts, a mine shack over the trestle
  {
    const woodM = new T.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1, flatShading: true }); VOLC.woodM = woodM;
    let shackAt = -1;
    for (let k = 0; k < N; k++) {
      if (!rick(k)) continue;
      const p = P[k], yaw = Math.atan2(TAN[k].x, TAN[k].z), w = ROAD_W + SH[k];
      if (k % 2 === 0) { // the deck under the planks (on a burnable piece, only under the fixed planks)
        const ch = VOLC.hole[k], cut = VOLC.CUTS[3], d = new T.Mesh(boxGeo, woodM);
        if (ch) { d.scale.set(w * (1 + cut), 0.5, 1); d.position.copy(trackPoint(k, ch.side * w * (cut - 1) / 2, -0.3)); }
        else { d.scale.set(w * 2, 0.5, 1); d.position.set(p.x, p.y - 0.3, p.z); }
        d.rotation.z = (rnd() - 0.5) * 0.04; volAlong(d, k, SPACING * 2 * 0.9); addTo(d);
      }
      if (k % 7 === 0) for (const sg of [1, -1]) { // stilts down to the floor, a bit crooked
        const q = trackPoint(k, sg * (w - 1), 0), gy = VOLC.ground(q.x, q.z), h = p.y - gy;
        if (h < 1) continue;
        const m = new T.Mesh(boxGeo, woodM); m.scale.set(0.6, h, 0.6); m.position.set(q.x, gy + h / 2 - 0.4, q.z); m.rotation.set((rnd() - 0.5) * 0.12, yaw, (rnd() - 0.5) * 0.12); addTo(m);
      }
      if (k % 4 === 0 && rnd() < 0.5) { // broken edge planks sticking out
        const sg = rnd() < 0.5 ? 1 : -1, m = new T.Mesh(boxGeo, woodM); m.scale.set(2.2, 0.25, 0.9);
        m.position.copy(trackPoint(k, sg * (w + 0.6), -0.15)); m.rotation.set(0, yaw + (rnd() - 0.5) * 0.4, sg * 0.15); addTo(m);
      }
      if (shackAt < 0 && inSec(k, 'Mine trestle')) shackAt = k;
    }
    // the planks that burn away (28-volcano.js hides them a strip at a time), and the flames along the burnt edge
    const flameM = new T.MeshBasicMaterial({ color: 0xff7a1f, transparent: true, opacity: 0.85, depthWrite: false });
    const flameG = new T.ConeGeometry(0.9, 3, 6); flameG.translate(0, 1.5, 0);
    for (const br of VOLC.rickBridges) for (const ch of br.chunks) {
      for (let s2 = 1; s2 <= 3; s2++) {
        const a2 = VOLC.CUTS[s2], b2 = VOLC.CUTS[s2 - 1];
        const m = volRibbon(ch.k0, ch.k1, k => ch.side * a2 * (ROAD_W + SH[k]), k => ch.side * b2 * (ROAD_W + SH[k]), 0.03, (k, i) => plank(k, i));
        m.userData.dynamic = true; addTo(m); ch.strips.push(m);
      }
      for (let n = 0; n < 3; n++) {
        const k = ch.k0 + Math.round((n + 0.5) / 3 * (ch.k1 - ch.k0)), f = new T.Mesh(flameG, flameM);
        f.position.copy(trackPoint(k, ch.side * VOLC.CUTS[2] * (ROAD_W + SH[k]), 0)); f.userData.dynamic = true; f.userData.k = k; f.visible = false; addTo(f); ch.flames.push(f);
      }
    }
    if (shackAt >= 0) { // the mine shack: just its corner posts and a sign beside the road. No roof or beams over
      // the road (Quentin, 12-17: nothing may ever hide the cars from above)
      const sec = secs.find(x => x.name === 'Mine trestle'), mid = K((sec.from + sec.to) / 2), half = Math.round(14 / SPACING);
      for (let i = mid - half; i <= mid + half; i += Math.round(7 / SPACING)) {
        const k = (i + N) % N, yaw = Math.atan2(TAN[k].x, TAN[k].z), w = ROAD_W + SH[k] - 0.4;
        for (const sg of [1, -1]) { const m = new T.Mesh(boxGeo, woodM); m.scale.set(0.7, 4, 0.7); m.position.copy(trackPoint(k, sg * (w + 1.2), 1.6)); m.rotation.y = yaw; addTo(m); }
      }
      const sign = new T.Mesh(new T.PlaneGeometry(6, 2.4), new T.MeshStandardMaterial({ map: signTexture(['MINE', 'SHACK'], '#c9a227'), side: T.DoubleSide }));
      const k = (mid - half + N) % N, sd = VOLC.side[k] && VOLC.hole[k] && VOLC.hole[k].side ? -VOLC.hole[k].side : 1;
      sign.position.copy(trackPoint(k, sd * (ROAD_W + SH[k] + 5), 4)); sign.rotation.y = Math.atan2(TAN[k].x, TAN[k].z) + Math.PI; addTo(sign);
      const sp = new T.Mesh(boxGeo, woodM); sp.scale.set(0.5, 4, 0.5); sp.position.copy(trackPoint(k, sd * (ROAD_W + SH[k] + 5), 1)); addTo(sp);
    }
  }
  // a glowing arch where lap 2 starts, so you see the lap tick over on the spiral
  {
    const k = K(def.lapStarts[1]), yaw = Math.atan2(TAN[k].x, TAN[k].z), w = ROAD_W + SH[k] + 1;
    const archM = new T.MeshStandardMaterial({ color: 0x1b1717, roughness: 0.8 }); VOLC.archM = archM; VOLC.archK = k; VOLC.archH = 20; // (tall, so the chase camera goes under it: at 7 m the bar crossed the cars)
    for (const sg of [1, -1]) { const m = new T.Mesh(boxGeo, archM); m.scale.set(1.2, VOLC.archH, 1.2); m.position.copy(trackPoint(k, sg * w, VOLC.archH / 2)); addTo(m); }
    const top = new T.Mesh(boxGeo, new T.MeshStandardMaterial({ color: 0xff6a1f, emissive: 0xff4d00, emissiveIntensity: 0.8 }));
    top.scale.set(w * 2 + 1.2, 1.2, 1.2); top.position.copy(trackPoint(k, 0, VOLC.archH + 0.4)); top.rotation.y = yaw; addTo(top); VOLC.archTop = top; // across the road (it lay along it before: a floating bar)
  }

  // ---- cracks in the road (28-volcano.js): glowing cracks open up as the volcano wakes, three sets, each
  // with the level it opens at (0..3 through the three laps)
  VOLC.crackM = new T.MeshBasicMaterial({ color: 0xff5a14, side: T.DoubleSide }); VOLC.crackM.userData.keep = true;
  VOLC.cracks = [0.4, 1.2, 2.1].map(lvl => {
    const pos = [], idx = [];
    for (let c = 0; c < 45; c++) {
      let k = Math.floor(rnd() * N);
      if (bridgeIn(k) || rick(k)) continue;
      let lat = (rnd() * 2 - 1) * (ROAD_W - 1.5), dir = rnd() < 0.5 ? 1 : -1, prev = trackPoint(k, lat, 0.07);
      for (let st = 0; st < 5; st++) {
        k = (k + 1 + Math.floor(rnd() * 2)) % N; if (bridgeIn(k) || rick(k)) break;
        lat = Math.max(-ROAD_W + 1, Math.min(ROAD_W - 1, lat + dir * (0.8 + rnd() * 1.8))); if (rnd() < 0.8) dir = -dir;
        const q = trackPoint(k, lat, 0.07), dx = q.x - prev.x, dz = q.z - prev.z, l = Math.hypot(dx, dz) || 1, wd = 0.24 - st * 0.035;
        const ox = -dz / l * wd, oz = dx / l * wd, b = pos.length / 3;
        pos.push(prev.x + ox, prev.y, prev.z + oz, prev.x - ox, prev.y, prev.z - oz, q.x + ox, q.y, q.z + oz, q.x - ox, q.y, q.z - oz);
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        prev = q;
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, VOLC.crackM); m.userData.dynamic = true; m.visible = false; m.frustumCulled = false; addTo(m);
    return { m, lvl };
  });

  // ---- smoke column from the vent (grows before an eruption) ----
  const smokeTex = softTexture(70, 64, 62), smoke = [];
  for (let n = 0; n < 16; n++) {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: smokeTex, transparent: true, opacity: 0.55, depthWrite: false }));
    m.userData.dynamic = true; m.userData.detail = true; addTo(m);
    smoke.push({ m, ph: n / 16 });
  }
  VOLC.smoke = smoke; VOLC.lake = vent; VOLC.craterLight = craterLight; VOLC.lavaM = lavaM;
  // scattered boulders on the plain and the outer slopes
  const boulderM = new T.MeshStandardMaterial({ color: 0x2f2928, roughness: 1, flatShading: true });
  for (let n = 0; n < 140; n++) {
    const a = rnd() * 6.283, r = VOLC.RIM_R + 20 + rnd() * 260, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (minTrackDist(x, z) < ROAD_W + SHOULDER + 6) continue;
    const m = new T.Mesh(new T.DodecahedronGeometry(1 + rnd() * 2.5), boulderM);
    m.position.set(x, VOLC.ground(x, z) + 0.5, z); m.rotation.set(rnd() * 3, rnd() * 3, 0); m.castShadow = true; m.userData.volBoulder = true; addTo(m);
  }
  VOLC.kitMats = { deck: deckM, pier: pierM, wall: wallM, boulder: boulderM, lava: lavaM };
  themeTick = (dt, t) => { if (typeof volcanoTick === 'function') volcanoTick(dt, t); };
};
