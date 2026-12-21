// ---------- Wreck: weapons blow up the scenery, on every track ----------
// (Quentin 12-21: "make the objects in all levels more interactive as well, weapons blow them up, once they're
// gone they're gone, basically anything and everything.")
// Works on the finished scenery, however a track built it: after the merges and look passes, each track's
// trackGroup holds plain meshes (a prop), instanced batches (trees, stalls, rocks: each copy is a prop) and big
// merged meshes (a whole area of boxes, walls and roofs baked into one). A merged mesh is split back into its
// pieces by which triangles touch. Any blast (car weapons, the mouse gunner's rockets, chopper bombs, lava
// bombs) knocks down the pieces near it: they burst into tumbling chunks and stay gone until the next match.
// Big things take a few hits; whatever stood on a piece that goes comes down with it.
// Missiles, homing missiles and drums now blow up on the first prop they fly into (not only on cars), the
// machine gun chips props away, and a car drives straight through small things (bins, crates, signs, bushes).
// What never breaks: anything you drive on or over (road, verges, ramps, kickers, boost pads, bridges and their
// piers, the beach mansion roofs, the pyramid), long walls/hedges/banks at the road edge that you bounce off,
// anything bigger than TUNING.wreck.maxR, things that move (animals, people, flags, windmills), and the props
// with their own smash rules (beach huts, lighthouse, boat ramp, Beach sign, inn doors, weapon hideouts).
// Joined laptops get the same wreckage: the host sends which pieces went (by their place in the scenery).
TUNING.wreck = {
  on: 1,          // 1 = weapons break the scenery, 0 = off
  reach: 0.65,    // a piece breaks when a blast lands within this share of its radius of it
  maxR: 22,       // anything with a radius above this (m) never breaks (hills, the castle, the sea)
  hp2: 5,         // pieces this bulky (side of a box of the same size, m) or more take two hits (a house) ...
  hp3: 11,        // ... and this bulky, three (a nuke does three at once)
  chunks: 1,      // how many tumbling chunks a broken piece throws out (1 = normal)
  ramR: 2.2,      // a car drives through anything smaller than this (radius, m; 0 = never)
  gun: 0.25,      // how much of a hit one machine-gun round does
  life: 3.2,      // seconds the chunks lie about before sinking away
};
TUNING_RANGES.wreck = {
  on: [0, 1, 1, 'Wreck: weapons break scenery'], reach: [0.3, 1.2, 0.05, 'Wreck: blast reach'],
  maxR: [6, 40, 1, 'Wreck: biggest thing that can break (m)'], chunks: [0, 3, 0.1, 'Wreck: chunks per piece'],
  ramR: [0, 5, 0.1, 'Wreck: cars drive through things this small (m)'], gun: [0, 1, 0.05, 'Wreck: machine-gun damage'],
};

const wreck = {
  tg: null, meshes: [], mgrid: new Map(), rgrid: new Map(), ugrid: new Map(), info: new Map(), roots: new Map(),
  units: new Map(), bgrid: new Map(), carved: [], hidden: [], undo: [], gone: 0, work: [], excl: new Set(), sent: [], stats: { units: 0, prot: 0, gone: 0 },
};
const WK_MCELL = 40, WK_UCELL = 12, WK_RCELL = 20;
const wkKey = (i, j) => i * 100003 + j;
const wkM4 = new T.Matrix4(), wkV = new T.Vector3(), wkBox = new T.Box3(), wkCol = new T.Color();

// ----- once per built track: list its meshes (the same order on every screen), a grid of the road -----
function wreckInit() {
  wreck.tg = trackGroup; wreck.meshes = []; wreck.mgrid.clear(); wreck.rgrid.clear(); wreck.ugrid.clear();
  wreck.info.clear(); wreck.roots.clear(); wreck.units.clear(); wreck.bgrid.clear(); wreck.carved = []; wreck.hidden = []; wreck.undo = []; wreck.work = []; wreck.gone = 0;
  wreck.stats = { units: 0, prot: 0, gone: 0 };
  if (!trackGroup) return;
  trackGroup.updateMatrixWorld(true);
  // the road: which samples are near each 20 m square
  for (let k = 0; k < N; k++) {
    const i = Math.floor(P[k].x / WK_RCELL), j = Math.floor(P[k].z / WK_RCELL), key = wkKey(i, j);
    if (!wreck.rgrid.has(key)) wreck.rgrid.set(key, []);
    wreck.rgrid.get(key).push(k);
  }
  // the props with their own smash rules
  const ex = wreck.excl = new Set();
  const add = o => { if (o && o.isObject3D) ex.add(o); };
  if (typeof BEACH !== 'undefined' && curTrack && curTrack.theme === 'beach') {
    for (const h of BEACH.looseHuts || []) add(h.g);
    if (BEACH.lighthouse) add(BEACH.lighthouse.g);
    if (BEACH.beam) add(BEACH.beam);
  }
  if (typeof tsu !== 'undefined' && tsu.rampMesh) add(tsu.rampMesh);
  if (typeof smash !== 'undefined' && smash.rubble) add(smash.rubble);
  if (typeof bsign !== 'undefined' && bsign.g) add(bsign.g);
  if (typeof TB !== 'undefined' && TB.doors) add(TB.doors);
  if (typeof THISTLE !== 'undefined' && THISTLE.doors) add(THISTLE.doors);
  if (typeof VOLC !== 'undefined' && VOLC.bridge && curTrack && curTrack.id === 'volcano') add(VOLC.bridge);
  // every mesh, in build order, sorted into 40 m squares by its bounds
  const use = new Map();
  trackGroup.traverse(o => { delete o.userData.wreckUnit; if (o.isMesh && o.geometry) use.set(o.geometry, (use.get(o.geometry) || 0) + 1); });
  trackGroup.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const n = wreck.meshes.length; wreck.meshes.push(o);
    // its name on every screen: where it sits in the scenery (child numbers from the top), which doesn't shift
    // when the track adds moving things later
    let key = ''; for (let a = o; a && a !== trackGroup && a.parent; a = a.parent) key = a.parent.children.indexOf(a) + (key ? '.' + key : '');
    if (o.isSkinnedMesh) return;
    let skip = false, dyn = false;
    for (let a = o; a && a !== trackGroup; a = a.parent) { if (ex.has(a) || a.userData.noWreck) skip = true; if (a.userData.dynamic) dyn = true; }
    if (skip) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    let c, r;
    if (o.isInstancedMesh) { o.computeBoundingSphere(); c = o.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); r = o.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); }
    else { c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); }
    if (!isFinite(r) || !isFinite(c.x)) return;
    wreck.info.set(o, { n, key, dyn, shared: use.get(g) > 1, done: false, verts: g.attributes.position.count, c, r });
    const i0 = Math.floor((c.x - r) / WK_MCELL), i1 = Math.floor((c.x + r) / WK_MCELL), j0 = Math.floor((c.z - r) / WK_MCELL), j1 = Math.floor((c.z + r) / WK_MCELL);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 2500) { (wreck.mgrid.get('big') || wreck.mgrid.set('big', []).get('big')).push(o); return; }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = wkKey(i, j); if (!wreck.mgrid.has(key)) wreck.mgrid.set(key, []); wreck.mgrid.get(key).push(o); }
    wreck.work.push(o);
  });
  // break the big merged meshes into pieces a little at a time, in the background
  wreck.work.sort((a, b) => wreck.info.get(b).verts - wreck.info.get(a).verts);
}
function wreckBackground() {
  if (wreck.tg !== trackGroup || !wreck.work.length) return;
  const t0 = performance.now();
  while (wreck.work.length && performance.now() - t0 < 6) wreckAnalyse(wreck.work.shift());
}
setInterval(() => { try { if (TUNING.wreck.on) wreckBackground(); } catch (e) { wreck.work = []; } }, 40);

