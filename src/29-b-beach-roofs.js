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
  padBoost: 1.35, // (Quentin 12-19 11:34: "the boosts on top of the mansion don't work") boost strips on every roof: up to this much of top speed
  padTime: 1.2,   // seconds the roof boost lasts after you leave the strip
  rampLen: 16,    // the drive-up ramps: metres long, curving gently onto the roof so they don't throw you over it
  safe: 9,        // (Quentin 18:50: "if you land short... you die") metres of garden either side of a route that are safe to land on
  aiShare: 0.35,  // share of computer cars that go for a roof route each lap
  maxLift: 2.5,   // (Quentin 12-19 15:35: "they throw players super high into the air when we go over the mansions") fastest a ramp or roof may throw you upwards on a route (m/s)
  lipLift: 6,     // ... and at the kick at the end of the last roof, the jump back to the road (m/s)
};
TUNING_RANGES.roofs = {
  padBoost: [1, 2, 0.05, 'Mansions: roof boost (x top speed)'], padTime: [0.2, 4, 0.1, 'Mansions: roof boost time (s)'], rampLen: [8, 40, 1, 'Mansions: drive-up ramp length (m)'],
  roofH: [3, 10, 0.5, 'Mansions: roof height'], half: [5, 10, 0.5, 'Mansions: roof half width'],
  lip: [0, 2, 0.1, 'Mansions: kick at the roof end'], maxLift: [0, 20, 0.5, 'Mansions: most a ramp throws you up (m/s)'], lipLift: [0, 20, 0.5, 'Mansions: jump off the last roof (m/s)'], safe: [0, 15, 0.5, 'Mansions: safe garden either side (m)'], aiShare: [0, 1, 0.05, 'Mansions: computer cars that take a roof route'],
};
// Each route: a straight line from road sample kA to kB (section name + metres in), mansions at [from, to]
// metres along it, how you get onto the first roof ('sign' = only once the sign is down, 'drive' = a ramp).
const ROOF_ROUTES = [
  // (18:50: the S-bend is longer now, so the first route has four mansions)
  { name: 'Mansion row', a: ['Mansion row', 0], b: ['Cliff bends', 0], start: 'sign', mans: [[75, 93], [107, 125], [139, 157], [171, 190]] },
  // (Quentin 12-21: no jump at its end: the 'Welcome to Tsunami Beach' turbo berm carries you round the corner, src/29-e-beach-berm.js)
  { name: 'Cliff bends', a: ['Cliff bends', 0], b: ['Cliff bends', 215], start: 'drive', ramp: 12, mans: [[60, 80], [94, 114], [126, 140]], berm: true },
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
    const r = { name: d.name, kA, kB, A: { x: A.x, z: A.z }, ux, uz, len, start: d.start, ramp: d.ramp || 0, mans: [], berm: !!d.berm && TUNING.berm && TUNING.berm.on };
    // the garden ground along it, sampled once (1 m along, 1 m across)
    // (18:50) the whole stretch between the route and the road is safe too, so a car that lands short can
    // drive back to the road: the grid reaches across to the road on the road's side
    const mid = roofRoadNear(A.x + ux * len / 2, A.z + uz * len / 2), mx = A.x + ux * len / 2, mz = A.z + uz * len / 2;
    const roadSide = Math.sign(-(P[mid.k].x - mx) * uz + (P[mid.k].z - mz) * ux) || 1, reach = Math.ceil(Math.hypot(P[mid.k].x - mx, P[mid.k].z - mz) + 4);
    const W = Math.ceil(C.half + C.safe + 2), lo = roadSide > 0 ? -W : -Math.max(W, reach), hi = roadSide > 0 ? Math.max(W, reach) : W;
    const ns = Math.ceil(len) + 41, nl = hi - lo + 1; // (to 35 m past the end: a car that lands across the road and runs off its far side is still safe)
    r.terr = new Float32Array(ns * nl); r.edge = new Float32Array(ns * nl); r.kg = new Int32Array(ns * nl); r.ns = ns; r.nl = nl; r.W = -lo; r.lo = lo; r.hi = hi; r.roadSide = roadSide;
    // the garden, eased up to the road surface over the last few metres before the road edge, so driving
    // on or off the route never meets a step (any step, even 0.7 m, throws a car into the sky)
    for (let i = 0; i < ns; i++) for (let j = 0; j < nl; j++) {
      const s = i - 5, l = j + lo, x = A.x + ux * s - uz * l, z = A.z + uz * s + ux * l, rd = roofRoadNear(x, z), t = smooth01(1 - rd.e / 6);
      r.terr[i * nl + j] = rd.e <= 0 ? rd.y : BEACH.groundH(x, z) * (1 - t) + rd.y * t; r.edge[i * nl + j] = rd.e; r.kg[i * nl + j] = rd.k;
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
  const m0 = r.mans[0], m1 = r.mans[r.mans.length - 1], Y1 = roofLine(r, m1.b), lip = r.berm ? 0 : C.lip;
  if (s >= m0.a && s <= m1.b) h = roofLine(r, s) + lip * smooth01((s - (m1.b - 4)) / 4);
  else if (s > m1.b && s < m1.b + 8 && !r.berm) h = Y1 + lip - (s - m1.b) * 4; // (a berm route carries straight on onto the berm) // the far edge (steep, but never a sheer step)
  else if (s < m0.a && r.start === 'drive' && s > m0.a - C.rampLen) { const b = roofTerr(r, m0.a - C.rampLen, 0) - 0.3; h = b + (m0.Y - b) * smooth01((s - (m0.a - C.rampLen)) / C.rampLen); } // the drive-up ramp: it eases in and levels out onto the roof (12-19: the old straight one threw cars clean over the first roof)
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
  // (Quentin 12-21: "make the wood effect on the ramps a little bit better") weathered deck planks along the
  // ramp, grain and knots, dark gaps, nail heads, with yellow painted edges so the way up still stands out
  const [w, wc] = mk('#9a6a3c', 512, 512), PL = 8, pw = 512 / PL;
  let seed = 7; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < PL; i++) {
    const x0 = i * pw, tone = 0.82 + rr() * 0.3;
    wc.fillStyle = `rgb(${Math.round(150 * tone)},${Math.round(104 * tone)},${Math.round(62 * tone)})`; wc.fillRect(x0, 0, pw, 512);
    for (let g = 0; g < 26; g++) { // grain: long wavy lines down the plank
      const gx = x0 + 3 + rr() * (pw - 6), a = 0.06 + rr() * 0.12, ph = rr() * 6;
      wc.strokeStyle = rr() < 0.5 ? `rgba(60,35,15,${a})` : `rgba(230,190,140,${a})`; wc.lineWidth = 1 + rr() * 2; wc.beginPath();
      for (let y = 0; y <= 512; y += 16) wc.lineTo(gx + Math.sin(y * 0.02 + ph) * 3, y); wc.stroke();
    }
    if (rr() < 0.7) { const ky = rr() * 512, kx = x0 + pw * (0.3 + rr() * 0.4); wc.fillStyle = 'rgba(70,40,18,0.55)'; wc.beginPath(); wc.ellipse(kx, ky, 5, 11, 0, 0, 6.3); wc.fill(); }
    const cut = rr() * 512; wc.fillStyle = 'rgba(40,24,10,0.8)'; wc.fillRect(x0, cut, pw, 3); // a butt joint
    wc.fillStyle = 'rgba(35,22,10,0.9)'; wc.fillRect(x0, 0, 3, 512); // the gap between planks
    wc.fillStyle = 'rgba(40,40,44,0.9)'; for (const y of [cut - 9, cut + 12, 120, 380]) for (const dx of [10, pw - 10]) { wc.beginPath(); wc.arc(x0 + dx, (y + 512) % 512, 2.2, 0, 6.3); wc.fill(); }
  }
  wc.fillStyle = 'rgba(255,200,40,0.92)'; wc.fillRect(0, 0, 34, 512); wc.fillRect(478, 0, 34, 512); // painted edges
  const wt = t(w); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.anisotropy = 4;
  return (roofTex = { board: t(b), arrow: t(f), wood: wt });
}
// a straight boost strip along a route from s0 to s1, on the roof line
function roofBoostMesh(r, s0, s1, half) {
  const pts = [], bs = [], len = [], idx = [], n = Math.max(2, Math.ceil((s1 - s0) / 2)), total = s1 - s0;
  for (let i = 0; i <= n; i++) {
    const s = s0 + total * i / n, y = roofLine(r, s) + 0.12;
    for (const sd of [-1, 1]) { const l = sd * half; pts.push(r.A.x + r.ux * s - r.uz * l, y, r.A.z + r.uz * s + r.ux * l); bs.push(-sd * half, s - s0, half); len.push(total); }
    if (i) { const v = i * 2; idx.push(v - 2, v - 1, v, v - 1, v + 1, v); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('bs', new T.Float32BufferAttribute(bs, 3)); g.setAttribute('bsLen', new T.Float32BufferAttribute(len, 1));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new T.Mesh(g, boostStripMat()); m.renderOrder = 3; m.frustumCulled = false; m.userData.dynamic = true;
  m.onBeforeRender = () => { BOOST_STRIP.t.value = performance.now() / 1000; };
  return m;
}
function roofsBuild() {
  roofsPlace();
  const C = TUNING.roofs, pastel = [0xfafafa, 0xfff3e0, 0xe0f7fa, 0xfce4ec, 0xfffde7];
  const M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const roofM = M(0xd8d2c4), glassM = new T.MeshStandardMaterial({ color: 0x2b5d8a, roughness: 0.2, metalness: 0.4 }), poolM = new T.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.1 });
  const woodM = len => { const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, map: roofTextures().wood.clone() }); m.map.repeat.set(1, Math.max(1, len / 6)); m.map.needsUpdate = true; return m; };
  const rampM = woodM(TUNING.roofs.rampLen / 5), lipM = woodM(4);
  let n = 0;
  for (const r of mansions.routes) {
    const yaw = Math.atan2(r.ux, r.uz), at = (s, l) => ({ x: r.A.x + r.ux * s - r.uz * l, z: r.A.z + r.uz * s + r.ux * l });
    const box = (m, s, l, y, w, h, d, rx = 0) => { const p = at(s, l), o = new T.Mesh(boxGeo, m); o.position.set(p.x, y, p.z); o.rotation.order = 'YXZ'; o.rotation.set(rx, yaw, 0); o.scale.set(w, h, d); o.castShadow = o.receiveShadow = true; trackGroup.add(o); return o; };
    // arrow boards either side of the way in
    { const m0 = r.mans[0], s0 = m0.a - (r.start === 'drive' ? C.rampLen : 16) - 4, bm = new T.MeshStandardMaterial({ map: roofTextures().board, roughness: 0.6 }), poleM = M(0x333333);
      // (Quentin 12-21: the JUMP boards stood in the middle of the road) a board that would stand on the road
      // moves up beside the route until it's on the verge; they flash
      bm.emissive.set(0xffffff); bm.emissiveMap = bm.map; bm.emissiveIntensity = 0.2;
      for (const sd of [-1, 1]) {
        const l = sd * (C.half + 2.5); let sb = s0;
        for (let it = 0; it < 40; it++) { const q = at(sb, l), nr = nearestOnTrack(q.x, q.z); if (Math.hypot(q.x - P[nr.i].x, q.z - P[nr.i].z) > ROAD_W + SH[nr.i] + 2) break; sb += 1.5; }
        const p = at(sb, l), gy = roofTerr(r, sb, l);
        const pole = new T.Mesh(boxGeo, poleM); pole.scale.set(0.3, 7, 0.3); pole.position.set(p.x, gy + 3.5, p.z); trackGroup.add(pole);
        const bd = new T.Mesh(new T.PlaneGeometry(5, 2.5), bm); bd.position.set(p.x, gy + 6.2, p.z); bd.rotation.y = yaw + Math.PI; trackGroup.add(bd);
        bd.userData.dynamic = true; bd.onBeforeRender = () => { bm.emissiveIntensity = Math.sin(performance.now() / 1000 * 7) > 0 ? 1.1 : 0.15; };
        const back = new T.Mesh(boxGeo, poleM); back.scale.set(5.1, 2.6, 0.12); back.rotation.y = yaw; back.position.set(p.x + r.ux * 0.1, gy + 6.2, p.z + r.uz * 0.1); trackGroup.add(back);
      } }
    r.mans.forEach((m, i) => {
      const mid = (m.a + m.b) / 2, L = m.b - m.a, W = C.half * 2 + 2, base = Math.min(roofTerr(r, m.a, 0), roofTerr(r, m.b, 0), roofTerr(r, mid, C.half), roofTerr(r, mid, -C.half)) - 2;
      const ya = roofLine(r, m.a), yb = roofLine(r, m.b), ym = (ya + yb) / 2, tilt = Math.atan2(yb - ya, L);
      const wall = M(pastel[n++ % pastel.length]), hgt = Math.min(ya, yb) - 0.3 - base;
      const nx = r.mans[i + 1];
      if (BEACH.builtHD && typeof bhMansion === 'function') { // the beach look pass: a modelled mansion, same size
        const hm = bhMansion(W, hgt, L, pastel[(n - 1) % pastel.length], [ym - base - 2.2, ym - base - 4.8], nx ? [] : [[1, yb - base - 2.2]]), p = at(mid, 0);
        hm.position.set(p.x, base, p.z); hm.rotation.y = yaw; trackGroup.add(hm);
      } else box(wall, mid, 0, base + hgt / 2, W, hgt, L);
      box(roofM, mid, 0, ym - 0.15, W + 0.6, 0.3, L / Math.cos(tilt) + 0.6, -tilt); // the roof you drive on
      // a roofed bridge on to the next mansion: the roof carries straight on
      if (nx) {
        const ga = m.b, gb = nx.a, gm = (ga + gb) / 2, gl = gb - ga, y0 = roofLine(r, ga), y1 = roofLine(r, gb), gt = Math.atan2(y1 - y0, gl);
        box(roofM, gm, 0, (y0 + y1) / 2 - 0.15, W + 0.6, 0.3, gl / Math.cos(gt) + 0.6, -gt);
        for (const sd of [-1, 1]) box(glassM, gm, sd * (W / 2), (y0 + y1) / 2 - 1.6, 0.25, 2.6, gl + 0.6); // its glass sides
        const gbase = Math.min(roofTerr(r, ga, 0), roofTerr(r, gb, 0)) - 2; box(wall, gm, 0, gbase + (Math.min(y0, y1) - 3.2 - gbase) / 2, 3, Math.min(y0, y1) - 3.2 - gbase, gl); // and a pillar under it
      }
      if (!(BEACH.builtHD && typeof bhMansion === 'function')) {
        for (const side of [-1, 1]) for (let f = 0; f < 2; f++) box(glassM, mid, side * (W / 2 + 0.05), ym - 2.2 - f * 2.6, 0.2, 1.4, L * 0.8); // glass bands down each side
        if (!nx) box(glassM, m.b + 0.05, 0, yb - 2.2, W * 0.8, 1.4, 0.2);
      }
      box(poolM, mid - L * 0.15, C.half * 0.55, ym + 0.12, C.half * 0.6, 0.05, L * 0.35); // a rooftop pool, to one side
      if (!nx && !r.berm) { const lipL = 4, lipA = Math.atan(C.lip / lipL); box(lipM, m.b - lipL / 2, 0, yb + C.lip / 2 - 0.1, W - 1, 0.25, lipL / Math.cos(lipA), -lipA); } // the kick, at the very end
      if (i === 0 && r.start === 'drive') { // the ramp, in a few pieces so it follows the curve up onto the roof
        const L2 = C.rampLen, b0 = roofTerr(r, m.a - L2, 0) - 0.3, hAt = q => b0 + (m.Y - b0) * smooth01(q / L2);
        for (let q = 0; q < L2; q += L2 / 5) { const q2 = q + L2 / 5, y0 = hAt(q), y1 = hAt(q2), ang = Math.atan2(y1 - y0, L2 / 5); box(rampM, m.a - L2 + (q + q2) / 2, 0, (y0 + y1) / 2 - 0.25, W - 2, 0.5, L2 / 5 / Math.cos(ang) + 0.3, -ang); }
      }
      // a boost strip along the roof (the game's own pulsing chevrons)
      trackGroup.add(roofBoostMesh(r, m.a + 1, m.b - 4, C.half - 0.5));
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
// At boost speed a ramp or a rise between roofs pitched cars 8 m into the air, clean over the first two mansions:
// the ground following hands the car the ramp's whole upward speed as it leaves it. On a route, a car leaving
// the ground keeps only a little of that, so it stays on the roofs; the kick at the end is a real (smaller) jump.
const rfBaseVertical = carVerticalTick;
carVerticalTick = function (car, dt) {
  const wasAir = car.air;
  rfBaseVertical(car, dt);
  if (!car.air || wasAir || !mansions.routes.length || !(car.vy > 0)) return;
  const at = roofAt(car.pos.x, car.pos.z); if (!at) return;
  const C = TUNING.roofs, last = at.r.mans[at.r.mans.length - 1], lip = !at.r.berm && at.s > last.b - 6 && at.s < last.b + 4;
  car.vy = Math.min(car.vy, lip ? C.lipLift : C.maxLift);
};
// the roof boost strips: on a roof, heading along it, you're pushed up to padBoost x top speed
const rfBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  const F = TUNING.feel, C = TUNING.roofs;
  if (mansions.routes.length && car.alive && !car.air) {
    const at = roofAt(car.pos.x, car.pos.z);
    if (at && Math.abs(at.l) < C.half && at.r.mans.some(m => at.s > m.a && at.s < m.b - 3) && (car.gy || 0) > roofLine(at.r, at.s) - 0.6) {
      const fw = Math.sin(car.h) * at.r.ux + Math.cos(car.h) * at.r.uz;
      if (fw > 0.5) {
        const want = F.topSpeed * C.padBoost, vf = car.vel.x * Math.sin(car.h) + car.vel.y * Math.cos(car.h);
        if (vf < want) { const add = Math.min(want - vf, 90 * dt); car.vel.x += Math.sin(car.h) * add; car.vel.y += Math.cos(car.h) * add; }
        if (!(car.rfBoost > 0.2)) { sfx('boost.pad', car, 0.7); burst(car.pos.x, (car.gy || 0) + 0.5, car.pos.z, 0xffb030, 10, 6, 3, 0.5); if (car.human) rumble(car, 0.3, 0.5, 120); }
        car.rfBoost = C.padTime;
      }
    }
  }
  if (!(car.rfBoost > 0)) return rfBaseDriveCar(car, inp, dt);
  car.rfBoost -= dt; const t0 = F.topSpeed; F.topSpeed *= 1 + (C.padBoost - 1) * Math.min(1, car.rfBoost / 0.5);
  try { return rfBaseDriveCar(car, inp, dt); } finally { F.topSpeed = t0; }
};
// along a route your place on the lap moves smoothly from where it leaves the road to where it lands
const rfBaseNearestIdx = nearestIdx;
nearestIdx = function (car, full) {
  if (car && !car.bsFly && mansions.routes.length) {
    const at = roofAt(car.pos.x, car.pos.z);
    if (at) {
      // off the road: your place is the road sample nearest you (sampled with the grid), never going backwards,
      // so when you land back on the road your place is already right there (12-19: a jump in place as you
      // came down off the last roof threw cars up or knocked them out)
      if (roofTerr(at.r, at.s, at.l, at.r.edge) > 0.5) {
        const r = at.r, i = Math.max(0, Math.min(r.ns - 1, Math.round(at.s + 5))), j = Math.max(0, Math.min(r.nl - 1, Math.round(at.l - r.lo))), k = r.kg[i * r.nl + j];
        let d = k - car.idx; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
        return d >= 0 ? k : car.idx;
      }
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
