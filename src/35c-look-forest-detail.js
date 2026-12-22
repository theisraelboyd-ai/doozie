// ---------- Magical Forest detail pass 2 (Quentin 12-21: "backgrounds need a full detailed pass") ----------
// After the first look pass the trees, houses, oak and lion were modelled, but the ground between the road and
// the trees was bare grass, the road edge was a hard line, and past the tree line the hills were empty.
// This adds, on top of the kit (no road, jump, wall or anything a car can hit changes):
//   along the road: mossy pebbles, roots and leaf litter at the edges
//   the forest floor: fallen logs, stumps, little mushroom clusters, mossy boulders
//   Toadstool Village: picket fences, lantern posts, a wishing well, log piles, pumpkin patches
//   Squirrel Woods: two treehouses with rope bridges over the road; a wood-grain inside with glowing fungi in the hollow log
//   Deer Meadow: split-rail fences, a windmill on the hill with turning sails, beehives
//   Great Oak Bend: lanterns hanging from the root arches
//   Babbling Brook + the lake: a water mill with a turning wheel, reeds and cattails, lily pads, a jetty and a rowing boat,
//     a proper blossom tree on the island, real stepping stones
//   Lion Rock: a ring of standing stones with glowing runes
//   Firefly Hollow: glowing crystal clusters and strings of fairy lights between the lantern poles
//   the background: forest on all the far hills, a fairy-tale castle on a distant hill, hot-air balloons drifting over
// Lanterns, windows, runes and crystals glow at dusk and night (TUNING.forestDetail.glowDay by day).
TUNING.forestDetail = { on: 1, far: 1, glowDay: 0.12, glowNight: 1, uplights: 1 };
TUNING_RANGES.forestDetail = { on: [0, 1, 1, 'Forest: detail pass 2 (needs a restart of the track)'], far: [0, 1, 1, 'Forest: far hills forest (restart)'], glowDay: [0, 1, 0.02, 'Forest: lantern glow by day'], glowNight: [0, 2, 0.05, 'Forest: lantern glow at night'], uplights: [0, 2, 0.05, 'Forest: little lights under the mushrooms and trees after dark'] };
const FOREST_DETAIL = { up: null, mat: null, spin: [], bob: [], summer: [], lights: null, n: {} };

// ---------- geometry helpers ----------
// a coloured geometry moved/scaled/turned (copy)
const fdX = (g, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => g.clone().applyMatrix4(flM4(x, y, z, sx, sy, sz, rx, ry, rz));
// join vertex-coloured geometries (from flMerge) into one, each with a glow amount (0 = never, 1 = lantern)
function fdJoin(list) {
  let n = 0; const L = list.map(e => Array.isArray(e) ? e : [e, 0]); for (const [g] of L) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glo = new Float32Array(n); let o = 0;
  for (const [g, gl] of L) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); glo.fill(gl, o, o + c); o += c; }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3)); out.setAttribute('glow', new T.BufferAttribute(glo, 1)); out.computeBoundingSphere(); return out;
}
const fdCol = (hex, nAmp = 0.08, f = 1.3) => { const c = flHex(hex); return (x, y, z) => { const k = 1 + flNoise(x * f, y * f, z * f) * nAmp; return [c[0] * k, c[1] * k, c[2] * k]; }; };
// weathered wood: grain streaks along local x/y, darker at the foot
const fdWood = (hex, grain = 6) => { const c = flHex(hex); return (x, y, z) => { const g = 0.86 + 0.14 * Math.sin((x + z) * grain + flNoise(x, y * 3, z) * 2.5), k = g * (0.8 + 0.2 * flSm(-0.2, 1.2, y)); return [c[0] * k, c[1] * k, c[2] * k]; }; };
// stone: blotchy grey with moss on what faces up
const fdStone = (hex = 0x8a857c, moss = 0.5) => { const a = flHex(hex), d = flHex(0x5a564f), m = flHex(0x5a7a2e); return (x, y, z, nx, ny) => { const v = 0.5 + 0.5 * flNoise(x * 2.2, y * 2.2, z * 2.2); let c = flMix(d, a, v); return flMix(c, m, flSm(0.55, 0.9, ny) * moss * (0.5 + 0.5 * v)); }; };

// a tube along points (roots, ropes, rails, chains)
const fdTube = (pts, r, seg = 8, rad = 5) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, rad, false);

