// ---------- Thistlebridge look pass (Quentin 12-19: the props near the road must hold up next to a Blender-rendered sky) ----------
// 1) Surface detail on everything: every Thistlebridge material carries a "kind" (stone, plaster, timber, roof tiles,
//    slate, leaves, straw, grass, dirt, flagstones, cobbles, cloth, iron). One shared texture array holds a
//    detail pattern per kind (made here in code, tileable), laid on in world space from three sides (so stretched
//    boxes never smear it), with matching bumps and roughness. Vertex colours and instance colours still tint it,
//    so the kit's colours (and the story's charring) stay as they are.
// 2) Merging: all the plain, static scenery the kit builds is baked into one mesh per map cell (src/34-look.js idea),
//    so far more detailed props cost fewer draw calls on the K16 than the old plain ones did.
// 3) The sky: a Blender-rendered panorama (tools/sky/thistle_sky.py) on a sphere round the camera, with the fog
//    matched to its haze and reflections taken from it.
// Nothing here changes the layout, what you can hit, or the story (src/28-thistle.js).
const TH_LOOK = {
  K: { none: 0, stone: 1, plaster: 2, wood: 3, tile: 4, slate: 5, leaf: 6, straw: 7, grass: 8, dirt: 9, flag: 10, cobble: 11, cloth: 12, iron: 13, rock: 14 },
  // metres per texture repeat, and bump strength, per kind
  scale: [1, 4, 3, 2.4, 2.4, 2.4, 2.6, 1.6, 7, 8, 6, 5.5, 1.2, 2, 9, 40],
  bump: [0, 1.6, 0.5, 1.2, 1.8, 1.4, 1.6, 1.0, 0.5, 0.35, 1.4, 2.0, 0.4, 0.6, 1.4, 0],
  tex: null,
};
TUNING.thistleLook = { on: 1, detail: 1, bump: 1, sky: 1, skyExp: 0.72, merge: 1 };
TUNING_RANGES.thistleLook = {
  on: [0, 1, 1, 'Thistlebridge look pass (rebuild track to apply)'], detail: [0, 1.5, 0.05, 'Surface detail strength'],
  bump: [0, 2, 0.05, 'Bump strength'], sky: [0, 1, 1, 'Blender sky'], skyExp: [0.4, 2, 0.05, 'Sky brightness'], merge: [0, 1, 1, 'Merge static scenery'],
};
// which kind a kit colour is (the kit picks colours; these are the ones it uses)
const TH_KIND_OF = (() => {
  const K = TH_LOOK.K, m = new Map(), set = (k, list) => list.forEach(c => m.set(c, k));
  set(K.stone, [0xb3a993, 0xa89e88, 0xb9ae98, 0xa79f8e, 0x8f8676, 0x9a9080, 0xa39a8a, 0x968c7c, 0xa59a84, 0x8f948f, 0x7a6a5a, 0x6f665a]);
  set(K.tile, [0x8e3b2a, 0x9a4b2d, 0x7a3326, 0x6b4a3a]);
  set(K.slate, [0x5a5f6b, 0x4a4a4a]);
  set(K.plaster, [0xf1e6cf, 0xe8d7b0, 0xf4efe3, 0xdcc49a, 0xe9dcc6, 0xc9d3c2, 0xece0c4, 0xf0e3c6, 0xe9dfca, 0xf4efe3, 0xf4f1e8]);
  set(K.wood, [0x4a3424, 0x5a3a22, 0x6d4426, 0x8a6a48, 0x7a5a3a, 0x7a5232, 0x6b4a2a, 0x5a3d26, 0x8a5a32, 0x7a4a26, 0xb98a52, 0x3b3026, 0x3a2a1e, 0xa0392a]);
  set(K.leaf, [0x3f6d2a, 0x2f6b2e, 0x3d7a32, 0x2f6b2a, 0x3f7f35]);
  set(K.straw, [0xe2c26a, 0xe6c36a]);
  set(K.grass, [0x6aa84a]);
  set(K.dirt, [0xcdb58a, 0xb39b70]);
  set(K.iron, [0x2b2b2b, 0x2b2622, 0x9e9e9e]);
  set(K.cloth, [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00, 0x8e24aa, 0xb71c1c, 0x1e4fa0]);
  return m;
})();
function thKindOf(hex) { return TH_KIND_OF.get(hex) || 0; }

