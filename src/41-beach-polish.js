// ---------- Tsunami Beach polish (overnight pass, Quentin 12-21 21:07: "visual passes, polishing, background,
// objects") ----------
// Faults found by photographing the whole lap, and what fixes them here:
//   - the road, kerbs and verges were one flat colour each: they get worn tarmac, painted kerb blocks and dashes,
//     blown sand and scuffed grass, all painted in the shader (no textures, no extra draws)
//   - houses and trees stood on the turbo berm and inside each other: those copies are taken out
//   - the lawns inside the lap were bare: a seafront funfair (big wheel, helter-skelter, carousel, stalls), and a
//     bandstand and picnic green in the far bend
//   - the land behind the cliff bends was an empty green slab: woods, hedges and wind turbines
// Scenery only: nothing here changes where a car can go. Off on Low graphics, like the rest of the HD beach.
TUNING.beachPolish = { on: 1, road: 1, fair: 1, wheel: 0.12, turbines: 1 };
TUNING_RANGES.beachPolish = {
  on: [0, 1, 1, 'Beach polish: on (next build)'], road: [0, 1, 1, 'Beach polish: road and verge detail (next build)'],
  fair: [0, 1, 1, 'Beach polish: funfair (next build)'], wheel: [0, 1, 0.01, 'Beach polish: big wheel speed'], turbines: [0, 4, 0.1, 'Beach polish: wind turbine speed'],
};