// ----- is (x, z) on something you drive on? returns the road heights there (none = not) -----
function wkRoadYs(x, z, pad, out) {
  out.length = 0;
  const i0 = Math.floor(x / WK_RCELL), j0 = Math.floor(z / WK_RCELL);
  let bestK = -1, bestD = 1e9;
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const list = wreck.rgrid.get(wkKey(i, j)); if (!list) continue;
    for (const k of list) {
      const p = P[k], dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < bestD) { bestD = d2; bestK = k; }
      const along = dx * TAN[k].x + dz * TAN[k].z; if (Math.abs(along) > SPACING * 0.75 + 0.5) continue;
      const lat = dx * NRM[k].x + dz * NRM[k].z;
      if (Math.abs(lat) <= ROAD_W + SH[k] + pad) out.push(p.y + along * (GRADE[k] || 0));
    }
  }
  // Thistlebridge's courtyard, fields and inn passage
  if (typeof TB !== 'undefined' && TB.drivable && curTrack && curTrack.id === 'thistle' && bestK >= 0 && TB.drivable(x, z, pad)) out.push(groundYAt(x, z, bestK));
  // a track's own ground: dune roads, the pyramid, Starport's halo, the beach and its mansion roofs
  if (trackGroundHook && bestK >= 0) { try { const g = trackGroundHook(x, z, bestK); if (g !== null && g !== undefined && isFinite(g)) out.push(g); } catch (e) {} }
  return out;
}
const wkYs = [];
function wkProtected(u) {
  const ext = Math.max(u.max.x - u.min.x, u.max.z - u.min.z), h = u.max.y - u.min.y;
  if (u.r > TUNING.wreck.maxR) return 'big';
  const xs = [u.min.x, (u.min.x + u.max.x) / 2, u.max.x], zs = [u.min.z, (u.min.z + u.max.z) / 2, u.max.z];
  // the beach mansions' roof-jump routes (and the gardens between, where a short jump lands)
  if (typeof mansions !== 'undefined' && curTrack && curTrack.theme === 'beach') for (const rt of mansions.routes || []) {
    const half = (TUNING.roofs ? TUNING.roofs.half : 7) + 1.5;
    // the box against the strip: test its corners and middle
    const pts = [[u.min.x, u.min.z], [u.max.x, u.min.z], [u.min.x, u.max.z], [u.max.x, u.max.z], [u.c.x, u.c.z]];
    let lo = 1e9, hi = -1e9, l0 = 1e9, l1 = -1e9;
    for (const [x, z] of pts) { const dx = x - rt.A.x, dz = z - rt.A.z, al = dx * rt.ux + dz * rt.uz, lat = dx * -rt.uz + dz * rt.ux; lo = Math.min(lo, al); hi = Math.max(hi, al); l0 = Math.min(l0, lat); l1 = Math.max(l1, lat); }
    if (hi > -4 && lo < rt.len + 4 && l1 > -half && l0 < half) return 'a roof route';
  }
  let onRoad = false, nearEdge = false;
  for (const x of xs) for (const z of zs) {
    for (const ry of wkRoadYs(x, z, 2.2, wkYs)) {
      if (ry < u.min.y - 3 || ry > u.max.y + 1.6) continue;              // a road well above or below it
      if (u.max.y < ry + 0.6 && u.min.y < ry - 1.5) return 'holds up the road'; // a pier, an embankment
      if (u.min.y > ry + 3) continue;                                    // overhead (a banner, an arch's top)
      nearEdge = true;
    }
  }
  // on the road itself: its middle, or two of four points set in from its corners, are on drivable ground
  // (a house beside the courtyard only touches it at its front: that's not on it)
  const fx = (u.max.x - u.min.x) * 0.3, fz = (u.max.z - u.min.z) * 0.3;
  const onAt = (x, z) => { for (const ry of wkRoadYs(x, z, 0, wkYs)) if (ry >= u.min.y - 3 && ry <= u.max.y + 1.6 && u.min.y <= ry + 3) return true; return false; };
  if (onAt(u.c.x, u.c.z)) onRoad = true;
  else { let n = 0; for (const [x, z] of [[u.min.x + fx, u.min.z + fz], [u.max.x - fx, u.min.z + fz], [u.min.x + fx, u.max.z - fz], [u.max.x - fx, u.max.z - fz]]) if (onAt(x, z)) n++; onRoad = n >= 2; }
  if (onRoad && (ext > 6 || (h < 2.5 && ext > 2.4))) return 'on the road'; // a ramp, a kicker, a boost pad, a bridge, a log you drive through
  // a long low hedge, fence or stone wall along the edge: the soft wall you bounce off
  if (nearEdge && !onRoad && ext > 5 && h < 2.6) return 'a wall';
  return '';
}