// ---------- the detail textures (512 x 512, one layer per kind; R = brightness, G = height, B = roughness) ----------
function thLookTextures() {
  if (TH_LOOK.tex) return TH_LOOK.tex;
  const S = 512, LAYERS = 16, data = new Uint8Array(S * S * 4 * LAYERS);
  // tileable value noise on a [0,1) square, period p cells
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (u, v, p, s) => {
    const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const a = hash(((xi % p) + p) % p, ((yi % p) + p) % p, s), b = hash((((xi + 1) % p) + p) % p, ((yi % p) + p) % p, s);
    const c = hash(((xi % p) + p) % p, (((yi + 1) % p) + p) % p, s), d = hash((((xi + 1) % p) + p) % p, (((yi + 1) % p) + p) % p, s);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const fbm = (u, v, p, s, oct = 4) => { let t = 0, amp = 0.5, n = 0; for (let o = 0; o < oct; o++) { t += amp * vn(u, v, p << o, s + o * 17); n += amp; amp *= 0.5; } return t / n; };
  // jittered-grid cells (Worley), tileable: returns [F1, F2, cell id]
  const worley = (u, v, p, s) => {
    const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j, wx = ((cx % p) + p) % p, wy = ((cy % p) + p) % p;
      const px = cx + hash(wx, wy, s), py = cy + hash(wx, wy, s + 9), d = Math.hypot(px - x, py - y);
      if (d < f1) { f2 = f1; f1 = d; id = hash(wx, wy, s + 3); } else if (d < f2) f2 = d;
    }
    return [f1, f2, id];
  };
  const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  // brick-like courses: rows of blocks with random widths (u across, v up), tileable
  const courses = (u, v, rows, cols, s) => {
    const r = Math.floor(v * rows), fv = v * rows - r, off = hash(r, 0, s);
    const x = (u + off) * cols, c = Math.floor(x), fu = x - c, id = hash(((c % cols) + cols) % cols, r, s + 1);
    return { fu, fv, id, r, c };
  };
  const K = TH_LOOK.K;
  const gen = {
    [K.stone]: (u, v) => { // ashlar: 8 courses, blocks ~1 m, worn edges, lichen speckle
      const b = courses(u, v, 8, 4, 11), e = Math.min(b.fu, 1 - b.fu) * 4, f = Math.min(b.fv, 1 - b.fv) * 8 * 0.5; // edge distances in metres-ish
      const mort = sm(0.02, 0.07, Math.min(e, f)), n = fbm(u, v, 16, 3), sp = vn(u, v, 128, 5);
      const tone = 0.72 + 0.2 * b.id + 0.12 * (n - 0.5) - 0.06 * sp;
      return [mort ? tone * (0.55 + 0.45 * mort) : 0.5, 0.15 + 0.7 * mort * (0.85 + 0.15 * n), 0.85 + 0.15 * (1 - mort)];
    },
    [K.plaster]: (u, v) => { const n = fbm(u, v, 8, 21), f = vn(u, v, 48, 4); return [0.84 + 0.1 * (n - 0.5) * 2 + 0.03 * (f - 0.5) - 0.08 * sm(0.62, 0.8, fbm(u, v, 4, 7, 3)), 0.5 + 0.3 * f, 0.9]; },
    [K.wood]: (u, v) => { // vertical boards with grain
      const P = 8, x = u * P, c = Math.floor(x), fu = x - c, id = hash(c % P, 0, 31), g = fbm((u * 1.0 + id), v * 0.12, 32, 33, 3);
      const grain = 0.5 + 0.5 * Math.sin((g * 40 + fu * 3) * 1.0), gap = sm(0.0, 0.06, Math.min(fu, 1 - fu));
      return [(0.62 + 0.25 * id + 0.12 * grain) * (0.45 + 0.55 * gap), 0.2 + 0.6 * gap + 0.1 * grain, 0.85];
    },
    [K.tile]: (u, v) => { // clay pantiles: overlapping rows, each tile darker at its top (under the one above)
      const b = courses(u, 1 - v, 14, 10, 41), e = Math.min(b.fu, 1 - b.fu), round = Math.sqrt(Math.max(0, 1 - (2 * b.fu - 1) ** 2));
      const lap = sm(0, 0.35, b.fv), n = vn(u, v, 64, 6);
      return [(0.62 + 0.3 * b.id + 0.08 * n) * (0.55 + 0.45 * lap) * (0.75 + 0.25 * round) * (0.7 + 0.3 * sm(0, 0.08, e)), 0.2 + 0.55 * lap * round + 0.2 * (1 - b.fv), 0.75];
    },
    [K.slate]: (u, v) => { const b = courses(u, 1 - v, 16, 12, 51), e = Math.min(b.fu, 1 - b.fu), lap = sm(0, 0.25, b.fv), n = fbm(u, v, 32, 8, 2);
      return [(0.7 + 0.25 * b.id + 0.1 * n) * (0.6 + 0.4 * lap) * (0.75 + 0.25 * sm(0, 0.05, e)), 0.2 + 0.6 * lap, 0.6 + 0.3 * b.id]; },
    [K.leaf]: (u, v) => { const [f1, , id] = worley(u, v, 22, 61), w2 = worley(u, v, 48, 62), lit = 1 - cl(f1 * 1.4);
      return [0.45 + 0.45 * lit * (0.7 + 0.3 * id) + 0.1 * (1 - cl(w2[0] * 1.5)), 0.15 + 0.8 * lit, 0.9]; },
    [K.straw]: (u, v) => { const s = fbm(u * 1.0, v, 64, 71, 2), st = 0.5 + 0.5 * Math.sin((u * 220 + s * 12)); return [0.7 + 0.22 * st + 0.08 * (vn(u, v, 16, 72) - 0.5), 0.3 + 0.5 * st, 0.95]; },
    [K.grass]: (u, v) => { const n = fbm(u, v, 8, 81), f = vn(u, v, 64, 82), f2 = vn(u, v, 128, 83); return [0.7 + 0.2 * (n - 0.5) * 2 + 0.07 * (f - 0.5) + 0.03 * (f2 - 0.5), 0.3 + 0.4 * f2 + 0.3 * f, 0.95]; },
    [K.dirt]: (u, v) => { // packed earth with pebbles
      const n = fbm(u, v, 8, 91), [f1, , id] = worley(u, v, 40, 92), peb = id > 0.8 ? 1 - sm(0.18, 0.34, f1) : 0, f = fbm(u, v, 32, 93, 2);
      return [0.74 + 0.16 * (n - 0.5) * 2 + 0.04 * (f - 0.5) + 0.08 * peb * (id - 0.6) * 2.5 - 0.03 * peb, 0.35 + 0.15 * f + 0.2 * peb, 0.9 - 0.1 * peb];
    },
    [K.flag]: (u, v) => { const b = courses(u, v, 5, 4, 101), e = Math.min(Math.min(b.fu, 1 - b.fu) * 6 / 4, Math.min(b.fv, 1 - b.fv) * 6 / 5), gap = sm(0.015, 0.05, e), n = fbm(u, v, 16, 102);
      return [(0.7 + 0.22 * b.id + 0.1 * (n - 0.5)) * (0.5 + 0.5 * gap), 0.1 + 0.8 * gap - 0.1 * sm(0.05, 0.3, e) * (n - 0.5), 0.8]; },
    [K.cobble]: (u, v) => { const [f1, f2, id] = worley(u, v, 13, 111), e = f2 - f1, dome = sm(0.0, 0.28, e), n = vn(u, v, 128, 112);
      return [(0.7 + 0.25 * id + 0.05 * n) * (0.55 + 0.45 * dome), 0.05 + 0.9 * dome, 0.7 + 0.3 * (1 - dome)]; },
    [K.cloth]: (u, v) => { const w = 0.5 + 0.25 * Math.sin(u * 2 * Math.PI * 96) + 0.25 * Math.sin(v * 2 * Math.PI * 96), n = fbm(u, v, 8, 121); return [0.82 + 0.1 * w + 0.12 * (n - 0.5), 0.4 + 0.3 * w, 0.95]; },
    [K.iron]: (u, v) => { const n = fbm(u, v, 16, 131), r = sm(0.55, 0.75, fbm(u, v, 8, 132)); return [0.75 + 0.2 * (n - 0.5) + 0.25 * r, 0.5 + 0.2 * n, 0.5 + 0.4 * r]; },
    [K.rock]: (u, v) => { const n = fbm(u, v, 6, 141, 5), w = fbm(u, v, 3, 143, 3), st = 0.5 + 0.5 * Math.sin((v + w * 0.15) * 6.283 * 7), cr = sm(0.05, 0.25, st); return [(0.68 + 0.28 * (n - 0.5) * 2) * (0.7 + 0.3 * cr), 0.2 + 0.4 * n + 0.4 * cr, 0.95]; },
    15: (u, v) => { const n = fbm(u, v, 4, 151, 4); return [n, n, 0.5]; }, // big soft blotches (breaks up repeats)
  };
  for (let L = 0; L < LAYERS; L++) {
    const f = gen[L], base = L * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = base + (y * S + x) * 4;
      if (!f) { data[i] = 196; data[i + 1] = 128; data[i + 2] = 128; data[i + 3] = 255; continue; }
      const r = f(x / S, y / S);
      data[i] = Math.round(cl(r[0]) * 255); data[i + 1] = Math.round(cl(r[1]) * 255); data[i + 2] = Math.round(cl(r[2]) * 255); data[i + 3] = 255;
    }
  }
  const t = new T.DataArrayTexture(data, S, S, LAYERS);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  TH_LOOK.tex = t;
  return t;
}