// ---------- the road surface ----------
// kind: 'ROAD' tarmac, 'VERGE' sand / grass beside it, 'KERB' painted blocks, 'LINE' the centre dashes. The ribbon
// carries uv = (metres across from the centre line, + inland; metres along the lap).
function beachRoadLook(mesh, kind) {
  if (!mesh || !TUNING.beachPolish.on || !TUNING.beachPolish.road) return;
  const m = mesh.material; m.userData.keep = true; m.roughness = kind === 'ROAD' ? 0.88 : 0.95;
  m.defines = { ...(m.defines || {}), ['BP_' + kind]: 1 };
  m.onBeforeCompile = sh => {
    sh.uniforms.uSand = { value: new T.Color(0xeccb88) }; sh.uniforms.uGrassC = { value: new T.Color(0x69ad4a) }; sh.uniforms.uHalf = { value: ROAD_W };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bpU; varying vec3 bpW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nbpU = uv; bpW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 bpU; varying vec3 bpW; uniform vec3 uSand, uGrassC; uniform float uHalf;
      float bpH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float bpN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(bpH(i), bpH(i + vec2(1, 0)), f.x), mix(bpH(i + vec2(0, 1)), bpH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 c = diffuseColor.rgb; vec2 p = bpW.xz; float dist = length(vViewPosition), au = abs(bpU.x), v = bpU.y;
        float fine = 1.0 - smoothstep(12.0, 55.0, dist), mid = 1.0 - smoothstep(60.0, 260.0, dist);
        float big = bpN(p * 0.11) * 0.6 + bpN(p * 0.37) * 0.4, low = 1.0 - smoothstep(2.5, 6.0, bpW.y); // low: down by the sea
        #ifdef BP_LINE
          float d = mod(v, 9.0), aa = max(fwidth(v), 0.02);
          if (d > 4.2) discard;
          c = vec3(0.86, 0.84, 0.76) * (0.82 + 0.2 * big); c = mix(c, vec3(0.13), smoothstep(0.5, 0.75, bpN(p * 3.1)) * 0.55 * mid);
        #endif
        #ifdef BP_KERB
          float bl = v / 1.6, aa = max(fwidth(bl) * 0.75, 0.015), t = abs(fract(bl * 0.5) - 0.5) * 2.0;
          float w = mix(smoothstep(0.5 - aa, 0.5 + aa, t), 0.5, smoothstep(0.35, 0.9, aa));
          c = mix(c, vec3(0.9, 0.89, 0.85), w);
          float joint = (1.0 - smoothstep(0.0, 0.05, abs(fract(bl + 0.5) - 0.5) * -1.0 + 0.5)) * mid;   // the gaps between the blocks
          float scuff = smoothstep(0.52, 0.78, bpN(vec2(bpU.x * 2.0, v * 0.35)) * 0.7 + bpN(p * 2.3) * 0.3);
          c *= (0.86 + 0.18 * big) * (1.0 - joint * 0.45); c = mix(c, c * 0.45 + 0.02, scuff * 0.6 * mid);
        #endif
        #ifdef BP_ROAD
          float g = bpN(p * 13.0), g2 = bpN(p * 4.3);
          c *= 0.74 + 0.36 * big + (0.2 * (g - 0.5) + 0.1 * (g2 - 0.5)) * fine;
          c += vec3(0.05) * step(0.9, bpH(floor(p * 18.0))) * fine;                                      // pale chippings
          float wh = exp(-pow((au - 3.0) / 1.0, 2.0)) * (0.65 + 0.35 * bpN(vec2(bpU.x * 0.7, v * 0.05)));
          c *= 1.0 - 0.2 * wh;                                                                          // where the tyres run
          vec2 pc = floor(vec2(bpU.x / 5.3 + 0.5, v / 13.0)); float pt = bpH(pc + 3.0);                 // square repairs, sealed round the edge
          if (pt > 0.88) { vec2 f = fract(vec2(bpU.x / 5.3 + 0.5, v / 13.0)); vec2 e = min(f, 1.0 - f) * vec2(5.3, 13.0) - vec2(0.5, 2.0);
            float in0 = min(e.x, e.y); c *= in0 > 0.0 ? 0.8 : 1.0; c *= 1.0 - 0.5 * (1.0 - smoothstep(0.04, 0.12, abs(in0))) * mid; }
          float crack = abs(bpN(p * 0.55 + bpN(p * 2.0) * 0.6) - 0.5);
          c *= 1.0 - 0.35 * (1.0 - smoothstep(0.004, 0.02, crack)) * smoothstep(0.55, 0.7, bpN(p * 0.06 + 9.0)) * mid;
          // sand blown over the edges by the beach, a little dirt up on the cliffs
          float drift = smoothstep(uHalf - 4.6, uHalf - 0.6, au + (bpN(p * vec2(0.35, 0.35)) - 0.5) * 5.0 + (bpN(p * 1.6) - 0.5) * 1.6);
          c = mix(c, mix(vec3(0.17, 0.15, 0.10), uSand * 0.86, low), drift * mix(0.35, 0.72, low) * (0.75 + 0.25 * g2));
        #endif
        #ifdef BP_VERGE
          float grass = smoothstep(0.02, 0.12, c.g - max(c.r, c.b)), board = step(c.r, 0.62) * (1.0 - grass) * step(c.b * 1.8, c.r) * step(c.g, 0.4);
          float edge = au - uHalf, tuft = bpN(p * 1.7) * 0.5 + bpN(p * 4.3) * 0.3 + bpN(p * 11.0) * 0.2;
          float rag = edge + (bpN(p * 0.7) - 0.5) * 3.2 + (bpN(p * 3.1) - 0.5) * 1.6;
          // sand: ripples, trodden patches, and the lawn's grass creeping in from the land side
          float rip = sin(dot(p, vec2(0.83, 0.55)) * 3.4 + bpN(p * 0.35) * 6.0) * 0.5 + 0.5;
          vec3 sd = c * (0.86 + 0.16 * big + (0.08 * rip + 0.14 * (bpN(p * 9.0) - 0.5)) * fine); sd *= 1.0 - 0.16 * smoothstep(0.55, 0.8, bpN(p * 1.1)) * mid;
          vec3 gc = uGrassC * (0.72 + 0.42 * tuft * mix(0.7, 1.0, mid) + 0.12 * (bpN(p * 0.6) - 0.5));
          gc = mix(gc, gc * vec3(1.18, 1.08, 0.72), smoothstep(0.62, 0.8, bpN(p * 0.09 + 7.0)) * 0.55);
          float creep = bpU.x > 0.0 ? smoothstep(3.6, 5.0, rag) : 0.0;
          creep = max(creep, smoothstep(0.7, 0.78, bpN(p * 0.8 + 3.0)) * smoothstep(1.0, 2.5, edge) * step(0.0, bpU.x));
          sd = mix(sd, gc, creep);
          // grass: a worn, sandy strip where wheels clip the kerb, then turf that matches the ground beyond
          gc = mix(gc, uSand * 0.62 * (0.8 + 0.4 * tuft), (1.0 - smoothstep(0.5, 1.9, rag)) * 0.75);
          c = mix(mix(sd, gc, grass), c * (0.8 + 0.3 * bpN(vec2(bpU.x * 3.0, v * 0.3))), board);
        #endif
        diffuseColor.rgb = c;
      }`);
  };
  m.customProgramCacheKey = () => 'beachRoad' + kind; m.needsUpdate = true;
}

// ---------- take out the copies that stand where they shouldn't ----------
// Instanced batches carry userData.bh (their kind) from bhFlush. A house overlapping a house already kept, or
// anything on the berm, goes; trees, bushes and rocks inside a house go too.
function beachThin(root) {
  const im = []; root.traverse(o => { if (o.isInstancedMesh && o.userData.bh) im.push(o); });
  const m4 = new T.Matrix4(), v = new T.Vector3(), houses = [], cut = new Set(), key = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20);
  const each = (o, f) => { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4); f(i, v.x, v.z); } };
  const onBerm = (x, z, pad) => { const b = typeof bermAt === 'function' ? bermAt(x, z) : null; return !!b && Math.abs(b.lo) < TUNING.berm.half + pad; };
  for (const o of im) if (/^hbody/.test(o.userData.bh)) each(o, (i, x, z) => {
    if (onBerm(x, z, 4.5) || houses.some(h => Math.hypot(h[0] - x, h[1] - z) < 8.2)) cut.add(key(x, z)); else houses.push([x, z]);
  });
  const near = (x, z, r) => houses.some(h => Math.hypot(h[0] - x, h[1] - z) < r);
  let gone = 0;
  for (const o of im) {
    const k = o.userData.bh, house = /^h(body|roof)/.test(k), plant = /^(tree|bush|rock)/.test(k); if (!house && !plant) continue;
    const keep = []; each(o, (i, x, z) => { if (house ? !cut.has(key(x, z)) : !(onBerm(x, z, k[0] === 't' ? 3 : 1.5) || near(x, z, k[0] === 't' ? 5 : 3.6))) keep.push(i); });
    if (keep.length === o.count) continue;
    gone += o.count - keep.length; const c = new T.Color();
    keep.forEach((i, n) => { o.getMatrixAt(i, m4); o.setMatrixAt(n, m4); if (o.instanceColor) { o.getColorAt(i, c); o.setColorAt(n, c); } });
    o.count = keep.length; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; if (o.count) o.computeBoundingSphere(); else o.visible = false;
  }
  BPOL.houses = houses; BPOL.gone = gone;
}

// ---------- the funfair, the green, the land behind ----------
const BPOL = { spin: [], houses: [], gone: 0, turb: [] };
const BP_COL = [0xe8483f, 0xf6c42f, 0x2f9fe0, 0x49b86a, 0xf07fb0, 0xf28a2e];
const bpP = (g, c, p = [0, 0, 0], r = [0, 0, 0], surf = 0, glow = 0, s = [1, 1, 1]) => [g, c, p, s, r, glow, surf];
// a striped round roof: n panels, radius r, from height y0 (rim) to y1 (peak)
function bpRoof(P, r, y0, y1, n, a, b) {
  for (let i = 0; i < n; i++) P.push(bpP(new T.ConeGeometry(r, y1 - y0, 3, 1, true, i / n * Math.PI * 2, Math.PI * 2 / n), i % 2 ? a : b, [0, (y0 + y1) / 2, 0], [0, 0, 0], LOOK_SURF.cloth));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI * 2; P.push(bpP(new T.BoxGeometry(2 * r * Math.sin(Math.PI / n), 0.55, 0.08), i % 2 ? b : a, [Math.sin(t) * r * 0.98, y0 - 0.22, Math.cos(t) * r * 0.98], [0, t, 0], LOOK_SURF.cloth)); }
  P.push(bpP(new T.SphereGeometry(0.28, 8, 6), 0xf6c42f, [0, y1 + 0.1, 0], [0, 0, 0], LOOK_SURF.metal));
}
function bpWheelGeos() {
  const R = 11, L = LOOK_SURF, P = [], F = [];
  for (const z of [-1.3, 1.3]) {
    P.push(bpP(new T.TorusGeometry(R, 0.16, 6, 48), 0xf4f1ea, [0, 0, z], [0, 0, 0], L.paint)); P.push(bpP(new T.TorusGeometry(R * 0.62, 0.1, 5, 40), 0xe8483f, [0, 0, z], [0, 0, 0], L.paint));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.push(bpP(new T.CylinderGeometry(0.07, 0.11, R, 5), i % 2 ? 0xe8483f : 0xf4f1ea, [Math.sin(a) * R / 2, Math.cos(a) * R / 2, z], [0, 0, -a], L.paint)); }
    for (let i = 0; i < 48; i++) { const a = (i + 0.5) / 48 * Math.PI * 2; P.push(bpP(new T.SphereGeometry(0.17, 6, 4), [0xfff2c0, 0xffd34a, 0xff8a7a][i % 3], [Math.sin(a) * R, Math.cos(a) * R, z * 1.14], [0, 0, 0], L.paint, 1)); }
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.push(bpP(new T.CylinderGeometry(0.08, 0.08, 2.6, 5), 0xd8d4cc, [Math.sin(a) * R, Math.cos(a) * R, 0], [Math.PI / 2, 0, 0], L.metal)); }
  P.push(bpP(new T.CylinderGeometry(0.9, 0.9, 3.2, 14), 0xf6c42f, [0, 0, 0], [Math.PI / 2, 0, 0], L.paint));
  // the A-frames, base and boarding deck (they stand still); hub height 13
  const H = 13, leg = Math.atan2(5.2, H), len = Math.hypot(5.2, H);
  for (const z of [-2.2, 2.2]) { for (const s of [-1, 1]) F.push(bpP(new T.CylinderGeometry(0.22, 0.32, len, 8), 0x2f6fb0, [s * 2.6, H / 2, z], [0, 0, s * leg], L.paint)); F.push(bpP(new T.BoxGeometry(5.4, 0.25, 0.25), 0x2f6fb0, [0, H * 0.45, z], [0, 0, 0], L.paint)); }
  F.push(bpP(new T.CylinderGeometry(0.3, 0.3, 5, 8), 0x555b66, [0, H, 0], [Math.PI / 2, 0, 0], L.metal));
  F.push(bpP(hdRBox(9, 0.6, 7, 0.08), 0xb98a58, [0, 0.3, 0], [0, 0, 0], L.wood));
  for (let x = -4.2; x <= 4.3; x += 1.2) for (const z of [-3.4, 3.4]) if (z < 0 || Math.abs(x) > 1.3) F.push(bpP(new T.CylinderGeometry(0.05, 0.05, 1, 5), 0xf4f1ea, [x, 1.1, z], [0, 0, 0], L.paint));
  F.push(bpP(hdRBox(2, 2.4, 1.6, 0.08), 0xe8483f, [5.6, 1.2, 2.6], [0, 0, 0], L.wood)); F.push(bpP(hdRBox(2.4, 0.2, 2, 0.05), 0xf4f1ea, [5.6, 2.5, 2.6], [0, 0, 0], L.wood)); F.push(bpP(new T.BoxGeometry(1.2, 0.8, 0.1), 0x33424f, [5.6, 1.6, 3.42], [0, 0, 0], L.paint));
  // a gondola, hanging from its pin at the origin
  const G = []; G.push(bpP(hdLathe([[0.35, -1.75], [0.85, -1.65], [0.98, -1.05], [0.98, -0.95]], 12), 0xffffff, [0, 0, 0], [0, 0, 0], L.paint));
  G.push(bpP(hdLathe([[1.15, -0.05], [0.7, 0.22], [0.05, 0.36]], 12), 0xffffff, [0, 0, 0], [0, 0, 0], L.cloth)); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; G.push(bpP(new T.CylinderGeometry(0.04, 0.04, 1, 4), 0xe8e4da, [Math.sin(a) * 0.9, -0.5, Math.cos(a) * 0.9], [0, 0, 0], L.metal)); }
  return { wheel: lookGeo(P), frame: bhLY(lookGeo(F)), car: lookGeo(G), H, R };
}
// moving parts have no ground to stand on: put their "height above the ground" well up, so no contact shadow
function bpHigh(g) { const a = new Float32Array(g.attributes.position.count).fill(5); g.setAttribute('ly', new T.BufferAttribute(a, 1)); return g; }
function bpHelter() {
  return bhGeo('helter', () => {
    const L = LOOK_SURF, P = [], n = 9;
    for (let i = 0; i < n; i++) { const y = i * 1.25, r0 = 2.5 - i * 0.13, r1 = r0 - 0.13; P.push(bpP(new T.CylinderGeometry(r1, r0, 1.25, 16, 1, true), i % 2 ? 0xf8f3e6 : 0xe8483f, [0, y + 0.62, 0], [0, 0, 0], L.wood)); }
    const top = n * 1.25; P.push(bpP(new T.CylinderGeometry(2.1, 1.5, 0.35, 16), 0xf6c42f, [0, top, 0], [0, 0, 0], L.wood));
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; P.push(bpP(new T.CylinderGeometry(0.06, 0.06, 1.8, 5), 0xf8f3e6, [Math.sin(a) * 1.8, top + 1, Math.cos(a) * 1.8], [0, 0, 0], L.wood)); }
    bpRoof(P, 2.4, top + 2, top + 4.2, 12, 0x2f9fe0, 0xf8f3e6);
    // the slide: a trough winding down round the outside, and its rim
    const mk = (dr, dy) => { const a = []; for (let i = 0; i <= 90; i++) { const t = i / 90, th = t * Math.PI * 2 * 2.6 + 0.4, r = 2.2 + t * 1.25 + dr; a.push([Math.sin(th) * r, (top - 0.2) * (1 - t) + 0.5 + dy, Math.cos(th) * r]); } return a; };
    P.push(bpP(hdTube(mk(0, -0.12), 0.42, 6), 0xf6c42f, [0, 0, 0], [0, 0, 0], L.wood)); P.push(bpP(hdTube(mk(0.5, 0.3), 0.09, 5), 0x2f6fb0, [0, 0, 0], [0, 0, 0], L.paint));
    P.push(bpP(hdRBox(1.1, 2, 0.15, 0.04), 0x2f6fb0, [0, 1, 2.45], [0, 0, 0], L.wood));
    return lookGeo(P);
  });
}
function bpCarousel() {
  const L = LOOK_SURF, P = [], F = [];
  F.push(bpP(new T.CylinderGeometry(5.2, 5.4, 0.5, 28), 0xe8483f, [0, 0.25, 0], [0, 0, 0], L.wood));
  P.push(bpP(new T.CylinderGeometry(4.9, 4.9, 0.2, 28), 0xc79a63, [0, 0.62, 0], [0, 0, 0], L.wood)); P.push(bpP(new T.CylinderGeometry(1.1, 1.3, 4.2, 12), 0xf8f3e6, [0, 2.7, 0], [0, 0, 0], L.paint));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; P.push(bpP(new T.BoxGeometry(0.5, 1.2, 0.08), BP_COL[i % 6], [Math.sin(a) * 1.27, 2.9, Math.cos(a) * 1.27], [0, a, 0], L.paint)); }
  bpRoof(P, 5.4, 4.8, 7.2, 16, 0xe8483f, 0xf8f3e6);
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; P.push(bpP(new T.SphereGeometry(0.12, 6, 4), 0xfff0b0, [Math.sin(a) * 5.45, 4.4, Math.cos(a) * 5.45], [0, 0, 0], L.paint, 1)); }
  for (let i = 0; i < 10; i++) { // little painted horses on brass poles
    const a = i / 10 * 6.283, r = i % 2 ? 3.9 : 2.7, y = 1.6 + (i % 3) * 0.25, x = Math.sin(a) * r, z = Math.cos(a) * r, ry = a + Math.PI / 2, f = [Math.sin(ry), Math.cos(ry)], col = [0xf8f3e6, 0x8a5a38, 0xf0c27a][i % 3];
    P.push(bpP(new T.CylinderGeometry(0.05, 0.05, 4.1, 5), 0xd9b04a, [x, 2.75, z], [0, 0, 0], L.metal));
    P.push(bpP(new T.SphereGeometry(0.42, 9, 7), col, [x, y, z], [0, ry, 0], L.fur, 0, [0.72, 0.8, 1.55])); P.push(bpP(new T.CylinderGeometry(0.15, 0.26, 0.8, 7), col, [x + f[0] * 0.6, y + 0.45, z + f[1] * 0.6], [0.55, ry, 0], L.fur));
    P.push(bpP(new T.SphereGeometry(0.2, 8, 6), col, [x + f[0] * 0.92, y + 0.8, z + f[1] * 0.92], [0.5, ry, 0], L.fur, 0, [0.8, 0.8, 1.5])); P.push(bpP(hdRBox(0.62, 0.16, 0.6, 0.05), BP_COL[i % 6], [x, y + 0.32, z], [0, ry, 0], L.cloth));
    for (const [s, q, lean] of [[-1, 1, 0.7], [1, 1, 0.4], [-1, -1, -0.5], [1, -1, -0.8]]) P.push(bpP(new T.CylinderGeometry(0.07, 0.05, 0.7, 5), col, [x + f[0] * 0.42 * q + f[1] * 0.17 * s, y - 0.5, z + f[1] * 0.42 * q - f[0] * 0.17 * s], [-lean, ry, 0], L.fur));
  }
  return { turn: bpHigh(lookGeo(P)), base: bhLY(lookGeo(F)) };
}
function bpStall(v) { // a striped sideshow stall with prizes on the counter
  return bhGeo('fstall' + v, () => {
    const L = LOOK_SURF, P = [], a = BP_COL[v % 6], w = 0xf8f3e6;
    P.push(bpP(hdRBox(4, 1.1, 2.6, 0.05), a, [0, 0.55, 0], [0, 0, 0], L.wood)); P.push(bpP(hdRBox(4.3, 0.12, 3, 0.03), 0xb98a58, [0, 1.15, 0], [0, 0, 0], L.wood)); P.push(bpP(hdRBox(4, 2, 0.12, 0.03), w, [0, 2, -1.3], [0, 0, 0], L.wood));
    for (const x of [-1.95, 1.95]) for (const z of [-1.3, 1.45]) P.push(bpP(new T.CylinderGeometry(0.07, 0.07, 3.1, 6), w, [x, 1.55, z], [0, 0, 0], L.wood));
    for (let i = 0; i < 8; i++) P.push(bpP(new T.BoxGeometry(0.56, 0.08, 3.7), i % 2 ? a : w, [-1.96 + i * 0.56, 3.35, 0.15], [0.2, 0, 0], L.cloth)); for (let i = 0; i < 8; i++) P.push(bpP(new T.BoxGeometry(0.54, 0.4, 0.05), i % 2 ? w : a, [-1.96 + i * 0.56, 2.82, 1.98], [0, 0, 0], L.cloth));
    for (let i = 0; i < 6; i++) { const x = -1.6 + i * 0.64; P.push(bpP(new T.SphereGeometry(0.2, 7, 6), BP_COL[(i + v) % 6], [x, 1.42, 0.5], [0, 0, 0], L.fur)); P.push(bpP(new T.SphereGeometry(0.13, 7, 6), BP_COL[(i + v) % 6], [x, 1.7, 0.5], [0, 0, 0], L.fur)); P.push(bpP(hdRBox(0.4, 0.5, 0.12, 0.05), BP_COL[(i + v + 2) % 6], [x, 2.3, -1.15], [0, 0, 0], L.cloth)); }
    return lookGeo(P);
  });
}
function bpBandstand() {
  return bhGeo('bandstand', () => {
    const L = LOOK_SURF, P = [], w = 0xf8f3e6, n = 8;
    P.push(bpP(new T.CylinderGeometry(4.3, 4.5, 1, 8), 0xb9a890, [0, 0.5, 0], [0, 0, 0], L.stone)); P.push(bpP(new T.CylinderGeometry(4.35, 4.35, 0.12, 8), 0xc79a63, [0, 1.05, 0], [0, 0, 0], L.wood));
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = Math.sin(a) * 3.9, z = Math.cos(a) * 3.9, b = a + Math.PI / n; P.push(bpP(hdLathe([[0.2, 0], [0.11, 0.3], [0.09, 2.7], [0.22, 3]], 8), w, [x, 1.1, z], [0, 0, 0], L.metal)); if (i) { P.push(bpP(new T.BoxGeometry(2.95, 0.08, 0.08), w, [Math.sin(b) * 3.6, 2, Math.cos(b) * 3.6], [0, b, 0], L.metal)); for (let k = -3; k <= 3; k++) P.push(bpP(new T.CylinderGeometry(0.025, 0.025, 0.9, 4), w, [Math.sin(b) * 3.6 + Math.cos(b) * k * 0.4, 1.55, Math.cos(b) * 3.6 - Math.sin(b) * k * 0.4], [0, 0, 0], L.metal)); } }
    P.push(bpP(new T.ConeGeometry(5, 1.7, 8), 0x3f8f86, [0, 4.95, 0], [0, 0, 0], L.clay)); P.push(bpP(hdLathe([[0.9, 0], [0.85, 0.5], [0.5, 0.95], [0.05, 1.5]], 10), 0x3f8f86, [0, 5.6, 0], [0, 0, 0], L.metal)); P.push(bpP(new T.CylinderGeometry(5, 5, 0.2, 8, 1, true), w, [0, 4.05, 0], [0, 0, 0], L.wood));
    for (let i = 1; i < 3; i++) P.push(bpP(hdRBox(2, 0.33 * (3 - i), 0.5, 0.03), 0xb9a890, [0, 0.165 * (3 - i), 3.9 + i * 0.5], [0, 0, 0], L.stone));
    return lookGeo(P);
  });
}
function bpPicnic(v) { return bhGeo('picnic' + v, () => { const L = LOOK_SURF, P = [], c = BP_COL[v % 6]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) P.push(bpP(new T.BoxGeometry(0.6, 0.05, 0.6), (i + j) % 2 ? c : 0xf8f3e6, [-0.9 + i * 0.6, 0.06, -0.9 + j * 0.6], [0, 0, 0], L.cloth)); P.push(bpP(hdRBox(0.6, 0.4, 0.4, 0.06), 0xa8773f, [0.5, 0.26, -0.4], [0, 0.4, 0], L.wood)); P.push(bpP(new T.CylinderGeometry(0.2, 0.2, 0.04, 10), 0xffffff, [-0.4, 0.11, 0.2], [0, 0, 0], L.paint)); P.push(bpP(new T.SphereGeometry(0.1, 7, 5), 0xd8402f, [-0.4, 0.2, 0.2], [0, 0, 0], L.paint)); return lookGeo(P); }); }
function bpBench() { return bhGeo('bench', () => { const L = LOOK_SURF, P = []; for (let i = 0; i < 3; i++) { P.push(bpP(hdRBox(2.2, 0.07, 0.16, 0.02), 0x9a6a3c, [0, 0.55, -0.2 + i * 0.2], [0, 0, 0], L.wood)); P.push(bpP(hdRBox(2.2, 0.16, 0.06, 0.02), 0x9a6a3c, [0, 0.75 + i * 0.2, -0.34 - i * 0.04], [-0.15, 0, 0], L.wood)); } for (const x of [-0.95, 0.95]) { P.push(bpP(new T.BoxGeometry(0.08, 0.55, 0.5), 0x26323c, [x, 0.28, 0], [0, 0, 0], L.metal)); P.push(bpP(new T.BoxGeometry(0.08, 0.8, 0.08), 0x26323c, [x, 0.9, -0.38], [-0.15, 0, 0], L.metal)); } return lookGeo(P); }); }
function bpHedge() { return bhGeo('hedge', () => { const P = []; for (let i = 0; i < 4; i++) P.push(bpP(hdBush(2.4, 1.9, 300 + i, 3), 0xffffff, [-2.4 + i * 1.6, 0, 0], [0, i * 1.3, 0], LOOK_SURF.leaf)); return lookGeo(P); }); }
function bpBuild() {
  const B = BEACH, C = TUNING.beachPolish; BPOL.spin = []; BPOL.turb = [];
  if (!B.groundH || !C.on || !BEACH.builtHD) return;
  beachThin(trackGroup);
  bhBegin(); const M = BH.mat, r = lookRand('beachpolish'), G = B.groundH;
  const inHouse = (x, z, d) => BPOL.houses.some(h => Math.hypot(h[0] - x, h[1] - z) < d);
  const road = (x, z) => { const n = nearestOnTrack(x, z); return Math.hypot(x - P[n.i].x, z - P[n.i].z) - ROAD_W - SH[n.i]; };
  const put = (geo, x, z, ry = 0, s = 1, mat) => { const m = new T.Mesh(geo, mat || M); m.position.set(x, G(x, z) - 0.05, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; trackGroup.add(m); return m; };
  const spinner = (geo, x, y, z, mat) => { const g = new T.Group(); g.position.set(x, y, z); g.userData.dynamic = true; const m = new T.Mesh(geo, mat || M); m.castShadow = m.receiveShadow = true; g.add(m); trackGroup.add(g); return g; };
  const people = [];
  if (C.fair) {
    // the fair on the front lawn, right of the start straight
    const W = bpWheelGeos(), wx = 84, wz = 48, wy = G(wx, wz), ry = -0.25;
    const fr = put(W.frame, wx, wz, ry); fr.userData.dynamic = true; // (stands with the wheel: neither breaks)
    const hub = spinner(bpHigh(W.wheel), wx, wy + W.H, wz, BH.glow); hub.rotation.order = 'YXZ'; hub.rotation.y = ry;
    const cars = new T.InstancedMesh(bpHigh(W.car), M, 12); cars.userData.dynamic = true; cars.castShadow = true; cars.frustumCulled = false; const cc = new T.Color(); for (let i = 0; i < 12; i++) cars.setColorAt(i, cc.setHex(BP_COL[i % 6])); trackGroup.add(cars);
    BPOL.wheel = { hub, cars, x: wx, y: wy + W.H, z: wz, ry, R: W.R };
    put(bpHelter(), 112, 58, 2.6);
    const cr = bpCarousel(), cx = 58, cz = 41, cb = put(cr.base, cx, cz); cb.userData.dynamic = true; BPOL.spin.push([spinner(cr.turn, cx, G(cx, cz), cz, BH.glow), 0.5]);
    [[70, 30, 3.0], [98, 36, 3.35], [44, 52, 1.9], [70, 62, 0.1], [98, 66, -0.2], [126, 47, 3.8]].forEach(([x, z, a], i) => put(bpStall(i), x, z, a));
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 6 + r() * 26, x = 82 + Math.sin(a) * d, z = 47 + Math.cos(a) * d * 0.55; if (road(x, z) > 5) people.push([x, z, r() * 6.28]); }
    // the green in the far bend
    put(bpBandstand(), 470, 45, 2.4);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + 0.2, x = 470 + Math.sin(a) * 9, z = 45 + Math.cos(a) * 9; put(bpBench(), x, z, a + Math.PI); }
    for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = 13 + r() * 22, x = 468 + Math.sin(a) * d, z = 46 + Math.cos(a) * d * 0.8; if (road(x, z) > 5 && !inHouse(x, z, 5)) { put(bpPicnic(i), x, z, r() * 3); people.push([x + 1.5, z, r() * 6.28], [x - 1.4, z + 0.5, r() * 6.28]); } }
    for (let i = 0; i < 7; i++) { const x = 455 + r() * 45, z = 12 + r() * 70; if (road(x, z) > 7 && Math.hypot(x - 470, z - 45) > 14 && !inHouse(x, z, 6)) bhPlace('tree' + i % 3, () => bhTreeGeo(i % 3), trackGroup, [x, G(x, z), z, r() * 6, 1 + r() * 0.5], [0x418a40, 0x579a4a, 0x769f45][i % 3]); }
  }
  // the lawns: a clipped hedge and trees along the foot of the sea wall, so the grass doesn't just stop
  const tree = (x, z, s) => { const y = G(x, z), i = Math.floor(r() * 3); if (y < B.seaY + 2 || road(x, z) < 6 || inHouse(x, z, 5.5) || (typeof bermAt === 'function' && bermAt(x, z)) || mansions.routes.some(q => { const [a, l] = roofLocal(q, x, z); return a > -18 && a < q.len + 18 && Math.abs(l) < TUNING.roofs.half + 6; })) return; bhPlace('tree' + i, () => bhTreeGeo(i), trackGroup, [x, y - 0.1, z, r() * 6, s], [0x3f8640, 0x569848, 0x739c44][i]); };
  for (let x = 150; x < 372; x += 6.6) { const z = 104 + Math.sin(x * 0.05) * 3; for (const dz of [0]) if (road(x, z) > 5 && Math.abs(G(x, z + 4) - G(x, z)) < 2) bhPlace('hedge', bpHedge, trackGroup, [x, G(x, z) - 0.1, z + dz, (r() - 0.5) * 0.1, 1], 0x4c8f42); if (r() < 0.35) tree(x, z - 7 - r() * 6, 0.9 + r() * 0.5); }
  // the land behind the cliff bends: woods in clumps, hedge lines (one hides the ridge where two slopes meet)
  const clumps = []; for (let i = 0; i < 16; i++) clumps.push([-150 + r() * 260, 285 + r() * 240, 12 + r() * 22]);
  for (const [x, z, d] of clumps) for (let i = 0; i < d * 0.75; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * d; tree(x + Math.sin(a) * q, z + Math.cos(a) * q, 1.1 + r() * 0.8); }
  const hedgeLine = (x0, z0, x1, z1) => { const n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / 6.2), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (road(x, z) > 4 && G(x, z) > 2 && !(i % 19 === 9)) bhPlace('hedge', bpHedge, trackGroup, [x, G(x, z) - 0.15, z, a + (r() - 0.5) * 0.1, 1.05], 0x47863d); } };
  hedgeLine(33, 262, 38, 520); hedgeLine(-160, 330, 110, 345); hedgeLine(-60, 262, -70, 520); hedgeLine(-160, 430, 110, 420);
  // three wind turbines turning on the skyline
  const L = LOOK_SURF, tg = bhGeo('turbine', () => lookGeo([bpP(new T.CylinderGeometry(0.55, 1.1, 30, 12), 0xf3f4f2, [0, 15, 0], [0, 0, 0], L.paint), bpP(hdRBox(1.5, 1.5, 3.6, 0.4), 0xf3f4f2, [0, 30.4, 0.2], [0, 0, 0], L.paint)]));
  const blade = () => { const g = new T.CylinderGeometry(0.12, 0.62, 13, 6); g.scale(1, 1, 0.3); g.translate(0, 7, 0); return g; };
  const rg = bpHigh(lookGeo([0, 1, 2].map(i => bpP(blade(), 0xf6f7f5, [0, 0, 0], [0, 0, i * 2.0944], L.paint)).concat([bpP(new T.SphereGeometry(0.85, 10, 8), 0xe8483f, [0, 0, 0.3], [0, 0, 0], L.paint)])));
  for (const [x, z] of [[-95, 400], [-20, 455], [65, 392]]) { put(tg, x, z, 2.7).userData.dynamic = true; const s = spinner(rg, x + Math.sin(2.7) * 2.2, G(x, z) + 30.4, z + Math.cos(2.7) * 2.2); s.rotation.order = 'YXZ'; s.rotation.y = 2.7; BPOL.turb.push(s); }
  bhFlush();
  if (people.length) { // fair-goers: the same modelled people as the beach crowd, standing about
    const c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1), pm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const sk = [0xf1c27d, 0xe0ac69, 0x8d5524, 0xc68642, 0xffdbac];
    [['body', 1.35], ['legs', 0.4], ['head', 2.2]].forEach(([part, h]) => { const im = new T.InstancedMesh(beachPersonGeo(part), pm, people.length); people.forEach(([x, z, a], i) => { im.setMatrixAt(i, m4.compose(new T.Vector3(x, G(x, z) + h - 0.05, z), q.setFromAxisAngle(up, a), one)); im.setColorAt(i, c.setHex(part === 'body' ? BP_COL[(i * 7) % 6] : sk[(i * 3) % 5])); }); im.castShadow = true; im.userData.dynamic = true; trackGroup.add(im); });
  }
}
const bpM4 = new T.Matrix4(), bpQ = new T.Quaternion(), bpV = new T.Vector3(), bpS1 = new T.Vector3(1, 1, 1), bpUp = new T.Vector3(0, 1, 0);
function bpTick(dt, t) {
  const W = BPOL.wheel, C = TUNING.beachPolish;
  if (W) {
    const a = W.hub.rotation.z = t * C.wheel, cy = Math.cos(W.ry), sy = Math.sin(W.ry); bpQ.setFromAxisAngle(bpUp, W.ry);
    for (let i = 0; i < 12; i++) { const th = i / 12 * Math.PI * 2 - a, lx = Math.sin(th) * W.R, ly = Math.cos(th) * W.R; W.cars.setMatrixAt(i, bpM4.compose(bpV.set(W.x + lx * cy, W.y + ly, W.z - lx * sy), bpQ, bpS1)); }
    W.cars.instanceMatrix.needsUpdate = true;
  }
  for (const [g, s] of BPOL.spin) g.rotation.y = t * s;
  for (const g of BPOL.turb) g.rotation.z = t * 0.9 * C.turbines + g.position.x;
}

// ---------- people (29-d-beach-shanties.js poses them: a body, legs and a head each, tinted per person) ----------
function beachPersonGeo(part) {
  const W = 0xffffff, P = [], cap = (r, l) => new T.CapsuleGeometry(r, l, 3, 7);
  if (part === 'body') { // the shirt (tinted), shorts in a darker shade of it
    P.push([hdLathe([[0.2, -0.32], [0.27, -0.1], [0.3, 0.2], [0.29, 0.42], [0.17, 0.56], [0.1, 0.6]], 10), W, [0, 0, 0], [1, 1, 0.68]]);
    for (const s of [-1, 1]) { P.push([cap(0.1, 0.16), W, [s * 0.34, 0.34, 0], [1, 1, 1], [0, 0, s * 0.5]]); P.push([new T.CylinderGeometry(0.14, 0.17, 0.42, 8), 0x46506a, [s * 0.115, -0.48, 0]]); }
    P.push([new T.CylinderGeometry(0.21, 0.24, 0.2, 10), 0x46506a, [0, -0.32, 0], [1, 1, 0.75]]);
  } else if (part === 'legs') { // skin: legs, bare arms, sandals
    for (const s of [-1, 1]) { P.push([cap(0.085, 0.62), W, [s * 0.12, 0.05, 0]]); P.push([hdRBox(0.15, 0.09, 0.32, 0.03), 0x6a4a3a, [s * 0.12, -0.36, 0.06]]); P.push([cap(0.065, 0.42), W, [s * 0.44, 0.98, 0.04], [1, 1, 1], [-0.25, 0, s * 0.12]]); P.push([new T.SphereGeometry(0.075, 6, 5), W, [s * 0.47, 0.72, 0.11]]); }
  } else { // head, hair, nose
    P.push([new T.SphereGeometry(0.22, 12, 9), W, [0, 0, 0], [0.92, 1.1, 1]]); P.push([new T.CylinderGeometry(0.08, 0.09, 0.2, 7), W, [0, -0.24, 0]]); P.push([new T.SphereGeometry(0.045, 5, 4), 0xe8c0b0, [0, -0.02, 0.22]]);
    P.push([new T.SphereGeometry(0.245, 12, 7, 0, 6.3, 0, 1.55), 0x4a3426, [0, 0.04, -0.03], [0.95, 1.08, 1.02], [-0.25, 0, 0]]); for (const s of [-1, 1]) P.push([new T.SphereGeometry(0.03, 5, 4), 0x201814, [s * 0.08, 0.03, 0.2]]);
  }
  return lookGeo(P);
}

const bpBaseKit = KITS.beach;
KITS.beach = function (def) {
  BPOL.wheel = null; BPOL.spin = []; BPOL.turb = [];
  bpBaseKit(def);
  try { bpBuild(); } catch (e) { console.warn('beach polish', e); }
  const base = themeTick; themeTick = (dt, t) => { if (base) base(dt, t); bpTick(dt, t); };
};
window.__beachPolish = BPOL;
// the first beach was built before the later beach files had loaded: build it again with all of them
if (curTrack && curTrack.theme === 'beach') buildTrack(curTrack.id);
