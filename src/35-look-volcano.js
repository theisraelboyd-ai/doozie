// ---------- Volcano Run look pass (Quentin 12-21: a full detailed scenery pass, like Dunes, Thistlebridge and the Forest) ----------
// Dresses the volcano after its kit (03-x-kit-volcano.js) has built it. Nothing here touches the road, the
// heights, the edges or anything a car can hit (VOLC.side / edgeCheck do all of that in code): only what you see.
//   Surfaces (no textures, painted in the shader from the world position, so they cost no downloads):
//     basalt rock for the mountain, with layered strata on the cliffs, gas pits, ash settled on every ledge, and
//     glowing cracks round the lava; black volcanic sand on the plain, with old lava rivers still glowing far off;
//     weathered, scorched wood for the plank bridges and the mine; rusty riveted steel for the eruption bridge.
//   Lava: one moving crust shader for the moat, the vent, the spills and the flow: dark plates of cooling crust
//     drifting on bright molten rock, cracks that glow yellow-white, slowly churning.
//   Props (built once, instanced, so a few thousand pieces cost a few dozen draws): the low rock walls become
//     rows of real basalt boulders; rubble and rocks everywhere; clusters of hexagonal basalt columns on the
//     outer slopes and round the rim; burnt dead trees; black obsidian shards round the moat; steaming
//     fumaroles crusted with yellow sulphur; lava falls pouring down the inside of the crater wall into the moat;
//     timber trestle bents and braces under the rickety bridges; a proper mine beside the trestle (headframe,
//     shack beside the road, ore carts, rails, lanterns, crates); stone gate towers with fire baskets where the
//     road goes in through the crater wall; a carved stone lap arch; steel girders and trusses under the bridge.
//   Then the kit's hundreds of small static boxes (decks, stilts, posts) are merged per area into a few meshes.
// The sky (a Blender render) is in 39-volcano-sky.js.
TUNING.volcanoLook = {
  on: 1,          // 0 = the old plain look
  detail: 1,      // strength of the painted surface detail and bumps
  lavaFlow: 1,    // how fast the lava crust drifts
  steam: 1,       // fumarole steam
  sunI: 3.6, hemiI: 2.1, exposure: 1.15, // the dusk light on Fancy (12-21: was 2.4 / 0.75 / 1.05, too dark to see the mountain)
  rock: 1.7,      // how light the mountain's own rock is (1 = as it was)
};
const VLOOK = { built: false, mats: [], hdMats: [], lavaU: null, steam: [], fires: null, time: { value: 0 } };
const vlookBaseKit = KITS.volcano;
KITS.volcano = function (def) {
  vlookBaseKit(def);
  if (TUNING.volcanoLook.on) { try { vlookDress(def); } catch (e) { console.warn('volcano look pass:', e); } }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); vlookTick(dt, t); };
};

// ---- painted surfaces: patch a MeshStandardMaterial with world-space detail ----
// (each kind is its own program with only its own branch, picked by #if: one shader with every kind in it took
// Chrome's Direct3D compiler 10-25 s each on the K16, 12-21, and Volcano Run took two minutes to load)
// kind: 0 basalt rock, 1 wood (weathered, scorched), 2 iron (rusty steel), 3 black sand plain
const VL_GLSL_NOISE = `
  float vlh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vln(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(vlh(i), vlh(i + vec3(1,0,0)), f.x), mix(vlh(i + vec3(0,1,0)), vlh(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(vlh(i + vec3(0,0,1)), vlh(i + vec3(1,0,1)), f.x), mix(vlh(i + vec3(0,1,1)), vlh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float vlf(vec3 p) { return vln(p) * 0.5 + vln(p * 2.03) * 0.25 + vln(p * 4.1) * 0.125 + vln(p * 8.3) * 0.0625; }
  vec2 vlh2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
  // cellular: x = distance to the nearest cell centre, y = distance to the edge between cells
  vec2 vlCell(vec2 p) { vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vlh2(i + g); float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    return vec2(d1, d2 - d1); }`;
