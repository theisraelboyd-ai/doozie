// ---------- Track ----------
// Builds the road, verges, kerbs and edges from a track definition (03-a-tracks-data.js),
// then hands the scenery to the theme kit. buildTrack() can be called again to switch tracks.
let ROAD_W = 8;             // half width of tarmac (a track can ask for another: def.roadW, e.g. Thistlebridge's 26 m lane)
const SHOULDER = 6;         // normal verge width
let N = 900;                // samples along the centre line (a track can ask for more: def.samples)
const P = [], TAN = [], NRM = [], SH = [], MUD = [], NARROW = [];
// Hills: P[k].y is the road height at sample k (0 everywhere on a flat track).
//   HGT[k]   same height, as a plain number
//   GRADE[k] rise per metre along the lap (+ = uphill when driving forwards, 0.3 = 30%)
//   groundY(k) / groundYAt(x, z, k): road height at a sample / at any point near sample k
const HGT = [], GRADE = [];
let SPACING = 1, curTrack = null, trackGroup = null;
let waterNormal = null, bobbers = [], themeTick = null;
const boxGeo = new T.BoxGeometry(1, 1, 1);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function smooth01(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
function zoneAmount(def, f, type) {
  let a = 0;
  for (const z of def.zones || []) if (z.type === type) a = Math.max(a, smooth01((f - z.from) / 0.02) * smooth01((z.to - f) / 0.02));
  return a;
}
function addTo(obj) { trackGroup.add(obj); return obj; }
function box(x, y, z, sx, sy, sz, color, ry = 0, opts = {}) {
  const m = new T.Mesh(boxGeo, new T.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));
  m.castShadow = m.receiveShadow = true;
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.y = ry; return addTo(m);
}
function minTrackDist(x, z) {
  let best = 1e9;
  for (let i = 0; i < N; i += 6) { const dx = x - P[i].x, dz = z - P[i].z; const d = dx * dx + dz * dz; if (d < best) best = d; }
  return Math.sqrt(best);
}
// (withUV: also carry metres across and along, for a surface painted in the shader)
function ribbon(inner, outer, y, colorFn, withUV) {
  const pos = [], col = [], idx = [], uv = [];
  for (let i = 0; i <= N; i++) {
    const k = i % N, p = P[k], n = NRM[k];
    const a = inner(k), b = outer(k);
    pos.push(p.x + n.x * a, p.y + y, p.z + n.z * a, p.x + n.x * b, p.y + y, p.z + n.z * b);
    if (withUV) uv.push(a, i * SPACING, b, i * SPACING);
    const c = colorFn(k, i);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  if (withUV) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.82, metalness: 0 }));
  m.receiveShadow = true;
  return addTo(m);
}
// give each step along a strip its own flat colour (stripes with hard edges, not a blur from one colour to the next)
function crispStrip(m) {
  if (!m.geometry.index) return m;
  const g = m.geometry.toNonIndexed(), c = g.attributes.color; // (two triangles per step, the first one starts at the step)
  for (let i = 0; i + 5 < c.count; i += 6) for (let j = 1; j < 6; j++) c.setXYZ(i + j, c.getX(i), c.getY(i), c.getZ(i));
  m.geometry.dispose(); m.geometry = g; return m;
}
function skirts(depth, color) {
  const mat = new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 1 });
  for (const sgn of [-1, 1]) {
    const pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = P[k], n = NRM[k], w = sgn * (ROAD_W + SH[k]);
      pos.push(p.x + n.x * w, p.y, p.z + n.z * w, p.x + n.x * w, p.y - depth, p.z + n.z * w);
      if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    addTo(new T.Mesh(g, mat));
  }
}
function startLine() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 16;
  const cx = cv.getContext('2d');
  for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { cx.fillStyle = (x + y) % 2 ? '#111' : '#fff'; cx.fillRect(x * 4, y * 4, 4, 4); }
  const tex = new T.CanvasTexture(cv); tex.magFilter = T.NearestFilter;
  const m = new T.Mesh(new T.PlaneGeometry(ROAD_W * 2, 4), new T.MeshBasicMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = Math.atan2(TAN[0].x, TAN[0].z); // the chequers run across the road (Quentin, 12-18)
  m.position.set(P[0].x, P[0].y + 0.07, P[0].z);
  addTo(m);
}
function signTexture(lines, bg = '#f9a825', fg = '#1b1b1b') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, 256, 160); c.strokeStyle = fg; c.lineWidth = 10; c.strokeRect(8, 8, 240, 144);
  c.fillStyle = fg; c.textAlign = 'center'; c.font = 'bold 34px Arial Black, Arial';
  lines.forEach((l, k) => c.fillText(l, 128, 62 + k * 44));
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}

