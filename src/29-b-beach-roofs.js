// ---------- Tsunami Beach: beach mansions with roof-jump routes ----------
// (Quentin 12-18 16:33, from his drawing) "we'll do the road following the red line, and the Yellow Blocks
// and arrows will be alternate routes, ideally jumping onto beach mansion roofs and jumping back into the
// tracks." The cliff-top road now swings inland in two S-bends (03-a-tracks-data.js). Along the old straight
// line, where the road used to run, stand rows of flat-roofed beach mansions: go straight on instead of
// following the bends, up a ramp onto the first roof, jump roof to roof, and fly off the last one back
// onto the road. Three routes:
//   1 'Mansion row'  : along the old cliff-top line, three mansions. Opened by shooting the BEACH THIS WAY
//                      sign, which stands across its entrance and falls onto the first roof as a bridge
//                      (src/29-c-beach-sign.js).
//   2 'Cliff bends'  : straight on at the start of the bends, a drive-up ramp, two mansions, land on the
//                      bend before the drop to the beach.
//   3 'Big drop'     : off the left of the road at the top of the bends, one mansion, then a long fall
//                      onto the road down to the beach.
// Miss a jump and you land in the garden between two mansions: drive up the next one's awning. Drive off
// the side of a roof and you're out, like any other drop off the road.
// Hooks are wraps from this file: KITS.beach (build), tsunamiGround (roof heights), edgeCheck (routes are
// safe), nearestIdx (your place on the lap along a route), modeAiTarget/aiInput (computer cars take them).
TUNING.roofs = {
  roofH: 6,       // how high the mansion roofs stand above their gardens (m)
  half: 7,        // half the width of the drivable roof / route (m)
  lip: 0.8,       // the kick at the end of each roof that throws you to the next (m)
  safe: 9,        // (Quentin 18:50: "if you land short... you die") metres of garden either side of a route that are safe to land on
  aiShare: 0.35,  // share of computer cars that go for a roof route each lap
};
TUNING_RANGES.roofs = {
  roofH: [3, 10, 0.5, 'Mansions: roof height'], half: [5, 10, 0.5, 'Mansions: roof half width'],
  lip: [0, 2, 0.1, 'Mansions: kick at the roof end'], safe: [0, 15, 0.5, 'Mansions: safe garden either side (m)'], aiShare: [0, 1, 0.05, 'Mansions: computer cars that take a roof route'],
};
// Each route: a straight line from road sample kA to kB (section name + metres in), mansions at [from, to]
// metres along it, how you get onto the first roof ('sign' = only once the sign is down, 'drive' = a ramp).
const ROOF_ROUTES = [
  // (18:50: the S-bend is longer now, so the first route has four mansions)
  { name: 'Mansion row', a: ['Mansion row', 0], b: ['Cliff bends', 0], start: 'sign', mans: [[75, 93], [107, 125], [139, 157], [171, 190]] },
  { name: 'Cliff bends', a: ['Cliff bends', 0], b: ['Cliff bends', 215], start: 'drive', ramp: 12, mans: [[60, 80], [94, 114], [126, 140]] },
  { name: 'Big drop', a: ['Cliff bends', 120], b: ['Down to the beach', 45], start: 'drive', ramp: 12, mans: [[45, 65]] },
];
const mansions = { routes: [], greedy: new Map() };

