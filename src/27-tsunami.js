// ---------- Tsunami Beach: the wave ----------
// Once per match, at a random moment nobody can count down to, the wave comes. Fair clues first,
// then the bait, then the hit. Times are seconds relative to the moment the wave front reaches the
// TV's hard-cut camera on the bay beach ("rel": -22 means 22 s before, 0 the hit):
//   clues  (rel -clueLead): every seagull takes off at once and heads inland, the ice-cream tune sags
//   drain  (rel -drainLead): the sea pulls out of the bay over drainTime seconds, boats sit down on
//          the sand and the seabed becomes a shortcut straight across the bay (a trap)
//   wave   the wall of water is out at sea, rolling in. Chopper riders, high up, see it first
//   cut    (rel -cutLead): silence, and the TV cuts hard to a low shot from the sand looking out at
//          the wave (a cut used nowhere else in the game). It cuts back cutAfter seconds after the hit
//   hit    as the front passes each car: on the seabed you're swept away, on the low beach road you're
//          shoved and spun, up on the cliffs you're safe. Pads rumble, the sound comes back as a roar
//   after  the flood drains back out; the track counts as wrecked (wrecked layouts come next)
// The host runs it; online viewers and chopper riders get the timing through the snapshot events.
TUNING.tsunami = {
  windowFrom: 45,  // earliest the wave can hit, seconds of racing into a match
  windowTo: 130,   // latest
  clueLead: 22,    // gulls take off and the tune sags this long before the hit
  drainLead: 15,   // the sea starts pulling out
  drainTime: 5,    // how long the sea takes to drain from the bay
  hardCut: 0,      // 1 = silence and a hard cut to a low shot from the sand as it hits. Quentin (B26): off, the wave just hits in the normal view
  cutLead: 1.7,    // the silent hard cut starts this long before the wave reaches the camera
  cutAfter: 0.6,   // ...and cuts back this long after
  speed: 30,       // how fast the wave rolls in, m/s (Quentin, B22: a more gradual approach)
  height: 22,      // wave height above the drained sea, metres (the crest towers ~12 m over the beach road)
  shove: 15,       // how hard the wave throws cars on the low road, m/s
  safeHeight: 6,   // road higher than this (the cliffs) is safe
  floodY: 0.35,    // after the wave the low beach road stays under this much water for the rest of the match
  floodTop: 0.72,  // top speed in the flood (x normal)
  hitSpin: 0.4,    // how much the wave spins a car it hits on the road (was 0.7: cars spun out; 0.25 until 12-21: "spinning around just as the wave hits")
  hitLead: 9,      // the hit lands this far ahead of the wave's foot (m): when the curl comes down on the car
  floodGrip: 0.75, // tyre grip in the flood (x normal): a little slidey (0.4 spun cars out: Quentin 12-18 18:50)
  seabedTop: 1.1,  // top speed on the open seabed (x normal road top speed): hard wet sand, the shortcut has to pay
  devRepeat: 30,   // dev builds only (Quentin tests on his phone, no keyboard): the wave comes 20-40 s into a match and again this long after each wreck; 0 = off
  holdMax: 70,     // longest the clues wait for the pack to come down to the beach, seconds
  debrisMass: 0.6, // how much a loose beach hut resists being barged (0 = paper, 1 = a car)
};
TUNING_RANGES.tsunami = {
  windowFrom: [5, 300, 1, 'Wave: earliest hit (s into a match)'], windowTo: [5, 400, 1, 'Wave: latest hit (s into a match)'],
  clueLead: [5, 40, 0.5, 'Wave: clues this long before'], drainLead: [3, 30, 0.5, 'Wave: sea pulls out this long before'],
  drainTime: [1, 15, 0.5, 'Wave: seconds to drain the bay'], cutLead: [0.5, 4, 0.1, 'Wave: hard cut lead (s)'],
  cutAfter: [0, 3, 0.1, 'Wave: cut back after the hit (s)'], hardCut: [0, 1, 1, 'Wave: silent hard cut (1 = on)'], speed: [15, 90, 1, 'Wave: speed (m/s)'],
  height: [6, 30, 0.5, 'Wave: height'], seabedTop: [0.6, 1.4, 0.01, 'Seabed: top speed (x normal)'], devRepeat: [0, 120, 5, 'Wave: dev builds repeat after (s, 0 = once)'], floodY: [0.05, 1, 0.05, 'Flood: water depth on the beach road'],
  floodTop: [0.3, 1, 0.01, 'Flood: top speed (x normal)'], floodGrip: [0.1, 1, 0.01, 'Flood: grip (x normal)'], hitSpin: [0, 1, 0.05, 'Wave: spin when it hits you'], hitLead: [0, 20, 0.5, 'Wave: hits this far ahead of its foot (m)'], debrisMass: [0.1, 2, 0.05, 'Flood: hut debris weight'], shove: [0, 40, 1, 'Wave: shove on the road'], safeHeight: [2, 20, 0.5, 'Wave: safe road height'],
};
const tsu = {
  on: false, mt: 0, at: 0, rel: -1e9, round: 0, wrecked: false, cut: false, clued: false, told: false, roared: false,
  hit: new Set(), greedy: new Set(), wreck: null, layout: 0, features: [], debris: [], wave: null, foam: null, origin: new T.Vector3(), dir: new T.Vector3(), camPos: new T.Vector3(), camLook: new T.Vector3(),
  bayFrom: 0, bayTo: 0, syncT: 0, masterWas: 1.6,
};
const TSU_OUT = -9.5; // sea level with the bay drained