// ---------- the shader patch: world-space detail from three sides, bump, roughness ----------
const TH_LOOK_U = { detail: { value: 1 }, bump: { value: 1 } };
function thLook(m, kind = 0) {
  if (!TUNING.thistleLook.on || !m || m.userData.thLook || (typeof settings !== 'undefined' && settings.gfx === 'low')) return m;
  const tex = thLookTextures();
  m.userData.thLook = true; m.userData.lkKind = kind;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev && prev !== T.Material.prototype.onBeforeCompile) prev(sh, r);
    sh.uniforms.uLkTex = { value: tex }; sh.uniforms.uLkKind = { value: kind };
    sh.uniforms.uLkS = { value: TH_LOOK.scale }; sh.uniforms.uLkB = { value: TH_LOOK.bump };
    sh.uniforms.uLkDetail = TH_LOOK_U.detail; sh.uniforms.uLkBump = TH_LOOK_U.bump;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lkKind;\nuniform float uLkKind;\nvarying vec3 vLkW;\nvarying vec3 vLkN;\nvarying float vLkK;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 lkw = vec4(transformed, 1.0); vec3 lkn = objectNormal;
  #ifdef USE_INSTANCING
    lkw = instanceMatrix * lkw; lkn = mat3(instanceMatrix) * lkn;
  #endif
    lkw = modelMatrix * lkw; vLkW = lkw.xyz; vLkN = normalize(mat3(modelMatrix) * lkn); vLkK = lkKind > 0.5 ? lkKind : uLkKind; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray uLkTex; uniform float uLkS[16]; uniform float uLkB[16]; uniform float uLkDetail; uniform float uLkBump;
varying vec3 vLkW; varying vec3 vLkN; varying float vLkK;
vec3 lkPerturb(vec3 sp, vec3 sn, vec2 dh, float fd) {
  vec3 sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2), o = abs(det) * sn - g; float ol = length(o); return ol > 1e-8 ? o / ol : sn;
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  float lkK = floor(vLkK + 0.5); int lki = int(lkK); vec4 lkD = vec4(0.77, 0.5, 0.5, 1.0); float lkBs = 0.0;
  if (lkK > 0.5) {
    float s = 1.0 / uLkS[lki]; vec3 lkn0 = vLkN + vec3(0.0, 1e-4, 0.0), bw = pow(abs(normalize(lkn0)), vec3(6.0)); bw /= (bw.x + bw.y + bw.z + 1e-6);
    vec3 lkn = normalize(lkn0);
    if ((lki == 4 || lki == 5) && abs(lkn.y) > 0.12 && abs(lkn.y) < 0.97) { // roofs: tiles laid along the slope of each face
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), lkn)), rb = cross(lkn, rt);
      lkD = texture(uLkTex, vec3(dot(vLkW, rt) * s, -dot(vLkW, rb) * s, lkK));
    } else
    lkD = texture(uLkTex, vec3(vLkW.zy * s, lkK)) * bw.x + texture(uLkTex, vec3(vLkW.xz * s, lkK)) * bw.y + texture(uLkTex, vec3(vLkW.xy * s, lkK)) * bw.z;
    float mac = texture(uLkTex, vec3(vLkW.xz * 0.025 + vLkW.y * 0.01, 15.0)).r;
    diffuseColor.rgb *= mix(1.0, lkD.r * 1.3 * (0.86 + 0.28 * mac), uLkDetail);
    lkBs = uLkB[lki] * uLkBump;
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.7 + 0.6 * lkD.b, uLkDetail), 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float lkH = lkD.g; vec2 lkdh = vec2(dFdx(lkH), dFdy(lkH)) * lkBs; if (lkBs > 0.0) { vec3 nn = lkPerturb(-vViewPosition, normal, lkdh, faceDirection); if (nn == nn) normal = nn; } }`);
  };
  m.customProgramCacheKey = () => 'thlook';
  m.needsUpdate = true;
  return m;
}
// the kit's material for a colour, with the detail for that colour
function thLookMat(c, o) {
  const m = new T.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, ...(o || {}) });
  if (o && (o.transparent || o.emissive != null && (o.emissiveIntensity || 1) > 0.5)) return m;
  return thLook(m, thKindOf(c));
}
// give a vertex-coloured geometry a per-vertex kind
function thSetKind(geo, kind) {
  const n = geo.attributes.position.count, a = new Float32Array(n);
  if (typeof kind === 'function') for (let i = 0; i < n; i++) a[i] = kind(i); else a.fill(kind);
  geo.setAttribute('lkKind', new T.BufferAttribute(a, 1)); return geo;
}

// ---------- merge every plain static mesh into one vertex-coloured, kind-tagged mesh per map cell ----------
// (skips anything that moves, hides, is instanced, transparent, glowing, textured or has its own shader)
function thLookMerge(root, cell = 160) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), mtx = new T.Matrix4(), groups = new Map(), list = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.visible) return;
    for (let a = o; a && a !== root; a = a.parent) if (a.userData.dynamic || !a.visible) return;
    const m = o.material, g = o.geometry;
    if (!m.userData.thLook || m.transparent || m.map || (m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0) || m.metalness > 0.2 || !g.attributes.position || !g.attributes.normal) return;
    list.push(o);
  });
  const wp = new T.Vector3();
  for (const o of list) {
    const m = o.material; o.getWorldPosition(wp);
    const key = Math.floor(wp.x / cell) + ':' + Math.floor(wp.z / cell) + ':' + (m.side === T.DoubleSide ? 'd' : 's') + (o.castShadow ? 'c' : '');
    (groups.get(key) || groups.set(key, []).get(key)).push(o);
  }
  const mats = { s: thLook(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 0), d: null };
  mats.d = thLook(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }), 0);
  let saved = 0;
  for (const [key, objs] of groups) {
    let total = 0; const parts = [];
    for (const o of objs) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      mtx.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mtx);
      parts.push([g, o]); total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), kin = new Float32Array(total);
    let off = 0;
    for (const [g, o] of parts) {
      const n = g.attributes.position.count, c = o.material.color, vc = o.material.vertexColors && g.attributes.color, kk = g.attributes.lkKind;
      pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3);
      for (let i = 0; i < n; i++) {
        const j = (off + i) * 3;
        col[j] = c.r * (vc ? vc.getX(i) : 1); col[j + 1] = c.g * (vc ? vc.getY(i) : 1); col[j + 2] = c.b * (vc ? vc.getZ(i) : 1);
        kin[off + i] = kk ? kk.getX(i) : o.material.userData.lkKind || 0;
      }
      off += n; g.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('color', new T.BufferAttribute(col, 3)); out.setAttribute('lkKind', new T.BufferAttribute(kin, 1));
    out.computeBoundingSphere();
    const mesh = new T.Mesh(out, key.includes('d') ? mats.d : mats.s); mesh.castShadow = key.endsWith('c'); mesh.receiveShadow = true; root.add(mesh);
    for (const o of objs) o.parent.remove(o);
    saved += objs.length - 1;
  }
  return saved;
}

// ---------- after the kit: bake the plain static scenery together ----------
const thLookBaseKit = KITS.thistle;
KITS.thistle = function (def) {
  thLookBaseKit(def);
  if (!TUNING.thistleLook.on) return;
  TH_LOOK_U.detail.value = TUNING.thistleLook.detail; TH_LOOK_U.bump.value = TUNING.thistleLook.bump;
  try { if (TUNING.thistleLook.merge) TH_LOOK.saved = thLookMerge(trackGroup); } catch (e) { console.warn('thistle look merge:', e); }
  try { if (TUNING.thistleLook.sky && typeof thLookSky === 'function') thLookSky(); } catch (e) { console.warn('thistle sky:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); thLookSkyTick(); };
};

// ---------- modelled props: many simple pieces merged into one vertex-coloured, kind-tagged geometry ----------
// part: [geometry, colour, [x, y, z], [sx, sy, sz], [rx, ry, rz], kind]  (kind defaults to the colour's kind)
const _thM = new T.Matrix4(), _thQ = new T.Quaternion(), _thE = new T.Euler(), _thV = new T.Vector3(), _thS = new T.Vector3(), _thC = new T.Color();
function thGeo(parts) {
  const gs = []; let total = 0;
  for (const [geo, colour, p = [0, 0, 0], s = [1, 1, 1], r0, kind] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), r = r0 || [0, 0, 0];
    if (!g.attributes.normal) g.computeVertexNormals();
    _thE.set(r[0], r[1], r[2], 'YXZ'); _thQ.setFromEuler(_thE); _thM.compose(_thV.set(p[0], p[1], p[2]), _thQ, _thS.set(s[0], s[1], s[2]));
    g.applyMatrix4(_thM); gs.push([g, _thC.set(colour).clone(), kind != null ? kind : thKindOf(colour)]); total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), kin = new Float32Array(total);
  let off = 0;
  for (const [g, c, k] of gs) {
    const n = g.attributes.position.count; pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3);
    for (let i = 0; i < n; i++) { col[(off + i) * 3] = c.r; col[(off + i) * 3 + 1] = c.g; col[(off + i) * 3 + 2] = c.b; kin[off + i] = k; }
    off += n; g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3)); out.setAttribute('lkKind', new T.BufferAttribute(kin, 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
// shared shapes (unit sized)
const TH_G = (() => {
  const box = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(1, 1, 1, 14), cyl8 = new T.CylinderGeometry(1, 1, 1, 8), cyl6 = new T.CylinderGeometry(1, 1, 1, 6);
  const cone = new T.ConeGeometry(1, 1, 12), cone8 = new T.ConeGeometry(1, 1, 8), cone4 = new T.ConeGeometry(1, 1, 4), sph = new T.SphereGeometry(1, 12, 9), sph6 = new T.SphereGeometry(1, 8, 6);
  const ico = new T.IcosahedronGeometry(1, 1), ico0 = new T.IcosahedronGeometry(1, 0), sph4 = new T.SphereGeometry(1, 6, 4), cyl5 = new T.CylinderGeometry(1, 1, 1, 6, 1, true), cone6 = new T.ConeGeometry(1, 1, 7, 1, true);
  // a roof: 1 wide (x), 1 tall, 1 deep (z), ridge along z, wound outwards
  const prism = (() => { const g = new T.BufferGeometry(), v = [], A = [-0.5, 0], B = [0.5, 0], C = [0, 1];
    const tri = (p, q, r, z) => v.push(p[0], p[1], z, q[0], q[1], z, r[0], r[1], z);
    tri(A, B, C, 0.5); tri(B, A, C, -0.5);
    const quad = (p, q, z0, z1) => v.push(p[0], p[1], z0, q[0], q[1], z0, q[0], q[1], z1, p[0], p[1], z0, q[0], q[1], z1, p[0], p[1], z1);
    quad(A, C, 0.5, -0.5); quad(C, B, 0.5, -0.5); quad(B, A, 0.5, -0.5);
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); return g.toNonIndexed ? (g.computeVertexNormals(), g) : g; })();
  const lathe = (pts, seg = 14) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
  // a barrel: unit cylinder space (radius <= 1, y -0.5..0.5), bulging middle
  const barrel = lathe([[0.001, -0.5], [0.8, -0.5], [0.92, -0.3], [1, 0], [0.92, 0.3], [0.8, 0.5], [0.001, 0.5]], 14);
  // a pumpkin: ribbed squashed sphere (unit sphere space)
  const pumpkin = (() => { const g = new T.SphereGeometry(1, 20, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = 1 - 0.08 * Math.pow(Math.abs(Math.cos(a * 4)), 0.5); p.setXYZ(i, x * r, p.getY(i) * (0.8 + 0.2 * Math.abs(p.getY(i))), z * r); } g.computeVertexNormals(); return g; })();
  return { box, cyl, cyl8, cyl6, cone, cone8, cone4, sph, sph6, sph4, cyl5, cone6, ico, ico0, prism, barrel, pumpkin, lathe };
})();
// fade a ground strip out along both sides with a ragged edge (the lane's wheel ruts and its grassy borders).
// The strip's uv = metres across the lane, metres along it; a..b = the strip's sides in metres, w = how wide the fade is
function thSoftStrip(mesh, a, b, w) {
  const m = mesh.material, prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1;
  const U = { tsA: { value: a }, tsB: { value: b }, tsW: { value: w } };
  m.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 tsUV;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntsUV = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 tsUV; uniform float tsA, tsB, tsW;
      float tsH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float tsN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(tsH(i), tsH(i + vec2(1, 0)), f.x), mix(tsH(i + vec2(0, 1)), tsH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <opaque_fragment>', `{ float x = abs(tsUV.x), n = (tsN(tsUV * vec2(0.9, 0.35)) - 0.5) * 1.1 + (tsN(tsUV * 2.6) - 0.5) * 0.7;
        float e = min(x - tsA, tsB - x) + n * tsW * 0.6; diffuseColor.a *= smoothstep(0.0, tsW, e) * (0.72 + 0.28 * tsN(tsUV * vec2(1.6, 0.22) + 7.0)); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|soft'; }; m.needsUpdate = true;
  return mesh;
}
// a vertex-coloured, detailed material (one per use; tint with color)
function thVMat(o) { return thLook(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...(o || {}) }), 0); }