function buildTrack(id) {
  const def = TRACKS.find(t => t.id === id) || TRACKS[0];
  if (trackGroup) {
    scene.remove(trackGroup);
    trackGroup.traverse(o => { if (o.geometry && o.geometry !== boxGeo) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  }
  trackGroup = new T.Group(); scene.add(trackGroup);
  curTrack = def; waterNormal = null; bobbers = []; themeTick = null; trackGroundHook = null; seed = 7;
  P.length = TAN.length = NRM.length = SH.length = MUD.length = NARROW.length = HGT.length = GRADE.length = 0;
  N = def.samples || 900; ROAD_W = def.roadW || 8;
  if (def.path || def.expand) {
    // turtle path (or a track's own layout builder): resample the dense centre line evenly by distance along the ground
    const ex = def.expand ? def.expand(def) : expandPath(def.path), pts = ex.pts, L = ex.length;
    def.zones = ex.zones; def.sections = ex.sections; def.length = L;
    let j = 0;
    for (let i = 0; i < N; i++) {
      const d = i / N * L;
      while (j < pts.length - 1 && pts[j + 1][3] < d) j++;
      const a = pts[j], b = pts[(j + 1) % pts.length], bd = j + 1 < pts.length ? b[3] : L, u = (d - a[3]) / Math.max(1e-6, bd - a[3]);
      P.push(new T.Vector3(a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u, a[1] + (b[1] - a[1]) * u));
    }
    SPACING = L / N;
    // a track can set its own road heights from the finished layout (Starport Loop rides the curve of a ring)
    if (def.height) def.height(P, L);
  } else {
    // [x, z] or [x, z, height] points through a smooth closed curve
    const curve = new T.CatmullRomCurve3(def.points.map(p => new T.Vector3(p[0], p[2] || 0, p[1])), true, 'centripetal');
    for (let i = 0; i < N; i++) P.push(curve.getPointAt(i / N));
    SPACING = curve.getLength() / N;
  }
  for (let i = 0; i < N; i++) {
    const t = i / N, a = P[(i + N - 1) % N], b = P[(i + 1) % N];
    const tg = new T.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
    TAN.push(tg); NRM.push(new T.Vector3(-tg.z, 0, tg.x)); // left-hand side normal
    HGT.push(P[i].y); GRADE.push((b.y - a.y) / Math.max(1e-6, Math.hypot(b.x - a.x, b.z - a.z)));
    NARROW.push(zoneAmount(def, t, 'narrow')); MUD.push(zoneAmount(def, t, 'mud'));
    SH.push(SHOULDER - NARROW[i] * 5.2);
  }
  const kit = KITS[def.theme] || KITS.harbour;
  kit(def);
  startLine();
  mergeStatic(trackGroup);
  if (typeof applyGfx === 'function' && typeof composer !== 'undefined' && composer) applyGfx();
}

// ---------- Merge still scenery ----------
// Hundreds of separate boxes, trunks and stones cost one draw call each. Once a track is built,
// meshes that never move are baked together by look (same colour, finish, shadows) and by area
// (so off-screen chunks are still skipped). Mark anything that animates with userData.dynamic
// (on the mesh or a parent group) and any material that animates with material.userData.keep.
const MERGE_CELL = 70;
function matKey(m) {
  if (m.userData.keep || m.map || m.normalMap || m.emissiveMap || m.type !== 'MeshStandardMaterial') return m.uuid;
  return [m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.flatShading, m.vertexColors, m.side, m.fog].join('|');
}
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const groups = new Map(), victims = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.transparent) return;
    for (let a = o; a && a !== root; a = a.parent) if (a.userData.dynamic) return;
    const g = o.geometry; if (!g.attributes.position || g.morphAttributes.position) return;
    const attrs = Object.keys(g.attributes).sort().join(',');
    g.computeBoundingSphere();
    const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
    const key = [matKey(o.material), attrs, o.castShadow, o.receiveShadow, Math.floor(c.x / MERGE_CELL), Math.floor(c.z / MERGE_CELL)].join('#');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), mtx = new T.Matrix4();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map(o => { let g = o.geometry.clone(); g = g.index ? g.toNonIndexed() : g; return g.applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld)); });
    const names = Object.keys(parts[0].attributes), total = parts.reduce((n, g) => n + g.attributes.position.count, 0);
    const merged = new T.BufferGeometry();
    for (const name of names) {
      const size = parts[0].attributes[name].itemSize, arr = new Float32Array(total * size);
      let off = 0; for (const g of parts) { arr.set(g.attributes[name].array, off); off += g.attributes[name].array.length; }
      merged.setAttribute(name, new T.BufferAttribute(arr, size));
    }
    merged.computeBoundingSphere(); merged.computeBoundingBox();
    parts.forEach(g => g.dispose());
    const m = new T.Mesh(merged, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    root.add(m);
    for (const o of list) victims.push(o);
  }
  for (const o of victims) {
    o.parent.remove(o);
    if (o.geometry !== boxGeo) o.geometry.dispose();
  }
  // Big instanced batches (trees, bushes, gravestones) are split into chunks by area so the ones
  // behind the camera are skipped instead of the whole forest being drawn every frame.
  const big = [];
  root.traverse(o => { if (o.isInstancedMesh && o.count > 120 && !o.userData.dynamic) big.push(o); });
  const m4 = new T.Matrix4(), pos = new T.Vector3(), col = new T.Color();
  for (const im of big) {
    const cells = new Map();
    for (let k = 0; k < im.count; k++) {
      im.getMatrixAt(k, m4); pos.setFromMatrixPosition(m4);
      const key = Math.floor(pos.x / MERGE_CELL) + ',' + Math.floor(pos.z / MERGE_CELL);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(k);
    }
    for (const ids of cells.values()) {
      const c = new T.InstancedMesh(im.geometry, im.material, ids.length);
      ids.forEach((k, n) => { im.getMatrixAt(k, m4); c.setMatrixAt(n, m4); if (im.instanceColor) { im.getColorAt(k, col); c.setColorAt(n, col); } });
      c.castShadow = im.castShadow; c.receiveShadow = im.receiveShadow; c.computeBoundingSphere();
      im.parent.add(c);
    }
    im.parent.remove(im);
  }
  return victims.length;
}