// ----- the pieces of one mesh -----
function wkUnit(o, sub, min, max, extra, id) {
  const u = Object.assign({ o, sub, id: id || wreck.info.get(o).key + ':' + sub, min, max, gone: false, dmg: 0 }, extra);
  u.c = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
  u.r = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2;
  const side = Math.cbrt(Math.max(0.01, (max.x - min.x) * (max.y - min.y) * (max.z - min.z))); // how bulky it is (a tall thin pole is not)
  u.hp = side >= TUNING.wreck.hp3 ? 3 : side >= TUNING.wreck.hp2 ? 2 : 1;
  u.prot = max.y - min.y < 0.3 ? 'flat' : wkProtected(u);
  wreck.stats.units++; if (u.prot) wreck.stats.prot++;
  wreck.units.set(u.id, u);
  if (!u.prot) {
    const i0 = Math.floor(min.x / WK_UCELL), i1 = Math.floor(max.x / WK_UCELL), j0 = Math.floor(min.z / WK_UCELL), j1 = Math.floor(max.z / WK_UCELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = wkKey(i, j); if (!wreck.ugrid.has(key)) wreck.ugrid.set(key, []); wreck.ugrid.get(key).push(u); }
  }
  return u;
}
function wkGlow(o) { const m = Array.isArray(o.material) ? o.material[0] : o.material; return !m || m.transparent || m.blending === T.AdditiveBlending; }
function wkHash(o) { const e = o.matrixWorld.elements; return e[12] + e[13] * 3.1 + e[14] * 7.3 + e[0] + e[2] * 2 + e[5] * 1.7; }
// split a shape into the pieces whose triangles touch (cached per shape, in its own space)
const wkCompCache = new WeakMap();
function wkComps(g) {
  if (wkCompCache.has(g)) return wkCompCache.get(g);
  const pos = g.attributes.position, idx = g.index, nv = pos.count, nt = idx ? idx.count / 3 : nv / 3, res = [];
  wkCompCache.set(g, res);
  if (nt < 2 || nv > 3e6) return res;
  const pa = pos.isInterleavedBufferAttribute ? pos.data.array : pos.array, st = pos.isInterleavedBufferAttribute ? pos.data.stride : 3, of = pos.isInterleavedBufferAttribute ? pos.offset : 0;
  const weld = new Int32Array(nv), map = new Map();
  for (let v = 0; v < nv; v++) {
    const b = v * st + of, key = (Math.round(pa[b] * 500) * 73856093) ^ (Math.round(pa[b + 1] * 500) * 19349663) ^ (Math.round(pa[b + 2] * 500) * 83492791);
    const w = map.get(key); if (w === undefined) { map.set(key, v); weld[v] = v; } else weld[v] = w;
  }
  const par = new Int32Array(nv); for (let v = 0; v < nv; v++) par[v] = v;
  const find = v => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
  const ia = idx ? idx.array : null, vi = t => (ia ? ia[t] : t);
  for (let t = 0; t < nt; t++) {
    const a = find(weld[vi(t * 3)]), b = find(weld[vi(t * 3 + 1)]); if (a !== b) par[b] = a;
    const a2 = find(a), c = find(weld[vi(t * 3 + 2)]); if (a2 !== c) par[c] = a2;
  }
  const comp = new Map();
  for (let t = 0; t < nt; t++) { const rv = find(weld[vi(t * 3)]); let l = comp.get(rv); if (!l) comp.set(rv, l = []); l.push(t); }
  if (comp.size < 2) return res;
  const col = g.attributes.color;
  for (const tris of comp.values()) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, cr = 0, cg = 0, cb = 0, cn = 0;
    for (const t of tris) for (let q = 0; q < 3; q++) {
      const v = vi(t * 3 + q), b = v * st + of, x = pa[b], y = pa[b + 1], z = pa[b + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      if (col && cn < 30 && (t + q) % 3 === 0) { cr += col.getX(v); cg += col.getY(v); cb += col.getZ(v); cn++; }
    }
    res.push({ tris: Int32Array.from(tris), min: new T.Vector3(x0, y0, z0), max: new T.Vector3(x1, y1, z1), col: cn ? new T.Color(cr / cn, cg / cn, cb / cn) : null });
  }
  return res;
}
// the colour chunks of it should be: its material, its painted corners, its picture
const wkMapCache = new WeakMap();
function wkMapAvg(tex) {
  if (!tex || !tex.image) return null;
  if (wkMapCache.has(tex)) return wkMapCache.get(tex);
  let c = null;
  try {
    const im = tex.image, cv = document.createElement('canvas'); cv.width = cv.height = 4; const cx = cv.getContext('2d');
    if (im.data && im.width) { const d = im.data, n = Math.min(d.length / 4, 4096), s = Math.max(1, Math.floor(d.length / 4 / n)); let r = 0, g = 0, b = 0, k = 0; for (let i = 0; i < d.length / 4; i += s) { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; k++; } const f = d instanceof Float32Array ? 1 : 255; c = new T.Color(r / k / f, g / k / f, b / k / f); }
    else { cx.drawImage(im, 0, 0, 4, 4); const d = cx.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 16; i++) { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; } c = new T.Color().setRGB(r / 16 / 255, g / 16 / 255, b / 16 / 255, T.SRGBColorSpace); }
  } catch (e) { c = null; }
  wkMapCache.set(tex, c); return c;
}
function wkColour(o, vcol, inst) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material, c = new T.Color(m && m.color ? m.color : 0x9e9e9e);
  if (vcol && (!m || m.vertexColors || c.getHex() === 0xffffff)) c.multiply(vcol);
  else if (!vcol && o.geometry.attributes.color && m && m.vertexColors) { const comps = [{ col: null }]; const col = o.geometry.attributes.color; let r = 0, g = 0, b = 0, n = 0; for (let v = 0; v < col.count && n < 40; v += Math.max(1, Math.floor(col.count / 40)), n++) { r += col.getX(v); g += col.getY(v); b += col.getZ(v); } if (n) c.multiply(new T.Color(r / n, g / n, b / n)); void comps; }
  const mc = m && wkMapAvg(m.map); if (mc) c.multiply(mc);
  if (inst) c.multiply(inst);
  return c.getHex();
}
function wkWorldBox(lmin, lmax, mtx) { wkBox.min.copy(lmin); wkBox.max.copy(lmax); wkBox.applyMatrix4(mtx); return { min: { x: wkBox.min.x, y: wkBox.min.y, z: wkBox.min.z }, max: { x: wkBox.max.x, y: wkBox.max.y, z: wkBox.max.z } }; }
const WK_CLUSTER = 6; // shapes this big (radius, m) are checked for being a bunch of separate things (a clump of trees)
function wreckAnalyse(o) {
  const inf = wreck.info.get(o); if (!inf || inf.done) return; inf.done = true;
  const MAXR = TUNING.wreck.maxR, g = o.geometry;
  if (o.isInstancedMesh) {
    if (!g.boundingBox) g.computeBoundingBox();
    const w = new T.Matrix4(), hasCol = !!o.instanceColor, lr = g.boundingBox.getSize(wkV).length() / 2;
    let comps = null;
    for (let k = 0; k < o.count; k++) {
      o.getMatrixAt(k, wkM4); w.multiplyMatrices(o.matrixWorld, wkM4);
      if (Math.abs(w.determinant()) < 1e-9) continue; // already hidden
      const ic = hasCol ? (o.getColorAt(k, wkCol), wkCol.clone()) : null;
      const h0 = inf.dyn ? o.instanceMatrix.array[k * 16 + 12] + o.instanceMatrix.array[k * 16 + 13] * 3.1 + o.instanceMatrix.array[k * 16 + 14] * 7.3 : undefined;
      if (!inf.dyn && lr * w.getMaxScaleOnAxis() >= WK_CLUSTER) { if (comps === null) comps = wkComps(g); }
      if (comps && comps.length > 1 && comps.length < 600 && !inf.dyn) {
        comps.forEach((cp, j) => { const b = wkWorldBox(cp.min, cp.max, w); wkUnit(o, k + '.' + j, b.min, b.max, { kind: 'ic', k, tris: cp.tris, col: wkColour(o, cp.col, ic) }); });
        continue;
      }
      const b = wkWorldBox(g.boundingBox.min, g.boundingBox.max, w);
      const u = wkUnit(o, k, b.min, b.max, { kind: 'i', col: wkColour(o, null, ic) });
      if (h0 !== undefined) u.h0 = h0;
    }
    return;
  }
  if (!inf.shared && inf.r >= WK_CLUSTER) {
    // one shape that is really many things (a merged area of boxes, walls and roofs): its pieces
    const comps = wkComps(g);
    if (comps.length > 1) {
      comps.forEach((cp, j) => {
        const b = wkWorldBox(cp.min, cp.max, o.matrixWorld);
        const br = Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / 2;
        const big = { o, g, tris: cp.tris, min: b.min, max: b.max, cut: null, cen: null };
        if (br > MAXR) {
          if (br < MAXR * 3 && !wkProtected({ min: b.min, max: b.max, r: 0, c: { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2 } })) wkBigAdd(big);
          return;
        }
        const u = wkUnit(o, j, b.min, b.max, { kind: 'c', tris: cp.tris, col: wkColour(o, cp.col, null) });
        if (br >= 8 && !u.prot) { big.u = u; wkBigAdd(big); } // a frame across several houses: cut where one goes
        if (inf.dyn) u.h0 = wkHash(o);
      });
      return;
    }
    if (inf.r >= MAXR) return; // one big shape (the ground, a hill)
  }
  if (inf.r >= MAXR) return; // a shared big shape: leave it
  // a prop of its own: break the biggest group around it that's still prop-sized
  let root = o;
  for (let a = o.parent; a && a !== trackGroup; a = a.parent) {
    if (wreck.excl.has(a) || a.userData.noWreck) return;
    let rr = wreck.roots.get(a);
    if (rr === undefined) { wkBox.setFromObject(a); rr = wkBox.isEmpty() ? 1e9 : wkBox.getSize(wkV).length() / 2; wreck.roots.set(a, rr); }
    if (rr >= MAXR) break;
    root = a;
  }
  if (root !== o && root.userData.wreckUnit) return; // already made from another of its meshes
  wkBox.setFromObject(root); if (wkBox.isEmpty()) return;
  let first = inf; root.traverse(q => { const qi = wreck.info.get(q); if (qi && qi.n < first.n) first = qi; }); first = first.key; // named by its first mesh, the same on every screen
  const u = wkUnit(o, 'm', { x: wkBox.min.x, y: wkBox.min.y, z: wkBox.min.z }, { x: wkBox.max.x, y: wkBox.max.y, z: wkBox.max.z }, { kind: 'm', root, col: wkColour(o, null, null) }, first + ':m');
  root.userData.wreckUnit = u;
  if (inf.dyn) u.h0 = wkHash(root);
}
// make sure every mesh near (x, z) has been split into pieces
function wkEnsure(x, z, R) {
  const i0 = Math.floor((x - R) / WK_MCELL), i1 = Math.floor((x + R) / WK_MCELL), j0 = Math.floor((z - R) / WK_MCELL), j1 = Math.floor((z + R) / WK_MCELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of wreck.mgrid.get(wkKey(i, j)) || []) { const inf = wreck.info.get(o); if (!inf.done) wreckAnalyse(o); }
}
function wkNear(x, z, R, fn) {
  const seen = new Set(), i0 = Math.floor((x - R) / WK_UCELL), i1 = Math.floor((x + R) / WK_UCELL), j0 = Math.floor((z - R) / WK_UCELL), j1 = Math.floor((z + R) / WK_UCELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const u of wreck.ugrid.get(wkKey(i, j)) || []) { if (u.gone || seen.has(u)) continue; seen.add(u); fn(u); }
}
// can this piece break right now? (shown, standing still)
function wkLive(u) {
  if (u.gone || u.prot || u.anim) return false;
  for (let a = u.kind === 'm' ? u.root : u.o; a; a = a.parent) if (!a.visible) return false;
  const mt = Array.isArray(u.o.material) ? u.o.material[0] : u.o.material; if (mt && (mt.visible === false || mt.colorWrite === false || mt.opacity < 0.05)) return false; // a hidden helper
  if (u.h0 !== undefined) {
    let h;
    if (u.kind === 'i') { const a = u.o.instanceMatrix.array, b = u.sub * 16; h = a[b + 12] + a[b + 13] * 3.1 + a[b + 14] * 7.3; }
    else { (u.kind === 'm' ? u.root : u.o).updateWorldMatrix(true, false); h = wkHash(u.kind === 'm' ? u.root : u.o); }
    if (Math.abs(h - u.h0) > 0.01) { u.anim = true; return false; } // it moves (an animal, a person, a turning sail)
  }
  return true;
}
function wkDistXZ(u, x, z) {
  const dx = Math.max(u.min.x - x, 0, x - u.max.x), dz = Math.max(u.min.z - z, 0, z - u.max.z);
  return Math.hypot(dx, dz);
}