function roofSecK(name, m) {
  const s = (curTrack.sections || []).find(x => x.name === name); if (!s) return -1;
  return (Math.round(s.from * N) + Math.round(m / SPACING)) % N;
}
// lay out the routes on this build of the track (after the kit has made the ground)
function roofsPlace() {
  mansions.routes = [];
  if (!curTrack || curTrack.theme !== 'beach' || !BEACH.groundH) return;
  const C = TUNING.roofs;
  for (const d of ROOF_ROUTES) {
    const kA = roofSecK(...d.a), kB = roofSecK(...d.b); if (kA < 0 || kB < 0) continue;
    const A = P[kA], B = P[kB], len = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / len, uz = (B.z - A.z) / len;
    const r = { name: d.name, kA, kB, A: { x: A.x, z: A.z }, ux, uz, len, start: d.start, ramp: d.ramp || 0, mans: [] };
    // the garden ground along it, sampled once (1 m along, 1 m across)
    // (18:50) the whole stretch between the route and the road is safe too, so a car that lands short can
    // drive back to the road: the grid reaches across to the road on the road's side
    const mid = roofRoadNear(A.x + ux * len / 2, A.z + uz * len / 2), mx = A.x + ux * len / 2, mz = A.z + uz * len / 2;
    const roadSide = Math.sign(-(P[mid.k].x - mx) * uz + (P[mid.k].z - mz) * ux) || 1, reach = Math.ceil(Math.hypot(P[mid.k].x - mx, P[mid.k].z - mz) + 4);
    const W = Math.ceil(C.half + C.safe + 2), lo = roadSide > 0 ? -W : -Math.max(W, reach), hi = roadSide > 0 ? Math.max(W, reach) : W;
    const ns = Math.ceil(len) + 41, nl = hi - lo + 1; // (to 35 m past the end: a car that lands across the road and runs off its far side is still safe)
    r.terr = new Float32Array(ns * nl); r.edge = new Float32Array(ns * nl); r.ns = ns; r.nl = nl; r.W = -lo; r.lo = lo; r.hi = hi; r.roadSide = roadSide;
    // the garden, eased up to the road surface over the last few metres before the road edge, so driving
    // on or off the route never meets a step (any step, even 0.7 m, throws a car into the sky)
    for (let i = 0; i < ns; i++) for (let j = 0; j < nl; j++) {
      const s = i - 5, l = j + lo, x = A.x + ux * s - uz * l, z = A.z + uz * s + ux * l, rd = roofRoadNear(x, z), t = smooth01(1 - rd.e / 6);
      r.terr[i * nl + j] = rd.e <= 0 ? rd.y : BEACH.groundH(x, z) * (1 - t) + rd.y * t; r.edge[i * nl + j] = rd.e;
    }
    for (const [a, b] of d.mans) {
      let g = -1e9; for (let s = a; s <= b; s += 2) for (let l = -C.half; l <= C.half; l += 2) g = Math.max(g, roofTerr(r, s, l));
      r.mans.push({ a, b, Y: g + C.roofH });
    }
    mansions.routes.push(r);
  }
}
// the nearest point of the road to (x, z): how far past its edge (negative on it) and its height there
function roofRoadNear(x, z) {
  let bi = nearestOnTrack(x, z).i, bd = 1e18;
  for (let o = -4; o <= 4; o++) { const j = (bi + o + N) % N, d = (x - P[j].x) ** 2 + (z - P[j].z) ** 2; if (d < bd) { bd = d; var k = j; } }
  const t = TAN[k], along = (x - P[k].x) * t.x + (z - P[k].z) * t.z, q = P[(k + (along >= 0 ? 1 : N - 1)) % N], u = Math.min(1, Math.abs(along) / SPACING);
  const lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z;
  return { e: Math.abs(lat) - (ROAD_W + SH[k]), y: P[k].y + (q.y - P[k].y) * u, k };
}
// garden height at (s along, l across) a route
function roofTerr(r, s, l, grid) {
  const fi = Math.max(0, Math.min(r.ns - 1.001, s + 5)), fj = Math.max(0, Math.min(r.nl - 1.001, l - r.lo)), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, n = r.nl, t = r.terr;
  if (grid) { const g = grid; return (g[i * n + j] * (1 - u) + g[(i + 1) * n + j] * u) * (1 - v) + (g[i * n + j + 1] * (1 - u) + g[(i + 1) * n + j + 1] * u) * v; }
  return (t[i * n + j] * (1 - u) + t[(i + 1) * n + j] * u) * (1 - v) + (t[i * n + j + 1] * (1 - u) + t[(i + 1) * n + j + 1] * u) * v;
}
function roofLocal(r, x, z) { const rx = x - r.A.x, rz = z - r.A.z; return [rx * r.ux + rz * r.uz, -rx * r.uz + rz * r.ux]; }
function roofOpen(r) { return r.start !== 'sign' || (typeof bsign !== 'undefined' && bsign.st === 2); }
// the route a point is on (open ones only), with s and l, or null
function roofAt(x, z) {
  const W = TUNING.roofs.half + TUNING.roofs.safe; // the roofs and the gardens either side
  for (const r of mansions.routes) {
    const [s, l] = roofLocal(r, x, z);
    if (s > -2 && s < r.len + 32 && roofOpen(r) && (Math.abs(l) < W || (l * r.roadSide > 0 && Math.abs(l) < Math.abs(r.roadSide > 0 ? r.hi : r.lo) - 1))) return { r, s, l };
  }
  return null;
}
// (every slope runs on until it meets the garden: a slope that starts above the ground is a step, and a
// step of even 1 m in one tick throws a car into the sky)
// built height at s along a route (roofs, their awnings and kicks, the drive-up ramp), -1e9 where nothing is built
function roofBuilt(r, s, l) {
  const C = TUNING.roofs; let h = -1e9;
  const side = Math.abs(l) - C.half; if (side > 1.6) return h; // off the side of the roofs: the garden (steep edge, never a sheer step)
  // (Quentin 12-19: "make it just a continuous roof over the top of them... the cars keep spazzing out
  // as they go over the jumps") one roof from the first mansion to the last, bridged across the gaps,
  // in a straight line; the kick to fly back onto the road is at the very end
  const m0 = r.mans[0], m1 = r.mans[r.mans.length - 1], Y1 = roofLine(r, m1.b);
  if (s >= m0.a && s <= m1.b) h = roofLine(r, s) + C.lip * smooth01((s - (m1.b - 4)) / 4);
  else if (s > m1.b && s < m1.b + 8) h = Y1 + C.lip - (s - m1.b) * 4; // the far edge (steep, but never a sheer step)
  else if (s < m0.a && r.start === 'drive' && s > m0.a - r.ramp * 3) h = m0.Y - (m0.a - s) * (C.roofH + 0.7) / r.ramp; // the drive-up ramp
  return side > 0 ? h - side * 5 : h;
}
// the roof's height at s: a straight line from the first mansion's roof to the last one's
function roofLine(r, s) {
  const m0 = r.mans[0], m1 = r.mans[r.mans.length - 1], u = m1.b > m0.a ? Math.max(0, Math.min(1, (s - m0.a) / (m1.b - m0.a))) : 0;
  return m0.Y + (m1.Y - m0.Y) * u;
}
// ground on a route: the built height or the garden, whichever is higher; null on the road itself
function roofGround(x, z, k) {
  if (!mansions.routes.length) return null;
  const at = roofAt(x, z); if (!at) return null;
  const b = roofBuilt(at.r, at.s, at.l);
  if (b < -1e8 && roofTerr(at.r, at.s, at.l, at.r.edge) <= 0) return null; // on the road itself: the road
  return Math.max(b, roofTerr(at.r, at.s, at.l)); // (the garden eases up to the road surface at the road edge)
}

