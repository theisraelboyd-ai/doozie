// ---------- Look pass, HD: real shapes and real materials for track props (Quentin 12-19: the small objects
// "look a bit crap" next to a Blender-rendered sky) ----------
// Two halves:
//   1. lookMatHD(): one material that gives every prop a surface of its own, painted in the shader, so it costs
//      no textures and no extra draw calls: stone and mud plaster get weathered blotches, grain and pits, wood gets
//      grain, cloth a weave and folds, gold shines, leaves vary; every prop gets sand dusting and darkens where it
//      meets the ground (contact shadow). Bumps are real lighting (normals bent per pixel), fading out with distance
//      so nothing shimmers. A prop part picks its surface with the 7th value of a lookGeo part (LOOK_SURF).
//   2. shape builders: rounded boxes, lathed pots and columns, tubes along curves (trunks, necks, legs), noisy
//      rocks and bushes, palm fronds with leaflets, sagging cloth. Each returns a geometry already at size, to use
//      as a lookGeo part with scale [1, 1, 1].
// Nothing here changes how any track drives.
const LOOK_SURF = { paint: 0, stone: 1, wood: 2, cloth: 3, metal: 4, leaf: 5, clay: 6, plaster: 7, fur: 8, sand: 9, hull: 10 }; // (hull: spaceship plating, Starport 12-21)