// a tiling ripple normal map for water (animated by animateWorld through the global waterNormal)
function makeWaterNormal(repeat) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const cx = cv.getContext('2d'), img = cx.createImageData(S, S), TAU = Math.PI * 2;
  const waves = [[3, 1, 0.0, 1], [1, 4, 1.3, 0.8], [5, -2, 2.1, 0.5], [-2, 6, 0.7, 0.4], [7, 3, 4.0, 0.3]];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let dx = 0, dy = 0;
    for (const [a, b, ph, amp] of waves) { const c = Math.cos(TAU * (a * x + b * y) / S + ph) * amp; dx += c * a; dy += c * b; }
    const nx = -dx * 0.06, ny = -dy * 0.06, l = Math.hypot(nx, ny, 1), k = (y * S + x) * 4;
    img.data[k] = (nx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); t.colorSpace = T.NoColorSpace;
  return t;
}

// ---------- Theme kits ----------
const KITS = {};

// Harbour: the plain docks kit. No race track uses it any more; the Feel Lab and the driving test
// straights do, and it is the fallback for a theme with no kit.
KITS.harbour = function (def) {
  curTrack.fallText = 'went for a swim';
  curTrack.sky = { fancy: 0xbfdcf0, simple: 0x9fd3f0, fogNear: 180, fogFar: 420 };
  const cGrass = new T.Color(0x6abf4b), cPier = new T.Color(0xb08a5a), cRoad = new T.Color(0x45484f);
  const cRed = new T.Color(0xd32f2f), cWhite = new T.Color(0xf5f5f5), cMud = new T.Color(0x5d4630);
  ribbon(k => -(ROAD_W + SH[k]), k => ROAD_W + SH[k], 0, k => cGrass.clone().lerp(cPier, NARROW[k]));
  ribbon(k => -ROAD_W, k => ROAD_W, 0.03, k => cRoad.clone().lerp(cMud, MUD[k]));
  ribbon(k => ROAD_W - 0.9, k => ROAD_W, 0.06, (k, i) => ((i >> 2) % 2 ? cRed : cWhite));
  ribbon(k => -ROAD_W, k => -ROAD_W + 0.9, 0.06, (k, i) => ((i >> 2) % 2 ? cRed : cWhite));
  ribbon(k => -0.25, k => 0.25, 0.05, (k, i) => ((i >> 3) % 2 ? cRoad : cWhite));
  skirts(4, 0x6b5a45);
  // water with a moving ripple normal map
  waterNormal = makeWaterNormal(60);
  const water = new T.Mesh(new T.PlaneGeometry(1400, 1400, 1, 1), new T.MeshStandardMaterial({ color: 0x1b6aa0, roughness: 0.08, metalness: 0.05, normalMap: waterNormal, normalScale: new T.Vector2(0.5, 0.5) }));
  water.receiveShadow = true; water.rotation.x = -Math.PI / 2; water.position.y = -1.4; addTo(water);
  // containers, cranes and boats, kept clear of the track
  const containerCols = [0xc62828, 0x1565c0, 0x2e7d32, 0xef6c00, 0x6a1b9a, 0x00838f];
  for (let n = 0; n < 60; n++) {
    const x = -260 + rnd() * 560, z = -140 + rnd() * 450;
    if (minTrackDist(x, z) < 34) continue;
    const r = rnd();
    if (r < 0.55) {
      const ry = rnd() * Math.PI;
      box(x, -0.7, z, 16, 1.6, 16, 0x8d8d8d, ry);
      const h = 1 + Math.floor(rnd() * 3);
      for (let s = 0; s < h; s++) box(x, 1.4 + s * 2.6, z, 5, 2.6, 12, containerCols[Math.floor(rnd() * 6)], ry + (s % 2) * 0.05);
    } else if (r < 0.75) {
      const c = 0xf9a825;
      box(x, -0.7, z, 12, 1.6, 12, 0x8d8d8d);
      box(x - 3, 10, z, 1, 20, 1, c); box(x + 3, 10, z, 1, 20, 1, c);
      box(x, 20.5, z + 6, 1.4, 1.4, 26, c);
    } else {
      const b = box(x, -0.9, z, 4, 1.4, 10, rnd() < 0.5 ? 0xffffff : 0xd84315, rnd() * Math.PI);
      b.userData.dynamic = true; bobbers.push({ m: b, ph: rnd() * 6, y: -0.9 });
    }
  }
  for (let i = 0; i < N; i += 14) if (NARROW[i] > 0.9) for (const s of [-1, 1]) {
    const w = s * (ROAD_W + SH[i] - 0.3);
    box(P[i].x + NRM[i].x * w, 0.4, P[i].z + NRM[i].z * w, 0.5, 0.8, 0.5, 0x333333);
  }
  for (let i = 20; i < N; i += 45) {
    if (NARROW[i] > 0.1) continue;
    const w = ROAD_W + SH[i] - 1.5;
    box(P[i].x + NRM[i].x * w, 3, P[i].z + NRM[i].z * w, 0.3, 6, 0.3, 0x555555);
    box(P[i].x + NRM[i].x * (w - 0.8), 6, P[i].z + NRM[i].z * (w - 0.8), 1.8, 0.3, 0.6, 0xfff59d, 0, { emissive: 0xffe082, emissiveIntensity: 2.5 });
  }
};

