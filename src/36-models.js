// ---------- Real 3D models (Quentin 12-19: "the objects in the game are at least modelled better") ----------
// Properly modelled, textured props (glb files in docs/models/, next to the page, like the music), loaded in
// the background: a race never waits for one. Until a model arrives (or with TUNING.models.on = 0) the
// game shows its own built-in stand-ins, so offline and on a slow line nothing is missing.
// The models are game-light copies of free CC0 scans from Poly Haven (polyhaven.com) plus pieces modelled
// in Blender (the market stall); the full-detail versions stay outside the repo for Blender stills.
//   modelLoad(path)       -> Promise of a prepared scene (shared, never added itself), or null if it failed
//   modelPlace(holder, path, list) clones it into holder once loaded; list items {p:[x,y,z], ry, s}
//   First use: a desert market corner on Test Hill's Long straight, to judge the method before the tracks.
TUNING.models = { on: 1, testCorner: 1, testScale: 1.5 };
TUNING_RANGES.models = {
  on: [0, 1, 1, '3D models (0 = old stand-ins)'],
  testScale: [0.5, 3, 0.1, 'Test Hill market size'],
};
const MODELS = { base: 'models/', cache: new Map(), loaded: 0, failed: 0, loader: null, sets: [] };

function modelPrep(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      // leaves and cloth need both faces; everything else only the outside (half the work)
      m.side = /awning|leaves|twigs|bush|valance/i.test(m.name) || /awning|valance/i.test(o.name) ? T.DoubleSide : T.FrontSide;
      if (m.transparent && m.map) { m.transparent = false; m.alphaTest = 0.5; m.depthWrite = true; } // cut-out leaves, no sorting
      if (m.map) m.map.anisotropy = 4;
    }
  });
  return root;
}
function modelLoad(path) {
  if (MODELS.cache.has(path)) return MODELS.cache.get(path);
  if (!MODELS.loader && T.GLTFLoader) MODELS.loader = new T.GLTFLoader();
  const pr = !MODELS.loader ? Promise.resolve(null) : MODELS.loader.loadAsync(MODELS.base + path)
    .then(g => { MODELS.loaded++; return modelPrep(g.scene); })
    .catch(e => { MODELS.failed++; console.warn('model ' + path + ' did not load', e && e.message); return null; });
  MODELS.cache.set(path, pr);
  return pr;
}
function modelInScene(o) { while (o.parent) o = o.parent; return o === scene; }
function modelPlace(holder, path, list) {
  return modelLoad(path).then(src => {
    if (!src || !modelInScene(holder)) return 0; // the track was rebuilt while it loaded
    for (const it of list) {
      const m = src.clone(true);
      m.position.set(it.p[0], it.p[1] || 0, it.p[2]); m.rotation.y = it.ry || 0; m.scale.setScalar(it.s || 1);
      holder.add(m);
    }
    holder.updateMatrixWorld(true);
    return list.length;
  });
}
// A set = real models in one group, the built-in stand-ins in another; modelsTick shows one or the other.
function modelSet(parent, pieces, fallback) {
  const real = new T.Group(), stand = fallback || new T.Group();
  real.visible = false; parent.add(real); parent.add(stand);
  const set = { real, stand, want: pieces.length, done: 0, ready: false };
  Promise.all(pieces.map(([path, list]) => modelPlace(real, path, list).then(n => { if (n) set.done++; })))
    .then(() => { set.ready = set.done === set.want; });
  MODELS.sets.push(set);
  return set;
}
function modelsTick() {
  const on = !!TUNING.models.on;
  for (const s of MODELS.sets) { const show = on && s.ready; s.real.visible = show; s.stand.visible = !show; }
}