// ----- the wave mesh -----
// (Quentin 12-19: the old wave was "a PS1-style block"; he wants water that actually washes over the cars.)
// A sheet of water that follows the ground: out at sea it is a tall swell, nearer the shore it curls into a
// plunging breaker with a hollow face, a foaming lip and spray blowing off the crest, and when it reaches the
// land it squeezes down between the ground and its crest, so the beach, the road and the cars on it disappear
// under a churning surge a few metres deep that thins out behind (the flood then takes over). Nothing here
// changes when or how a car is hit: the base of the wave (profile u = 0) is still the front the hits use.
// The mesh keeps the old transform (position = base of the front, rotation.y = the way it travels, scale.x =
// width, scale.y = height) so the wave clock below is unchanged; the shader reads them and draws in world space.
const TSU_PROFILE = {
  // [u, v]: u along the way it travels in units of the wave's full height (negative = behind the front), v = height
  swell: [[-30, 0], [-12, 0.02], [-6, 0.07], [-3, 0.18], [-1.6, 0.38], [-0.9, 0.62], [-0.45, 0.84], [-0.12, 0.97], [0.12, 1.0], [0.34, 0.93],
    [0.52, 0.78], [0.66, 0.6], [0.78, 0.42], [0.88, 0.26], [0.96, 0.12], [1.0, 0.0]],
  plunge: [[-30, 0], [-12, 0.015], [-6, 0.04], [-3, 0.1], [-1.6, 0.2], [-0.8, 0.45], [-0.35, 0.82], [-0.05, 0.97], [0.2, 1.02], [0.42, 0.98],
    [0.58, 0.86], [0.64, 0.7], [0.56, 0.6], [0.42, 0.62], [0.3, 0.56], [0.2, 0.42], [0.1, 0.24], [0.03, 0.09], [0, 0]],
};
function tsuResample(pts, n) {
  // even steps along the curve, with the long flat back counted at an eighth of its length (rows bunch at the crest)
  const w = u => (u < -1.5 ? 0.12 : 1), acc = [0];
  for (let i = 1; i < pts.length; i++) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; acc.push(acc[i - 1] + Math.hypot((u1 - u0) * w((u0 + u1) / 2), v1 - v0)); }
  const L = acc[acc.length - 1], out = [];
  for (let r = 0; r < n; r++) {
    const s = r / (n - 1) * L; let i = 1; while (i < acc.length - 1 && acc[i] < s) i++;
    const f = (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]), [u0, v0] = pts[i - 1], [u1, v1] = pts[i];
    out.push([u0 + (u1 - u0) * f, v0 + (v1 - v0) * f]);
  }
  // a little smoothing so the curve has no corners
  for (let it = 0; it < 2; it++) for (let r = 1; r < n - 1; r++) for (let c = 0; c < 2; c++) out[r][c] = (out[r - 1][c] + out[r][c] * 2 + out[r + 1][c]) / 4;
  return out;
}
const TSU_GLSL = `
uniform vec3 uOrigin; uniform vec2 uDir; uniform float uW, uH, uLen, uCurl, uTime;
uniform sampler2D uHgt; uniform vec4 uBox; uniform vec2 uSize;
float tsuGround(vec2 xz) {
  vec2 guv = ((xz - uBox.xy) * uBox.z + 0.5) / uSize;
  if (guv.x < 0.0 || guv.y < 0.0 || guv.x > 1.0 || guv.y > 1.0) return -40.0;
  return texture2D(uHgt, guv).r;
}
// a point on the wave: x across (-0.5..0.5), u along, v up (profile units); dep = water depth over the ground there
vec3 tsuPos(float x, float u, float v, out float dep) {
  float X = x * uW;
  float bump = 1.0 + 0.13 * sin(X * 0.0154 + uTime * 0.35) + 0.07 * sin(X * 0.047 + 1.3 - uTime * 0.5) + 0.04 * sin(X * 0.113 + 0.4 + uTime * 0.9);
  float lift = smoothstep(0.0, 0.4, v);
  float vv = v * (1.0 + (bump - 1.0) * lift);
  float um = u * uLen + (u > -2.0 ? (bump - 1.0) * 14.0 * lift : 0.0);
  vec2 side = vec2(uDir.y, -uDir.x);
  vec2 xz = uOrigin.xz + uDir * um + side * X;
  float g = tsuGround(xz), base = uOrigin.y, crest = base + uH * 1.02;
  float gp = max(base, g), amp = crest - gp, k = smoothstep(0.0, 1.2, amp);
  // over the sea: the profile as it is; over land it is squeezed between the ground and its crest (a surge)
  float y = mix(gp - 2.0, gp + vv * max(amp, 0.0), k);
  dep = y - g;
  return vec3(xz.x, y, xz.y);
}`;
function tsunamiWaveMesh() {
  if (!BEACH.hgrid) return tsunamiWaveMeshOld();
  const ROWS = 120, COLS = 360, A = tsuResample(TSU_PROFILE.swell, ROWS), B = tsuResample(TSU_PROFILE.plunge, ROWS);
  const pos = [], pb = [], nbA = [], nbB = [], idx = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const x = c / COLS - 0.5, rp = Math.max(0, r - 1), rn = Math.min(ROWS - 1, r + 1);
    pos.push(x, A[r][1], A[r][0]); pb.push(B[r][0], B[r][1]);
    nbA.push(A[rp][0], A[rp][1], A[rn][0], A[rn][1]); nbB.push(B[rp][0], B[rp][1], B[rn][0], B[rn][1]);
    if (r < ROWS - 1 && c < COLS) { const j = r * (COLS + 1) + c; idx.push(j, j + COLS + 1, j + 1, j + 1, j + COLS + 1, j + COLS + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(pb, 2));
  g.setAttribute('aNbA', new T.Float32BufferAttribute(nbA, 4)); g.setAttribute('aNbB', new T.Float32BufferAttribute(nbB, 4));
  g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx);
  // the ground heights (half floats: the cliffs are far above anything 8 bits could hold), shared with the spray
  const H = BEACH.hgrid, W = H.nx + 1, Hh = H.nz + 1, half = new Uint16Array(W * Hh);
  for (let i = 0; i < W * Hh; i++) half[i] = T.DataUtils.toHalfFloat(H.hs[i]);
  const tex = new T.DataTexture(half, W, Hh, T.RedFormat, T.HalfFloatType); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  const U = {
    uOrigin: { value: new T.Vector3() }, uDir: { value: new T.Vector2(0, 1) }, uW: { value: 2400 }, uH: { value: 22 }, uLen: { value: TUNING.tsunami.height },
    uCurl: { value: 0 }, uTime: { value: 0 }, uHgt: { value: tex }, uBox: { value: new T.Vector4(H.x0, H.z0, 1 / H.G, 0) }, uSize: { value: new T.Vector2(W, Hh) },
  };
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, transparent: true, side: T.DoubleSide, envMapIntensity: 1.2 });
  m.userData.keep = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
${TSU_GLSL}
attribute vec2 aB; attribute vec4 aNbA, aNbB; varying vec3 vWP; varying float vV, vU, vDep;`)
      .replace('#include <beginnormal_vertex>', `
