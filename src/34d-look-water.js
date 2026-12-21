// ---------- still water: ponds, brooks and rivers (12-21 polish pass) ----------
// Dunes' oasis, the forest's lake and brook, and Thistlebridge's river were one flat blue each. lookWater(m, o)
// patches a MeshStandardMaterial: shallow and clear at the edge, darker in the middle, small moving ripples, the
// colour of the haze reflected at a low angle, sun glints, and a broken line of foam along the bank.
// The mesh needs uv: distance from the middle of the uv square = distance from the bank (a CircleGeometry has that
// already; a ribbon wants u = 0..1 across and v = 0.5). The material's colour and opacity still work (seasons, ice).
//   o: { deep, shallow (how much darker / lighter than the colour), flow [x, z] metres a second, foam, scale }
TUNING.lookWater = { on: 1, ripple: 1, reflect: 0.75 };
TUNING_RANGES.lookWater = { on: [0, 1, 1, 'Ponds and brooks: moving water (next build)'], ripple: [0, 3, 0.05, 'Ponds and brooks: ripple strength'], reflect: [0, 1, 0.05, 'Ponds and brooks: sky reflection'] };
const LOOK_WATER_T = { get value() { return (performance.now() / 1000) % 3600; } };
function lookWater(m, o = {}) {
  if (!m || !TUNING.lookWater.on || settings.gfx === 'low' || m.userData.lkWater) return m;
  m.userData.lkWater = 1; m.userData.keep = true; m.roughness = 0.16; m.metalness = 0;
  const flow = o.flow || [0.25, 0.12];
  const U = { wT: LOOK_WATER_T, wFlow: { value: new T.Vector2(flow[0], flow[1]) }, wDeep: { value: o.deep ?? 0.32 }, wShal: { value: o.shallow ?? 1.0 }, wFoam: { value: o.foam ?? 0.6 }, wScale: { value: o.scale ?? 1 },
    wSky: { value: scene.fog ? scene.fog.color : new T.Color(0xbfdcf0) }, wRip: { get value() { return TUNING.lookWater.ripple; } }, wRef: { get value() { return TUNING.lookWater.reflect; } } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wUV; varying vec3 wP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nwUV = uv; wP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 wUV; varying vec3 wP; uniform vec2 wFlow; uniform vec3 wSky; uniform float wT, wDeep, wShal, wFoam, wScale, wRip, wRef;
      float wH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float wN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wH(i), wH(i + vec2(1, 0)), f.x), mix(wH(i + vec2(0, 1)), wH(i + vec2(1, 1)), f.x), f.y); }
      float wWave(vec2 p) { return wN(p * 0.55 + wT * vec2(0.22, 0.31)) + 0.5 * wN(p * 1.3 - wT * vec2(0.45, 0.2)) + 0.25 * wN(p * 3.1 + wT * vec2(0.3, -0.8)); }
      float wFres;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 p = wP.xz * wScale - wFlow * wT; float edge = 1.0 - 2.0 * length(wUV - 0.5);       // 0 at the bank, 1 in the middle
        float e = edge + (wN(wP.xz * 0.35) - 0.5) * 0.06, deep = smoothstep(0.02, 0.42, e);
        vec3 c = diffuseColor.rgb, sh = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.0, 1.02, 0.86), 0.45) * wShal;
        c = mix(sh, c * wDeep, deep) * (0.86 + 0.28 * wN(p * 0.12));
        float lace = smoothstep(0.52, 0.7, wN(p * 1.6 + 3.0) * 0.6 + wN(p * 4.0 - wT * 0.3) * 0.4);
        float foam = (1.0 - smoothstep(0.0, 0.075, e + (wN(p * 0.9) - 0.5) * 0.05 + 0.012 * sin(wT * 1.1 + wN(wP.xz * 0.1) * 9.0))) * lace;
        c = mix(c, vec3(0.86, 0.92, 0.92), clamp(foam * wFoam, 0.0, 1.0));
        diffuseColor.rgb = c; diffuseColor.a = mix(diffuseColor.a * 0.72, min(1.0, diffuseColor.a * 1.1), deep);
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 p = wP.xz * wScale - wFlow * wT; float dist = length(vViewPosition), k = 0.16 * wRip * (1.0 - smoothstep(40.0, 320.0, dist) * 0.8), h = 0.18;
        float a = wWave(p), dx = (wWave(p + vec2(h, 0.0)) - a) / h, dz = (wWave(p + vec2(0.0, h)) - a) / h;
        vec3 wn = normalize(vec3(-dx * k, 1.0, -dz * k)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        wFres = 0.03 + 0.97 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
      }`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, wSky, clamp(wFres * wRef, 0.0, 0.85));
      diffuseColor.a = max(diffuseColor.a, wFres * 0.9);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'lkWater'; m.needsUpdate = true;
  return m;
}
