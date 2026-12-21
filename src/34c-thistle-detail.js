// ---------- Thistlebridge detail pass 2 (Quentin 12-21: "backgrounds need a full detailed pass") ----------
// The first look pass (src/35-look-thistle.js) gave every surface its detail and modelled the houses, stalls and
// people. This pass fills what was still empty or plain, without touching the layout, the soft walls or the story:
//  - the countryside past the hedges: a patchwork of crop fields (wheat, barley, rapeseed, ploughed land,
//    cabbages, lavender, orchards), dry-stone walls and hedgerows between them with field gates, scarecrows,
//    hay ricks, cows, sheep and horses in the pastures;
//  - the drivable fields beside the lane: grass tufts and wild flowers (you drive through them), puddles in the ruts;
//  - set pieces out in the background: the castle keep on its mound west of the town, a village church with a
//    spire, a watermill with a turning wheel on the mill pond, a ruined tower on the high ground, a stone circle,
//    a tournament camp of striped pavilions;
//  - the town: heraldic banners and ivy on the outside of the walls, guards on the wall walk, bunting along the
//    house fronts, shop signs, puddles on the courtyard cobbles.
// Everything is scenery (nothing to hit). Plain pieces are merged per map cell by src/35-look-thistle.js (this file
// wraps the kit before that file does, so the merge sees what is added here); the many small repeats are instanced
// and split into map cells. Uses lookRand only (never the kit's rnd(), which lays out stalls and weapons).
TUNING.thistleDetail = { on: 1, crops: 1, verge: 1, set: 1, town: 1, animals: 1 };
TUNING_RANGES.thistleDetail = {
  on: [0, 1, 1, 'Thistlebridge detail pass 2 (rebuild track to apply)'], crops: [0, 1, 1, 'Crop fields, walls, hedgerows'],
  verge: [0, 1, 1, 'Grass tufts, flowers, puddles'], set: [0, 1, 1, 'Castle keep, church, mill, ruin, camp'],
  town: [0, 1, 1, 'Banners, ivy, guards, bunting, signs'], animals: [0, 1, 1, 'Cows, sheep, horses'],
};
const TH2 = { wheel: null, stats: {}, horses: null };
// a horse (head towards +z), standing or grazing
// a horse 2 m long, nose to +z, feet at 0 (12-21: modelled; it was made of boxes): barrel, neck, head, legs that
// taper to dark hooves, mane and tail
function th2HorseParts(graze) {
  const G = TH_G, c = 0x8a5a36, d = 0x2a2018, P = [], neck = graze ? [[0, 1.5, 0.7], [0, 1.25, 1.2], [0, 0.75, 1.55]] : [[0, 1.55, 0.68], [0, 1.95, 1.02], [0, 2.32, 1.18]];
  P.push([hdTube([[0, 1.45, -1.12], [0, 1.5, -0.95], [0, 1.48, -0.55], [0, 1.4, 0], [0, 1.45, 0.5], [0, 1.52, 0.85], [0, 1.5, 1.02]], [0.12, 0.36, 0.45, 0.42, 0.44, 0.34, 0.12], 10), c, [0, 0, 0], [0.92, 1, 1], null, 0]);
  P.push([hdTube(neck, [0.32, 0.24, 0.17], 8), c, [0, 0, 0], [0.8, 1, 1], null, 0]);
  const hd = graze ? [[0, 0.82, 1.5], [0, 0.55, 1.72], [0, 0.22, 1.88]] : [[0, 2.42, 1.08], [0, 2.32, 1.42], [0, 2.1, 1.8]];
  P.push([hdTube(hd, [0.19, 0.18, 0.11], 8), c, [0, 0, 0], [0.85, 1, 1], null, 0]);
  P.push([G.sph6, 0x3a2a22, hd[2], [0.1, 0.11, 0.1], null, 0]);
  for (const s of [-1, 1]) {
    P.push([G.cone4, c, [s * 0.1, hd[0][1] + (graze ? 0.12 : 0.22), hd[0][2] + (graze ? -0.1 : 0.02)], [0.055, 0.2, 0.05], [graze ? -0.6 : -0.1, 0, -s * 0.15], 0]);
    P.push([G.sph4, 0x120c08, [s * 0.145, hd[1][1] + 0.07, hd[1][2] - 0.08], [0.03, 0.04, 0.04], null, 0]);
    for (const z of [0.72, -0.78]) { const back = z < 0;
      P.push([hdTube(back ? [[s * 0.24, 1.35, z], [s * 0.25, 0.85, z + 0.06], [s * 0.25, 0.62, z - 0.12], [s * 0.25, 0.12, z - 0.02]] : [[s * 0.23, 1.3, z], [s * 0.24, 0.72, z + 0.03], [s * 0.24, 0.12, z]], back ? [0.23, 0.13, 0.085, 0.07] : [0.18, 0.1, 0.07], 7), c, [0, 0, 0], [1, 1, 1], null, 0]);
      P.push([G.cyl6, d, [s * 0.245, 0.07, z + 0.02], [0.095, 0.14, 0.11], null, 0]); }
  }
  P.push([hdTube(neck.map(([x, y, z], i) => [x, y + (graze ? 0.16 : 0.12), z - (graze ? -0.02 : 0.2) + i * 0.02]), [0.1, 0.13, 0.08], 5), d, [0, 0, 0], [0.6, 1, 1], null, 0]); // mane
  P.push([hdTube([[0, 1.6, -1.05], [0, 1.45, -1.25], [0, 1.0, -1.32], [0, 0.6, -1.28]], [0.05, 0.1, 0.12, 0.03], 6), d, [0, 0, 0], [1, 1, 1], null, 0]);
  return P;
}