float tsDx = 1.0 / 360.0, d0, d1;
float tsU = mix(position.z, aB.x, uCurl), tsV = mix(position.y, aB.y, uCurl);
vec4 tsNb = mix(aNbA, aNbB, uCurl);
vec3 tsP = tsuPos(position.x, tsU, tsV, d0);
vec3 tsA = tsuPos(position.x, tsNb.z, tsNb.w, d1) - tsuPos(position.x, tsNb.x, tsNb.y, d1);
vec3 tsC = tsuPos(position.x + tsDx, tsU, tsV, d1) - tsuPos(position.x - tsDx, tsU, tsV, d1);
vec3 objectNormal = normalize(cross(tsA, tsC) + vec3(0.0, 1e-5, 0.0));
vWP = tsP; vV = tsV; vU = tsU; vDep = d0;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = tsP;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTime, uCurl; varying vec3 vWP; varying float vV, vU, vDep; float tsFoam, tsLace;
float tsH(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); } // (no sin: stable on every GPU)
float tsN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tsH(i), tsH(i + vec2(1, 0)), f.x), mix(tsH(i + vec2(0, 1)), tsH(i + vec2(1, 1)), f.x), f.y); }
const mat2 tsR = mat2(0.8, -0.6, 0.6, 0.8); // each octave turned, so the foam doesn't line up in squares
float tsF(vec2 p) { return tsN(p) * 0.55 + tsN(tsR * p * 2.07 + 3.1) * 0.3 + tsN(tsR * tsR * p * 4.3 - 1.7) * 0.15; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 q = vWP.xz + vec2(0.0, vWP.y * 0.7);
  float n1 = tsF(q * 0.06 + vec2(uTime * 0.4, -uTime * 0.25)), lace = tsF(q * 0.42 + vec2(uTime * 0.9, uTime * 1.3)) * 0.65 + tsN(tsR * q * 1.9 - uTime * 2.0) * 0.35;
  float crestF = smoothstep(0.87, 0.99, vV) * smoothstep(-0.7, -0.1, vU) * (0.3 + 0.7 * uCurl);                 // the crest, whitening as it breaks
  float lipF = smoothstep(0.3, 0.5, vU) * smoothstep(0.5, 0.72, vV) * uCurl;                                     // the curling lip
  float streak = smoothstep(0.5, 0.9, tsN(vec2((vWP.x + vWP.z) * 0.35, vWP.y * 0.08 - uTime * 0.9))) * smoothstep(0.25, 0.85, vV) * step(0.0, vU) * uCurl; // foam running down the face
  float toe = (1.0 - smoothstep(0.0, 1.4, vDep)) * smoothstep(-2.5, 0.0, vU);                                     // churning where it meets the beach
  float back = (0.45 + 0.55 * n1) * (1.0 - smoothstep(0.0, 6.0, -vU)) * step(vU, 0.0);                           // the surge behind it
  float f = max(max(crestF, lipF * 0.9), max(streak * 0.75, max(toe, back * 0.5 * smoothstep(0.35, 0.75, n1))));  // (behind: streaks of foam, not a white blanket over the cars)
  tsFoam = smoothstep(0.28, 0.66, f * lace * 1.35) * 0.95;
  tsLace = lace;
  vec3 deep = vec3(0.02, 0.2, 0.26), mid = vec3(0.06, 0.5, 0.56), thin = vec3(0.32, 0.9, 0.82);
  vec3 body = mix(deep, mid, smoothstep(0.08, 0.7, vV));
  body = mix(body, thin, smoothstep(0.42, 0.9, vV) * step(0.0, vU) * 0.85);                                     // sunlight through the thin face under the lip
  body = mix(body, vec3(0.22, 0.5, 0.46), smoothstep(0.0, -1.0, vU) * (1.0 - smoothstep(0.0, 0.6, vV)) * 0.8);  // churned, sandy water in the surge
  body = mix(body, vec3(0.75, 0.88, 0.9), f * 0.35);                                                            // milky where it is all bubbles
  diffuseColor.rgb = mix(body, vec3(0.95, 0.98, 1.0), tsFoam);
  float a = mix(0.6, 0.97, smoothstep(0.3, 2.8, vDep));
  if (vU < -0.3) a = min(max(a, 0.55), 0.72); // (you can still make out your car under the surge)
  diffuseColor.a = max(a, tsFoam) * smoothstep(3.0, 12.0, length(vViewPosition)); // fades right at the lens, so a camera inside the surge still sees the cars
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.1, 0.85, tsFoam);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float bh = tsLace * 0.7 + tsFoam * 0.6, k = (1.0 - smoothstep(30.0, 160.0, length(vViewPosition))) * 0.12;
  vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dhx = dFdx(bh), dhy = dFdy(bh);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2) * k); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (tsFoam * 0.45 + smoothstep(0.35, 0.9, vV) * step(0.0, vU) * (1.0 - tsFoam) * 0.55);');
  };
  m.customProgramCacheKey = () => 'tsuwave2';
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false; mesh.userData.dynamic = true; mesh.visible = false; mesh.renderOrder = 2;
  const upd = () => {
    U.uOrigin.value.copy(mesh.position); U.uDir.value.set(tsu.dir.x, tsu.dir.z); U.uW.value = mesh.scale.x; U.uH.value = mesh.scale.y;
    const front = tsuFront(tsu.rel); U.uCurl.value = smooth01((front + 150) / 120); U.uTime.value = performance.now() / 1000 % 1000;
  };
  mesh.onBeforeRender = () => { upd(); mesh.matrixWorld.identity(); mesh.modelViewMatrix.copy(camera.matrixWorldInverse); mesh.normalMatrix.getNormalMatrix(mesh.modelViewMatrix); };
  // spray blowing back off the crest as it breaks: a soft curtain over the whole width
  const sp = [], si = [], SC = 240, SR = 6;
  for (let r = 0; r < SR; r++) for (let c = 0; c <= SC; c++) { sp.push(c / SC - 0.5, r / (SR - 1), 0); if (r < SR - 1 && c < SC) { const j = r * (SC + 1) + c; si.push(j, j + SC + 1, j + 1, j + 1, j + SC + 1, j + SC + 2); } }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setIndex(si);
  const sm = new T.ShaderMaterial({
    uniforms: Object.assign({ uFog: { value: new T.Color() } }, U), transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `${TSU_GLSL}
varying float vS, vX, vA; varying vec3 vWP;
void main() { float d; float u = mix(0.1, 0.32, uCurl), v = mix(0.98, 1.0, uCurl);
  vec3 p = tsuPos(position.x, u - position.y * 0.5, v, d);
  float amp = p.y - tsuGround(p.xz);
  p.y += position.y * (4.0 + uH * 0.45) * uCurl; vS = position.y; vX = position.x * uW; vA = smoothstep(0.5, 3.0, amp); vWP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime, uCurl; varying float vS, vX, vA; varying vec3 vWP;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { float t = n(vec2(vX * 0.08, vS * 3.0 - uTime * 1.6)) * 0.6 + n(vec2(vX * 0.3, vS * 7.0 - uTime * 3.1)) * 0.4;
  float a = smoothstep(0.35, 0.8, t) * (1.0 - vS) * smoothstep(0.0, 0.15, vS) * uCurl * vA * 0.75;
  a *= smoothstep(4.0, 22.0, distance(vWP, cameraPosition)); // thins out right at the lens
  gl_FragColor = vec4(vec3(1.0), a); }`,
  });
  const spray = new T.Mesh(sg, sm); spray.frustumCulled = false; spray.renderOrder = 3; spray.userData.dynamic = true;
  spray.onBeforeRender = () => { upd(); spray.matrixWorld.identity(); spray.modelViewMatrix.copy(camera.matrixWorldInverse); };
  mesh.add(spray); // (shown and hidden with the wave)
  return mesh;
}
// the old wave (if the ground grid is missing): a curling wall, extruded along its width
// ----- the wave mesh: a curling wall, extruded along its width -----
function tsunamiWaveMeshOld() {
  const s = new T.Shape(), H = 1; // unit height; scaled by TUNING.tsunami.height
  // profile: u = metres behind the front (negative = behind), v = height. The lip curls forward.
  const pts = [[-700, 0], [-700, 0.06], [-90, 0.1], [-45, 0.2], [-20, 0.45], [-9, 0.72], [-4, 0.9], [-1, 1.0], [2, 1.02], [4.5, 0.95], [5.5, 0.82], [4.2, 0.74], [2.6, 0.7], [1.2, 0.5], [0.4, 0.25], [0, 0]];
  s.moveTo(pts[0][0], pts[0][1] * H);
  for (const [u, v] of pts.slice(1)) s.lineTo(u, v * H);
  const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, steps: 160 });
  g.translate(0, 0, -0.5);
  g.rotateY(-Math.PI / 2); // shape u (forward) -> world +z, extrusion -> world x (unit width, scaled up)
  // along its width the wave is uneven: the crest rises and falls and the face bulges forward in places
  const pos = g.attributes.position, uv = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), v = pos.getY(i), u = pos.getZ(i);
    const bump = 1 + 0.16 * Math.sin(x * 37) + 0.09 * Math.sin(x * 113 + 1.3) + 0.05 * Math.sin(x * 271 + 0.4);
    const lift = smooth01(v * 2.5); // the base stays on the water
    pos.setY(i, v * (1 + (bump - 1) * lift));
    if (u > -50) pos.setZ(i, u + (bump - 1) * 9 * lift);
    // texture row: 0 = deep water at the base, 1 = white foam (the crest and the curling lip)
    uv.push(0.5, u > 1.5 && v > 0.6 ? 0.97 : Math.min(0.99, v));
  }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const tex = (draw) => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const c = cv.getContext('2d'); draw(c); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; };
  const map = tex(c => { const gr = c.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, '#04384a'); gr.addColorStop(0.55, '#0c7f9a'); gr.addColorStop(0.8, '#36c3d6'); gr.addColorStop(0.88, '#bff3f7'); gr.addColorStop(0.92, '#ffffff'); gr.addColorStop(1, '#ffffff'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128); });
  const glow = tex(c => { const gr = c.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, '#000000'); gr.addColorStop(0.8, '#0a2a33'); gr.addColorStop(0.9, '#cfeff3'); gr.addColorStop(1, '#ffffff'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128); });
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.05, flatShading: true, side: T.DoubleSide }));
  m.castShadow = true; m.userData.dynamic = true; m.visible = false;
  return m;
}