// ----- knocking pieces down -----
function wkKillTris(g, tris, u) {
  const idx = g.index;
  if (idx) {
    const a = idx.array, save = new Uint32Array(tris.length * 3);
    tris.forEach((t, n) => { save[n * 3] = a[t * 3]; save[n * 3 + 1] = a[t * 3 + 1]; save[n * 3 + 2] = a[t * 3 + 2]; a[t * 3 + 1] = a[t * 3 + 2] = a[t * 3]; });
    wreck.undo.push(['ci', g, tris, save, u]); idx.needsUpdate = true;
  } else {
    const pos = g.attributes.position, save = new Float32Array(tris.length * 9);
    tris.forEach((t, n) => {
      for (let q = 0; q < 3; q++) { save[n * 9 + q * 3] = pos.getX(t * 3 + q); save[n * 9 + q * 3 + 1] = pos.getY(t * 3 + q); save[n * 9 + q * 3 + 2] = pos.getZ(t * 3 + q); }
      const x = pos.getX(t * 3), y = pos.getY(t * 3), z = pos.getZ(t * 3);
      pos.setXYZ(t * 3 + 1, x, y, z); pos.setXYZ(t * 3 + 2, x, y, z);
    });
    wreck.undo.push(['cp', g, tris, save, u]); pos.needsUpdate = true;
  }
}
// one copy of an instanced clump becomes a mesh of its own, so single things in it can go
function wkSplitInst(im, k, u) {
  const map = im.userData.wkSplit || (im.userData.wkSplit = new Map());
  let m = map.get(k); if (m) return m;
  const M = new T.Matrix4(); im.getMatrixAt(k, M);
  let mat = im.material;
  if (im.instanceColor) { im.getColorAt(k, wkCol); mat = (Array.isArray(mat) ? mat[0] : mat).clone(); mat.color.multiply(wkCol); }
  m = new T.Mesh(im.geometry.clone(), mat); m.matrixAutoUpdate = false; m.matrix.copy(im.matrix).multiply(M);
  m.castShadow = im.castShadow; m.receiveShadow = im.receiveShadow; m.userData.dynamic = true; m.userData.noWreck = true;
  im.parent.add(m); m.updateMatrixWorld(true); map.set(k, m);
  wreck.undo.push(['is', im, k, M, u]);
  im.setMatrixAt(k, new T.Matrix4().makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true;
  return m;
}
// a big frame that ties a row of houses together (welded timber beams, a terrace's trim): cut out the part
// inside a piece that went
function wkBigAdd(b) {
  const i0 = Math.floor(b.min.x / WK_UCELL), i1 = Math.floor(b.max.x / WK_UCELL), j0 = Math.floor(b.min.z / WK_UCELL), j1 = Math.floor(b.max.z / WK_UCELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = wkKey(i, j); if (!wreck.bgrid.has(key)) wreck.bgrid.set(key, []); wreck.bgrid.get(key).push(b); }
}
function wkCarve(u) {
  if (u.r < 1.5) return;
  const seen = new Set(), i0 = Math.floor(u.min.x / WK_UCELL), i1 = Math.floor(u.max.x / WK_UCELL), j0 = Math.floor(u.min.z / WK_UCELL), j1 = Math.floor(u.max.z / WK_UCELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const b of wreck.bgrid.get(wkKey(i, j)) || []) {
    if (seen.has(b) || b.u === u || (b.u && b.u.gone)) continue; seen.add(b);
    if (b.max.x < u.min.x || b.min.x > u.max.x || b.max.z < u.min.z || b.min.z > u.max.z || b.max.y < u.min.y || b.min.y > u.max.y) continue;
    if (!b.cen) { // the middle of each of its triangles, in the world
      const pos = b.g.attributes.position, idx = b.g.index, e = b.o.matrixWorld, n = b.tris.length; b.cen = new Float32Array(n * 3); b.cut = new Uint8Array(n);
      for (let q = 0; q < n; q++) { const t = b.tris[q]; let x = 0, y = 0, z = 0; for (let c = 0; c < 3; c++) { const v = idx ? idx.getX(t * 3 + c) : t * 3 + c; wkV.fromBufferAttribute(pos, v).applyMatrix4(e); x += wkV.x; y += wkV.y; z += wkV.z; } b.cen[q * 3] = x / 3; b.cen[q * 3 + 1] = y / 3; b.cen[q * 3 + 2] = z / 3; }
    }
    const kill = [], m = 0.3, y0 = u.min.y + 0.4;
    for (let q = 0; q < b.tris.length; q++) {
      if (b.cut[q]) continue; const x = b.cen[q * 3], y = b.cen[q * 3 + 1], z = b.cen[q * 3 + 2];
      if (x > u.min.x - m && x < u.max.x + m && z > u.min.z - m && z < u.max.z + m && y > y0 && y < u.max.y + m) { b.cut[q] = 1; kill.push(b.tris[q]); }
    }
    if (kill.length) { wkKillTris(b.g, Int32Array.from(kill), u); wreck.carved.push([b, kill]); }
  }
}
function wkRemove(u) {
  if (u.kind !== 'i') wkCarve(u);
  u.gone = true; wreck.gone++; wreck.stats.gone++;
  if (u.kind === 'i') {
    const im = u.o; im.getMatrixAt(u.sub, wkM4);
    wreck.undo.push(['i', im, u.sub, wkM4.clone(), u]);
    im.setMatrixAt(u.sub, new T.Matrix4().makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true;
    if (wreck.info.get(im).dyn) wkKeepZero(im, u.sub);
  } else if (u.kind === 'ic') {
    const m = wkSplitInst(u.o, u.k, u); wkKillTris(m.geometry, u.tris, u);
  } else if (u.kind === 'm') {
    wreck.undo.push(['m', u.root, u.root.visible, null, u]); u.root.visible = false; wreck.hidden.push(u.root);
  } else wkKillTris(u.o.geometry, u.tris, u);
}
// an instanced batch something else animates: keep the broken copies at zero size just before it's drawn
function wkKeepZero(im, k) {
  if (!im.userData.wkZero) {
    im.userData.wkZero = new Set();
    const prev = im.onBeforeRender, z = new T.Matrix4().makeScale(0, 0, 0);
    im.onBeforeRender = function (...a) {
      let ch = false; for (const n of im.userData.wkZero) { if (im.instanceMatrix.array[n * 16] !== 0 || im.instanceMatrix.array[n * 16 + 5] !== 0) { im.setMatrixAt(n, z); ch = true; } }
      if (ch) im.instanceMatrix.needsUpdate = true;
      if (prev) prev.apply(this, a);
    };
  }
  im.userData.wkZero.add(k);
}
// back as they were (a new match on the same track)
function wreckRestore() {
  for (let n = wreck.undo.length - 1; n >= 0; n--) {
    const [kind, o, a, b, u] = wreck.undo[n]; u.gone = false; u.dmg = 0;
    if (kind === 'i') { o.setMatrixAt(a, b); o.instanceMatrix.needsUpdate = true; if (o.userData.wkZero) o.userData.wkZero.delete(a); }
    else if (kind === 'is') { const m = o.userData.wkSplit && o.userData.wkSplit.get(a); if (m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); o.userData.wkSplit.delete(a); } o.setMatrixAt(a, b); o.instanceMatrix.needsUpdate = true; }
    else if (kind === 'm') o.visible = a;
    else if (kind === 'ci') { const ar = o.index.array; a.forEach((t, k) => { ar[t * 3] = b[k * 3]; ar[t * 3 + 1] = b[k * 3 + 1]; ar[t * 3 + 2] = b[k * 3 + 2]; }); o.index.needsUpdate = true; }
    else { const pos = o.attributes.position; a.forEach((t, k) => { for (let q = 0; q < 3; q++) pos.setXYZ(t * 3 + q, b[k * 9 + q * 3], b[k * 9 + q * 3 + 1], b[k * 9 + q * 3 + 2]); }); pos.needsUpdate = true; }
  }
  for (const [b] of wreck.carved) if (b.cut) b.cut.fill(0);
  wreck.undo = []; wreck.hidden = []; wreck.carved = []; wreck.gone = 0; wreck.stats.gone = 0;
  for (const u of wreck.units.values()) { u.gone = false; u.dmg = 0; }
  for (const c of wkChunks) c.t = 99;
}
// break a piece: chunks fly, and whatever stood on it comes down too. Returns the pieces that went.
function wkBreak(u, from, out, depth = 0) {
  wkRemove(u); out.push(u); wkDebris(u, from);
  if (depth > 3 || out.length > 300) return out;
  const sx = (u.max.x - u.min.x) * 0.1, sz = (u.max.z - u.min.z) * 0.1;
  const above = [];
  wkNear(u.c.x, u.c.z, Math.max(u.max.x - u.c.x, u.max.z - u.c.z) + 1, v => {
    if (v.prot || v.anim || v === u) return;
    const core = !(v.max.x < u.min.x + sx || v.min.x > u.max.x - sx || v.max.z < u.min.z + sz || v.min.z > u.max.z - sz);
    // resting on it (a roof on its walls), or mostly inside it (a house's beams, windows and door)
    const on = core && v.min.y >= u.min.y + 0.3 && v.min.y <= u.max.y + 0.6;
    const ov = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1 + 0.5) - Math.max(a0, b0 - 0.5)) / Math.max(0.05, a1 - a0);
    const inside = core && ov(v.min.x, v.max.x, u.min.x, u.max.x) * ov(v.min.y, v.max.y, u.min.y, u.max.y) * ov(v.min.z, v.max.z, u.min.z, u.max.z) > 0.6;
    // or holding it up from underneath (a tree's trunk under its leaves, a stall's legs)
    const under = core && v.r < u.r && v.max.y >= u.min.y - 0.5 && v.max.y <= u.max.y + 0.3 && v.min.y < u.min.y && ov(v.min.x, v.max.x, u.min.x, u.max.x) * ov(v.min.z, v.max.z, u.min.z, u.max.z) > 0.6;
    // or a smaller bit fixed to it (a chimney, a window, a beam, a sign)
    const touch = v.r < u.r * 0.8 && v.min.y >= u.min.y - 0.5 && v.max.x > u.min.x - 0.25 && v.min.x < u.max.x + 0.25 && v.max.y > u.min.y - 0.25 && v.min.y < u.max.y + 0.25 && v.max.z > u.min.z - 0.25 && v.min.z < u.max.z + 0.25;
    if ((on || inside || under || touch) && wkLive(v)) above.push(v);
  });
  for (const v of above) if (!v.gone) wkBreak(v, from, out, depth + 1);
  return out;
}