const th2BaseKit = KITS.thistle;
KITS.thistle = function (def) {
  th2BaseKit(def);
  TH2.wheel = null; TH2.stats = {}; TH2.horses = null;
  const D = TUNING.thistleDetail;
  if (!D.on || !TUNING.thistleLook || !TUNING.thistleLook.on || typeof thGeo !== 'function' || settings.gfx === 'low') return;
  try { th2Build(def, D); } catch (e) { console.warn('thistle detail:', e); }
  try { if (D.animals) th2InnHorses(); } catch (e) { console.warn('thistle inn horses:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); if (TH2.wheel) TH2.wheel.rotation.x -= dt * 0.7; if (TH2.horses) th2HorseTick(dt); };
};

function th2Build(def, D) {
  const TB = THISTLE, TW = TB.TOWN, G = TH_G, B = G.box, K = TH_LOOK.K, vmat = thVMat();
  // a grass blade (a thin two-sided triangle from y 0 to 1) and a low-poly blob, for the small things there are thousands of
  const BLADE = (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0, 0.5, 0, 0, -0.5, 0, 0, 0, 1, 0], 3)); g.computeVertexNormals();
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.4, 0.9, n.getZ(i) * 0.4); return g; })(); // (normals lean up, so blades light like the ground)
  const OCT = new T.OctahedronGeometry(1, 0);
  const st = TH2.stats;

  // ---- the ground's height anywhere (read straight off the kit's heightfield) ----
  let gm = null;
  trackGroup.traverse(o => { if (!gm && o.isMesh && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width > 1000) gm = o; });
  const gp = gm.geometry.parameters, gpos = gm.geometry.attributes.position.array, gnx = gp.widthSegments, gnz = gp.heightSegments;
  const GX0 = gpos[0], GZ0 = gpos[2], gsx = gp.width / gnx, gsz = gp.height / gnz;
  const gy = (x, z) => {
    const fx = Math.max(0, Math.min(gnx - 1e-3, (x - GX0) / gsx)), fz = Math.max(0, Math.min(gnz - 1e-3, (z - GZ0) / gsz));
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, at = (i, j) => gpos[((j) * (gnx + 1) + i) * 3 + 1];
    return (at(ix, iz) * (1 - tx) + at(ix + 1, iz) * tx) * (1 - tz) + (at(ix, iz + 1) * (1 - tx) + at(ix + 1, iz + 1) * tx) * tz;
  };
  TH2.gy = gy;
  const inGround = (x, z, m = 0) => x > GX0 + m && x < GX0 + gp.width - m && z > GZ0 + m && z < GZ0 + gp.height - m;

  // ---- what already stands (houses, barns, trees, bales, hedges...): a coarse grid of circles ----
  const OC = 10, OB = new Map(), solids = [];
  const obAdd = (x, z, r, solid) => {
    for (let i = Math.floor((x - r) / OC); i <= Math.floor((x + r) / OC); i++) for (let j = Math.floor((z - r) / OC); j <= Math.floor((z + r) / OC); j++) {
      const key = i * 4096 + j; (OB.get(key) || OB.set(key, []).get(key)).push([x, z, r]);
    }
    if (solid) solids.push([x, z, r, solid]);
  };
  const obHit = (x, z, r) => {
    for (let i = Math.floor((x - r) / OC); i <= Math.floor((x + r) / OC); i++) for (let j = Math.floor((z - r) / OC); j <= Math.floor((z + r) / OC); j++) {
      const l = OB.get(i * 4096 + j); if (l) for (const q of l) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2) return true;
    }
    return false;
  };
  {
    const bx = new T.Box3(), m4 = new T.Matrix4(), v = new T.Vector3(), sc = new T.Vector3(), q = new T.Quaternion();
    trackGroup.updateMatrixWorld(true);
    for (const o of trackGroup.children) {
      if (o === gm) continue;
      if (o.isInstancedMesh) {
        if (o.count > 6000) continue;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const r0 = o.geometry.boundingSphere.radius;
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.decompose(v, q, sc); obAdd(v.x, v.z, Math.max(0.5, r0 * Math.max(sc.x, sc.z) * 0.8)); }
        continue;
      }
      if (!o.visible || o.isPoints) continue;
      bx.setFromObject(o); if (bx.isEmpty()) continue;
      const dx = bx.max.x - bx.min.x, dz = bx.max.z - bx.min.z; if (Math.max(dx, dz) > 120) continue;
      const cx = (bx.min.x + bx.max.x) / 2, cz = (bx.min.z + bx.max.z) / 2, r = Math.max(dx, dz) / 2;
      obAdd(cx, cz, r, o.isGroup && r > 3 ? o : null);
    }
  }
  const drv = TB.drivable;
  const free = (x, z, r, pad = 6) => inGround(x, z, 6) && !drv(x, z, pad + r) && !obHit(x, z, r) && thTownD(x, z) > TW.r + 14 + r && thRiverDist(x, z) > TB.GORGE + 14 + r;
  const laneD = (x, z) => nearestOnTrack(x, z).d;
  const reserve = (x, z, r) => obAdd(x, z, r);
  // a plain merged piece at a spot (merged later with its neighbours by src/35-look-thistle.js)
  const piece = (parts, x, y, z, ry = 0, shadow = true) => { const m = new T.Mesh(thGeo(parts), vmat); m.userData.th2 = 'piece'; m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = shadow; m.receiveShadow = true; addTo(m); return m; };
  // many of one prop: [x, y, z, ry, sx, sy, sz, pitch, tint] -> instanced meshes, one per map cell (400 m: draw calls matter more than culling here)
  const batch = (geo, list, o = {}) => {
    if (!list.length) return;
    const cells = new Map(), d = new T.Object3D(), cc = new T.Color();
    const cs = o.cell || 320; for (const p of list) { const key = Math.floor(p[0] / cs) * 4096 + Math.floor(p[2] / cs); (cells.get(key) || cells.set(key, []).get(key)).push(p); }
    for (const part of cells.values()) {
      const im = new T.InstancedMesh(geo, o.mat || vmat, part.length);
      part.forEach((p, n) => {
        d.position.set(p[0], p[1], p[2]); d.rotation.set(p[7] || 0, p[3] || 0, 0, 'YXZ'); d.scale.set(p[4] ?? 1, p[5] ?? p[4] ?? 1, p[6] ?? p[4] ?? 1);
        d.updateMatrix(); im.setMatrixAt(n, d.matrix); im.setColorAt(n, cc.setHex(p[8] ?? 0xffffff));
      });
      im.castShadow = o.shadow !== false; im.receiveShadow = true; im.computeBoundingSphere();
      // (dynamic: keeps the track's own merge (src/03-track.js) from cutting these into 70 m chunks, one draw each)
      im.userData.detail = true; im.userData.dynamic = true; im.userData.th2 = o.name || 'batch'; addTo(im);
    }
    st[o.name || 'batch'] = (st[o.name || 'batch'] || 0) + list.length;
  };
  // the few-of-a-kind props (animals, scarecrows, gates, banners...): baked straight into one mesh per 320 m cell,
  // all kinds together, so they cost one draw call per cell instead of one per kind per cell
  const BK = new Map();
  const bake = (geo, list, name) => {
    const d = new T.Object3D(), nm = new T.Matrix3(), cc = new T.Color(), v = new T.Vector3(), pos = geo.attributes.position.array, nor = geo.attributes.normal.array, col = geo.attributes.color.array, kin = geo.attributes.lkKind.array, n = pos.length / 3;
    for (const p of list) {
      const key = Math.floor(p[0] / 320) * 4096 + Math.floor(p[2] / 320); let c = BK.get(key); if (!c) BK.set(key, c = { p: [], n: [], c: [], k: [] });
      d.position.set(p[0], p[1], p[2]); d.rotation.set(p[7] || 0, p[3] || 0, 0, 'YXZ'); d.scale.set(p[4] ?? 1, p[5] ?? p[4] ?? 1, p[6] ?? p[4] ?? 1); d.updateMatrix(); nm.getNormalMatrix(d.matrix);
      cc.setHex(p[8] ?? 0xffffff);
      for (let i = 0; i < n; i++) {
        v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(d.matrix); c.p.push(v.x, v.y, v.z);
        v.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).applyMatrix3(nm).normalize(); c.n.push(v.x, v.y, v.z);
        c.c.push(col[i * 3] * cc.r, col[i * 3 + 1] * cc.g, col[i * 3 + 2] * cc.b); c.k.push(kin[i]);
      }
    }
    st[name] = (st[name] || 0) + list.length;
  };
  const flushBake = () => {
    for (const c of BK.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(c.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(c.c, 3)); g.setAttribute('lkKind', new T.Float32BufferAttribute(c.k, 1)); g.computeBoundingSphere();
      const m = new T.Mesh(g, vmat); m.castShadow = m.receiveShadow = true; m.userData.dynamic = true; m.userData.detail = true; m.userData.th2 = 'bake'; addTo(m);
    }
    BK.clear();
  };
  // which way a direction points (local +z along it)
  const face = (dx, dz) => Math.atan2(dx, dz);

  // ================= set pieces (placed first, so the fields keep clear of them) =================
  // pick the candidate spot with the fewest buildings in the way; trees in the footprint are taken out
  const site = (cands, r) => {
    let best = null, bn = 1e9;
    for (const [x, z] of cands) {
      if (!inGround(x, z, r * 0.5) || drv(x, z, r + 8) || thRiverDist(x, z) < TB.GORGE + r) continue;
      const n = solids.filter(s => s[3].visible && Math.hypot(s[0] - x, s[1] - z) < r + s[2]).length;
      if (n < bn) { bn = n; best = [x, z]; }
    }
    if (!best) return null;
    const [x, z] = best;
    for (const s of solids) if (s[3].visible && Math.hypot(s[0] - x, s[1] - z) < r + s[2] * 0.5 && !s[3].userData.dynamic) s[3].visible = false;
    const m4 = new T.Matrix4(), zero = new T.Matrix4().makeScale(0, 0, 0);
    for (const set of TB.treeSets || []) { let hit = false; set.pts.forEach(([tx, tz], i) => { if (Math.hypot(tx - x, tz - z) < r) { set.im.setMatrixAt(i, zero); hit = true; } }); if (hit) set.im.instanceMatrix.needsUpdate = true; }
    void m4; reserve(x, z, r);
    return best;
  };
  if (D.set) {
    // ---- the castle keep: a great square keep with round corner turrets on a grassy mound, a curtain wall with
    // towers and a gatehouse facing the town. Its turrets show over the town's roofs from the courtyard. ----
    const ks = site([[-305, 150], [-300, 70], [-295, 235], [-320, 10], [-330, 120]], 50);
    if (ks) {
      const [x, z] = ks, y = gy(x, z) - 1.5, toTown = face(TW.x - x, TW.z - z), P2 = [];
      const add = (geo, c, p, s, r, k) => P2.push([geo, c, p, s, r || [0, 0, 0], k]);
      const ST = 0xa59a84, ST2 = 0x968c7c, SL = 0x4a4a4a, MT = 9;
      add(new T.CylinderGeometry(31, 47, MT, 28), 0x6aa84a, [0, MT / 2, 0], [1, 1, 1], null, K.grass);  // the mound
      add(new T.CylinderGeometry(29, 31, 0.6, 28), 0xcdb58a, [0, MT + 0.1, 0], [1, 1, 1], null, K.dirt); // its top
      // curtain wall round the top of the mound
      const CR = 27, nSeg = 34;
      for (let i = 0; i < nSeg; i++) {
        const a = (i + 0.5) / nSeg * Math.PI * 2; let da = Math.abs(((a - Math.PI / 2) % 6.283 + 6.283) % 6.283); da = Math.min(da, 6.283 - da);
        if (da < 0.22) continue; // the gate (local +z = towards the town)
        const cx = Math.cos(a) * CR, cz = Math.sin(a) * CR, ry = -a + Math.PI / 2, L = 2 * Math.PI * CR / nSeg + 0.2;
        add(B, ST, [cx, MT + 4.5, cz], [2.4, 9, L], [0, ry, 0]);
        add(B, ST2, [cx, MT + 9.2, cz], [2.8, 0.4, L], [0, ry, 0]);
        for (const e of [-0.25, 0.25]) add(B, ST, [cx + Math.cos(a) * 1.1 + Math.cos(ry) * e * L, MT + 10.1, cz + Math.sin(a) * 1.1 - Math.sin(ry) * e * L], [0.7, 1.4, L * 0.32], [0, ry, 0]);
      }
      for (const a of [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4]) {
        const cx = Math.cos(a) * CR, cz = Math.sin(a) * CR;
        add(G.cyl, ST, [cx, MT + 7, cz], [4, 14, 4]); add(G.cyl, ST2, [cx, MT + 14.3, cz], [4.5, 0.8, 4.5]);
        add(G.cone, SL, [cx, MT + 14.7 + 4, cz], [5, 8, 5], null, K.slate);
        for (let s = 0; s < 3; s++) { const b = a + (s - 1) * 0.6; add(B, 0x2a2622, [cx + Math.cos(b) * 4.02, MT + 6 + s * 2.5, cz + Math.sin(b) * 4.02], [0.35, 1.8, 0.5], [0, -b + Math.PI / 2, 0], 0); }
      }
      // the gatehouse: two towers and an arch
      for (const s of [-1, 1]) { add(G.cyl, ST, [s * 6, MT + 8, CR], [4, 16, 4]); add(G.cone, SL, [s * 6, MT + 16 + 4, CR], [4.8, 8, 4.8], null, K.slate); }
      add(B, ST, [0, MT + 12, CR], [9, 6, 5]); add(B, 0x2b2622, [0, MT + 3.5, CR + 2.4], [5.5, 7, 0.4], null, 0); add(B, 0x5a3a22, [0, MT + 3.3, CR + 2.5], [4.6, 6.4, 0.2], null, K.wood);
      // the keep
      const KW = 22, KH = 32, ky = MT;
      add(B, 0x9a9080, [0, ky + 1.5, 0], [KW + 2, 3, KW + 2]);           // battered base
      add(B, ST, [0, ky + KH / 2, 0], [KW, KH, KW]);
      for (const yy of [11, 21]) add(B, ST2, [0, ky + yy, 0], [KW + 0.4, 0.45, KW + 0.4]); // string courses
      add(B, ST2, [0, ky + KH + 0.3, 0], [KW + 1.6, 0.6, KW + 1.6]);
      for (const s of [-1, 1]) for (let i = -4; i <= 4; i += 2) { // merlons, all four sides
        add(B, ST, [i * 2.4, ky + KH + 1.4, s * (KW / 2 + 0.4)], [1.5, 1.8, 0.8]); add(B, ST, [s * (KW / 2 + 0.4), ky + KH + 1.4, i * 2.4], [0.8, 1.8, 1.5]);
      }
      for (let f = 0; f < 3; f++) for (let i = -1; i <= 1; i++) for (let sd = 0; sd < 4; sd++) { // windows: round-headed, darker in the middle
        const a = sd * Math.PI / 2, wx = Math.sin(a) * (KW / 2 + 0.06), wz = Math.cos(a) * (KW / 2 + 0.06), t = i * 5.5, yy = ky + 6 + f * 9.5;
        const px = wx + Math.cos(a) * t, pz = wz - Math.sin(a) * t, big = f === 2 && i === 0;
        add(B, 0x23262a, [px, yy, pz], [big ? 1.8 : 1.1, big ? 3.4 : 2.4, 0.2], [0, a, 0], 0);
        add(G.cyl8, 0x23262a, [px, yy + (big ? 1.7 : 1.2), pz], [big ? 0.9 : 0.55, 0.2, big ? 0.9 : 0.55], [Math.PI / 2, a, 0], 0);
        add(B, ST2, [px + Math.sin(a) * 0.12, yy - (big ? 1.8 : 1.3), pz + Math.cos(a) * 0.12], [big ? 2.4 : 1.6, 0.25, 0.4], [0, a, 0]);
      }
      for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { // corner turrets with tall slate cones
        const tx = sx * KW / 2, tz = sz * KW / 2, tall = sx > 0 && sz > 0 ? 12 : 0, TH = KH + 8 + tall;
        add(G.cyl, ST, [tx, ky + TH / 2, tz], [3.4, TH, 3.4]);
        add(G.cyl, ST2, [tx, ky + TH + 0.6, tz], [4.1, 1.2, 4.1]);
        for (let i = 0; i < 8; i++) { const b = i / 8 * 6.283; add(B, ST2, [tx + Math.cos(b) * 3.7, ky + TH - 0.5, tz + Math.sin(b) * 3.7], [0.6, 0.9, 0.7], [0, -b, 0]); }
        add(G.cone, SL, [tx, ky + TH + 1.2 + 5.5, tz], [4.5, 11, 4.5], null, K.slate);
        add(G.cyl6, 0x3a3634, [tx, ky + TH + 12.2 + 1.5, tz], [0.1, 3, 0.1], null, K.iron);
        add(B, [0xb71c1c, 0x1e4fa0, 0xfdd835, 0xb71c1c][(sx + 1) + (sz + 1) / 2], [tx + 0.9, ky + TH + 14.2, tz], [1.8, 1, 0.06], null, K.cloth);
        for (let i = 0; i < 3; i++) add(B, 0x2a2622, [tx + sx * 2.45, ky + 8 + i * 9, tz + sz * 2.45], [0.4, 2, 0.4], [0, Math.PI / 4, 0], 0);
      }
      // a great banner hanging down the face that looks at the town
      add(B, 0x4a3424, [0, ky + 27, KW / 2 + 0.5], [7, 0.3, 0.3], null, K.wood);
      add(B, 0xb71c1c, [0, ky + 21, KW / 2 + 0.35], [6, 12, 0.1], null, K.cloth);
      add(G.cone4, 0xb71c1c, [0, ky + 14.2, KW / 2 + 0.35], [4.24, 1.6, 0.07], [Math.PI, Math.PI / 4, 0], K.cloth);
      add(B, 0xfdd835, [0, ky + 22, KW / 2 + 0.42], [2.6, 2.6, 0.06], [0, 0, Math.PI / 4], K.cloth);
      add(B, 0xfdd835, [0, ky + 27 - 0.4, KW / 2 + 0.41], [6, 0.4, 0.06], null, K.cloth);
      piece(P2, x, y, z, toTown);
      st.keep = [Math.round(x), Math.round(z)];
    }

    // ---- a village church with a spire, a churchyard wall and gravestones ----
    const cs = site([[700, -120], [700, 40], [690, -300], [720, -220], [-120, -520], [-200, -380]], 26);
    if (cs) {
      const [x, z] = cs, y = gy(x, z) - 0.3, P2 = [], add = (geo, c, p, s, r, k) => P2.push([geo, c, p, s, r || [0, 0, 0], k]);
      const ST = 0xb3a993, ST2 = 0x968c7c, SL = 0x5a5f6b;
      add(B, ST, [0, 4.5, 0], [10, 9, 24]); add(G.prism, SL, [0, 9, 0], [11.4, 6, 25], null, K.slate);
      for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { // buttresses and lancet windows down both sides
        add(B, ST2, [s * 5.4, 3, i * 5], [1, 6, 1.2]);
        if (i < 2) { add(B, 0x2a3a4c, [s * 5.04, 4.8, i * 5 + 2.5], [0.12, 3.6, 1], null, 0); add(G.cone4, 0x2a3a4c, [s * 5.04, 6.95, i * 5 + 2.5], [0.62, 0.7, 0.62], [0, Math.PI / 4, 0], 0); }
      }
      add(B, ST, [0, 3.5, -14.5], [6, 7, 5]); add(G.prism, SL, [0, 7, -14.5], [6.6, 3.5, 5.4], null, K.slate); // the chancel
      add(G.cyl8, 0x2a3a4c, [0, 5, -17.05], [1.4, 0.1, 1.4], [Math.PI / 2, 0, 0], 0);
      add(B, ST, [0, 11, 14.5], [7.5, 22, 7.5]); add(B, ST2, [0, 22.3, 14.5], [8.2, 0.6, 8.2]);  // the tower
      for (const s of [-1, 1]) for (const e of [-1, 1]) add(B, ST, [s * 3.6, 23.3, 14.5 + e * 3.6], [0.9, 1.6, 0.9]); // pinnacles
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; add(B, 0x1f2328, [Math.sin(a) * 3.8, 18.5, 14.5 + Math.cos(a) * 3.8], [1.4, 3, 0.15], [0, a, 0], 0); }
      add(G.cone8, SL, [0, 22.6 + 9, 14.5], [3.4, 18, 3.4], [0, Math.PI / 8, 0], K.slate);  // the spire
      add(G.cyl6, 0xc9a43a, [0, 41.5, 14.5], [0.08, 2, 0.08], null, K.iron); add(B, 0xc9a43a, [0, 42.2, 14.5], [0.9, 0.12, 0.12], null, K.iron);
      add(B, 0x5a3a22, [0, 1.6, 18.3], [1.8, 3.2, 0.2], null, K.wood); add(G.cyl8, ST2, [0, 3.2, 18.3], [1.1, 0.3, 1.1], [Math.PI / 2, 0, 0]);
      add(G.cyl8, 0xf4efe3, [0, 15, 18.3], [1.2, 0.2, 1.2], [Math.PI / 2, 0, 0], 0); // the clock
      // churchyard: a low wall, a lychgate, gravestones, a dark yew
      const YW = 17, YL = 27;
      for (const s of [-1, 1]) { add(B, 0x9a9080, [s * YW, 0.55, 0], [0.7, 1.1, YL * 2], null, K.rock); add(B, 0x9a9080, [s * (YW + 2.5) / 2, 0.55, YL], [YW - 2.5, 1.1, 0.7], null, K.rock); }
      add(B, 0x9a9080, [0, 0.55, -YL], [YW * 2, 1.1, 0.7], null, K.rock);
      add(B, 0x4a3424, [-2.2, 1.6, YL], [0.3, 3.2, 0.3], null, K.wood); add(B, 0x4a3424, [2.2, 1.6, YL], [0.3, 3.2, 0.3], null, K.wood); add(G.prism, 0x6b4a3a, [0, 3.2, YL], [5.6, 1.8, 2.4], null, K.tile);
      const gr = lookRand('graves');
      for (let i = 0; i < 26; i++) { const gx = (gr() < 0.5 ? -1 : 1) * (7 + gr() * 8), gz = -22 + gr() * 44; add(B, [0x9a9488, 0x8a8478, 0xaaa496][i % 3], [gx, 0.55, gz], [0.8, 1.1 + gr() * 0.5, 0.18], [gr() * 0.12, gr() * 0.4 - 0.2, gr() * 0.12 - 0.06], K.stone); }
      add(G.cyl5, 0x4a3424, [-11, 1.5, -18], [0.5, 3, 0.5], null, K.wood); add(G.ico0, 0x24461f, [-11, 6, -18], [3.6, 4.6, 3.6], null, K.leaf); add(G.ico0, 0x2a4f24, [-10.2, 8.5, -17.6], [2.4, 3, 2.4], null, K.leaf);
      const rd = nearestOnTrack(x, z), ry = face(P[rd.i].x - x, P[rd.i].z - z);
      piece(P2, x, y, z, ry + Math.PI); // the tower end looks away from the lane, the long side shows
      // a few cottages round it make a village
      const vr = lookRand('village'), vm = thVMat();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283 + vr() * 0.4, rr = 40 + vr() * 14, hx = x + Math.cos(a) * rr, hz = z + Math.sin(a) * rr;
        if (!free(hx, hz, 8, 10)) continue;
        const m = new T.Mesh(thGeo(thHouseParts(10 + vr() * 3, 8, 6 + vr() * 2, vr, { wall: [0xf1e6cf, 0xe8d7b0, 0xf4efe3, 0xdcc49a][i % 4], roof: [0x8e3b2a, 0x6b4a3a, 0x9a4b2d][i % 3], gable: vr() < 0.5, floors: 2 })), vm);
        m.position.set(hx, gy(hx, hz) - 0.4, hz); m.rotation.y = face(x - hx, z - hz); m.castShadow = m.receiveShadow = true; addTo(m); reserve(hx, hz, 9);
      }
      st.church = [Math.round(x), Math.round(z)];
    }

    // ---- the watermill on the mill pond: stone below, timber above, a big wheel turning in the water ----
    {
      const [px, pz, pr] = TB.POND, k = nearestOnTrack(px, pz).i, a = Math.atan2(P[k].z - pz, P[k].x - px); // the side that faces the lane
      const mx = px + Math.cos(a) * (pr + 7), mz = pz + Math.sin(a) * (pr + 7), y0 = -14, ry = face(px - mx, pz - mz), P2 = [];
      const add = (geo, c, p, s, r, k2) => P2.push([geo, c, p, s, r || [0, 0, 0], k2]);
      add(B, 0xa39a8a, [0, 4, 0], [14, 8, 11]);                                       // stone ground floor (local +z faces the pond)
      add(B, 0xece0c4, [0, 8 + 3.2, 0.4], [14.6, 6.4, 11.8]);                         // timber-framed upper floor
      for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) add(B, 0x3e2c1e, [i * 2.3, 11.2, s * 6.35], [0.25, 6.4, 0.15], null, K.wood);
      for (const s of [-1, 1]) add(B, 0x3e2c1e, [0, 8.1, s * 6.35], [14.8, 0.35, 0.2], null, K.wood);
      add(G.prism, 0x6b4a3a, [0, 14.4, 0.4], [15.8, 6, 13], [0, Math.PI / 2, 0], K.tile);
      add(B, 0xa08f7c, [-4.5, 17, -2], [1.4, 7, 1.4]);
      for (const wx of [-4, 0, 4]) { add(B, 0x2c3440, [wx, 11.5, 6.41], [1.3, 1.5, 0.1], null, 0); add(B, 0x2c3440, [wx, 4.5, 5.6], [1.2, 1.6, 0.1], null, 0); }
      add(B, 0x5a3a22, [5.5, 2.2, -5.6], [2.4, 4.4, 0.2], null, K.wood);
      add(B, 0x8f8676, [10.4, 3, 5], [0.9, 6, 1.8], null);                            // the wheel's outer axle pier
      add(B, 0x6d4426, [8.6, 10.7, 1.2], [1.8, 0.5, 8], [0.06, 0, 0], K.wood);       // the leat (water chute) feeding the top of the wheel
      for (const zz of [-2, 2]) add(B, 0x4a3424, [8.6, 5.3, zz], [0.25, 10.8, 0.25], null, K.wood);
      piece(P2, mx, y0, mz, ry);
      // the wheel: two rims of planks, spokes and paddles; spins in themeTick
      const W2 = [], aw = (geo, c, p, s, r, k2) => W2.push([geo, c, p, s, r || [0, 0, 0], k2]), WR = 4.6, n = 16;
      for (let i = 0; i < n; i++) {
        const t = i / n * Math.PI * 2, cy = Math.cos(t), sy = Math.sin(t);
        for (const e of [-0.9, 0.9]) aw(B, 0x5a3d26, [e, sy * WR, cy * WR], [0.2, 0.35, 2 * Math.PI * WR / n + 0.1], [t, 0, 0], K.wood);
        aw(B, 0x6d4426, [0, sy * (WR + 0.4), cy * (WR + 0.4)], [2, 0.9, 0.12], [t, 0, 0], K.wood);
        if (i % 2 === 0) for (const e of [-0.9, 0.9]) aw(B, 0x4a3424, [e, sy * WR / 2, cy * WR / 2], [0.16, 0.16, WR], [t, 0, 0], K.wood);
      }
      aw(G.cyl8, 0x2b2622, [0.8, 0, 0], [0.4, 3.6, 0.4], [0, 0, Math.PI / 2], K.iron);
      const wheel = new T.Mesh(thGeo(W2), vmat); wheel.castShadow = true; wheel.position.set(8.6, 5.4, 5);
      const holder = new T.Group(); holder.userData.dynamic = true; holder.position.set(mx, y0, mz); holder.rotation.y = ry; addTo(holder);
      holder.add(wheel); TH2.wheel = wheel;
      st.mill = [Math.round(mx), Math.round(mz)];
    }

    // ---- a ruined round tower on the high ground at the edge of the map ----
    {
      let best = null, bh = -1e9; const rr2 = lookRand('ruin');
      for (let i = 0; i < 80; i++) { const x = GX0 + 40 + rr2() * (gp.width - 80), z = GZ0 + 40 + rr2() * (gp.height - 80); if (!free(x, z, 12, 40) || laneD(x, z) > 260) continue; const h = gy(x, z); if (h > bh) { bh = h; best = [x, z]; } }
      if (best) {
        const [x, z] = best, P2 = [], add = (geo, c, p, s, r, k2) => P2.push([geo, c, p, s, r || [0, 0, 0], k2]), rr = lookRand('ruin2');
        for (let i = 0; i < 20; i++) { // the shell: stones round a ring, each column broken off at its own height
          const t = i / 20 * Math.PI * 2; if (i >= 13 && i <= 15) continue; // a fallen gap
          const hh = 9 + 7 * Math.abs(Math.sin(i * 0.9)) + rr() * 4 - (i > 10 && i < 18 ? 6 : 0);
          add(B, [0x8f8676, 0x9a9080, 0x857c6e][i % 3], [Math.cos(t) * 5.2, hh / 2, Math.sin(t) * 5.2], [1.9, hh, 1.7], [0, -t, 0], K.stone);
        }
        for (let i = 0; i < 9; i++) add(B, 0x8f8676, [6 + rr() * 6, 0.4, -3 + rr() * 8], [0.8 + rr() * 1.2, 0.7, 0.8 + rr()], [rr(), rr() * 3, rr() * 0.3], K.stone); // fallen stones
        for (let i = 0; i < 6; i++) add(G.ico0, 0x3f6a2a, [Math.cos(i * 1.1) * 5.8, 2 + rr() * 6, Math.sin(i * 1.1) * 5.8], [1.4, 1.8, 0.8], [0, -i * 1.1, 0], K.leaf); // ivy
        piece(P2, x, gy(x, z) - 0.3, z, rr() * 6); reserve(x, z, 12); st.ruin = [Math.round(x), Math.round(z)];
      }
    }

    // ---- a stone circle in a field you can see from the Country Lanes ----
    {
      const k0 = nearestOnTrack(-10, -250).i, sides = [1, -1];
      for (const s of sides) {
        const p = trackPoint(k0, s * (TB.HALF + TB.FIELD + 38)); if (!free(p.x, p.z, 12, 8)) continue;
        const P2 = [], rr = lookRand('stones');
        for (let i = 0; i < 13; i++) { const t = i / 13 * Math.PI * 2, h = 2.6 + rr() * 1.6; P2.push([B, [0x8f948f, 0x9a9488, 0x878c86][i % 3], [Math.cos(t) * 10, h / 2 - 0.3, Math.sin(t) * 10], [1.3 + rr() * 0.5, h, 0.8 + rr() * 0.3], [rr() * 0.08, -t, rr() * 0.1 - 0.05], K.rock]); }
        for (let i = 0; i < 3; i++) { const t = i * 2.1; P2.push([B, 0x8f948f, [Math.cos(t) * 10, 3.9, Math.sin(t) * 10], [1.8, 0.7, 3.6], [0, -t + Math.PI / 2, 0], K.rock]); } // lintels
        P2.push([B, 0x878c86, [0, 0.35, 0], [2.6, 0.7, 1.4], [0, 0.4, 0], K.rock]);
        piece(P2, p.x, gy(p.x, p.z), p.z, 0); reserve(p.x, p.z, 13); st.stones = [Math.round(p.x), Math.round(p.z)]; break;
      }
    }

    // ---- a tournament camp: striped pavilions with pennants, a jousting list, near the East Gate ----
    {
      const pav = (col, rr) => {
        const P2 = [], add = (geo, c, p, s, r, k2) => P2.push([geo, c, p, s, r || [0, 0, 0], k2]), n = 12, Rr = 3.6, H = 3.2;
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI * 2; add(B, i % 2 ? 0xf3ead6 : col, [Math.cos(t) * Rr, H / 2, Math.sin(t) * Rr], [2 * Math.PI * Rr / n + 0.06, H, 0.08], [0, -t + Math.PI / 2, 0], K.cloth); }
        add(G.cone, col, [0, H + 1.6, 0], [Rr + 0.5, 3.2, Rr + 0.5], null, K.cloth);
        for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; add(G.cyl8, i % 2 ? col : 0xf3ead6, [Math.cos(t) * (Rr + 0.5), H - 0.25, Math.sin(t) * (Rr + 0.5)], [0.5, 0.06, 0.5], [Math.PI / 2, -t + Math.PI / 2, 0], K.cloth); }
        add(G.cyl6, 0x4a3424, [0, H + 4, 0], [0.08, 2.4, 0.08], null, K.wood); add(B, col, [0.7, H + 4.7, 0], [1.4, 0.6, 0.05], null, K.cloth);
        add(B, 0x3a2a1e, [0, 1.3, Rr + 0.02], [1.2, 2.6, 0.06], null, 0);
        void rr; return P2;
      };
      const COLS = [0xb71c1c, 0x1e4fa0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0xd84315];
      const cand = [];
      for (let k = 0; k < N; k += 8) { if (TB.IN_TOWN[k]) continue; const td = thTownD(P[k].x, P[k].z); if (td > TW.r + 160) continue; for (const s of [-1, 1]) { const p = trackPoint(k, s * (TB.HALF + TB.FIELD + 36)); cand.push([p.x, p.z]); } }
      const rr = lookRand('camp'); let made = 0;
      for (let i = 0; i < cand.length && made < 1; i++) {
        const [x, z] = cand[Math.floor(rr() * cand.length)]; if (!free(x, z, 18, 2)) continue;
        const ry = face(TW.x - x, TW.z - z);
        for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2 + 0.3, px2 = x + Math.cos(a) * 14, pz2 = z + Math.sin(a) * 14; piece(pav(COLS[j], rr), px2, gy(px2, pz2) - 0.1, pz2, face(x - px2, z - pz2)); }
        const L2 = []; for (let u = -12; u <= 12; u += 3) L2.push([B, 0xf3ead6, [u, 0.6, 0], [0.2, 1.2, 0.2], null, K.wood]);
        L2.push([B, 0xb71c1c, [0, 1.05, 0], [25, 0.16, 0.14], null, K.wood], [B, 0xf3ead6, [0, 0.6, 0], [25, 0.12, 0.12], null, K.wood]);
        piece(L2, x, gy(x, z), z, ry);
        reserve(x, z, 22); made++; st.camp = [Math.round(x), Math.round(z)];
      }
    }
  }

  // ================= the patchwork of fields past the hedges =================
  if (D.crops) {
    // the grid is turned a little so the fields don't line up with anything
    const A = 0.37, ca = Math.cos(A), sa = Math.sin(A), CU = 62, CV = 48;
    const toW = (u, v) => [u * ca - v * sa, u * sa + v * ca], toU = (x, z) => [x * ca + z * sa, -x * sa + z * ca];
    // one row piece of each crop, 6 m long along local z, standing on y = 0
    const L = 6.5, STEP = 6, geos = {
      // (wheat, barley, rapeseed: one piece is a 4 m wide band of the crop; the gaps between pieces are the tramlines)
      wheat: thGeo([[B, 0xcfa64e, [0, 0.42, 0], [3.7, 0.84, L], null, K.straw], [B, 0xe6c873, [0, 0.9, 0], [3.5, 0.14, L - 0.1], null, K.straw]]),
      rape: thGeo([[B, 0x5c7d2e, [0, 0.34, 0], [3.7, 0.68, L], null, K.leaf], [B, 0xf0cf36, [0, 0.76, 0], [3.6, 0.22, L - 0.1], null, K.leaf]]),
      plough: thGeo([[G.prism, 0x6e5136, [-0.65, -0.05, 0], [1.25, 0.42, L], null, K.dirt], [G.prism, 0x6a4e34, [0.65, -0.05, 0], [1.25, 0.42, L], null, K.dirt]]),
      veg: thGeo([[B, 0x6e5136, [0, 0.04, 0], [2.4, 0.1, L], null, K.dirt], ...Array.from({ length: 6 }, (_, i) => [OCT, i % 2 ? 0x5f8f3a : 0x7fa64a, [(i % 2 - 0.5) * 1.3, 0.32, -L / 2 + 1 + (i >> 1) * 2], [0.62, 0.38, 0.9], [i, i * 2, 0], K.leaf])]),
      lav: thGeo([[B, 0x6e5136, [0, 0.04, 0], [2.8, 0.1, L], null, K.dirt], ...Array.from({ length: 8 }, (_, i) => [OCT, i % 2 ? 0x8c74c8 : 0x7d68b8, [(i % 2 - 0.5) * 1.5, 0.32, -L / 2 + 0.75 + (i >> 1) * 1.5], [0.66, 0.46, 1.0], null, K.leaf])]),
    };
    const TYPES = [['wheat', 0.27, 4.0], ['barley', 0.12, 4.0], ['rape', 0.1, 4.0], ['plough', 0.14, 2.6], ['veg', 0.07, 2.9], ['lav', 0.06, 3.3], ['orchard', 0.07, 9], ['pasture', 0.17, 0]];
    const pickType = r => { let t = r * TYPES.reduce((s, q) => s + q[1], 0); for (const q of TYPES) { if ((t -= q[1]) <= 0) return q; } return TYPES[0]; };
    const rows = { wheat: [], rape: [], plough: [], veg: [], lav: [] }, orchard = [], walls = [], hedgeRows = [], gates = [], posts = [], ricks = [], crows = [], fieldOf = new Map();
    const pastures = [];
    // the cells: [u0, v0] corner index -> type
    let uMin = 1e9, uMax = -1e9, vMin = 1e9, vMax = -1e9;
    for (const [x, z] of [[GX0, GZ0], [GX0 + gp.width, GZ0], [GX0, GZ0 + gp.height], [GX0 + gp.width, GZ0 + gp.height]]) { const [u, v] = toU(x, z); uMin = Math.min(uMin, u); uMax = Math.max(uMax, u); vMin = Math.min(vMin, v); vMax = Math.max(vMax, v); }
    let segs = 0; const CAP = 12000, cellList = [];
    for (let iu = Math.floor(uMin / CU); iu <= Math.ceil(uMax / CU); iu++) for (let iv = Math.floor(vMin / CV); iv <= Math.ceil(vMax / CV); iv++) {
      const [cx, cz] = toW((iu + 0.5) * CU, (iv + 0.5) * CV);
      if (!inGround(cx, cz, 10) || thTownD(cx, cz) < TW.r + 40) continue;
      const ld = laneD(cx, cz); if (ld < 300 && ld > 20) cellList.push([ld, iu, iv]);
    }
    cellList.sort((p, q) => p[0] - q[0]); // the fields nearest the lane first (the cap only ever trims the far ones)
    for (const [, iu, iv] of cellList) {
      const cu = (iu + 0.5) * CU, cv = (iv + 0.5) * CV, [cx, cz] = toW(cu, cv);
      const r = lookRand('field' + iu + ',' + iv);
      // (audit 12-21: rows of crops on the steep outer hills broke into floating dashes; steep fields are orchards or pasture)
      let steep = 0; for (const [ox, oz] of [[0, 0], [-20, -15], [20, -15], [-20, 15], [20, 15]]) { const x = cx + ox, z = cz + oz; steep = Math.max(steep, Math.hypot(gy(x + 3, z) - gy(x - 3, z), gy(x, z + 3) - gy(x, z - 3)) / 6); }
      let ty = pickType(r()); if (steep > 0.16 && ty[2] && ty[0] !== 'orchard') ty = r() < 0.5 ? TYPES[6] : TYPES[7];
      fieldOf.set(iu + ',' + iv, ty[0]);
      const along = r() < 0.5, tint = () => { const j = 0.96 + r() * 0.06; return new T.Color(j, j, j).getHex(); };
      const fieldTint = ty[0] === 'barley' ? 0xc4cc96 : 0xffffff;
      if (ty[0] === 'pasture') { pastures.push([cx, cz, iu, iv]); continue; }
      const sp = ty[2], m = 3, LU = along ? CU : CV, LV = along ? CV : CU;
      // rows run along "LU", stepping across "LV"
      let placedAny = false;
      for (let w = -LV / 2 + m; w <= LV / 2 - m; w += sp) {
        const rowTint = tint();
        for (let s = -LU / 2 + m + STEP / 2; s <= LU / 2 - m - STEP / 2 + 0.01; s += (ty[0] === 'orchard' ? 9 : STEP)) {
          const lu = along ? s : w, lv = along ? w : s, [x, z] = toW(cu + lu, cv + lv);
          const dU = along ? toW(1, 0) : toW(0, 1), ry = face(dU[0], dU[1]);
          if (ty[0] === 'orchard') {
            if (!free(x, z, 3, 6)) continue;
            orchard.push([x, gy(x, z), z, r() * 6, 1, 1, 1, 0, [0xffffff, 0xf0f8e0, 0xe4f0d0][Math.floor(r() * 3)]]); placedAny = true; continue;
          }
          if (segs > CAP || !free(x, z, 2.2, 5)) continue;
          const h0 = gy(x - dU[0] * L / 2, z - dU[1] * L / 2), h1 = gy(x + dU[0] * L / 2, z + dU[1] * L / 2);
          const geo = ty[0] === 'barley' ? 'wheat' : ty[0];
          { const cw = along ? toW(0, 1) : toW(1, 0), hw = 1.9; if (Math.abs(gy(x + cw[0] * hw, z + cw[1] * hw) - gy(x - cw[0] * hw, z - cw[1] * hw)) > 0.7) continue; } // too much side slope for a flat row
          rows[geo].push([x, (h0 + h1) / 2 - 0.14, z, ry, 1, 1, 1, -Math.atan2(h1 - h0, L), ty[0] === 'barley' ? fieldTint : rowTint]);
          segs++; placedAny = true;
        }
      }
      if (placedAny && (ty[0] === 'wheat' || ty[0] === 'veg' || ty[0] === 'barley') && r() < 0.6) { // a scarecrow
        const [x, z] = toW(cu + (r() - 0.5) * 20, cv + (r() - 0.5) * 16); if (!drv(x, z, 6)) crows.push([x, gy(x, z), z, r() * 6]);
      }
      if (placedAny && (ty[0] === 'wheat' || ty[0] === 'barley') && r() < 0.35) { // stooks of cut corn
        for (let i = 0; i < 5; i++) { const [x, z] = toW(cu + (r() - 0.5) * (CU - 10), cv + (r() - 0.5) * (CV - 10)); if (free(x, z, 1.5, 5)) ricks.push([x, gy(x, z), z, r() * 6, 0.45, 0.5, 0.45]); }
      }
    }
    // the edges between fields: dry-stone walls or hedgerows, with a gate now and then
    const wallGeo = thGeo([[B, 0x9a9080, [0, 0.45, 0], [0.8, 0.9, 4.15], null, K.rock], [G.prism, 0x857c6e, [0, 0.9, 0], [0.75, 0.32, 4.15], null, K.rock]]);
    const hedgeGeo = thGeo([[B, 0x35602a, [0, -0.05, 0], [0.8, 0.85, 1.0], null, K.leaf], [G.ico0, 0x3f6d2a, [0.0, 0.18, 0], [0.56, 0.46, 0.55], [0.3, 0.2, 0], K.leaf]]);
    const gateGeo = thGeo([[B, 0x6b4a2a, [0, 0.75, -2], [0.22, 1.5, 0.22], null, K.wood], [B, 0x6b4a2a, [0, 0.75, 2], [0.22, 1.5, 0.22], null, K.wood],
      ...[0.35, 0.65, 0.95, 1.25].map(y => [B, 0xb59a70, [0, y, 0], [0.08, 0.12, 3.8], null, K.wood]), [B, 0xb59a70, [0, 0.8, 0], [0.08, 1.4, 0.12], [0.36, 0, 0], K.wood]]);
    const edge = (u0, v0, u1, v1, key) => {
      const r = lookRand('edge' + key), hedge = r() < 0.45, len = Math.hypot(u1 - u0, v1 - v0), n = Math.floor(len / 4.1), gateAt = r() < 0.5 ? Math.floor(r() * n) : -1;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, [x, z] = toW(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t), [dx, dz] = toW(u1 - u0, v1 - v0), ry = face(dx, dz);
        if (!free(x, z, 1.6, 4)) continue;
        const h0 = gy(x - dx / len * 2, z - dz / len * 2), h1 = gy(x + dx / len * 2, z + dz / len * 2), pitch = -Math.atan2(h1 - h0, 4.1);
        if (i === gateAt) { gates.push([x, (h0 + h1) / 2, z, ry, 1, 1, 1, pitch]); continue; }
        if (hedge) hedgeRows.push([x, (h0 + h1) / 2 + 0.9, z, ry, 1.5, 1.7 + r() * 0.5, 4.25, pitch, [0xffffff, 0xe8f0dc, 0xd8e4cc][i % 3]]); else walls.push([x, (h0 + h1) / 2 - 0.1, z, ry, 1, 1, 1, pitch, [0xffffff, 0xf0ece4, 0xe4ded2][i % 3]]);
        if (hedge && r() < 0.07) posts.push([x, (h0 + h1) / 2, z, r() * 6, 0.8 + r() * 0.4]); // a hedgerow tree
      }
    };
    for (const key of fieldOf.keys()) {
      const [iu, iv] = key.split(',').map(Number);
      edge(iu * CU, iv * CV, (iu + 1) * CU, iv * CV, 'h' + iu + ',' + iv);
      edge(iu * CU, iv * CV, iu * CU, (iv + 1) * CV, 'v' + iu + ',' + iv);
      if (!fieldOf.has((iu + 1) + ',' + iv)) edge((iu + 1) * CU, iv * CV, (iu + 1) * CU, (iv + 1) * CV, 'v' + (iu + 1) + ',' + iv);
      if (!fieldOf.has(iu + ',' + (iv + 1))) edge(iu * CU, (iv + 1) * CV, (iu + 1) * CU, (iv + 1) * CV, 'h' + iu + ',' + (iv + 1));
    }
    for (const [name, list] of Object.entries(rows)) batch(geos[name], list, { name: 'rows-' + name, shadow: false });
    const TG = thTreeGeos();
    batch(TG.oak, orchard.map(p => [p[0], p[1] + 3.1, p[2], p[3], 2.0, 2.2, 2.0, 0, p[8]]), { name: 'orchard' });
    batch(wallGeo, walls, { name: 'walls' });
    batch(hedgeGeo, hedgeRows, { name: 'hedgerows' });
    bake(gateGeo, gates, 'gates');
    bake(TG.oak, posts.map(p => [p[0], p[1] + 6 * p[4], p[2], p[3], 4 * p[4], 4.4 * p[4], 4 * p[4], 0, 0xf0f8e0]), 'hedge-trees');
    // scarecrows and corn stooks
    const crowGeo = thGeo([[B, 0x6b4a2a, [0, 1.2, 0], [0.12, 2.4, 0.12], null, K.wood], [B, 0x6b4a2a, [0, 1.75, 0], [1.9, 0.1, 0.1], null, K.wood],
      [B, 0x8a3a2a, [0, 1.55, 0], [0.75, 0.85, 0.35], null, K.cloth], [B, 0x8a3a2a, [0, 1.75, 0], [1.6, 0.22, 0.3], null, K.cloth], [B, 0x3a4a6a, [0, 0.95, 0], [0.6, 0.4, 0.3], null, K.cloth],
      [G.sph6, 0xd8c8a0, [0, 2.25, 0], [0.26, 0.3, 0.26], null, K.cloth], [G.cyl8, 0x4a3a2a, [0, 2.5, 0], [0.42, 0.04, 0.42], null, K.straw], [G.cyl8, 0x4a3a2a, [0, 2.62, 0], [0.22, 0.24, 0.22], null, K.straw],
      [G.cone6, 0xe2c26a, [-0.95, 1.72, 0], [0.12, 0.3, 0.12], [0, 0, 1.57], K.straw], [G.cone6, 0xe2c26a, [0.95, 1.72, 0], [0.12, 0.3, 0.12], [0, 0, -1.57], K.straw]]);
    bake(crowGeo, crows.map(p => [p[0], p[1] - 0.1, p[2], p[3], 1.25]), 'scarecrows');
    const stookGeo = thGeo([[G.cone8, 0xd9b45a, [0, 1, 0], [1, 2, 1], null, K.straw], [G.cyl8, 0xc9a24a, [0, 0.35, 0], [1.05, 0.7, 1.05], null, K.straw], [G.cyl8, 0x8a6a3a, [0, 1.25, 0], [0.55, 0.08, 0.55], null, 0]]);
    bake(stookGeo, ricks, 'stooks');

    // ---- the pastures: hay ricks, water troughs and animals ----
    const rickGeo = thGeo([[G.cyl, 0xd4b058, [0, 1.6, 0], [2.6, 3.2, 2.6], null, K.straw], [G.cone, 0xc9a24a, [0, 4.4, 0], [3, 2.6, 3], null, K.straw], [G.cyl6, 0x6b4a2a, [0, 6.1, 0], [0.1, 1, 0.1], null, K.wood]]);
    const troughGeo = thGeo([[B, 0x8a8e92, [0, 0.4, 0], [1.2, 0.8, 3], null, K.stone], [B, 0x3d6a8a, [0, 0.76, 0], [0.9, 0.06, 2.7], null, 0]]);
    const bigRicks = [], troughs = [], cows = [], sheep = [], horses = [];
    for (const [cx, cz, iu, iv] of pastures) {
      const r = lookRand('pasture' + iu + ',' + iv), what = r();
      if (r() < 0.5) { const [x, z] = [cx + (r() - 0.5) * 30, cz + (r() - 0.5) * 24]; if (free(x, z, 3, 5)) { bigRicks.push([x, gy(x, z) - 0.1, z, r() * 6]); reserve(x, z, 3); } }
      if (r() < 0.6) { const [x, z] = [cx + (r() - 0.5) * 30, cz + (r() - 0.5) * 24]; if (free(x, z, 2, 5)) { troughs.push([x, gy(x, z) - 0.05, z, r() * 6]); reserve(x, z, 2); } }
      if (!D.animals) continue;
      const herd = what < 0.45 ? cows : what < 0.85 ? sheep : horses, n = herd === sheep ? 10 + Math.floor(r() * 10) : herd === cows ? 5 + Math.floor(r() * 5) : 3 + Math.floor(r() * 3);
      const hx = cx + (r() - 0.5) * 16, hz = cz + (r() - 0.5) * 12;
      for (let i = 0; i < n; i++) {
        const x = hx + (r() - 0.5) * (herd === sheep ? 22 : 28), z = hz + (r() - 0.5) * (herd === sheep ? 16 : 22); if (!free(x, z, 1.4, 5)) continue;
        const tint = herd === cows ? [0xffffff, 0xffffff, 0xb07040, 0x8a5a3a][Math.floor(r() * 4)] : herd === horses ? [0xffffff, 0x7a5a42, 0x3a3030, 0xe0d0b8][Math.floor(r() * 4)] : 0xffffff;
        herd.push([x, gy(x, z), z, r() * 6.283, 1, 1, 1, 0, tint, r() < 0.5]); reserve(x, z, 1.4);
      }
    }
    bake(rickGeo, bigRicks, 'ricks');
    bake(troughGeo, troughs, 'troughs');
    if (D.animals) {
      // a cow: white with black patches (tint makes brown ones), pink muzzle, horns; one grazing, one looking up
      const cowParts = graze => [[B, 0xf2efe8, [0, 1.2, 0], [1.0, 0.95, 2.1], null, 0], [B, 0x1e1e1e, [0.505, 1.3, 0.3], [0.02, 0.6, 0.8], null, 0], [B, 0x1e1e1e, [-0.505, 1.15, -0.4], [0.02, 0.55, 0.9], null, 0], [B, 0x1e1e1e, [0, 1.68, -0.2], [0.8, 0.02, 0.7], null, 0],
        ...[[-0.33, 0.75], [0.33, 0.75], [-0.33, -0.75], [0.33, -0.75]].map(([lx, lz]) => [B, 0xe8e4dc, [lx, 0.4, lz], [0.22, 0.8, 0.24], null, 0]),
        ...[[-0.33, 0.75], [0.33, 0.75], [-0.33, -0.75], [0.33, -0.75]].map(([lx, lz]) => [B, 0x2a2420, [lx, 0.06, lz], [0.24, 0.12, 0.26], null, 0]),
        [B, 0xf2efe8, [0, graze ? 0.75 : 1.55, graze ? 1.35 : 1.3], [0.5, 0.55, 0.72], [graze ? 0.9 : 0.1, 0, 0], 0], [B, 0xe8a0a0, [0, graze ? 0.45 : 1.38, graze ? 1.6 : 1.68], [0.44, 0.3, 0.2], [graze ? 0.9 : 0.1, 0, 0], 0],
        [G.cone6, 0xe8e0c8, [-0.3, graze ? 1.0 : 1.88, graze ? 1.2 : 1.2], [0.06, 0.25, 0.06], [0, 0, 0.8], 0], [G.cone6, 0xe8e0c8, [0.3, graze ? 1.0 : 1.88, graze ? 1.2 : 1.2], [0.06, 0.25, 0.06], [0, 0, -0.8], 0],
        [B, 0xe8a0a0, [0, 0.72, -0.4], [0.35, 0.18, 0.35], null, 0], [B, 0x2a2420, [0, 1.0, -1.08], [0.06, 0.8, 0.06], [0.15, 0, 0], 0]];
      const cowG = [thGeo(cowParts(false)), thGeo(cowParts(true))];
      const sheepParts = graze => [...[[0, 0.95, 0, 0.62], [0, 1.0, 0.45, 0.5], [0, 1.0, -0.45, 0.5], [0.25, 1.1, 0, 0.42], [-0.25, 1.1, 0, 0.42]].map(([sx, sy, sz, r]) => [G.ico0, 0xeeeae0, [sx, sy, sz], [r, r * 0.85, r], [sz, sx, 0], K.cloth]),
        ...[[-0.22, 0.4], [0.22, 0.4], [-0.22, -0.4], [0.22, -0.4]].map(([lx, lz]) => [B, 0x2a2a2a, [lx, 0.3, lz], [0.12, 0.6, 0.12], null, 0]),
        [B, 0x2a2a2a, [0, graze ? 0.55 : 1.15, graze ? 0.95 : 0.95], [0.32, 0.38, 0.5], [graze ? 0.9 : 0.2, 0, 0], 0], [B, 0x2a2a2a, [-0.22, graze ? 0.72 : 1.3, 0.85], [0.2, 0.08, 0.1], null, 0], [B, 0x2a2a2a, [0.22, graze ? 0.72 : 1.3, 0.85], [0.2, 0.08, 0.1], null, 0]];
      const sheepG = [thGeo(sheepParts(false)), thGeo(sheepParts(true))];
      const horseG = [thGeo(th2HorseParts(false)), thGeo(th2HorseParts(true))];
      for (const [geos2, list, name] of [[cowG, cows, 'cows'], [sheepG, sheep, 'sheep'], [horseG, horses, 'horses']]) {
        bake(geos2[0], list.filter(p => !p[9]), name); bake(geos2[1], list.filter(p => p[9]), name);
      }
    }
  }

  // ================= the drivable fields beside the lane: tufts, wild flowers, puddles in the ruts =================
  if (D.verge) {
    const tuftGeo = thGeo(Array.from({ length: 7 }, (_, i) => { const a = i * 0.9; return [BLADE, [0x5f8f3a, 0x6f9f45, 0x557f33, 0x86a84a][i % 4], [Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [0.32, 0.7 + (i % 3) * 0.22, 1], [Math.sin(a) * 0.35, -a, Math.cos(a) * 0.35], K.leaf]; }));
    const bloomParts = Array.from({ length: 6 }, (_, i) => { const a = i * 1.7; return [OCT, 0xffffff, [Math.cos(a) * 0.28 * (1 + (i % 2)), 0.5 + (i % 3) * 0.1, Math.sin(a) * 0.28 * (1 + (i % 2))], [0.11, 0.07, 0.11], null, 0]; });
    const stemParts = Array.from({ length: 6 }, (_, i) => { const a = i * 1.7; return [BLADE, 0x6f8a5a, [Math.cos(a) * 0.28 * (1 + (i % 2)), 0, Math.sin(a) * 0.28 * (1 + (i % 2))], [0.05, 0.5 + (i % 3) * 0.1, 1], [0, a, 0], 0]; });
    const flowerGeo = thGeo([...bloomParts, ...stemParts]); // (the stems take a little of the flower's tint: fine at this size)
    const fernGeo = thGeo(Array.from({ length: 7 }, (_, i) => { const a = i * 0.9; return [BLADE, i % 2 ? 0x3f6d2a : 0x4f7f30, [0, 0, 0], [0.22, 1.0, 1], [-0.9, -a, 0], K.leaf]; }));
    const FL = [0xd32f2f, 0xfff3c0, 0xffd23a, 0x4a78d0, 0xc58ad8, 0xf4f4f4];
    const tufts = [], blooms = [], ferns = [], r = lookRand('verge');
    const jit = (k, lat) => { const p = trackPoint(k, lat), u = (r() - 0.5) * SPACING; p.x += TAN[k].x * u; p.z += TAN[k].z * u; return p; };
    for (let k = 0; k < N; k++) {
      if (TB.IN_TOWN[k] || thRiverDist(P[k].x, P[k].z) < TB.GORGE + 6) continue;
      const ry0 = Math.atan2(TAN[k].x, TAN[k].z);
      for (const s of [-1, 1]) {
        const lim = s > 0 ? TB.LIM_L[k] : TB.LIM_R[k]; if (lim < TB.HALF + 4) continue;
        for (let n = 0; n < 2; n++) { // tufts all over, thicker near the hedge
          const u = Math.pow(r(), 0.7), lat = s * (TB.HALF + 0.8 + u * (lim - TB.HALF - 0.8)), p = jit(k, lat);
          const big = 1 + 1.3 * u * u; tufts.push([p.x, gy(p.x, p.z) - 0.05, p.z, r() * 6, (0.9 + r() * 0.7) * big, (0.8 + r() * 0.8) * big, (0.9 + r() * 0.7) * big, 0, [0xffffff, 0xf4f0d0, 0xe0ecc8][n]]);
        }
        if (r() < 0.22) { // a patch of wild flowers (patches of one colour)
          const lat = s * (TB.HALF + 3 + r() * (lim - TB.HALF - 4)), p = jit(k, lat), c = FL[Math.floor((Math.sin(k * 0.05 + s) * 0.5 + 0.5) * FL.length * 0.999 + r() * 1.5) % FL.length], sc = 0.9 + r() * 0.6;
          for (let j = 0; j < 4; j++) { const x = p.x + (r() - 0.5) * 3, z = p.z + (r() - 0.5) * 3; blooms.push([x, gy(x, z) - 0.03, z, r() * 6, sc, 0.8 + r() * 0.5, sc, 0, c]); }
        }
        if (r() < 0.6) { const p = jit(k, s * (lim - 0.1 + r() * 0.4)); ferns.push([p.x, gy(p.x, p.z) - 0.05, p.z, r() * 6, 1 + r() * 0.8, 0.9 + r() * 0.8, 1 + r() * 0.8, 0, 0xffffff]); }
        void ry0;
      }
    }
    batch(tuftGeo, tufts, { name: 'tufts', shadow: false, cell: 320 });
    batch(flowerGeo, blooms, { name: 'flowers', shadow: false, cell: 320 });
    batch(fernGeo, ferns, { name: 'ferns', shadow: false, cell: 320 });
    // puddles: in the lane's ruts out in the country, and on the courtyard cobbles (they mirror the sky)
    const pm = new T.MeshStandardMaterial({ color: 0x6d5f49, roughness: 0.06, metalness: 0.15, envMapIntensity: 1, transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const pg = new T.CircleGeometry(1, 18); pg.rotateX(-Math.PI / 2);
    { const pp = pg.attributes.position; for (let i = 1; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i), a = Math.atan2(z, x), f = 1 + 0.18 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5); pp.setXYZ(i, x * f, 0, z * f); } }
    const pud = [], rp = lookRand('puddles');
    for (let k = 0; k < N; k += 3) {
      if (TB.IN_TOWN[k] || rp() > 0.05) continue;
      const brd = TB.bridgeK; if (brd && ((brd[0] <= brd[1] && k >= brd[0] - 10 && k <= brd[1] + 10))) continue;
      const lat = (rp() < 0.5 ? -1 : 1) * (4.75 + (rp() - 0.5) * 1.6), p = trackPoint(k, lat);
      pud.push([p.x, P[k].y + 0.075, p.z, Math.atan2(TAN[k].x, TAN[k].z), 0.6 + rp() * 0.4, 1, 0.9 + rp() * 1.1]);
    }
    for (let n = 0; n < 28; n++) {
      const a = rp() * 6.283, rr = TB.ISLE + 4 + rp() * (TB.CY - TB.ISLE - 8), x = TW.x + Math.cos(a) * rr, z = TW.z + Math.sin(a) * rr;
      if (thOnGRoad(x, z, 1) || laneD(x, z) < TB.HALF + 1) continue;
      pud.push([x, 0.045, z, rp() * 6, 0.8 + rp() * 1.0, 1, 0.6 + rp() * 0.9]);
    }
    batch(pg, pud, { name: 'puddles', mat: pm, shadow: false, cell: 800 });
    // the courtyard cobbles: two rings of flagstone gutters and straw dropped off the carts (flat, so you drive over them)
    for (const [r0, w] of [[TB.ISLE + 14, 1.4], [TB.CY - 7, 1.6]]) {
      const g = new T.RingGeometry(r0 - w / 2, r0 + w / 2, 200, 1); g.rotateX(-Math.PI / 2); thSetKind(g, K.flag);
      const c = new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.62), 3); g.setAttribute('color', c);
      const m = new T.Mesh(g, thLook(new T.MeshStandardMaterial({ vertexColors: true, color: 0xb0a690, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 0));
      m.position.set(TW.x, 0.035, TW.z); m.receiveShadow = true; m.userData.dynamic = true; addTo(m);
    }
    const straw = [], rs = lookRand('straw'), sg = new T.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    for (let n = 0; n < 160; n++) {
      const a = rs() * 6.283, rr = TB.ISLE + 4 + rs() * (TB.CY - TB.ISLE - 8), x = TW.x + Math.cos(a) * rr, z = TW.z + Math.sin(a) * rr;
      if (thOnGRoad(x, z, 1) || laneD(x, z) < TB.HALF + 1) continue;
      straw.push([x, 0.05, z, rs() * 6, 0.8 + rs() * 1.6, 1, 0.3 + rs() * 0.5, 0, [0xe2c26a, 0xd4b058, 0xc9a24a][n % 3]]);
    }
    batch(sg, straw, { name: 'straw', mat: thLook(new T.MeshStandardMaterial({ roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), K.straw), shadow: false, cell: 800 });
  }

  // ================= the town: banners, ivy and guards on the walls, bunting and signs on the houses =================
  if (D.town) {
    const wr = TW.r + 3, gates = TB.gates || [], gateHalf = (TB.HALF + 8) / wr + 0.08;
    const nearGate = a => gates.some(g => { let d = Math.abs(((a - g.ang) % 6.283 + 6.283) % 6.283); d = Math.min(d, 6.283 - d); return d < gateHalf; });
    const at = (a, d) => [TW.x + Math.cos(a) * d, TW.z + Math.sin(a) * d];
    const BAN = [[0xb71c1c, 0xfdd835], [0x1e4fa0, 0xf4efe3], [0x2e5d2e, 0xfdd835], [0x6a1b9a, 0xf4efe3]];
    const banner = (c1, c2) => thGeo([[B, 0x3a2a1e, [0, 0.1, 0], [3.6, 0.22, 0.22], null, K.wood], [G.sph6, 0xc9a43a, [-1.85, 0.1, 0], [0.18, 0.18, 0.18], null, K.iron], [G.sph6, 0xc9a43a, [1.85, 0.1, 0], [0.18, 0.18, 0.18], null, K.iron],
      [B, c1, [0, -3.6, 0], [3, 7.2, 0.08], null, K.cloth], [G.cone4, c1, [0, -7.9, 0], [2.12, 1.4, 0.06], [Math.PI, Math.PI / 4, 0], K.cloth],
      [B, c2, [0, -0.45, 0.05], [3, 0.35, 0.04], null, K.cloth], [B, c2, [0, -3.4, 0.05], [1.4, 1.4, 0.04], [0, 0, Math.PI / 4], K.cloth], [B, c2, [0, -3.4, 0.05], [0.25, 4.5, 0.04], null, K.cloth], [B, c2, [0, -2.6, 0.05], [2.2, 0.25, 0.04], null, K.cloth]]);
    const guardG = thGeo([[thLimb, 0x35312e, [-0.14, 0.45, 0], [0.26, 0.9, 0.32], null, K.cloth], [thLimb, 0x35312e, [0.14, 0.45, 0], [0.26, 0.9, 0.32], null, K.cloth], [G.lathe([[0.001, -0.6], [0.55, -0.6], [0.4, -0.15], [0.48, 0.25], [0.18, 0.5], [0.001, 0.5]], 10), 0xa81c1c, [0, 1.25, 0], [0.62, 0.75, 0.42], null, K.cloth],
      [B, 0xfdd835, [0, 1.3, 0.19], [0.22, 0.22, 0.02], null, 0], [G.sph6, 0xe0b48a, [0, 1.85, 0], [0.2, 0.22, 0.2], null, 0], [G.sph6, 0xa0a4a8, [0, 1.95, 0], [0.23, 0.17, 0.23], null, K.iron], [G.cyl8, 0xa0a4a8, [0, 1.9, 0], [0.3, 0.03, 0.3], null, K.iron],
      [G.cyl6, 0x6b4a2a, [0.38, 1.4, 0.1], [0.04, 2.8, 0.04], null, K.wood], [G.cone6, 0xb8bcc0, [0.38, 2.95, 0.1], [0.08, 0.35, 0.08], null, K.iron]]);
    const bannerL = BAN.map(() => []), guards = [], ivy = [];
    const seg = 6 / wr, rt = lookRand('walls');
    let si = 0;
    for (let a = 0; a < 6.283; a += seg, si++) {
      const am = a + seg / 2; if (nearGate(am)) continue;
      const out = face(Math.cos(am), Math.sin(am));
      if (si % 6 === 2) { const [x, z] = at(am, wr + 2.62); bannerL[(si / 6 | 0) % 4].push([x, 13.4, z, out]); }
      if (si % 4 === 1) { const [x, z] = at(am, wr + 1.35); guards.push([x, TB.WALL_H, z, out + (rt() - 0.5) * 0.8, 1.5, 1.5, 1.5, 0, 0xffffff]); } // (guards 1.5x: at life size they hid behind the big merlons)
      if (rt() < 0.35) { // ivy climbing the outer face
        const w = 1.5 + rt() * 3, h = 4 + rt() * 8, u0 = (rt() - 0.5) * 3;
        for (let i = 0; i < 10 + h; i++) {
          const yy = rt() * h * (0.4 + 0.6 * rt()), uu = u0 + (rt() - 0.5) * w * (1 - yy / (h + 2)), d = yy < 2.4 ? wr + 3.82 : wr + 2.56;
          const x = TW.x + Math.cos(am) * d - Math.sin(am) * uu, z = TW.z + Math.sin(am) * d + Math.cos(am) * uu;
          ivy.push([x, yy + 0.4, z, out, 0.5 + rt() * 0.6, 0.45 + rt() * 0.5, 0.18, 0, [0xffffff, 0xe0f0d0, 0xc8dcb8][i % 3]]);
        }
      }
    }
    BAN.forEach(([c1, c2], i) => bake(banner(c1, c2), bannerL[i], 'banners'));
    bake(guardG, guards, 'guards');
    bake(thGeo([[G.ico0, 0x3a6a2a, [0, 0, 0], [1, 1, 1], null, K.leaf]]), ivy, 'ivy');
    // bunting along the house fronts all round the courtyard, and shop signs on brackets
    const houses = [];
    for (let a = 0; a < 6.283; a += 16 / (TB.CY + 15)) { const rr = TB.CY + 15.5, [x, z] = at(a, rr); houses.push(laneD(x, z) < TB.HALF + 9 ? null : a); }
    const flags = [], lines = [], signs = [], FC = [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00, 0x8e24aa, 0xffffff], rb = lookRand('bunting');
    const fr = TB.CY + 15.5 - 5.3;
    for (let i = 0; i < houses.length; i++) {
      const a0 = houses[i], a1 = houses[(i + 1) % houses.length]; if (a0 == null) continue;
      if (a1 != null) {
        const p0 = new T.Vector3(...((q) => [q[0], 8.6, q[1]])(at(a0, fr))), p1 = new T.Vector3(...((q) => [q[0], 8.6, q[1]])(at(a1 < a0 ? a1 + 6.283 : a1, fr)));
        const n = 9, ry = face(p1.x - p0.x, p1.z - p0.z);
        for (let j = 0; j <= n; j++) { const t = j / n, p = p0.clone().lerp(p1, t); p.y -= Math.sin(t * Math.PI) * 1.4; if (j > 0 && j < n) flags.push([p.x, p.y, p.z, ry, 1, 1, 1, 0, FC[(i + j) % FC.length]]); }
        const mid = p0.clone().lerp(p1, 0.5); mid.y -= 0.9; lines.push([mid.x, mid.y, mid.z, ry, 0.03, 0.03, p0.distanceTo(p1) * 1.03]);
      }
      if (rb() < 0.45) { const [x, z] = at(a0 + (rb() - 0.5) * 0.02, fr + 0.2); signs.push([x, 5.4, z, face(TW.x - x, TW.z - z), 1, 1, 1, 0, [0xffffff, 0xd0c0a0, 0xf0e0c8][i % 3]]); }
    }
    const flagGeo = new T.BufferGeometry(); flagGeo.setAttribute('position', new T.Float32BufferAttribute([-0.32, 0, 0, 0.32, 0, 0, 0, -0.75, 0, 0.32, 0, 0, -0.32, 0, 0, 0, -0.75, 0], 3)); flagGeo.computeVertexNormals();
    const flagMat = new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide });
    // (bunting faces across the string: turn the flags a quarter so they hang along it)
    batch(flagGeo, flags.map(p => [p[0], p[1], p[2], p[3] + Math.PI / 2, 1, 1, 1, 0, p[8]]), { name: 'bunting', mat: flagMat, shadow: false });
    bake(thGeo([[B, 0xe8e0d0, [0, 0, 0], [1, 1, 1], null, 0]]), lines, 'bunting-lines');
    const signGeo = thGeo([[B, 0x2b2622, [0, 0.55, 0.9], [0.08, 0.08, 1.8], null, K.iron], [B, 0x2b2622, [0, 0.2, 0.25], [0.06, 0.7, 0.06], [0.7, 0, 0], K.iron],
      [B, 0x6b4a2a, [0, -0.25, 1.35], [0.1, 1.0, 1.2], null, K.wood], [B, 0xc9a43a, [0.06, -0.25, 1.35], [0.02, 0.5, 0.5], [Math.PI / 4, 0, 0], 0], [B, 0x2b2622, [0, 0.27, 1.35], [0.04, 0.08, 0.04], null, K.iron]]);
    bake(signGeo, signs, 'signs');
  }
  flushBake();
}