function lookMatHD(o = {}) {
  const { glowOn, ao = 1, dust = 1, ...rest } = o;
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...rest });
  const glow = { value: glowOn != null ? glowOn : 0 }; m.userData.glow = glow; m.userData.keep = true; m.userData.hd = true;
  const U = m.userData.hdU = { uGlow: glow, uAO: { value: ao }, uDust: { value: new T.Color(0xd9a86a) }, uDetail: { value: 1 }, uDustAmt: { value: dust } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nattribute float surf;\nvarying float vGlow;\nvarying float vSurf;\nvarying vec3 vHW;\nvarying vec3 vHN;\nvarying float vLY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vSurf = surf; vLY = transformed.y;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 hw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          hw = instanceMatrix * hw;
          #endif
          hw = modelMatrix * hw; vHW = hw.xyz;
          vec3 hn = objectNormal;
          #ifdef USE_INSTANCING
          hn = mat3(instanceMatrix) * hn;
          #endif
          vHN = normalize(mat3(modelMatrix) * hn); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vGlow; varying float vSurf; varying vec3 vHW; varying vec3 vHN; varying float vLY;
        uniform float uGlow, uAO, uDetail, uDustAmt; uniform vec3 uDust;
        float hh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fb(vec3 p) { return vn(p) * 0.5 + vn(p * 2.03) * 0.25 + vn(p * 4.1) * 0.125 + vn(p * 8.3) * 0.0625; }
        float hdH; float hdK; float hdRough; float hdMetal;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float s = floor(vSurf + 0.5), dist = length(vViewPosition), fine = (1.0 - smoothstep(18.0, 70.0, dist)) * uDetail, mid = 1.0 - smoothstep(60.0, 260.0, dist);
          vec3 p = vHW; float big = fb(p * 0.35), g = fb(p * 3.1), gr = vn(p * 23.0);
          hdH = 0.0; hdK = 0.0; hdRough = roughness; hdMetal = metalness;
          vec3 c = diffuseColor.rgb;
          if (s < 0.5) {                  // painted: faint wear
            c *= 0.92 + 0.14 * big; hdH = g * 0.6; hdK = 0.25;
          } else if (s < 1.5 || s > 6.5 && s < 7.5) {   // stone / mud plaster: blotches, grain, pits, worn darker in the cracks
            float pit = smoothstep(0.62, 0.8, fb(p * 1.7 + 3.0));
            c *= 0.78 + 0.34 * big + 0.12 * (g - 0.5) - pit * 0.18;
            c = mix(c, c * vec3(1.06, 0.98, 0.9), smoothstep(0.4, 0.7, fb(p * 0.08)));
            hdH = g * 0.8 + gr * 0.25 * fine - pit * 0.9; hdK = s > 6.5 ? 0.55 : 0.9; hdRough = 0.93;
          } else if (s < 2.5) {           // wood: grain streaks along the long axis (vertical or horizontal), knots
            vec3 q = abs(vHN.y) > 0.7 ? p.xzy : p; float streak = vn(vec3(q.x * 9.0, q.y * 0.45, q.z * 9.0));
            c *= 0.7 + 0.45 * streak + 0.1 * (gr - 0.5); hdH = streak * 0.8; hdK = 0.6; hdRough = 0.8;
          } else if (s < 3.5) {           // cloth: weave, soft folds, sun-faded patches
            float w = sin(p.x * 55.0) * sin(p.y * 55.0 + p.z * 55.0) * 0.5 + 0.5;
            c *= 0.86 + 0.2 * big + 0.08 * w * fine; c = mix(c, c * 1.12 + 0.04, smoothstep(0.55, 0.8, fb(p * 0.6)) * 0.5);
            hdH = vn(p * 1.4) * 1.2 + w * 0.15 * fine; hdK = 0.5; hdRough = 0.95;
          } else if (s < 4.5) {           // metal (gold, bronze): polished, a little tarnish in the hollows
            c *= 0.85 + 0.25 * big; hdMetal = 0.9; hdRough = 0.28 + 0.25 * g; hdH = g * 0.3; hdK = 0.25;
          } else if (s < 5.5) {           // leaves: light and dark fronds, paler tips
            c *= 0.72 + 0.5 * big + 0.2 * (gr - 0.5); hdRough = 0.7; hdH = gr * 0.4; hdK = 0.4;
          } else if (s < 6.5) {           // fired clay: fine speckle, darker bands
            c *= 0.84 + 0.22 * big + 0.1 * (gr - 0.5) - 0.07 * step(0.8, fract(vLY * 1.3)); hdRough = 0.75; hdH = g * 0.4; hdK = 0.35;
          } else if (s < 8.5) {           // fur / hide: soft mottling
            c *= 0.82 + 0.3 * big + 0.12 * (gr - 0.5); hdRough = 0.95; hdH = gr * 0.5; hdK = 0.35;
          } else if (s > 9.5) {           // hull plating (ships, station modules): panels of slightly different
            // metal on a grid picked by which way the face points, dark seams between them, fading with distance
            vec3 an = abs(vHN); vec2 q = an.y > 0.6 ? p.xz : (an.x > an.z ? p.zy : p.xy);
            // big plates, each split its own way (evenly staggered rows looked like brickwork)
            vec2 bk = floor(q / vec2(6.4, 4.4)), f = fract(q / vec2(6.4, 4.4)), cell = bk; float h1 = hh(vec3(bk, 1.3)), at = 0.28 + 0.44 * hh(vec3(bk, 5.1));
            float e = min(min(f.x, 1.0 - f.x) * 6.4, min(f.y, 1.0 - f.y) * 4.4);
            if (h1 > 0.62) { e = min(e, abs(f.x - at) * 6.4); cell.x += step(at, f.x) * 0.5; } else if (h1 > 0.3) { e = min(e, abs(f.y - at) * 4.4); cell.y += step(at, f.y) * 0.5; }
            float seam = (1.0 - smoothstep(0.02, 0.07, e)) * (1.0 - smoothstep(20.0, 110.0, dist));
            float tint = hh(vec3(cell, 3.7));
            c *= 0.88 + 0.16 * tint + 0.08 * (big - 0.5) - seam * 0.32;
            float flatUp = smoothstep(0.6, 0.9, vHN.y); // (decks and roofs stay matt: the sun turned them into one white glare)
            hdMetal = metalness * mix(1.1, 0.35, flatUp); hdRough = mix(roughness * 0.8 + 0.3 * tint + 0.12 * g, 0.97, flatUp); // (follows the material: ships shine, decks are rougher)
            hdH = (1.0 - seam) * 0.8 + g * 0.15; hdK = 0.45;
          } else {                        // sand heaps
            c *= 0.9 + 0.2 * big; hdRough = 1.0; hdH = g; hdK = 0.6;
          }
          // sand dust: settles on tops and round the foot of everything
          float up = clamp(vHN.y, 0.0, 1.0), dust = smoothstep(0.55, 0.95, up) * smoothstep(0.35, 0.7, fb(p * 0.9)) * 0.55 + (1.0 - smoothstep(0.0, 0.9, vLY)) * 0.45 * uAO;
          if (s < 3.5 || s > 4.5) c = mix(c, uDust, clamp(dust, 0.0, 0.7) * (s > 8.5 ? 0.0 : 1.0) * uDustAmt);
          // contact shadow: darker where a prop meets the ground
          c *= mix(1.0, mix(0.55, 1.0, smoothstep(0.0, 1.4, vLY)), uAO);
          diffuseColor.rgb = c; hdK *= mid;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = hdRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = hdMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (hdK > 0.001) {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dhx = dFdx(hdH), dhy = dFdy(hdH);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - grad * hdK * 0.06);
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * uGlow * 2.5;');
  };
  m.customProgramCacheKey = () => 'lookmatHD';
  return m;
}

