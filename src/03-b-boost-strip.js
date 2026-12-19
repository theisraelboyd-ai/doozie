// ---------- Boost strips (Quentin 12-19): "Any and all boost areas in all levels need to be track-wide and
// follow the angle or pitch/direction of the course ... nice wide and pulsing boost strips is what we want".
// boostStrip() lays one ribbon across the full width of a road, bending with every sample of it (so it turns
// and climbs with the road), painted with chevrons that point forwards and a wave of light that runs forwards
// along them. Used by every track's boost pads (Sunfall Dunes, Starport Loop, Thistlebridge).
// The material is a MeshBasicMaterial patched in its fragment shader, so other shader hooks (Starport's
// world bend) still apply to it.
const BOOST_STRIP = { t: { value: 0 } };
TUNING.boostStrip = {
  period: 4.5,    // metres from one chevron to the next
  sweep: 0.55,    // how far back the chevron's arms sweep (metres back per metre out from the middle)
  speed: 9,       // how fast the wave of light runs forwards
  glow: 1,        // overall brightness
};
TUNING_RANGES.boostStrip = {
  period: [1.5, 10, 0.1, 'Boost strips: chevron spacing (m)'], sweep: [0, 1.5, 0.05, 'Boost strips: chevron sweep'],
  speed: [0, 30, 0.5, 'Boost strips: pulse speed'], glow: [0.2, 2, 0.05, 'Boost strips: brightness'],
};
const BOOST_FS = `
uniform float uBsT, uBsPeriod, uBsSweep, uBsSpeed, uBsGlow;
uniform vec3 uBsCol, uBsHot;
varying vec3 vBs;`;
const BOOST_FS_MAIN = `
{
  float hw = vBs.z, x = abs(vBs.x) / max(hw, 0.01), along = vBs.y;
  float s = along + abs(vBs.x) * uBsSweep * 2.0;               // constant s = one chevron, its tip forwards in the middle
  float f = fract(s / uBsPeriod);
  float chev = smoothstep(0.0, 0.06, f) * (1.0 - smoothstep(0.38, 0.46, f));
  float wave = 0.5 + 0.5 * sin(s / uBsPeriod * 1.3 - uBsT * uBsSpeed);
  wave = wave * wave;
  float edge = smoothstep(0.86, 0.95, x) * (1.0 - smoothstep(0.98, 1.0, x));
  float body = 0.10 + 0.06 * wave;                              // a faint glow across the whole strip
  float a = (body + chev * (0.35 + 0.65 * wave) + edge * (0.45 + 0.4 * wave)) * uBsGlow;
  a *= smoothstep(0.0, 2.0, along) * smoothstep(0.0, 2.0, vBsLen - along);
  vec3 c = mix(uBsCol, uBsHot, chev * wave);
  gl_FragColor = vec4(c * a, a);
}`;
const boostStripMats = new Map();
function boostStripMat(color) {
  const key = color == null ? 0xffb030 : color;
  if (boostStripMats.has(key)) return boostStripMats.get(key);
  const col = { value: new T.Color(key) }, hot = { value: new T.Color(key).lerp(new T.Color(0xffffff), 0.4) };
  const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.userData.keep = true;
  m.onBeforeCompile = sh => {
    const B = TUNING.boostStrip;
    sh.uniforms.uBsT = BOOST_STRIP.t; sh.uniforms.uBsCol = col; sh.uniforms.uBsHot = hot;
    sh.uniforms.uBsPeriod = { get value() { return B.period; } }; sh.uniforms.uBsSweep = { get value() { return B.sweep; } };
    sh.uniforms.uBsSpeed = { get value() { return B.speed; } }; sh.uniforms.uBsGlow = { get value() { return B.glow; } };
    sh.vertexShader = 'attribute vec3 bs;\nattribute float bsLen;\nvarying vec3 vBs;\nvarying float vBsLen;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBs = bs; vBsLen = bsLen;');
    sh.fragmentShader = BOOST_FS + '\nvarying float vBsLen;\n' + sh.fragmentShader.replace(/}\s*$/, BOOST_FS_MAIN + '\n}');
  };
  m.customProgramCacheKey = () => 'boostStrip';
  boostStripMats.set(key, m);
  return m;
}
// boostStrip({ k0, n, lat, half, lift, color, point }): a strip from sample k0 for n samples forwards,
// centred lat metres left of the centre line, half metres either side. point(k, lat) gives the road surface
// at sample k (default: trackPoint, the road's own height; pass one for a raised or moved road). Returns the
// mesh: add it to the track yourself (addTo).
function boostStrip({ k0, n, lat = 0, half = ROAD_W, lift = 0.1, color, point }) {
  const pts = [], bs = [], len = [], idx = [], at = point || ((k, l) => trackPoint(k, l, 0));
  const steps = Math.max(2, n), total = steps * SPACING;
  for (let i = 0; i <= steps; i++) {
    const k = ((k0 + i) % N + N) % N, la = typeof lat === 'function' ? lat(k) : lat, h = typeof half === 'function' ? half(k) : half;
    for (const sd of [-1, 1]) { const p = at(k, la + sd * h); pts.push(p.x, p.y + lift, p.z); bs.push(sd * h, i * SPACING, h); len.push(total); }
    if (i) { const v = i * 2; idx.push(v - 2, v - 1, v, v - 1, v + 1, v); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('bs', new T.Float32BufferAttribute(bs, 3)); g.setAttribute('bsLen', new T.Float32BufferAttribute(len, 1));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new T.Mesh(g, boostStripMat(color)); m.renderOrder = 3; m.frustumCulled = false; m.userData.dynamic = true;
  m.onBeforeRender = () => { BOOST_STRIP.t.value = performance.now() / 1000; };
  return m;
}
