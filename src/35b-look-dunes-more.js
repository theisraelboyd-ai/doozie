// ---------- Sunfall Dunes, detail pass 3 (Quentin 12-21: "a full detailed pass", backgrounds and set design) ----------
// Runs after 35-look-dunes.js has dressed the desert. Like that pass, nothing here touches a road, a height a car
// drives on, a bank or anything a car can hit: it is all scenery, instanced so it costs a few dozen draw calls.
//   - A sea of real sculpted dunes past the roads: crescent dunes with a soft windward back, a sharp crest and a
//     steep slip face, sized so they never stand between the chase camera and the road.
//   - Three rows of dune ridges ringing the far desert, so the ground no longer ends in a flat line under the sky.
//   - Set pieces: a toppled colossal pharaoh's head half sunk in the sand, an old trading ship stranded in a dune,
//     a ruined aqueduct marching across the desert, and a domed desert city with minarets on a far plateau
//     (its windows light up at night).
//   - Flat-topped acacia trees, wind-carved mushroom rocks and sandstone outcrops further out.
//   - Life: two camel caravans plodding across the far sand, dust devils wandering the open desert.
//   - The pyramid's step faces become cut stone blocks (worked out from where each pixel is, so blocks are the
//     right size on every face instead of one stretched picture), weathered, sand in the joints of the treads.
//   - Sand drifts creep in over the road edges and, now and then, right across the road.
TUNING.dunesMore = {
  on: true,          // this detail pass at all (off = the desert as it was at B206)
  duneSea: 220,      // how many sculpted dunes to try to fit round the track
  acacias: 140,      // acacia trees
  rocks: 70,         // mushroom rocks and outcrops
  devils: 3,         // dust devils
  caravanSpeed: 1.4, // how fast the caravans walk, m/s
  roadDrift: 1,      // how much sand drifts over the road edges (0 = clean road)
};
TUNING_RANGES.dunesMore = {
  roadDrift: [0, 1.5, 0.05, 'Sand on the road edges'],
  caravanSpeed: [0, 4, 0.1, 'Caravan walking speed'],
};
const DMORE = { devils: [], caravans: [], roadMats: [], built: false };
const dmoreBaseKit = KITS.dunes;
KITS.dunes = function (def) {
  dmoreBaseKit(def);
  DMORE.built = false;
  if (!TUNING.dunesMore.on) return;
  try { dmoreDress(); } catch (e) { console.warn('dunes detail pass 3:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); dmoreTick(dt, t); };
};

function dmoreTick(dt, t) {
  if (!DMORE.built || !curTrack || curTrack.id !== 'dunes') return;
  const D = DUNES, gH = D.gH, M = DMORE, o3 = M.o3;
  for (const u of M.roadMats) u.value = TUNING.dunesMore.roadDrift;
  // caravans: walk the path one way, turn round at the end, walk back
  for (const c of M.caravans) {
    c.s += dt * TUNING.dunesMore.caravanSpeed * c.dir;
    if (c.s > c.len) { c.s = c.len; c.dir = -1; } else if (c.s < c.gap * (c.n + 1)) { c.s = c.gap * (c.n + 1); c.dir = 1; }
    for (let i = 0; i <= c.n; i++) {
      const s = c.s - c.dir * i * c.gap, p = dmoreAlong(c.path, s), q = dmoreAlong(c.path, s + c.dir * 2);
      const ry = Math.atan2(q.x - p.x, q.z - p.z), bob = Math.sin(t * 2.4 + i * 1.3);
      o3.position.set(p.x, gH(p.x, p.z) - 0.15 + Math.abs(bob) * 0.12, p.z); o3.rotation.set(bob * 0.025, ry, bob * 0.03, 'YXZ'); o3.updateMatrix();
      (i === 0 ? c.lead : c.camels).setMatrixAt(i === 0 ? 0 : i - 1, o3.matrix);
    }
    c.lead.instanceMatrix.needsUpdate = true; c.camels.instanceMatrix.needsUpdate = true;
  }
  // dust devils: a spinning funnel of sand wandering over the open desert, growing, then dying away
  for (const d of M.devils) {
    d.life += dt;
    if (d.life > d.span) dmoreDevilRespawn(d);
    d.x += d.vx * dt; d.z += d.vz * dt;
    const k = Math.min(1, d.life / 4, (d.span - d.life) / 4), p = d.pts.geometry.attributes.position, n = p.count, y0 = gH(d.x, d.z);
    d.pts.material.opacity = 0.5 * Math.max(0, k);
    for (let i = 0; i < n; i++) {
      const f = d.f[i], h = ((f * 7.31 + t * (0.18 + f * 0.1)) % 1), y = h * d.h * (0.4 + 0.6 * k), r = (0.7 + h * h * d.w) * (0.75 + 0.25 * Math.sin(f * 40));
      const a = f * 97 + t * (2.6 - h * 1.2), lean = h * h * 4;
      p.setXYZ(i, d.x + Math.cos(a) * r + lean * d.vx * 0.6, y0 + y, d.z + Math.sin(a) * r + lean * d.vz * 0.6);
    }
    p.needsUpdate = true;
  }
}
function dmoreAlong(path, s) { // a point s metres along a polyline [{x, z, s}]
  let i = 0; while (i < path.length - 2 && path[i + 1].s < s) i++;
  const a = path[i], b = path[i + 1], f = Math.max(0, Math.min(1, (s - a.s) / Math.max(1e-6, b.s - a.s)));
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
}
function dmoreDevilRespawn(d) {
  const L = LOOK_DUNES, M = DMORE, r = M.rnd;
  for (let tries = 0; tries < 60; tries++) {
    const k = Math.floor(r() * N), sd = r() < 0.5 ? -1 : 1, e = sd * (60 + r() * 160), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e;
    if (!L.free(x, z, 30, 10)) continue;
    const a = r() * 6.28, v = 1.5 + r() * 2.5; d.x = x; d.z = z; d.vx = Math.cos(a) * v; d.vz = Math.sin(a) * v; break;
  }
  d.life = 0; d.span = 18 + r() * 22; d.h = 22 + r() * 26; d.w = 5 + r() * 6;
}

function dmoreDress() {
  const D = DUNES, L = LOOK_DUNES, M = DMORE, G = L.G, gH = D.gH, rnd = lookRand('dunes-more'), lookGeoD = L.lookGeo;
  if (!G || !L.free) return;
  M.rnd = rnd; M.o3 = new T.Object3D(); M.devils = []; M.caravans = []; M.roadMats = []; M.drifts = 0;
  // (Low graphics hides all of it, as on the weakest machines the desert was already enough: the new materials stay)
  const root = new T.Group(); root.name = 'dunesMore'; root.userData.detail = true; trackGroup.add(root);
  const detail = new T.Group(); detail.userData.detail = true; trackGroup.add(detail);
  const S_ = LOOK_SURF, I3 = [1, 1, 1], Z3 = [0, 0, 0];
  const P_ = (geo, c, surf, p = Z3, r = Z3, g = 0, s = I3) => [geo, c, p, s, r, g, surf];
  const mat = lookMatHD({ roughness: 0.9 }), matBig = lookMatHD({ roughness: 0.92, ao: 0 }), matFar = lookMat({ roughness: 1 });
  L.glowMats.push(mat, matBig, matFar); if (L.hdMats) L.hdMats.push(mat, matBig);
  const cx = (D.box.x0 + D.box.x1) / 2, cz = (D.box.z0 + D.box.z1) / 2;
  const kAt = d => ((Math.round(d / SPACING) % N) + N) % N;
  const faceRoad = (x, z, k) => Math.atan2(P[k].x - x, P[k].z - z);
  const outer = k => { const l = dunesLanes(k); return [l[0][0], l[l.length - 1][1]]; };
  const pyr = D.pyr;
  // distance from a spot to the nearest road edge (centre-line distance less the widest the roads get there)
  const edgeD = (x, z) => { const n = nearestOnTrack(x, z); const [lo, hi] = outer(n.i); return n.d - Math.max(-lo, hi); };
  // a spot this far out from the road edge, beside sample k, on side sd
  const beside = (k, sd, e) => { const [lo, hi] = outer(k), o = sd > 0 ? hi + e : lo - e; return { x: P[k].x + NRM[k].x * o, z: P[k].z + NRM[k].z * o }; };
  const lowest = (x, z, r) => { let m = gH(x, z); for (let a = 0; a < 6.28; a += 1.05) m = Math.min(m, gH(x + Math.cos(a) * r, z + Math.sin(a) * r)); return m; };
  // ground height under the roads near a spot (the chase camera sits a few metres over this)
  const roadY = (x, z) => P[nearestOnTrack(x, z).i].y;
  // (the three small pyramids behind the big one, and the big one: dunes keep clear of them)
  const nearPyr = (x, z, r) => pyr && Math.hypot(x - pyr.x, z - pyr.z) < 230 + r;

  // ---------- a crescent dune: soft windward back, a sharp crest, a steep slip face, horns trailing downwind ----------
  // local x = downwind, 1 x 1 x 1 at full size (scaled per dune); vertex colours do the light crest and the shaded face
  const duneGeo = (seed, crescent) => {
    const r = lookRand('dune' + seed), nx = 32, nz = 16, pos = [], colr = [], idx = [], ph = r() * 6, ph2 = r() * 6;
    const cL = new T.Color(0xd99a5c), cM = new T.Color(0xc98648), cD = new T.Color(0xa8693a), c = new T.Color();
    const H = (x, z) => {
      const zz = z * (1 + 0.08 * Math.sin(x * 3 + ph)), w = Math.max(0, 1 - zz * zz), xc = 0.15 + crescent * zz * zz + 0.06 * Math.sin(zz * 4 + ph2);
      const top = Math.pow(w, 1.3) * (0.9 + 0.1 * Math.sin(zz * 5 + ph));
      let h;
      if (x < xc) { const t = (x + 1) / (xc + 1); h = top * (t * t * (3 - 2 * t)); }
      else { const t = (x - xc) / (0.38 - crescent * 0.15 * zz * zz); h = top * Math.max(0, 1 - Math.pow(Math.max(0, t), 0.75)); }
      return [h * Math.min(1, (1 - Math.abs(x)) * 6), x < xc ? 0 : 1];
    };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = -1 + 2 * i / nx, z = -1 + 2 * j / nz, [h, slip] = H(x, z);
      pos.push(x / 2, h - 0.03, z / 2);
      const crest = Math.max(0, 1 - Math.abs(H(x + 0.06, z)[0] - h) * 6) * h;
      c.copy(slip ? cD : cM).lerp(cL, slip ? 0.15 * h : 0.25 + 0.45 * h); if (crest > 0.8) c.lerp(cL, 0.4);
      colr.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, cc = a + nx + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    const nv = (nx + 1) * (nz + 1); g.setAttribute('surf', new T.BufferAttribute(new Float32Array(nv).fill(S_.sand), 1));
    g.computeBoundingSphere(); return g;
  };
  const duneVariants = [duneGeo(1, 0.55), duneGeo(2, 0.35), duneGeo(3, 0.7), duneGeo(4, 0.15)];
  {
    const wind = 0.6 + rnd() * 0.3, lists = duneVariants.map(() => []), farL = duneVariants.map(() => []);   // one wind for the whole desert: every crest faces the same way
    let tries = 0, made = 0;
    while (made < TUNING.dunesMore.duneSea && tries++ < TUNING.dunesMore.duneSea * 12) {
      const k = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, far = rnd(), e = 40 + far * far * 420, q = beside(k, sd, e);
      const len = 40 + rnd() * 70 + far * 60, wid = len * (0.9 + rnd() * 0.7), r = Math.max(len, wid) * 0.5;
      const ed = edgeD(q.x, q.z); if (ed < r + 30) continue;
      // never taller than a line from the road (camera height) out to it, at a gentle angle: the road always shows
      const hMax = Math.min(len * 0.3, (ed - r - 15) * 0.35 + 6); if (hMax < 4) continue;
      if (!L.free(q.x, q.z, 30, r) || nearPyr(q.x, q.z, r)) continue;
      const h = hMax * (0.6 + rnd() * 0.4), y = lowest(q.x, q.z, r * 0.7) - 0.6;
      if (y + h < roadY(q.x, q.z) - 40) continue; // (deep in a hollow: nobody sees it)
      (ed < 170 ? lists : farL)[made % 4].push([q.x, y, q.z, wind + (rnd() - 0.5) * 0.5, len, h, wid]); made++;
      L.claim(q.x, q.z, r * 0.6);
    }
    // (only the near ones cast shadows: the shadow map covers the few hundred metres round the cars)
    duneVariants.forEach((g, i) => { lookBatch(root, g, matBig, lists[i], { cell: 300 }); lookBatch(root, g, matBig, farL[i], { cell: 500, shadow: false }); });
    M.dunes = made;
  }

  // ---------- the far desert: three rows of dune ridges all the way round, past the farthest road ----------
  {
    const far = a => { let m = 0; for (let k = 0; k < N; k += 4) m = Math.max(m, (P[k].x - cx) * Math.cos(a) + (P[k].z - cz) * Math.sin(a)); return m; };
    const steps = 240, rows = [[180, 14, 0xd08c52], [330, 22, 0xc98850], [480, 30, 0xc28552]], pos = [], colr = [], idx = [], c = new T.Color(), cS = new T.Color(0xa86c40);
    const farR = []; for (let i = 0; i <= steps; i++) farR.push(far(i / steps * Math.PI * 2));
    for (const [off, hh, hex] of rows) {
      const base = pos.length / 3, ph = rnd() * 6, ph2 = rnd() * 6;
      for (let i = 0; i <= steps; i++) {
        const a = i / steps * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        // a ridge line: big swells, smaller peaks, an occasional sharp dune head
        const n = 0.55 + 0.25 * Math.sin(a * 7 + ph) + 0.15 * Math.sin(a * 19 + ph2) + 0.12 * Math.pow(Math.abs(Math.sin(a * 31 + ph)), 6);
        const R = Math.max(farR[i], 250) + off + 30 * Math.sin(a * 5 + ph2), h = hh * n;
        for (const [dr, fy, shade] of [[-70, -0.15, 0.1], [-12, 0.82, 0], [0, 1, 0], [55, 0.25, 0.3]]) {
          const rr = R + dr * (0.6 + n * 0.6), x = cx + ca * rr, z = cz + sa * rr;
          pos.push(x, gH(x, z) - 3 + h * fy, z); c.set(hex).lerp(cS, shade); colr.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < steps; i++) for (let j = 0; j < 3; j++) { const a = base + i * 4 + j, b = a + 4; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new T.Mesh(g, matFar); m.frustumCulled = false; m.receiveShadow = false; m.castShadow = false; root.add(m); M.ridges = m;
    M.farR = farR; M.far = far;
  }

  // ---------- set piece: a toppled colossal pharaoh's head, tipped over and sunk in the sand to the chin ----------
  const stone = 0xd2b98c, stoneD = 0xa98d66, faded = 0x6f88a0, fadedG = 0xc9a45a;
  const headGeo = (() => {
    const p = [];
    p.push(P_(hdRock(8.4, 10, 8.8, 71, 3, 0.1), stone, S_.stone, [0, 0, 0]));                                // skull and face
    // the striped headdress: a rounded cap and two lappets down either side, stripes faded to a ghost of blue and gold
    p.push(P_(new T.SphereGeometry(4.9, 20, 12, 0, Math.PI * 2, 0, 1.45), stone, S_.stone, [0, 6.4, -0.6], Z3, 0, [1, 0.7, 1.05]));
    for (const sx of [-1, 1]) {
      p.push(P_(hdRBox(1.6, 8.5, 4.4, 0.5, 2), stone, S_.stone, [sx * 4.6, 3.2, 0.4], [0.08, 0, sx * 0.12]));
      for (let i = 0; i < 6; i++) p.push(P_(hdRBox(1.65, 0.45, 4.45, 0.15, 1), i % 2 ? faded : fadedG, S_.stone, [sx * (4.65 - i * 0.04), 6.2 - i * 1.25, 0.4], [0.08, 0, sx * 0.12]));
    }
    for (let i = 0; i < 7; i++) p.push(P_(new T.TorusGeometry(4.95 - i * 0.05, 0.12, 5, 24, Math.PI), i % 2 ? faded : fadedG, S_.stone, [0, 6.6 + i * 0.5, -0.6], [0, 0, 0], 0, [1, 0.7 - i * 0.06, 1.05]));
    // brow, eyes, nose (its tip broken off), lips, chin; the cobra on the forehead
    p.push(P_(hdRBox(5.4, 0.7, 1.2, 0.3, 2), stoneD, S_.stone, [0, 5.0, 3.9]));
    for (const sx of [-1, 1]) { p.push(P_(new T.SphereGeometry(0.9, 12, 8), 0x8c7254, S_.stone, [sx * 1.6, 4.1, 4.05], Z3, 0, [1.2, 0.5, 0.4])); p.push(P_(hdRBox(1.6, 0.22, 0.4, 0.1, 1), 0x3a2c22, S_.paint, [sx * 1.6, 4.1, 4.35], [0, 0, sx * -0.08])); }
    p.push(P_(hdRBox(1.3, 2.3, 1.4, 0.4, 2), stone, S_.stone, [0, 2.6, 4.4], [-0.15, 0, 0]));
    p.push(P_(hdRBox(2.6, 0.8, 0.9, 0.35, 2), stoneD, S_.stone, [0, 0.4, 4.2]));
    p.push(P_(hdRBox(2.2, 1.6, 1.8, 0.6, 2), stone, S_.stone, [0, -1.6, 3.6]));
    p.push(P_(hdTube([[0, 7.2, 3.6], [0, 8.0, 3.9], [0, 8.6, 3.5]], [0.35, 0.3, 0.22], 8), fadedG, S_.stone));
    // the ears
    for (const sx of [-1, 1]) p.push(P_(hdRock(0.6, 2.2, 1.3, 72 + sx, 1, 0.3), stone, S_.stone, [sx * 4.1, 3.0, 2.4]));
    return lookGeoD(p);
  })();
  const beardGeo = lookGeoD([P_(hdTube([[0, 0, 0], [0, 0, 3.4], [0, 0.3, 4.6]], [1.0, 0.9, 0.7], 10), stone, S_.stone), ...[0.8, 1.7, 2.6, 3.5].map(z => P_(new T.TorusGeometry(0.95, 0.12, 5, 14), stoneD, S_.stone, [0, 0, z]))]);
  // ---------- set piece: an old trading ship stranded high in a dune, masts snapped, the sail in rags ----------
  const shipGeo = (() => {
    const p = [], w = 0x6e4a2a, wD = 0x4a3020, wL = 0x8a6440;
    // the hull: a deep half shell, planked in bands, a raised stern and a long prow
    for (let i = 0; i < 5; i++) p.push(P_(new T.SphereGeometry(1, 20, 6, 0, Math.PI * 2, Math.PI / 2 + i * 0.25, 0.26), i % 2 ? w : wL, S_.wood, [0, 3.4, 0], Z3, 0, [3.6 - i * 0.02, 3.3, 13]));
    p.push(P_(hdRBox(6.6, 0.35, 22, 0.15, 1), wD, S_.wood, [0, 3.3, 0]));                                            // deck
    p.push(P_(hdRBox(6.8, 0.5, 0.5, 0.2, 1), wD, S_.wood, [0, 3.7, 6]), P_(hdRBox(6.8, 0.5, 0.5, 0.2, 1), wD, S_.wood, [0, 3.7, -5]));
    p.push(P_(hdRBox(5.6, 3.2, 5, 0.3, 2), w, S_.wood, [0, 5.0, -8.6]), P_(hdRBox(6, 0.4, 5.4, 0.15, 1), wD, S_.wood, [0, 6.7, -8.6]));           // stern cabin
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) p.push(P_(hdRBox(0.15, 0.9, 0.9, 0.05, 1), 0x1c140e, S_.paint, [sx * 2.82, 5.2, -10 + i * 1.5], Z3, 0.8));
    p.push(P_(hdTube([[0, 3.2, 12], [0, 4.6, 14.5], [0, 6.2, 16.5]], [0.6, 0.4, 0.25], 8), wD, S_.wood));         // prow
    for (const sx of [-1, 1]) p.push(P_(hdTube([[sx * 3.3, 3.6, -10], [sx * 3.4, 3.7, 0], [sx * 3.0, 3.6, 10], [0, 4.4, 13.5]], 0.16, 6, false), wD, S_.wood)); // rails
    // the main mast snapped half way, its yard and sail fallen across the deck; the fore mast still up with a rag of sail
    p.push(P_(hdTube([[0, 3.3, 1], [0.1, 9, 1], [0.3, 11.5, 1.2]], [0.35, 0.3, 0.27], 8), wD, S_.wood));
    p.push(P_(hdTube([[-6, 4.0, -2], [5, 4.4, 4]], 0.18, 6), wD, S_.wood));
    p.push(P_(hdCloth(8, 5, 0.9, 4, 6), 0xd8c9a8, S_.cloth, [0, 4.3, 0.5], [0.15, 0.5, 0.1]));
    p.push(P_(hdTube([[0, 3.3, 8], [0, 14, 8]], [0.25, 0.18], 8), wD, S_.wood), P_(hdTube([[-4, 12.5, 8], [4, 13.4, 8]], 0.12, 6), wD, S_.wood));
    p.push(P_(new T.ShapeGeometry(new T.Shape([new T.Vector2(-3.8, 0), new T.Vector2(3.6, 0.9), new T.Vector2(1.2, -5.5), new T.Vector2(-1.5, -3.2)])), 0xcbb48c, S_.cloth, [0, 12.6, 8.1]));
    for (const [a, b] of [[[0, 14, 8], [0, 6, 16.4]], [[0, 11.5, 1.2], [0, 6.8, -8.6]], [[0, 14, 8], [3.2, 3.7, 6]], [[0, 14, 8], [-3.2, 3.7, 6]]]) p.push(P_(hdTube([a, b], 0.04, 4, false), 0x3a2a1a, S_.wood));
    // broken ribs showing where the bow planks have gone
    for (let i = 0; i < 4; i++) p.push(P_(new T.TorusGeometry(3.3, 0.2, 5, 12, Math.PI), wD, S_.wood, [0, 3.4, 9.5 + i * 1.1], [0, 0, Math.PI], 0, [1, 0.95 - i * 0.12, 1]));
    return lookGeoD(p);
  })();
  // ---------- set piece: a ruined aqueduct, one arch at a time (10 m), whole or broken ----------
  const archGeo = broken => {
    const p = [], st = 0xcdb48a, stD = 0xa58a64;
    for (const sx of [-1, 1]) p.push(P_(hdRBox(2.2, broken && sx > 0 ? 6 : 10, 2.6, 0.2, 2), st, S_.stone, [sx * 4, (broken && sx > 0 ? 6 : 10) / 2 - 1, 0]), P_(hdRBox(2.6, 0.6, 3, 0.15, 1), stD, S_.stone, [sx * 4, 0.1, 0]));
    if (!broken) {
      for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; p.push(P_(hdRBox(1.2, 1.1, 2.6, 0.1, 1), i % 2 ? st : 0xd8c29a, S_.stone, [Math.cos(a) * 3.5, 9 + Math.sin(a) * 3.0, 0], [0, 0, a + Math.PI / 2])); }
      p.push(P_(hdRBox(10.2, 2.2, 2.6, 0.15, 2), st, S_.stone, [0, 13.1, 0]), P_(hdRBox(10.3, 0.4, 3.0, 0.1, 1), stD, S_.stone, [0, 14.4, 0]));
      p.push(P_(hdRBox(10.2, 0.3, 1.4, 0.05, 1), 0x8a7050, S_.stone, [0, 14.65, 0]));
    } else {
      for (let i = 0; i < 6; i++) p.push(P_(hdRock(1.6 + (i % 3) * 0.5, 1.0, 1.4, 90 + i, 1, 0.3), st, S_.stone, [1.5 + (i % 3) * 1.3, 0, (i - 2.5) * 1.1 + 2.5]));
      p.push(P_(hdRBox(2.2, 2.2, 2.6, 0.25, 2), st, S_.stone, [0.5, 0.6, 3.6], [0.3, 0.7, 0.4]));
    }
    return lookGeoD(p);
  };
  const archA = archGeo(false), archB = archGeo(true);
  // a sand drift heaped against a set piece (one of the dunes, small)
  const drift = [];
  const place = (minE, maxE, need, test) => { // find an open spot minE..maxE out from the road edge with room for a radius
    for (let t = 0; t < 400; t++) { const k = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, q = beside(k, sd, minE + rnd() * (maxE - minE)); if (L.free(q.x, q.z, minE * 0.6, need) && !nearPyr(q.x, q.z, need) && (!test || test(q, k))) return { ...q, k, sd }; }
    return null;
  };
  {
    const H = place(55, 90, 22); if (H) {
      const s = 1.9, ry = faceRoad(H.x, H.z, H.k) + 0.4, y = lowest(H.x, H.z, 12);
      // (tipped back and over to one side, face turned towards the road, sunk to the chin)
      const g = new T.Group(); g.position.set(H.x, y - 2.2, H.z); g.rotation.set(0, ry, 0); root.add(g);
      const m = new T.Mesh(headGeo, matBig); m.rotation.set(-0.25, 0, 0.42, 'YXZ'); m.scale.setScalar(s); m.position.y = 3.5; m.castShadow = m.receiveShadow = true; g.add(m);
      const b = new T.Mesh(beardGeo, mat); b.position.set(-14, 0.4, 9); b.rotation.set(0.1, 0.9, 0); b.scale.setScalar(s); b.castShadow = true; g.add(b);
      drift.push([H.x - Math.sin(ry) * 4 + Math.cos(ry) * 10, y - 0.6, H.z - Math.cos(ry) * 4 - Math.sin(ry) * 10, ry + 1.4, 34, 7, 30]);
      L.claim(H.x, H.z, 24); M.head = [H.x, y, H.z];
    }
    const Sh = place(70, 120, 26); if (Sh) {
      const ry = faceRoad(Sh.x, Sh.z, Sh.k) + 1.2, y = lowest(Sh.x, Sh.z, 14);
      const g = new T.Group(); g.position.set(Sh.x, y + 1.4, Sh.z); g.rotation.set(0.12, ry, 0.28, 'YXZ'); root.add(g);
      const m = new T.Mesh(shipGeo, matBig); m.castShadow = m.receiveShadow = true; g.add(m);
      // (sunk to the deck in a dune that has drifted up its side and over the stern)
      drift.push([Sh.x + Math.sin(ry) * -6, y - 0.5, Sh.z + Math.cos(ry) * -6, ry + Math.PI / 2, 46, 6.5, 26], [Sh.x + Math.cos(ry) * 5, y - 0.5, Sh.z - Math.sin(ry) * 5, ry, 30, 5, 34]);
      L.claim(Sh.x, Sh.z, 28); M.ship = [Sh.x, y, Sh.z];
    }
    // the aqueduct: a straight run of arches across open sand, broken in places, gaps where whole arches fell
    for (let t = 0; t < 300 && !M.aqueduct; t++) {
      const q = place(90, 220, 12); if (!q) break;
      const a = rnd() * Math.PI, dx = Math.cos(a), dz = Math.sin(a), n = 20, pts = [];
      let ok = true; for (let i = -n / 2; i <= n / 2; i++) { const x = q.x + dx * i * 10, z = q.z + dz * i * 10; if (!L.free(x, z, 50, 8) || nearPyr(x, z, 8) || edgeD(x, z) < 60) { ok = false; break; } pts.push([x, z]); }
      if (!ok) continue;
      const la = [], lb = [], ry2 = Math.atan2(dx, dz) - Math.PI / 2;
      pts.forEach(([x, z], i) => { const r = lookRand('aq' + i)(); if (r < 0.12) return; (r < 0.3 ? lb : la).push([x, lowest(x, z, 5) - 0.6, z, ry2, 1]); L.claim(x, z, 8); });
      lookBatch(root, archA, matBig, la, { cell: 400 }); lookBatch(root, archB, matBig, lb, { cell: 400 });
      M.aqueduct = [q.x, q.z, a];
    }
  }
  lookBatch(root, duneVariants[0], matBig, drift, { cell: 400 });

  // ---------- set piece: a domed desert city on a far plateau, walls and towers, minarets, windows lit at night ----------
  {
    const a = 2.4 + Math.PI * 0.62, R = M.far(a) + 330, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, y = gH(x, z), ry = Math.atan2(cx - x, cz - z);
    const p = [], r2 = lookRand('city'), wall = 0xe3c79a, wallD = 0xc7a578, dome = [0x3fa8a8, 0xe8b23a, 0xf0e2c4, 0x2f6f8f], win = 0x2a1a10;
    p.push(P_(hdRock(380, 34, 170, 77, 3, 0.25), 0xb9763f, S_.stone, [0, -6, 0]));                                    // the plateau
    const top = 24;
    // the city wall along the near edge with round towers
    for (let i = -6; i <= 6; i++) { p.push(P_(hdRBox(26, 10, 4, 0.3, 1), wall, S_.plaster, [i * 26, top + 4, 55])); p.push(P_(new T.CylinderGeometry(4.2, 4.8, 15, 14), wallD, S_.plaster, [i * 26 + 13, top + 6.5, 55])); p.push(P_(new T.ConeGeometry(4.6, 4, 14), dome[i & 1 ? 0 : 3], S_.paint, [i * 26 + 13, top + 16, 55])); }
    // houses: plastered blocks stepping up the plateau, dark windows that glow at night
    for (let i = 0; i < 70; i++) {
      const hx = (r2() - 0.5) * 300, hz = 45 - r2() * 100, w = 8 + r2() * 12, h = 6 + r2() * 10 + (45 - hz) * 0.08, d = 8 + r2() * 10, c = [wall, wallD, 0xedd4aa, 0xd9b483][i % 4];
      p.push(P_(hdRBox(w, h, d, 0.4, 1), c, S_.plaster, [hx, top + h / 2, hz]));
      for (let j = 0; j < 3; j++) p.push(P_(hdRBox(1.2, 1.6, 0.3, 0.1, 1), win, S_.paint, [hx - w * 0.3 + j * w * 0.3, top + h * (0.35 + (j % 2) * 0.3), hz + d / 2 + 0.1], Z3, 1));
    }
    // the palace: a great dome on a drum, smaller domes round it, four minarets
    const px = 20, pz = -20;
    p.push(P_(hdRBox(70, 18, 50, 0.6, 1), 0xf0dcb4, S_.plaster, [px, top + 9, pz]));
    p.push(P_(new T.CylinderGeometry(17, 17, 10, 24), 0xe6cc9e, S_.plaster, [px, top + 23, pz]));
    p.push(P_(new T.SphereGeometry(18, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), dome[1], S_.metal, [px, top + 28, pz], Z3, 0, [1, 1.25, 1]));
    p.push(P_(new T.ConeGeometry(1.6, 9, 10), dome[1], S_.metal, [px, top + 55, pz]));
    for (const [dx, dz] of [[-26, 14], [26, 14], [-26, -14], [26, -14]]) p.push(P_(new T.SphereGeometry(7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), dome[0], S_.paint, [px + dx, top + 18, pz + dz], Z3, 0, [1, 1.2, 1]));
    for (let i = 0; i < 10; i++) p.push(P_(hdRBox(2.2, 5, 0.4, 0.1, 1), win, S_.paint, [px - 27 + i * 6, top + 10, pz + 25.2], Z3, 1));
    for (const [dx, dz] of [[-42, 30], [42, 30], [-42, -30], [42, -30], [-120, 10], [110, -5]]) {
      const mx = px + dx, mz = pz + dz, hh = 62 + r2() * 10;
      p.push(P_(new T.CylinderGeometry(2.6, 3.4, hh, 14), 0xf2e2c2, S_.plaster, [mx, top + hh / 2, mz]));
      for (const f of [0.55, 0.82]) p.push(P_(new T.CylinderGeometry(4.2, 3.2, 2, 14), wallD, S_.plaster, [mx, top + hh * f, mz]), P_(new T.CylinderGeometry(3.8, 3.8, 0.8, 14), 0x2a2018, S_.paint, [mx, top + hh * f + 1.4, mz], Z3, 0.7));
      p.push(P_(new T.SphereGeometry(3.0, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dome[i2(dx)], S_.metal, [mx, top + hh, mz], Z3, 0, [1, 1.4, 1]), P_(new T.ConeGeometry(0.6, 6, 8), dome[1], S_.metal, [mx, top + hh + 6, mz]));
    }
    function i2(v) { return v > 0 ? 1 : 0; }
    // palms along the wall foot (from the main pass's palm)
    const city = lookGeoD(p);
    const m = new T.Mesh(city, matBig); m.position.set(x, y - 4, z); m.rotation.y = ry; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; root.add(m);
    if (G.palmA) lookBatch(root, G.palmA, mat, Array.from({ length: 16 }, (_, i) => { const lx = (i - 7.5) * 22, lz = 66 + (i % 3) * 4; return [x + Math.cos(ry) * lx + Math.sin(ry) * lz, y + top - 4 - 6, z - Math.sin(ry) * lx + Math.cos(ry) * lz, i, 2.2]; }), { shadow: false, cell: 1e6 });
    M.city = [x, y, z];
  }

  // ---------- acacias, mushroom rocks and sandstone outcrops, further out ----------
  {
    const leafC = [0x6d7d34, 0x5f7330, 0x7a8a3c];
    const acacia = (seed) => {
      const r = lookRand('acacia' + seed), p = [], h = 3.8 + r() * 1.5, lean = (r() - 0.5) * 0.6;
      p.push(P_(hdTube([[0, 0, 0], [lean * 0.4, h * 0.45, 0], [lean, h * 0.7, 0.1]], [0.32, 0.24, 0.2], 7), 0x5a4030, S_.wood));
      for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), L2 = 2.2 + r() * 1.4; p.push(P_(hdTube([[lean, h * 0.7, 0.1], [lean + Math.cos(a) * L2 * 0.6, h + 0.3, Math.sin(a) * L2 * 0.6], [lean + Math.cos(a) * L2, h + 0.9, Math.sin(a) * L2]], [0.17, 0.11, 0.07], 5), 0x5a4030, S_.wood)); }
      // the flat umbrella crown: a few broad, thin clumps
      for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(), rr = i ? 2.0 + r() : 0; p.push(P_(hdBush(4 + r() * 2.5, 1.1 + r() * 0.5, seed * 7 + i, 3), leafC[i % 3], S_.leaf, [lean + Math.cos(a) * rr, h + 0.7 + r() * 0.5, Math.sin(a) * rr], Z3, 0, [1, 0.55, 1])); }
      return lookGeoD(p);
    };
    const ac = [acacia(1), acacia(2), acacia(3)], al = [[], [], []];
    const mush = (seed) => { const r = lookRand('mush' + seed); return lookGeoD([P_(hdRock(2.6, 4.5, 2.4, seed, 2, 0.2), 0xd9c7a4, S_.stone), P_(hdRock(5, 1.8, 4.2, seed + 1, 2, 0.4), 0xefe4cc, S_.stone, [r() * 0.4, 4.0, 0]), P_(hdRock(3.4, 0.9, 3, seed + 2, 1, 0.5), 0xcab48e, S_.stone, [0, 0, 0])]); };
    const crop = (seed) => { const p = []; let y = 0; for (let i = 0; i < 4; i++) { const w = 12 - i * 2.4; p.push(P_(hdRock(w, 2.6, w * 0.75, seed * 5 + i, 2, 0.5), [0xb4603a, 0xc77748, 0xa95434, 0xd08a58][i], S_.stone, [i * 0.6, y, -i * 0.4])); y += 2.1; } return lookGeoD(p); };
    const rk = [mush(11), mush(21), crop(3), crop(4)], rl = [[], [], [], []];
    for (let i = 0, made = 0; i < TUNING.dunesMore.acacias * 6 && made < TUNING.dunesMore.acacias; i++) {
      const k = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, f = rnd(), q = beside(k, sd, 14 + f * f * 260);
      if (!L.free(q.x, q.z, 10, 4) || nearPyr(q.x, q.z, 4)) continue;
      al[made % 3].push([q.x, gH(q.x, q.z) - 0.2, q.z, rnd() * 6.28, 0.9 + rnd() * 0.5]); L.claim(q.x, q.z, 4); made++;
    }
    for (let i = 0, made = 0; i < TUNING.dunesMore.rocks * 8 && made < TUNING.dunesMore.rocks; i++) {
      const k = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, f = rnd(), q = beside(k, sd, 35 + f * 260), big = made % 4 >= 2;
      if (!L.free(q.x, q.z, 25, big ? 10 : 5) || nearPyr(q.x, q.z, 10)) continue;
      rl[made % 4].push([q.x, gH(q.x, q.z) - 0.4, q.z, rnd() * 6.28, 0.8 + rnd() * (big ? 1.2 : 0.7)]); L.claim(q.x, q.z, big ? 10 : 5); made++;
    }
    ac.forEach((g, i) => lookBatch(detail, g, mat, al[i], { detail: true }));
    rk.forEach((g, i) => lookBatch(root, g, mat, rl[i]));
    M.acacias = al.reduce((s, l) => s + l.length, 0); M.rocks = rl.reduce((s, l) => s + l.length, 0);
  }

  // ---------- caravans: a line of camels with a leader walking out on the open sand ----------
  if (G.camelStand && G.fans) {
    const cam = G.camelStand;
    for (const [sec, frac, e0] of [['The pyramid', 0.15, 170], ['Oasis bend', 0.1, 120]]) {
      const s = D.S[sec]; if (!s) continue;
      const sd = rnd() < 0.5 ? -1 : 1, path = []; let acc = 0;
      for (let d = 0; d < 520; d += 20) { const k = kAt(s.from + frac * (s.to - s.from) + d), q = beside(k, sd, e0 + 25 * Math.sin(d / 90)); if (path.length) acc += Math.hypot(q.x - path[path.length - 1].x, q.z - path[path.length - 1].z); path.push({ x: q.x, z: q.z, s: acc }); }
      // (a path that crosses the road or a set piece is no good: try the other side, else skip)
      if (path.some(p => edgeD(p.x, p.z) < 60)) continue;
      const n = 7, camels = new T.InstancedMesh(cam, mat, n), lead = new T.InstancedMesh(G.fans[1], mat, 1);
      camels.frustumCulled = lead.frustumCulled = false; camels.castShadow = lead.castShadow = true; root.add(camels, lead);
      M.caravans.push({ path, len: acc, s: acc * 0.5, dir: 1, n, gap: 5.2, camels, lead });
      for (const p of path) L.claim(p.x, p.z, 8);
    }
  }

  // ---------- the kit's moving camels (the corner herd and the camp's string) and shepherds: modelled ones in place
  // of the box-legged stand-ins; the kit still moves them (28-dunes.js), so they only swap their looks ----------
  if (G.camelStand && G.fans) {
    const groups = [...(D.herd ? D.herd.list : []), ...(D.train ? D.train.list : [])];
    groups.forEach((a, i) => {
      if (!a.g || a.g.userData.hdSwap) return; a.g.userData.hdSwap = true;
      const isCamel = a.legs && a.legs.length === 4;
      for (const ch of a.g.children) ch.visible = false;
      const m = new T.Mesh(isCamel ? G.camelStand : G.fans[(i % 2) ? 1 : 2], mat); m.castShadow = true;
      const sc = isCamel ? 1.25 : 1.6; m.scale.setScalar(sc / (a.g.scale.x || 1)); a.g.add(m);
      if (!isCamel) { const st = new T.Mesh(lookGeoD([P_(hdTube([[0, 0, 0], [0.05, 2.6, 0.02], [0.25, 2.9, 0.05]], 0.04, 5), 0x4a3020, S_.wood)]), mat); st.position.set(0.65, 0, 0.25); st.scale.setScalar(sc); a.g.add(st); }
    });
  }

  // ---------- the sparse stretches the audit found (12-21): a few more little scenes by the road ----------
  {
    const tent = G.tentA || G.tentHD, scenes = [];
    const spots = [['Dune whoops', 140, 90], ['Dune climb', 0, 262], ['Statue leap', 220, 50], ['Oasis bend', 0, 78], ['Camp return', 0, 104]];
    for (const [sec, a, len] of spots) {
      const s = D.S[sec]; if (!s) continue;
      for (let m = a; m < a + len; m += 34) for (const sd of [-1, 1]) {
        const k = kAt(s.from + m + (sd > 0 ? 0 : 17)), q = beside(k, sd, 16 + rnd() * 14);
        if (!L.free(q.x, q.z, 10, 9)) continue;
        scenes.push([q.x, q.z, faceRoad(q.x, q.z, k), Math.floor(rnd() * 3)]); L.claim(q.x, q.z, 10);
      }
    }
    const lists = {}, put = (kd, x, z, ry, sc, y) => (lists[kd] || (lists[kd] = [])).push([x, y != null ? y : gH(x, z) - 0.1, z, ry, sc]);
    for (const [x, z, ry, kind] of scenes) {
      const fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry), at = (f, r) => [x + fx * f + rx * r, z + fz * f + rz * r];
      if (kind === 0) { // a herder's camp: a tent, two camels resting, a well, pots
        if (tent) put(G.tentA ? 'tentA' : 'tentHD', ...at(-4, 0), ry, 1);
        if (G.camelLie) { put('camelLie', ...at(2, 5), ry + 1.2, 1); put('camelLie', ...at(-1, -6), ry - 0.8, 0.95); }
        if (G.pots) put('pots', ...at(3, -2), rnd() * 6, 1); if (G.jars) put('jars', ...at(3.5, 2), rnd() * 6, 1);
      } else if (kind === 1) { // an old shrine: broken columns on a base, a fallen drum, a palm
        if (G.ruinBase) put('ruinBase', ...at(-3, 0), ry, 1);
        if (G.ruinCol) { put('ruinCol', ...at(-3, -4), ry, 1); put('ruinCol', ...at(-3, 4), ry, 0.8); }
        if (G.palmA) put('palmA', ...at(-8, 6), rnd() * 6, 1.1); if (G.boulder) put('boulder', ...at(1, -7), rnd() * 6, 1.3);
      } else { // a palm stand round a well, a cart of goods
        if (G.well) put('well', ...at(0, 0), ry, 1);
        if (G.palmA) { put('palmA', ...at(-5, -4), rnd() * 6, 1.2); put('palmA', ...at(-6, 3), rnd() * 6, 1); put('palmA', ...at(2, 6), rnd() * 6, 0.9); }
        if (G.cart) put('cart', ...at(3, -5), ry + 0.6, 1); if (G.crates) put('crates', ...at(4, -2), rnd() * 6, 1);
      }
    }
    for (const kd in lists) if (G[kd]) lookBatch(root, G[kd], kd.startsWith('tent') ? (L.hdMats && L.hdMats[1]) || mat : mat, lists[kd]);
    M.scenes = scenes.length;
  }

  // ---------- dust devils ----------
  {
    const dot = lookDotTex();
    for (let i = 0; i < TUNING.dunesMore.devils; i++) {
      const n = 260, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      const pts = new T.Points(g, new T.PointsMaterial({ map: dot, size: 2.6, color: 0xd9a066, transparent: true, opacity: 0, depthWrite: false }));
      pts.frustumCulled = false; pts.userData.dynamic = true; pts.userData.detail = true; root.add(pts);
      const d = { pts, f: Float32Array.from({ length: n }, () => rnd()), x: 0, z: 0, vx: 0, vz: 0, life: 0, span: 1, h: 30, w: 8 };
      dmoreDevilRespawn(d); d.life = rnd() * d.span * 0.5; M.devils.push(d);
    }
  }

  // ---------- the pyramid's faces: cut stone blocks, weathered, sand in the joints of the treads ----------
  if (L.pyrMats && pyr) {
    const ry = Math.atan2(pyr.tx, pyr.tz);
    for (const m of L.pyrMats) { m.map = null; m.color.set(m === L.pyrMats[0] ? 0xf0d6a0 : 0xe2c48e); m.roughness = 0.92; dmoreStone(m, { ax: [Math.cos(ry), Math.sin(ry)], side: [2.4, 1.15], top: [2.6, 1.7], key: m === L.pyrMats[0] ? 'pa' : 'pb' }); }
  }
  // ---------- the kit's plain stone (the statue's arm, hand, head and body, the gate, obelisks, walls under the raised
  // roads): the same weathered blocks, then merged into one mesh per stone so they cost two draw calls ----------
  // ---------- the toppled giant at Statue leap: a sculpted, half-buried torso and other arm in place of the kit's
  // big plain box, and rounded stone everywhere the kit used sharp boxes (fingers, parapets, gate blocks) ----------
  if (D.stoneMats) {
    const rbox = hdRBox(1, 1, 1, 0.22, 2);
    trackGroup.traverse(o => {
      if (!o.isMesh || !D.stoneMats.includes(o.material) || o.geometry !== boxGeo) return;
      if (o.scale.x === 26 && o.scale.z === 44) { // the body
        o.visible = false;
        const p = [], st = 0xcdb592, stD = 0xa58d6b;
        p.push(P_(hdRock(24, 10, 21, 301, 3, 0.2), st, S_.stone, [0, -3, 4]));                 // chest
        p.push(P_(hdRock(20, 8, 17, 302, 3, 0.2), st, S_.stone, [0, -3.5, -13]));              // belly, sinking away
        for (const sx of [-1, 1]) p.push(P_(new T.SphereGeometry(6.5, 18, 12), st, S_.stone, [sx * 11, 0.5, 9], Z3, 0, [1, 0.85, 1]));   // shoulders
        p.push(P_(new T.TorusGeometry(9, 0.9, 6, 26, Math.PI), 0xc9a45a, S_.stone, [0, 1.2, 11], [-1.2, 0, 0], 0, [1, 1, 0.6]), P_(new T.TorusGeometry(7.6, 0.6, 6, 26, Math.PI), 0x6f88a0, S_.stone, [0, 1.6, 11.5], [-1.2, 0, 0], 0, [1, 1, 0.6])); // broad collar
        p.push(P_(hdTube([[11, 0, 9], [19, -0.5, -2], [21, -1, -14]], [4, 3.3, 2.8], 12), st, S_.stone));                                          // the other arm
        p.push(P_(hdRock(7, 3.4, 8, 303, 2, 0.4), st, S_.stone, [21.5, -2, -18]));                                                                    // its hand
        for (let f = 0; f < 4; f++) p.push(P_(hdTube([[19 + f * 1.4, -0.6, -20.5], [19.2 + f * 1.5, -0.8, -23.5], [19.3 + f * 1.5, -1.6, -25.5]], [0.8, 0.7, 0.55], 8), st, S_.stone));
        for (let i = 0; i < 5; i++) p.push(P_(hdRock(3 + i % 3, 2, 3, 310 + i, 1, 0.4), stD, S_.stone, [-12 + i * 6, -1, -26 + (i % 2) * 4]));              // broken pieces
        const m = new T.Mesh(lookGeoD(p), matBig); m.position.copy(o.position); m.position.y = gH(o.position.x, o.position.z) - 1; m.rotation.copy(o.rotation); m.castShadow = m.receiveShadow = true; root.add(m);
        const ry = o.rotation.y; lookBatch(root, duneVariants[1], matBig, [[o.position.x - Math.sin(ry) * 22, gH(o.position.x, o.position.z) - 0.8, o.position.z - Math.cos(ry) * 22, ry + Math.PI / 2, 30, 7, 34]], { cell: 1e6 }); // sand drifted over its waist
        M.giant = [o.position.x, o.position.z];
      } else o.geometry = rbox;
    });
  }
  // ---------- the stone middle road over the pyramid: sand blown over its two ends, so it fades into the shared road
  // instead of stopping square ----------
  if (typeof dunesPyrU === 'function' && typeof dunesSplit === 'function') {
    const mid = k => { const u = dunesPyrU(k); return u >= 0 && dunesSplit(u); };
    const sandTex = lookTex(64, 64, (g, w, h) => { g.fillStyle = '#cf9a5f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,210' : '90,55,25'},${Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, true);
    const dm = new T.MeshStandardMaterial({ map: sandTex, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    for (let k = 0; k < N; k++) {
      const kn = (k + 1) % N, kp = (k - 1 + N) % N; let dir = 0;
      if (mid(k) && !mid(kn)) dir = -1; else if (mid(k) && !mid(kp)) dir = 1; else continue;
      const span = 14, over = 3, ks = []; for (let i = -over; i <= span; i++) ks.push(((k + dir * i) % N + N) % N);
      const ps = [], us = [], cs = [], ix = []; let v = 0;
      ks.forEach((kk, n) => { const u = dunesPyrU(kk), y = P[kk].y + (u >= 0 ? dunesMidH(u) : 0) + 0.1, i = n - over, a = i <= 0 ? 1 : Math.max(0, 1 - i / span);
        for (let j = 0; j <= 8; j++) { const e = (-1 + j / 4) * (D.midW + 0.4), w = a * 1.7 - 0.25 + 0.45 * Math.sin(j * 1.9 + n * 0.7) * Math.sin(j * 0.7 + 1.3); ps.push(P[kk].x + NRM[kk].x * e, y, P[kk].z + NRM[kk].z * e); us.push(e / 8, n * SPACING / 8); cs.push(1, 1, 1, Math.max(0, Math.min(1, w))); }
        if (n) for (let j = 0; j < 8; j++) { const a0 = v - 9 + j, b0 = v + j; ix.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
        v += 9; });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(us, 2)); g.setAttribute('color', new T.Float32BufferAttribute(cs, 4)); g.setIndex(ix); g.computeVertexNormals();
      const m = new T.Mesh(g, dm); m.receiveShadow = true; m.renderOrder = 2; trackGroup.add(m); M.drifts = (M.drifts || 0) + 1; (M.driftAt || (M.driftAt = [])).push([P[k].x, P[k].y + dunesMidH(Math.max(0, dunesPyrU(k))), P[k].z, dir]);
    }
  }
  if (D.stoneMats) {
    D.stoneMats.forEach((m, i) => dmoreStone(m, { side: [3.6, 1.8], top: [3.2, 3.2], key: 'k' + i, soft: 1 })); // (big blocks: small pieces like the fingers read as barrels with finer joints)
    trackGroup.updateMatrixWorld(true);
    for (const m of D.stoneMats) {
      const list = []; trackGroup.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.material === m && o.visible) { let dyn = false; for (let a = o; a; a = a.parent) if (a.userData.dynamic) dyn = true; if (!dyn) list.push(o); } });
      if (list.length < 2) continue;
      const parts = list.map(o => { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); g.applyMatrix4(o.matrixWorld); if (!g.attributes.normal) g.computeVertexNormals(); return g; });
      const out = hdMerge(parts); out.computeBoundingSphere();
      const mesh = new T.Mesh(out, m); mesh.castShadow = mesh.receiveShadow = true; trackGroup.add(mesh);
      for (const o of list) o.parent.remove(o);
      parts.forEach(g => g.dispose());
    }
  }

  // ---------- torches: a brass cup, a wrapped head and a little flame on top of every bare pole (by day they read
  // as black sticks) ----------
  if (D.flames && D.flames.length) {
    const head = lookGeoD([P_(hdLathe([[0.2, 0], [0.32, 0.12], [0.42, 0.35], [0.44, 0.45], [0.36, 0.48]], 10), 0xb8862a, S_.metal),
      P_(hdLathe([[0.22, 0.3], [0.3, 0.45], [0.3, 0.7], [0.2, 0.85]], 8), 0x3a2414, S_.cloth),
      P_(new T.ConeGeometry(0.26, 0.9, 8), 0xffa23a, S_.paint, [0, 1.2, 0], Z3, 1), P_(new T.ConeGeometry(0.14, 0.55, 6), 0xffe08a, S_.paint, [0.04, 1.15, 0.02], Z3, 1)]);
    const list = []; for (let i = 0; i < D.flames.length; i += 6) list.push([D.flames[i + 3], D.flames[i + 4] + 3.35, D.flames[i + 5], i, 1]);
    const tm = lookMatHD({ roughness: 0.6 }); L.glowMats.push(tm); // (the flames glow at night with the rest)
    lookBatch(detail, head, tm, list, { detail: true, shadow: false });
  }

  // ---------- sand drifting in over the road edges, and now and then right across ----------
  if (D.roadTex) {
    const seen = new Set();
    trackGroup.traverse(o => {
      if (!o.isMesh || !o.material || o.material.map !== D.roadTex || seen.has(o.material)) return;
      const m = o.material; seen.add(m); const u = { value: TUNING.dunesMore.roadDrift }; M.roadMats.push(u);
      m.onBeforeCompile = sh => {
        sh.uniforms.uDrift = u;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vRW; uniform float uDrift;
          float rh1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float rn1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rh1(i), rh1(i + vec2(1, 0)), f.x), mix(rh1(i + vec2(0, 1)), rh1(i + vec2(1, 1)), f.x), f.y); }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
          {
            float e = min(vMapUv.x, 1.0 - vMapUv.x);                       // 0 at a road edge, 0.5 in the middle
            vec2 q = vRW.xz;
            float n = rn1(q * 0.09) * 0.55 + rn1(q * 0.31) * 0.3 + rn1(q * 1.3) * 0.15;
            float reach = (0.03 + 0.17 * n * n * 1.6) * uDrift;              // how far in the drift comes here
            float a = smoothstep(reach, reach - 0.04, e);
            float across = smoothstep(0.8, 0.9, rn1(q * 0.011 + 5.0)) * smoothstep(0.45, 0.7, n) * uDrift; // a tongue of sand right over
            a = max(a, across * 0.8) * step(0.001, uDrift);
            vec3 sand = vec3(0.66, 0.38, 0.19) * (0.88 + 0.22 * rn1(q * 2.3)) * (0.95 + 0.1 * sin(dot(q, vec2(0.62, 0.38)) * 6.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, sand, clamp(a, 0.0, 1.0) * 0.9);
          }`);
      };
      m.customProgramCacheKey = () => 'dunesRoadDrift';
      m.needsUpdate = true;
    });
  }

  M.built = true;
  window.__dunesMore = { dunes: M.dunes, acacias: M.acacias, rocks: M.rocks, caravans: M.caravans.length, devils: M.devils.length, head: M.head, ship: M.ship, aqueduct: M.aqueduct, city: M.city, scenes: M.scenes, drifts: M.drifts, driftAt: M.driftAt, giant: M.giant, roadMats: M.roadMats.length, L: N * SPACING, S: Object.fromEntries(Object.entries(D.S).map(([k, v]) => [k, [v.from, v.to]])) };
}

// weathered stone blocks worked out from where each pixel is (so blocks are the same size on every face, whatever
// the mesh's scale or UVs): o.side / o.top = block width, height on walls / on flat tops; o.ax = a fixed axis for
// the tops (else world x/z); o.soft = 1 for rough rubble-ish stone (fainter joints, more staining)
function dmoreStone(m, o) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uAx = { value: new T.Vector2(...(o.ax || [1, 0])) };
    sh.uniforms.uBs = { value: new T.Vector4(o.side[0], o.side[1], o.top[0], o.top[1]) };
    sh.uniforms.uSoft = { value: o.soft || 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW;\nvarying vec3 vPN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 pw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          pw = instanceMatrix * pw;
          #endif
          vPW = (modelMatrix * pw).xyz; vPN = normalize(mat3(modelMatrix) * objectNormal); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPW; varying vec3 vPN; uniform vec2 uAx; uniform vec4 uBs; uniform float uSoft;
      float ph1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pn1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ph1(i), ph1(i + vec2(1, 0)), f.x), mix(ph1(i + vec2(0, 1)), ph1(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 n = normalize(vPN); bool top = n.y > 0.6;
        vec2 hz = normalize(vec2(-n.z, n.x) + vec2(1e-4, 0.0));
        vec2 t = top ? vec2(dot(vPW.xz, vec2(uAx.x, -uAx.y)), dot(vPW.xz, vec2(uAx.y, uAx.x))) : vec2(dot(vPW.xz, hz), vPW.y);
        vec2 bs = top ? uBs.zw : uBs.xy;
        float row = floor(t.y / bs.y); vec2 q = vec2(t.x / bs.x + ph1(vec2(row, 3.0)), t.y / bs.y);
        vec2 id = floor(q), f = fract(q);
        float edge = min(min(f.x, 1.0 - f.x) * bs.x, min(f.y, 1.0 - f.y) * bs.y);
        float joint = (1.0 - smoothstep(0.03, 0.09, edge + (pn1(vPW.xz * 3.0 + vPW.y) - 0.5) * 0.05)) * (1.0 - 0.45 * uSoft);
        float v = ph1(id + 11.0), wear = pn1(t * 0.35) * 0.6 + pn1(t * 1.7) * 0.4;
        vec3 c = diffuseColor.rgb * (0.84 + 0.24 * v) * (0.88 + 0.2 * wear);
        c = mix(c, c * vec3(0.92, 0.86, 0.78), smoothstep(0.5, 0.85, pn1(t * 0.12 + 4.0)) * (1.0 + uSoft));   // old staining
        c *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.25, edge));                                                 // worn block edges
        c = mix(c, c * 0.45, joint);
        if (top) c = mix(c, vec3(0.78, 0.5, 0.27), clamp(joint * 1.2 + smoothstep(0.6, 0.85, pn1(t * 0.5)) * 0.6, 0.0, 1.0)); // sand in the joints, drifts on top
        diffuseColor.rgb = c;
      }`);
  };
  m.customProgramCacheKey = () => 'dunesStone' + o.key;
  m.needsUpdate = true;
}
