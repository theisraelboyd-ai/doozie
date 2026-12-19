// ---------- Starport's photoreal sky (Quentin 12-19: the backgrounds "top end", "incredibly immersive") ----------
// The far universe is rendered once, at film quality, in Blender (tools/sky/sky.py, on the K16's graphics
// chip) and shown here as a backdrop: the real Milky Way and stars (NASA SVS Deep Star Maps 2020, public
// domain; credit NASA/Goddard Space Flight Center Scientific Visualization Studio, Gaia DR2 ESA/Gaia/DPAC),
// our own 3D gas nebulae, the ringed giant, the ice world, the small purple moon and the sun, all in one
// equirectangular picture. It is an HDR picture squeezed into a JPG (tools/sky/encode.py), so bright stars
// and the sun still glow through the bloom. It hangs in the sky group, so it turns with the ring as before.
// The big nearby world stays a real sphere (it slides to the open side) but now wears Blender-made maps:
// continents, seas, ice, drifting clouds and city lights (tools/sky/world_maps.py), with the live day/night
// line and the thin blue air on top. Until the pictures arrive (or with TUNING.skyPhoto.on = 0) the old
// painted sky stays, so nothing is ever missing.
// Cost: one big sphere drawn first, no depth (cheaper than the dome, star points and planets it replaces).
// On again (B197 switched it off: the K16 ran out of memory with a Blender render beside it; 4K passed there, 21:20 12-19). ?skyphoto=0 turns it off, ?skyphoto=2|4|8 picks the size
TUNING.skyPhoto = { on: URLQ.get('skyphoto') === '0' ? 0 : 1, exposure: 2.2, env: 6, world: 1, sharp: 1, field: 0.25, big: 0, force: Number(URLQ.get('skyphoto')) || 0 };
// safety net: if the 3D ever crashes while the photo sky is up, this device goes back to the old sky and the
// page reloads by itself, instead of sitting on a white page (cleared with ?skyphoto=reset)
const SKYP_BAD = 'doozie-skyphoto-bad';
try { if (URLQ.get('skyphoto') === 'reset') localStorage.removeItem(SKYP_BAD); else if (localStorage.getItem(SKYP_BAD)) TUNING.skyPhoto.on = 0; } catch (e) { }
renderer.domElement.addEventListener('webglcontextlost', () => {
  if (!SKYP.ready) return;
  try { localStorage.setItem(SKYP_BAD, String(Date.now())); } catch (e) { }
  console.warn('graphics crashed with the photo sky up: back to the old sky on this device');
  setTimeout(() => location.reload(), 300);
});
TUNING_RANGES.skyPhoto = {
  on: [0, 1, 1, 'Starport: photo sky (0 = old painted sky)'],
  exposure: [0.2, 8, 0.1, 'Starport: sky brightness'],
  env: [0, 20, 0.5, 'Starport: sky reflections on the deck'],
  world: [0, 1, 1, 'Starport: Blender maps on the big world'],
  sharp: [0, 1, 1, 'Starport: keep the sky sharp (no depth blur)'],
};
const SKYP = { mesh: null, tex: null, size: null, env: null, old: [], worldMat: null, worldOld: null, ready: false, U: null };

