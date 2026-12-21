// ---------- Tsunami Beach look pass (Quentin 12-21: "a scenery pass on all levels... backgrounds need a full
// detailed pass") ----------
// Real shapes and painted-in-the-shader surfaces (34b-look-hd.js: lookMatHD) for the seaside props, in place of
// the boxes and cones: clapboard beach huts with gable roofs and porches, curving palms with leafy fronds, iron
// lamp posts, parasols with panels and ribs, deckchairs with sagging canvas, a proper lighthouse (tapering
// striped tower, gallery and railing, glass lantern room, domed cap), a lifeguard hut on stilts, a rounded
// ice-cream van, a kiosk café, a plank pier, clinker boats, seaside town houses with windows, doors, sills,
// tiled roofs and chimneys, lumpy rocks, round bushes and leafy trees.
// The kit (03-w-kit-beach.js) asks these builders for its props when TUNING.beachLook.on and graphics are not
// Low; it still draws exactly the same random numbers (rnd) as before, so every prop stands where it always
// did, and nothing a car can touch changes. Static pieces are merged into one mesh per map cell at the end
// (bhMergeCells), repeated pieces (palms, rocks, bushes, houses) are instanced.
TUNING.beachLook = {
  on: 1,      // 0 = the old blocky props (next track build)
  merge: 1,   // merge the static HD pieces per map cell (draw calls)
};
TUNING_RANGES.beachLook = { on: [0, 1, 1, 'Beach: detailed props (next build)'] };

const BH = { mat: null, glow: null, cache: new Map(), batches: [], statics: [] };
function beachHDOn() { return !!window.__beachHDReady && TUNING.beachLook.on && typeof settings !== 'undefined' && settings.gfx !== 'low'; }
function bhBegin() { BH.batches = []; BH.statics = []; if (!BH.mat) { BH.mat = bhMatHD(); BH.glow = bhMatHD({ glowOn: 0.35 }); } return BH; }
// lookMatHD, but the contact shadow reads each prop's own height above its foot from an attribute (ly), so it
// still sits at the ground after the props are merged into one mesh in world space
function bhMatHD(o) {
  const m = lookMatHD(o), base = m.onBeforeCompile; m.userData.hdU.uDust.value.set(0xf0dcb0);
  m.onBeforeCompile = sh => { base(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ly;').replace('vLY = transformed.y;', 'vLY = ly;'); };
  m.customProgramCacheKey = () => 'lookmatHDbeach' + (o ? 'g' : '');
  return m;
}
function bhLY(g) { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = p.getY(i); g.setAttribute('ly', new T.BufferAttribute(a, 1)); return g; }
// cached geometry by key
function bhGeo(key, make) { let g = BH.cache.get(key); if (!g) { g = bhLY(make()); BH.cache.set(key, g); } return g; }
// a static HD mesh in a parent (merged later)
function bhMesh(geo, parent, x, y, z, ry = 0, s = 1, mat) {
  const m = new T.Mesh(geo, mat || BH.mat); m.position.set(x, y, z); m.rotation.y = ry; if (s !== 1) m.scale.setScalar(s);
  m.castShadow = m.receiveShadow = true; (parent || trackGroup).add(m); return m;
}
// queue an instanced placement: key = geometry key, parent, [x, y, z, ry, s] (or 7 values), colour (optional)
function bhPlace(key, make, parent, q, col) {
  let b = BH.batches.find(b => b.key === key && b.parent === parent);
  if (!b) { b = { key, geo: bhGeo(key, make), parent, list: [], cols: [] }; BH.batches.push(b); }
  b.list.push(q); b.cols.push(col == null ? 0xffffff : col);
}
function bhFlush() {
  const d = new T.Object3D(), c = new T.Color(), CELL = 180;
  for (const b of BH.batches) {
    const cells = new Map();
    b.list.forEach((q, i) => { const k = Math.floor(q[0] / CELL) * 65536 + Math.floor(q[2] / CELL); (cells.get(k) || cells.set(k, []).get(k)).push(i); });
    for (const ids of cells.values()) {
      const im = new T.InstancedMesh(b.geo, BH.mat, ids.length);
      ids.forEach((i, n) => {
        const q = b.list[i]; d.position.set(q[0], q[1], q[2]); d.rotation.set(0, q[3] || 0, 0);
        if (q.length >= 7) d.scale.set(q[4], q[5], q[6]); else d.scale.setScalar(q[4] || 1);
        d.updateMatrix(); im.setMatrixAt(n, d.matrix); im.setColorAt(n, c.setHex(b.cols[i]));
      });
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData.dynamic = true; im.userData.bh = b.key; // (instanced already: kept out of the bakes)
      b.parent.add(im);
    }
  }
  BH.batches = [];
}
// merge static HD meshes (not moving, not instanced) under root into one mesh per map cell and material
function bhMergeCells(root, cell = 160) {
  if (!TUNING.beachLook.merge) return 0;
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), mtx = new T.Matrix4(), groups = new Map(), v = new T.Vector3();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || (o.material !== BH.mat && o.material !== BH.glow)) return;
    for (let a = o; a && a !== root; a = a.parent) if (a.userData.dynamic) return;
    o.geometry.computeBoundingSphere(); v.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const key = (o.material === BH.glow ? 'g' : 'm') + Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell) + (o.castShadow ? 's' : '');
    (groups.get(key) || groups.set(key, []).get(key)).push(o);
  });
  let saved = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const names = ['position', 'normal', 'color', 'surf', 'glow', 'ly'], parts = []; let total = 0;
    for (const o of list) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); mtx.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mtx); parts.push(g); total += g.attributes.position.count; }
    const out = new T.BufferGeometry();
    for (const nm of names) {
      if (!parts.some(g => g.attributes[nm])) continue;
      const sz = nm === 'surf' || nm === 'glow' || nm === 'ly' ? 1 : 3, arr = new Float32Array(total * sz); let off = 0;
      for (const g of parts) { const a = g.attributes[nm]; if (a) arr.set(a.array.subarray(0, a.count * sz), off * sz); else if (nm === 'color') arr.fill(1, off * 3, (off + g.attributes.position.count) * 3); off += g.attributes.position.count; }
      out.setAttribute(nm, new T.BufferAttribute(arr, sz));
    }
    for (const g of parts) g.dispose();
    out.computeBoundingSphere();
    const m = new T.Mesh(out, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; root.add(m);
    for (const o of list) o.parent.remove(o);
    saved += list.length - 1;
  }
  return saved;
}

// ---------- shapes ----------
// a wedge (gable) roof: ridge along local x, width w (x), depth d (z, eaves to eaves), rise h, slab thickness t
function bhGable(w, d, h, t = 0.2, over = 0.35) {
  const half = d / 2 + over, ang = Math.atan2(h, d / 2), L = Math.hypot(half, h * half / (d / 2));
  const a = hdRBox(w + over * 2, t, L, 0.05, 1); a.translate(0, 0, L / 2); a.rotateX(ang); a.translate(0, h - t * 0.4, 0);
  const b = hdRBox(w + over * 2, t, L, 0.05, 1); b.translate(0, 0, -L / 2); b.rotateX(-ang); b.translate(0, h - t * 0.4, 0);
  return [a, b];
}
// the triangle under a gable roof (end wall), in the x = 0 plane facing +x, width d, rise h
function bhGableEnd(d, h, thick = 0.15) {
  const s = new T.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }); g.translate(0, 0, -thick / 2); g.rotateY(Math.PI / 2); return g;
}
const S = () => LOOK_SURF;

