// ---------- Volcano Run: a Blender-rendered sky (Quentin 12-21: backgrounds need a full detailed pass) ----------
// One 360 panorama rendered in Blender (tools/sky/volcano_sky.py, Cycles): a smoky volcanic dusk with the sun low
// over a dark sea, a ring of other volcanoes on the skyline (some smoking, lava running down their gullies),
// black lava fields threaded with glowing rivers, and a broken sheet of ash cloud lit red from below.
//   - The sun in the picture sits where the track's light comes from (round the compass); the light itself is
//     kept higher (TUNING.volcanoSky.sunEl) so the inside of the crater isn't all in shadow.
//   - Fancy runs ACES tone mapping over everything: the sky undoes it, so the render shows as it was graded.
//   - The fog takes the horizon colour in the direction the camera looks, so the plain melts into the far land.
//   - As the volcano heats up (28-volcano.js) the sky and the fog redden, as before.
//   - The modelled props and the rock get soft light and reflections from the same sky.
//   - While the picture loads, or if it can't, the old plain sky stays.
// Files: docs/models/volcano/sky_4k.jpg (Fancy, ~32 MB on the graphics card) and sky_2k.jpg (the other modes).
// Freed as soon as another track is built.
TUNING.volcanoSky = {
  on: 1,         // 0 = the old plain-colour sky
  bright: 1,     // the panorama's brightness
  sunEl: 24,     // height of the sun's light (degrees); the sun in the picture is lower, at dusk
  env: 0.6,      // how much the sky lights and reflects on the rock and props
  heatRed: 1,    // how much the sky reddens as the volcano heats up
};
const VSKY = {
  // round the compass: the sun's bearing in the picture (three.js x = cos, z = sin), matches volcano_sky.py SUNAZ
  sunAz: 150,
  // horizon colours round the compass (sRGB, 64, from u = 0), printed by tools/sky/volcano_encode.py
  horizon: null,
  tex: null, env: null, mesh: null, mat: null, want: null, loading: false, failed: false, sunBase: null,
};
function vskyMat() {
  const U = { tex: { value: null }, gain: { value: 1 }, expo: { value: 1 }, fancy: { value: 1 }, heat: { value: 0 } };
  return new T.ShaderMaterial({
    uniforms: U, depthWrite: false, depthTest: false, side: T.BackSide, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform sampler2D tex; uniform float gain, expo, fancy, heat; varying vec3 vDir;
      vec3 unAces(vec3 y){ y = clamp(y, 0.0, 0.985); vec3 A = y * 0.983729 - 1.0, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537;
        return (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A); }
      void main(){ vec3 d = normalize(vDir);
        vec2 uv = vec2(fract(0.5 + atan(d.z, d.x) / 6.2831853), 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.1415927);
        vec3 c = texture2D(tex, uv).rgb * gain;
        // the volcano heats up: the whole sky goes a smoky red, most of all low down
        float h = heat * (0.75 + 0.25 * (1.0 - clamp(d.y * 2.0, 0.0, 1.0)));
        c = mix(c, c * vec3(1.45, 0.52, 0.36) + vec3(0.09, 0.012, 0.0), h);
        if (fancy > 0.5) c = unAces(c) * 0.6 / expo;
        gl_FragColor = vec4(c, 1.0); }`,
  });
}
function vskyTier() { return settings.gfx === 'fancy' ? '4k' : '2k'; }
function vskyFree() {
  const S = VSKY; if (S.tex) S.tex.dispose(); if (S.env) S.env.dispose(); S.tex = null; S.env = null; S.want = null;
  if (S.mat) S.mat.uniforms.tex.value = null;
}
function vskyLoad() {
  const S = VSKY, tier = vskyTier();
  if (S.want === tier || S.loading) return;
  S.loading = true; S.want = tier;
  const base = (typeof MODELS !== 'undefined' ? MODELS.base : 'models/') + 'volcano/';
  const json = fetch(base + 'sky.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  const pic = new Promise((res, rej) => new T.TextureLoader().load(`${base}sky_${tier}.jpg`, res, undefined, rej));
  Promise.all([json, pic]).then(([info, t]) => {
    S.loading = false;
    if (!curTrack || curTrack.id !== 'volcano') { t.dispose(); S.want = null; return; }
    t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping;
    if (S.tex) S.tex.dispose(); S.tex = t;
    if (info && info.horizon) S.horizon = info.horizon;
    if (info && info.sunAz != null) S.sunAz = info.sunAz;
    // soft sky light for the rock and props
    if (S.env) S.env.dispose(); S.env = null;
    try { const pm = new T.PMREMGenerator(renderer); S.env = pm.fromEquirectangular(t).texture; pm.dispose(); } catch (e) { S.env = null; }
    vskyApply();
  }).catch(e => { S.loading = false; S.failed = true; console.warn('volcano sky: picture not loaded, keeping the plain sky', e && e.message); });
}
function vskyApply() {
  const S = VSKY; if (!S.mesh || !S.tex) return;
  S.mat.uniforms.tex.value = S.tex;
  if (S.env) {
    curTrack.env = S.env; if (settings.gfx === 'fancy') scene.environment = S.env;
    const k = TUNING.volcanoSky.env;
    for (const m of (typeof VLOOK !== 'undefined' ? VLOOK.hdMats : [])) { m.envMap = S.env; m.envMapIntensity = k; }
  }
}
function vskyBuild() {
  const S = VSKY;
  if (!S.mat) S.mat = vskyMat();
  const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 24), S.mat);
  mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.visible = false; mesh.userData.dynamic = true;
  addTo(mesh); S.mesh = mesh;
  if (S.tex && S.want === vskyTier()) vskyApply(); else { S.want = null; vskyLoad(); }
}
const vskyBaseKit = KITS.volcano;
KITS.volcano = function (def) {
  vskyBaseKit(def);
  if (TUNING.volcanoSky.on) { try { vskyBuild(); } catch (e) { console.warn('volcano sky:', e); } }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); vskyTick(dt, t); };
};
const _vsC = new T.Color(), _vsV = new T.Vector3(), _vsRed = new T.Color(0x9a2c12);
function vskyHorizon(u, out) {
  const H = VSKY.horizon; if (!H || !H.length) return null;
  const n = H.length, x = (((u % 1) + 1) % 1) * n - 0.5, a = Math.floor(x), f = x - a, p = H[((a % n) + n) % n], q = H[(a + 1) % n];
  return out.setRGB((p[0] + (q[0] - p[0]) * f) / 255, (p[1] + (q[1] - p[1]) * f) / 255, (p[2] + (q[2] - p[2]) * f) / 255, T.SRGBColorSpace);
}
function vskyUnAces(v) { const y = Math.min(0.985, Math.max(0, v)), A = y * 0.983729 - 1, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537; return (-B - Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A); }
function vskyTick(dt, t) {
  const S = VSKY, C = TUNING.volcanoSky;
  if (!S.mesh || !curTrack || curTrack.id !== 'volcano') return;
  if (S.want !== vskyTier() && !S.loading) vskyLoad();
  const on = !!(C.on && S.tex && S.mat.uniforms.tex.value);
  S.mesh.visible = on;
  if (!S.sunBase) S.sunBase = SUN_OFF.clone();
  if (!on) { SUN_OFF.copy(S.sunBase); return; }
  const V = window.__volcano || {}, heat = (V.heat || 0) * (TUNING.volcano ? TUNING.volcano.skyHeat : 0.75) * C.heatRed;
  const fancy = settings.gfx === 'fancy', U = S.mat.uniforms;
  U.gain.value = C.bright; U.expo.value = Math.max(0.05, renderer.toneMappingExposure); U.fancy.value = fancy ? 1 : 0; U.heat.value = heat;
  S.mesh.position.copy(camera.position); S.mesh.scale.setScalar(camera.far * 0.9);
  // fog: the horizon colour ahead of the camera, reddened with the heat (as the old sky did)
  camera.getWorldDirection(_vsV);
  if (scene.fog && vskyHorizon(0.5 + Math.atan2(_vsV.z, _vsV.x) / (Math.PI * 2), _vsC)) {
    _vsC.multiplyScalar(C.bright);
    const l = 0.2126 * _vsC.r + 0.7152 * _vsC.g + 0.0722 * _vsC.b; if (l > 0.7) _vsC.multiplyScalar(0.7 / l); // (no white-out towards the sun)
    _vsC.lerp(_vsRed, heat);
    if (fancy) { const e = 0.6 / U.expo.value; _vsC.setRGB(vskyUnAces(_vsC.r) * e, vskyUnAces(_vsC.g) * e, vskyUnAces(_vsC.b) * e); }
    scene.fog.color.copy(_vsC);
    if (scene.background && scene.background.isColor) scene.background.copy(_vsC);
  }
  // the light comes from the sun's bearing in the picture, a bit higher than the picture's sun
  const az = S.sunAz * Math.PI / 180, e = C.sunEl * Math.PI / 180, r = S.sunBase.length();
  SUN_OFF.set(Math.cos(e) * Math.cos(az), Math.sin(e), Math.cos(e) * Math.sin(az)).multiplyScalar(r);
  const k = C.env * (1 - heat * 0.3);
  for (const m of (typeof VLOOK !== 'undefined' ? VLOOK.hdMats : [])) m.envMapIntensity = k;
}
// leaving the volcano puts the sun back and frees the picture
if (typeof buildTrack === 'function') {
  const vskyBaseBuild = buildTrack;
  buildTrack = function (id) {
    if (VSKY.sunBase) SUN_OFF.copy(VSKY.sunBase);
    VSKY.mesh = null;
    if (id !== 'volcano' && VSKY.tex) vskyFree();
    return vskyBaseBuild.apply(this, arguments);
  };
}
window.__vskyInfo = () => ({ ready: !!VSKY.tex, on: !!(VSKY.mesh && VSKY.mesh.visible), failed: VSKY.failed, tier: VSKY.want, env: !!VSKY.env });