// ----- the mansions themselves -----
// (18:50: "make it more obvious with the mansions where the jumps are") yellow-and-black arrow boards
// at every way in, bright yellow ramps, and big arrows painted along every roof
let roofTex = null;
function roofTextures() {
  if (roofTex) return roofTex;
  const mk = (bg, w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } return [cv, c]; };
  const [b, bc] = mk('#111', 512, 256); // the board: JUMP and chevrons
  for (let i = 0; i < 512; i += 64) { bc.fillStyle = '#ffd23f'; bc.beginPath(); bc.moveTo(i, 0); bc.lineTo(i + 32, 0); bc.lineTo(i, 32); bc.fill(); bc.beginPath(); bc.moveTo(i, 256); bc.lineTo(i + 32, 256); bc.lineTo(i, 224); bc.fill(); }
  bc.fillStyle = '#ffd23f'; bc.font = 'bold 120px Arial Black, Arial'; bc.textAlign = 'center'; bc.fillText('JUMP', 256, 160); bc.font = 'bold 60px Arial Black, Arial'; bc.fillText('>>>', 256, 218);
  const [f, fc] = mk(null, 256, 512); // the roof arrow: points up the texture (along the route)
  fc.fillStyle = 'rgba(255,210,63,0.95)';
  for (const y0 of [40, 200, 360]) { fc.beginPath(); fc.moveTo(128, y0); fc.lineTo(236, y0 + 110); fc.lineTo(196, y0 + 140); fc.lineTo(128, y0 + 72); fc.lineTo(60, y0 + 140); fc.lineTo(20, y0 + 110); fc.closePath(); fc.fill(); }
  const t = cv => { const x = new T.CanvasTexture(cv); x.colorSpace = T.SRGBColorSpace; return x; };
  return (roofTex = { board: t(b), arrow: t(f) });
}
function roofsBuild() {
  roofsPlace();
  const C = TUNING.roofs, pastel = [0xfafafa, 0xfff3e0, 0xe0f7fa, 0xfce4ec, 0xfffde7];
  const M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const roofM = M(0xd8d2c4), glassM = new T.MeshStandardMaterial({ color: 0x2b5d8a, roughness: 0.2, metalness: 0.4 }), poolM = new T.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.1 });
  const rampM = M(0xffc400), awnA = M(0xe53935), awnB = M(0xffffff), lipM = M(0xffd23f);
  let n = 0;
  for (const r of mansions.routes) {
    const yaw = Math.atan2(r.ux, r.uz), at = (s, l) => ({ x: r.A.x + r.ux * s - r.uz * l, z: r.A.z + r.uz * s + r.ux * l });
    const box = (m, s, l, y, w, h, d, rx = 0) => { const p = at(s, l), o = new T.Mesh(boxGeo, m); o.position.set(p.x, y, p.z); o.rotation.order = 'YXZ'; o.rotation.set(rx, yaw, 0); o.scale.set(w, h, d); o.castShadow = o.receiveShadow = true; trackGroup.add(o); return o; };
    // arrow boards either side of the way in
    { const m0 = r.mans[0], s0 = m0.a - (r.start === 'drive' ? r.ramp : 16) - 4, bm = new T.MeshStandardMaterial({ map: roofTextures().board, roughness: 0.6 }), poleM = M(0x333333);
      for (const sd of [-1, 1]) {
        const l = sd * (C.half + 2.5), p = at(s0, l), gy = roofTerr(r, s0, l);
        const pole = new T.Mesh(boxGeo, poleM); pole.scale.set(0.3, 7, 0.3); pole.position.set(p.x, gy + 3.5, p.z); trackGroup.add(pole);
        const bd = new T.Mesh(new T.PlaneGeometry(5, 2.5), bm); bd.position.set(p.x, gy + 6.2, p.z); bd.rotation.y = yaw + Math.PI; trackGroup.add(bd);
        const back = new T.Mesh(boxGeo, poleM); back.scale.set(5.1, 2.6, 0.12); back.rotation.y = yaw; back.position.set(p.x + r.ux * 0.1, gy + 6.2, p.z + r.uz * 0.1); trackGroup.add(back);
      } }
    r.mans.forEach((m, i) => {
      const mid = (m.a + m.b) / 2, L = m.b - m.a, W = C.half * 2 + 2, base = Math.min(roofTerr(r, m.a, 0), roofTerr(r, m.b, 0), roofTerr(r, mid, C.half), roofTerr(r, mid, -C.half)) - 2;
      const ya = roofLine(r, m.a), yb = roofLine(r, m.b), ym = (ya + yb) / 2, tilt = Math.atan2(yb - ya, L);
      const wall = M(pastel[n++ % pastel.length]), hgt = Math.min(ya, yb) - 0.3 - base;
      box(wall, mid, 0, base + hgt / 2, W, hgt, L);
      box(roofM, mid, 0, ym - 0.15, W + 0.6, 0.3, L / Math.cos(tilt) + 0.6, -tilt); // the roof you drive on
      // a roofed bridge on to the next mansion: the roof carries straight on
      const nx = r.mans[i + 1];
      if (nx) {
        const ga = m.b, gb = nx.a, gm = (ga + gb) / 2, gl = gb - ga, y0 = roofLine(r, ga), y1 = roofLine(r, gb), gt = Math.atan2(y1 - y0, gl);
        box(roofM, gm, 0, (y0 + y1) / 2 - 0.15, W + 0.6, 0.3, gl / Math.cos(gt) + 0.6, -gt);
        for (const sd of [-1, 1]) box(glassM, gm, sd * (W / 2), (y0 + y1) / 2 - 1.6, 0.25, 2.6, gl + 0.6); // its glass sides
        const gbase = Math.min(roofTerr(r, ga, 0), roofTerr(r, gb, 0)) - 2; box(wall, gm, 0, gbase + (Math.min(y0, y1) - 3.2 - gbase) / 2, 3, Math.min(y0, y1) - 3.2 - gbase, gl); // and a pillar under it
      }
      for (const side of [-1, 1]) for (let f = 0; f < 2; f++) box(glassM, mid, side * (W / 2 + 0.05), ym - 2.2 - f * 2.6, 0.2, 1.4, L * 0.8); // glass bands down each side
      if (!nx) box(glassM, m.b + 0.05, 0, yb - 2.2, W * 0.8, 1.4, 0.2);
      box(poolM, mid - L * 0.15, C.half * 0.55, ym + 0.12, C.half * 0.6, 0.05, L * 0.35); // a rooftop pool, to one side
      if (!nx) { const lipL = 4, lipA = Math.atan(C.lip / lipL); box(lipM, m.b - lipL / 2, 0, yb + C.lip / 2 - 0.1, W - 1, 0.25, lipL / Math.cos(lipA), -lipA); } // the kick, at the very end
      if (i === 0 && r.start === 'drive') { const rise = C.roofH + 0.7, ang = Math.atan(rise / r.ramp); box(rampM, m.a - r.ramp / 2, 0, m.Y - rise / 2 - 0.2, W - 2, 0.5, r.ramp / Math.cos(ang), -ang); }
      // a big arrow painted along the roof
      { const tx = roofTextures(), pl = new T.Mesh(new T.PlaneGeometry(C.half * 1.1, L * 0.8), new T.MeshBasicMaterial({ map: tx.arrow, transparent: true, depthWrite: false })); const p = at(mid, 0); pl.position.set(p.x, ym + 0.08, p.z); pl.rotation.order = 'YXZ'; pl.rotation.set(-Math.PI / 2, yaw + Math.PI, 0); trackGroup.add(pl); }
    });
  }
}
const rfBaseKit = KITS.beach;
KITS.beach = function (def) { rfBaseKit(def); try { roofsBuild(); } catch (e) { console.warn('roofs', e); mansions.routes = []; } };
// switching to another track drops the beach's roof routes (they were left active there: cars on Thistlebridge's
// courtyard, which overlaps where they are, were thrown onto invisible roofs and jumped round the lap)
{ const rfBaseBuildTrack = buildTrack; buildTrack = function (id) { mansions.routes = []; return rfBaseBuildTrack.apply(this, arguments); }; }