// ----- the chunks: one instanced batch of tumbling boxes -----
const WK_MAX = 420, wkChunks = [];
let wkMesh = null;
function wkPool() {
  if (wkMesh) return wkMesh;
  wkMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 }), WK_MAX);
  wkMesh.instanceMatrix.setUsage(T.DynamicDrawUsage); wkMesh.frustumCulled = false; wkMesh.castShadow = true; wkMesh.count = 0;
  wkMesh.setColorAt(0, new T.Color(1, 1, 1)); scene.add(wkMesh);
  return wkMesh;
}
function wkDebris(u, from) {
  if (wkGlow(u.o)) return; // a glow, a beam, a shadow: it just goes
  wkPool();
  const n = Math.max(0, Math.min(18, Math.round((3 + u.r * 1.4) * TUNING.wreck.chunks)));
  const col = new T.Color(u.col), dark = col.clone().multiplyScalar(0.55), sz = Math.max(0.22, Math.min(2.2, u.r * 0.3));
  for (let q = 0; q < n; q++) {
    let c = wkChunks.find(o => o.t >= TUNING.wreck.life + 0.6);
    if (!c) { if (wkChunks.length >= WK_MAX) break; c = {}; wkChunks.push(c); }
    const x = u.min.x + Math.random() * (u.max.x - u.min.x), y = u.min.y + Math.random() * (u.max.y - u.min.y), z = u.min.z + Math.random() * (u.max.z - u.min.z);
    let dx = x - (from ? from.x : u.c.x), dz = z - (from ? from.z : u.c.z); const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const sp = 3 + Math.random() * 9;
    Object.assign(c, { x, y, z, vx: dx * sp + (Math.random() - 0.5) * 3, vy: 4 + Math.random() * 9, vz: dz * sp + (Math.random() - 0.5) * 3,
      rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: (Math.random() - 0.5) * 14, wz: (Math.random() - 0.5) * 14,
      s: sz * (0.45 + Math.random() * 0.7), sy: 0.5 + Math.random() * 0.6, floor: u.min.y, t: 0, col: Math.random() < 0.3 ? dark : col });
  }
}
const wkE = new T.Euler(), wkQ = new T.Quaternion(), wkS = new T.Vector3(), wkP = new T.Vector3();
function wkChunksTick(dt) {
  if (!wkMesh) return;
  const L = TUNING.wreck.life; let n = 0;
  for (const c of wkChunks) {
    if (c.t >= L + 0.6) continue;
    c.t += dt; c.vy -= 24 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.rz += c.wz * dt;
    const fl = c.floor + c.s * c.sy * 0.5;
    if (c.y < fl && c.vy < 0) { c.y = fl; c.vy *= -0.28; c.vx *= 0.45; c.vz *= 0.45; c.wx *= 0.4; c.wz *= 0.4; }
    const k = c.t > L ? Math.max(0, 1 - (c.t - L) / 0.6) : 1;
    wkE.set(c.rx, c.ry, c.rz); wkQ.setFromEuler(wkE); wkS.set(c.s * k, c.s * c.sy * k, c.s * 0.8 * k); wkP.set(c.x, c.y - (1 - k) * c.s, c.z);
    wkM4.compose(wkP, wkQ, wkS); wkMesh.setMatrixAt(n, wkM4); wkMesh.setColorAt(n, c.col); n++;
  }
  wkMesh.count = n; wkMesh.instanceMatrix.needsUpdate = true; if (wkMesh.instanceColor) wkMesh.instanceColor.needsUpdate = true;
}

