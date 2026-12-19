// ---------- Sunfall Dunes: a Blender-rendered sky (Quentin 12-19: realistic backgrounds; the near props hold up next to it) ----------
// Four panoramas rendered in Blender (tools/sky/dunes_sky.py, Cycles): a physical desert sky over a far landscape
// of dune seas, red sandstone mesas and the three great pyramids, one for each time of day (dawn, midday, sunset,
// night) with the sun where the game's day clock (28-dunes.js) puts it. The sky dome cross-fades between them as
// the clock runs; the sun's disc, the sandstorm and the stars are still drawn on top by the dome's own shader.
//   - Fancy runs ACES tone mapping over everything: the dome undoes it, so the render shows as Blender made it.
//   - The fog takes each panorama's horizon colour (sky.json), so the near desert melts into the far one.
//   - The modelled props (34b-look-hd.js materials) get soft light and reflections from the same sky.
//   - Until the pictures arrive (or with no internet and nothing cached) the old painted dome stays.
// Files: docs/models/dunes/sky_<dawn|midday|sunset|night>_<3k|2k>.jpg + sky.json (tools/sky/dunes_encode.py).
TUNING.dunesSky = {
  on: true,        // use the rendered sky
  env: 0.55,       // how much the rendered sky lights and reflects on the modelled props
  envNight: 0.25,  // ... at night
  fogMix: 0.85,    // how far the fog takes the panorama's horizon colour (0 = the old fog colours)
  gain: 1.0,       // brightness of the panorama
};
const DSKY = { keys: ['dawn', 'midday', 'sunset', 'night'], tex: [], env: [], hor: [], ready: false, loading: false, mat: null, failed: false };
const dskyBaseKit = KITS.dunes;
KITS.dunes = function (def) {
  dskyBaseKit(def);
  try { dskyStart(); } catch (e) { console.warn('dunes sky:', e); }
};
function dskyTier() { return settings.gfx === 'fancy' ? '3k' : '2k'; }
// GPU memory (the K16's Radeon 680M shares RAM; Starport's 8k sky crashed it): four 3k pictures are about 72 MB,
// four 2k ones 32 MB, plus the small sky-light copies. All of it is freed as soon as another track is built.
function dskyFree() {
  DSKY.tex.forEach(t => t.dispose()); DSKY.env.forEach(e => e.dispose()); DSKY.tex = []; DSKY.env = []; DSKY.ready = false; DSKY.on = false;
  if (DSKY.u) { DSKY.u.tA.value = null; DSKY.u.tB.value = null; }
}
const dskyBaseBuild = buildTrack;
buildTrack = function (id) { if (id !== 'dunes' && (DSKY.ready || DSKY.tex.length)) dskyFree(); return dskyBaseBuild(id); };
function dskyStart() {
  const D = DUNES; if (!TUNING.dunesSky.on || !D.sky) return;
  if (DSKY.ready && DSKY.tier === dskyTier()) { dskyApplyMat(); return; }
  if (DSKY.loading) return;
  DSKY.loading = true; DSKY.tier = dskyTier();
  const base = (typeof MODELS !== 'undefined' ? MODELS.base : 'models/') + 'dunes/', ld = new T.TextureLoader();
  const one = url => new Promise((res, rej) => ld.load(url, res, undefined, rej));
  const json = fetch(base + 'sky.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  Promise.all([json, ...DSKY.keys.map(k => one(`${base}sky_${k}_${DSKY.tier}.jpg`))]).then(([info, ...tex]) => {
    DSKY.loading = false;
    if (!curTrack || curTrack.id !== 'dunes') { tex.forEach(t => t.dispose()); return; }
    for (const t of tex) { t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.wrapS = T.RepeatWrapping; }
    DSKY.tex.forEach(t => t.dispose()); DSKY.tex = tex;
    DSKY.hor = DSKY.keys.map(k => { const h = info[k] && info[k].horizon; return h ? new T.Color().setRGB(h[0], h[1], h[2], T.SRGBColorSpace) : null; });
    // soft sky light for the props: one prefiltered copy of each panorama
    DSKY.env.forEach(e => e.dispose()); DSKY.env = [];
    try { const pm = new T.PMREMGenerator(renderer); for (const t of tex) DSKY.env.push(pm.fromEquirectangular(t)); pm.dispose(); } catch (e) { DSKY.env = []; }
    DSKY.ready = true;
    if (curTrack && curTrack.id === 'dunes') dskyApplyMat();
  }).catch(e => { DSKY.loading = false; DSKY.failed = true; console.warn('dunes sky: pictures not loaded, keeping the painted sky', e && e.message); });
}
// the dome's new material: the panoramas, blended by the clock, with the old sun disc, storm and night on top
function dskyApplyMat() {
  const D = DUNES; if (!D.sky || !DSKY.ready) return;
  const U = D.skyU;
  if (!DSKY.mat) {
    const inM = new T.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777);
    const outM = new T.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
    DSKY.u = { tA: { value: null }, tB: { value: null }, mixF: { value: 0 }, aces: { value: 1 }, expo: { value: 1 }, gain: { value: 1 },
      inInv: { value: inM.clone().invert() }, outInv: { value: outM.clone().invert() } };
    DSKY.mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { ...U, ...DSKY.u },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 sun,sc,sunC;uniform float storm,glow,night,mixF,aces,expo,gain;uniform sampler2D tA,tB;uniform mat3 inInv,outInv;
      vec3 unRRT(vec3 y){ y=clamp(y,0.,0.93); vec3 A=0.983729*y-1.,B=0.432951*y-0.0245786,C=0.238081*y+0.000090537; return (-B-sqrt(max(B*B-4.*A*C,0.)))/(2.*A); }
      void main(){vec3 n=normalize(d);
        vec2 uv=vec2(0.5+atan(n.z,n.x)/6.2831853,0.5+asin(clamp(n.y,-1.,1.))/3.1415927);
        vec3 c=mix(texture2D(tA,uv).rgb,texture2D(tB,uv).rgb,mixF)*gain;
        float s=max(dot(n,sun),0.);c+=sunC*pow(s,mix(900.,2500.,night))*mix(4.,2.5,night)*(1.-storm)*step(0.,n.y);
        c=mix(c,sc*(.85+.25*n.y)*mix(1.,.25,night),storm);
        if(aces>0.5){ c=outInv*c; c=unRRT(c); c=inInv*c; c=max(c,0.)/(expo/0.6); }
        gl_FragColor=vec4(c,1.);}` });
  }
  D.sky.material = DSKY.mat;
  // the old far mesas and painted pyramids: the panorama has its own
  const LD = typeof LOOK_DUNES !== 'undefined' ? LOOK_DUNES : null;
  if (LD) { for (const m of LD.mesas || []) m.visible = false; if (LD.horizon) LD.horizon.visible = false; }
  if (LD && LD.hdMats && DSKY.env.length) for (const m of LD.hdMats) { m.envMap = DSKY.env[1].texture; m.envMapIntensity = TUNING.dunesSky.env; m.needsUpdate = true; }
  DSKY.on = true;
}
// each frame (after the day clock has set the old sky): pick the two panoramas, the fog, the props' sky light
const dskyBaseApply = dunesApplyDay;
dunesApplyDay = function (x, st) {
  const night = dskyBaseApply(x, st);
  if (!DSKY.on || !curTrack || curTrack.id !== 'dunes' || DUNES.sky.material !== DSKY.mat) return night;
  const n = 4, xx = ((x % n) + n) % n, i = Math.floor(xx), f0 = xx - i, f = f0 * f0 * (3 - 2 * f0), j = (i + 1) % n, U = DSKY.u, C = TUNING.dunesSky;
  U.tA.value = DSKY.tex[i]; U.tB.value = DSKY.tex[j]; U.mixF.value = f; U.gain.value = C.gain;
  const fancy = settings.gfx === 'fancy'; U.aces.value = fancy && renderer.toneMapping === T.ACESFilmicToneMapping ? 1 : 0; U.expo.value = renderer.toneMappingExposure;
  if (DSKY.hor[i] && DSKY.hor[j]) {
    // the fog is in the scene's (tone-mapped) light: aim it at the horizon colour as it will look on screen
    const h = new T.Color().copy(DSKY.hor[i]).lerp(DSKY.hor[j], f);
    if (U.aces.value) dskyUnACES(h, renderer.toneMappingExposure);
    const sandy = new T.Color(0xb98552).multiplyScalar(1 - night * 0.75);
    h.lerp(sandy, st);
    scene.fog.color.lerp(h, C.fogMix); scene.background.copy(scene.fog.color);
  }
  const LD = typeof LOOK_DUNES !== 'undefined' ? LOOK_DUNES : null;
  if (LD && LD.hdMats && DSKY.env.length) { const e = DSKY.env[f < 0.5 ? i : j].texture, k = (C.env + (C.envNight - C.env) * night) * (1 - st * 0.6);
    for (const m of LD.hdMats) { m.envMap = e; m.envMapIntensity = k; } }
  return night;
};
// the colour that ACES (at this exposure) turns into c: so fog drawn through the tone mapping lands on the panorama's
const _dskyM = { inInv: new T.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777).invert(), outInv: new T.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert() };
function dskyUnACES(c, expo) {
  const v = new T.Vector3(c.r, c.g, c.b).applyMatrix3(_dskyM.outInv);
  const un = y => { y = Math.max(0, Math.min(0.93, y)); const A = 0.983729 * y - 1, B = 0.432951 * y - 0.0245786, C = 0.238081 * y + 0.000090537; return (-B - Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A); };
  v.set(un(v.x), un(v.y), un(v.z)).applyMatrix3(_dskyM.inInv).multiplyScalar(0.6 / expo);
  c.setRGB(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z)); return c;
}
// switching graphics mode picks the other picture size next time the track is built; tests read this
window.__dskyInfo = () => ({ ready: DSKY.ready, on: !!DSKY.on, failed: DSKY.failed, tier: DSKY.tier, env: DSKY.env.length, mat: !!(DUNES.sky && DUNES.sky.material === DSKY.mat) });