// ---------- shape builders (each returns a BufferGeometry at its real size, centred as described) ----------
// rounded box, w x h x d, edges rounded by r, sitting centred on the origin
function hdRBox(w, h, d, r = 0.15, seg = 2) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const g = new T.BoxGeometry(w, h, d, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), p = g.attributes.position, v = new T.Vector3(), q = new T.Vector3();
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); q.set(Math.max(-ix, Math.min(ix, v.x)), Math.max(-iy, Math.min(iy, v.y)), Math.max(-iz, Math.min(iz, v.z)));
    const dd = v.clone().sub(q); if (dd.lengthSq() > 1e-9) { dd.setLength(r); v.copy(q).add(dd); } p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
// a lathed shape: profile [[radius, y], ...] from the bottom up, seg sides
function hdLathe(prof, seg = 16) { const g = new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(Math.max(0.001, r), y)), seg); g.computeVertexNormals(); return g; }
// a tube along points [[x, y, z], ...] with radii (one each, or one for all), seg sides; ends capped
function hdTube(pts, radii, seg = 8, cap = true) {
  const n = pts.length, V = pts.map(p => new T.Vector3(...p)), R = Array.isArray(radii) ? radii : pts.map(() => radii);
  const pos = [], idx = []; let nrm = new T.Vector3(1, 0, 0), prevT = null;
  for (let i = 0; i < n; i++) {
    const t = (i < n - 1 ? V[i + 1].clone().sub(V[i]) : V[i].clone().sub(V[i - 1])).normalize();
    if (i > 0 && i < n - 1) t.add(V[i].clone().sub(V[i - 1]).normalize()).normalize();
    if (!prevT) { nrm = Math.abs(t.y) < 0.9 ? new T.Vector3(0, 1, 0).cross(t).normalize() : new T.Vector3(1, 0, 0).cross(t).normalize(); }
    else { const ax = prevT.clone().cross(t); if (ax.lengthSq() > 1e-8) nrm.applyAxisAngle(ax.normalize(), Math.acos(Math.max(-1, Math.min(1, prevT.dot(t))))); }
    prevT = t; const bn = t.clone().cross(nrm).normalize();
    for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a) * R[i], s = Math.sin(a) * R[i]; pos.push(V[i].x + nrm.x * c + bn.x * s, V[i].y + nrm.y * c + bn.y * s, V[i].z + nrm.z * c + bn.z * s); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  if (cap) { const c0 = pos.length / 3; pos.push(...pts[0]); const c1 = c0 + 1; pos.push(...pts[n - 1]);
    for (let j = 0; j < seg; j++) { idx.push(c0, j, (j + 1) % seg); idx.push(c1, (n - 1) * seg + (j + 1) % seg, (n - 1) * seg + j); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a lumpy rock: an icosphere pushed about by noise, flat underneath, w x h x d
function hdRock(w, h, d, seed = 1, detail = 2, flat = 0.25) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new T.Vector3(), r = lookRand('rock' + seed);
  const ph = [r() * 10, r() * 10, r() * 10, r() * 10];
  const nz = (x, y, z) => Math.sin(x * 2.1 + ph[0]) * Math.sin(y * 2.7 + ph[1]) * Math.sin(z * 1.9 + ph[2]) * 0.6 + Math.sin(x * 5.3 + y * 4.1 + ph[3]) * 0.25 + Math.sin(z * 7.7 - x * 6.1) * 0.12;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.28 * nz(v.x, v.y, v.z); v.multiplyScalar(k); v.y = Math.max(v.y, -1 + flat); p.setXYZ(i, v.x * w / 2, (v.y + 1 - flat) * h / (2 - flat), v.z * d / 2); }
  g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y - h * 0.04, 0); // (sits on the ground, a touch sunk in)
  return hdWeld(g);
}
// a chipped boulder: a lump with its bulges sliced off flat, so it shows broken faces instead of a smooth pebble
function hdCrag(w, h, d, seed = 1, cuts = 11) {
  const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new T.Vector3(), r = lookRand('crag' + seed), planes = [];
  for (let i = 0; i < cuts; i++) { const y = 1 - (i + 0.5) / cuts * 1.7, a = i * 2.4 + r() * 0.9, q = Math.sqrt(Math.max(0, 1 - y * y)); planes.push([new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), 0.62 + r() * 0.26]); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (let n = 0; n < 2; n++) for (const [q, lim] of planes) { const e = v.dot(q) - lim; if (e > 0) v.addScaledVector(q, -e); }
    v.y = Math.max(v.y, -0.6); p.setXYZ(i, v.x * w / 1.6, (v.y + 0.6) * h / 1.4, v.z * d / 1.6);
  }
  g.computeVertexNormals(); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y - h * 0.05, 0);
  return g; // (not welded: each face keeps its own hard edge)
}
// weld a non-indexed geometry's matching corners so its normals come out smooth
function hdWeld(g) {
  const p = g.attributes.position, map = new Map(), idx = [], pos = [];
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 1000) + ',' + Math.round(p.getY(i) * 1000) + ',' + Math.round(p.getZ(i) * 1000);
    let j = map.get(k); if (j == null) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}