// ----- blasts (host) -----
function wreckBlast(x, y, z, R, by) {
  if (!TUNING.wreck.on || netClient || !trackGroup) return [];
  if (wreck.tg !== trackGroup) wreckInit();
  if (y == null || !isFinite(y)) y = groundAt(x, z);
  const reach = R * TUNING.wreck.reach, dmg = R >= 12 ? 3 : 1;
  wkEnsure(x, z, reach + TUNING.wreck.maxR);
  const hit = [];
  wkNear(x, z, reach + 1, u => {
    if (wkDistXZ(u, x, z) > reach || y < u.min.y - R * 0.6 || y > u.max.y + R * 0.5) return;
    if (wkLive(u)) hit.push(u);
  });
  const out = [];
  for (const u of hit) {
    if (u.gone) continue;
    u.dmg += dmg;
    if (u.dmg >= u.hp) wkBreak(u, { x, z }, out);
    else burst(u.c.x, Math.min(u.max.y, y + 2), u.c.z, u.col, 8, 5, 5, 0.6); // cracked: one more hit
  }
  wkAfter(out, x, y, z, by);
  return out;
}
function wkAfter(out, x, y, z, by) {
  if (!out.length) return;
  let big = 0; for (const u of out) big = Math.max(big, u.r);
  burst(x, y + 1.5, z, out[0].col, Math.min(30, 8 + out.length * 3), 9, 8, 0.9);
  burst(x, y + 1, z, 0xbcaaa4, Math.min(18, 6 + out.length * 2), 5, 4, 1.4); // dust
  noise(0.35 + Math.min(0.5, big * 0.05), 0.3, 900 + Math.random() * 600); tone(70 + Math.random() * 30, 0.5, 'sawtooth', 0.05, -30);
  wkSend(out);
  if (by && by.color) by.wrecked = (by.wrecked || 0) + out.length;
}
function wkSend(list) {
  if (typeof netPlayers !== 'function' || !netPlayers().length) return;
  netEvents.push(['wreck', list.map(u => u.id)]);
}
// joined laptops: the same pieces go
function wreckSync(ids) {
  if (!trackGroup) return;
  if (wreck.tg !== trackGroup) wreckInit();
  if (ids === 'reset') { wreckRestore(); return; }
  for (const id of ids || []) {
    const [key] = String(id).split(':'); let o = trackGroup;
    for (const c of key.split('.')) { o = o && o.children[+c]; }
    if (!o || !o.isMesh) continue;
    const inf = wreck.info.get(o); if (inf && !inf.done) wreckAnalyse(o);
    const u = wreck.units.get(id); if (u && !u.gone) { wkRemove(u); wkDebris(u, null); }
  }
}