// ---------- the props (all vertex-coloured, glow parts marked) ----------
function forestDetailProps() {
  const P2 = {};
  // a few mossy pebbles in a little cluster
  const rock = forestLookRock(true, 1), rock0 = forestLookRock(true, 0);
  P2.pebbles = fdJoin([fdX(rock0, 0, 0.05, 0, 0.32, 0.26, 0.28, 0, 0.3), fdX(rock0, 0.45, 0.03, 0.2, 0.2, 0.16, 0.22, 0, 1.2), fdX(rock0, -0.3, 0.02, 0.35, 0.16, 0.12, 0.15, 0, 2.2)]);
  P2.boulder = fdJoin([fdX(forestLookRock(true, 2), 0, 0.2, 0, 1, 0.8, 1)]);
  // a root snaking out of the bank and back in
  P2.root = fdJoin([flMerge([[fdTube([[0, -0.3, 0], [0.9, 0.12, 0.1], [2.0, 0.22, -0.15], [3.1, 0.05, 0.2], [3.9, -0.3, 0.1]], 0.16, 12, 5), (x, y, z, nx, ny) => flMix(flHex(0x7a5a3c, 0.95 + flNoise(x * 3, y, z * 3) * 0.15), flHex(0x4f7a2a), flSm(0.6, 0.95, ny) * 0.6)],
    [fdTube([[1.6, 0.15, 0], [2.0, 0.1, 0.6], [2.3, -0.25, 1.1]], 0.08, 6, 4), fdCol(0x5a3e28)]])]);
  // leaf litter and twigs (flat, just off the ground)
  { const parts = [], r = lookRand('fd-litter'), leaf = new T.CircleGeometry(0.2, 5).rotateX(-Math.PI / 2);
    for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 1.5, c = [0xb8642a, 0xd89a3a, 0x8a5a2a, 0xc8b04a, 0x7a6a3a][i % 5];
      parts.push([leaf, flHex(c, 0.85 + r() * 0.3), flM4(Math.cos(a) * d, 0.02 + i * 0.002, Math.sin(a) * d, 1.3, 1, 0.8, (r() - 0.5) * 0.3, r() * 6.3, (r() - 0.5) * 0.3)]); }
    for (let i = 0; i < 3; i++) parts.push([new T.CylinderGeometry(0.025, 0.035, 1.1, 4), flHex(0x5a4030), flM4((r() - 0.5) * 1.4, 0.05, (r() - 0.5) * 1.4, 1, 1, 1, 0, r() * 6.3, Math.PI / 2)]);
    P2.litter = fdJoin([flMerge(parts)]); }
  // a fallen log: bark, broken ends with rings, moss along the top, shelf fungi and two little toadstools
  { const L = 7, body = flLumpy(new T.CylinderGeometry(0.72, 0.85, L, 10, 3, true).rotateZ(Math.PI / 2), 0.06, 1.4, 3);
    const bark = (x, y, z, nx, ny) => { const g = 0.5 + 0.5 * Math.sin(Math.atan2(z, y) * 9 + flNoise(x * 0.6, y, z) * 3); return flMix(flMix(flHex(0x2e2016), flHex(0x6e4c32), 0.35 + 0.65 * g), flHex(0x4f7a2a), flSm(0.55, 0.9, ny) * 0.8); };
    const ring = (x, y, z) => { const r = Math.hypot(y, z); return flMix(flHex(0x9a6a3a), flHex(0xd8b07a), 0.5 + 0.5 * Math.sin(r * 26)); };
    const parts = [[body, bark], [new T.CircleGeometry(0.72, 12).rotateY(-Math.PI / 2).translate(-L / 2, 0, 0), ring], [new T.CircleGeometry(0.85, 12).rotateY(Math.PI / 2).translate(L / 2, 0, 0), ring]];
    for (let i = 0; i < 4; i++) parts.push([new T.CylinderGeometry(0.42 - i * 0.06, 0.42 - i * 0.06, 0.1, 9, 1, false, 0, Math.PI), fdCol(i % 2 ? 0xe8c890 : 0xd89a4a), flM4(-1.6 + i * 0.5, 0.2 + i * 0.22, 0.8, 1, 1, 1, 0, Math.PI, 0)]);
    P2.logParts = parts; }
  // a stump: flared roots, bark sides, a ringed top with moss (h = height of the top)
  P2.stump = (h = 1.1, r0 = 1.05) => {
    const prof = [[0, 0], [r0 * 1.75, 0], [r0 * 1.4, 0.18 * h], [r0 * 1.08, 0.5 * h], [r0, 0.92 * h], [r0 * 1.02, h], [0, h]].map(([x, y]) => new T.Vector2(x, y));
    const g = flLumpy(new T.LatheGeometry(prof, 14), 0.06, 2, 5);
    return fdJoin([flMerge([[g, (x, y, z, nx, ny) => { if (ny > 0.8 && y > h * 0.9) { const r = Math.hypot(x, z); return flMix(flHex(0x9a6a3a), flHex(0xdcb47c), 0.5 + 0.5 * Math.sin(r * 30)); }
      const a = Math.atan2(z, x), gr = 0.5 + 0.5 * Math.sin(a * 11 + flNoise(x, y * 2, z) * 3); return flMix(flMix(flHex(0x2e2016), flHex(0x6e4c32), 0.3 + 0.7 * gr), flHex(0x4f7a2a), flSm(0.25 * h, 0, y) * 0.7 * (0.5 + 0.5 * Math.sin(a * 2))); }]])]);
  };
  // a cluster of little mushrooms (light: a few hundred of these line the woods)
  { const cheap = (capHex, spotHex) => { const cap = flHex(capHex), sp = flHex(spotHex), prof = []; for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI * 0.5; prof.push(new T.Vector2(Math.sin(a) * 1.0, 1.25 + Math.cos(a) * 0.6)); }
      prof.push(new T.Vector2(0.95, 1.18), new T.Vector2(0.2, 1.22));
      return flMerge([[new T.CylinderGeometry(0.2, 0.28, 1.25, 6, 1, true).translate(0, 0.62, 0), (x, y) => flHex(0xf0e6d2, 0.75 + 0.25 * flSm(0, 1.2, y))],
        [new T.LatheGeometry(prof.reverse(), 9), (x, y, z, nx, ny) => { const spot = flNoise(x * 6, y * 6, z * 6) > 0.45 && ny > 0.3; return spot ? sp : [cap[0] * (0.7 + 0.3 * Math.max(0, ny)), cap[1] * (0.7 + 0.3 * Math.max(0, ny)), cap[2] * (0.7 + 0.3 * Math.max(0, ny))]; }]]); };
    const a = cheap(0xa86a3a, 0xf3e8d0), b = cheap(0xf0ead8, 0xfffaf0), c = cheap(0xd2342a, 0xfbf3e4);
    P2.shrooms = fdJoin([fdX(a, 0, 0, 0, 0.5, 0.55, 0.5), fdX(a, 0.6, 0, 0.3, 0.34, 0.36, 0.34, 0, 1, 0.15), fdX(b, -0.45, 0, 0.35, 0.3, 0.4, 0.3, 0.1, 2), fdX(c, -0.3, 0, -0.45, 0.4, 0.45, 0.4, 0, 0.5)]);
    P2.log = fdJoin([flMerge(P2.logParts).translate(0, 0.6, 0), fdX(a, 1.4, 1.25, 0.1, 0.28, 0.3, 0.28), fdX(b, 1.8, 1.2, -0.2, 0.2, 0.24, 0.2)]); }
  // a picket fence section (4 m along local x)
  { const parts = [], wd = fdWood(0xf2ead8, 9);
    for (const x of [-2, 2]) parts.push([new T.BoxGeometry(0.16, 1.35, 0.16), wd, flM4(x, 0.62, 0)], [new T.ConeGeometry(0.13, 0.2, 4), wd, flM4(x, 1.38, 0, 1, 1, 1, 0, Math.PI / 4, 0)]);
    for (const y of [0.35, 0.9]) parts.push([new T.BoxGeometry(4, 0.1, 0.07), fdWood(0xe2d8c2, 9), flM4(0, y, -0.1)]);
    for (let i = 0; i < 10; i++) { const x = -1.8 + i * 0.4, h = 1.0 + 0.12 * Math.sin(i / 9 * Math.PI); parts.push([new T.BoxGeometry(0.17, h, 0.05), wd, flM4(x, h / 2 - 0.05, 0)], [new T.ConeGeometry(0.12, 0.18, 4), wd, flM4(x, h + 0.03, 0, 1, 1, 0.3, 0, Math.PI / 4, 0)]); }
    P2.picket = fdJoin([flMerge(parts)]); }
  // a split-rail fence section (5 m), grey-brown weathered wood
  { const wd = fdWood(0x8a7560, 5), parts = [];
    for (const x of [-2.5, 2.5]) parts.push([new T.CylinderGeometry(0.13, 0.16, 1.5, 6), wd, flM4(x, 0.7, 0)]);
    for (const [y, s] of [[0.55, 1], [1.1, -1]]) parts.push([fdTube([[-2.65, y, 0.08 * s], [0, y - 0.07, 0.1 * s], [2.65, y, 0.08 * s]], 0.08, 6, 5), wd]);
    P2.rail = fdJoin([flMerge(parts)]); }
  // a lantern post: crooked wooden post, an iron hook, a little lantern with a warm glass
  { const wd = flBarkShade(0x6e4c32, 0x3a2a1c), iron = fdCol(0x2a2a30, 0.05), parts = [], glass = [];
    parts.push([fdTube([[0, 0, 0], [0.08, 1.4, 0.03], [-0.06, 2.8, -0.02], [0.05, 3.9, 0]], 0.11, 8, 6), wd]);
    parts.push([fdTube([[0.05, 3.7, 0], [0.4, 4.15, 0], [0.85, 4.0, 0]], 0.04, 8, 4), iron]);
    parts.push([new T.CylinderGeometry(0.02, 0.02, 0.3, 3), iron, flM4(0.85, 3.85, 0)], [new T.ConeGeometry(0.26, 0.24, 6), iron, flM4(0.85, 3.6, 0)], [new T.CylinderGeometry(0.2, 0.2, 0.06, 6), iron, flM4(0.85, 3.05, 0)]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; parts.push([new T.BoxGeometry(0.03, 0.5, 0.03), iron, flM4(0.85 + Math.cos(a) * 0.2, 3.3, Math.sin(a) * 0.2)]); }
    glass.push([new T.CylinderGeometry(0.18, 0.18, 0.46, 6), flHex(0xffd48a), flM4(0.85, 3.3, 0)]);
    P2.lamp = fdJoin([flMerge(parts), [flMerge(glass), 1]]); }
  // a wishing well: stone ring, wooden posts and roof, a bucket on a rope, dark water
  { const parts = [], wd = fdWood(0x7a5638, 6);
    parts.push([flLumpy(new T.CylinderGeometry(1.7, 1.8, 1.1, 18, 3, true), 0.07, 2.4, 1).translate(0, 0.55, 0), (x, y, z, nx, ny) => { const a = Math.atan2(z, x), row = Math.floor(y / 0.28), b = Math.sin(a * 10 + row * 1.7); return flMix(flHex(0x6a655d), flHex(0xa8a296), b > 0.85 ? 0.1 : 0.55 + 0.3 * flNoise(x * 3, y * 3, z * 3)); }]);
    parts.push([new T.TorusGeometry(1.72, 0.16, 6, 18).rotateX(Math.PI / 2).translate(0, 1.12, 0), fdStone(0x9a948a, 0.6)]);
    parts.push([new T.CircleGeometry(1.6, 18).rotateX(-Math.PI / 2).translate(0, 0.6, 0), flHex(0x1a3a4a)]);
    for (const x of [-1.55, 1.55]) parts.push([new T.BoxGeometry(0.2, 2.8, 0.2), wd, flM4(x, 1.4, 0)]);
    parts.push([new T.CylinderGeometry(0.1, 0.1, 3.3, 6), wd, flM4(0, 2.35, 0, 1, 1, 1, 0, 0, Math.PI / 2)]);
    for (const s of [-1, 1]) parts.push([new T.BoxGeometry(4, 0.1, 1.5, 12, 1, 1), (x, y, z) => { const k = 0.8 + 0.2 * (Math.floor((x + 2) * 3) % 2); return flHex(0xa8462e, k); }, flM4(0, 3.25, s * 0.62, 1, 1, 1, s * 0.62, 0, 0)]);
    parts.push([new T.CylinderGeometry(0.012, 0.012, 1.1, 3), flHex(0xc8b08a), flM4(0.4, 1.8, 0)], [new T.CylinderGeometry(0.22, 0.18, 0.35, 8, 1, true), fdWood(0x8a6a48), flM4(0.4, 1.12, 0)]);
    P2.well = fdJoin([flMerge(parts)]); }
  // a firewood pile
  { const parts = [], ring = (x, y, z, nx) => Math.abs(nx) > 0.8 ? flHex(0xd8a868, 0.85 + 0.15 * Math.sin(Math.hypot(y, z) * 40)) : flHex(0x5a3e28, 0.9 + flNoise(x, y * 4, z * 4) * 0.1);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) parts.push([new T.CylinderGeometry(0.16, 0.16, 1.3, 7).rotateZ(Math.PI / 2), ring, flM4(0, 0.16 + row * 0.28, -0.5 + row * 0.17 + i * 0.34, 1, 1, 1, 0, (i - 1) * 0.06, 0)]);
    P2.wood = fdJoin([flMerge(parts)]); }
  // a pumpkin patch: ribbed pumpkins and broad leaves
  { const pump = s => { let g = new T.SphereGeometry(1, 14, 9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 - 0.09 * Math.abs(Math.cos(a * 4)); p.setXYZ(i, x * k * s, y * 0.66 * s + 0.6 * s, z * k * s); } return g; };
    const pc = (x, y, z) => { const a = Math.atan2(z, x), k = 0.75 + 0.25 * Math.abs(Math.sin(a * 4 + Math.PI / 2)); return flHex(0xe8782a, k); };
    const parts = [], r = lookRand('fd-pump');
    for (let i = 0; i < 5; i++) { const a = i * 1.3, d = i ? 1.2 + r() * 0.6 : 0, s = 0.5 + r() * 0.35; parts.push([pump(1), pc, flM4(Math.cos(a) * d, 0, Math.sin(a) * d, s, s, s, 0, r() * 3)], [new T.CylinderGeometry(0.05, 0.08, 0.3, 5), flHex(0x5a6a2a), flM4(Math.cos(a) * d, 1.3 * s * 0.98, Math.sin(a) * d, 1, 1, 1, 0.3, 0, 0.2)]); }
    for (let i = 0; i < 8; i++) { const a = i * 0.8 + 0.4, d = 0.8 + r() * 1.4; parts.push([new T.CircleGeometry(0.45, 6).rotateX(-Math.PI / 2), flHex(0x4f8a2a, 0.8 + r() * 0.3), flM4(Math.cos(a) * d, 0.12, Math.sin(a) * d, 1, 1, 1, (r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6)]); }
    P2.pumpkins = fdJoin([flMerge(parts)]); }
  // a beehive (skep): coiled straw dome on a stand
  { const prof = []; for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new T.Vector2(0.75 * Math.sin(Math.acos(t * 0.95)) + 0.05, t * 1.2)); }
    P2.hive = fdJoin([flMerge([[new T.LatheGeometry(prof, 12).translate(0, 0.7, 0), (x, y) => flHex(0xd8b05a, 0.75 + 0.25 * Math.abs(Math.sin(y * 28)))], [new T.BoxGeometry(1.3, 0.1, 1.3), fdWood(0x8a6a48), flM4(0, 0.65, 0)],
      [new T.BoxGeometry(0.1, 0.65, 0.1), fdWood(0x6a4a32), flM4(0.5, 0.3, 0.5)], [new T.BoxGeometry(0.1, 0.65, 0.1), fdWood(0x6a4a32), flM4(-0.5, 0.3, -0.5)], [new T.BoxGeometry(0.1, 0.65, 0.1), fdWood(0x6a4a32), flM4(0.5, 0.3, -0.5)], [new T.BoxGeometry(0.1, 0.65, 0.1), fdWood(0x6a4a32), flM4(-0.5, 0.3, 0.5)],
      [new T.CircleGeometry(0.14, 8), flHex(0x2a1a0a), flM4(0, 0.85, 0.79)]])]); }
  // reeds and cattails
  { const parts = [], r = lookRand('fd-reed'), blade = new T.PlaneGeometry(0.1, 2.2, 1, 4).translate(0, 1.1, 0), bp = blade.attributes.position;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i), t = y / 2.2; bp.setXYZ(i, bp.getX(i) * (1 - t * 0.8), y, t * t * 0.5); }
    for (let i = 0; i < 11; i++) parts.push([blade, (x, y) => flMix(flHex(0x3a5a22), flHex(0x9aaa5a), flSm(0, 2.2, y)), flM4((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7, 1, 0.7 + r() * 0.6, 1, 0, r() * 6.3, 0)]);
    for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.6, z = (r() - 0.5) * 0.6, h = 1.8 + r() * 0.8; parts.push([new T.CylinderGeometry(0.02, 0.025, h, 3), flHex(0x5a6a2a), flM4(x, h / 2, z)], [new T.CylinderGeometry(0.075, 0.075, 0.42, 6), flHex(0x5a3218), flM4(x, h - 0.15, z)]); }
    P2.reeds = fdJoin([flMerge(parts)]); }
  // lily pads (one with a pink flower)
  { const pad = new T.CircleGeometry(1, 14, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2);
    const pc = (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z), v = Math.abs(Math.sin(a * 7)) < 0.08 ? 0.75 : 1; return flHex(0x4f8a2a, v * (0.85 + r * 0.2)); };
    const fl = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; fl.push([new T.ConeGeometry(0.12, 0.45, 4), flHex(i % 2 ? 0xffb8d8 : 0xffe0ee), flM4(Math.cos(a) * 0.16, 0.18, Math.sin(a) * 0.16, 1, 1, 0.5, Math.sin(a) * 0.7, -a, -Math.cos(a) * 0.7)]); }
    fl.push([new T.SphereGeometry(0.09, 6, 4), flHex(0xffd447), flM4(0, 0.15, 0)]);
    P2.lily = fdJoin([flMerge([[pad, pc], [pad, pc, flM4(1.6, 0.01, 0.6, 0.6, 1, 0.6, 0, 2, 0)], [pad, pc, flM4(-0.9, 0.005, 1.4, 0.75, 1, 0.75, 0, 4, 0)]])]);
    P2.lilyF = fdJoin([flMerge([[pad, pc, flM4(0, 0, 0, 0.8, 1, 0.8)], ...fl.map(([g, c, m]) => [g, c, m.premultiply(flM4(0.1, 0.02, 0))])])]); }
  // standing stone with a glowing rune
  { let g = new T.CylinderGeometry(0.55, 0.85, 5, 7, 8).translate(0, 2.3, 0); const gp = g.attributes.position;
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i), t = y / 4.8; gp.setXYZ(i, x * 1.35 * (1 + 0.12 * Math.sin(y * 1.3)), y + (t > 0.95 ? -Math.abs(x) * 0.5 : 0), z * 0.85); }
    g = flLumpy(g, 0.12, 1.4, 7);
    P2.stone = fdJoin([flMerge([[g, fdStone(0x9a948a, 0.4)]]), [flMerge([[new T.RingGeometry(0.22, 0.32, 10), flHex(0x7fe7ff), flM4(0, 3.1, 0.52)], [new T.PlaneGeometry(0.08, 0.9), flHex(0x7fe7ff), flM4(0, 2.6, 0.52)]]), 1]]); }
  // a glowing crystal cluster
  { const parts = [], r = lookRand('fd-crys');
    for (let i = 0; i < 6; i++) { const h = 0.8 + r() * 1.8, w = 0.18 + r() * 0.16, a = r() * 6.3, d = i ? 0.3 + r() * 0.4 : 0, tilt = i ? 0.25 + r() * 0.35 : 0.05;
      const m = flM4(Math.cos(a) * d, 0, Math.sin(a) * d, 1, 1, 1, Math.sin(a) * tilt, a, -Math.cos(a) * tilt);
      parts.push([new T.CylinderGeometry(w, w * 1.1, h, 6).translate(0, h / 2, 0), (x, y) => flMix([0.9, 0.95, 1.0], [1, 1, 1], flSm(0, h, y)), m], [new T.ConeGeometry(w, w * 2.2, 6).translate(0, h + w * 1.1, 0), () => [1, 1, 1], m]); }
    P2.crystal = fdJoin([[flMerge(parts), 0.6], fdX(rock, 0, 0, 0, 0.7, 0.35, 0.7)]); }
  // a hanging lantern (hangs down from 0: chain then lantern)
  { const iron = fdCol(0x2a2a30, 0.05);
    P2.hangLamp = fdJoin([flMerge([[new T.CylinderGeometry(0.02, 0.02, 1.6, 3), iron, flM4(0, -0.8, 0)], [new T.ConeGeometry(0.32, 0.3, 6), iron, flM4(0, -1.7, 0)], [new T.CylinderGeometry(0.24, 0.24, 0.07, 6), iron, flM4(0, -2.4, 0)]]),
      [flMerge([[new T.CylinderGeometry(0.22, 0.2, 0.55, 6), flHex(0xffc870), flM4(0, -2.1, 0)]]), 1]]); }
  return P2;
}