// a leafy clump (bushes): several noisy blobs
function hdBush(w, h, seed = 1, n = 5) {
  const r = lookRand('bush' + seed), parts = [];
  for (let i = 0; i < n; i++) { const a = r() * 6.28, rr = r() * w * 0.3, s = (0.45 + r() * 0.4) * w * 0.55; parts.push(hdRock(s * 2, s * 1.5 * h / w, s * 2, seed * 10 + i, 1, 0.5).translate(Math.cos(a) * rr, i === 0 ? 0 : r() * h * 0.2, Math.sin(a) * rr)); }
  return hdMerge(parts);
}
// merge plain geometries into one (positions + normals)
function hdMerge(list) {
  const gs = list.map(g => (g.index ? g.toNonIndexed() : g)); let n = 0; for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); return out;
}
// a palm frond: a drooping spine from the origin outwards along +z, leaflets either side, double-sided
function hdFrond(len, wid, droop, n = 14, seed = 1) {
  const r = lookRand('frond' + seed), pos = [], sp = [];
  for (let i = 0; i <= n; i++) { const t = i / n; sp.push([0, Math.sin(t * Math.PI * 0.5) * len * 0.25 - t * t * droop * len, t * len]); }
  for (let i = 1; i < n; i++) {
    const t = i / n, [x, y, z] = sp[i], [x2, y2, z2] = sp[i + 1], L = wid * Math.sin(t * Math.PI) * (0.8 + r() * 0.4), dz = (z2 - z);
    for (const sd of [-1, 1]) { const tipX = sd * L, tipY = y - L * 0.35 - r() * 0.15, tipZ = z + dz * 1.4;
      pos.push(x, y, z, x2, y2, z2, tipX, tipY, tipZ); pos.push(x, y, z, tipX, tipY, tipZ, x2, y2, z2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  // (leaves are lit from both sides alike: point every normal up-ish so the underside isn't black)
  const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) { let y = nn.getY(i); if (y < 0) nn.setXYZ(i, -nn.getX(i), -y, -nn.getZ(i)); }
  return g;
}
// a palm: curving ringed trunk from the origin up, a crown of fronds, coconuts. Returns lookGeo parts.
function hdPalmParts(hgt, lean, fronds, seed, cols) {
  const r = lookRand('palm' + seed), parts = [], n = 14, pts = [], rad = [];
  let x = 0, y = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, a = lean * Math.pow(t, 1.4); pts.push([x, y, 0]); rad.push((0.42 - 0.13 * t) * (1 + 0.12 * (i % 2))); x += Math.sin(a) * hgt / n; y += Math.cos(a) * hgt / n; }
  parts.push([hdTube(pts, rad, 9), cols.trunk, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]);
  // the rough collar of old frond bases under the crown
  parts.push([hdLathe([[0.3, -1.2], [0.55, -0.7], [0.62, -0.2], [0.45, 0.2], [0.1, 0.35]], 10), cols.trunk2, [x, y, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]);
  for (let i = 0; i < fronds; i++) {
    const ry = i / fronds * Math.PI * 2 + r() * 0.3, up = i % 3 === 0 ? -0.5 : 0.05 + r() * 0.25, L = 4.2 + r() * 1.6;
    parts.push([hdFrond(L, 1.05, 0.55 + r() * 0.35, 13, seed * 31 + i), [cols.leaf, cols.leaf2, cols.leaf3][i % 3], [x, y + 0.1, 0], [1, 1, 1], [up, ry, 0], 0, LOOK_SURF.leaf]);
  }
  for (let i = 0; i < 4; i++) parts.push([new T.SphereGeometry(0.24, 6, 4), 0x5e3f1c, [x + Math.cos(i * 1.6) * 0.42, y - 0.35, Math.sin(i * 1.6) * 0.42], [1, 1.1, 1], [0, 0, 0], 0, LOOK_SURF.wood]);
  return parts;
}
// cloth stretched over a frame: a w x d sheet whose middle sags (or rises, sag < 0) by sag, rows x cols
function hdCloth(w, d, sag, rows = 6, cols = 8, ridge = 0) {
  const g = new T.PlaneGeometry(w, d, cols, rows); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), z = p.getZ(i) / (d / 2); p.setY(i, -sag * (1 - x * x) * (1 - z * z) + ridge * (1 - Math.abs(x))); }
  g.computeVertexNormals(); return g;
}
// (35-look-dunes.js wraps lookGeo with its own surface picker and calls the shared one through this name)
function lookGeoBase(parts) { return lookGeo(parts); }