// nearest road sample to (x, z), checking every third sample (2D: ignores height)
function nearestOnTrack(x, z) {
  let best = 1e9, bi = 0;
  for (let i = 0; i < N; i += 3) { const dx = x - P[i].x, dz = z - P[i].z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  return { d: Math.sqrt(best), i: bi };
}
// a soft round blob texture (fog banks, smoke, glows)
function softTexture(r, g, b) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.55, `rgba(${r},${g},${b},.45)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(cv);
}
// a point beside the road: lat metres to the left of sample i, y metres above the road surface
function trackPoint(i, lat, y = 0) { const k = ((i % N) + N) % N; return new T.Vector3(P[k].x + NRM[k].x * lat, P[k].y + y, P[k].z + NRM[k].z * lat); }
function groundY(i) { return HGT[((Math.round(i) % N) + N) % N] || 0; }
// road height at (x, z), blending between sample k and its neighbour along the road
// trackGroundHook(x, z, k): a track event can hand back the ground height off the road (e.g. the
// seabed on Tsunami Beach while the sea is out), or null for the normal road height.
let trackGroundHook = null;
function groundYAt(x, z, k) {
  k = ((Math.round(k) % N) + N) % N;
  if (trackGroundHook) { const g = trackGroundHook(x, z, k); if (g !== null) return g; }
  const p = P[k], t = TAN[k], along = (x - p.x) * t.x + (z - p.z) * t.z;
  const q = P[(k + (along >= 0 ? 1 : N - 1)) % N], u = Math.min(1, Math.abs(along) / Math.max(1e-6, SPACING));
  return p.y + (q.y - p.y) * u;
}