// ---------- bigger set pieces, built once each ----------
// a treehouse tree: tall trunk, canopy above, a round platform at hp with a little hut, railing, lantern
function fdTreehouse(hp, face, roofHex) {
  const parts = [], glow = [], bark = flBarkShade(0x6e4c32, 0x2e2016), plank = fdWood(0xa8804e, 7), roof = flHex(roofHex);
  parts.push([new T.CylinderGeometry(0.75, 1.35, hp + 12, 10, 6, true).translate(0, (hp + 12) / 2, 0), bark]);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.5; parts.push([new T.ConeGeometry(0.5, 2.4, 5, 1, true), bark, flM4(Math.cos(a) * 1.1, 0.7, Math.sin(a) * 1.1, 1, 1, 1, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9)]); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; parts.push([fdTube([[Math.cos(a) * 0.9, hp - 3, Math.sin(a) * 0.9], [Math.cos(a) * 2.2, hp - 1.2, Math.sin(a) * 2.2], [Math.cos(a) * 3, hp - 0.15, Math.sin(a) * 3]], 0.12, 6, 4), bark]); }
  // platform + railing
  parts.push([new T.CylinderGeometry(3.4, 3.4, 0.3, 20), (x, y, z) => { const a = Math.atan2(z, x); return flHex(0xa8804e, 0.82 + 0.18 * (Math.floor(a * 6) % 2 ? 1 : 0.8) + flNoise(x * 2, 0, z * 2) * 0.06); }, flM4(0, hp, 0)]);
  parts.push([new T.TorusGeometry(3.25, 0.06, 4, 24).rotateX(Math.PI / 2), plank, flM4(0, hp + 1.0, 0)]);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; if (Math.abs(Math.sin(a - face)) < 0.2 && Math.cos(a - face) > 0) continue; parts.push([new T.BoxGeometry(0.08, 1.0, 0.08), plank, flM4(Math.cos(a) * 3.25, hp + 0.55, Math.sin(a) * 3.25)]); }
  // hut: plank walls, round door, round windows, shingled cone roof with a curl
  const hut = 1.75, wh = 2.5;
  parts.push([new T.CylinderGeometry(hut * 0.92, hut, wh, 16, 2, true), (x, y, z) => { const a = Math.atan2(z, x), k = 0.82 + 0.18 * (Math.floor(a * 16 / Math.PI) % 2 ? 1 : 0.85); return flHex(0xc49a62, k); }, flM4(0, hp + 0.15 + wh / 2, 0)]);
  const rp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; rp.push(new T.Vector2(2.5 * (1 - t) ** 1.2 + 0.02, hp + 0.15 + wh - 0.15 + t * 2.5 + (1 - t) ** 6 * -0.3)); }
  parts.push([new T.LatheGeometry(rp.reverse(), 16), (x, y, z) => flMix(roof, [roof[0] * 0.6, roof[1] * 0.6, roof[2] * 0.6], Math.floor((y - hp) * 3.2) % 2 ? 0.25 : 0)]);
  parts.push([new T.CylinderGeometry(0.03, 0.03, 0.6, 3), flHex(0xffd447), flM4(0, hp + wh + 2.75, 0)], [new T.PlaneGeometry(0.5, 0.3), flHex(0xffd447), flM4(0.25, hp + wh + 2.9, 0)]);
  const out = (u, y) => [Math.cos(face + u) * (hut + 0.03), y, Math.sin(face + u) * (hut + 0.03)];
  { const [x, y, z] = out(0, hp + 1.1); parts.push([new T.CircleGeometry(0.55, 12, 0, Math.PI).translate(0, 0.35, 0), flHex(0x6b4224), flM4(x, y, z, 1, 1, 1, 0, Math.PI / 2 - face, 0)], [new T.PlaneGeometry(1.1, 0.7), flHex(0x6b4224), flM4(x, y - 0.0, z, 1, 1, 1, 0, Math.PI / 2 - face, 0)]); }
  for (const u of [-1.1, 1.1, Math.PI]) { const [x, y, z] = out(u, hp + 1.9); glow.push([new T.CircleGeometry(0.32, 10), flHex(0xffd27a), flM4(x, y, z, 1, 1, 1, 0, Math.PI / 2 - face - u, 0)]); parts.push([new T.TorusGeometry(0.34, 0.06, 4, 10), plank, flM4(x, y, z, 1, 1, 1, 0, Math.PI / 2 - face - u, 0)]); }
  // canopy clumps above the hut (white: the season tints them)
  const leaf = [];
  for (let i = 0; i < 8; i++) { const a = i * 2.4, d = i ? 2.5 + (i % 3) * 1.2 : 0, y = hp + 9 + (i % 4) * 1.6 - d * 0.3, r = 3.2 + (i % 3) * 0.7; leaf.push([flLumpy(new T.IcosahedronGeometry(r, 2), r * 0.22, 1.6 / r * 1.6, i * 3.3), flLeafShade(0, hp + 10, 0, 6), flM4(Math.cos(a) * d, y, Math.sin(a) * d, 1, 0.82, 1), [[Math.cos(a) * d, y, Math.sin(a) * d, 0.6], [0, hp + 9, 0, 0.4]]]); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.8; parts.push([fdTube([[0, hp + 6, 0], [Math.cos(a) * 2, hp + 8, Math.sin(a) * 2], [Math.cos(a) * 3.5, hp + 9.5, Math.sin(a) * 3.5]], 0.2, 6, 4), bark]); }
  return { body: fdJoin([flMerge(parts), [flMerge(glow), 1]]), leaf: flMerge(leaf) };
}
// a rope bridge from a to b ([x, y, z]), sagging in the middle
function fdBridge(a, b, sag = 1.6) {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), parts = [], rope = fdCol(0xc8b08a, 0.05), plank = fdWood(0x9a7448, 8);
  const at = t => [t * L, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t)];
  const n = Math.round(L / 0.55);
  for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = at(t), r = Math.sin(i * 7.3) * 0.04; parts.push([new T.BoxGeometry(0.4, 0.07, 1.5), plank, flM4(x, y, 0, 1, 1, 1, r, 0, 0)]); }
  for (const s of [-0.78, 0.78]) {
    const low = [], high = []; for (let i = 0; i <= 16; i++) { const [x, y] = at(i / 16); low.push([x, y + 0.05, s]); high.push([x, y + 1.1 + 0.35 * 4 * (i / 16) * (1 - i / 16), s]); }
    parts.push([fdTube(low, 0.035, 32, 4), rope], [fdTube(high, 0.045, 32, 4), rope]);
    for (let i = 1; i < 16; i += 2) { const [x, y] = at(i / 16); parts.push([new T.CylinderGeometry(0.02, 0.02, 1.05 + 0.35 * 4 * (i / 16) * (1 - i / 16), 3), rope, flM4(x, y + 0.6, s)]); }
  }
  const g = flMerge(parts); g.applyMatrix4(flM4(a[0], 0, a[2], 1, 1, 1, 0, ry, 0)); g.computeBoundingSphere();
  return fdJoin([g]);
}
// a water mill: stone ground floor, timber-framed upper floor, tiled roof, chimney; the wheel is separate (it turns)
function fdMill() {
  const parts = [], glow = [], stone = (x, y, z) => { const row = Math.floor(y / 0.45), b = Math.sin((x + z) * 2.2 + row * 1.9); return flMix(flHex(0x6a655d), flHex(0xaaa498), b > 0.9 || (y % 0.45) < 0.05 ? 0.15 : 0.5 + 0.3 * flNoise(x * 2, y * 2, z * 2)); };
  parts.push([flLumpy(new T.BoxGeometry(9, 4, 7, 6, 3, 5), 0.06, 1.6, 2).translate(0, 2, 0), stone]);
  parts.push([new T.BoxGeometry(9.4, 3.6, 7.4, 30, 12, 24), (x, y, z) => { const md = (v, m) => ((v % m) + m) % m, ax = Math.abs(x) > 4.6 ? z + 3.7 : x + 4.7, beam = Math.abs(md(ax, 1.55) - 0.77) > 0.64 || Math.abs(y - 5.8) > 1.55 || Math.abs(y - 5.8) < 0.08; return beam ? flHex(0x4a3020) : flHex(0xf0e2c4, 0.95 + flNoise(x, y, z) * 0.05); }, flM4(0, 5.8, 0)]);
  for (const s of [-1, 1]) parts.push([new T.BoxGeometry(10.4, 0.3, 5.0, 1, 1, 14), (x, y, z) => flHex(0xb0503a, 0.75 + 0.25 * (Math.floor(z * 2.5 + 100) % 2) + flNoise(x, y, z) * 0.05), flM4(0, 9.15, s * 2.05, 1, 1, 1, s * 0.62, 0, 0)]);
  { const tri = new T.Shape([new T.Vector2(-3.8, 0), new T.Vector2(3.8, 0), new T.Vector2(0, 3.0)]), gab = new T.ShapeGeometry(tri); for (const s of [-1, 1]) parts.push([gab, flHex(0xe8dcc0), flM4(s * 4.7, 7.6, 0, 1, 1, 1, 0, s * Math.PI / 2, 0)]); }
  parts.push([flLumpy(new T.BoxGeometry(1.1, 3, 1.1, 2, 4, 2), 0.04, 2, 3), stone, flM4(2.6, 10.6, -1.4)]);
  parts.push([new T.BoxGeometry(1.4, 2.4, 0.15), fdWood(0x6b4224), flM4(-2, 1.2, 3.55)]);
  for (const x of [-2.5, 0.5, 3]) glow.push([new T.PlaneGeometry(0.9, 1.1), flHex(0xffd27a), flM4(x, 5.9, 3.72)]);
  for (const z of [-1.5, 1.5]) glow.push([new T.PlaneGeometry(0.9, 1.1), flHex(0xffd27a), flM4(-4.72, 5.9, z, 1, 1, 1, 0, -Math.PI / 2, 0)]);
  parts.push([new T.BoxGeometry(0.5, 0.5, 2.4), fdWood(0x4a3020), flM4(0, 3.2, -4.6)]); // the wheel's axle box
  const body = fdJoin([flMerge(parts), [flMerge(glow), 1]]);
  const w = [], wd = fdWood(0x7a5638, 5), R = 3.6;
  for (const s of [-0.55, 0.55]) w.push([new T.TorusGeometry(R, 0.14, 5, 28), wd, flM4(0, 0, s)]);
  for (let i = 0; i < 8; i++) w.push([new T.BoxGeometry(0.14, R * 2, 0.14), wd, flM4(0, 0, 0, 1, 1, 1, 0, 0, i / 8 * Math.PI)]);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; w.push([new T.BoxGeometry(0.9, 0.08, 1.3), fdWood(0x6a4a32, 5), flM4(Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), 0, 1, 1, 1, 0, 0, a + Math.PI / 2)]); }
  w.push([new T.CylinderGeometry(0.35, 0.35, 1.6, 8).rotateX(Math.PI / 2), fdCol(0x3a3a3a)]);
  return { body, wheel: fdJoin([flMerge(w)]), R };
}
// a windmill: stone foot, white tower, thatched cap; sails separate (they turn)
function fdWindmill() {
  const parts = [], glow = [], prof = [[0, 0], [4.4, 0], [4.2, 2], [3.4, 11], [3.0, 15], [0, 15]].map(([x, y]) => new T.Vector2(x, y));
  parts.push([new T.LatheGeometry(prof, 18), (x, y, z) => y < 2 ? flMix(flHex(0x7a756c), flHex(0xa8a296), 0.5 + 0.5 * flNoise(x * 2, y * 2, z * 2)) : flHex(0xf4ecdc, 0.92 + 0.08 * flNoise(x, y * 0.6, z))]);
  const cp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; cp.push(new T.Vector2(3.6 * Math.cos(t * Math.PI / 2) + 0.01, 14.6 + 4 * Math.sin(t * Math.PI / 2))); }
  parts.push([flLumpy(new T.LatheGeometry(cp, 18), 0.12, 1.5, 4), (x, y) => flHex(0xc8a050, 0.8 + 0.2 * Math.abs(Math.sin(y * 9)))]);
  parts.push([new T.BoxGeometry(1.5, 2.6, 0.2), fdWood(0x6b4224), flM4(0, 1.3, 4.3)]);
  for (const y of [5.5, 9.5]) glow.push([new T.CircleGeometry(0.55, 12), flHex(0xffd27a), flM4(0, y, 4.0 - (y - 2) * 0.083, 1, 1, 1, -0.08, 0, 0)]);
  parts.push([new T.TorusGeometry(3.9, 0.08, 4, 24).rotateX(Math.PI / 2), fdWood(0x6b4224), flM4(0, 7.2, 0)]);
  parts.push([new T.CylinderGeometry(4.0, 4.0, 0.2, 24), fdWood(0x8a6a48), flM4(0, 7.1, 0)]);
  const body = fdJoin([flMerge(parts), [flMerge(glow), 1]]);
  const s = [], wd = fdWood(0x8a6a48, 4), cloth = fdCol(0xf2ead8, 0.06, 3);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, m = flM4(0, 0, 0, 1, 1, 1, 0, 0, a);
    s.push([new T.BoxGeometry(0.28, 9.5, 0.2).translate(0, 5, 0), wd, m], [new T.BoxGeometry(1.6, 7.5, 0.06).translate(0.95, 5.6, 0.12), cloth, m]);
    for (let j = 0; j < 7; j++) s.push([new T.BoxGeometry(1.9, 0.07, 0.1).translate(0.9, 2.2 + j * 1.15, 0.16), wd, m]); }
  s.push([new T.CylinderGeometry(0.5, 0.6, 1.2, 10).rotateX(Math.PI / 2), fdCol(0x4a3a2a)]);
  return { body, sails: fdJoin([flMerge(s)]) };
}
// a fairy-tale castle for the far hills (big: it has to read from a long way off)
function fdCastle() {
  const parts = [], glow = [], wall = (x, y, z) => flHex(0xeee6f2, 0.86 + 0.14 * flNoise(x * 0.3, y * 0.3, z * 0.3)), roof = c => (x, y) => flHex(c, 0.85 + 0.15 * Math.sin(y * 2));
  const tower = (x, z, r, h, rc) => { parts.push([new T.CylinderGeometry(r, r * 1.08, h, 14), wall, flM4(x, h / 2, z)], [new T.CylinderGeometry(r * 1.18, r * 1.05, 1.6, 14), wall, flM4(x, h + 0.4, z)], [new T.ConeGeometry(r * 1.35, r * 3.4, 14), roof(rc), flM4(x, h + 1.2 + r * 1.7, z)],
    [new T.CylinderGeometry(0.15, 0.15, 5, 3), flHex(0x555555), flM4(x, h + 1.2 + r * 3.4 + 2, z)], [new T.PlaneGeometry(3.2, 1.8), flHex(0xffd447), flM4(x + 1.6, h + 1.2 + r * 3.4 + 3.4, z)]);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; glow.push([new T.PlaneGeometry(0.9, 1.8), flHex(0xffd27a), flM4(x + Math.cos(a) * (r + 0.05), h * (0.45 + i * 0.15), z + Math.sin(a) * (r + 0.05), 1, 1, 1, 0, Math.PI / 2 - a, 0)]); } };
  tower(0, 0, 7, 46, 0x3a6ad0); tower(-22, -14, 4.5, 30, 0x4a7ae0); tower(22, -14, 4.5, 30, 0x4a7ae0); tower(-24, 14, 4.5, 26, 0xd04a6a); tower(24, 14, 4.5, 26, 0xd04a6a); tower(9, 8, 3, 56, 0x7a4ad0);
  for (const [a, b] of [[[-22, -14], [22, -14]], [[-24, 14], [24, 14]], [[-22, -14], [-24, 14]], [[22, -14], [24, 14]]]) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    parts.push([new T.BoxGeometry(L, 16, 3), wall, flM4((a[0] + b[0]) / 2, 8, (a[1] + b[1]) / 2, 1, 1, 1, 0, ry, 0)]);
    for (let i = 0; i < L / 3; i++) parts.push([new T.BoxGeometry(1.6, 1.8, 3.2), wall, flM4(a[0] + dx * (i + 0.5) / Math.ceil(L / 3), 16.8, a[1] + dz * (i + 0.5) / Math.ceil(L / 3), 1, 1, 1, 0, ry, 0)]); }
  parts.push([new T.BoxGeometry(26, 30, 16), wall, flM4(0, 15, -2)], [new T.BoxGeometry(27, 0.1, 17), wall, flM4(0, 30, -2)]);
  for (const s of [-1, 1]) parts.push([new T.BoxGeometry(27, 0.8, 10), roof(0x3a6ad0), flM4(0, 33, -2 + s * 4.2, 1, 1, 1, s * 0.75, 0, 0)]);
  glow.push([new T.CircleGeometry(3, 16, 0, Math.PI), flHex(0xffd27a), flM4(0, 8, 14.6)], [new T.PlaneGeometry(6, 8), flHex(0xffd27a), flM4(0, 4, 14.6)]);
  return fdJoin([flMerge(parts), [flMerge(glow), 0.8]]);
}
// a striped hot-air balloon
function fdBalloon(c1, c2) {
  const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * Math.PI; prof.push(new T.Vector2(Math.max(0.6, Math.sin(a) * 6 * (1 - 0.35 * (1 - t) ** 3)), -Math.cos(a) * 7.5 + (t < 0.3 ? (0.3 - t) * 3 : 0))); }
  const A = flHex(c1), B = flHex(c2);
  return fdJoin([flMerge([[new T.LatheGeometry(prof, 24), (x, y, z, nx, ny) => { const a = Math.atan2(z, x); return flMix(Math.floor((a + Math.PI) / (Math.PI / 6)) % 2 ? A : B, [1, 1, 1], 0.1 * Math.max(0, ny)); }],
    [new T.BoxGeometry(1.6, 1.2, 1.6), fdWood(0x8a6a48, 9), flM4(0, -10.6, 0)], ...[0, 1, 2, 3].map(i => [new T.CylinderGeometry(0.04, 0.04, 3.3, 3), flHex(0x5a4a3a), flM4(Math.cos(i * 1.57 + 0.78) * 0.85, -8.6, Math.sin(i * 1.57 + 0.78) * 0.85)])])]);
}