// set up for the current track (called when a Tsunami Beach match starts)
function tsunamiReset() {
  const C = TUNING.tsunami;
  tsu.on = !!(curTrack && curTrack.theme === 'beach' && typeof BEACH !== 'undefined' && BEACH.water);
  tsu.mt = 0; tsu.rel = -1e9; tsu.wrecked = false; tsu.cut = false; tsu.clued = false; tsu.told = false; tsu.roared = false; tsu.drained = false;
  tsu.hit.clear(); tsu.greedy.clear(); tsu.greedyPicked = false;
  const dev = IS_DEV && C.devRepeat > 0;
  const lo = dev ? 20 : Math.min(C.windowFrom, C.windowTo), hi = dev ? 40 : Math.max(C.windowFrom, C.windowTo);
  tsu.at = URLQ.has('wave') ? (parseFloat(URLQ.get('wave')) || 30) : lo + Math.random() * (hi - lo);
  if (!tsu.on) return;
  const def = curTrack, sec = name => (def.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
  // the hard-cut camera stands on the sand in the middle of the bay, looking out to sea
  const bay = sec('Round the bay'), bk = Math.round((bay.from + bay.to) / 2 * N) % N;
  const dtb = sec('Down to the beach'); tsu.trigFrom = dtb.from + (dtb.to - dtb.from) * 0.3; tsu.trigTo = dtb.from + (dtb.to - dtb.from) * 0.8; tsu.go = false; tsu.hold = 0;
  tsu.bk = bk; tsu.bayFrom = sec('Beach-hut alley').from; tsu.bayTo = sec('Harbour corner').to;
  tsu.dir.set(NRM[bk].x, 0, NRM[bk].z).normalize(); // the way the wave travels: inland
  const e = ROAD_W + SH[bk] + 9;
  tsu.origin.set(P[bk].x - tsu.dir.x * e, 0, P[bk].z - tsu.dir.z * e);
  tsu.camPos.set(tsu.origin.x, BEACH.groundH(tsu.origin.x, tsu.origin.z) + 0.6, tsu.origin.z);
  tsu.camLook.set(tsu.origin.x - tsu.dir.x * 60, tsu.camPos.y + 13, tsu.origin.z - tsu.dir.z * 60);
  tsu.home = { x: BEACH.cut.b.x, y: 0, z: BEACH.cut.b.z }; // where the seabed shortcut rejoins the road
  if (!tsu.wave || tsu.wave.parent !== trackGroup) { tsu.wave = tsunamiWaveMesh(); trackGroup.add(tsu.wave); tsuBuildRamp(); }
  tsu.wave.rotation.y = Math.atan2(tsu.dir.x, tsu.dir.z);
  tsu.wave.scale.set(2400, C.height, 1);
  tsu.wave.visible = false;
  BEACH.water.position.y = BEACH.seaY;
  for (const g of BEACH.gulls) { g.flee = null; g.g.visible = true; g.g.position.copy(g.home); g.g.rotation.set(0, Math.random() * 6.28, 0); }
  for (const b of BEACH.balls) { b.swept = false; b.m.visible = true; b.m.position.set(b.x, b.y, b.z); }
  if (typeof mus !== 'undefined') mus.warp = 0;
  BEACH.water.material.opacity = 0.86;
  wreckReset();
  tsu.layout = Math.floor(Math.random() * WRECKS.length);
  trackGroundHook = tsunamiGround;
}

// how far the wave front has come: metres past the camera point, along the way it travels
const tsuFront = rel => rel * TUNING.tsunami.speed;
const tsuAlong = (x, z) => (x - tsu.origin.x) * tsu.dir.x + (z - tsu.origin.z) * tsu.dir.z;
// the boat ramp on the seabed: a stranded fishing boat lying along the shortcut, so the bait has its own jump
const RAMP_LEN = 9, RAMP_H = 3.2, RAMP_HALF = 5;
function tsuRampAt(x, z) {
  const r = tsu.ramp; if (!r) return 0;
  const dx = x - r.x, dz = z - r.z, s = dx * r.dx + dz * r.dz, l = -dx * r.dz + dz * r.dx;
  if (Math.abs(l) > RAMP_HALF || s < 0 || s > RAMP_LEN + 1) return 0;
  return s < RAMP_LEN ? RAMP_H * s / RAMP_LEN : RAMP_H * (1 - (s - RAMP_LEN));
}
function tsuBuildRamp() {
  // on the shortcut line (BEACH.cut), its lip just short of the river channel, so the jump clears the river
  const c = BEACH.cut, a = c.a, dx = c.dx, dz = c.dz, L = c.len, s0 = c.riverS - c.riverHalf - 0.5 - RAMP_LEN;
  const x = a.x + dx * s0, z = a.z + dz * s0, y = BEACH.groundH(x, z);
  tsu.ramp = { x, z, dx, dz };
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(dx, dz); trackGroup.add(g); // local +z along the shortcut
  const mat = c => new T.MeshStandardMaterial({ color: c, roughness: 0.7, flatShading: true });
  const tilt = Math.atan(RAMP_H / RAMP_LEN);
  const part = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  part(boxGeo, mat(0x2e7d5b), 0, RAMP_H / 2, RAMP_LEN / 2, -tilt).scale.set(RAMP_HALF * 2, 0.35, RAMP_LEN / Math.cos(tilt)); // the hull you drive up
  for (const lx of [-3, 0, 3]) part(boxGeo, mat(0xf5f0e0), lx, RAMP_H / 2 + 0.2, RAMP_LEN / 2, -tilt).scale.set(0.3, 0.08, RAMP_LEN * 0.9);
  part(boxGeo, mat(0x1b4d38), 0, RAMP_H / 2, RAMP_LEN + 0.5, 0.2).scale.set(RAMP_HALF * 2, RAMP_H, 1);
  const bow = part(new T.ConeGeometry(3, 4, 4), mat(0x2e7d5b), RAMP_HALF + 1.8, 0.8, RAMP_LEN / 2, 0, 0, -Math.PI / 2); bow.scale.set(1, 1, 0.35);
  part(boxGeo, mat(0x8d6e63), -RAMP_HALF - 3, 0.3, RAMP_LEN * 0.4, 0, 0.5, 0).scale.set(0.25, 0.25, 8); // its mast, lying on the sand
  for (const sx of [-1, 1]) part(new T.ConeGeometry(0.5, 1.4, 4), mat(0xff7043), sx * (RAMP_HALF + 0.3), RAMP_H + 0.3, RAMP_LEN, 0, 0, 0); // orange marker buoys on the lip
  g.userData.dynamic = true; tsu.rampMesh = g;
  // keep the bay's little boats off the shortcut line
  for (const bt of BEACH.boats) {
    const ox = bt.x - a.x, oz = bt.z - a.z, along = ox * dx + oz * dz, side = -ox * dz + oz * dx;
    if (along > -10 && along < L + 10 && Math.abs(side) < 16) {
      const push = (side < 0 ? -1 : 1) * (16 - Math.abs(side));
      bt.x += -dz * push; bt.z += dx * push; bt.g.position.x = bt.x; bt.g.position.z = bt.z; bt.floor = BEACH.groundH(bt.x, bt.z);
    }
  }
}
// is the seabed open to drive on?
const tsuSeabedOpen = () => tsu.on && BEACH.water.position.y < BEACH.bayFloor - 0.4 && !tsu.wrecked;
// is this point on the bay's sea side, past the road edge?
function tsuOnSeabed(x, z, k) {
  const f = k / N; if (f < tsu.bayFrom - 0.01 || f > tsu.bayTo + 0.01) return false;
  const lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z;
  return lat < -(ROAD_W + SH[k]);
}
function tsunamiGround(x, z, k) {
  if (tsu.wreck) { const w = wreckGround(x, z, k); if (w !== null) return w; }
  if (!tsuSeabedOpen() || !tsuOnSeabed(x, z, k)) return null;
  const lat = (x - P[k].x) * NRM[k].x + (z - P[k].z) * NRM[k].z, e = -lat - (ROAD_W + SH[k]);
  const ramp = tsuRampAt(x, z);
  // (the kit's ground already has the bank beside the raised road, the river and the slipway; any step
  // here would launch a car, so this is one smooth formula) ease off the verge onto the sand
  return BEACH.groundH(x, z) + 0.7 * Math.max(0, 1 - e / 5) + ramp;
}

// the visual state for a given rel (host and viewers alike)
function tsunamiLook(rel, dt) {
  const C = TUNING.tsunami, B = BEACH;
  // clues: gulls lift, the tune sags
  if (rel >= -C.clueLead && !tsu.clued) {
    tsu.clued = true;
    for (const g of B.gulls) {
      const a = Math.atan2(tsu.dir.x, tsu.dir.z) + (Math.random() - 0.5) * 0.9;
      g.flee = { t: -Math.random() * 0.35, dx: Math.sin(a), dz: Math.cos(a) };
    }
    noise(0.9, 0.07, 3200); // a rush of wings
  }
  if (typeof mus !== 'undefined') mus.warp = rel >= -C.clueLead && rel < C.cutAfter ? smooth01((rel + C.clueLead) / Math.max(1, C.clueLead - C.cutLead)) : 0;
  // sea level: drain, then the flood behind the wave, then back to normal
  let sea = B.seaY;
  if (rel >= -C.drainLead && rel < -0.3) sea = B.seaY + (TSU_OUT - B.seaY) * smooth01((rel + C.drainLead) / C.drainTime);
  else if (rel >= -0.3) sea = rel < 5 ? TSU_OUT + (0.9 - TSU_OUT) * smooth01((rel + 0.3) / 3) : 0.9 + (TUNING.tsunami.floodY - 0.9) * smooth01((rel - 5) / 6); // the flood follows the wave in
  B.water.position.y = sea;
  B.water.material.opacity = rel >= 2 ? 0.86 + (0.5 - 0.86) * smooth01((rel - 3) / 6) : 0.86;
  // the wreck appears as the wave runs up the land (hidden in its spray)
  if (rel >= 1.2 && !tsu.wreck) wreckApply(tsu.layout);
  // the wave: visible from out at sea until it has rolled up the land and sunk away
  const front = tsuFront(rel), w = tsu.wave;
  if (w) {
    w.visible = rel > -C.drainLead && front < 280;
    if (w.visible) {
      // it swells up out of the sea far out (no popping in), then loses height as it runs up the land and sinks into the flood
      const grow = smooth01((rel + C.drainLead) / 9), sink = smooth01((front - 20) / 240);
      w.position.set(tsu.origin.x + tsu.dir.x * front, TSU_OUT + 0.5 - sink * 4, tsu.origin.z + tsu.dir.z * front);
      w.scale.y = Math.max(0.3, C.height * (0.06 + 0.94 * grow) * (1 - sink * 0.92));
      // spray where the front meets the beach
      // spray off the crest in front of the hard-cut camera
      if (tsu.cut) for (let k = 0; k < 3; k++) {
        const side = (Math.random() - 0.5) * 90, rx = -tsu.dir.z, rz = tsu.dir.x;
        burst(w.position.x + rx * side + tsu.dir.x * 3, w.position.y + w.scale.y * (0.95 + Math.random() * 0.1), w.position.z + rz * side + tsu.dir.z * 3, 0xffffff, 6, 6, 7, 1.2);
      }
      if (front > -25 && front < 120 && Math.random() < 0.8) {
        const side = (Math.random() - 0.5) * 260, rx = -tsu.dir.z, rz = tsu.dir.x;
        burst(w.position.x + rx * side, w.position.y + w.scale.y * 0.9, w.position.z + rz * side, 0xffffff, 10, 10, 9, 1.1);
      }
    }
  }
  // the flood washes the beach balls away
  if (front > -5) for (const b of B.balls) if (!b.swept && tsuAlong(b.x, b.z) < front) { b.swept = true; b.m.visible = false; }
}

// the host's clock and the hits
function tsunamiTick(dt) {
  if (!curTrack || curTrack.theme !== 'beach') return;
  if (netClient) return; // viewers follow tsunamiSync
  // a new match on the beach: reset (the wave comes once per match)
  if (roundNo < tsu.round || (roundNo === 1 && tsu.round !== 1) || !tsu.wave || tsu.wave.parent !== trackGroup) { tsu.round = roundNo; tsunamiReset(); }
  tsu.round = roundNo;
  if (!tsu.on || state === 'menu' || state === 'paused') return;
  const C = TUNING.tsunami;
  // the calm part of the match only counts racing time; once it starts, it plays out
  // between rounds the sequence holds still, except once the hard cut has begun: that always plays out
  // (Quentin, B20: first wave hit nobody, the pack was up on the cliffs) once the random time is up, the clues
  // wait (up to holdMax s) for the leader to come down off the cliffs, so the sea drains as the pack reaches the
  // beach, the bay is open as they pass it and the wave lands with them on or beside it
  if (state === 'race' && tsu.mt >= tsu.at - C.clueLead && !tsu.go) {
    const alive = activeCars().filter(c => c.alive && !c.falling), lead = alive.length ? alive.reduce((a, b) => (b.prog > a.prog ? b : a)) : null;
    const f = lead ? lead.idx / N : 0;
    tsu.hold = (tsu.hold || 0) + dt;
    if ((f >= tsu.trigFrom && f <= tsu.trigTo) || tsu.hold > C.holdMax) tsu.go = true;
    else { tsu.rel = tsu.mt - tsu.at; return; }
  }
  if (!tsu.freeze && (state === 'race' || tsu.mt - tsu.at >= -C.cutLead)) tsu.mt += dt; // freeze: tests hold the clock still
  tsu.rel = tsu.mt - tsu.at;
  const rel = tsu.rel;
  if (rel < -C.clueLead - 1) return;
  tsunamiLook(rel, dt);
  // greedy computer cars take the seabed shortcut, about half of them
  if (tsuSeabedOpen() && !tsu.greedyPicked) { tsu.greedyPicked = true; for (const c of activeCars()) if (!c.human && Math.random() < 0.5) tsu.greedy.add(c); }
  // chopper riders see it first
  if (!tsu.told && rel > -C.drainLead + 3) {
    tsu.told = true;
    if (typeof chopperRiders === 'function') for (const p of chopperRiders()) phoneSend(p, { t: 'msg', text: '🌊 Look out to sea… something BIG is coming in!' });
  }
  // a low roar that builds as the wave comes in (until the silence, if the hard cut is on)
  if (rel > -11 && rel < (C.hardCut ? -C.cutLead : 0)) { tsu.rumbleT = (tsu.rumbleT || 0) - dt; if (tsu.rumbleT <= 0) { tsu.rumbleT = 0.7; const k = smooth01((rel + 11) / (11 - (C.hardCut ? C.cutLead : 0))); for (const c of activeCars()) if (c.human && k > 0.5) rumble(c, k * 0.4, k * 0.3, 300); } }
  // silence, then the roar
  if (C.hardCut && rel >= -C.cutLead && rel < C.cutAfter) {
    if (!tsu.cut) { tsu.cut = true; if (masterBus) { tsu.masterWas = masterBus.gain.value || 1.6; masterBus.gain.cancelScheduledValues(actx.currentTime); masterBus.gain.setValueAtTime(0, actx.currentTime); } }
  }
  if (rel >= 0 && !tsu.roared) {
    tsu.roared = true;
    if (masterBus && tsu.cut) { masterBus.gain.cancelScheduledValues(actx.currentTime); masterBus.gain.setValueAtTime(tsu.masterWas, actx.currentTime); }
    sfx('tsunami.hit'); // the build-up roar itself is waveRoarTick in 20-sound.js
    for (const c of activeCars()) if (c.human) rumble(c, 1, 1, 1100);
  }
  if (rel >= C.cutAfter && tsu.cut) {
    tsu.cut = false;
    if (masterBus && !tsu.roared) masterBus.gain.setValueAtTime(tsu.masterWas, actx.currentTime);
  }
  // the wave itself makes the beach roar while it runs over it
  // the hits, as the front passes each car
  const front = tsuFront(rel);
  if (front > -40 && front < 200 && state === 'race') {
    for (const c of activeCars()) {
      if (!c.alive || c.falling || tsu.hit.has(c) || tsuAlong(c.pos.x, c.pos.z) > front + C.hitLead) continue; // (hitLead: as the curl comes down on the car, not after the water has passed through it)
      tsu.hit.add(c);
      if ((c.gy || 0) >= C.safeHeight) continue; // up on the cliffs: safe
      if (tsuOnSeabed(c.pos.x, c.pos.z, c.idx)) {
        c.lost = true; c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = false;
        curTrack.lostColors = [0xffffff, 0x4fc3f7];
        knockOut(c, 'was swept out to sea');
      } else {
        c.vel.x += tsu.dir.x * C.shove; c.vel.y += tsu.dir.z * C.shove;
        c.spin = Math.max(c.spin || 0, TUNING.tsunami.hitSpin); c.vy = Math.max(c.vy || 0, 5); c.y = Math.max(c.y || 0, 0.3); c.air = true;
        c.twSpin = (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 1.2); // keeps turning as the surge carries it (27-w-tsunami-water.js)
        rumble(c, 1, 1, 700);
        // the water bursts off the car as the wave lands on it
        const gy = c.gy || 0;
        burst(c.pos.x, gy + 1.2, c.pos.z, 0xffffff, 22, 9, 11, 1.0);
        burst(c.pos.x + tsu.dir.x * 1.5, gy + 0.8, c.pos.z + tsu.dir.z * 1.5, 0xbff0ff, 14, 6, 7, 0.8);
      }
      if (state !== 'race') break;
    }
  }
  if (rel > 3 && !tsu.wrecked) tsu.wrecked = true;
  // dev builds: put the beach back together and arm the next wave (it plays again 20-40 s of racing later)
  if (IS_DEV && C.devRepeat > 0 && rel > C.devRepeat && state === 'race' && !netClient) { tsunamiReset(); return; }
  wreckTick(dt);
  // tell online viewers (a few times a second)
  tsu.syncT -= dt;
  if (tsu.syncT <= 0 && typeof netEvents !== 'undefined' && typeof netPlayers === 'function' && netPlayers().length) { tsu.syncT = 0.25; netEvents.push(['tsu', [Math.round(rel * 100) / 100, tsu.at, tsu.layout, tsu.debris.map(d => [r2(d.x), r2(d.z), r2(d.g.rotation.y)])]]); }
}
// viewers: follow the host's clock
function tsunamiSync(rel, at, layout, debris) {
  if (!curTrack || curTrack.theme !== 'beach') return;
  if (!tsu.wave || tsu.wave.parent !== trackGroup || at !== tsu.syncAt) { tsunamiReset(); tsu.syncAt = at; }
  tsu.rel = rel; tsu.syncWall = performance.now(); tsu.layout = layout | 0;
  if (debris && tsu.wreck) debris.forEach((d, n) => { const o = tsu.debris[n]; if (o) { o.x = d[0]; o.z = d[1]; o.g.rotation.y = d[2]; o.g.position.x = d[0]; o.g.position.z = d[1]; } });
}
function tsunamiViewerTick() {
  if (!netClient || !tsu.on || tsu.syncWall == null) return;
  const rel = tsu.rel + (performance.now() - tsu.syncWall) / 1000;
  if (rel > -TUNING.tsunami.clueLead - 1) tsunamiLook(rel, 0);
}

// ----- after the wave: the wrecked track, for the rest of the match -----
// The low beach road stays flooded (slow, floaty, slidey). On top of that, one of a few layouts:
// a fishing boat thrown across the road as a ramp, a washed-out gap with a broken kicker before it,
// and loose beach huts strewn over the road to barge through. A different one each match.
//   feature: { k0 (road sample), kind 'boat' | 'gap', lat0, lat1, s0, s1 } in metres along / across the road
const WRECKS = [
  { name: 'Boat on the prom', boat: ['Seafront promenade', 0.45], huts: 1 },
  { name: 'Washed-out road', gap: ['Harbour corner', 0.5], huts: 1 },
  { name: 'Boat and washout', boat: ['Harbour corner', 0.45], gap: ['Seafront promenade', 0.5], huts: 0.6 },
];
const GAP_LEN = 9, KICK_LEN = 9, KICK_H = 2.2, BOAT_LEN = 7, BOAT_H = 1.9;
// (Quentin, B53: the whole pack died at the washout over and over, respawning in front of it too slow to
// jump) the washout leaves a strip of broken road on the inside of the corner (left, lat > GAP_SAFE) you
// can squeeze through slowly; the kicker over the rest is taller so it clears the gap from flood speeds
const GAP_SAFE = 4.5;
function wreckReset() {
  if (tsu.wreck && tsu.wreck.parent) tsu.wreck.parent.remove(tsu.wreck);
  tsu.wreck = null; tsu.features = []; tsu.debris = [];
  for (const h of BEACH.looseHuts) { h.g.position.copy(h.home); h.g.rotation.set(0, h.yaw, 0); }
}
function wreckLocal(x, z, k0) { const p = P[k0], t = TAN[k0], n = NRM[k0], dx = x - p.x, dz = z - p.z; return [dx * t.x + dz * t.z, dx * n.x + dz * n.z]; }
function wreckSample(name, f) {
  const sec = (curTrack.sections || []).find(x => x.name === name) || { from: 0, to: 0 };
  return Math.round((sec.from + (sec.to - sec.from) * f) * N) % N;
}
function wreckApply(layout) {
  const L = WRECKS[layout % WRECKS.length], g = new T.Group(); g.userData.dynamic = true; trackGroup.add(g);
  tsu.wreck = g; tsu.features = []; tsu.debris = [];
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
  const part = (parent, sx, sy, sz, c, x, y, z, rx = 0, ry = 0, rz = 0, o) => {
    const m = new T.Mesh(boxGeo, mat(c, o)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const at = k0 => { const f = new T.Group(); f.position.set(P[k0].x, P[k0].y, P[k0].z); f.rotation.y = Math.atan2(TAN[k0].x, TAN[k0].z); g.add(f); return f; }; // local +z = along the road, local +x = to the right
  if (L.boat) {
    const k0 = wreckSample(...L.boat), f = at(k0), w = 10.5, mid = -(-7.5 + 3) / 2; // spans lat -7.5..3 (local x = -lat)
    tsu.features.push({ kind: 'boat', k0, lat0: -7.5, lat1: 3, s0: 0, s1: BOAT_LEN + 1.2, vis: f });
    const tilt = Math.atan(BOAT_H / BOAT_LEN);
    part(f, w, 0.35, BOAT_LEN / Math.cos(tilt), 0xd84315, mid, BOAT_H / 2, BOAT_LEN / 2, -tilt);               // the hull side you drive up
    part(f, w + 0.1, 0.12, 0.5, 0xffffff, mid, BOAT_H * 0.55, BOAT_LEN * 0.55, -tilt);                          // white stripe
    part(f, w, BOAT_H, 1.2, 0x8d2a0c, mid, BOAT_H / 2, BOAT_LEN + 0.6, 0.25);                                    // the keel edge it drops off
    part(f, 2.4, 2, 3, 0xfafafa, mid - w / 2 - 1.2, 1, BOAT_LEN * 0.6, 0.3, 0.6, 1.2);                           // wheelhouse, knocked off
    part(f, 0.2, 0.2, 9, 0x8d6e63, mid + 1, 0.3, BOAT_LEN + 4, 0, 1.1, 0);                                       // mast lying in the road
    const bow = new T.Mesh(new T.ConeGeometry(BOAT_LEN * 0.5, 4.5, 4), new T.MeshStandardMaterial({ color: 0xd84315, roughness: 0.7, flatShading: true }));
    bow.rotation.set(-tilt, 0, Math.PI / 2); bow.scale.set(1, 1, 0.25); bow.position.set(mid - w / 2 - 2.2, BOAT_H / 2, BOAT_LEN / 2); bow.castShadow = true; f.add(bow); // the pointed bow sticking out
    part(f, 0.6, 0.4, BOAT_LEN, 0x3e2723, mid, BOAT_H / 2 + 0.25, BOAT_LEN / 2, -tilt, 0, Math.PI / 2 * 0);     // keel strip
    for (const lx of [-3, 0, 3]) part(f, 0.25, 0.08, BOAT_LEN * 0.9, 0xffffff, mid + lx, BOAT_H / 2 + 0.2, BOAT_LEN / 2, -tilt); // planks
  }
  if (L.gap) {
    const k0 = wreckSample(...L.gap), f = at(k0), lat0 = -(ROAD_W + SH[k0]) - 1, lat1 = GAP_SAFE, W = lat1 - lat0, mid = -(lat0 + lat1) / 2; // local x = -lat
    tsu.features.push({ kind: 'gap', k0, lat0, lat1, s0: -KICK_LEN, s1: GAP_LEN, vis: f });
    const tilt = Math.atan(KICK_H / KICK_LEN), kw = ROAD_W + GAP_SAFE, kmid = -(GAP_SAFE - ROAD_W) / 2;
    part(f, kw, 0.4, KICK_LEN / Math.cos(tilt), 0x55585e, kmid, KICK_H / 2 - 0.1, -KICK_LEN / 2, -tilt);    // a slab of road heaved up
    for (let n = 0; n < 6; n++) part(f, 1.8 + Math.random() * 2, 0.3, 0.6, 0xc79a63, kmid + (Math.random() - 0.5) * kw, KICK_H * 0.6, -Math.random() * 4, Math.random(), Math.random() * 3, Math.random()); // broken planks
    const hole = new T.Mesh(boxGeo, new T.MeshStandardMaterial({ color: 0x07324a, roughness: 0.2 })); hole.scale.set(W, 0.1, GAP_LEN); hole.position.set(mid, TUNING.tsunami.floodY + 0.03, GAP_LEN / 2); f.add(hole);
    for (const side of [-1, 1]) part(f, W, 1.2, 0.8, 0x6d6f73, mid, -0.4, side < 0 ? 0.2 : GAP_LEN - 0.2, side * 0.35, 0, 0); // ragged road edges
    part(f, 0.8, 1.2, GAP_LEN, 0x6d6f73, -GAP_SAFE - 0.2, -0.3, GAP_LEN / 2, 0, 0, 0.3);                          // the crumbling edge of the strip that's left
    for (let n = 0; n < 5; n++) { const c = new T.Mesh(new T.ConeGeometry(0.45, 1.2, 6), new T.MeshStandardMaterial({ color: n % 2 ? 0xffffff : 0xff6f00, roughness: 0.6 })); c.position.set(-GAP_SAFE - 0.9, 0.6, -KICK_LEN + n * (KICK_LEN + GAP_LEN) / 4); c.castShadow = true; f.add(c); } // cones down the way round
  }
  // loose huts, tumbled across the road through hut alley
  const ha = (curTrack.sections || []).find(x => x.name === 'Beach-hut alley'), rb = (curTrack.sections || []).find(x => x.name === 'Round the bay');
  const k0 = Math.round(ha.from * N), k1 = Math.round((rb.from + (rb.to - rb.from) * 0.3) * N);
  const huts = BEACH.looseHuts.slice().sort(() => Math.random() - 0.5).slice(0, Math.round(7 * L.huts));
  huts.forEach((h, n) => {
    const k = Math.round(k0 + (k1 - k0) * (n + 0.5 + (Math.random() - 0.5) * 0.6) / huts.length), lat = (Math.random() - 0.5) * 2 * (ROAD_W - 2);
    const p = trackPoint(k, lat);
    h.g.position.set(p.x, p.y, p.z); h.g.rotation.set(0, Math.random() * 6.28, (Math.random() - 0.5) * 0.25);
    tsu.debris.push({ g: h.g, x: p.x, z: p.z, vx: 0, vz: 0, spin: 0, k });
  });
}
function tsuFeatureAt(x, z, k) {
  for (const f of tsu.features) {
    if (f.off) continue;
    let dk = Math.abs(k - f.k0); if (dk > N / 2) dk = N - dk;
    if (dk > 14) continue;
    const [s, lat] = wreckLocal(x, z, f.k0);
    if (s >= f.s0 && s <= f.s1 && lat >= f.lat0 && lat <= f.lat1) return { f, s, lat };
  }
  return null;
}
function wreckGround(x, z, k) {
  const hit = tsuFeatureAt(x, z, k); if (!hit) return null;
  const { f, s } = hit, base = P[f.k0].y;
  if (f.kind === 'boat') return base + (s < BOAT_LEN ? BOAT_H * s / BOAT_LEN : BOAT_H * Math.max(0, 1 - (s - BOAT_LEN) / 1.2));
  if (s < 0) return base + KICK_H * (s + KICK_LEN) / KICK_LEN;
  // the washout: nothing under you. Its edge falls away in steps under 2 m a tick, because the physics
  // treats a bigger jump in ground height as a teleport and puts the car straight down on it: with a
  // sheer 8 m drop every car leaving the kicker was dumped into the hole (Quentin, B53: nobody got past)
  return Math.max(base - 6, base + KICK_H - 1.8 - 3 * s);
}
function tsuInGap(car) { const h = tsu.wreck && tsuFeatureAt(car.pos.x, car.pos.z, car.idx); return !!(h && h.f.kind === 'gap' && h.s >= 0); }
// driving in the flood: slower and slidey, with spray
function floodDrive(car, inp, dt) {
  const F = TUNING.feel, C = TUNING.tsunami, was = [F.topSpeed, F.vergeTop, F.tyreGrip, F.grip];
  F.topSpeed *= C.floodTop; F.vergeTop *= C.floodTop; F.tyreGrip *= C.floodGrip; F.grip *= C.floodGrip;
  try { tsuBaseDriveCar(car, inp, dt); } finally { [F.topSpeed, F.vergeTop, F.tyreGrip, F.grip] = was; }
  const sp = car.vel.length();
  if (sp > 8 && Math.random() < dt * 14) burst(car.pos.x - Math.sin(car.h) * 2, (car.gy || 0) + C.floodY + 0.2, car.pos.z - Math.cos(car.h) * 2, 0xe8f8ff, 3, 3 + sp * 0.12, 3, 0.45);
}
function wreckTick(dt) {
  if (!tsu.wreck) return;
  // a round can't start on top of a wreck: features under the starting grid sit that round out
  if (state === 'countdown') for (const f of tsu.features) {
    f.off = activeCars().some(c => { const [s, lat] = wreckLocal(c.pos.x, c.pos.z, f.k0); return s > f.s0 - 25 && s < f.s1 + 12 && Math.abs(lat) < 20; });
    f.vis.visible = !f.off;
  }
  if (state !== 'race') return;
  // the washout swallows anyone who drops into it
  for (const c of activeCars()) {
    if (!c.alive || c.falling) continue;
    if (tsuInGap(c) && (c.gy || 0) + (c.y || 0) < P[c.idx].y - 1.2) { c.falling = true; c.vy = -2; knockOut(c, 'dropped into the washout'); }
  }
  // loose huts: barge them out of the way
  const C = TUNING.tsunami;
  for (const d of tsu.debris) {
    for (const c of activeCars()) {
      if (!c.alive || c.falling || (c.y || 0) > 1.5) continue;
      const dx = d.x - c.pos.x, dz = d.z - c.pos.z, dist = Math.hypot(dx, dz), R = 3.9;
      if (dist >= R || dist === 0) continue;
      const nx = dx / dist, nz = dz / dist, over = R - dist, m = C.debrisMass, share = m / (1 + m);
      c.pos.x -= nx * over * share; c.pos.z -= nz * over * share; d.x += nx * over * (1 - share); d.z += nz * over * (1 - share);
      const rv = c.vel.x * nx + c.vel.y * nz;
      if (rv > 0) {
        d.vx += nx * rv * (1.4 - share); d.vz += nz * rv * (1.4 - share); d.spin += (Math.random() - 0.5) * rv * 0.3;
        c.vel.x -= nx * rv * share * 1.3; c.vel.y -= nz * rv * share * 1.3;
        if (rv > 6) { burst(d.x, 2, d.z, 0xffffff, 8, 6, 5, 0.5); noise(0.18, Math.min(0.3, rv / 60), 500); rumble(c, 0.5, 0.4, 120); }
      }
    }
    const fr = Math.exp(-dt * 1.8);
    d.vx *= fr; d.vz *= fr; d.spin *= fr;
    d.x += d.vx * dt; d.z += d.vz * dt;
    d.g.position.x = d.x; d.g.position.z = d.z; d.g.rotation.y += d.spin * dt;
    const k = nearestOnTrack(d.x, d.z).i; d.g.position.y = groundYAt(d.x, d.z, k);
  }
}

// ----- hooks into the shared game, kept here so the other lanes' files stay untouched -----
// beach scenery tick → also run the wave
const tsuBaseBeachTick = beachTick;
beachTick = function (dt, t) { tsuBaseBeachTick(dt, t); tsunamiTick(dt); tsunamiViewerTick(); };
// off the road on the open seabed is allowed (no "went for a paddle")
const tsuBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  const open = tsuSeabedOpen();
  if (open && car.tsuSea) {
    // (Quentin, B22: coming off the seabed onto the raised cliff-jump road launched cars into the sky)
    // where the road beside the seabed is raised, its sea side is a wall: slide along it, rejoin where the road is low
    const k = car.idx, lat = (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z, wall = -(ROAD_W + SH[k] + 8);
    if (HGT[k] > 1.2 && lat > wall) {
      car.pos.x += NRM[k].x * (wall - lat); car.pos.z += NRM[k].z * (wall - lat);
      const vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z;
      if (vn > 0) { car.vel.x -= NRM[k].x * vn * 1.3; car.vel.y -= NRM[k].z * vn * 1.3; if (vn > 6) { noise(0.12, 0.15, 500); rumble(car, 0.4, 0.3, 100); } }
    }
  }
  car.tsuSea = open && tsuOnSeabed(car.pos.x, car.pos.z, car.idx);
  if (car.tsuSea) return;
  tsuBaseEdgeCheck(car, dt);
};
// hard wet sand: full speed on the open seabed (normally off-road is slow), so the bait is worth taking
const tsuBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  if (tsu.wrecked && !car.air && (car.gy || 0) < TUNING.tsunami.floodY - 0.05 && !tsuInGap(car)) return floodDrive(car, inp, dt);
  if (!(tsuSeabedOpen() && tsuOnSeabed(car.pos.x, car.pos.z, car.idx))) return tsuBaseDriveCar(car, inp, dt);
  const F = TUNING.feel, was = [F.vergeTop, F.topSpeed];
  F.topSpeed *= TUNING.tsunami.seabedTop; F.vergeTop = F.topSpeed;
  try { tsuBaseDriveCar(car, inp, dt); } finally { [F.vergeTop, F.topSpeed] = was; }
};
// greedy computer cars cut straight across the open seabed
const tsuBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  car.tsuLine = false;
  // a slow car coming up to the washout takes the strip round the inside instead of dropping in
  if (tsu.wreck) for (const f of tsu.features) {
    if (f.off || f.kind !== 'gap') continue;
    const [s, lat] = wreckLocal(car.pos.x, car.pos.z, f.k0);
    if (s < -45 || s > GAP_LEN + 2 || Math.abs(lat) > 25) { if (car.tsuStrip === f) car.tsuStrip = null; continue; }
    // decide once, early enough to steer (no changing its mind halfway and cutting across the hole)
    if (car.tsuStrip !== f && (car.vel.length() < 19 || lat > GAP_SAFE - 1) && s < -12) car.tsuStrip = f;
    if (car.tsuStrip === f) {
      const t = Math.min(GAP_LEN + 6, s + 14), la = GAP_SAFE + 3.5, k = f.k0;
      return { x: P[k].x + TAN[k].x * t + NRM[k].x * la, y: 0, z: P[k].z + TAN[k].z * t + NRM[k].z * la };
    }
  }
  if (tsu.greedy.has(car) && tsuSeabedOpen()) {
    // follow the straight line across the sand (aim 22 m up it), over the boat ramp and the river
    const c = BEACH.cut, f = car.idx / N, s = (car.pos.x - c.a.x) * c.dx + (car.pos.z - c.a.z) * c.dz;
    if (f > c.k0 / N && f < c.k1 / N && s < c.len - 10) { car.tsuLine = true; const t = Math.min(c.len, Math.max(0, s) + 22); return { x: c.a.x + c.dx * t, y: 0, z: c.a.z + c.dz * t }; }
  }
  return tsuBaseAiTarget(car);
};
// never put a car back on the track right in front of the washout (it rejoined too slow to clear it,
// dropped in, and came back in front of it again): move the respawn point to just past the gap
const tsuBaseRespawnPoint = respawnPoint;
respawnPoint = function () {
  const k = tsuBaseRespawnPoint();
  if (tsu.wreck) for (const f of tsu.features) {
    if (f.off || f.kind !== 'gap') continue;
    let d = k - f.k0; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
    if (d * SPACING > -40 && d * SPACING < GAP_LEN + 4) return (f.k0 + Math.round((GAP_LEN + 10) / SPACING)) % N;
  }
  return k;
};
// on the straight line across the sand, keep the foot down (the computer driver lifts off for the
// bends of the road it is nearest to, which slowed shortcut cars to a stop in the middle of the bay)
const tsuBaseAiInput = aiInput;
aiInput = function (car, dt) {
  const o = tsuBaseAiInput(car, dt);
  if (car.tsuLine && o.thr === 0) o.thr = 1;
  return o;
};
// the hard cut: a low shot from the sand, used nowhere else in the game
const tsuBaseUpdateCamera = updateCamera;
updateCamera = function (dt) {
  tsuBaseUpdateCamera(dt);
  // (Quentin, B22: cars on the seabed were knocked out as left behind) the shortcut is a fair line: no off-screen knock-outs on it
  if (!netClient) for (const c of cars) if (c.alive && c.tsuSea) c.off = Math.min(c.off || 0, -0.3);
  if (!tsu.cut || netClient) return;
  const rel = tsu.rel, C = TUNING.tsunami;
  camera.position.copy(tsu.camPos);
  // a tiny tremble that grows as the wave arrives
  const tr = smooth01((rel + C.cutLead) / C.cutLead) * 0.12;
  camera.position.x += (Math.random() - 0.5) * tr; camera.position.y += (Math.random() - 0.5) * tr;
  camera.up.set(0, 1, 0); camera.lookAt(tsu.camLook);
  const fov = 58 - 10 * smooth01((rel + C.cutLead) / C.cutLead);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  // nobody is knocked out for being off screen while the TV is looking at the wave
  for (const c of cars) if (c.alive) c.off = -5;
};

// for the camera lane: while the seabed shortcut is open, where it runs and who is on it (null otherwise).
// The line runs a → b across the sand; mid is its middle. Cars on it have car.tsuSea set.
function seabedCut() {
  if (typeof BEACH === 'undefined' || !BEACH.cut || !tsuSeabedOpen()) return null;
  const c = BEACH.cut;
  return { name: c.name, a: c.a, b: c.b, mid: c.mid, len: c.len, cars: cars.filter(x => x.alive && x.tsuSea) };
}
window.__tsu = { tsu, reset: tsunamiReset, wrecks: WRECKS, C: TUNING.tsunami, ko: TUNING.ko, wreck(l) { wreckReset(); tsu.layout = l; wreckApply(l); }, gapLen: GAP_LEN, gapSafe: GAP_SAFE, onSeabed: tsuOnSeabed, open: () => tsuSeabedOpen(), now() { tsu.at = tsu.mt + TUNING.tsunami.clueLead; } }; // for tests and the dev menu
window.__tsuP = k => ({ x: P[k].x, y: P[k].y, z: P[k].z, tx: TAN[k].x, tz: TAN[k].z, nx: NRM[k].x, nz: NRM[k].z }); // for the preview script
// dev builds: Shift+W starts the wave sequence now
addEventListener('keydown', e => { if (IS_DEV && e.shiftKey && e.code === 'KeyW' && tsu.on && tsu.rel < -TUNING.tsunami.clueLead) window.__tsu.now(); });