// ----- hooks -----
const rfBaseGround = tsunamiGround;
tsunamiGround = function (x, z, k) {
  const g = rfBaseGround(x, z, k); if (g !== null) return g;
  return roofGround(x, z, k);
};
const rfBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (mansions.routes.length && roofAt(car.pos.x, car.pos.z)) return; // on a route: fine (off its side is the usual drop)
  rfBaseEdgeCheck(car, dt);
};
// along a route your place on the lap moves smoothly from where it leaves the road to where it lands
const rfBaseNearestIdx = nearestIdx;
nearestIdx = function (car, full) {
  if (car && !car.bsFly && mansions.routes.length) {
    const at = roofAt(car.pos.x, car.pos.z);
    if (at) {
      if (roofTerr(at.r, at.s, at.l, at.r.edge) > 0.5) { /* off the road */ let span = at.r.kB - at.r.kA; if (span < 0) span += N; return (at.r.kA + Math.round(span * Math.max(0, Math.min(1, at.s / at.r.len)))) % N; }
    }
  }
  return rfBaseNearestIdx(car, full);
};
// computer cars: some go for each route they come to
const rfBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  car.roofLine = false;
  if (mansions.routes.length && !car.bsFly) {
    for (const r of mansions.routes) {
      if (!roofOpen(r)) continue;
      const [s, l] = roofLocal(r, car.pos.x, car.pos.z);
      if (s < -60 || s > r.len - 15 || Math.abs(l) > 30) continue;
      const key = cars.indexOf(car) + ':' + r.name + ':' + Math.floor((car.prog || 0) / N);
      if (!mansions.greedy.has(key)) mansions.greedy.set(key, Math.random() < TUNING.roofs.aiShare);
      const onIt = s > 0 && Math.abs(l) < TUNING.roofs.half && roofTerr(r, s, l) < roofBuilt(r, s, l) + 0.5; // already up on it: see it through
      if (!mansions.greedy.get(key) && !onIt && !(r.start === 'sign' && typeof bsign !== 'undefined' && bsign.greedy.has(car))) continue;
      car.roofLine = true; const t = Math.max(s, -40) + 22;
      return { x: r.A.x + r.ux * t, y: 0, z: r.A.z + r.uz * t };
    }
  }
  return rfBaseAiTarget(car);
};
const rfBaseAiInput = aiInput;
aiInput = function (car, dt) { const o = rfBaseAiInput(car, dt); if (car.roofLine && o.thr < 1) o.thr = 1; return o; };
// a new match forgets who fancied which route
const rfBaseStartMatch = startMatch;
startMatch = function (...a) { mansions.greedy.clear(); return rfBaseStartMatch(...a); };

window.__roofs = { line: (n, s) => roofLine(mansions.routes[n], s), sections: () => (curTrack.sections || []).map(x => x.name), roofs: mansions, roofAt, roofBuilt, roofTerr, roofLocal, ground: roofGround };