// a giant pinecone for the weapon hideouts (28-forest.js): woody scales in a spiral round a core, lying on its side
function forestDetailPinecone() {
  const parts = [[new T.SphereGeometry(1, 10, 8), flHex(0x4a3020), flM4(0, 3.2, 0, 1.1, 2.9, 1.1)]], n = 130;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = i * 2.39996, y = 0.5 + t * 5.6, R = 0.35 + 1.45 * Math.sin(Math.PI * (0.12 + 0.8 * (1 - t) ** 0.8)) ** 0.8, s = 0.45 + 0.5 * Math.sin(Math.PI * (0.1 + 0.85 * (1 - t)));
    const m = new T.Matrix4().compose(new T.Vector3(Math.cos(a) * R * 0.8, y, Math.sin(a) * R * 0.8), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(Math.cos(a), -1.0, Math.sin(a)).normalize()), new T.Vector3(s * 1.0, s * 0.75, s * 0.45));
    parts.push([new T.SphereGeometry(0.75, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.4, 0), (x, y2, z, nx, ny) => flMix(flHex(0x5a3a1e), flHex(0xa8743f), flSm(-0.2, 0.6, ny) * 0.7 + 0.15), m]); }
  return flMerge(parts, true).translate(0, -0.7, 0);
}

// ---------- placing it all ----------
function forestDetailBuild() {
  const F = FOREST, C = TUNING.forestDetail; if (!C.on || !F.gH) return;
  const low = settings.gfx === 'low', gH = F.gH, r = lookRand('forest-detail'), lake = F.lake, oak = F.oak, lion = F.lion;
  const D = FOREST_DETAIL; D.tris = {}; D.spots = {}; D.spin = []; D.bob = []; D.summer = []; D.n = {}; D.lights = null;
  const mat = lookMat({ roughness: 0.85 }); D.mat = mat;
  const matDS = lookMat({ roughness: 0.9, side: T.DoubleSide }); D.matDS = matDS;
  const PR = forestDetailProps(), grp = trackGroup;
  const kAt = d => ((Math.round(d / SPACING) % N) + N) % N, sec = n => F.S[n];
  const kF = kAt(sec('Babbling Brook').from + F.ford), falls = { x: F.brook[4][0] - NRM[kF].x * 6, z: F.brook[4][1] - NRM[kF].z * 6 };
  const inVillage = k => { const d = k * SPACING; return d < 190 || d > F.L - 190; };
  const inSec = (k, name) => forestIn(k, name) >= 0;
  // clear of the road and its banks, the water, the oak, the lion and the falls
  const clear = (x, z, m = 3) => { const nk = nearestOnTrack(x, z), lat = forestLat(x, z, nk.i), [lo, hi] = forestLanes(nk.i);
    if (nk.d < 70 && lat > lo - m && lat < hi + m) return false;
    return lake.d(x, z) > 1.13 && F.brookD(x, z) > 9 && Math.hypot(x - oak.x, z - oak.z) > 24 && Math.hypot(x - lion.x, z - lion.z) > 16 && Math.hypot(x - falls.x, z - falls.z) > 26; };
  const at = (k, lat, along = 0) => { const x = P[k].x + NRM[k].x * lat + TAN[k].x * along, z = P[k].z + NRM[k].z * lat + TAN[k].z * along; return [x, gH(x, z), z]; };
  const yawAlong = k => Math.atan2(-TAN[k].z, TAN[k].x); // local x along the road
  const lists = {}, put = (name, q) => (lists[name] || (lists[name] = [])).push(q);
  // take trees, bushes and flowers out of a set piece's footprint (instances shrunk to nothing)
  const own = new Set(), cleared = [];
  const clearOut = (x, z, rad) => cleared.push([x, z, rad]);
  const spot = (name, x, z, toX, toZ) => { D.spots[name] = { x, z, a: Math.atan2(toZ - z, toX - x) }; };
  const one = (geo, x, y, z, ry = 0, s = 1, m = mat) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; grp.add(o); own.add(o); return o; };

  // --- the road's edges: pebbles, roots, leaf litter, all the way round (not in the village street or the hollow log) ---
  for (let d = 0; d < F.L; d += low ? 5 : 2.2) {
    const k = kAt(d); if (forestIn(k, 'Squirrel Woods') >= 0 && Math.abs(forestIn(k, 'Squirrel Woods') - F.hollowLog) < F.hollowLen / 2 + 4) continue;
    const brook = forestIn(k, 'Babbling Brook'); if (brook >= 0 && Math.abs(brook - F.ford) < 14) continue;
    for (const sd of [-1, 1]) {
      const hi = forestLanes(k)[1], edge = sd < 0 ? -F.road : F.road;
      if (r() < 0.55) { const [x, y, z] = at(k, edge + sd * (0.35 + r() * 1.4), (r() - 0.5) * 2); if (lake.d(x, z) > 1.1 && F.brookD(x, z) > 8) put('pebbles', [x, y - 0.03, z, r() * 6.3, 0.7 + r() * 0.8]); }
      if (!inVillage(k) && r() < 0.05) { const [x, y, z] = at(k, edge + sd * (1.6 + r() * 1.5), 0); if (lake.d(x, z) > 1.1 && F.brookD(x, z) > 8) put('root', [x, y - 0.05, z, yawAlong(k) + (r() - 0.5) * 0.8 + (sd > 0 ? Math.PI : 0), 0.8 + r() * 0.5]); }
      if (!low && r() < 0.3) { const [x, y, z] = at(k, sd * (F.road + 1 + r() * (hi - F.road + 6)), 0); if (lake.d(x, z) > 1.1 && F.brookD(x, z) > 8) put('litter', [x, y + 0.04, z, r() * 6.3, 0.8 + r() * 0.8]); }
    }
  }
  // --- the forest floor between the banks and the trees ---
  for (let q = 0; q < (low ? 500 : 1400); q++) {
    const k = Math.floor(r() * N), sd = r() < 0.5 ? -1 : 1, woods = !inVillage(k) && !inSec(k, 'Deer Meadow');
    const lat = sd * (F.verge + 4 + Math.pow(r(), 1.3) * 55), [x, y, z] = at(k, lat, (r() - 0.5) * 6); if (!clear(x, z, 4)) continue;
    const v = r();
    if (woods && v < 0.12) put('log', [x, y - 0.1, z, r() * 6.3, 0.8 + r() * 0.5]);
    else if (woods && v < 0.24) put('stump', [x, y - 0.05, z, r() * 6.3, 0.7 + r() * 0.6]);
    else if (v < 0.4) put('shrooms', [x, y, z, r() * 6.3, 0.8 + r() * 0.9]);
    else if (v < 0.8) put('boulder', [x, y, z, r() * 6.3, 0.8 + r() * 1.8]);
    else if (woods && !low) put('litter', [x, y + 0.04, z, r() * 6.3, 1.2 + r()]);
  }

  // --- Toadstool Village: picket fences, lantern posts, a wishing well, log piles, pumpkin patches ---
  for (let d = -170; d < 180; d += 4.2) { const k = kAt(d); if (forestIn(k, 'Toadstool Village') < 0 && forestIn(k, 'Toadstool Village ') < 0) continue;
    for (const sd of [-1, 1]) { const [x, y, z] = at(k, sd * (F.verge + 3)); if (clear(x, z, 0.5) && (Math.floor(d / 4.2) + (sd > 0 ? 3 : 0)) % 9 !== 0) put('picket', [x, y - 0.05, z, yawAlong(k), 1.05]); } }
  for (let d = -180; d < 190; d += 26) { const k = kAt(d); for (const sd of [-1, 1]) { const [x, y, z] = at(k, sd * (F.verge + 1.5)); put('lamp', [x, y - 0.05, z, yawAlong(k) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2), 1.15]); } }
  { const k = kAt(110); let best = null; for (const lat of [40, 48, 56, -40, -48, -56]) { const [x, y, z] = at(k, lat); if (clear(x, z, 4) && !best) best = [x, y, z]; }
    if (best) { one(PR.well, best[0], best[1] - 0.1, best[2], r() * 6, 1.2); clearOut(best[0], best[2], 3.5); D.n.well = 1; spot('well', best[0], best[2], P[k].x, P[k].z); } }
  for (let q = 0; q < 40 && (lists.wood || []).length + (lists.pumpkins || []).length < 18; q++) { const d = (r() - 0.5) * 360, k = kAt(d), sd = r() < 0.5 ? -1 : 1, [x, y, z] = at(k, sd * (F.verge + 8 + r() * 26), (r() - 0.5) * 8); if (!clear(x, z, 5)) continue;
    put(r() < 0.5 ? 'wood' : 'pumpkins', [x, y - 0.05, z, r() * 6.3, 0.9 + r() * 0.4]); }

  // --- Squirrel Woods: two treehouses facing each other with a rope bridge over the road ---
  { const s = sec('Squirrel Woods'), hp = 12, roofs = [[0xc8402a, 0x2f86c8], [0x8a4fc4, 0xe8a12a]];
    [165, 235].forEach((a, i) => { const k = kAt(s.from + a), ends = [];
      for (const sd of [-1, 1]) { const lat = sd * (F.verge + 10), [x, y, z] = at(k, lat), face = Math.atan2(-NRM[k].z * sd, -NRM[k].x * sd); // face: the hut's door looks at the road
        const th = fdTreehouse(hp, face, roofs[i][sd > 0 ? 1 : 0]); one(th.body, x, y - 0.3, z);
        const lm = forestLookLeafy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 1); lm.userData.keep = true; F.live.canopy.push({ mat: lm, ci: (i * 2 + (sd > 0 ? 1 : 0)) % 5 });
        const lf = new T.Mesh(th.leaf, lm); lf.position.set(x, y - 0.3, z); lf.castShadow = lf.receiveShadow = true; grp.add(lf); own.add(lf);
        if (!D.spots.treehouse) spot('treehouse', x, z, P[k].x, P[k].z); clearOut(x, z, 8); ends.push([x - NRM[k].x * sd * 3.3, y - 0.3 + hp + 0.15, z - NRM[k].z * sd * 3.3]); }
      one(fdBridge(ends[0], ends[1], 1.8), 0, 0, 0); });
    D.n.treehouses = 4; }
  // the hollow log's inside: wood grain and growth rings instead of flat tan, glowing fungi shelves, hanging roots, moss
  if (F.hollowInner) {
    const t = lookTex(256, 512, (g, w, h) => { g.fillStyle = '#c49a68'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { const x = r() * w; g.strokeStyle = `rgba(${r() < 0.5 ? '120,80,45' : '230,200,150'},${0.25 + r() * 0.3})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.03 + i) * 6, y); g.stroke(); }
      for (let i = 0; i < 8; i++) { const x = r() * w, y = r() * h; g.fillStyle = 'rgba(110,70,35,.22)'; g.beginPath(); g.ellipse(x, y, 3 + r() * 3, 14 + r() * 12, 0, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,140,60,${0.2 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, (r() < 0.5 ? r() * 0.12 : 0.88 + r() * 0.12) * h, 6 + r() * 14, 4 + r() * 8, 0, 0, 7); g.fill(); } }, true);
    t.repeat.set(3, 1); F.hollowInner.material = new T.MeshStandardMaterial({ map: t, color: 0xffffff, roughness: 0.9, side: T.BackSide });
    const kk = F.hollowLogK, R = F.hollowR, p = P[kk], ry = Math.atan2(TAN[kk].x, TAN[kk].z), cy = p.y + R - 2.6, parts = [];
    for (let i = 0; i < 16; i++) { const z = -F.hollowLen / 2 + 2 + i * (F.hollowLen - 4) / 15, a0 = -0.2 + r() * 0.5, a = i % 2 ? a0 : Math.PI - a0; // shelf fungi on the walls, above the cars
      for (let j = 0; j < 3; j++) parts.push([new T.CylinderGeometry(0.9 - j * 0.2, 0.9 - j * 0.2, 0.14, 10, 1, false, 0, Math.PI), flHex([0x7fe7ff, 0xc58cff, 0x7fffc8][i % 3]), flM4(Math.cos(a) * (R - 0.15), Math.sin(a) * (R - 0.15) + j * 0.4, z + j * 0.3, 1, 1, 1, 0, a > Math.PI / 2 ? 0 : Math.PI, 0)]); }
    const roots = []; for (let i = 0; i < 22; i++) { const z = -F.hollowLen / 2 + 1 + r() * (F.hollowLen - 2), x = (r() - 0.5) * 12, l = 2 + r() * 2.5; roots.push([fdTube([[x, Math.sqrt(Math.max(0, R * R - x * x)) - 0.1, z], [x + 0.2, Math.sqrt(Math.max(0, R * R - x * x)) - l * 0.5, z + 0.1], [x - 0.1, Math.sqrt(Math.max(0, R * R - x * x)) - l, z]], 0.07, 5, 4), fdCol(0x5a7a2a, 0.15)]); }
    const geo = fdJoin([[flMerge(parts), 0.7], flMerge(roots)]); geo.applyMatrix4(new T.Matrix4().makeRotationY(ry)); one(geo, p.x, cy, p.z, 0, 1, matDS);
  }

  // --- Deer Meadow: split-rail fences, a windmill on the far hill, beehives ---
  { const s = sec('Deer Meadow');
    for (let d = s.from + 10; d < s.to - 10; d += 5.1) { const k = kAt(d); for (const sd of [-1, 1]) { const [x, y, z] = at(k, sd * (F.verge + 7)); if (clear(x, z, 1) && Math.floor(d / 5.1) % 11 !== 0) put('rail', [x, y - 0.05, z, yawAlong(k), 1]); } }
    let wm = null; for (const [u, lat] of [[0.45, -95], [0.45, 95], [0.3, -110], [0.6, 110], [0.5, -75], [0.5, 75]]) { const k = kAt(s.from + u * (s.to - s.from)), [x, y, z] = at(k, lat); if (!wm && clear(x, z, 30) && lake.d(x, z) > 1.5) wm = { x, y, z, k }; }
    if (wm) { const W = fdWindmill(), face = Math.atan2(P[wm.k].x - wm.x, P[wm.k].z - wm.z); one(W.body, wm.x, wm.y - 0.4, wm.z, face, 1.25); clearOut(wm.x, wm.z, 16);
      const sails = one(W.sails, wm.x + Math.sin(face) * 7, wm.y - 0.4 + 16.4 * 1.25, wm.z + Math.cos(face) * 7, face, 1.25); D.spin.push({ o: sails, axis: 'z', v: 0.5 }); D.n.windmill = 1; spot('windmill', wm.x, wm.z, P[wm.k].x, P[wm.k].z);
      for (let i = 0; i < 4; i++) { const a = face + 2 + i * 0.5, x = wm.x + Math.sin(a) * 14, z = wm.z + Math.cos(a) * 14; one(PR.hive, x, gH(x, z) - 0.05, z, r() * 6, 1); }
      for (let i = 0; i < 3; i++) { const a = face - 1.6 - i * 0.6, x = wm.x + Math.sin(a) * 12, z = wm.z + Math.cos(a) * 12; put('wood', [x, gH(x, z) - 0.05, z, a, 1.1]); } }
  }
  // --- Great Oak Bend: lanterns hanging from the three root arches ---
  { const s = sec('Great Oak Bend'), len = s.to - s.from, R = F.verge + 1;
    for (const u of [0.15, 0.5, 0.85]) { const k = kAt(s.from + u * len), p = P[k];
      for (const a of [0.55, 0.95, 1.35, 1.79, 2.19, 2.59]) { const lat = Math.cos(a) * R, y = p.y - 1 + Math.sin(a) * R * F.rootTall - 1.6 - (F.rootTall - 1) * 2; if (y - 2.4 - p.y < 8.5) continue; put('hangLamp', [p.x + NRM[k].x * lat, y, p.z + NRM[k].z * lat, r() * 6, 1]); } } }

  // --- Babbling Brook + the Wishing Lake: water mill, reeds, lily pads, jetty and boat, island blossom tree, stepping stones ---
  { const B = F.brook, a = B[0], b = B[1], mx = a[0] * 0.55 + b[0] * 0.45, mz = a[1] * 0.55 + b[1] * 0.45, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), sx = -dz / l, sz = dx / l;
    let best = null; for (const sd of [1, -1]) for (const off of [11, 13]) { const x = mx + sx * sd * off, z = mz + sz * sd * off, nk = nearestOnTrack(x, z); if (!best && nk.d > F.verge + 14 && lake.d(x, z) > 1.15) best = { x, z, sd }; }
    if (best) { const M = fdMill(), ry = Math.atan2(-dz, dx) + (best.sd < 0 ? Math.PI : 0), y = Math.max(gH(best.x, best.z), F.waterY + 0.3) - 0.3;
      one(M.body, best.x, y - 0.6, best.z, ry, 1); clearOut(best.x, best.z, 10);
      const wm2 = new T.Vector3(0, 3.2, -5.6).applyAxisAngle(new T.Vector3(0, 1, 0), ry);
      const wh = one(M.wheel, best.x + wm2.x, F.waterY + M.R - 1.0, best.z + wm2.z, ry); D.spin.push({ o: wh, axis: 'z', v: -0.9 }); D.n.mill = 1; spot('mill', best.x, best.z, mx, mz); }
    // reeds round the lake shore and along the brook
    for (let q = 0; q < (low ? 120 : 360); q++) { const t = r() * Math.PI * 2, rr = 0.97 + r() * 0.12, A = Math.cos(t) * lake.rz * rr, Bb = Math.sin(t) * lake.rx * rr, x = lake.x + A * lake.ax - Bb * lake.az, z = lake.z + A * lake.az + Bb * lake.ax, y = gH(x, z);
      if (y < -2.4 || y > -0.2) continue; const nk = nearestOnTrack(x, z); if (nk.d < F.verge + 4) continue; put('reeds', [x, Math.max(y, F.waterY - 0.3), z, r() * 6.3, 0.7 + r() * 0.6]); }
    for (let q = 0; q < (low ? 40 : 120); q++) { const i = Math.floor(r() * (B.length - 1)), t = r(), x0 = B[i][0] + (B[i + 1][0] - B[i][0]) * t, z0 = B[i][1] + (B[i + 1][1] - B[i][1]) * t, ex = B[i + 1][0] - B[i][0], ez = B[i + 1][1] - B[i][1], el = Math.hypot(ex, ez) || 1, sd = r() < 0.5 ? -1 : 1, o = 7 + r() * 2.5;
      const x = x0 - ez / el * sd * o, z = z0 + ex / el * sd * o, nk = nearestOnTrack(x, z); if (nk.d < F.verge + 4 || Math.hypot(x - falls.x, z - falls.z) < 20) continue; put('reeds', [x, gH(x, z) - 0.1, z, r() * 6.3, 0.6 + r() * 0.5]); }
    // lily pads on the lake (not under the island, not by the road)
    for (let q = 0; q < 400 && (lists.lily || []).length < (low ? 30 : 90); q++) { const t = r() * Math.PI * 2, rr = 0.35 + Math.sqrt(r()) * 0.58, A = Math.cos(t) * lake.rz * rr, Bb = Math.sin(t) * lake.rx * rr, x = lake.x + A * lake.ax - Bb * lake.az, z = lake.z + A * lake.az + Bb * lake.ax;
      if (Math.hypot(x - lake.x, z - lake.z) < 34 || nearestOnTrack(x, z).d < F.verge + 6) continue; put(r() < 0.25 ? 'lilyF' : 'lily', [x, F.waterY + 0.05, z, r() * 6.3, 0.8 + r() * 0.7]); }
    // a jetty from the shore with a rowing boat tied up
    { let jt = null, bd = 50; for (let q = 0; q < 72; q++) { const t = q / 72 * Math.PI * 2; if (Math.abs(Math.cos(t)) > 0.8) continue; const A = Math.cos(t) * lake.rz * 0.97, Bb = Math.sin(t) * lake.rx * 0.97, x = lake.x + A * lake.ax - Bb * lake.az, z = lake.z + A * lake.az + Bb * lake.ax, d = nearestOnTrack(x, z).d; if (d > bd) { bd = d; jt = { x, z }; } }
      if (jt) { const dx2 = lake.x - jt.x, dz2 = lake.z - jt.z, l2 = Math.hypot(dx2, dz2), ux = dx2 / l2, uz = dz2 / l2, ry = Math.atan2(-uz, ux), parts = [], wd = fdWood(0x8a6a48, 8);
        for (let i = 0; i < 26; i++) parts.push([new T.BoxGeometry(0.42, 0.1, 2.6), wd, flM4(-2 + i * 0.5, 0.6, 0, 1, 1, 1, Math.sin(i * 3.1) * 0.03, 0, 0)]);
        for (let i = 0; i < 5; i++) for (const s of [-1.3, 1.3]) parts.push([new T.CylinderGeometry(0.14, 0.16, 3.4, 6), fdWood(0x5a4030, 4), flM4(-1.8 + i * 3, -0.9, s)]);
        const jg = fdJoin([flMerge(parts)]); jg.applyMatrix4(flM4(0, 0, 0, 1, 1, 1, 0, ry, 0)); one(jg, jt.x, F.waterY, jt.z); D.n.jetty = 1; spot('jetty', jt.x, jt.z, lake.x, lake.z);
        const hull = new T.SphereGeometry(1, 16, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bp = [[hull, (x, y, z, nx, ny) => ny > 0.3 ? flHex(0x8a6a48) : (y > -0.12 ? flHex(0xc8402a) : flHex(0xf0e8d8)), flM4(0, 0, 0, 2.4, 0.7, 0.95)],
          [new T.TorusGeometry(1, 0.06, 4, 20).rotateX(Math.PI / 2), flHex(0x6a4a32), flM4(0, 0, 0, 2.4, 1, 0.95)], [new T.BoxGeometry(0.4, 0.08, 1.7), fdWood(0x9a7a58), flM4(0.3, -0.15, 0)], [new T.BoxGeometry(0.4, 0.08, 1.4), fdWood(0x9a7a58), flM4(-1.2, -0.15, 0)],
          [new T.CylinderGeometry(0.04, 0.04, 3, 4), fdWood(0xc8a878), flM4(0.2, 0.15, 1.0, 1, 1, 1, 0, 0.3, 1.4)], [new T.CylinderGeometry(0.04, 0.04, 3, 4), fdWood(0xc8a878), flM4(0.2, 0.15, -1.0, 1, 1, 1, 0, -0.3, 1.4)]];
        const boat = one(fdJoin([flMerge(bp)]), jt.x + ux * 9 - uz * 2.6, F.waterY + 0.55, jt.z + uz * 9 + ux * 2.6, ry + 0.15, 1, matDS); D.bob.push({ o: boat, y: F.waterY + 0.55, a: 0.06, f: 0.9, roll: 0.04 }); D.n.boat = 1; } }
    // the island's blossom tree: a modelled tree with pink blossom (the old one was a faceted ball)
    if (F.island) { for (const o of F.island) o.visible = false;
      const G = forestLookTrees(), wm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), bm = forestLookLeafy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, color: 0xffb8d8 }), 1); wm.userData.keep = bm.userData.keep = true;
      for (const [o, m] of [[G.broad.wood, wm], [G.broad.leaf, bm]]) { const t = new T.Mesh(o, m); t.position.set(lake.x, F.waterY - 0.3, lake.z); t.scale.setScalar(1.25); t.castShadow = true; grp.add(t); own.add(t); }
      const fl = []; for (let i = 0; i < 60; i++) { const a = r() * 6.3, d = 3 + r() * 13; fl.push([lake.x + Math.cos(a) * d, F.waterY + 0.25, lake.z + Math.sin(a) * d, r() * 6, 0.25 + r() * 0.3]); } lists.litterPink = fl; }
  }
  // stepping stones at the ford: real rocks instead of grey discs
  if (F.ford0) for (const o of F.ford0) { o.visible = false; const p = o.position; put('stepping', [p.x, p.y - 0.15, p.z, r() * 6.3, 1.7, 0.75, 1.5]); }

  // --- Lion Rock: a ring of standing stones with glowing runes, inside the bend ---
  { const k = kAt(sec('Lion Rock').from + 60); let c = null; for (const lat of [55, 70, -60, -75]) { const [x, , z] = at(k, lat); if (!c && clear(x, z, 26)) c = { x, z }; }
    if (c) { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, x = c.x + Math.cos(a) * 14, z = c.z + Math.sin(a) * 14; one(PR.stone, x, gH(x, z) - 0.4, z, -a + Math.PI / 2 + Math.PI, 0.9 + r() * 0.5); }
      const xc = c.x, zc = c.z; one(PR.stone, xc, gH(xc, zc) - 1.2, zc, r() * 6, 1.6); clearOut(c.x, c.z, 17); D.n.stones = 10; spot('stones', c.x, c.z, P[k].x, P[k].z); } }
  // --- Firefly Hollow: crystal clusters and fairy lights strung between the lantern poles ---
  { const s = sec('Firefly Hollow');
    for (let q = 0; q < 200 && (lists.crystal || []).length < (low ? 14 : 40); q++) { const k = kAt(s.from + r() * (s.to - s.from - 30)), sd = r() < 0.5 ? -1 : 1, [x, y, z] = at(k, sd * (F.verge + 3 + r() * 22), 0); if (!clear(x, z, 2)) continue; put('crystal', [x, y - 0.1, z, r() * 6.3, 0.8 + r() * 1.1]); }
    const G = F.live.glow, pts = [], cols = [], wires = [], cc = new T.Color(), pal = [0xffd27a, 0xff9ad8, 0x9fe8ff, 0xc9ff9a, 0xffffff];
    const string = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const t = i / n; pts.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t); cc.setHex(pal[(i + pts.length) % 5]); cols.push(cc.r, cc.g, cc.b); if (i) wires.push(...pts.slice(-6)); } };
    const tops = []; for (let i = 0; i + 2 < G.length; i += 3) tops.push([G[i], G[i + 1] + 0.4, G[i + 2]]);
    for (let i = 0; i + 1 < tops.length; i += 2) string(tops[i], tops[i + 1], 1.4, 14);           // across the road
    for (let i = 0; i + 3 < tops.length; i += 2) { string(tops[i], tops[i + 2], 1.0, 12); string(tops[i + 1], tops[i + 3], 1.0, 12); } // along each side
    if (pts.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      const pm = new T.Points(g, new T.PointsMaterial({ map: F.glowTex, vertexColors: true, size: 1.4, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending })); pm.userData.dynamic = true; grp.add(pm); D.lights = pm;
      const wire = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(wires, 3)), new T.LineBasicMaterial({ color: 0x2a2a22 }));
      wire.userData.dynamic = true; grp.add(wire); D.n.fairyLights = pts.length / 3; }
  }

  // --- the far hills: forest all the way to the horizon, a castle, balloons ---
  const b = F.box, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  if (C.far && !low) {
    const pine = [], broad = [];
    const pineG = flMerge([[new T.ConeGeometry(4.2, 7, 6, 1, true), (x, y) => [0.55 + y * 0.02, 0.6 + y * 0.02, 0.55], flM4(0, 6.5, 0)], [new T.ConeGeometry(3.2, 6, 6, 1, true), () => [0.75, 0.8, 0.75], flM4(0, 10.5, 0)], [new T.ConeGeometry(2.1, 5, 6, 1, true), () => [0.95, 1, 0.95], flM4(0, 14, 0)], [new T.CylinderGeometry(0.4, 0.6, 4, 4, 1, true), flHex(0x3a2a1c), flM4(0, 2, 0)]]);
    const broadG = flMerge([[flLumpy(new T.IcosahedronGeometry(3.6, 0), 0.5, 0.6, 2), flLeafShade(0, 8.5, 0, 4.4), flM4(0, 8.5, 0, 1, 0.85, 1)], [flLumpy(new T.IcosahedronGeometry(2.6, 0), 0.4, 0.7, 5), flLeafShade(0, 8.5, 0, 4.4), flM4(2.2, 7.2, 0.6)], [new T.CylinderGeometry(0.4, 0.7, 6, 4, 1, true), flHex(0x3a2a1c), flM4(0, 3, 0)]]);
    for (let q = 0; q < 60000 && pine.length + broad.length < 4800; q++) {
      const a = r() * Math.PI * 2, rr = 0.75 + Math.pow(r(), 0.8) * 1.5, x = cx + Math.cos(a) * ((b.x1 - b.x0) / 2 + 200) * rr * 1.25, z = cz + Math.sin(a) * ((b.z1 - b.z0) / 2 + 200) * rr * 1.25;
      const nk = nearestOnTrack(x, z); if (nk.d < 380 || nk.d > 1250) continue; const y = gH(x, z), s = (1.3 + r() * 1.3) * (1 + (nk.d - 380) / 900);
      if (r() < 0.55) pine.push([x, y - 0.5, z, r() * 6.3, s]); else broad.push({ x, y: y - 0.5, z, s, ci: Math.floor(r() * 5) });
    }
    const pm = F.pineM || new T.MeshStandardMaterial({ color: 0x2f6a3a, vertexColors: true }); lookBatch(grp, pineG, pm, pine, { cell: 400, shadow: false });
    const bm = forestLookLeafy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 1); bm.userData.keep = true;
    const cells = new Map(); for (const q of broad) { const kk = Math.floor(q.x / 400) * 4096 + Math.floor(q.z / 400); (cells.get(kk) || cells.set(kk, []).get(kk)).push(q); }
    const d3 = new T.Object3D(), c0 = new T.Color(0x4f9a3a);
    for (const list of cells.values()) { const im = new T.InstancedMesh(broadG, bm, list.length); list.forEach((q, i) => { d3.position.set(q.x, q.y, q.z); d3.rotation.set(0, q.s * 9, 0); d3.scale.setScalar(q.s); d3.updateMatrix(); im.setMatrixAt(i, d3.matrix); im.setColorAt(i, c0); }); im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im); own.add(im); F.live.canopy.push({ inst: im, list }); }
    D.n.farTrees = pine.length + broad.length; (D.tris || (D.tris = {})).far = Math.round((pineG.attributes.position.count * pine.length + broadG.attributes.position.count * broad.length) / 3000) + 'k';
  }
  { // the castle: straight ahead of the start line, past the far end of the woods, on a hill
    const k0 = 0, dir = [TAN[k0].x, TAN[k0].z]; let best = null;
    for (let d = 700; d < 1000 && !best; d += 25) { const x = P[k0].x + dir[0] * d + NRM[k0].x * 120, z = P[k0].z + dir[1] * d + NRM[k0].z * 120; if (nearestOnTrack(x, z).d > 520) best = { x, z }; }
    if (best) { const y = gH(best.x, best.z); one(fdCastle(), best.x, y - 2, best.z, Math.atan2(P[k0].x - best.x, P[k0].z - best.z), 1.5); D.n.castle = 1; spot('castle', best.x, best.z, P[k0].x, P[k0].z); }
  }
  if (!low) [[0xd2342a, 0xfff4dc], [0x2f86c8, 0xffd447], [0x8a4fc4, 0x7fffc8], [0xe8802a, 0xffffff], [0x2fae4e, 0xff8ad8]].forEach(([c1, c2], i) => {
    const a = i / 5 * Math.PI * 2 + 0.6, x = cx + Math.cos(a) * ((b.x1 - b.x0) / 2 + 120) * (0.7 + (i % 2) * 0.4), z = cz + Math.sin(a) * ((b.z1 - b.z0) / 2 + 120) * (0.7 + (i % 2) * 0.4), y = 110 + i * 22;
    const o = one(fdBalloon(c1, c2), x, y, z, i, 1.4); o.castShadow = false; D.bob.push({ o, y, a: 3, f: 0.15 + i * 0.03, drift: [Math.cos(a + 1.6) * 0.6, Math.sin(a + 1.6) * 0.6], x0: x, z0: z }); D.n.balloons = i + 1; });

  // the ground far past the trees reads as forest canopy from a distance (darker, the season's colour), not open lawn
  if (F.ground && C.far) { const p = F.ground.geo.attributes.position, cols = F.ground.cols, tgt = [[0.08, 0.17, 0.06], [0.3, 0.16, 0.06], null];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), nk = nearestOnTrack(x, z), t = fsm(200, 520, nk.d) * 0.8; if (t <= 0) continue;
      for (let s2 = 0; s2 < 2; s2++) { const c = cols[s2], g = tgt[s2]; for (let j = 0; j < 3; j++) c[i * 3 + j] += (g[j] - c[i * 3 + j]) * t; } }
    F.ground.geo.attributes.color.array.set(cols[forestClock.to] || cols[0]); F.ground.geo.attributes.color.needsUpdate = true; }

  // --- after dark: little lantern lights under the toadstools and along the verges by the trees, each with a soft pool of
  // light on the ground (Quentin 12-21: the night was too dark to drive). Glows only, no real lights: two draws in all.
  { const ups = [], cc = new T.Color(), warm = [0xffc870, 0xffb060, 0xffe0a0], magic = [0x9fe8ff, 0xff9ad8, 0xc9ff9a, 0xc58cff];
    const capC = [0xff6a50, 0xffa860, 0xc58cff, 0x7fc8ff];
    for (const q of (F.toadstools || [])) ups.push([q.x, gH(q.x, q.z), q.z, capC[q.ci] || 0xffc870, 4 + q.s * 2.5, 0.5 + q.s * 0.6]);
    for (let d = 0; d < F.L; d += low ? 22 : 13) { const k = kAt(d); 
      if (forestIn(k, 'Squirrel Woods') >= 0 && Math.abs(forestIn(k, 'Squirrel Woods') - F.hollowLog) < F.hollowLen / 2 + 3) continue;
      for (const sd of [-1, 1]) { if (r() < 0.2) continue; const [x, y, z] = at(k, sd * (F.road + 3.5 + r() * 9), (r() - 0.5) * 6); if (lake.d(x, z) < 1.12 || F.brookD(x, z) < 7) continue;
        ups.push([x, y, z, r() < 0.7 ? warm[Math.floor(r() * 3)] : magic[Math.floor(r() * 4)], 6 + r() * 3, 0.35]); }
      // and a soft warm wash across the road itself every so often, so the cars show up against it
      if (Math.floor(d / 13) % 2 === 0) { const sd = Math.floor(d / 26) % 2 ? 1 : -1, x = P[k].x + NRM[k].x * sd * (F.road - 2), z = P[k].z + NRM[k].z * sd * (F.road - 2); let top = P[k].y; for (let j = -5; j <= 5; j++) top = Math.max(top, P[(k + j + N) % N].y); ups.push([x, top + 0.1, z, 0xffd8a0, 9, -1]); } }
    const tex = lookTex(64, 64, (g, w) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
    const pm = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }); pm.userData.keep = true;
    const pools = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pm, Math.max(1, ups.length)), d3 = new T.Object3D(), pa = [], pc = [];
    ups.forEach((u, i) => { // (lifted over the highest ground under it, so slopes never cut a hard edge into the glow)
      let top = u[1]; if (u[5] > 0) for (let a = 0; a < 6; a++) { const x = u[0] + Math.cos(a) * u[4] * 0.7, z = u[2] + Math.sin(a) * u[4] * 0.7; top = Math.max(top, gH(x, z)); }
      d3.position.set(u[0], top + 0.2, u[2]); d3.rotation.set(0, 0, 0); d3.scale.set(u[4] * 2, 1, u[4] * 2); d3.updateMatrix(); pools.setMatrixAt(i, d3.matrix); pools.setColorAt(i, cc.setHex(u[3]).multiplyScalar(u[5] < 0 ? 0.3 : 0.45));
      if (u[5] > 0) { pa.push(u[0], u[1] + u[5], u[2]); cc.setHex(u[3]); pc.push(cc.r, cc.g, cc.b); } });
    pools.count = ups.length; pools.frustumCulled = false; pools.visible = false; pools.renderOrder = 2; pools.userData.dynamic = true; grp.add(pools); own.add(pools);
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pa, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(pc, 3));
    const bulbs = new T.Points(bg, new T.PointsMaterial({ map: F.glowTex, vertexColors: true, size: 3, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    bulbs.visible = false; bulbs.userData.dynamic = true; grp.add(bulbs);
    D.up = { pools, bulbs }; D.n.uplights = ups.length; }

  // --- stamp out the batches ---
  const geoOf = { pebbles: PR.pebbles, boulder: PR.boulder, root: PR.root, litter: PR.litter, log: PR.log, stump: PR.stump(1.3, 1.0), shrooms: PR.shrooms, picket: PR.picket, rail: PR.rail, lamp: PR.lamp, wood: PR.wood, pumpkins: PR.pumpkins, reeds: PR.reeds, lily: PR.lily, lilyF: PR.lilyF, crystal: PR.crystal, hangLamp: PR.hangLamp, stepping: PR.boulder, litterPink: null };
  if (lists.litterPink) { const pink = flMerge(Array.from({ length: 20 }, (_, i) => [new T.CircleGeometry(0.16, 5).rotateX(-Math.PI / 2), flHex([0xffb8d8, 0xffd0e4, 0xff9ac8][i % 3]), flM4(Math.cos(i * 2.4) * Math.sqrt(i) * 0.4, 0.01 * i, Math.sin(i * 2.4) * Math.sqrt(i) * 0.4)])); geoOf.litterPink = fdJoin([pink]); }
  const shadowed = { log: 1, picket: 1, rail: 1, lamp: 1 }, flat = { litter: 1, lily: 1, lilyF: 1, reeds: 1, litterPink: 1 }, summerOnly = { lily: 1, lilyF: 1, litter: 0, litterPink: 1 };
  for (const [name, list] of Object.entries(lists)) { const g = geoOf[name]; if (!g || !list.length) continue;
    const first = lookBatch(grp, g, flat[name] ? matDS : mat, list, { cell: 320, shadow: !!shadowed[name], detail: name === 'litter' || name === 'pebbles' || name === 'shrooms' });
    for (const o of grp.children) if (o.isInstancedMesh && o.geometry === g) { own.add(o); if (summerOnly[name]) D.summer.push(o); }
    D.n[name] = list.length; (D.tris || (D.tris = {}))[name] = Math.round(g.attributes.position.count / 3 * list.length / 1000) + 'k'; void first; }
  // shrink the trees, bushes, flowers and tufts standing where a set piece now is
  if (cleared.length) { const m4 = new T.Matrix4(), v = new T.Vector3(), zero = new T.Matrix4().makeScale(0, 0, 0); let n = 0;
    for (const o of grp.children) { if (!o.isInstancedMesh || own.has(o) || o.userData.dynamic) continue;
      let hit = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4); for (const [x, z, rad] of cleared) if ((v.x - x) ** 2 + (v.z - z) ** 2 < rad * rad) { o.setMatrixAt(i, zero); hit = true; n++; break; } }
      if (hit) o.instanceMatrix.needsUpdate = true; }
    D.n.cleared = n; }
  F.detail = D.n; D.own = [...own, ...grp.children.filter(o => o.isPoints && o === D.lights || o.isLineSegments)];
}

// ---------- every frame: the mill wheel and windmill sails turn, the boat and balloons bob, lanterns glow at night ----------
function forestDetailTick(dt, t) {
  const D = FOREST_DETAIL, C = TUNING.forestDetail; if (!D.mat) return;
  for (const s of D.spin) s.o.rotation[s.axis] += s.v * dt * (s.axis === 'z' ? 1 : 1);
  for (const b of D.bob) { b.o.position.y = b.y + Math.sin(t * b.f * 2) * b.a; if (b.roll) b.o.rotation.z = Math.sin(t * b.f * 1.3) * b.roll;
    if (b.drift) { b.o.position.x = b.x0 + Math.sin(t * 0.02 + b.f * 9) * 60 * b.drift[0] * 2; b.o.position.z = b.z0 + Math.sin(t * 0.02 + b.f * 9) * 60 * b.drift[1] * 2; } }
  const night = typeof forestDay === 'function' ? forestDay().night * TUNING.forest.night : 0, H = FOREST.hollow;
  const hol = H ? 1 - fsm(60, 160, Math.hypot(camera.position.x - H.x, camera.position.z - H.z)) : 0;
  const g = C.glowDay + (C.glowNight - C.glowDay) * Math.min(1, Math.max(night, hol * TUNING.forest.dusk * 0.8));
  D.mat.userData.glow.value = g; if (D.matDS) D.matDS.userData.glow.value = g;
  if (D.up) { const k = Math.min(1, Math.max(night * 1.1, hol * TUNING.forest.dusk * 0.9)) * C.uplights, on = k > 0.03;
    D.up.pools.visible = D.up.bulbs.visible = on; if (on) { D.up.pools.material.opacity = Math.min(1, k * 0.85); D.up.bulbs.material.opacity = Math.min(1, k); D.up.bulbs.material.size = 3 + Math.sin(t * 2.7) * 0.2; } }
  if (D.lights) { D.lights.material.opacity = 0.35 + 0.65 * Math.min(1, Math.max(night, hol * 0.8)); D.lights.material.size = 1.3 + Math.sin(t * 2.3) * 0.12; }
  if (typeof forestSeason === 'function') { const s = forestSeason(), snow = (s.a.name === 'winter' ? 1 - s.e : 0) + (s.b.name === 'winter' ? s.e : 0); for (const o of D.summer) o.visible = snow < 0.5; }
}

const forestDetailBaseKit = KITS.forest;
KITS.forest = function (def) {
  forestDetailBaseKit(def);
  FOREST_DETAIL.mat = null;
  try { forestDetailBuild(); } catch (e) { console.warn('forest detail:', e); window.__fdErr = String(e && e.stack || e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); forestDetailTick(dt, t); };
};
window.__forestDetail = FOREST_DETAIL;