// ----- shots fly into things, cars drive through little things (host, every frame) -----
const WK_FLY = { missile: 7, homing: 7, drum: 10, bullet: 0 };
function wkShotsTick() {
  if (netClient || state !== 'race' || typeof shots === 'undefined') return;
  for (let k = shots.length - 1; k >= 0; k--) {
    const s = shots[k]; if (!(s.kind in WK_FLY) || !s.m || s.t < 0.08) continue;
    const p = s.m.position; let hitU = null;
    // along this frame's path (a missile covers a few metres a frame)
    const x0 = s.wkx === undefined ? p.x : s.wkx, z0 = s.wkz === undefined ? p.z : s.wkz; s.wkx = p.x; s.wkz = p.z;
    const L = Math.hypot(p.x - x0, p.z - z0), steps = Math.min(12, Math.ceil(L / 0.8));
    wkEnsure(p.x, p.z, L + 2);
    for (let q = 1; q <= steps && !hitU; q++) {
      const f = q / steps, x = x0 + (p.x - x0) * f, z = z0 + (p.z - z0) * f;
      wkNear(x, z, 0.6, u => {
        if (hitU || u.max.y - u.min.y < 0.9) return;
        if (x < u.min.x - 0.4 || x > u.max.x + 0.4 || z < u.min.z - 0.4 || z > u.max.z + 0.4 || p.y < u.min.y - 0.5 || p.y > u.max.y + 0.3) return;
        if (wkLive(u)) { hitU = u; p.x = x; p.z = z; }
      });
    }
    if (!hitU) continue;
    if (s.kind === 'bullet') {
      hitU.dmg += TUNING.wreck.gun;
      burst(p.x, p.y, p.z, hitU.col, 3, 4, 3, 0.3);
      if (hitU.dmg >= hitU.hp) { const out = wkBreak(hitU, p, []); wkAfter(out, p.x, hitU.min.y, p.z, s.owner); }
    } else {
      blastBy = s.owner || null;
      try { blast(p.x, p.z, s.small ? 5 : WK_FLY[s.kind], s.kind === 'drum' ? 22 : s.small ? 14 : 18, undefined, Math.max(hitU.min.y, p.y - (s.lift || 1))); } finally { blastBy = null; }
    }
    scene.remove(s.m); for (const m of [s.lock, s.ring, s.fill]) if (m) scene.remove(m); shots.splice(k, 1);
  }
}
function wkRamTick() {
  const R = TUNING.wreck.ramR; if (!R || netClient || state !== 'race') return;
  for (const c of cars) {
    if (!c.active || !c.alive || c.falling) continue;
    const y = typeof carY === 'function' ? carY(c) : 0; let out = null;
    wkNear(c.pos.x, c.pos.z, 1.6, u => {
      if (u.r > R || u.max.y - u.min.y < 0.5) return;
      if (c.pos.x < u.min.x - 1.2 || c.pos.x > u.max.x + 1.2 || c.pos.z < u.min.z - 1.2 || c.pos.z > u.max.z + 1.2 || y > u.max.y || y + 1.6 < u.min.y) return;
      if (!wkLive(u)) return;
      out = wkBreak(u, c.pos, out || []);
    });
    if (out) { c.vel.multiplyScalar(0.97); wkAfter(out, c.pos.x, y, c.pos.z, c); if (typeof rumble === 'function' && c.human) rumble(c, 0.25, 0.5, 90); }
  }
}