// ================= the inn's horses (Quentin 12-21) =================
// Three by the stable stalls on the road edge, three in front of the carriage doors and three inside the passage.
// Drive at them and they gallop out of the way; smash the doors and the ones inside bolt out of the far end ahead of
// you. When the cars have gone they walk back. Scenery only: nothing to hit. Positions are in the inn's own frame
// (x across the passage, z along it), like TB.innFrame.
function th2InnHorses() {
  const fr = THISTLE.innFrame; if (!fr || !THISTLE.doors) return;
  const r = lookRand('inn-horses'), H = fr.half, W = fr.wing ? fr.wing[1] : 20, dz0 = THISTLE.doors.position.z, fz = Math.sign(dz0) || -1;
  const tints = [0xffffff, 0x7a5a42, 0x3a3030, 0xe0d0b8, 0xb08060, 0xffffff, 0x5a4030, 0xd8c8a8, 0x9a7050];
  const list = [];
  const add = (kind, x, z, a) => list.push({ kind, home: [x, z, a], x, z, a, mode: 'idle', path: [], spd: 0, t: r() * 9, tint: tints[list.length % tints.length] });
  if (W < 12) for (const sz of [-5, 0, 5]) add('stable', H + W + 1.6 + r() * 0.8, sz + (r() - 0.5), Math.PI / 2 + (r() - 0.5) * 0.6); // heads out of the stalls
  for (let i = 0; i < 3; i++) add('front', (i - 1) * 3.4 + (r() - 0.5), dz0 + fz * (4 + r() * 3.5), r() * 6.28);
  for (let i = 0; i < 3; i++) add('inside', (i - 1) * 2.4, dz0 - fz * (3 + i * 3.2), (fz > 0 ? Math.PI : 0) + (r() - 0.5) * 0.8);
  const im = new T.InstancedMesh(thGeo(th2HorseParts(false)), thVMat(), list.length), cc = new T.Color();
  list.forEach((h, i) => im.setColorAt(i, cc.setHex(h.tint)));
  im.castShadow = true; im.frustumCulled = false; im.userData.dynamic = true; im.userData.th2 = 'inn-horses'; addTo(im);
  TH2.horses = { list, im, fr, H, W, dz0, fz, doorUp: true, d: new T.Object3D() };
  th2HorseTick(0);
}
function th2HorseTick(dt) {
  const S = TH2.horses, { list, im, fr, H, W, fz, d } = S, c = Math.cos(fr.ry), s = Math.sin(fr.ry);
  const toW = (x, z) => [fr.x + x * c + z * s, fr.z - x * s + z * c];
  // the cars, in the inn's frame
  const cl = [];
  if (typeof cars !== 'undefined') for (const o of cars) { if (!o.alive && o.alive !== undefined) continue; const dx = o.pos.x - fr.x, dz = o.pos.z - fr.z; if (dx * dx + dz * dz > 90 * 90) continue; cl.push([dx * c - dz * s, dx * s + dz * c]); }
  const doorUp = !(typeof TH !== 'undefined' && TH.door && !TH.door.up), smashed = S.doorUp && !doorUp; S.doorUp = doorUp;
  const exitZ = -fz * 8.5; // the far mouth of the passage
  for (const h of list) {
    let near = 1e9, nx = 0, nz = 0;
    for (const [x, z] of cl) { const dd = Math.hypot(h.x - x, h.z - z); if (dd < near) { near = dd; nx = x; nz = z; } }
    h.t += dt;
    if ((h.mode === 'idle' || h.mode === 'back') && (h.kind === 'inside' ? smashed || (near < 12 && Math.abs(nx) < H + 2) : near < 22)) {
      h.mode = 'run'; h.spd = 11 + (h.home[0] * 7.3 % 1 + 1) % 1 * 3;
      if (h.kind === 'inside') { const side = h.home[0] < 0 || (h.home[0] === 0 && h.home[1] > 0) ? -1 : 1; // out the far end, then off to one side
        h.path = [[h.home[0] * 0.6, exitZ - fz * 0.5], [h.home[0] * 0.6 + side * 2, -fz * 26], [side * (H + 10 + Math.abs(h.home[0]) * 2), -fz * (36 + Math.abs(h.home[1]))]]; }
      else if (h.kind === 'front') { const side = h.x < nx ? -1 : 1; h.path = [[side * (H + 6 + Math.abs(h.home[0])), h.z + fz * 3]]; }
      else { // stable: away from the car, along the wall (never into it), out past the end of the awning
        const away = Math.sign(h.z - nz) || 1; h.path = [[H + W + 4.5, h.z + away * 9], [H + W + 7, h.z + away * 20]]; }
    }
    if (h.mode === 'run' && !h.path.length) { h.mode = 'rest'; h.t = 0; }
    if (h.mode === 'rest' && h.t > 4 && near > 34 && (h.kind !== 'inside' || doorUp || near > 60)) {
      h.mode = 'back'; h.spd = 2.6;
      h.path = h.kind === 'inside' ? [[0, -fz * 20], [h.home[0] * 0.6, exitZ - fz], [h.home[0], h.home[1]]] : [[h.home[0], h.home[1]]];
    }
    if (h.mode === 'back' && !h.path.length) { h.mode = 'idle'; h.spd = 0; }
    if (h.path.length && dt > 0) {
      const [tx, tz] = h.path[0], dx = tx - h.x, dz = tz - h.z, dd = Math.hypot(dx, dz);
      if (dd < 0.9) h.path.shift();
      else {
        let da = Math.atan2(dx, dz) - h.a; da = Math.atan2(Math.sin(da), Math.cos(da));
        h.a += Math.max(-1, Math.min(1, da)) * Math.min(1, dt * 7);
        const v = h.spd * Math.max(0.35, Math.cos(da)), st = Math.min(dd, v * dt);
        h.x += Math.sin(h.a) * st; h.z += Math.cos(h.a) * st;
      }
    } else if (h.mode === 'idle' && dt > 0) { let da = h.home[2] - h.a; da = Math.atan2(Math.sin(da), Math.cos(da)); h.a += da * Math.min(1, dt * 2); }
  }
  list.forEach((h, i) => {
    const [x, z] = toW(h.x, h.z), gal = h.mode === 'run' || h.mode === 'back' ? (h.mode === 'run' ? 13 : 6) : 0;
    const inside = Math.abs(h.x) < H && Math.abs(h.z) < 8.5;
    const y = (inside ? fr.y : Math.max(fr.y - 0.5, TH2.gy(x, z))) + (gal ? Math.abs(Math.sin(h.t * gal)) * (h.mode === 'run' ? 0.35 : 0.08) : 0);
    d.position.set(x, y, z); d.rotation.set(gal ? Math.sin(h.t * gal) * (h.mode === 'run' ? 0.12 : 0.03) : Math.sin(h.t * 0.7 + i) * 0.02, fr.ry + h.a, 0, 'YXZ');
    d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
  im.instanceMatrix.needsUpdate = true;
}

// tests and tools: what this pass added
window.__thDetail = { stats: () => TH2.stats, horses: () => TH2.horses && TH2.horses.list.map(h => ({ kind: h.kind, mode: h.mode, x: +h.x.toFixed(1), z: +h.z.toFixed(1) })) };