// ---------- beach hut (local: door facing +z, footprint 3 x 3, as the old one) ----------
function bhHutGeo(colour) {
  return bhGeo('hut' + colour, () => {
    const L = S(), P = [], white = 0xf6f2ea, dark = new T.Color(colour).multiplyScalar(0.82).getHex();
    P.push([hdRBox(3.4, 0.22, 4.3, 0.05), 0xc9a27a, [0, 0.35, 0.55], [1, 1, 1], [0, 0, 0], 0, L.wood]);        // deck
    for (const [x, z] of [[-1.55, -1.4], [1.55, -1.4], [-1.55, 2.5], [1.55, 2.5]]) P.push([new T.CylinderGeometry(0.1, 0.12, 0.5, 6), 0x8a6a4a, [x, 0.12, z], [1, 1, 1], [0, 0, 0], 0, L.wood]); // stilts
    P.push([hdRBox(3, 2.9, 3, 0.04), colour, [0, 1.92, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);                 // body
    // clapboard: horizontal boards on the sides and back, vertical boards on the front
    for (let y = 0.6; y < 3.3; y += 0.26) for (const sx of [-1, 1]) P.push([new T.BoxGeometry(0.05, 0.06, 2.96), dark, [sx * 1.52, y, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    for (let y = 0.6; y < 3.3; y += 0.26) P.push([new T.BoxGeometry(2.96, 0.06, 0.05), dark, [0, y, -1.52], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    for (let x = -1.3; x <= 1.31; x += 0.26) if (Math.abs(x) > 0.62) P.push([new T.BoxGeometry(0.05, 2.86, 0.05), dark, [x, 1.92, 1.52], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    for (const [x, z] of [[-1.5, 1.5], [1.5, 1.5], [-1.5, -1.5], [1.5, -1.5]]) P.push([hdRBox(0.2, 3.0, 0.2, 0.04), white, [x, 1.92, z], [1, 1, 1], [0, 0, 0], 0, L.wood]); // corner boards
    // door with a frame, a little window in it, a handle
    P.push([hdRBox(1.2, 2.2, 0.1, 0.03), white, [0, 1.6, 1.53], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    P.push([hdRBox(1.0, 2.05, 0.12, 0.03), dark, [0, 1.58, 1.56], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    P.push([new T.BoxGeometry(0.5, 0.42, 0.04), 0x2a3e52, [0, 2.15, 1.63], [1, 1, 1], [0, 0, 0], 0, L.paint]);
    P.push([new T.SphereGeometry(0.05, 6, 4), 0xd9b04a, [0.38, 1.5, 1.64], [1, 1, 1], [0, 0, 0], 0, L.metal]);
    // gable roof (ridge front to back) with white barge boards and a ridge cap
    for (const g of bhGable(3.2, 3.2, 1.25, 0.16, 0.3)) { g.rotateY(Math.PI / 2); P.push([g, 0xf1ece2, [0, 3.36, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]); }
    for (const z of [1.5, -1.5]) { const e = bhGableEnd(3.0, 1.2, 0.1); e.rotateY(-Math.PI / 2); P.push([e, colour, [0, 3.36, z], [1, 1, 1], [0, 0, 0], 0, L.wood]); }
    for (const sx of [-1, 1]) { const b = hdRBox(0.12, 0.18, 2.4, 0.03); b.rotateX(0); P.push([b, white, [sx * 0.95, 3.95, 1.72], [1, 1, 1], [0, 0, sx * -0.69], 0, L.wood]); }
    P.push([new T.CylinderGeometry(0.09, 0.09, 3.9, 6), white, [0, 4.6, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0, L.wood]);
    // porch rail and a lifebelt by the door
    for (const sx of [-1, 1]) { P.push([new T.CylinderGeometry(0.05, 0.05, 0.9, 5), white, [sx * 1.55, 0.9, 2.55], [1, 1, 1], [0, 0, 0], 0, L.wood]); P.push([new T.BoxGeometry(0.06, 0.06, 1.0), white, [sx * 1.55, 1.3, 2.05], [1, 1, 1], [0, 0, 0], 0, L.wood]); }
    P.push([new T.TorusGeometry(0.32, 0.09, 6, 14), 0xf04a3a, [1.05, 2.1, 1.6], [1, 1, 1], [0, 0, 0], 0, L.paint]);
    for (let k = 0; k < 4; k++) P.push([new T.BoxGeometry(0.12, 0.2, 0.06), 0xffffff, [1.05 + Math.cos(k * 1.57) * 0.32, 2.1 + Math.sin(k * 1.57) * 0.32, 1.62], [1, 1, 1], [0, 0, k * 1.57], 0, L.paint]);
    return lookGeo(P);
  });
}

// ---------- palms ----------
const BH_PALM = { trunk: 0x8f7050, trunk2: 0x6a5034, leaf: 0x3f8d3a, leaf2: 0x5aa846, leaf3: 0x2d7434 };
function bhPalmGeo(v, fallen) {
  return bhGeo('palm' + v + (fallen ? 'f' : ''), () => {
    const parts = hdPalmParts(7, [0.18, 0.32, 0.1, 0.42][v], fallen ? 8 : 11, 40 + v, fallen ? { ...BH_PALM, leaf: 0x7f8f3a, leaf2: 0x9a9a48, leaf3: 0x6f7a34 } : BH_PALM);
    const g = lookGeo(parts);
    if (fallen) { g.rotateX(Math.PI / 2 - 0.05); g.translate(0, 0.45, 0); } // lying on the sand, crown along +z
    return g;
  });
}
// (dir: the way the trunk leans or lies, as the old palm used it)
function bhPalm(x, y, z, h, parent, fallen, dir, lean) {
  const v = Math.floor(Math.abs(Math.sin(x * 12.9 + z * 7.3)) * 4) % 4, s = h / 7;
  if (fallen) bhPlace('palm' + v + 'f', () => bhPalmGeo(v, true), parent || trackGroup, [x, y, z, dir, s]);
  else bhPlace('palm' + v, () => bhPalmGeo(v, false), parent || trackGroup, [x, y - 0.1, z, dir - Math.PI / 2, s]);
}

// ---------- lamp post (iron, with a glass lantern) ----------
function bhLampGeo() {
  return bhGeo('lamp', () => {
    const L = S(), iron = 0x22406e, P = [];
    P.push([hdLathe([[0.42, 0], [0.4, 0.3], [0.28, 0.45], [0.2, 0.8], [0.13, 1.0], [0.11, 4.0], [0.16, 4.1], [0.001, 4.15]], 12), iron, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.metal]);
    for (const r of [1.1, 2.4]) P.push([new T.TorusGeometry(0.14, 0.035, 5, 12), iron, [0, r, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0, L.metal]);
    P.push([hdLathe([[0.12, 0], [0.32, 0.12], [0.36, 0.6], [0.3, 0.75], [0.001, 0.75]], 10), 0xfff6d8, [0, 4.15, 0], [1, 1, 1], [0, 0, 0], 1, L.paint]);   // the glass globe (glows)
    P.push([hdLathe([[0.38, 0], [0.25, 0.18], [0.06, 0.32], [0.03, 0.5], [0.001, 0.5]], 10), iron, [0, 4.88, 0], [1, 1, 1], [0, 0, 0], 0, L.metal]);
    return lookGeo(P);
  });
}

// ---------- parasol + towel, deckchair, windbreak, sandcastle ----------
function bhParasolGeo(colour) {
  return bhGeo('parasol' + colour, () => {
    const L = S(), P = [], n = 8;
    P.push([new T.CylinderGeometry(0.04, 0.05, 2.75, 6), 0xf4f4f0, [0, 1.37, 0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
    for (let i = 0; i < n; i++) {
      const cone = new T.ConeGeometry(2.1, 0.75, 3, 1, true, i / n * Math.PI * 2, Math.PI * 2 / n);
      P.push([cone, i % 2 ? 0xfaf8f2 : colour, [0, 2.95, 0], [1, 1, 1], [0, 0, 0], 0, L.cloth]);
      const a = i / n * Math.PI * 2; P.push([new T.CylinderGeometry(0.015, 0.015, 2.2, 3), 0xdadada, [Math.sin(a) * 1.02, 2.95 - 0.02, Math.cos(a) * 1.02], [1, 1, 1], [0, a, -1.24], 0, L.metal]);
    }
    P.push([new T.SphereGeometry(0.08, 6, 4), 0xf4f4f0, [0, 3.36, 0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
    return lookGeo(P);
  });
}
function bhTowelGeo(colour) { return bhGeo('towel' + colour, () => lookGeo([[hdCloth(1.2, 2.2, -0.03, 2, 3), colour, [0, 0.04, 0], [1, 1, 1], [0, 0, 0], 0, S().cloth], [new T.BoxGeometry(1.2, 0.012, 0.25), 0xffffff, [0, 0.07, 0.6], [1, 1, 1], [0, 0, 0], 0, S().cloth]])); }
function bhChairGeo(c1, c2) {
  return bhGeo('chair' + c1 + c2, () => {
    const L = S(), P = [], wood = 0xc49a6c;
    for (const sx of [-0.42, 0.42]) {
      P.push([hdTube([[sx, 0.02, 0.7], [sx, 0.48, 0.1], [sx, 0.55, -0.35]], 0.03, 5), wood, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
      P.push([hdTube([[sx, 0.02, -0.55], [sx, 0.6, -0.4], [sx, 1.05, -0.62]], 0.03, 5), wood, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    }
    for (const z of [0.7, -0.55]) P.push([new T.CylinderGeometry(0.025, 0.025, 0.88, 4), wood, [0, 0.03, z], [1, 1, 1], [0, 0, Math.PI / 2], 0, L.wood]);
    // the canvas: three stripes sagging from the top bar to the front bar
    for (let k = 0; k < 3; k++) { const c = hdCloth(0.27, 1.45, 0.12, 6, 2); P.push([c, k % 2 ? c2 : c1, [-0.27 + k * 0.27, 0.62, 0.0], [1, 1, 1], [-0.95, 0, 0], 0, L.cloth]); }
    return lookGeo(P);
  });
}
function bhWindbreakGeo(c1) {
  return bhGeo('wind' + c1, () => {
    const L = S(), P = [];
    for (let k = 0; k < 4; k++) P.push([new T.CylinderGeometry(0.04, 0.05, 1.5, 5), 0xb89060, [-3.6 + k * 2.4, 0.72, k === 1 || k === 2 ? 0.25 : 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    for (let k = 0; k < 3; k++) for (let s = 0; s < 6; s++) {
      const c = hdCloth(0.4, 1.15, 0, 1, 2); c.rotateX(Math.PI / 2);
      const x0 = -3.6 + k * 2.4, z0 = k === 1 ? 0 : (k === 2 ? 0.25 : 0), z1 = k === 1 ? 0.25 : (k === 2 ? 0 : 0.25);
      const u = (s + 0.5) / 6, x = x0 + 2.4 * u, z = z0 + (z1 - z0) * u + Math.sin(u * Math.PI) * 0.12;
      P.push([c, s % 2 ? 0xfafafa : c1, [x, 0.72, z], [1, 1, 1], [0, -Math.atan2(z1 - z0, 2.4), 0], 0, L.cloth]);
    }
    return lookGeo(P);
  });
}
function bhCastleGeo() {
  return bhGeo('castle', () => {
    const L = S(), P = [], sand = 0xe2c07a;
    P.push([hdLathe([[1.25, 0], [1.15, 0.5], [1.0, 0.75], [0.001, 0.78]], 10), sand, [0, 0, 0], [1, 1, 1], [0, Math.PI / 4, 0], 0, L.sand]);
    for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      P.push([hdLathe([[0.46, 0], [0.42, 0.35], [0.38, 0.4], [0.4, 0.95], [0.32, 1.0], [0.32, 1.1], [0.001, 1.1]], 9), sand, [a, 0.3, b], [1, 1, 1], [0, 0, 0], 0, L.sand]);
    }
    P.push([hdLathe([[0.5, 0], [0.45, 0.8], [0.36, 0.85], [0.36, 1.0], [0.001, 1.0]], 9), sand, [0, 0.7, 0], [1, 1, 1], [0, 0, 0], 0, L.sand]);
    P.push([new T.CylinderGeometry(0.02, 0.02, 0.9, 4), 0x5d4037, [0, 2.1, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    P.push([new T.BoxGeometry(0.4, 0.24, 0.02), 0xe53935, [0.2, 2.42, 0], [1, 1, 1], [0, 0, 0], 0, L.cloth]);
    for (let k = 0; k < 7; k++) P.push([new T.SphereGeometry(0.09, 5, 4), [0xf3efe6, 0xd28c6a, 0xe8e0cc][k % 3], [Math.cos(k * 0.9) * 1.25, 0.06, Math.sin(k * 0.9) * 1.25], [1, 0.5, 1], [0, 0, 0], 0, L.stone]); // shells round it
    return lookGeo(P);
  });
}

// ---------- boats ----------
function bhBoatGeo(colour, sail, sailCol) {
  return bhGeo('boat' + colour + (sail ? 's' + sailCol : ''), () => {
    const L = S(), P = [];
    // a clinker hull: a lathe squashed into a boat (pointed bow at +z), two bands of planking
    const hull = hdLathe([[0.001, -0.55], [0.55, -0.5], [0.95, -0.2], [1.1, 0.25], [1.12, 0.6]], 18);
    const hp = hull.attributes.position;
    for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const t = z > 0 ? z / 1.12 : 0; x *= 1 - 0.75 * t * t; z = z * 2.4 + (z > 0 ? z * z * 0.6 : 0); y += t * t * 0.35; hp.setXYZ(i, x, y, z); }
    hull.computeVertexNormals();
    P.push([hull, colour, [0, 0.5, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    P.push([hdRBox(2.0, 0.08, 4.6, 0.03), 0xd8b98c, [0, 1.02, -0.3], [1, 1, 1], [0, 0, 0], 0, L.wood]); // deck boards
    P.push([new T.TorusGeometry(1.0, 0.07, 5, 24), 0xf2efe8, [0, 1.08, -0.1], [1.12, 1, 2.6], [Math.PI / 2, 0, 0], 0, L.wood]); // gunwale
    P.push([new T.BoxGeometry(2.3, 0.12, 0.12), 0x24527e, [0, 0.72, -0.5], [1, 1, 1], [0, 0, 0], 0, L.paint]);
    if (sail) {
      P.push([new T.CylinderGeometry(0.07, 0.09, 6.4, 6), 0x8d6e63, [0, 4.1, 0.6], [1, 1, 1], [0, 0, 0], 0, L.wood]);
      P.push([new T.CylinderGeometry(0.05, 0.05, 3.2, 5), 0x8d6e63, [0, 1.75, -0.95], [1, 1, 1], [Math.PI / 2, 0, 0], 0, L.wood]); // boom
      const s = new T.BufferGeometry(); const pts = [];
      const A = [0, 1.85, 0.55], B = [0, 7.1, 0.6], C = [0, 1.85, -2.5];
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8 - i; j++) { // a bellied triangle
        const q = (a, b) => { const u = a / 8, v = b / 8, w = 1 - u - v, x = Math.sin(Math.PI * Math.min(1, 2 * Math.min(u + v, w + v))) * 0.25 * (1 - v); return [x, A[1] * w + B[1] * v + C[1] * u, A[2] * w + B[2] * v + C[2] * u]; };
        pts.push(...q(i, j), ...q(i + 1, j), ...q(i, j + 1));
        if (j < 7 - i) pts.push(...q(i + 1, j), ...q(i + 1, j + 1), ...q(i, j + 1));
      }
      s.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); s.computeVertexNormals();
      const sd = s.clone(); sd.scale(-1, 1, 1); // (and its other side)
      P.push([s, sailCol, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.cloth], [sd, sailCol, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.cloth]);
    } else {
      P.push([hdRBox(1.5, 1.2, 1.6, 0.08), 0xfafafa, [0, 1.65, -0.9], [1, 1, 1], [0, 0, 0], 0, L.paint]);
      P.push([hdRBox(1.7, 0.1, 1.8, 0.04), 0x24527e, [0, 2.3, -0.9], [1, 1, 1], [0, 0, 0], 0, L.paint]);
      for (const sx of [-1, 1]) P.push([new T.BoxGeometry(0.04, 0.45, 1.0), 0x2a3e52, [sx * 0.76, 1.85, -0.9], [1, 1, 1], [0, 0, 0], 0, L.paint]);
      P.push([new T.BoxGeometry(1.1, 0.45, 0.04), 0x2a3e52, [0, 1.85, -0.09], [1, 1, 1], [0, 0, 0], 0, L.paint]);
      P.push([new T.CylinderGeometry(0.04, 0.04, 1.4, 5), 0x333333, [0, 3.0, -1.2], [1, 1, 1], [0, 0, 0], 0, L.metal]);
      for (const sx of [-1, 1]) P.push([new T.TorusGeometry(0.25, 0.08, 5, 10), 0xf04a3a, [sx * 1.08, 1.0, 0.9], [1, 1, 1], [0, Math.PI / 2, 0], 0, L.paint]);
    }
    const g = lookGeo(P); g.translate(0, -0.6, 0); return g; // (the group sits at the waterline)
  });
}

// ---------- lighthouse (in its own moving group: pivot at its foot) ----------
function bhLighthouse(g) {
  const L = S(), P = [], G = [];
  const R0 = 2.85, R1 = 1.75, H = 18;
  for (let s = 0; s < 6; s++) {
    const y0 = s * H / 6, y1 = (s + 1) * H / 6, r0 = R0 + (R1 - R0) * y0 / H, r1 = R0 + (R1 - R0) * y1 / H;
    P.push([hdLathe([[r0, 0], [r1, y1 - y0]], 28), s % 2 ? 0xe53935 : 0xf7f5f0, [0, y0, 0], [1, 1, 1], [0, 0, 0], 0, L.plaster]);
  }
  P.push([hdLathe([[3.3, 0], [3.25, 0.6], [2.95, 0.7], [0.001, 0.7]], 28), 0xb8ab98, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.stone]);   // plinth
  P.push([hdRBox(1.1, 2.0, 0.4, 0.06), 0x3a4a5a, [0, 1.3, R0 - 0.05], [1, 1, 1], [0, 0, 0], 0, L.wood]);                           // door
  P.push([hdLathe([[0.75, 0], [0.75, 0.15], [0.001, 0.25]], 10), 0xf7f5f0, [0, 2.4, R0 - 0.1], [1, 1, 1], [Math.PI / 2, 0, 0], 0, L.plaster]);
  for (const [y, a] of [[6, 0.6], [10, 2.4], [14, 4.2]]) { const r = R0 + (R1 - R0) * y / H; P.push([hdRBox(0.55, 0.9, 0.3, 0.05), 0x22313f, [Math.sin(a) * r, y, Math.cos(a) * r], [1, 1, 1], [0, a, 0], 0, L.paint]); }
  // the gallery: a corbelled ledge, a deck and a railing
  P.push([hdLathe([[R1, 0], [2.3, 0.5], [2.45, 0.6], [2.45, 0.85], [0.001, 0.85]], 28), 0x37474f, [0, H, 0], [1, 1, 1], [0, 0, 0], 0, L.metal]);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; P.push([new T.CylinderGeometry(0.04, 0.04, 1.0, 4), 0x263238, [Math.sin(a) * 2.35, H + 1.35, Math.cos(a) * 2.35], [1, 1, 1], [0, 0, 0], 0, L.metal]); }
  for (const y of [H + 1.85, H + 1.3]) P.push([new T.TorusGeometry(2.35, 0.05, 4, 32), 0x263238, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0, L.metal]);
  // the lantern room: glass panes between iron bars, the light inside, a domed cap with a vent ball and a vane
  P.push([new T.CylinderGeometry(1.45, 1.45, 0.45, 16), 0x37474f, [0, H + 1.1, 0], [1, 1, 1], [0, 0, 0], 0, L.metal]);
  G.push([new T.CylinderGeometry(1.3, 1.3, 2.2, 12, 1, true), 0xfff4b8, [0, H + 2.4, 0], [1, 1, 1], [0, 0, 0], 1, L.paint]);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.push([new T.BoxGeometry(0.08, 2.3, 0.08), 0x263238, [Math.sin(a) * 1.33, H + 2.4, Math.cos(a) * 1.33], [1, 1, 1], [0, a, 0], 0, L.metal]); }
  P.push([hdLathe([[1.6, 0], [1.55, 0.15], [1.3, 0.55], [0.85, 1.05], [0.35, 1.3], [0.001, 1.35]], 20), 0xc62828, [0, H + 3.5, 0], [1, 1, 1], [0, 0, 0], 0, L.metal]);
  P.push([new T.SphereGeometry(0.28, 10, 7), 0x263238, [0, H + 5.0, 0], [1, 1, 1], [0, 0, 0], 0, L.metal]);
  P.push([new T.CylinderGeometry(0.03, 0.03, 1.2, 4), 0x263238, [0, H + 5.7, 0], [1, 1, 1], [0, 0, 0], 0, L.metal]);
  P.push([new T.BoxGeometry(0.04, 0.25, 0.7), 0x263238, [0, H + 6.0, 0.2], [1, 1, 1], [0, 0, 0], 0, L.metal]);
  const a = new T.Mesh(bhLY(lookGeo(P)), BH.mat), b = new T.Mesh(bhLY(lookGeo(G)), BH.glow);
  a.castShadow = a.receiveShadow = true; g.add(a); g.add(b);
}
// the headland rock the lighthouse stands on (static), radius ~10, top at y = 0
function bhHeadlandGeo(h) {
  return bhGeo('headland' + Math.round(h), () => {
    const L = S(), rock = hdRock(22, h + 12, 19, 7, 3, 0.1); rock.translate(0, -(h + 12) + 0.3, 0);
    const p = rock.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > -0.8) p.setY(i, Math.min(p.getY(i), 0.05)); // a flat top
    rock.computeVertexNormals();
    const top = hdLathe([[9.6, -0.3], [9.4, 0.12], [8.8, 0.2], [0.001, 0.22]], 24);
    return lookGeo([[rock, 0xa89580, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.stone], [top, 0x6fb252, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.leaf]]);
  });
}

// ---------- lifeguard tower (local: faces +z, as the old one) ----------
function bhLifeguard(g) {
  const L = S(), P = [], white = 0xf4f4f0, red = 0xe53935;
  for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) P.push([hdTube([[a * 1.15, 0, b * 1.15], [a, 4.9, b]], 0.13, 6), white, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  for (const y of [1.5, 3.2]) for (const [ax, az, len, ry] of [[0, -1.38, 2.8, 0], [0, 1.38, 2.8, 0], [-1.38, 0, 2.8, Math.PI / 2], [1.38, 0, 2.8, Math.PI / 2]]) P.push([new T.BoxGeometry(len, 0.1, 0.08), white, [ax, y, az], [1, 1, 1], [0, ry, 0], 0, L.wood]);
  P.push([hdRBox(4.0, 0.25, 4.0, 0.05), 0xc9a27a, [0, 4.95, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);               // platform
  P.push([hdRBox(3.0, 2.0, 3.0, 0.06), red, [0, 6.05, -0.2], [1, 1, 1], [0, 0, 0], 0, L.wood]);                   // cabin
  P.push([new T.BoxGeometry(2.6, 0.8, 0.05), 0x22313f, [0, 6.35, 1.31], [1, 1, 1], [0, 0, 0], 0, L.paint]);      // wide window
  for (const sx of [-1, 1]) P.push([new T.BoxGeometry(0.05, 0.8, 2.0), 0x22313f, [sx * 1.51, 6.35, -0.2], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  P.push([new T.BoxGeometry(3.05, 0.35, 3.05), white, [0, 5.25, -0.2], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  for (const g2 of bhGable(3.3, 3.3, 0.9, 0.14, 0.35)) P.push([g2, 0xfafafa, [0, 7.05, -0.2], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  for (const x of [-1.7, 1.7]) { const e = bhGableEnd(3.3, 0.85, 0.1); P.push([e, red, [x * 0.88, 7.05, -0.2], [1, 1, 1], [0, 0, 0], 0, L.wood]); }
  // railing round the front of the platform
  for (let i = 0; i < 7; i++) P.push([new T.CylinderGeometry(0.03, 0.03, 0.9, 4), white, [-1.9 + i * 0.63, 5.5, 1.9], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  P.push([new T.BoxGeometry(3.9, 0.07, 0.07), white, [0, 5.95, 1.9], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  // the ladder at the back, a flag pole on the roof, a lifebelt and a sign board
  for (const sx of [-0.5, 0.5]) P.push([hdTube([[sx, 0, -3.9], [sx, 5.0, -2.0]], 0.06, 5), white, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  for (let s = 0; s < 8; s++) P.push([new T.BoxGeometry(1.0, 0.06, 0.18), 0xc9a27a, [0, 0.4 + s * 0.6, -3.75 + s * 0.23], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  P.push([new T.CylinderGeometry(0.04, 0.04, 2.6, 4), 0x8d6e63, [1.2, 8.4, -0.2], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  P.push([hdCloth(1.0, 0.6, 0.06, 2, 4), red, [1.72, 9.35, -0.2], [1, 1, 1], [Math.PI / 2, 0, 0], 0, L.cloth]);
  P.push([hdCloth(1.0, 0.3, 0.06, 2, 4), 0xfdd835, [1.72, 9.35, -0.2], [1, 1, 1], [Math.PI / 2, 0, 0.01], 0, L.cloth]);
  P.push([new T.TorusGeometry(0.34, 0.1, 6, 14), 0xf47b20, [-1.0, 6.05, 1.32], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  P.push([hdRBox(1.8, 0.5, 0.08, 0.03), 0xfdd835, [0.6, 5.5, 2.0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  const m = new T.Mesh(bhLY(lookGeo(P)), BH.mat); m.castShadow = m.receiveShadow = true; g.add(m);
}

// ---------- ice-cream van (local: front at +z, as the old one) ----------
function bhVan(g) {
  const L = S(), P = [], cream = 0xfff6ea, pink = 0xff8fb1;
  P.push([hdRBox(2.6, 2.4, 5.4, 0.4, 3), cream, [0, 2.0, 0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  P.push([hdRBox(2.66, 0.75, 5.46, 0.25, 2), pink, [0, 1.05, 0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  P.push([hdRBox(2.5, 1.2, 1.4, 0.35, 2), cream, [0, 1.5, 3.0], [1, 1, 1], [0, 0, 0], 0, L.paint]);            // the bonnet
  P.push([new T.BoxGeometry(2.2, 0.9, 0.06), 0x2a3e52, [0, 2.5, 2.68], [1, 1, 1], [-0.25, 0, 0], 0, L.paint]);   // windscreen
  for (const sx of [-1, 1]) P.push([new T.BoxGeometry(0.06, 0.75, 1.0), 0x2a3e52, [sx * 1.31, 2.5, 2.0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  P.push([hdRBox(0.08, 1.2, 2.6, 0.04), 0x4e342e, [-1.31, 2.15, -0.6], [1, 1, 1], [0, 0, 0], 0, L.wood]);         // serving hatch
  P.push([hdCloth(0.9, 2.9, 0.05, 2, 6), pink, [-1.75, 2.95, -0.6], [1, 1, 1], [0, 0, -0.35], 0, L.cloth]);       // its awning
  P.push([hdRBox(0.5, 0.1, 2.6, 0.03), 0xd7ccc8, [-1.5, 1.55, -0.6], [1, 1, 1], [0, 0, 0], 0, L.wood]);          // counter
  for (const [a, b] of [[-1.25, 1.75], [1.25, 1.75], [-1.25, -1.75], [1.25, -1.75]]) {
    P.push([new T.CylinderGeometry(0.46, 0.46, 0.34, 14), 0x1e1e1e, [a, 0.46, b], [1, 1, 1], [0, 0, Math.PI / 2], 0, L.paint]);
    P.push([new T.CylinderGeometry(0.22, 0.22, 0.36, 10), 0xcfd8dc, [a * 1.01, 0.46, b], [1, 1, 1], [0, 0, Math.PI / 2], 0, L.metal]);
  }
  for (const sx of [-0.85, 0.85]) P.push([new T.SphereGeometry(0.16, 8, 6), 0xfff8e0, [sx, 1.55, 3.68], [1, 1, 0.5], [0, 0, 0], 0.6, L.paint]);
  // the giant cone on the roof: a waffle cone, two scoops and a cherry
  P.push([hdLathe([[0.001, 0], [0.55, 1.4], [0.62, 1.48]], 14), 0xd6a060, [0, 3.2, 0], [1, 1, 1], [0, 0, 0], 0, L.clay]);
  P.push([new T.SphereGeometry(0.66, 14, 10), 0xffc1d9, [0, 4.85, 0], [1, 0.9, 1], [0, 0, 0], 0, L.clay]);
  P.push([new T.SphereGeometry(0.5, 12, 8), 0xfff3c4, [0.1, 5.5, 0.05], [1, 0.9, 1], [0, 0, 0], 0, L.clay]);
  P.push([new T.SphereGeometry(0.15, 8, 6), 0xd32f2f, [0.1, 6.0, 0.05], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  const m = new T.Mesh(bhLY(lookGeo(P)), BH.mat); m.castShadow = m.receiveShadow = true; g.add(m);
}

// ---------- café kiosk (local: counter facing +z) ----------
function bhCafe(g, stripe) {
  const L = S(), P = [], cream = 0xfff3e0, blue = 0x4fc3f7;
  P.push([hdRBox(6.2, 0.25, 4.0, 0.05), 0xc9a27a, [0, 0.12, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  P.push([hdRBox(6, 3.0, 3.6, 0.12, 2), cream, [0, 1.75, 0], [1, 1, 1], [0, 0, 0], 0, L.plaster]);
  P.push([new T.BoxGeometry(6.06, 0.3, 3.66), blue, [0, 0.55, 0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  P.push([hdRBox(4.6, 0.12, 0.6, 0.04), 0x6d4c41, [0, 1.35, 1.95], [1, 1, 1], [0, 0, 0], 0, L.wood]);           // counter top
  P.push([new T.BoxGeometry(4.2, 1.3, 0.05), 0x2b2320, [0, 2.15, 1.79], [1, 1, 1], [0, 0, 0], 0, L.paint]);      // hatch
  for (let k = 0; k < 4; k++) P.push([new T.CylinderGeometry(0.1, 0.12, 0.25, 8), [0xffffff, 0xff8fb1, 0x8fe3c4, 0xffe27a][k], [-1.5 + k, 1.53, 1.95], [1, 1, 1], [0, 0, 0], 0, L.clay]); // cups on the counter
  P.push([hdRBox(6.4, 0.25, 4.0, 0.06), 0xffffff, [0, 3.35, 0], [1, 1, 1], [0, 0, 0], 0, L.paint]);
  P.push([new T.ConeGeometry(0.5, 1.4, 12), 0xd6a060, [-2.2, 4.2, 0], [1, 1, 1], [Math.PI, 0, 0], 0, L.clay]);
  P.push([new T.SphereGeometry(0.62, 12, 9), 0x8fe3c4, [-2.2, 5.1, 0], [1, 0.9, 1], [0, 0, 0], 0, L.clay]);
  for (let n = 0; n < 3; n++) {
    const tx = -3 + n * 3, tz = 5 + (n % 2) * 1.5;
    P.push([hdLathe([[0.7, 0.8], [0.72, 0.85], [0.001, 0.87]], 14), 0xffffff, [tx, 0, tz], [1, 1, 1], [0, 0, 0], 0, L.paint]);
    P.push([hdLathe([[0.35, 0], [0.06, 0.1], [0.05, 0.8]], 8), 0x9e9e9e, [tx, 0, tz], [1, 1, 1], [0, 0, 0], 0, L.metal]);
    for (const sx of [-1, 1]) { P.push([hdRBox(0.5, 0.06, 0.5, 0.02), 0x1e88e5, [tx + sx * 1.1, 0.5, tz], [1, 1, 1], [0, 0, 0], 0, L.paint]); P.push([hdRBox(0.5, 0.55, 0.05, 0.02), 0x1e88e5, [tx + sx * 1.32, 0.78, tz], [1, 1, 1], [0, Math.PI / 2, 0], 0, L.paint]);
      for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) P.push([new T.CylinderGeometry(0.025, 0.025, 0.5, 4), 0xdddddd, [tx + sx * 1.1 + lx, 0.25, tz + lz], [1, 1, 1], [0, 0, 0], 0, L.metal]); }
  }
  const m = new T.Mesh(bhLY(lookGeo(P)), BH.mat); m.castShadow = m.receiveShadow = true; g.add(m);
  for (let n = 0; n < 3; n++) { const p = new T.Mesh(bhParasolGeo([0xff8fb1, 0xffe27a, 0xc9a4ff][n]), BH.mat); p.position.set(-3 + n * 3, 0, 5 + (n % 2) * 1.5); p.castShadow = true; g.add(p); }
  // the striped awning keeps the kit's striped canvas
  const aw = new T.Mesh(hdCloth(6.4, 1.9, -0.12, 3, 8), stripe); aw.position.set(0, 3.05, 2.6); aw.rotation.x = 0.35; aw.castShadow = true; g.add(aw);
}

// ---------- town houses (instanced: unit-ish body, the old 5 x 5 footprint) ----------
// body: 5 x 5 x 5 m standing on y = 0 (the instance stretches it to the house's height); the door is on +z, as the old door was
function bhHouseBodyGeo(v) {
  return bhGeo('hbody' + v, () => {
    const L = S(), P = [], frame = 0xffffff, glass = 0x2d4052;
    P.push([hdRBox(5, 5, 5, 0.12, 2), 0xffffff, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.plaster]);
    P.push([new T.BoxGeometry(5.08, 0.6, 5.08), 0x9a9286, [0, -2.2, 0], [1, 1, 1], [0, 0, 0], 0, L.stone]);       // plinth
    P.push([new T.BoxGeometry(5.1, 0.18, 5.1), 0xf6f2ea, [0, 2.45, 0], [1, 1, 1], [0, 0, 0], 0, L.paint]);        // eaves band
    const win = (x, y, z, ry, w = 0.9, h = 1.15) => {
      P.push([new T.BoxGeometry(w + 0.22, h + 0.22, 0.08), frame, [x, y, z], [1, 1, 1], [0, ry, 0], 0, L.paint]);
      P.push([new T.BoxGeometry(w, h, 0.1), glass, [x, y, z], [1, 1, 1], [0, ry, 0], 0, L.paint]);
      P.push([new T.BoxGeometry(0.06, h, 0.12), frame, [x, y, z], [1, 1, 1], [0, ry, 0], 0, L.paint]);
      P.push([new T.BoxGeometry(w, 0.06, 0.12), frame, [x, y + 0.1, z], [1, 1, 1], [0, ry, 0], 0, L.paint]);
      const sx = Math.sin(ry), sz = Math.cos(ry);
      P.push([new T.BoxGeometry(w + 0.35, 0.1, 0.26), 0xe8e2d6, [x + sx * 0.1, y - h / 2 - 0.12, z + sz * 0.1], [1, 1, 1], [0, ry, 0], 0, L.stone]); // sill
      if (v === 1) for (const o of [-1, 1]) P.push([new T.BoxGeometry(0.32, h + 0.1, 0.06), 0x3d6f9e, [x + Math.cos(ry) * o * (w / 2 + 0.3), y, z - Math.sin(ry) * o * (w / 2 + 0.3)], [1, 1, 1], [0, ry, 0], 0, L.wood]); // shutters
    };
    for (const y of [-0.6, 1.25]) { win(-1.4, y, 2.53, 0); win(1.4, y, 2.53, 0); win(-1.2, y, -2.53, Math.PI); win(1.2, y, -2.53, Math.PI); win(2.53, y, 0, Math.PI / 2); win(-2.53, y, 0, -Math.PI / 2); }
    // the front door (middle of the front) with a step and a little canopy
    P.push([new T.BoxGeometry(1.25, 2.15, 0.1), frame, [0, -1.4, 2.53], [1, 1, 1], [0, 0, 0], 0, L.paint]);
    P.push([new T.BoxGeometry(1.0, 1.95, 0.14), [0x2e5b8a, 0x8a2e2e, 0x2e6a4a][v % 3], [0, -1.5, 2.54], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    P.push([new T.BoxGeometry(1.5, 0.18, 0.6), 0xcfc8bc, [0, -2.42, 2.75], [1, 1, 1], [0, 0, 0], 0, L.stone]);
    if (v === 2) P.push([hdRBox(1.8, 0.12, 0.8, 0.03), 0xf6f2ea, [0, -0.2, 2.9], [1, 1, 1], [0.15, 0, 0], 0, L.paint]);
    const g = lookGeo(P); g.translate(0, 2.5, 0); return g; // (base at y = 0, so the contact shadow sits at the ground)
  });
}
// roof: base at y = -1.2 (where the old cone's base sat), over a 5 x 5 house, with a chimney
function bhHouseRoofGeo(v) {
  return bhGeo('hroof' + v, () => {
    const L = S(), P = [];
    if (v === 0) { for (const g of bhGable(5.0, 5.0, 2.3, 0.22, 0.4)) P.push([g, 0xffffff, [0, -1.25, 0], [1, 1, 1], [0, 0, 0], 0, L.clay]); for (const x of [-2.5, 2.5]) P.push([bhGableEnd(5.0, 2.25, 0.12), 0xf2ede4, [x, -1.25, 0], [1, 1, 1], [0, 0, 0], 0, L.plaster]); }
    else if (v === 1) { for (const g of bhGable(5.0, 5.0, 2.3, 0.22, 0.4)) { g.rotateY(Math.PI / 2); P.push([g, 0xffffff, [0, -1.25, 0], [1, 1, 1], [0, 0, 0], 0, L.clay]); } for (const z of [-2.5, 2.5]) { const e = bhGableEnd(5.0, 2.25, 0.12); e.rotateY(Math.PI / 2); P.push([e, 0xf2ede4, [0, -1.25, z], [1, 1, 1], [0, 0, 0], 0, L.plaster]); } }
    else { const c = new T.ConeGeometry(3.95, 2.3, 4, 1); c.rotateY(Math.PI / 4); P.push([c, 0xffffff, [0, -0.1, 0], [1, 1, 1], [0, 0, 0], 0, L.clay]); }
    P.push([hdRBox(0.7, 1.9, 0.7, 0.05), 0xd8c8b8, [1.4, 0.2, -1.0], [1, 1, 1], [0, 0, 0], 0, L.stone]);       // chimney
    for (const x of [1.25, 1.55]) P.push([new T.CylinderGeometry(0.1, 0.12, 0.35, 6), 0xb5653f, [x, 1.3, -1.0], [1, 1, 1], [0, 0, 0], 0, L.clay]);
    P.push([new T.BoxGeometry(5.6, 0.12, 0.15), 0xf6f2ea, [0, -1.18, 2.72], [1, 1, 1], [0, 0, 0], 0, L.paint]);  // gutter
    const g = lookGeo(P); g.translate(0, 3, 0); return g; // (lifted clear of the contact shadow; the instance puts it back)
  });
}
// a list of houses [{x, y (ground), z, ry, tall, wall, roof}] → instanced bodies and roofs (3 variants)
function bhHouses(parent, list) {
  for (const h of list) {
    const v = Math.floor(Math.abs(Math.sin(h.x * 3.1 + h.z * 1.7)) * 3) % 3;
    bhPlace('hbody' + v, () => bhHouseBodyGeo(v), parent, [h.x, h.y - 0.3, h.z, h.ry, 1, h.tall / 5, 1], h.wall);
    bhPlace('hroof' + v, () => bhHouseRoofGeo(v), parent, [h.x, h.y + h.tall + 0.9 - 3, h.z, h.ry, 1], h.roof);
  }
}

// ---------- rocks, bushes, trees ----------
function bhRockGeo(v) { return bhGeo('rock' + v, () => lookGeo([[hdRock(2, 1.5, 1.8, 90 + v, 2, 0.2), 0xffffff, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, S().stone]])); }
function bhBushGeo(v) { return bhGeo('bush' + v, () => lookGeo([[hdBush(2.4, 1.6, 60 + v, 6), 0xffffff, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, S().leaf]])); }
function bhTreeGeo(v) {
  return bhGeo('tree' + v, () => {
    const r = lookRand('btree' + v), P = [], lean = (r() - 0.5) * 0.4;
    P.push([hdTube([[0, -0.2, 0], [lean * 0.3, 1.4, 0], [lean, 2.8, 0.1]], [0.42, 0.3, 0.22], 7), 0x7a5c40, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, S().wood]);
    for (let i = 0; i < 2; i++) { const a = r() * 6.28; P.push([hdTube([[lean * 0.6, 2.2, 0], [lean + Math.cos(a) * 1.1, 3.0, Math.sin(a) * 1.1]], [0.16, 0.08], 5), 0x7a5c40, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, S().wood]); }
    const crown = hdBush(4.6, 3.8, 70 + v, 7); P.push([crown, 0xffffff, [lean, 2.4, 0], [1, 1, 1], [0, 0, 0], 0, S().leaf]);
    return lookGeo(P);
  });
}
// (the kit's tree list: [x, h, z, scale, rotY, colour index])
function bhTrees(parent, tr, cols) { tr.forEach(([x, h, z, sc, ry, ci]) => bhPlace('tree' + (ci % 3), () => bhTreeGeo(ci % 3), parent, [x, h, z, ry, sc * 1.05], cols[ci])); }

// ---------- pier: plank decks, posts, a rail ----------
function bhPierPart(parent, x, y, z, yaw, posts, nx, nz) {
  const L = S(), P = [];
  for (let i = 0; i < 6; i++) P.push([hdRBox(0.78, 0.14, 4.1, 0.03), [0xc79a63, 0xbf9058, 0xcda46d][i % 3], [-2.1 + i * 0.84, 0, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  P.push([new T.BoxGeometry(5.1, 0.3, 0.25), 0x7a5a3e, [0, -0.25, -1.9], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  for (const sx of [-2.45, 2.45]) { P.push([new T.CylinderGeometry(0.07, 0.07, 1.1, 5), 0xf2efe8, [sx, 0.6, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]); P.push([new T.BoxGeometry(0.1, 0.1, 4.1), 0xf2efe8, [sx, 1.15, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]); }
  if (posts) for (const sx of [-2.3, 2.3]) P.push([new T.CylinderGeometry(0.24, 0.3, 6.4, 8), 0x5e4532, [sx, -3.2, 0], [1, 1, 1], [0, 0, 0], 0, L.wood]);
  const g = bhGeo('pier' + (posts ? 1 : 0), () => lookGeo(P));
  bhMesh(g, parent, x, y, z, yaw);
}

// a roof-jump mansion (29-b-beach-roofs.js), same box as before (W wide, hgt tall, L long, base 2 m under the
// ground) but modelled: plastered walls on a stone plinth, a cornice under the roof you drive on, a white floor
// line, and its glass bands split into panes by mullions. bands = local heights of the glass bands; ends: which
// end walls get glass (-1 = start, 1 = end) and at what height. Only looks: the roofs and ramps are unchanged.
function bhMansion(W, hgt, L, colour, bands, ends) {
  const LS = S(), P = [], white = 0xf6f2ea, glass = 0x2b4f6e;
  P.push([hdRBox(W, hgt, L, 0.18, 2), colour, [0, hgt / 2, 0], [1, 1, 1], [0, 0, 0], 0, LS.plaster]);
  P.push([new T.BoxGeometry(W + 0.24, 3, L + 0.24), 0x9a9286, [0, 1.5, 0], [1, 1, 1], [0, 0, 0], 0, LS.stone]);           // plinth
  P.push([new T.BoxGeometry(W + 0.8, 0.45, L + 0.8), white, [0, hgt - 0.28, 0], [1, 1, 1], [0, 0, 0], 0, LS.paint]);      // cornice
  P.push([new T.BoxGeometry(W + 0.5, 0.2, L + 0.5), white, [0, hgt - 0.65, 0], [1, 1, 1], [0, 0, 0], 0, LS.paint]);
  const BL = L * 0.8, nM = Math.max(2, Math.round(BL / 2.4));
  for (const y of bands) {
    if (y < 2.6 || y > hgt - 0.8) continue;
    P.push([new T.BoxGeometry(W + 0.3, 0.22, L + 0.3), white, [0, y - 1.15, 0], [1, 1, 1], [0, 0, 0], 0, LS.paint]);     // floor line
    for (const sd of [-1, 1]) {
      const x = sd * (W / 2 + 0.05);
      P.push([new T.BoxGeometry(0.2, 1.4, BL), glass, [x, y, 0], [1, 1, 1], [0, 0, 0], 0, LS.metal]);
      for (const dy of [-0.76, 0.76]) P.push([new T.BoxGeometry(0.32, 0.14, BL + 0.2), white, [x + sd * 0.04, y + dy, 0], [1, 1, 1], [0, 0, 0], 0, LS.paint]);
      for (let i = 0; i <= nM; i++) P.push([new T.BoxGeometry(0.3, 1.4, 0.16), white, [x + sd * 0.04, y, -BL / 2 + BL * i / nM], [1, 1, 1], [0, 0, 0], 0, LS.paint]);
    }
  }
  for (const [e, y] of ends) {
    if (y < 2.6 || y > hgt - 0.8) continue;
    const z = e * (L / 2 + 0.05), BW = W * 0.8, nW = Math.max(2, Math.round(BW / 2.4));
    P.push([new T.BoxGeometry(BW, 1.4, 0.2), glass, [0, y, z], [1, 1, 1], [0, 0, 0], 0, LS.metal]);
    for (const dy of [-0.76, 0.76]) P.push([new T.BoxGeometry(BW + 0.2, 0.14, 0.32), white, [0, y + dy, z + e * 0.04], [1, 1, 1], [0, 0, 0], 0, LS.paint]);
    for (let i = 0; i <= nW; i++) P.push([new T.BoxGeometry(0.16, 1.4, 0.3), white, [-BW / 2 + BW * i / nW, y, z + e * 0.04], [1, 1, 1], [0, 0, 0], 0, LS.paint]);
  }
  const g = bhLY(lookGeo(P)), ly = g.attributes.ly.array; for (let i = 0; i < ly.length; i++) ly[i] -= 2; // the ground is 2 m up
  const m = new T.Mesh(g, BH.mat); m.castShadow = m.receiveShadow = true; return m;
}

// the weapon hideout on the beach (18-weapons.js HIDEOUT_PROPS.beach): a modelled plank shanty with a
// corrugated tin lean-to roof, a door and a surfboard, same size as before; draws the same one rnd() as before
const bhBaseShanty = HIDEOUT_PROPS.beach;
function bhShantyGeo() {
  return bhGeo('shanty', () => {
    const L = S(), P = [], dark = 0x6d4c41;
    for (let x = -1.45; x <= 1.46; x += 0.32) P.push([new T.BoxGeometry(0.3, 2.2 + (x + 1.6) * 0.1, 0.06), dark, [x, 1.1, 1.3], [1, 1, 1], [0, 0, 0], 0, L.wood]); // front planks
    P.push([new T.BoxGeometry(0.95, 1.6, 0.08), 0x4e342e, [0.3, 0.82, 1.36], [1, 1, 1], [0, 0, 0], 0, L.wood]);           // door
    P.push([new T.BoxGeometry(3.3, 0.12, 0.1), dark, [0, 0.45, 1.36], [1, 1, 1], [0, 0, 0], 0, L.wood]);                // rails
    P.push([new T.BoxGeometry(3.3, 0.12, 0.1), dark, [0, 1.85, 1.36], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    // corrugated tin roof: sloping lean-to, ribs across it
    const roof = new T.BoxGeometry(3.9, 0.06, 3.3); P.push([roof, 0x9aa6ab, [0, 2.5, 0], [1, 1, 1], [0.18, 0, 0], 0, L.metal]);
    for (let x = -1.8; x <= 1.81; x += 0.3) P.push([new T.CylinderGeometry(0.05, 0.05, 3.3, 5), 0xa9b4b8, [x, 2.55, 0], [1, 1, 1], [Math.PI / 2 + 0.18, 0, 0], 0, L.metal]);
    for (const [x, z] of [[-1.6, 1.3], [1.6, 1.3], [-1.6, -1.3], [1.6, -1.3]]) P.push([new T.BoxGeometry(0.18, 2.4, 0.18), dark, [x, 1.2, z], [1, 1, 1], [0, 0, 0], 0, L.wood]);
    P.push([new T.CapsuleGeometry(0.28, 1.8, 4, 10), 0xffd54f, [1.85, 1.1, 0.6], [1, 1, 0.25], [0, 0, -0.25], 0, L.paint]);   // surfboard
    P.push([new T.BoxGeometry(0.05, 2.0, 0.02), 0xe53935, [1.86, 1.12, 0.68], [1, 1, 1], [0, 0, -0.25], 0, L.paint]);
    return lookGeo(P);
  });
}
HIDEOUT_PROPS.beach = function (rnd) {
  if (!(BEACH.builtHD && BH.mat)) return bhBaseShanty(rnd);
  const c = [0xff8a80, 0x80deea, 0xfff59d, 0xa5d6a7][Math.floor(rnd() * 4)];
  const g = new T.Group();
  const wallM = bhMatHD(); wallM.color.setHex(c); // its own colour (the smash debris takes the walls' colour)
  const walls = new T.Mesh(bhGeo('shantyWalls', () => lookGeo([[hdRBox(3.2, 2.2, 2.6, 0.04), 0xffffff, [0, 1.1, 0], [1, 1, 1], [0, 0, 0], 0, S().wood]])), wallM);
  const rest = new T.Mesh(bhShantyGeo(), BH.mat);
  for (const m of [walls, rest]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
};

window.__beachHDReady = true;
// a beach built with the detailed props on (or off) is rebuilt at the next match start if Low graphics was switched since
for (const t of TRACKS) if (t.theme === 'beach') t.stale = () => !!BEACH.builtHD !== !!beachHDOn();
window.__beachLook = { BH, on: () => beachHDOn() };