// ----- hooks -----
const wkBaseBlast = blast;
blast = function (x, z, R, power, color, y) { const r = wkBaseBlast.apply(this, arguments); try { wreckBlast(x, y, z, R, blastBy); } catch (e) { console.warn('wreck', e); } return r; };
const wkBaseExplode = explode;
explode = function (x, z, byGun, y) { const r = wkBaseExplode.apply(this, arguments); try { wreckBlast(x, y, z, typeof BLAST_R !== 'undefined' ? BLAST_R : 7, null); } catch (e) { console.warn('wreck', e); } return r; };
const wkBaseWeaponFx = updateWeaponFx;
updateWeaponFx = function (dt) {
  wkBaseWeaponFx(dt);
  try {
    if (trackGroup && wreck.tg !== trackGroup) wreckInit();
    if (TUNING.wreck.on) { wkShotsTick(); wkRamTick(); }
    for (const o of wreck.hidden) if (o.visible) o.visible = false; // something else showed a broken prop again
    wkChunksTick(dt);
  } catch (e) { console.warn('wreck', e); }
};
// a new match on the same track: the scenery's back
const wkBaseStartMatch = startMatch;
startMatch = function () {
  if (!netClient && wreck.tg === trackGroup && wreck.undo.length) { wreckRestore(); if (typeof netPlayers === 'function' && netPlayers().length) netEvents.push(['wreck', 'reset']); }
  return wkBaseStartMatch.apply(this, arguments);
};
const wkBaseOnSnap = onSnap;
onSnap = function (m) {
  wkBaseOnSnap(m);
  for (const [name, a] of (m && m.ev) || []) if (name === 'wreck') { try { wreckSync(a); } catch (e) {} }
};
window.__wreck = {
  wreck, sync: wreckSync, blast: (x, z, R, y) => wreckBlast(x, y, z, R || 7, null), init: wreckInit, reset: wreckRestore, all: () => { while (wreck.work.length) wreckAnalyse(wreck.work.shift()); for (const o of wreck.info.keys()) wreckAnalyse(o); return wreck.stats; },
  units: () => [...wreck.units.values()].map(u => ({ id: u.id, kind: u.kind, prot: u.prot, hp: u.hp, gone: u.gone, r: u.r, min: u.min, max: u.max, c: u.c })),
  shots: () => shots.map(s => ({ kind: s.kind, x: s.m.position.x, y: s.m.position.y, z: s.m.position.z, t: s.t })),
  chunks: () => wkChunks.filter(c => c.t < TUNING.wreck.life + 0.6).length, roadYs: (x, z, pad) => wkRoadYs(x, z, pad || 0, []).slice(),
};