function vlSurface(m, kind, o = {}) {
  if (!m || m.userData.vl) return m;
  m.userData.vl = kind + 1; m.userData.keep = true;
  const U = { uKind: { value: kind }, uDetail: { value: TUNING.volcanoLook.detail }, uHot: { value: o.hot || 0 }, uTime: VLOOK.time, uFar: { value: o.far || 0 }, uRock: { value: TUNING.volcanoLook.rock } };
  m.userData.vlU = U;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev && prev !== T.Material.prototype.onBeforeCompile) prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vlW; varying vec3 vlN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 hw = vec4(transformed, 1.0); vec3 hn = objectNormal;
          #ifdef USE_INSTANCING
          hw = instanceMatrix * hw; hn = mat3(instanceMatrix) * hn;
          #endif
          vlW = (modelMatrix * hw).xyz; vlN = normalize(mat3(modelMatrix) * hn); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        #define VL_KIND ${Math.round(kind)}
        varying vec3 vlW; varying vec3 vlN; uniform float uKind, uDetail, uHot, uTime, uFar, uRock;
        ${VL_GLSL_NOISE}
        float vlH; float vlK; float vlR; float vlM; vec3 vlE;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 p = vlW, c = diffuseColor.rgb; float dist = length(vViewPosition);
          float fine = (1.0 - smoothstep(20.0, 90.0, dist)) * uDetail, mid = 1.0 - smoothstep(80.0, 400.0, dist);
          float up = clamp(vlN.y, 0.0, 1.0), steep = 1.0 - up;
          vlH = 0.0; vlK = 0.0; vlR = roughness; vlM = metalness; vlE = vec3(0.0);
          #if VL_KIND == 0
          {                             // basalt: blotches, strata on the cliffs, gas pits, ash on the ledges, hot cracks
            float big = vlf(p * 0.06), g = vlf(p * 0.7), gr = vln(p * 6.0);
            float red = clamp((diffuseColor.r - diffuseColor.g) * 3.0 - 0.25, 0.0, 1.0) * uHot;
            // the mountain paints its own colours (the kit's per-corner colours made blotches once smooth-shaded)
            if (uHot > 0.5) c = mix(mix(vec3(0.062, 0.055, 0.052), vec3(0.03, 0.027, 0.026), smoothstep(0.3, 0.85, steep)), vec3(0.09, 0.035, 0.02), red) * uRock;
            // lava layers on the cliffs (wavy, uneven), and runnels where rain and ash wash down them
            float band = smoothstep(0.25, 0.75, vln(vec3(p.x * 0.05, p.y * 0.55 + vlf(p * 0.04) * 5.0, p.z * 0.05)));
            float runnel = vln(vec3(p.x * 1.1, p.y * 0.07, p.z * 1.1)) * vln(vec3(p.x * 0.35, p.y * 0.03, p.z * 0.35) + 4.0);
            float pit = smoothstep(0.66, 0.8, vln(p * 3.3 + 7.0)) * fine;
            c *= 0.72 + 0.32 * big + 0.2 * (g - 0.5) - pit * 0.25;
            float cliff = smoothstep(0.35, 0.8, steep);
            c *= mix(1.0, (0.78 + 0.34 * band) * (0.8 + 0.5 * runnel), cliff);
            c = mix(c, c * vec3(1.25, 0.95, 0.8), smoothstep(0.55, 0.8, vlf(p * 0.02 + 3.0)) * 0.6);   // rusty iron-rich patches
            float ash = smoothstep(0.6, 0.92, up) * smoothstep(0.35, 0.65, vlf(p * 0.08 + 11.0));
            c = mix(c, vec3(0.08, 0.075, 0.072) * (0.85 + 0.3 * g), ash * 0.5);
            vlH = g * 0.9 + gr * 0.2 * fine - pit * 0.5 + (band * 0.5 + runnel * 0.8) * cliff; vlK = 1.0 - ash * 0.6; vlR = 0.92 - ash * 0.05;
            // glowing cracks where the ground is hot (the kit paints it red round the moat and the vent)
            red *= smoothstep(0.82, 0.95, up) * uFar;   // (glowing cracks in the rock: off, the lava has its own)
            if (red > 0.001) {
              vec2 cl = vlCell(p.xz * 0.16 + vln(p * 0.3) * 0.8); float crack = 1.0 - smoothstep(0.0, 0.05, cl.y);
              vlE += vec3(1.0, 0.32, 0.06) * crack * red * 2.2; c = mix(c, vec3(0.06, 0.04, 0.035), red * 0.7);
            }
          }
          #elif VL_KIND == 1
          {                             // wood: grain along the plank, knots, sun-bleached and scorched patches
            vec3 q = abs(vlN.y) > 0.6 ? p.xzy : p;
            float streak = vln(vec3(q.x * 7.0, q.y * 0.35, q.z * 7.0)), gr = vln(p * 18.0), big = vlf(p * 0.4);
            c *= 0.62 + 0.55 * streak + 0.12 * (gr - 0.5);
            c = mix(c, c * vec3(1.25, 1.15, 1.05) + 0.03, smoothstep(0.55, 0.85, big) * 0.6);
            float burn = smoothstep(0.62, 0.82, vlf(p * 0.18 + 5.0));
            c = mix(c, vec3(0.03, 0.025, 0.02), burn * 0.85);
            vlH = streak * 0.9 + gr * 0.2 * fine; vlK = 0.8; vlR = 0.85;
          }
          #elif VL_KIND == 2
          {                             // iron: dark steel, rust blooms and streaks, rivet rows
            float big = vlf(p * 0.5), rust = smoothstep(0.45, 0.7, vlf(p * 0.9 + 2.0) + 0.15 * (1.0 - up)), gr = vln(p * 30.0);
            c = mix(c * (0.8 + 0.3 * big), vec3(0.33, 0.13, 0.05) * (0.7 + 0.5 * gr), rust);
            vec3 rv = fract(p * 1.4); float riv = smoothstep(0.08, 0.0, min(min(abs(rv.x - 0.5), abs(rv.y - 0.5)), abs(rv.z - 0.5))) * 0.0;
            vlM = mix(0.65, 0.05, rust); vlR = mix(0.42, 0.9, rust); vlH = gr * 0.4 * fine + rust * 0.4; vlK = 0.6;
          }
          #elif VL_KIND >= 4
          {                             // the road and its verges (vertex-coloured): planks where it's brown, worn basalt tarmac elsewhere
            float wood = step(diffuseColor.g * 1.22, diffuseColor.r) * step(diffuseColor.b * 1.7, diffuseColor.r) * step(diffuseColor.r, 0.4) * step(0.04, diffuseColor.r);
            float gr = vln(p * 9.0), big = vlf(p * 0.15), g = vlf(p * 1.1);
            if (wood > 0.5) {
              float streak = vln(vec3(p.x * 4.0, p.y * 8.0, p.z * 4.0));
              c *= 0.65 + 0.5 * streak + 0.1 * (gr - 0.5); c = mix(c, vec3(0.03, 0.025, 0.02), smoothstep(0.64, 0.84, vlf(p * 0.2 + 5.0)) * 0.8);
              vlH = streak * 0.6 + gr * 0.3; vlK = 0.7; vlR = 0.85;
            } else {
              c *= 0.86 + 0.24 * big + 0.12 * (g - 0.5) + 0.08 * (gr - 0.5);
              float dust = smoothstep(0.5, 0.75, vlf(p * 0.06 + 13.0)); c = mix(c, c * 0.8 + vec3(0.03, 0.028, 0.026), dust * 0.4);
              vlH = gr * 0.5 * fine + g * 0.3; vlK = 0.35; vlR = 0.9 - 0.15 * smoothstep(0.6, 0.8, g);
            }
          }
          #else
          {                             // black volcanic sand / ropey old lava: wind ripples, ropes, far rivers still glowing
            float big = vlf(p * 0.02), g = vlf(p * 0.4), rip = sin(p.x * 1.6 + p.z * 0.9 + vln(p * 0.3) * 6.0) * 0.5 + 0.5;
            float rope = sin(length(p.xz - vec2(400.0, -300.0)) * 0.9 + vlf(p * 0.05) * 18.0) * 0.5 + 0.5;
            float lavaOld = smoothstep(0.45, 0.6, vlf(p * 0.006 + 9.0));
            c *= 0.65 + 0.6 * big + 0.15 * (g - 0.5);
            c = mix(c, c * (0.7 + 0.6 * rope), lavaOld * 0.8);
            vlH = mix(rip * 0.5, rope * 1.0, lavaOld) + g * 0.4; vlK = 0.7; vlR = 0.95;
            if (uFar > 0.5) { // old lava rivers on the far plain still glow (well away from the track)
              float rr = length(p.xz), riv = 1.0 - abs(vlf(p * 0.0022 + 3.0) - 0.5) * 2.0;
              float glow = smoothstep(0.955, 0.99, riv) * smoothstep(650.0, 900.0, rr);
              vec2 cl = vlCell(p.xz * 0.06); glow *= 0.35 + 0.65 * (1.0 - smoothstep(0.0, 0.15, cl.y));
              vlE += vec3(1.0, 0.3, 0.05) * glow * 3.0; c = mix(c, vec3(0.03, 0.02, 0.02), glow);
            }
          }
          #endif
          diffuseColor.rgb = c; vlK *= mid * uDetail;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vlR;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vlM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (vlK > 0.001) {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dhx = dFdx(vlH), dhy = dFdy(vlH);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - grad * vlK * 0.07);
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vlE;');
  };
  m.customProgramCacheKey = () => 'vlsurf' + kind + (prev ? 'p' : '');
  m.needsUpdate = true; VLOOK.mats.push(m);
  return m;
}

