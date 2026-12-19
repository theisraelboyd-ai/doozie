// ---------- Magical Forest photo sky (Quentin 12-19: tracks need backgrounds that hold up next to a real render) ----------
// Four 360 panoramas made in Blender (tools/sky/forest_sky.py): a real photographed sky (Poly Haven "pure
// sky" HDRIs, CC0) lighting far snowy peaks and nearer wooded hills, with haze from the sky itself so they
// melt into the horizon. One per time of day (morning, midday, dusk, night); the sky crossfades as the
// forest's day clock turns (28-forest.js), the seasons tint it (golden autumn, pale winter), and Firefly
// Hollow dims it. The sun's light comes from where the sun is in each picture, low and golden in the morning
// and at dusk, high at midday, and the moon at night. The fog takes the colour of the horizon in the
// direction you look, so the far forest fades into the hills. Files: docs/models/forest/sky_<tod>_4k|2k.jpg
// (4K is ~32 MB on the graphics card each; only the two being shown are kept there).
// Nothing here changes how the track drives. While the pictures load (or if they can't), the old plain sky shows.
TUNING.forestSky = {
  on: 1,         // 0 = the old plain-colour sky
  bright: 1,     // the panorama's brightness
  sunLow: 16,    // lowest the sun's light may come from (degrees), so shadows stay readable
  moveSun: 1,    // 1 = the light follows the sun in each picture; 0 = the old fixed sun
  moon: 0.3,   // moonlight at night (share of the daytime sun)
  moonFill: 0.6, // soft sky light at night (share of the daytime sky light)
};
const FOREST_SKY = {
  tods: ['morning', 'midday', 'dusk', 'night'],
  // where the sun (moon at night) is in each picture: u across, elevation in degrees (tools/sky: sun.py)
  sunU: [0.6072, 0.5950, 0.6050, 0.5989], sunEl: [7.8, 47.9, 2.4, 17.1],
  // horizon colours round the compass (sRGB, 64 per picture), printed by tools/sky/forest_encode.py
  horizon: [[[129,138,138],[133,141,140],[139,146,144],[145,151,147],[154,155,148],[150,153,148],[155,156,150],[155,156,150],[158,158,150],[152,154,148],[144,149,145],[132,139,140],[128,135,138],[112,126,131],[109,122,130],[119,128,130],[108,120,125],[108,119,124],[108,118,122],[108,118,122],[114,121,123],[116,122,122],[120,124,122],[122,124,121],[130,129,122],[141,136,126],[148,142,129],[158,149,133],[171,160,138],[180,168,142],[181,168,142],[186,172,144],[190,174,144],[190,167,136],[199,174,138],[218,193,144],[228,206,150],[237,216,145],[236,208,125],[192,156,122],[157,139,127],[202,176,136],[174,151,130],[185,165,135],[187,165,134],[164,149,130],[164,151,132],[165,152,133],[156,144,128],[137,130,119],[116,117,114],[119,117,114],[93,103,110],[82,98,110],[88,104,114],[100,112,118],[102,116,121],[116,126,124],[119,126,124],[102,114,119],[91,112,122],[100,118,127],[121,133,135],[127,136,137]],[[93,111,104],[102,118,107],[94,115,106],[94,114,105],[97,116,106],[100,118,108],[102,120,109],[102,120,109],[101,119,108],[98,117,106],[94,113,104],[95,114,108],[96,113,106],[104,118,108],[95,112,108],[104,117,109],[96,111,106],[97,110,106],[94,108,105],[91,104,104],[91,102,104],[87,100,104],[94,104,106],[88,100,105],[108,114,115],[102,112,118],[104,112,120],[102,110,120],[106,113,122],[111,119,129],[109,120,132],[118,128,142],[128,137,148],[130,139,150],[129,138,150],[141,148,158],[134,145,159],[136,147,159],[131,141,154],[136,145,156],[131,141,154],[135,141,150],[124,132,142],[123,131,140],[116,126,136],[114,123,133],[110,120,130],[110,118,128],[108,114,124],[107,115,122],[96,106,114],[92,102,110],[96,106,109],[90,102,106],[96,106,105],[92,104,104],[95,108,104],[97,110,104],[90,104,101],[91,105,100],[96,112,103],[90,108,102],[92,108,101],[98,114,103]],[[74,75,65],[78,77,63],[78,76,61],[74,73,58],[78,74,53],[78,74,52],[76,74,52],[75,72,51],[76,72,48],[76,72,45],[72,69,43],[60,60,42],[62,62,41],[68,65,42],[56,56,41],[56,56,41],[55,54,41],[56,55,40],[54,54,40],[47,47,40],[46,46,40],[42,44,40],[46,46,40],[45,44,40],[48,46,44],[47,45,45],[54,52,53],[63,56,53],[66,58,54],[66,60,56],[82,69,62],[108,88,72],[195,152,86],[227,200,123],[240,223,150],[245,234,180],[247,239,195],[249,241,200],[249,242,205],[247,230,164],[248,230,160],[247,237,184],[244,232,173],[241,227,164],[238,220,153],[234,212,148],[224,193,124],[217,181,116],[210,174,117],[199,161,109],[187,147,103],[170,126,92],[156,114,85],[138,100,81],[123,91,78],[107,84,76],[94,79,75],[89,78,74],[84,75,70],[82,75,70],[85,79,72],[74,75,71],[76,72,66],[78,79,70]],[[27,35,42],[26,33,41],[24,33,42],[22,31,40],[25,34,42],[24,33,42],[24,34,43],[24,33,43],[28,38,47],[24,34,42],[24,33,42],[23,31,41],[23,31,41],[24,33,42],[22,30,41],[22,31,42],[22,30,40],[21,30,40],[21,29,40],[20,27,37],[17,23,32],[16,22,32],[17,23,32],[16,21,31],[16,21,31],[16,21,32],[18,24,35],[20,26,38],[25,31,45],[30,38,54],[32,39,55],[35,43,60],[40,49,67],[46,55,74],[52,61,81],[59,69,89],[70,80,101],[77,88,109],[76,86,108],[69,78,99],[59,68,88],[49,57,76],[43,51,69],[38,47,64],[36,44,62],[31,39,55],[29,37,52],[26,33,47],[25,32,45],[26,32,45],[22,28,40],[22,28,40],[22,28,39],[25,30,40],[32,37,43],[32,37,43],[29,34,41],[28,35,40],[24,31,39],[24,31,39],[26,33,39],[25,32,39],[25,33,40],[25,34,40]]],
  tex: [], mesh: null, mat: null, ready: 0, want: null, sunBase: null, lastTrack: null,
};
function forestSkyMat() {
  const U = {
    tA: { value: null }, tB: { value: null }, mixF: { value: 0 }, rotA: { value: 0 }, rotB: { value: 0 },
    tint: { value: new T.Color(1, 1, 1) }, sat: { value: 1 }, gain: { value: 1 }, expo: { value: 1 }, fancy: { value: 1 }, below: { value: new T.Color(0.5, 0.6, 0.7) },
  };
  const m = new T.ShaderMaterial({
    uniforms: U, depthWrite: false, depthTest: false, side: T.BackSide, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform sampler2D tA, tB; uniform float mixF, rotA, rotB, sat, gain, expo, fancy; uniform vec3 tint, below; varying vec3 vDir;
      vec3 pano(sampler2D t, vec3 d, float rot){ float u = fract(0.5 + atan(d.z, d.x) / 6.2831853 + rot); float v = 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.1415927; return texture2D(t, vec2(u, v)).rgb; }
      // undo the ACES curve the Fancy output applies afterwards, so the picture shows as it was graded
      vec3 unAces(vec3 y){ y = clamp(y, 0.0, 0.985); vec3 A = y * 0.983729 - 1.0, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537;
        return (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A); }
      void main(){ vec3 d = normalize(vDir);
        vec3 c = mix(pano(tA, d, rotA), pano(tB, d, rotB), mixF);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, sat) * tint * gain;
        if (d.y < -0.02) c = mix(c, below, smoothstep(-0.02, -0.12, d.y));
        if (fancy > 0.5) c = unAces(c) * 0.6 / expo;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  return m;
}
function forestSkyLoad() {
  const S = FOREST_SKY, size = settings.gfx === 'low' ? '2k' : '4k', loader = new T.TextureLoader();
  if (S.want === size) return; S.want = size; S.ready = 0;
  S.tods.forEach((n, i) => loader.load(`models/forest/sky_${n}_${size}.jpg`, t => {
    t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping;
    if (S.tex[i]) S.tex[i].dispose(); S.tex[i] = t; S.ready++;
  }, undefined, () => console.warn('forest sky: could not load', n)));
}
function forestSkyBuild() {
  const S = FOREST_SKY;
  if (!S.mat) S.mat = forestSkyMat();
  const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 24), S.mat);
  mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.visible = false; mesh.userData.dynamic = true; mesh.userData.forestSky = true;
  addTo(mesh); S.mesh = mesh;
  forestSkyLoad();
}
const forestSkyBaseKit = KITS.forest;
KITS.forest = function (def) {
  forestSkyBaseKit(def);
  try { forestSkyBuild(); } catch (e) { console.warn('forest sky:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); forestSkyTick(dt, t); };
};
// the horizon colour (linear, before tone mapping) in a direction, for the fog
const _fsH = [new T.Color(), new T.Color()], _fsC = new T.Color();
function forestSkyHorizon(i, u, out) {
  const H = FOREST_SKY.horizon && FOREST_SKY.horizon[i]; if (!H) return null;
  const n = H.length, x = (((u % 1) + 1) % 1) * n - 0.5, a = Math.floor(x), f = x - a, p = H[((a % n) + n) % n], q = H[(a + 1) % n];
  return out.setRGB((p[0] + (q[0] - p[0]) * f) / 255, (p[1] + (q[1] - p[1]) * f) / 255, (p[2] + (q[2] - p[2]) * f) / 255, T.SRGBColorSpace);
}
function forestUnAces(v) { // the same as the shader's unAces, for one channel
  const y = Math.min(0.985, Math.max(0, v)), A = y * 0.983729 - 1, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537;
  return (-B - Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A);
}
const _fsV = new T.Vector3(), _fsSun = new T.Vector3();
function forestSkyTick(dt, t) {
  const S = FOREST_SKY, C = TUNING.forestSky;
  if (!S.mesh || typeof forestOn !== 'function' || !forestOn()) return;
  if (typeof forestLookSeason === 'function') forestLookSeason();
  if (S.want !== (settings.gfx === 'low' ? '2k' : '4k')) forestSkyLoad();
  const on = C.on && S.ready >= S.tods.length && S.tex.every(Boolean);
  S.mesh.visible = !!on;
  if (!S.sunBase) S.sunBase = SUN_OFF.clone();
  const gAz = Math.atan2(S.sunBase.z, S.sunBase.x); // the track's own sun direction round the compass
  if (!on) { SUN_OFF.copy(S.sunBase); return; }
  const n = S.tods.length, v = ((forestDayClock.day % n) + n) % n, i = Math.floor(v), j = (i + 1) % n, f0 = v - i, f = f0 * f0 * (3 - 2 * f0);
  const U = S.mat.uniforms, rot = k => (S.sunU[k] - 0.5) - gAz / (Math.PI * 2);
  U.tA.value = S.tex[i]; U.tB.value = S.tex[j];
  // only the two pictures being shown stay on the graphics card (the K16 shares its memory): the others are
  // let go and uploaded again from the loaded picture when their turn comes
  S.tex.forEach((tx, k) => { if (k !== i && k !== j && tx.userData.onGpu) { tx.dispose(); tx.userData.onGpu = false; } });
  S.tex[i].userData.onGpu = S.tex[j].userData.onGpu = true; U.mixF.value = f; U.rotA.value = rot(i); U.rotB.value = rot(j);
  // seasons: autumn a touch warmer, winter paler and cooler
  const ss = forestSeason(), tw = k => [[1, 1, 1, 1], [1.06, 0.98, 0.88, 0.95], [0.97, 1.0, 1.06, 0.62]][FOREST_SEASONS.indexOf(k)] || [1, 1, 1, 1];
  const ta = tw(ss.a), tb = tw(ss.b), m4 = k => ta[k] + (tb[k] - ta[k]) * ss.e;
  // Firefly Hollow dims the sky round it, like the light
  const H = FOREST.hollow, cd = Math.hypot(camera.position.x - H.x, camera.position.z - H.z), dim = (1 - fsm(60, 160, cd)) * TUNING.forest.dusk;
  const fancy = settings.gfx === 'fancy';
  U.tint.value.setRGB(m4(0), m4(1), m4(2)); U.sat.value = m4(3); U.gain.value = C.bright * (1 - dim * 0.55);
  U.expo.value = Math.max(0.05, renderer.toneMappingExposure); U.fancy.value = fancy ? 1 : 0;
  // the sky ball sits round the camera, inside its far plane
  S.mesh.position.copy(camera.position); S.mesh.scale.setScalar(camera.far * 0.9);
  // fog: the horizon colour straight ahead of the camera (both pictures, blended), graded like the sky
  camera.getWorldDirection(_fsV);
  const cu = 0.5 + Math.atan2(_fsV.z, _fsV.x) / (Math.PI * 2);
  const ha = forestSkyHorizon(i, cu + rot(i), _fsH[0]), hb = forestSkyHorizon(j, cu + rot(j), _fsH[1]);
  if (ha && hb && scene.fog) {
    _fsC.copy(ha).lerp(hb, f).multiply(U.tint.value).multiplyScalar(U.gain.value);
    const l = 0.2126 * _fsC.r + 0.7152 * _fsC.g + 0.0722 * _fsC.b; _fsC.setRGB(l + (_fsC.r - l) * U.sat.value, l + (_fsC.g - l) * U.sat.value, l + (_fsC.b - l) * U.sat.value);
    { const l2 = 0.2126 * _fsC.r + 0.7152 * _fsC.g + 0.0722 * _fsC.b, cap = 0.8; if (l2 > cap) _fsC.multiplyScalar(cap / l2); } // (no white-out towards the sun)
    if (fancy) { const e = 0.6 / U.expo.value; _fsC.setRGB(forestUnAces(_fsC.r) * e, forestUnAces(_fsC.g) * e, forestUnAces(_fsC.b) * e); }
    scene.fog.color.copy(_fsC); U.below.value.copy(ha).lerp(hb, f);
    if (scene.background && scene.background.isColor) scene.background.copy(_fsC);
  }
  // the light comes from the sun in the picture (kept a little higher, so shadows stay short enough to read)
  if (C.moveSun) {
    const el = (S.sunEl[i] + (S.sunEl[j] - S.sunEl[i]) * f), e = Math.max(C.sunLow, el) * Math.PI / 180, r = S.sunBase.length();
    _fsSun.set(Math.cos(e) * Math.cos(gAz), Math.sin(e), Math.cos(e) * Math.sin(gAz)).multiplyScalar(r);
    SUN_OFF.copy(_fsSun);
  } else SUN_OFF.copy(S.sunBase);
  // moonlight: the night picture has a bright moon, so the woods keep a soft blue light instead of going black
  const nt = forestDay().night * TUNING.forest.night;
  if (nt > 0 && typeof fBase !== 'undefined' && fBase.sun != null) {
    sun.intensity = Math.max(sun.intensity, fBase.sun * C.moon * nt); hemi.intensity = Math.max(hemi.intensity, fBase.hemi * C.moonFill * nt);
  }
}
// leaving the forest puts the sun back where the other tracks expect it
if (typeof buildTrack === 'function') { const forestSkyBaseBuild = buildTrack; buildTrack = function (id) { if (FOREST_SKY.sunBase) SUN_OFF.copy(FOREST_SKY.sunBase); FOREST_SKY.mesh = null; return forestSkyBaseBuild.apply(this, arguments); }; }
window.__forestSky = FOREST_SKY;