// which picture: the 8K one only where it pays (Fancy, a big screen, a GPU that takes it)
function skypSize() {
  const max = renderer.capabilities.maxTextureSize || 4096, touch = matchMedia && matchMedia('(pointer: coarse)').matches;
  if (TUNING.skyPhoto.force) return [2, 4, 8].includes(TUNING.skyPhoto.force) ? TUNING.skyPhoto.force : 4;
  if (settings.gfx !== 'fancy') return 2;
  // (B195: the 8K sky + 8K world maps, ~450 MB of graphics memory, crashed the K16's GPU into a white page; 8K only by choice now)
  if (TUNING.skyPhoto.big && settings.gfx === 'fancy' && max >= 8192 && !touch && Math.max(innerWidth, innerHeight) * devicePixelRatio >= 1200) return 8;
  return 4;
}
const SKYP_VERT = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKYP_FRAG = `uniform sampler2D uSky; uniform float uExp; varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir);
    vec2 uv = vec2(0.5 + atan(d.z, d.x) * 0.15915494, 1.0 - acos(clamp(d.y, -1.0, 1.0)) * 0.31830989);
    vec3 r = pow(texture2D(uSky, uv).rgb, vec3(2.2));
    gl_FragColor = vec4(r / max(1.0 - r, 0.004) * uExp, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
function skypMat(tex, exp) {
  return new T.ShaderMaterial({ uniforms: { uSky: { value: tex }, uExp: { value: exp } }, vertexShader: SKYP_VERT, fragmentShader: SKYP_FRAG,
    side: T.BackSide, depthTest: false, depthWrite: false, fog: false });
}
function skypLoad(path, srgb) {
  return new Promise(res => new T.TextureLoader().load(MODELS.base + path, t => { if (srgb) t.colorSpace = T.SRGBColorSpace; res(t); }, undefined, () => res(null)));
}

const skypBaseKit = KITS.starport;
KITS.starport = function (def) {
  skypBaseKit(def);
  SKYP.ready = false; SKYP.mesh = null; SKYP.old = []; SKYP.worldMat = null;
  if (!TUNING.skyPhoto.on) return;
  try { skypBuild(); } catch (e) { console.warn('starport photo sky:', e); }
};
function skypBuild() {
  const S = STARPORT, sky = S.sky; if (!sky) return;
  const want = skypSize(), built = sky;
  const go = sz => skypLoad(`starport/sky_${sz}k.jpg`, false).then(t => t || (sz > 2 ? go(sz / 2) : null));
  go(want).then(tex => {
    if (!tex || STARPORT.sky !== built) return; // failed, or the track was rebuilt while it loaded
    tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; tex.magFilter = T.LinearFilter; tex.wrapS = T.RepeatWrapping; // (no mips: no seam line)
    SKYP.tex = tex;
    const m = new T.Mesh(new T.SphereGeometry(4800, 96, 48), skypMat(tex, TUNING.skyPhoto.exposure));
    m.renderOrder = -25; m.frustumCulled = false; m.userData.dynamic = true; m.name = 'photoSky';
    // the old painted sky goes (dome, star points, cartoon planets, the sun's glow sprites, which showed through
    // the big world); the world and its air stay. The sun is in the picture now, and glows through the lens below
    for (const o of sky.children) if (o !== S.world?.m && o !== S.world?.air) { SKYP.old.push(o); o.visible = false; }
    sky.add(m); SKYP.mesh = m;
    // the ring's faint force fields lit the whole sky blue (a veil over the stars): turn them right down
    if (S.ring) S.ring.g.traverse(o => { const mt = o.material; if (o.isMesh && mt && mt.blending === T.AdditiveBlending && mt.color && mt.color.getHex() === 0x5fc8ff && !mt.userData.skyp) { mt.userData.skyp = true; mt.opacity *= TUNING.skyPhoto.field; } });
    // the deck mirrors the real sky now: an environment map made from the same picture
    try {
      const es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(100, 48, 24), skypMat(tex, TUNING.skyPhoto.env)));
      const pm = new T.PMREMGenerator(renderer), rt = pm.fromScene(es, 0.03, 0.1, 1000); pm.dispose();
      SKYP.env = rt.texture; curTrack.env = SKYP.env; if (typeof applyGfx === 'function') applyGfx();
    } catch (e) { console.warn('photo sky reflections:', e); }
    SKYP.ready = true;
  });
  if (TUNING.skyPhoto.world && S.world) skypWorld(S.world, built, TUNING.skyPhoto.force ? want : 2); // (2K maps by default: light on graphics memory; the K16 runs short with Blender beside it)
}

// ---- the big world with Blender maps ----
const SKYP_WORLD_VERT = 'uniform mat3 uRot; varying vec2 vUv; varying vec3 vN; varying vec3 vVN; varying vec3 vV; void main(){ vUv = uv; vN = uRot * normal; vVN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
const SKYP_WORLD_FRAG = `uniform sampler2D uAlb; uniform sampler2D uAux; uniform vec3 uSun; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vVN; varying vec3 vV;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  void main(){
    vec2 uv = vec2(-vUv.x, vUv.y);                         // (the maps run the other way round to three's sphere)
    vec3 c = texture2D(uAlb, uv).rgb, ax = texture2D(uAux, uv).rgb;
    // fine detail the maps are too coarse for up close: a little grain in the land and wisps in the clouds
    vec2 q = uv * vec2(2048.0, 1024.0); float dn = n2(q) * 0.5 + n2(q * 2.3) * 0.3 + n2(q * 5.1) * 0.2;
    c *= 0.9 + 0.2 * dn;
    float cw = texture2D(uAux, uv + vec2(uT * 0.6, 0.0)).g; // clouds drift
    cw = clamp(cw * (0.85 + 0.3 * dn) - 0.04, 0.0, 1.0);
    float cs = texture2D(uAux, uv + vec2(uT * 0.6 + 0.0015, 0.0008)).g; // and cast a faint shadow
    vec3 n = normalize(vN), s = normalize(uSun);
    float l = dot(n, s), day = smoothstep(-0.12, 0.25, l);
    vec3 surf = mix(c * (1.0 - cs * 0.4), vec3(0.9, 0.92, 0.95), cw * 0.95);
    surf = max(mix(vec3(dot(surf, vec3(0.3, 0.59, 0.11))), surf, 1.25), 0.0);   // a touch richer colour
    vec3 lit = surf * (0.008 + 1.05 * day * (0.25 + 0.75 * max(l, 0.0)));
    // the terminator reddens a little, like a real sunset line seen from orbit
    lit *= mix(vec3(1.0), vec3(1.25, 0.8, 0.55), smoothstep(0.35, 0.0, l) * day);
    vec3 hv = normalize(s + normalize(vV));
    lit += vec3(1.0, 0.93, 0.8) * pow(max(dot(n, hv), 0.0), 80.0) * 1.6 * ax.r * (1.0 - cw) * day;   // sun glint off the sea
    float night = 1.0 - smoothstep(-0.18, 0.04, l);
    lit += vec3(1.0, 0.68, 0.32) * ax.b * 0.25 * 2.2 * (1.0 - cw * 0.85) * night;                       // city lights
    float edge = pow(1.0 - max(dot(normalize(vVN), normalize(vV)), 0.0), 6.0);
    lit = mix(lit, vec3(0.35, 0.6, 1.0) * (0.03 + day * 0.9), edge * (0.1 + 0.55 * day));
    gl_FragColor = vec4(lit, 1.0);
  }`;
function skypWorld(w, built, k) {
  Promise.all([skypLoad(`starport/world_albedo_${k}k.jpg`, true), skypLoad(`starport/world_aux_${k}k.jpg`, false)]).then(([alb, aux]) => {
    if (!alb || !aux || STARPORT.sky !== built) return;
    for (const t of [alb, aux]) { t.wrapS = T.RepeatWrapping; t.anisotropy = 4; }
    const U = w.U, mat = new T.ShaderMaterial({ uniforms: { uSun: U.uSun, uRot: U.uRot, uT: U.uT, uAlb: { value: alb }, uAux: { value: aux } },
      vertexShader: SKYP_WORLD_VERT, fragmentShader: SKYP_WORLD_FRAG, fog: false, depthTest: false, depthWrite: false });
    SKYP.worldOld = w.m.material; w.m.material = mat; SKYP.worldMat = mat;
  });
}

// live tuning, and the sky kept sharp (the depth blur would smear the stars into mush on this track)
const skypBaseDraw = draw;
draw = function () {
  const on = curTrack && curTrack.id === 'starport' && SKYP.ready;
  if (on && SKYP.mesh) SKYP.mesh.material.uniforms.uExp.value = TUNING.skyPhoto.exposure;
  if (typeof bokeh !== 'undefined') bokeh.enabled = !(on && TUNING.skyPhoto.sharp && !camFocus && state !== 'menu');
  skypBaseDraw();
};

// ---- the sun through a lens (Fancy): a soft star-burst streak on the sun and a line of faint coloured ghosts
// across the screen, fading as the sun leaves the middle, and gone while the ring or the world covers it ----
const SKYP_FL = { g: null, parts: [], ray: new T.Raycaster(), hidden: 0, n: 0, a: 0 };
function skypFlareTex(kind) {
  return lookTex(128, kind === 'streak' ? 32 : 128, (g, w, h) => {
    if (kind === 'streak') { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h); const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, w, h); return; }
    const r = g.createRadialGradient(64, 64, kind === 'ring' ? 40 : 0, 64, 64, 62);
    if (kind === 'ring') { r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); }
    else { r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.7, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}
function skypFlareBuild() {
  const g = new T.Group(); g.name = 'sunFlare'; g.userData.dynamic = true; scene.add(g); SKYP_FL.g = g; SKYP_FL.parts = [];
  const add = (kind, t, size, col, op) => { const m = new T.Sprite(new T.SpriteMaterial({ map: skypFlareTex(kind), color: col, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, fog: false, opacity: 0 }));
    m.renderOrder = 999; m.frustumCulled = false; g.add(m); SKYP_FL.parts.push({ m, t, size, op, kind }); };
  add('streak', 0, [1.4, 0.035], 0xbfd8ff, 0.55);  // the long thin lens streak through the sun
  add('dot', 0, [0.18, 0.18], 0xfff2dd, 0.5);      // the bloom of the sun itself
  for (const [t, s, c, o] of [[0.45, 0.05, 0x7fffd0, 0.18], [0.7, 0.11, 0x6f8cff, 0.12], [1.15, 0.07, 0xffb070, 0.16], [1.45, 0.2, 0x9f7fff, 0.08], [1.8, 0.13, 0x60e0ff, 0.1]])
    add(c === 0x9f7fff ? 'ring' : 'dot', t, [s, s], c, o);
}
function skypFlareTick() {
  const F = SKYP_FL, on = settings.gfx === 'fancy' && curTrack && curTrack.id === 'starport' && SKYP.ready && STARPORT.sky && state !== 'menu';
  if (!on) { if (F.g) F.g.visible = false; return; }
  if (!F.g || F.g.parent !== scene) skypFlareBuild();
  F.g.visible = true;
  const sky = STARPORT.sky; sky.updateMatrixWorld();
  const sunW = SUN_OFF.clone().normalize().multiplyScalar(4300).applyMatrix4(sky.matrixWorld), ndc = sunW.clone().project(camera);
  const inFront = ndc.z < 1 && Math.abs(ndc.x) < 1.3 && Math.abs(ndc.y) < 1.3;
  // covered? (the ring and the big world are the only big things between us and the sun) every few frames
  if (inFront && (F.n++ % 4 === 0)) {
    F.ray.set(camera.position, sunW.clone().sub(camera.position).normalize()); F.ray.far = 4300;
    const hits = F.ray.intersectObjects([STARPORT.ring && STARPORT.ring.g, STARPORT.world && STARPORT.world.m].filter(Boolean), true);
    F.hidden = hits.length ? 1 : 0;
  }
  const want = inFront && !F.hidden ? Math.max(0, 1 - Math.hypot(ndc.x, ndc.y) / 1.25) : 0;
  F.a += (want - F.a) * 0.15;
  // place each part on the line from the sun through the middle of the screen, a little in front of the camera
  const d = 5, hh = Math.tan(camera.fov * Math.PI / 360) * d, ww = hh * camera.aspect;
  for (const p of F.parts) {
    const x = ndc.x * (1 - p.t * 1.0) - ndc.x * p.t, y = ndc.y * (1 - p.t * 1.0) - ndc.y * p.t; // t 0 = on the sun, 1 = mirrored through the middle
    p.m.position.set(x * ww, y * hh, -d).applyMatrix4(camera.matrixWorld);
    p.m.scale.set(p.size[0] * hh * 2, p.size[1] * hh * 2, 1);
    p.m.material.opacity = p.op * F.a * (p.t ? 1 : 0.6 + 0.4 * F.a);
  }
}
const skypBaseDraw2 = draw;
draw = function () { try { skypFlareTick(); } catch (e) { } skypBaseDraw2(); };
// (for tools/look-shots.mjs pictures: where the sun is from the camera)
window.__skyp = { sunDir() { const s = STARPORT.sky; if (!s) return null; s.updateMatrixWorld(); const v = SUN_OFF.clone().normalize().applyQuaternion(s.getWorldQuaternion(new T.Quaternion())); return [v.x, v.y, v.z]; }, state: () => ({ ready: SKYP.ready, tex: SKYP.tex && SKYP.tex.image && SKYP.tex.image.width, world: !!SKYP.worldMat }) };
