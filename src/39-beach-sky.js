// ---------- Tsunami Beach photo sky (Quentin 12-21: "backgrounds need a full detailed pass") ----------
// One 360 panorama made in Blender (tools/sky/beach_sky.py): a real photographed holiday sky full of cumulus
// (Poly Haven "sunflowers" pure sky, CC0) over an open sea that reflects it out to a crisp horizon, rocky islands,
// a long green coast of downs and white cliffs behind the town, a far headland and a few distant sails. It is
// turned so its sun sits where the game's sun is (SUN_OFF), so the light, the shadows and the glare agree.
// The game's own sea fades into the panorama's sea; the fog takes the colour of the far haze in the direction
// you look (a mix of the sky just above the horizon and the sea just below it, TUNING.beachSky.fogSea), and the
// reflections in the sea, the wave and every shiny prop come from the same picture (PMREM env).
// The old painted dome, the puffy clouds and the three cone islands are hidden once the picture is in.
// Files: docs/models/beach/sky_4k|2k.jpg (4K on Fancy/Simple, 2K on Low). Nothing here changes how the track drives.
TUNING.beachSky = {
  on: 1,        // 0 = the old painted sky
  bright: 1,    // the panorama's brightness
  fogSea: 0.8,  // the fog's colour: 0 = the sky's haze just above the horizon, 1 = the sea's just below
  env: 1,       // reflections from the photo sky (Fancy)
};
TUNING_RANGES.beachSky = { bright: [0.5, 1.6, 0.05, 'Beach sky: brightness'], fogSea: [0, 1, 0.05, 'Beach sky: fog toward the sea colour'] };
const BEACH_SKY = {
  // sRGB colours round the compass (64), printed by tools/sky/beach_encode.py: the haze ~4 degrees up, and the sea 1-2 degrees under the horizon
  horizon: [[156,159,132],[150,151,114],[101,110,67],[94,106,59],[123,125,67],[148,150,102],[99,110,59],[109,121,80],[165,177,173],[161,175,174],[155,171,169],[167,175,169],[159,168,163],[160,169,164],[153,168,166],[159,168,163],[153,165,162],[154,169,168],[154,169,168],[158,167,162],[161,170,164],[153,164,162],[167,173,169],[161,168,163],[164,169,162],[165,169,163],[169,174,168],[166,171,165],[164,172,166],[167,176,171],[167,173,166],[161,166,159],[148,157,149],[141,150,144],[149,157,149],[154,160,152],[155,163,156],[147,155,148],[157,163,156],[167,170,160],[158,166,160],[154,162,156],[165,168,158],[149,155,149],[142,150,146],[153,160,154],[167,171,163],[180,182,171],[147,158,156],[179,180,169],[168,173,165],[193,193,181],[167,173,167],[169,175,168],[196,198,189],[210,208,192],[215,212,197],[199,201,189],[213,211,194],[207,205,192],[184,187,175],[197,195,170],[165,171,154],[177,177,152]],
  sea: [[116,137,126],[114,136,124],[103,127,116],[101,127,117],[99,126,118],[101,129,123],[112,134,121],[117,139,124],[107,135,119],[98,133,117],[102,141,135],[117,152,155],[108,146,145],[101,136,125],[97,135,127],[103,141,146],[112,147,151],[110,148,152],[104,140,130],[98,134,125],[109,143,141],[114,148,152],[116,149,154],[115,148,150],[123,152,153],[119,149,147],[122,153,156],[121,152,154],[124,153,151],[115,148,146],[111,145,145],[108,140,142],[110,141,141],[109,141,141],[113,143,142],[109,141,140],[111,142,143],[107,139,141],[107,139,141],[108,139,137],[110,140,136],[114,142,135],[116,142,132],[113,141,133],[117,143,136],[116,144,141],[118,146,143],[123,149,146],[129,154,151],[132,156,153],[130,155,152],[148,167,161],[142,162,147],[127,151,133],[135,157,140],[142,161,145],[141,159,143],[151,165,144],[143,160,143],[133,153,139],[125,146,135],[122,145,135],[124,147,140],[124,145,135]],
};
function beachSkyMat() {
  const U = { tex: { value: null }, gain: { value: 1 }, expo: { value: 1 }, fancy: { value: 1 } };
  return new T.ShaderMaterial({
    uniforms: U, depthWrite: false, depthTest: false, side: T.BackSide, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform sampler2D tex; uniform float gain, expo, fancy; varying vec3 vDir;
      vec3 unAces(vec3 y){ y = clamp(y, 0.0, 0.985); vec3 A = y * 0.983729 - 1.0, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537;
        return (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A); }
      void main(){ vec3 d = normalize(vDir);
        float u = fract(0.5 + atan(d.z, d.x) / 6.2831853), v = 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.1415927;
        vec3 c = texture2D(tex, vec2(u, v)).rgb * gain;
        if (fancy > 0.5) c = unAces(c) * 0.6 / expo;
        gl_FragColor = vec4(c, 1.0); }`,
  });
}
function beachSkyLoad() {
  const S = BEACH_SKY, size = settings.gfx === 'low' ? '2k' : '4k';
  if (S.want === size) return; S.want = size; S.ready = false;
  new T.TextureLoader().load(`models/beach/sky_${size}.jpg`, t => {
    t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping;
    if (S.tex) S.tex.dispose(); S.tex = t; S.ready = true;
    if (S.env) S.env.dispose(); S.env = null;
    try { const pm = new T.PMREMGenerator(renderer); S.env = pm.fromEquirectangular(t).texture; pm.dispose(); } catch (e) { S.env = null; }
  }, undefined, () => { S.failed = true; console.warn('beach sky: could not load', size); });
}
const beachSkyBaseKit = KITS.beach;
KITS.beach = function (def) {
  beachSkyBaseKit(def);
  try {
    const S = BEACH_SKY; if (!S.mat) S.mat = beachSkyMat();
    const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 24), S.mat);
    mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.visible = false; mesh.userData.dynamic = true; addTo(mesh); S.mesh = mesh;
    beachSkyLoad();
  } catch (e) { console.warn('beach sky:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); beachSkyTick(); };
};
const _bsC = [new T.Color(), new T.Color()], _bsV = new T.Vector3();
function beachSkyCol(list, u, out) {
  const n = list.length, x = (((u % 1) + 1) % 1) * n - 0.5, a = Math.floor(x), f = x - a, p = list[((a % n) + n) % n], q = list[(a + 1) % n];
  return out.setRGB((p[0] + (q[0] - p[0]) * f) / 255, (p[1] + (q[1] - p[1]) * f) / 255, (p[2] + (q[2] - p[2]) * f) / 255, T.SRGBColorSpace);
}
function beachSkyUnAces(v) { const y = Math.min(0.985, Math.max(0, v)), A = y * 0.983729 - 1, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537; return (-B - Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A); }
function beachSkyTick() {
  const S = BEACH_SKY, C = TUNING.beachSky, B = BEACH;
  if (!S.mesh || !curTrack || curTrack.theme !== 'beach') return;
  if (S.want !== (settings.gfx === 'low' ? '2k' : '4k')) beachSkyLoad();
  const on = !!(C.on && S.ready && S.tex);
  S.mesh.visible = on;
  // the old painted sky, its clouds and the cone islands give way to the photo
  for (const o of [B.clouds, B.islands, B.floor]) if (o) o.visible = !on;
  if (B.waterU) { B.waterU.uPanoOn.value = on ? 1 : 0; if (on) { B.waterU.uPano.value = S.tex; B.waterU.uPanoK.value.set(C.bright / Math.max(0.05, renderer.toneMappingExposure), settings.gfx === 'fancy' ? 1 : 0); } }
  trackGroup.children.forEach(o => { if (o.renderOrder === -10 && o.material && o.material.vertexColors && o.material.side === T.BackSide) o.visible = !on; });
  if (!on) return;
  const fancy = settings.gfx === 'fancy', U = S.mat.uniforms;
  U.tex.value = S.tex; U.gain.value = C.bright; U.expo.value = Math.max(0.05, renderer.toneMappingExposure); U.fancy.value = fancy ? 1 : 0;
  S.mesh.position.copy(camera.position); S.mesh.scale.setScalar(camera.far * 0.9);
  // the fog: the far haze straight ahead
  camera.getWorldDirection(_bsV);
  const u = 0.5 + Math.atan2(_bsV.z, _bsV.x) / (Math.PI * 2);
  if (scene.fog) {
    const c = beachSkyCol(S.horizon, u, _bsC[0]);
    if (S.sea) c.lerp(beachSkyCol(S.sea, u, _bsC[1]), C.fogSea);
    c.multiplyScalar(C.bright);
    if (fancy) { const e = 0.6 / U.expo.value; c.setRGB(beachSkyUnAces(c.r) * e, beachSkyUnAces(c.g) * e, beachSkyUnAces(c.b) * e); }
    scene.fog.color.copy(c);
    if (scene.background && scene.background.isColor) scene.background.copy(c);
  }
  // reflections from the photo
  if (S.env && C.env && fancy && curTrack.env !== S.env) { curTrack.env = S.env; if (scene.environment) scene.environment = S.env; }
}
// leaving the beach lets go of the picture on the graphics card (the K16 shares its memory)
if (typeof buildTrack === 'function') { const beachSkyBaseBuild = buildTrack; buildTrack = function (id) { BEACH_SKY.mesh = null; return beachSkyBaseBuild.apply(this, arguments); }; }
window.__beachSky = BEACH_SKY;
// the first track was built before the beach's hooks and look files loaded (03-z): build it again with them
// (41-beach-polish.js, the last beach file, builds the first beach again once everything is loaded)