// ---- lava: drifting crust on molten rock ----
// mode 0: drifts in the world (moat, vent, pools); mode 1: flows along the mesh's uv v (lava falls)
function vlLava(m, mode = 0) {
  if (!m || m.userData.vlLava) return m;
  m.userData.vlLava = 1; m.userData.keep = true;
  const U = { uTime: VLOOK.time, uFlow: { value: TUNING.volcanoLook.lavaFlow }, uMode: { value: mode } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vlW; varying vec2 vlUV;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 hw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          hw = instanceMatrix * hw;
          #endif
          vlW = (modelMatrix * hw).xyz; }
        vlUV = uv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        #define VL_FLOW ${mode > 0.5 ? 1 : 0}
        varying vec3 vlW; varying vec2 vlUV; uniform float uTime, uFlow, uMode;
        ${VL_GLSL_NOISE}
        float vlHot; float churn;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float t = uTime * uFlow;
          #if VL_FLOW == 1
          vec2 q = vec2(vlUV.x * 3.0, vlUV.y * 10.0 - t * 1.6);
          #else
          vec2 q = vlW.xz * 0.09 + vec2(t * 0.04, t * 0.025);
          #endif
          vec2 w = vec2(vlf(vec3(q * 0.3, t * 0.08)), vlf(vec3(q * 0.3 + 7.0, t * 0.08))) - 0.5;
          vec2 cl = vlCell(q + w * 3.2), cl2 = vlCell(q * 2.7 + w * 2.0 + 5.0);
          float wid = 0.05 + 0.16 * vln(vec3(q * 0.5, 1.0));                            // cracks wide in some places, hairlines in others
          float crack = (1.0 - smoothstep(0.0, wid, cl.y)) * (0.75 + 0.25 * vln(vec3(q * 3.0, t)));
          crack = max(crack, (1.0 - smoothstep(0.0, 0.05, cl2.y)) * 0.45 * smoothstep(0.4, 0.7, vln(vec3(q * 0.8 + 2.0, 0.0))));
          float molten = smoothstep(0.62, 0.8, vlf(vec3(q * 0.18 + 3.0, t * 0.1)));   // open pools of bright melt between the plates
          vlHot = clamp(max(crack, molten), 0.0, 1.0);
          vlHot = mix(vlHot, 0.35 + 0.4 * molten, smoothstep(90.0, 320.0, length(vViewPosition)));   // (far off: no glittering cracks)
          churn = vlf(vec3(q * 0.6, t * 0.2));
          vec3 crust = vec3(0.035, 0.022, 0.02) * (0.6 + 0.8 * churn), melt = mix(vec3(0.9, 0.2, 0.02), vec3(1.0, 0.7, 0.22), vlHot * vlHot);
          diffuseColor.rgb = mix(crust, melt, vlHot);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.95, 0.5, vlHot);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= 0.025 + 0.08 * churn + 1.3 * vlHot * vlHot; totalEmissiveRadiance += vec3(1.0, 0.6, 0.2) * pow(vlHot, 6.0) * emissive.r * 0.6;`);
  };
  m.customProgramCacheKey = () => 'vllava' + mode;
  m.needsUpdate = true;
  return m;
}

function vlookTick(dt, t) {
  if (!curTrack || curTrack.id !== 'volcano' || !VLOOK.built) return;
  VLOOK.time.value = t;
  const C = TUNING.volcanoLook, V = window.__volcano || {};
  for (const m of VLOOK.mats) if (m.userData.vlU) m.userData.vlU.uDetail.value = C.detail;
  // fumarole steam: soft puffs rising and drifting, more as the volcano wakes
  const heat = V.heat || 0;
  for (const s of VLOOK.steam) {
    const u = (s.ph + t * s.v) % 1, sz = (3 + u * 12) * s.size * (1 + heat * 0.6);
    s.m.position.set(s.x + u * 6 * s.wx, s.y + u * 16 * s.size, s.z + u * 6 * s.wz);
    s.m.scale.set(sz, sz, 1); s.m.quaternion.copy(camera.quaternion);
    s.m.material.opacity = 0.32 * C.steam * (1 - u) * Math.min(1, u * 6) * (0.7 + heat * 0.6);
  }
  if (VLOOK.fires) { const f = VLOOK.fires; f.material.size = f.userData.size * (0.85 + 0.15 * Math.sin(t * 13) + 0.1 * Math.sin(t * 7.3)); }
  if (VLOOK.lamps) VLOOK.lamps.material.opacity = 0.75 + 0.25 * Math.sin(t * 9.1) * Math.sin(t * 3.7);
}

// merge static meshes that share a material, per area (they stay frustum culled)
function vlookMerge(root, cell) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), mtx = new T.Matrix4(), groups = new Map(), v = new T.Vector3();
  for (const o of root.children.slice()) {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.dynamic || !o.visible) continue;
    const m = o.material, g = o.geometry;
    if (m.transparent || !g.attributes.position || g.morphAttributes.position || !m.userData.vl) continue;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (g.boundingSphere.radius > cell) continue; // (the ground and big ribbons stay as they are)
    v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const names = Object.keys(g.attributes).sort().join(',');
    const key = m.uuid + '#' + o.castShadow + '#' + o.receiveShadow + '#' + names + '#' + Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell);
    (groups.get(key) || groups.set(key, []).get(key)).push(o);
  }
  let saved = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = []; let total = 0;
    for (const o of list) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); mtx.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mtx); parts.push(g); total += g.attributes.position.count; }
    const out = new T.BufferGeometry();
    for (const name of Object.keys(parts[0].attributes)) {
      const sz = parts[0].attributes[name].itemSize, arr = new Float32Array(total * sz); let off = 0;
      for (const g of parts) { const a = g.attributes[name]; for (let i = 0; i < a.count; i++) for (let c = 0; c < sz; c++) arr[(off + i) * sz + c] = a.getComponent(i, c); off += a.count; }
      out.setAttribute(name, new T.BufferAttribute(arr, sz));
    }
    for (const g of parts) g.dispose();
    out.computeBoundingSphere();
    const mesh = new T.Mesh(out, list[0].material); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow;
    root.add(mesh);
    for (const o of list) o.parent.remove(o);
    saved += list.length - 1;
  }
  return saved;
}

// ---- shapes ----
function vlColumns(seed, n, rad, hMin, hMax) { // a cluster of hexagonal basalt columns, tallest in the middle
  const r = lookRand('cols' + seed), parts = [], cs = [0x1c1918, 0x24201e, 0x181514, 0x2a2522];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * rad, w = 0.75 + r() * 0.5, h = hMin + (hMax - hMin) * (1 - d / rad) * (0.6 + r() * 0.4);
    const g = new T.CylinderGeometry(w * 0.96, w, h, 6, 1); g.translate(0, h / 2 - 0.3, 0);
    parts.push([g, cs[i % 4], [Math.cos(a) * d, 0, Math.sin(a) * d], [1, 1, 1], [(r() - 0.5) * 0.06, r() * 1.05, (r() - 0.5) * 0.06], 0, LOOK_SURF.stone]);
    // broken column stubs and fallen pieces round the foot
    if (r() < 0.25) { const L = 1 + r() * 2, g2 = new T.CylinderGeometry(w * 0.9, w * 0.9, L, 6, 1); parts.push([g2, cs[(i + 1) % 4], [Math.cos(a) * (rad + 1.5), w * 0.8, Math.sin(a) * (rad + 1.5)], [1, 1, 1], [Math.PI / 2, r() * 3, 0], 0, LOOK_SURF.stone]); }
  }
  return lookGeo(parts);
}
function vlDeadTree(seed) { // a burnt tree: crooked trunk and a few bare branches
  const r = lookRand('tree' + seed), parts = [], h = 5 + r() * 5, pts = [], rad = [];
  let x = 0, z = 0;
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([x, t * h, z]); rad.push(0.32 * (1 - t * 0.75)); x += (r() - 0.5) * 0.5; z += (r() - 0.5) * 0.5; }
  parts.push([hdTube(pts, rad, 6), 0x1a1614, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]);
  const nb = 3 + Math.floor(r() * 3);
  for (let b = 0; b < nb; b++) {
    const i = 2 + Math.floor(r() * 4), [bx, by, bz] = pts[Math.min(5, i)], a = r() * 6.283, L = 1.5 + r() * 2.5, up = 0.4 + r() * 0.6;
    const p2 = [bx + Math.cos(a) * L * 0.55, by + L * up * 0.5, bz + Math.sin(a) * L * 0.55], p3 = [bx + Math.cos(a + 0.3) * L, by + L * up, bz + Math.sin(a + 0.3) * L];
    parts.push([hdTube([[bx, by, bz], p2, p3], [rad[i] * 0.55, rad[i] * 0.35, 0.03], 5), 0x221c19, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]);
  }
  return lookGeo(parts);
}
function vlShards(seed) { // black obsidian shards, glassy, a few with a faint ember glow at the root
  const r = lookRand('shard' + seed), parts = [], n = 4 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const h = 1 + r() * 2.6, w = 0.25 + r() * 0.35, g = new T.ConeGeometry(w, h, 5, 1); g.translate(0, h / 2 - 0.15, 0);
    parts.push([g, i % 3 ? 0x0b0a0d : 0x16121c, [(r() - 0.5) * 1.6, 0, (r() - 0.5) * 1.6], [1, 1, 1 + r() * 0.4], [(r() - 0.5) * 0.7, r() * 3, (r() - 0.5) * 0.7], 0, LOOK_SURF.metal]);
  }
  return lookGeo(parts);
}
function vlCrust(seed) { // a yellow sulphur crust round a vent, lumpy, flat
  const parts = [[hdRock(5, 0.5, 4.2, seed, 2, 0.6), 0xc9b028, [0, -0.15, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.clay],
    [hdRock(2.2, 0.7, 2.0, seed + 5, 1, 0.5), 0xe0c83a, [0.6, -0.1, 0.4], [1, 1, 1], [0, 0.6, 0], 0, LOOK_SURF.clay],
    [hdRock(1.2, 0.5, 1.1, seed + 9, 1, 0.5), 0x2a2420, [0.3, 0, 0.1], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone]];
  return lookGeo(parts);
}

// ---- flames: a few camera-facing tongues, drawn in the shader (noise-licked teardrops, white-hot core), additive ----
function vlFlameGeo() {
  const tongues = [[0, 0, 0, 1.7, 4.2, 0], [-0.6, 0, 0.2, 1.2, 3.0, 1], [0.65, 0, -0.15, 1.1, 2.6, 2], [0.1, 0, 0.5, 0.8, 2.0, 3], [-0.2, 0, -0.5, 0.7, 1.7, 4]];
  const cen = [], cor = [], uv = [], sd = [], idx = [];
  tongues.forEach(([x, y, z, w, h, s], i) => {
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { cen.push(x, y, z); cor.push((u - 0.5) * w, v * h); uv.push(u, v); sd.push(s * 1.7 + 0.3); }
    const b = i * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(cen, 3)); g.setAttribute('corner', new T.Float32BufferAttribute(cor, 2));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('seed', new T.Float32BufferAttribute(sd, 1)); g.setIndex(idx);
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 4);
  return g;
}
let _vlFlameM = null;
function vlFlameMat() {
  if (_vlFlameM) return _vlFlameM;
  _vlFlameM = new T.ShaderMaterial({
    uniforms: { uTime: VLOOK.time, uGain: { value: 1.05 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `attribute vec2 corner; attribute float seed; varying vec2 vUv; varying float vSeed;
      void main(){ vUv = uv; vSeed = seed;
        vec4 c = modelMatrix * vec4(position, 1.0);
        float sx = length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz);
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-5, 0.0, 0.0));
        vec3 wp = c.xyz + right * corner.x * sx + vec3(0.0, corner.y * sy, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`,
    fragmentShader: `uniform float uTime, uGain; varying vec2 vUv; varying float vSeed;
      ${VL_GLSL_NOISE}
      void main(){
        float t = uTime * 1.9 + vSeed * 7.0, y = vUv.y;
        float n = vlf(vec3(vUv.x * 3.0, y * 2.6 - t, vSeed)), n2 = vln(vec3(vUv.x * 7.0, y * 6.0 - t * 2.2, vSeed + 3.0));
        float x = vUv.x - 0.5 + (n - 0.5) * 0.45 * y + (n2 - 0.5) * 0.08;
        float w = 0.46 * pow(max(0.0, 1.0 - y), 0.55) * (0.55 + 0.45 * smoothstep(0.0, 0.22, y));
        float d = abs(x) / max(w, 1e-3), top = y + (n - 0.5) * 0.35 + (n2 - 0.5) * 0.15;
        float a = (1.0 - smoothstep(0.55, 1.0, d)) * (1.0 - smoothstep(0.6, 0.98, top)) * smoothstep(0.0, 0.06, y);
        float core = (1.0 - smoothstep(0.0, 0.55, d)) * (1.0 - smoothstep(0.15, 0.7, top));
        vec3 col = mix(vec3(0.75, 0.1, 0.01), vec3(1.0, 0.42, 0.05), smoothstep(0.15, 0.85, a));
        col = mix(col, vec3(1.0, 0.75, 0.32), core * 0.8);
        a *= 0.85 + 0.15 * sin(t * 3.0 + vSeed);
        gl_FragColor = vec4(col * a * uGain, a); }`,
  });
  return _vlFlameM;
}

function vlookDress(def) {
  const L = VLOOK, rnd = lookRand('volcano-look');
  L.built = false; L.falls = []; L.steam = []; L.fires = null; L.lamps = null; L.hdMats = []; L.mats = [];
  const root = new T.Group(); root.name = 'volcanoLook'; trackGroup.add(root);
  const clutter = new T.Group(); clutter.userData.detail = true; trackGroup.add(clutter); // hidden on Low
  const K = f => Math.round(f * N) % N, W = k => ROAD_W + SH[k], yaw = k => Math.atan2(TAN[k].x, TAN[k].z);
  const gy = (x, z) => (Math.hypot(x, z) < VOLC.FOOT_R + 110 ? VOLC.ground(x, z) : -0.6);
  const hd = o => { const m = lookMatHD(o); m.userData.hdU.uDust.value.setHex(0x3a3532); L.hdMats.push(m); return m; };
  const rockM = hd({ roughness: 0.92 }), woodM2 = hd({ roughness: 0.85 }), glassM = hd({ roughness: 0.15, metalness: 0.2 }), crustM = hd({ roughness: 0.9, ao: 0.4 });
  const ironM = hd({ roughness: 0.5, metalness: 0.6 });

  // ---- surfaces on the kit's own pieces ----
  const KM = VOLC.kitMats || {};
  if (VOLC.terrain) { const m = VOLC.terrain.material; m.flatShading = false; vlSurface(m, 0, { hot: 1 }); }
  if (VOLC.plain) { const old = VOLC.plain.material; VOLC.plain.material = vlSurface(new T.MeshStandardMaterial({ color: 0x2f2b2b, roughness: 1 }), 3, { far: 1 }); old.dispose(); VOLC.plain.receiveShadow = true; }
  if (KM.deck) { KM.deck.color.setHex(0x2c2826); vlSurface(KM.deck, 0); }
  if (KM.pier) { KM.pier.color.setHex(0x2a2524); KM.pier.flatShading = false; vlSurface(KM.pier, 2); }
  if (VOLC.woodM) { VOLC.woodM.color.setHex(0x6e5134); VOLC.woodM.flatShading = false; vlSurface(VOLC.woodM, 1); }
  if (VOLC.archM) vlSurface(VOLC.archM, 0);
  // the road's wooden planks on the rickety bits are vertex-coloured ribbons: give every ribbon a wood grain where it's planked
  // (they share no material, so patch each ribbon whose colours are the plank browns)
  trackGroup.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.color || o === VOLC.terrain || o.material.userData.vl || o.material.userData.vlLava || o.material.emissive.getHex() !== 0) return;
    if (o.material.type === 'MeshStandardMaterial' && o.material.vertexColors && !o.material.userData.hd) vlSurface(o.material, 4);
  });
  // lava everywhere
  for (const m of [KM.lava, VOLC.spillM, VOLC.flow && VOLC.flow.mat, VOLC.flow && VOLC.flow.blob]) if (m) vlLava(m, 0);

  // ---- the low rock walls -> rows of basalt boulders (the walls stay where they were, as rocks) ----
  const wallRocks = [[], [], [], []], rockGeos = [0, 1, 2, 3].map(i => lookGeo([[hdCrag(2.9, 1.7, 2.3, 11 + i), [0x3a3330, 0x433a35, 0x35302d, 0x4a3d36][i], [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone]]));
  const kill = [];
  trackGroup.traverse(o => { if (o.userData && (o.userData.volWall || o.userData.volBoulder)) kill.push(o); });
  for (const o of kill) {
    if (o.userData.volWall) {
      const { k, sg } = o.userData.volWall;
      for (let j = 0; j < 2; j++) { // two rocks per wall block, along the road, nudged about
        const kk = (k + j * 1.5) | 0, ka = kk % N, lat = sg * (W(ka) + 0.9 + rnd() * 0.6), p = trackPoint(ka, lat, 0);
        const s = 0.75 + rnd() * 0.45;
        wallRocks[(k + j) % 4].push([p.x, p.y - 0.3, p.z, yaw(ka) + Math.PI / 2 + (rnd() - 0.5) * 0.9, s * (1.0 + rnd() * 0.5), s * (0.7 + rnd() * 0.5), s * (0.9 + rnd() * 0.4)]);
      }
    } else {
      const s = o.geometry.parameters ? o.geometry.parameters.radius || 2 : 2;
      wallRocks[(kill.indexOf(o)) % 4].push([o.position.x, o.position.y - 0.6, o.position.z, rnd() * 6.28, s * (0.9 + rnd() * 0.4), s * (0.7 + rnd() * 0.5), s * (0.9 + rnd() * 0.4)]);
    }
    o.parent.remove(o);
  }
  // ---- rubble and rocks on the outer slopes, the plain, and the crater ledges ----
  const ok = (x, z, gap) => minTrackDist(x, z) > ROAD_W + SHOULDER + gap;
  const scatter = (n, rMin, rMax, gap, fn) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = rMin + Math.sqrt(rnd()) * (rMax - rMin), x = Math.cos(a) * r, z = Math.sin(a) * r; if (ok(x, z, gap)) fn(x, z, gy(x, z), r); } };
  scatter(420, VOLC.RIM_R + 8, 900, 4, (x, z, y) => { const s = 0.5 + Math.pow(rnd(), 2) * 2.8; wallRocks[(rnd() * 4) | 0].push([x, y - 0.2 * s, z, rnd() * 6.28, s * (0.8 + rnd() * 0.5), s * (0.6 + rnd() * 0.6), s * (0.8 + rnd() * 0.5)]); });
  const smallRock = lookGeo([[hdCrag(0.9, 0.6, 0.8, 41, 8), 0x2a2523, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone]]), small = [];
  scatter(1400, VOLC.R1 + 10, 700, 1.5, (x, z, y) => { const s = 0.5 + rnd() * 1.2; small.push([x, y - 0.05, z, rnd() * 6.28, s]); });
  wallRocks.forEach((list, i) => lookBatch(root, rockGeos[i], rockM, list, { cell: 400 }));
  lookBatch(clutter, smallRock, rockM, small, { cell: 400, shadow: false });

  // ---- basalt column clusters: round the rim (away from the two places the road crosses it) and out on the slopes ----
  const colGeos = [0, 1, 2].map(i => vlColumns(i, 14 + i * 5, 3.5 + i * 1.2, 2.5 + i, 7 + i * 4)), cols = [[], [], []];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.283, r = VOLC.RIM_R + (rnd() - 0.3) * 14, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (ok(x, z, 26)) cols[i % 3].push([x, gy(x, z), z, rnd() * 6.28, 0.8 + rnd() * 0.5]);
  }
  scatter(40, VOLC.RIM_R + 40, 650, 22, (x, z, y) => cols[(rnd() * 3) | 0].push([x, y, z, rnd() * 6.28, 0.7 + rnd() * 0.9]));
  cols.forEach((list, i) => lookBatch(root, colGeos[i], rockM, list, { cell: 600 }));
  // ---- burnt dead trees on the outer slopes and the plain ----
  const treeGeos = [0, 1, 2, 3].map(i => vlDeadTree(i)), trees = [[], [], [], []];
  scatter(110, VOLC.RIM_R + 30, 800, 7, (x, z, y) => trees[(rnd() * 4) | 0].push([x, y - 0.2, z, rnd() * 6.28, 0.8 + rnd() * 0.6]));
  trees.forEach((list, i) => lookBatch(root, treeGeos[i], woodM2, list, { cell: 600 }));
  // ---- obsidian shards round the moat bank and the summit ----
  const shardGeos = [0, 1, 2].map(i => vlShards(i)), shards = [[], [], []];
  for (let i = 0; i < 90; i++) { // the inside foot of the crater wall, just above the moat
    const a = rnd() * 6.283, r = VOLC.WALL_IN + 2 + rnd() * 6, x = Math.cos(a) * r, z = Math.sin(a) * r, y = gy(x, z);
    if (y > VOLC.MOAT_Y + 1.2 && ok(x, z, 4)) shards[i % 3].push([x, y - 0.2, z, rnd() * 6.28, 0.8 + rnd() * 0.9]);
  }
  for (let i = 0; i < 30; i++) { const a = rnd() * 6.283, r = VOLC.VENT_R + 7 + rnd() * 10, x = Math.cos(a) * r, z = Math.sin(a) * r; if (ok(x, z, 2)) shards[i % 3].push([x, gy(x, z) - 0.2, z, rnd() * 6.28, 0.6 + rnd() * 0.6]); }
  shards.forEach((list, i) => lookBatch(clutter, shardGeos[i], glassM, list, { cell: 600 }));

  // ---- fumaroles: sulphur crusts with steam rising (outer slopes, the rim, the summit plateau) ----
  const crustGeo = vlCrust(3), crusts = [], steamTex = softTexture(235, 232, 225), vents = [];
  for (let i = 0; i < 12; i++) {
    const a = rnd() * 6.283, r = i < 4 ? VOLC.VENT_R + 10 + rnd() * 8 : VOLC.RIM_R + 15 + rnd() * 120, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!ok(x, z, i < 4 ? 3 : 8)) continue;
    const y = gy(x, z); crusts.push([x, y, z, rnd() * 6.28, 0.8 + rnd() * 0.5]); vents.push([x, y, z]);
  }
  lookBatch(clutter, crustGeo, crustM, crusts, { cell: 600, shadow: false });
  for (const [x, y, z] of vents) for (let n = 0; n < 3; n++) {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false, color: 0xe8e2d8 }));
    m.userData.dynamic = true; m.userData.detail = true; m.renderOrder = 2; clutter.add(m);
    L.steam.push({ m, x, y: y + 0.5, z, ph: n / 3 + rnd() * 0.1, v: 0.12 + rnd() * 0.05, size: 0.8 + rnd() * 0.6, wx: 0.7, wz: -0.4 });
  }

  // ---- lava falls down the inside of the crater wall into the moat ----
  {
    const fallM = vlLava(new T.MeshStandardMaterial({ color: 0xff5a14, emissive: 0xff3d00, emissiveIntensity: 1.8, roughness: 0.6, side: T.DoubleSide }), 1);
    for (let f = 0; f < 5; f++) {
      let a = -1, tries = 0;
      while (tries++ < 40) { const b = rnd() * 6.283, x = Math.cos(b) * VOLC.RIM_R, z = Math.sin(b) * VOLC.RIM_R; if (minTrackDist(x, z) > 60) { a = b; break; } }
      if (a < 0) continue;
      const wid = 5 + rnd() * 5, pos = [], uv = [], idx = [], n = 24, ca = Math.cos(a), sa = Math.sin(a), tx = -sa, tz = ca;
      for (let i = 0; i <= n; i++) {
        const t = i / n, r = VOLC.RIM_R - 2 - (VOLC.RIM_R - VOLC.WALL_IN + 4) * t, w = wid * (0.7 + 0.5 * t), wob = Math.sin(t * 9 + f) * 1.2;
        for (const s of [-1, 1]) { const x = ca * r + tx * (s * w / 2 + wob), z = sa * r + tz * (s * w / 2 + wob); pos.push(x, Math.max(VOLC.MOAT_Y + 1.5, gy(x, z) + 0.35), z); uv.push((s + 1) / 2, t); }
        if (i < n) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, fallM); m.userData.dynamic = true; root.add(m); L.falls.push([ca, sa]);
      const l = new T.PointLight(0xff5a14, 600, 70, 1.8); l.position.set(ca * (VOLC.WALL_IN + 6), 14, sa * (VOLC.WALL_IN + 6)); root.add(l);
    }
  }

  // ---- the crater gate: two stone towers either side of the road in the wall, with fire baskets ----
  const fires = [], lampPts = [];
  {
    let kg = -1, best = 1e9;
    // the mouth of the cut through the wall: where the mountain beside the road stands about 7 m above it
    for (const sec of (def.sections || []).filter(s => s.name === 'Crater gate')) for (let k = K(sec.from); k < K(sec.to); k++) {
      const r = Math.hypot(P[k].x, P[k].z); if (r < VOLC.RIM_R || r > VOLC.FOOT_R) continue;
      const q = trackPoint(k, W(k) + 12, 0), d = Math.abs(volBaseHeight(q.x, q.z) - P[k].y - 7); if (d < best) { best = d; kg = k; } }
    if (best > 6) kg = -1;
    if (kg >= 0) {
      const tower = lookGeo([
        [hdRBox(6, 4, 6, 0.4), 0x231e1c, [0, 2, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
        [hdRBox(4.8, 13, 4.8, 0.3), 0x2a2422, [0, 10, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
        [hdRBox(6, 1.4, 6, 0.3), 0x1d1918, [0, 17, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
        ...[0, 1, 2, 3].map(i => [hdRBox(1.3, 1.6, 1.3, 0.15), 0x1d1918, [Math.cos(i * 1.5708 + 0.785) * 2.6, 18.4, Math.sin(i * 1.5708 + 0.785) * 2.6], [1, 1, 1], [0, i * 1.5708, 0], 0, LOOK_SURF.stone]),
        [hdLathe([[0.3, 0], [1.4, 0.6], [1.6, 1.4], [1.3, 1.5]], 10), 0x3a2a20, [0, 17.7, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.metal],
        [new T.BoxGeometry(2.2, 3, 0.3), 0xff6a1f, [0, 10.5, 2.42], [1, 1, 1], [0, 0, 0], 1, LOOK_SURF.paint], // a glowing rune slit facing the road
      ]);
      const list = [];
      for (const kk of [kg]) for (const sg of [1, -1]) {
        const k = (kk + N) % N, p = trackPoint(k, sg * (W(k) + 4.5), 0);
        list.push([p.x, p.y - 0.5, p.z, yaw(k) + (sg > 0 ? -Math.PI / 2 : Math.PI / 2), 1]);
        fires.push(p.x, p.y + 18.4, p.z);
      }
      lookBatch(root, tower, hd({ glowOn: 1 }), list, { cell: 400 });
    }
  }
  // ---- the lap arch: carved stone posts with a glowing lintel ----
  if (VOLC.archK != null) {
    const k = VOLC.archK, w = W(k) + 1, H = VOLC.archH;
    const post = lookGeo([
      [hdRBox(2.4, 1.2, 2.4, 0.2), 0x1d1918, [0, 0.6, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
      [hdRBox(1.7, H - 0.6, 1.7, 0.2), 0x29231f, [0, H / 2 + 0.5, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
      [hdRBox(2.2, 0.8, 2.2, 0.2), 0x1d1918, [0, H + 0.4, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
      ...[0.14, 0.32, 0.5, 0.68, 0.86].map(f => f * H).map(y => [new T.BoxGeometry(0.5, 0.7, 1.75), 0xff6a1f, [0, y, 0], [1, 1, 1], [0, 0, 0], 1, LOOK_SURF.paint]),
    ]);
    const list = [-1, 1].map(sg => { const p = trackPoint(k, sg * w, 0); return [p.x, p.y - 0.4, p.z, yaw(k), 1]; });
    const archHD = hd({ glowOn: 1 });
    lookBatch(root, post, archHD, list, { cell: 400 });
    // the lintel: a carved stone beam with a glowing seam front and back (the kit's flat orange bar goes)
    if (VOLC.archTop) {
      const span = w * 2 + 2.2, lintel = lookGeo([
        [hdRBox(span, 1.5, 1.9, 0.25), 0x29231f, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
        [hdRBox(span + 0.6, 0.35, 2.2, 0.1), 0x1d1918, [0, 0.9, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.stone],
        ...[-1, 1].map(sd => [new T.BoxGeometry(span - 2.4, 0.22, 0.06), 0xff6a1f, [0, -0.1, sd * 0.97], [1, 1, 1], [0, 0, 0], 1, LOOK_SURF.paint]),
      ]);
      const m = new T.Mesh(lintel, archHD), p = trackPoint(k, 0, H + 0.6); m.position.copy(p); m.rotation.y = yaw(k); m.castShadow = true; root.add(m);
      VOLC.archTop.visible = false;
    }
  }

  // ---- under the rickety bridges: timber trestle bents (two legs, a cap beam, X braces) ----
  {
    const bent = [];
    for (let k = 0; k < N; k++) {
      if (!VOLC.rickety || !VOLC.rickety(k) || k % 7 !== 0) continue;
      const w = W(k), q1 = trackPoint(k, w - 1, 0), q2 = trackPoint(k, -(w - 1), 0), g1 = VOLC.ground(q1.x, q1.z), g2 = VOLC.ground(q2.x, q2.z), h = P[k].y - Math.min(g1, g2);
      if (h < 2) continue;
      bent.push([P[k].x, P[k].y, P[k].z, yaw(k), (w - 1) * 2, h]);
    }
    const parts = [];
    for (const [x, y, z, ry, span, h] of bent) {
      const top = y - 0.6, bot = y - h - 0.5;
      // cap beam across the road under the deck, and X braces between the legs (every 3 m down)
      parts.push([new T.BoxGeometry(span + 1, 0.45, 0.5), 0x5a4128, [x, top, z], [1, 1, 1], [0, ry, 0], 0, LOOK_SURF.wood]);
      for (let yy = top - 0.5; yy > bot + 1.5; yy -= 4) {
        const len = Math.hypot(span, 3.6), ang = Math.atan2(3.6, span);
        for (const sg of [1, -1]) parts.push([new T.BoxGeometry(len, 0.3, 0.25), 0x4e3822, [x, yy - 1.8, z], [1, 1, 1], [0, ry, sg * ang], 0, LOOK_SURF.wood]);
      }
    }
    if (parts.length) { const m = new T.Mesh(lookGeo(parts), woodM2); m.castShadow = true; m.receiveShadow = true; root.add(m); }
  }
  // ---- the mine, beside the trestle: headframe with its wheel, a shack off the road, ore carts on rails, lanterns ----
  {
    const sec = (def.sections || []).find(s => s.name === 'Mine trestle');
    if (sec) {
      const k0 = K(sec.from), kEnd = K(sec.to);
      // pick the side of the road away from the mountain (the outside of the foot road)
      const out = k => (NRM[k].x * P[k].x + NRM[k].z * P[k].z > 0 ? 1 : -1);
      const place = (k, lat, back = 0) => { const sg = out(k), p = trackPoint(k, sg * lat, 0), x = p.x + TAN[k].x * back, z = p.z + TAN[k].z * back; return { x, z, y: gy(x, z), ry: yaw(k) + (sg > 0 ? -Math.PI / 2 : Math.PI / 2), sg }; };
      const plank = 0x6a4b2e, plank2 = 0x52391f, tin = 0x5d5550;
      // the shack: plank walls, a tin roof, a lit window and door, beside the road before the trestle
      const sp = place((k0 - Math.round(16 / SPACING) + N) % N, W(k0) + 9);
      const shack = lookGeo([
        [hdRBox(8, 4.2, 6, 0.08), plank, [0, 2.1, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood],
        [hdCloth(9.4, 7.4, -0.9, 2, 6, 0), tin, [0, 4.6, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.metal],
        [new T.BoxGeometry(1.6, 1.1, 0.12), 0xffb347, [-2, 2.6, 3.02], [1, 1, 1], [0, 0, 0], 1, LOOK_SURF.paint],
        [new T.BoxGeometry(1.3, 2.4, 0.12), 0x2a1d12, [1.8, 1.2, 3.02], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood],
        [hdRBox(0.7, 2.2, 0.7, 0.05), 0x3a3634, [3, 5.4, -1.5], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.metal], // stove pipe
        ...[-3.6, -1.2, 1.2, 3.6].map(x => [hdRBox(0.35, 4.6, 0.35, 0.05), plank2, [x, 2.3, 3.1], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]),
      ]);
      const sm = new T.Mesh(shack, hd({ glowOn: 1 })); sm.position.set(sp.x, sp.y - 0.1, sp.z); sm.rotation.y = sp.ry; sm.castShadow = sm.receiveShadow = true; root.add(sm);
      lampPts.push(sp.x, sp.y + 3.4, sp.z);
      // the headframe: a tall timber A-frame with a wheel on top, over a shaft, past the trestle
      const hp = place((kEnd + Math.round(14 / SPACING)) % N, W(kEnd) + 14);
      const hf = [];
      for (const sx of [-1, 1]) {
        hf.push([hdRBox(0.6, 14, 0.6, 0.05), plank2, [sx * 2.2, 7, 0], [1, 1, 1], [0, 0, sx * 0.12], 0, LOOK_SURF.wood]);
        hf.push([hdRBox(0.5, 15, 0.5, 0.05), plank2, [sx * 2.0, 6.6, -4.5], [1, 1, 1], [-0.32, 0, sx * 0.1], 0, LOOK_SURF.wood]);
      }
      for (const y of [4, 8.5]) hf.push([hdRBox(5, 0.4, 0.4, 0.05), plank, [0, y, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]);
      const wheel = new T.TorusGeometry(1.6, 0.16, 6, 20); hf.push([wheel, 0x3b3430, [0, 14.2, 0], [1, 1, 1], [0, Math.PI / 2, 0], 0, LOOK_SURF.metal]);
      hf.push([new T.CylinderGeometry(0.12, 0.12, 4.6, 6), 0x3b3430, [0, 14.2, 0], [1, 1, 1], [0, 0, Math.PI / 2], 0, LOOK_SURF.metal]);
      hf.push([hdRBox(4.4, 1.2, 4.4, 0.1), plank, [0, 0.6, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]);
      const hm = new T.Mesh(lookGeo(hf), woodM2); hm.position.set(hp.x, hp.y - 0.2, hp.z); hm.rotation.y = hp.ry; hm.castShadow = true; root.add(hm);
      lampPts.push(hp.x, hp.y + 9, hp.z);
      // rails from the headframe to the shack, two ore carts heaped with glowing ore, crates, barrels, lantern posts
      const cart = lookGeo([
        [hdRBox(2.4, 1.2, 1.5, 0.08), 0x3a2e26, [0, 1.0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.metal],
        ...[[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]].map(([x, z]) => [new T.CylinderGeometry(0.32, 0.32, 0.16, 10), 0x1e1a18, [x, 0.34, z * 1.18], [1, 1, 1], [Math.PI / 2, 0, 0], 0, LOOK_SURF.metal]),
        [hdRock(2.1, 0.8, 1.3, 77, 1, 0.5), 0xff6a1f, [0, 1.45, 0], [1, 1, 1], [0, 0, 0], 0.7, LOOK_SURF.stone],
      ]);
      const carts = [], props = [], crate = lookGeo([[hdRBox(1.1, 1.1, 1.1, 0.06), plank, [0, 0.55, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]]);
      const barrel = lookGeo([[hdLathe([[0.42, 0], [0.5, 0.45], [0.42, 0.95]], 12), 0x4d3520, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood]]);
      const barrels = [], posts = [];
      const rail = [], dx = hp.x - sp.x, dz = hp.z - sp.z, rl = Math.hypot(dx, dz), ux = dx / rl, uz = dz / rl, ry = Math.atan2(ux, uz);
      for (let d = 2; d < rl - 3; d += 1.2) { const x = sp.x + ux * d, z = sp.z + uz * d; rail.push([x, gy(x, z), z, ry, 1]); }
      const sleeper = lookGeo([[new T.BoxGeometry(2.0, 0.18, 0.35), 0x3a2a1c, [0, 0.09, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood], ...[-0.55, 0.55].map(x => [new T.BoxGeometry(0.12, 0.16, 1.25), 0x2b2522, [x, 0.25, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.metal])]);
      if (rl < 160) lookBatch(clutter, sleeper, ironM, rail, { cell: 400, shadow: false });
      for (const d of [rl * 0.3, rl * 0.62]) { const x = sp.x + ux * d, z = sp.z + uz * d; carts.push([x, gy(x, z) + 0.15, z, ry + Math.PI / 2, 1]); }
      lookBatch(root, cart, hd({ glowOn: 1 }), carts, { cell: 400 });
      for (let i = 0; i < 10; i++) { const a = rnd() * 6.283, r = 4 + rnd() * 5, x = sp.x + Math.cos(a) * r, z = sp.z + Math.sin(a) * r; if (ok(x, z, 2.5)) (i % 2 ? props : barrels).push([x, gy(x, z), z, rnd() * 6.28, 0.8 + rnd() * 0.4]); }
      lookBatch(clutter, crate, woodM2, props, { cell: 400 }); lookBatch(clutter, barrel, woodM2, barrels, { cell: 400 });
      // lantern posts along the road through the mine (beside it, never over it)
      const lpost = lookGeo([[hdRBox(0.3, 4, 0.3, 0.04), plank2, [0, 2, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood], [hdRBox(1.3, 0.25, 0.25, 0.04), plank2, [0.5, 3.9, 0], [1, 1, 1], [0, 0, 0], 0, LOOK_SURF.wood],
        [hdRBox(0.4, 0.55, 0.4, 0.06), 0xffc46b, [1.05, 3.5, 0], [1, 1, 1], [0, 0, 0], 1, LOOK_SURF.paint]]);
      for (let i = k0 - Math.round(30 / SPACING); i <= kEnd + Math.round(30 / SPACING); i += Math.round(12 / SPACING)) {
        const k = (i + N) % N, sg = out(k), lat = sg * (W(k) + (VOLC.rickety(k) ? 0.4 : 2.5)), p = trackPoint(k, lat, 0), y = VOLC.rickety(k) ? P[k].y - 0.3 : gy(p.x, p.z);
        posts.push([p.x, y, p.z, yaw(k) + (sg > 0 ? Math.PI : 0) + Math.PI / 2, 1]);
        const lx = p.x - NRM[k].x * sg * 1.05, lz = p.z - NRM[k].z * sg * 1.05; lampPts.push(lx, y + 3.5, lz);
      }
      lookBatch(root, lpost, hd({ glowOn: 1 }), posts, { cell: 400 });
    }
  }
  // ---- the eruption bridge: steel girders along both sides under the deck, and trusses down to the piers ----
  if (VOLC.bridge && VOLC.bridgeK) {
    const [b0, b1] = VOLC.bridgeK, b1u = b1 < b0 ? b1 + N : b1, parts = [];
    for (let i = b0; i < b1u; i += 2) {
      const k = i % N, w = W(k);
      for (const sg of [1, -1]) {
        const p = trackPoint(k, sg * (w - 0.6), -2.2), g = GRADE[k] || 0, len = SPACING * 2 * Math.sqrt(1 + g * g) + 0.1;
        parts.push([new T.BoxGeometry(0.5, 1.6, len), 0x2d2724, [p.x, p.y, p.z], [1, 1, 1], [-Math.atan(g), yaw(k), 0], 0, LOOK_SURF.metal]);
        if ((i - b0) % 6 === 0) { // a diagonal truss strut down from each girder
          const q = trackPoint(k, sg * (w - 0.6), -5.5);
          parts.push([new T.BoxGeometry(0.3, 6.5, 0.3), 0x2a2421, [q.x, q.y + 0.8, q.z], [1, 1, 1], [0.6, yaw(k), 0], 0, LOOK_SURF.metal]);
          parts.push([new T.BoxGeometry(0.3, 6.5, 0.3), 0x2a2421, [q.x, q.y + 0.8, q.z], [1, 1, 1], [-0.6, yaw(k), 0], 0, LOOK_SURF.metal]);
        }
      }
    }
    if (parts.length) { const m = new T.Mesh(lookGeo(parts), ironM); m.castShadow = true; VOLC.bridge.add(m); }
  }

  // ---- glowing points: fire baskets, lanterns ----
  if (fires.length) { L.fires = lookGlowPts(root, fires, 9, 0xff8a2a); L.fires.userData.size = 9; }
  if (lampPts.length) L.lamps = lookGlowPts(root, lampPts, 3.2, 0xffc46b);

  // ---- the burning bridges' fires: soft animated flame tongues (camera-facing), a glow on the planks under them ----
  // (the kit's flames were little solid cones; 28-volcano.js still moves, shows and flickers the same objects)
  if (VOLC.rickBridges) {
    const fg = vlFlameGeo(), fm = vlFlameMat(), glowM = new T.MeshBasicMaterial({ map: lookDotTex(), color: 0xff6a1f, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending });
    const glowG = new T.PlaneGeometry(4.5, 4.5); glowG.rotateX(-Math.PI / 2); glowG.translate(0, 0.08, 0);
    for (const br of VOLC.rickBridges) for (const ch of br.chunks) for (const f of ch.flames) {
      if (f.material && f.material.dispose && f.material !== fm) f.material.dispose();
      f.geometry = fg; f.material = fm; f.frustumCulled = false; f.renderOrder = 3;
      const gl = new T.Mesh(glowG, glowM); gl.renderOrder = 2; f.add(gl);
    }
  }
  // ---- the lava pools on the road: rounded, lumpy blobs with a soft glow round the edge, in the same box the
  // pool always filled (28-volcano.js still grows it by its scale, and its hit area is worked out in code)
  if (VOLC.spills) {
    const blobGeo = seed => {
      const r = lookRand('pool' + seed), n = 40, ph = [r() * 6, r() * 6, r() * 6], pos = [0, 0.5, 0], idx = [];
      const rad = a => 0.5 * (0.9 + 0.06 * Math.sin(a * 3 + ph[0]) + 0.05 * Math.sin(a * 5 + ph[1]) + 0.03 * Math.sin(a * 9 + ph[2]));
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, R = rad(a), c = Math.cos(a), sn = Math.sin(a);
        pos.push(c * R * 0.72, 0.45, sn * R * 0.72, c * R, -0.1, sn * R, c * R * 1.04, -0.5, sn * R * 1.04); }
      for (let i = 0; i < n; i++) { const a = 1 + i * 3, b = 1 + ((i + 1) % n) * 3;
        idx.push(0, b, a); for (let l = 0; l < 2; l++) idx.push(a + l, b + l, a + l + 1, b + l, b + l + 1, a + l + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const geos = [0, 1, 2].map(blobGeo);
    const haloM = new T.MeshBasicMaterial({ map: lookDotTex(), color: 0xff5a14, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending });
    const haloG = new T.PlaneGeometry(1.35, 1.35); haloG.rotateX(-Math.PI / 2); haloG.translate(0, -0.45, 0);
    VOLC.spills.forEach((sp, i) => { const pool = sp.g.children[0]; if (!pool) return; pool.geometry = geos[i % 3]; const h = new T.Mesh(haloG, haloM); h.renderOrder = 2; pool.add(h); });
  }
  // ---- the lava spills down the summit cone and the rim: one smooth ribbon down the slope instead of a row of slabs ----
  if (VOLC.spills) {
    const sm = vlLava(new T.MeshStandardMaterial({ color: 0xff5a14, emissive: 0xff3d00, emissiveIntensity: 2, roughness: 0.5, side: T.DoubleSide }), 1);
    for (const sp of VOLC.spills) {
      const segs = sp.g.children.slice(1); if (segs.length < 2) continue;
      const a = segs[0].position, b = segs[segs.length - 1].position, dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) + 4;
      const ux = dx / (len - 4 || 1), uz = dz / (len - 4 || 1), sx = a.x - ux * 2, sz = a.z - uz * 2, n = Math.max(6, Math.round(len / 1.2));
      const pos = [], uv = [], idx = [], r2 = lookRand('spill' + sp.k);
      let wob = 0;
      for (let i = 0; i <= n; i++) {
        const t = i / n, w = 1.3 + 1.3 * t + 0.4 * Math.sin(t * 7 + sp.k); wob += (r2() - 0.5) * 0.5; wob *= 0.9;
        const cx = sx + ux * len * t - uz * wob, cz = sz + uz * len * t + ux * wob;
        for (const sd of [-1, 1]) { const x = cx - uz * sd * w, z = cz + ux * sd * w; pos.push(x, gy(x, z) + 0.18, z); uv.push((sd + 1) / 2, t * len / 12); }
        if (i < n) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      for (const o of segs) sp.g.remove(o);
      sp.g.add(new T.Mesh(g, sm));
    }
  }

  // ---- light: a low, warm evening sun, hazy fill ----
  curTrack.light = { sun: 0xffb27a, hemi: 0xaea4bd, ground: 0x4a3026, fancy: { sunI: TUNING.volcanoLook.sunI, hemiI: TUNING.volcanoLook.hemiI, exposure: TUNING.volcanoLook.exposure }, simple: { sunI: 1.3, hemiI: 1.3 } };

  // ---- merge the kit's hundreds of small static boxes (decks, stilts, posts) per area ----
  const saved = vlookMerge(trackGroup, 120);
  if (window.__vlookDebug) console.log('volcano look: merged away', saved, 'draws');
  L.built = true;
}
window.__vlook = VLOOK;
window.__vlookDev = { get VOLC() { return VOLC; }, setDamage: (b, d) => volcanoSetDamage(b, d) }; // (screenshot tools: show the bridges burnt, the spills out)