// ---------- Test Hill: a desert market corner beside the Long straight ----------
// Local frame: x along the road, z away from it (the yard is 22.5 m long, 11 m deep), y up. Metres, then
// scaled by TUNING.models.testScale (cars are 4.4 m long, so real-size pots would be specks from the chase cam).
const MARKET = [
  ['test/market_yard.glb', [{ p: [0, 0, 0], s: 0.75 }]],
  ['test/market_stall.glb', [{ p: [0, 0, 4.5], ry: Math.PI }]],
  ['test/crate.glb', [{ p: [3.6, 0, 4.0], ry: 0.3 }, { p: [3.8, 0.46, 4.1], ry: 0.15 }, { p: [-6.5, 0, 5.5], ry: 1.2 }]],
  ['test/barrel.glb', [{ p: [4.9, 0, 5.4], ry: 0.4 }, { p: [5.5, 0, 4.3], ry: 2 }, { p: [-7.3, 0, 6.5], ry: 1 }]],
  ['test/clay_pot.glb', [{ p: [-3.2, 0, 3.2], ry: 0, s: 2.2 }, { p: [-4.0, 0, 3.9], ry: 1, s: 1.8 }, { p: [2.6, 0, 2.4], ry: 2, s: 1.5 }]],
  ['test/boulder.glb', [{ p: [-8.5, -0.2, 8.0], ry: 0.7, s: 1.6 }, { p: [8.8, -0.3, 8.4], ry: 2.4, s: 2.0 }]],
  ['test/quiver_tree.glb', [{ p: [-5.6, 0, 8.4], ry: 0.4, s: 3.0 }, { p: [6.5, 0, 7.4], ry: 2.0, s: 2.4 }]],
  ['test/bush.glb', [{ p: [-2, 0, 9], ry: 1 }, { p: [2.8, 0, 9.2], ry: 4, s: 1.3 }, { p: [9.6, 0, 4.4], ry: 2.2, s: 1.2 }, { p: [-9.6, 0, 3.8], ry: 5.1, s: 1.4 }]],
];
// the built-in stand-ins: the same layout in plain shapes (what the game had to offer before)
function marketStandIns() {
  const g = new T.Group(), B = T.BoxGeometry, C = T.CylinderGeometry;
  const geo = lookGeo([
    [new B(22.5, 0.1, 11.25), 0xd9b77e, [0, -0.05, 5.6]],
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [new B(2.3, 0.75, 0.5), 0xc9a978, [-8.4 + i * 2.4, 0.37, 9.9]]),
    ...[[-1.8, 3.4], [1.8, 3.4], [-1.8, 5.6], [1.8, 5.6]].map(([x, z]) => [new C(0.06, 0.06, 2.3, 6), 0x7a5a3a, [x, 1.15, z]]),
    [new B(3.8, 0.08, 2.4), 0xc0392b, [0, 2.35, 4.5]], [new B(3.2, 0.06, 1.0), 0x8d6e4c, [0, 0.86, 4.3]],
    [new B(1.0, 0.46, 0.5), 0x9c7a50, [3.6, 0.23, 4.0]], [new C(0.4, 0.4, 0.9, 8), 0x8a5a33, [4.9, 0.45, 5.4]],
    [new C(0.35, 0.25, 0.6, 8), 0xb5653d, [-3.2, 0.3, 3.2]], [new B(2.5, 1.4, 2), 0x9a8a78, [-8.5, 0.6, 8.0]],
    [new C(0.3, 0.4, 3.5, 6), 0x9c8b6e, [-5.6, 1.75, 8.4]], [new T.ConeGeometry(1.4, 1.6, 6), 0x5f7a3a, [-5.6, 4.0, 8.4]],
  ]);
  g.add(new T.Mesh(geo, lookMat()));
  return g;
}
const _modelsTestKit = KITS.test;
KITS.test = function (def) {
  _modelsTestKit(def);
  MODELS.sets = MODELS.sets.filter(s => modelInScene(s.real));
  if (!TUNING.models.testCorner) return;
  // 120 m down the Long straight, on the outside of the lap (away from the middle of the loop)
  const k = Math.round(120 / SPACING) % N;
  let cx = 0, cz = 0; for (let i = 0; i < N; i++) { cx += P[i].x / N; cz += P[i].z / N; }
  const out = Math.sign(NRM[k].x * (P[k].x - cx) + NRM[k].z * (P[k].z - cz)) || 1;
  const o = trackPoint(k, out * (ROAD_W + SH[k] - 1));
  const zA = new T.Vector3(NRM[k].x * out, 0, NRM[k].z * out), yA = new T.Vector3(0, 1, 0), xA = new T.Vector3().crossVectors(yA, zA);
  const holder = new T.Group();
  holder.matrixAutoUpdate = false;
  holder.matrix.makeBasis(xA, yA, zA).scale(new T.Vector3().setScalar(TUNING.models.testScale)).setPosition(o.x, P[k].y - 0.02, o.z);
  addTo(holder);
  const set = modelSet(holder, MARKET, marketStandIns());
  set.at = { k, frac: k / N, x: o.x, z: o.z, out, nx: NRM[k].x * out, nz: NRM[k].z * out, tx: TAN[k].x, tz: TAN[k].z };
  const prev = themeTick;
  themeTick = (dt, t) => { if (prev) prev(dt, t); modelsTick(); };
  modelsTick();
};
// Test Hill may already be built (first build happens before this file runs)
if (curTrack && curTrack.theme === 'test') buildTrack(curTrack.id);
window.__models = { MODELS, modelLoad, modelsTick, tuning: TUNING.models };