// ---- a timber-framed house: w wide (x), d deep (z), h to the eaves; front faces +z. One geometry. ----
// r: a seeded random; o: { wall, roof, gable (front gable), floors }
function thHouseParts(w, d, h, r, o = {}) {
  const G = TH_G, B = G.box, P = [], add = (geo, c, p, s, ro, k) => P.push([geo, c, p, s, ro || [0, 0, 0], k]);
  const timber = r() < 0.5 ? 0x3e2c1e : 0x4a3424, wall = o.wall || 0xf1e6cf, roof = o.roof || 0x8e3b2a, stone = 0xa79f8e;
  const floors = o.floors || Math.max(1, Math.round(h / 4.2)), fh = h / floors, jet = 0.55;
  add(B, stone, [0, 0.4, 0], [w + 0.3, 0.8, d + 0.3]); // plinth
  let topW = w, topD = d, topZ = 0;
  for (let f = 0; f < floors; f++) {
    const fw = w + (f ? 0.3 : 0), fd = d + f * jet, fz = f * jet / 2, y0 = f * fh;
    add(B, wall, [0, y0 + fh / 2 + (f ? 0 : 0.4), fz], [fw, fh - (f ? 0 : 0.8), fd]);
    // the frame on the front: corner posts, studs, rails, braces
    const zf = fz + fd / 2 + 0.06, nS = Math.max(2, Math.round(fw / 3.4));
    for (let i = 0; i <= nS; i++) { const x = -fw / 2 + i * fw / nS; add(B, timber, [x, y0 + fh / 2, zf], [i % nS ? 0.2 : 0.3, fh, 0.14]); }
    add(B, timber, [0, y0 + 0.12 + (f ? 0 : 0.8), zf], [fw + 0.1, 0.26, 0.16]);
    add(B, timber, [0, y0 + fh * 0.62, zf], [fw, 0.16, 0.12]);
    if (f || r() < 0.5) for (const s of [-1, 1]) { const bw = 0.9, bx = s * (fw / 2 - 0.45 - 0.15), L = Math.hypot(bw, fh * 0.45); add(B, timber, [bx, y0 + fh * 0.36 + (f ? 0 : 0.3), zf], [0.15, L, 0.1], [0, 0, s * Math.atan2(bw, fh * 0.45)]); }
    // the sides: corner posts and rails
    for (const s of [-1, 1]) { const xs = s * (fw / 2 + 0.06); add(B, timber, [xs, y0 + fh / 2, fz], [0.14, fh, 0.22]); add(B, timber, [xs, y0 + fh * 0.62, fz], [0.12, 0.16, fd]);
      for (const e of [-1, 1]) add(B, timber, [xs, y0 + fh / 2, fz + e * (fd / 2 - 0.1)], [0.16, fh, 0.24]); }
    if (f) { // the jetty: a beam and brackets under the overhang
      add(B, timber, [0, y0 + 0.05, zf - 0.04], [fw + 0.2, 0.34, 0.3]);
      for (let i = 0; i <= nS; i += 1) add(B, timber, [-fw / 2 + i * fw / nS, y0 - 0.35, zf - jet / 2 - 0.05], [0.18, 0.18, jet + 0.1], [0.6, 0, 0]);
    }
    // windows: frame, glass, mullions, sill, shutters sometimes
    for (let i = 0; i < nS; i++) {
      const wx = -fw / 2 + (i + 0.5) * fw / nS, wy = y0 + fh * 0.55 + (f ? 0 : 0.2);
      if (f === 0 && i === Math.floor(nS / 2)) { // the door
        add(B, 0x5a3a22, [wx, 0.8 + 1.25, zf + 0.02], [1.4, 2.5, 0.12], null, 3); add(B, timber, [wx, 0.8 + 2.6, zf + 0.05], [1.8, 0.24, 0.18]);
        add(B, 0x2b2b2b, [wx + 0.45, 0.8 + 1.2, zf + 0.1], [0.12, 0.12, 0.08]); add(B, stone, [wx, 0.12, zf + 0.5], [2, 0.24, 0.8]);
        continue;
      }
      const ww = Math.min(1.3, fw / nS - 1.4), wh = Math.min(1.5, fh * 0.4);
      add(B, 0x3a4a5c, [wx, wy, zf + 0.0], [ww, wh, 0.1], null, 0);
      add(B, timber, [wx, wy, zf + 0.07], [0.08, wh, 0.06]); add(B, timber, [wx, wy + wh * 0.1, zf + 0.07], [ww, 0.07, 0.06]);
      for (const e of [-1, 1]) { add(B, timber, [wx + e * ww / 2, wy, zf + 0.05], [0.12, wh + 0.12, 0.1]); add(B, timber, [wx, wy + e * wh / 2, zf + 0.05], [ww + 0.2, 0.12, 0.12]); }
      add(B, stone, [wx, wy - wh / 2 - 0.1, zf + 0.12], [ww + 0.35, 0.1, 0.25]);
      if (o.shutters) for (const e of [-1, 1]) add(B, o.shutters, [wx + e * (ww / 2 + 0.32), wy, zf + 0.1], [0.55, wh, 0.06], null, 3);
      if (f && r() < 0.3) add(B, 0x6b4a2a, [wx, wy - wh / 2 - 0.35, zf + 0.3], [ww + 0.1, 0.35, 0.4], null, 3), add(G.ico0, [0xd84a4a, 0xe8c547, 0xb05fc2][Math.floor(r() * 3)], [wx, wy - wh / 2 - 0.05, zf + 0.3], [ww * 0.5, 0.25, 0.22], null, 6); // window box of flowers
    }
    topW = fw; topD = fd; topZ = fz;
  }
  // the roof: overhanging eaves, ridge tiles, bargeboards on the gables
  const rh = (o.gable ? topW : topD) * 0.62 + 1.2, ov = 0.6;
  if (!o.gable) {
    add(G.prism, roof, [0, h + 0.4, topZ], [topD + ov * 2, rh, topW + 0.8], [0, Math.PI / 2, 0]);
    add(G.cyl8, 0x6b3a2a, [0, h + 0.4 + rh, topZ], [0.22, topW + 0.8, 0.22], [0, 0, Math.PI / 2], 4);
    for (const s of [-1, 1]) { add(G.prism, wall, [s * (topW / 2 - 0.02), h + 0.4, topZ], [topD - 0.05, rh * 0.98, 0.06], [0, Math.PI / 2, 0]); }
  } else {
    add(G.prism, roof, [0, h + 0.4, topZ], [topW + ov * 2, rh, topD + 0.8]);
    add(G.cyl8, 0x6b3a2a, [0, h + 0.4 + rh, topZ], [0.22, topD + 0.8, 0.22], [Math.PI / 2, 0, 0], 4);
    // the front gable: plaster with a timber king post and braces, and a small window
    const zf = topZ + topD / 2 + 0.06;
    add(G.prism, wall, [0, h + 0.4, topZ + topD / 2 - 0.05], [topW - 0.05, rh * 0.98, 0.1]);
    add(B, timber, [0, h + 0.4 + rh * 0.45, zf], [0.22, rh * 0.9, 0.12]);
    for (const s of [-1, 1]) add(B, timber, [s * topW * 0.22, h + 0.4 + rh * 0.25, zf], [0.16, rh * 0.55, 0.1], [0, 0, -s * 0.6]);
    add(B, 0x23303d, [0, h + 0.4 + rh * 0.35, zf + 0.01], [0.9, 1, 0.08], null, 0);
    for (const s of [-1, 1]) add(B, 0x5a3a22, [s * (topW / 2 + ov) / 2, h + 0.4 + rh / 2, topZ + topD / 2 + 0.42], [0.2, Math.hypot(topW / 2 + ov, rh) + 0.3, 0.14], [0, 0, s * Math.atan2(topW / 2 + ov, rh)], 3);
  }
  // chimney: a stone stack with a cap and pots
  if (r() < 0.75) { const cx = (r() < 0.5 ? -1 : 1) * topW * 0.3, cz = topZ - topD * 0.15, ch = rh + 2.2;
    add(B, 0xa08f7c, [cx, h + ch / 2, cz], [1.2, ch, 1.1]); add(B, 0x8f8070, [cx, h + ch + 0.12, cz], [1.45, 0.24, 1.35]);
    for (const e of [-0.25, 0.25]) add(G.cyl8, 0xa0522d, [cx + e, h + ch + 0.55, cz], [0.18, 0.6, 0.18], null, 4); }
  if (o.sign) { add(B, timber, [topW / 2 - 0.6, fh * 1.0, d / 2 + 0.9], [0.1, 0.1, 1.6]); add(B, o.sign, [topW / 2 - 0.6, fh * 1.0 - 0.6, d / 2 + 1.4], [0.08, 0.9, 0.9], null, 3); }
  return P;
}

// ---- a market stall: plank counter, four posts, a striped canvas awning, goods (crates of apples, baskets,
// bread, cloth bolts, cheeses), a hanging sign. Same footprint as the old one (about 6 x 2.6 m, 3.2 m high);
// local +z is the customer side. ----
function thStallParts(col, r, big) {
  const G = TH_G, B = G.box, P = [], add = (geo, c, p, s, ro, k) => P.push([geo, c, p, s, ro || [0, 0, 0], k]);
  const W = big ? 7 : 6, D = big ? 3 : 2.6, H = big ? 3.6 : 3.2, wood = 0x8a6a48, dark = 0x5a3a22, K = TH_LOOK.K;
  add(B, wood, [0, 0.55, 0], [W, 1.1, D * 0.85], null, K.wood);                        // the counter
  add(B, 0x6d4f33, [0, 1.12, 0.05], [W + 0.2, 0.08, D * 0.95], null, K.wood);          // its top
  for (let i = 0; i < 6; i++) add(B, i % 2 ? 0x7a5a3a : 0x8f6e4a, [-W / 2 + (i + 0.5) * W / 6, 0.55, D * 0.43], [W / 6 - 0.04, 1.0, 0.06], null, K.wood); // front planks
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(B, dark, [sx * (W / 2 - 0.15), H / 2 + (sz > 0 ? -0.25 : 0), sz * (D / 2 - 0.1)], [0.16, H - (sz > 0 ? 0.5 : 0), 0.16], null, K.wood);
  // the awning: striped slats sloping down to the front, with a scalloped valance
  const n = 8, slope = 0.32, L = D + 0.9;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 - 0.1 + (i + 0.5) * (W + 0.2) / n, c = i % 2 ? 0xf3ead6 : col;
    add(B, c, [x, H + 0.15 - 0.0, 0.2], [(W + 0.2) / n + 0.01, 0.05, L], [-slope, 0, 0], K.cloth);
    add(G.cyl8, c, [x, H + 0.15 - Math.sin(slope) * L / 2 - 0.22, 0.2 + Math.cos(slope) * L / 2], [(W + 0.2) / n / 2, 0.06, 0.32], [Math.PI / 2, 0, 0], K.cloth);
  }
  add(B, dark, [0, H + 0.15 + Math.sin(slope) * L / 2, 0.2 - Math.cos(slope) * L / 2], [W + 0.3, 0.12, 0.12], null, K.wood);
  // goods on the counter
  const GOODS = [
    () => { const c = [0xc62828, 0x7cb342, 0xffb300][Math.floor(r() * 3)]; return [[B, 0xb98a52, [0, 0.18, 0], [1.1, 0.36, 0.8], null, K.wood], ...Array.from({ length: 6 }, (_, j) => [G.sph6, c, [-0.35 + (j % 3) * 0.35, 0.42, -0.18 + Math.floor(j / 3) * 0.36], [0.16, 0.15, 0.16], null, 0])]; },
    () => [[G.cyl, 0xc9a26a, [0, 0.2, 0], [0.5, 0.4, 0.5], null, K.straw], [G.sph6, 0xd9a85b, [0.05, 0.42, 0.05], [0.4, 0.14, 0.35], null, 0]],          // basket of bread
    () => [[G.cyl, 0xf1d27a, [0, 0.16, 0], [0.38, 0.32, 0.38], null, 0], [G.cyl, 0xe9c25a, [0.5, 0.12, 0.1], [0.3, 0.24, 0.3], null, 0]],                 // cheeses
    () => { const c = [0x8e24aa, 0x1e88e5, 0x43a047, 0xd84315][Math.floor(r() * 4)]; return [[G.cyl8, c, [0, 0.18, 0], [0.18, 1.0, 0.18], [0, 0, Math.PI / 2], K.cloth], [G.cyl8, 0xf5f0e0, [0, 0.18, 0.4], [0.18, 1.0, 0.18], [0, 0, Math.PI / 2], K.cloth]]; }, // cloth bolts
    () => [[G.pumpkin, 0xf08a1e, [0, 0.3, 0], [0.38, 0.3, 0.38], null, 0], [G.pumpkin, 0xe07a10, [0.55, 0.24, 0.2], [0.3, 0.24, 0.3], null, 0]],
    () => [[G.barrel, 0x7a4a26, [0, 0.35, 0], [0.32, 0.7, 0.32], null, K.wood], [G.cyl8, 0x2b2b2b, [0, 0.5, 0], [0.33, 0.05, 0.33], null, K.iron]],
  ];
  for (let i = 0; i < 4; i++) { const x0 = -W / 2 + 0.8 + i * (W - 1.6) / 3; for (const q of GOODS[Math.floor(r() * GOODS.length)]()) add(q[0], q[1], [q[2][0] + x0, q[2][1] + 1.16, q[2][2] + 0.1], q[3], q[4], q[5]); }
  // crates and a sack on the ground beside it, and the stall's sign
  add(B, 0xb98a52, [W / 2 + 0.5, 0.35, 0.6], [0.7, 0.7, 0.7], [0, 0.3, 0], K.wood);
  add(G.sph6, 0xd8c8a0, [-W / 2 - 0.45, 0.4, 0.5], [0.4, 0.45, 0.35], null, K.cloth);
  add(B, 0xe8dcc0, [0, H - 0.35, D / 2 + 0.15], [1.6, 0.5, 0.06], null, K.wood);
  return P;
}
// ---- townsfolk (fit the kit's instanced boxes: body = unit box, scaled 0.9 x 1.6 x 0.55; head = unit box 0.55) ----
// body: legs, a tunic flaring at the hem, belt, arms, collar (white parts take the person's colour)
function thPersonBodyGeo() {
  const G = TH_G, B = G.box, K = TH_LOOK.K;
  return thGeo([
    [B, 0x5a4a3a, [-0.2, -0.33, 0], [0.32, 0.34, 0.55], null, K.cloth], [B, 0x5a4a3a, [0.2, -0.33, 0], [0.32, 0.34, 0.55], null, K.cloth], // legs
    [G.cyl5, 0xffffff, [0, -0.05, 0], [0.52, 0.3, 0.52], null, K.cloth],   // tunic skirt
    [G.cyl6, 0xffffff, [0, 0.22, 0], [0.42, 0.42, 0.46], null, K.cloth],   // chest
    [B, 0x4a3424, [0, 0.07, 0], [0.92, 0.06, 0.9], null, K.wood],          // belt
    [G.cyl5, 0xffffff, [-0.56, 0.17, 0], [0.12, 0.5, 0.2], [0, 0, 0.2], K.cloth], [G.cyl5, 0xffffff, [0.56, 0.17, 0], [0.12, 0.5, 0.2], [0, 0, -0.2], K.cloth], // arms
  ]);
}
function thPersonHeadGeo() {
  const G = TH_G;
  return thGeo([
    [G.sph4, 0xe0b48a, [0, 0, 0], [0.46, 0.52, 0.48], null, 0],
    [G.sph4, 0x5a3a22, [0, 0.12, -0.06], [0.48, 0.42, 0.48], null, 0],     // hair
    [G.cyl6, 0x6b4a2a, [0, 0.38, 0], [0.52, 0.06, 0.52], null, TH_LOOK.K.cloth], [G.cyl6, 0x6b4a2a, [0, 0.5, 0], [0.32, 0.22, 0.32], null, TH_LOOK.K.cloth], // a hat
  ]);
}
// ---- the army's parts (the runtime poses each part per soldier) ----
const thLimb = new T.LatheGeometry([[0.001, -0.5], [0.3, -0.5], [0.36, -0.2], [0.42, 0.1], [0.5, 0.4], [0.42, 0.48], [0.001, 0.5]].map(([r, y]) => new T.Vector2(r, y)), 8); // an arm or leg in a 1 x 1 x 1 box, slimmer at the bottom
function thArmyGeos() {
  const G = TH_G, B = G.box, K = TH_LOOK.K;
  return {
    // (12-21: rounded men, not blocks: hose and boots, a flared tabard over mail, sleeves, a kettle helmet)
    legs: thGeo([-0.25, 0.25].flatMap(x => [[thLimb, 0x35312e, [x, 0, 0], [0.42, 1, 0.8], null, K.cloth], [G.cyl8, 0x2a2018, [x, -0.3, 0], [0.19, 0.3, 0.36], null, K.wood], [G.sph6, 0x2a2018, [x, -0.44, 0.22], [0.19, 0.1, 0.5], null, K.wood]])),
    body: thGeo([[G.lathe([[0.001, -0.62], [0.52, -0.62], [0.47, -0.42], [0.39, -0.16], [0.44, 0.1], [0.47, 0.28], [0.36, 0.42], [0.16, 0.5], [0.001, 0.5]], 14), 0xa81c1c, [0, 0, 0], [1, 1, 1], null, K.cloth],
      [G.lathe([[0.001, 0.56], [0.17, 0.54], [0.4, 0.42], [0.51, 0.27], [0.46, 0.26]], 14), 0x8a8e92, [0, 0, 0], [1, 1, 1], null, K.iron], // mail collar
      [B, 0xe8c04a, [0, 0.05, 0.42], [0.1, 0.36, 0.08], [-0.06, 0, 0], 0], [B, 0xe8c04a, [0, 0.1, 0.43], [0.28, 0.1, 0.08], [-0.06, 0, 0], 0],
      [G.cyl, 0x4a3424, [0, -0.17, 0], [0.42, 0.08, 0.42], null, K.wood],
      ...[-1, 1].flatMap(s => [[thLimb, 0x7f8388, [s * 0.55, 0.08, 0.05], [0.24, 0.62, 0.42], [-0.25, 0, s * 0.16], K.iron], [G.sph6, 0x9a9ea2, [s * 0.49, 0.34, 0], [0.16, 0.13, 0.28], null, K.iron], [G.sph6, 0xe0b48a, [s * 0.6, -0.26, 0.16], [0.09, 0.08, 0.16], null, 0]])]),
    head: thGeo([[G.sph, 0xe0b48a, [0, -0.15, 0.1], [0.75, 0.75, 0.75], null, 0], [G.sph, 0xa0a4a8, [0, 0.12, 0], [0.95, 0.75, 0.95], null, K.iron], [G.lathe([[1.3, -0.16], [1.32, -0.12], [0.98, 0.06], [0.9, 0.08]], 16), 0x9a9ea2, [0, 0, 0], [1, 1, 1], null, K.iron], [B, 0x7d8186, [0, 0.55, 0], [0.12, 0.7, 1.5], null, K.iron], [G.sph6, 0xd49a78, [0, -0.2, 0.84], [0.13, 0.15, 0.13], null, 0], [G.sph6, 0x3a2a20, [0, -0.52, 0.62], [0.42, 0.22, 0.24], null, 0], ...[-1, 1].map(s => [G.sph6, 0x1c1612, [s * 0.27, -0.1, 0.76], [0.08, 0.08, 0.06], null, 0])]),
    shield: thGeo([[G.cyl, 0x1e4fa0, [0, 0, 0], [1, 1, 1], null, K.wood], [G.cyl, 0xfdd835, [0, 0.52, 0], [0.32, 0.1, 0.32], null, K.iron], [B, 0xfdd835, [0, 0.51, 0], [0.12, 0.04, 1.8], null, 0], [B, 0xfdd835, [0, 0.51, 0], [1.8, 0.04, 0.12], null, 0]]),
    spear: thGeo([[G.cyl6, 0x6b4a2a, [0, 0, 0], [1, 1, 1], null, K.wood], [G.cone8, 0xb8bcc0, [0, 0.55, 0], [2.4, 0.12, 2.4], null, K.iron], [B, 0xc62828, [1.5, 0.43, 0], [3, 0.06, 0.4], null, K.cloth]]),
  };
}
// ---- things to smash (fit the kit's shapes: cylinder r 1 h 1, unit box, unit sphere) ----
function thSmashGeos() {
  const G = TH_G, B = G.box, K = TH_LOOK.K, L = [];
  const hay = [[G.cyl, 0xe2c26a, [0, 0, 0], [1, 1, 1], null, K.straw], [G.cyl, 0xd4b058, [0, 0, 0], [0.97, 1.02, 0.97], null, K.straw]];
  for (const y of [-0.3, 0.3]) hay.push([G.cyl, 0x8a6a3a, [0, y, 0], [1.015, 0.04, 1.015], null, 0]); // twine bands
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; L.push(a); }
  const logs = [[G.cyl8, 0x6b4a2a, [0, 0, 0], [1, 1, 1], null, K.wood], [G.cyl8, 0xc9a877, [0, 0.505, 0], [0.88, 0.02, 0.88], null, 0], [G.cyl8, 0xc9a877, [0, -0.505, 0], [0.88, 0.02, 0.88], null, 0]];
  const barrel = [[G.barrel, 0x7a4a26, [0, 0, 0], [1, 1, 1], null, K.wood]];
  for (const y of [-0.36, -0.12, 0.12, 0.36]) barrel.push([G.cyl, 0x3a3634, [0, y, 0], [Math.abs(y) > 0.2 ? 0.9 : 0.99, 0.05, Math.abs(y) > 0.2 ? 0.9 : 0.99], null, K.iron]);
  const crate = [[B, 0xb98a52, [0, 0, 0], [0.96, 0.96, 0.96], null, K.wood]];
  for (const ax of [0, 1, 2]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { const p = [0, 0, 0], sc = [0.12, 0.12, 0.12]; sc[ax] = 1.0; const o = [0, 1, 2].filter(q => q !== ax); p[o[0]] = s1 * 0.46; p[o[1]] = s2 * 0.46; crate.push([B, 0x8a6238, p, sc, null, K.wood]); }
  for (const s of [-1, 1]) crate.push([B, 0x8a6238, [0, 0, s * 0.49], [1.25, 0.1, 0.04], [0, 0, 0.78], K.wood]);
  const pumpkin = [[G.pumpkin, 0xf08a1e, [0, 0, 0], [1, 1, 1], null, 0], [G.cyl6, 0x5a6a2a, [0, 0.9, 0], [0.12, 0.35, 0.12], [0.2, 0, 0.2], 0], [G.sph6, 0x5f8a3a, [0.25, 0.85, 0.1], [0.3, 0.06, 0.2], null, K.leaf]];
  return { hay: thGeo(hay), logs: thGeo(logs), barrel: thGeo(barrel), crate: thGeo(crate), pumpkin: thGeo(pumpkin) };
}
// ---- trees and hedges (fit the kit's instanced shapes; foliage carries its own green, instance colour tints) ----
function thTreeGeos() {
  const G = TH_G, K = TH_LOOK.K, r = lookRand('trees');
  // conifer: the kit's unit cone (centre at 0, -0.5..0.5) scaled 3.4 x 10 x 3.4; trunk below it
  const con = [[G.cyl5, 0x5a3d26, [0, -0.6, 0], [0.11, 0.3, 0.11], null, K.wood]];
  for (let i = 0; i < 4; i++) { const y = -0.42 + i * 0.25, w = 1.05 - i * 0.22; con.push([G.cone6, [0x2a5e2a, 0x2f6b2e, 0x285a28, 0x33702f, 0x2c632a][i], [0, y + 0.16, 0], [w, 0.5, w], [0, i * 0.7, 0], K.leaf]); }
  // broadleaf: the kit's unit sphere crown (scaled 4.2 x 4.6 x 4.2) with a trunk below; lumpy clusters of leaves
  const oak = [[G.cyl5, 0x5a3d26, [0, -1.1, 0], [0.12, 0.9, 0.12], null, K.wood], [G.cyl5, 0x5a3d26, [0.18, -0.55, 0], [0.06, 0.6, 0.06], [0, 0, -0.6], K.wood]];
  for (let i = 0; i < 8; i++) { const a = i * 2.4, rr = i ? 0.45 + r() * 0.15 : 0, y = i ? -0.2 + r() * 0.5 : 0.1, s = i ? 0.45 + r() * 0.15 : 0.7;
    oak.push([G.ico0, [0x3d7a32, 0x356b2b, 0x47853a, 0x2f6328][i % 4], [Math.cos(a) * rr, y, Math.sin(a) * rr], [s, s * 0.9, s], [r(), r(), r()], K.leaf]); }
  // hedge: the kit's unit box scaled 1.8 x 2.2 x 6.6; a row of overlapping lumps
  const hed = [[G.box, 0x35602a, [0, -0.05, 0], [0.8, 0.85, 1.0], null, K.leaf]];
  for (let i = 0; i < 7; i++) { const z = -0.45 + i * 0.15; hed.push([G.ico0, [0x3f6d2a, 0x467a30, 0x3a6527][i % 3], [(r() - 0.5) * 0.1, 0.12 + r() * 0.1, z], [0.55, 0.42, 0.12], [r(), r(), r()], K.leaf]); }
  return { conifer: thGeo(con), oak: thGeo(oak), hedge: thGeo(hed) };
}
// ---------- the sky: a Blender panorama (tools/sky/thistle_sky.py -> thistle_encode.py) ----------
// The JPG holds t = x / (1 + x) of the light x (already scaled to game brightness), so the bright sun and cloud
// tops still bloom; the shader turns it back. The fog takes the colour of the far haze in the picture, so the
// game's own fields fade into the painted countryside without a seam. Size: 4k, 2k on Low.
const TH_SKY = { mesh: null, tex: {}, haze: null, env: null, url: '' };
// (4k at most: the K16's Radeon 680M ran out of memory with 8k skies on Starport, 12-19. 4k is 32 MB on the GPU; the detail textures add ~22 MB)
function thSkyFile() { return 'models/thistle/sky_' + (settings.gfx === 'low' ? '2k' : '4k') + '.jpg'; }
function thLookSky() {
  const S = TH_SKY;
  if (!S.mesh) {
    const u = { map: { value: null }, exp: { value: 1 }, on: { value: 0 } };
    const m = new T.ShaderMaterial({
      uniforms: u, depthWrite: false, depthTest: false, side: T.BackSide, fog: false, toneMapped: true,
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform float exp; uniform float on; varying vec3 vD;
        void main() { vec3 d = normalize(vD); vec2 uv = vec2(0.5 + atan(d.z, d.x) / 6.2831853, max(0.16, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.1415927)); // (the render has no land right under its camera: reuse the fields at -60 deg)
          vec3 t = min(texture2D(map, uv).rgb, vec3(0.996)); vec3 x = t / (1.0 - t) * exp;
          gl_FragColor = vec4(x, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    S.mesh = new T.Mesh(new T.SphereGeometry(800, 48, 24), m); S.mesh.renderOrder = -100; S.mesh.frustumCulled = false; S.u = u;
  }
  S.mesh.userData.dynamic = true; S.mesh.visible = false; trackGroup.add(S.mesh);
  const url = thSkyFile();
  const done = tex => {
    if (!curTrack || curTrack.id !== 'thistle') return;
    S.u.map.value = tex; S.u.on.value = 1; S.mesh.visible = true; S.u.exp.value = TUNING.thistleLook.skyExp;
    if (!S.haze) S.haze = thSkyHaze(tex.image);
    if (S.haze) { // the fog = the far haze (linear light), and the sky colour behind everything
      const h = S.haze, k = TUNING.thistleLook.skyExp, c = new T.Color(h[0] * k, h[1] * k, h[2] * k);
      curTrack.sky.fancy = curTrack.sky.simple = c.getHex(); scene.fog.color.copy(c); if (scene.background && scene.background.isColor) scene.background.copy(c);
    }
    if (!S.env && S.envData) { const pm = new T.PMREMGenerator(renderer); const dt = new T.DataTexture(S.envData.d, S.envData.w, S.envData.h, T.RGBAFormat, T.FloatType); dt.mapping = T.EquirectangularReflectionMapping; dt.needsUpdate = true; S.env = pm.fromEquirectangular(dt).texture; pm.dispose(); dt.dispose(); }
    if (S.env) { curTrack.env = S.env; if (settings.gfx === 'fancy') scene.environment = S.env; }
  };
  if (S.tex[url]) return done(S.tex[url]);
  new T.TextureLoader().load(url, tex => { tex.colorSpace = T.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; tex.magFilter = T.LinearFilter; S.tex[url] = tex; done(tex); },
    undefined, () => console.warn('thistle sky: no', url));
}
// the far haze colour (just below the horizon, all the way round) and a small float copy for reflections
function thSkyHaze(img) {
  try {
    const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
    const px = g.getImageData(0, 0, W, H).data, dec = v => { const t = Math.min(v / 255, 0.996); return t / (1 - t); };
    let r = 0, gg = 0, b = 0, n = 0;
    for (let y = Math.floor(H / 2) + 1; y <= Math.floor(H / 2) + 1; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; r += dec(px[i]); gg += dec(px[i + 1]); b += dec(px[i + 2]); n++; }
    const w2 = 256, h2 = 128, c2 = document.createElement('canvas'); c2.width = w2; c2.height = h2; c2.getContext('2d').drawImage(img, 0, 0, w2, h2);
    const px2 = c2.getContext('2d').getImageData(0, 0, w2, h2).data, d = new Float32Array(w2 * h2 * 4);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = (y * w2 + x) * 4, j = ((h2 - 1 - y) * w2 + x) * 4; d[j] = Math.min(dec(px2[i]) * 0.6, 2.5); d[j + 1] = Math.min(dec(px2[i + 1]) * 0.6, 2.5); d[j + 2] = Math.min(dec(px2[i + 2]) * 0.6, 2.5); d[j + 3] = 1; }
    TH_SKY.envData = { d, w: w2, h: h2 };
    return [r / n, gg / n, b / n];
  } catch (e) { console.warn('thistle sky haze:', e); return null; }
}
function thLookSkyTick() { const S = TH_SKY; if (S.mesh && S.mesh.visible) { S.mesh.position.copy(camera.position); S.u.exp.value = TUNING.thistleLook.skyExp; } }

// tests and tools: what the track costs to draw (biggest meshes first)
window.__thLook = {
  top(n = 15) { const out = []; trackGroup.traverse(o => { if (!o.isMesh) return; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3, c = o.isInstancedMesh ? o.count : 1; out.push([o.isInstancedMesh ? 'inst' : 'mesh', Math.round(t * c), c, Math.round(t), o.frustumCulled ? '' : 'nocull', o.visible ? '' : 'hidden']); }); out.sort((a, b) => b[1] - a[1]); return out.slice(0, n); },
  stats() { let meshes = 0, tris = 0; trackGroup.traverse(o => { if (!o.isMesh) return; meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return { meshes, tris: Math.round(tris), saved: TH_LOOK.saved }; },
};
