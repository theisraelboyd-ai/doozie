// ---------- Weapon effects in the stylised look (Quentin 12-19 picked "view 3" of the look comparison) ----------
// Missiles get a modelled body, a hot exhaust and a white smoke trail; the machine gun fires bright tracers
// with a muzzle flash and sparks where they land; the flamethrower is layered fire that cools from white to
// red; explosions are a fireball, rolling smoke, a dust ring, sparks and bouncing debris, with a soft scorch.
// All the soft stuff is one particle system (two draw calls: glowing and plain), so it's cheap on the K16.
// Every effect follows the objects joined laptops also see (shot meshes, the flame attachment, boomFx), so
// they look the same on every screen. TUNING.fx.on = 0 brings back the old effects.
TUNING.fx = { on: 1, amount: 1, size: 1, smoke: 1, maxParticles: 2600 };
TUNING_RANGES.fx = {
  on: [0, 1, 1, 'Stylised weapon effects (0 = old)'], amount: [0.2, 2, 0.1, 'Effect particles (amount)'],
  size: [0.5, 2, 0.1, 'Effect size'], smoke: [0, 2, 0.1, 'Smoke amount'],
};
function fxStyled() { return !!TUNING.fx.on; }

// ----- the particle system -----
// one picture with three soft shapes side by side: a glow dot, a smoke puff and a lick of fire
const FX_TEX = (() => {
  const c = document.createElement('canvas'); c.width = 384; c.height = 128; const x = c.getContext('2d');
  const blob = (cx, cy, r, a0, a1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a0})`); g.addColorStop(0.6, `rgba(255,255,255,${a1})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  blob(64, 64, 62, 1, 0.35);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.save(); x.beginPath(); x.rect(128, 0, 128, 128); x.clip();
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, r = rnd() * 30; blob(192 + Math.cos(a) * r, 64 + Math.sin(a) * r, 14 + rnd() * 20, 0.32, 0.12); }
  x.restore(); x.save(); x.beginPath(); x.rect(256, 0, 128, 128); x.clip();
  for (let i = 0; i < 18; i++) { const a = rnd() * 6.28, r = rnd() * 22; blob(320 + Math.cos(a) * r, 64 + Math.sin(a) * r, 16 + rnd() * 20, 0.5, 0.15); }
  x.restore();
  const t = new T.CanvasTexture(c); return t;
})();
const FX_KIND = { glow: 0, puff: 1, fire: 2 };
function fxSystem(additive, cap) {
  const geo = new T.BufferGeometry();
  const A = { pos: new Float32Array(cap * 3), size: new Float32Array(cap), col: new Float32Array(cap * 3), alpha: new Float32Array(cap), tex: new Float32Array(cap), rot: new Float32Array(cap) };
  geo.setAttribute('position', new T.BufferAttribute(A.pos, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('aSize', new T.BufferAttribute(A.size, 1).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('aColor', new T.BufferAttribute(A.col, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new T.BufferAttribute(A.alpha, 1).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('aTex', new T.BufferAttribute(A.tex, 1).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('aRot', new T.BufferAttribute(A.rot, 1).setUsage(T.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const mat = new T.ShaderMaterial({
    // (Starport draws its world bent round the halo, src/28-starport.js: the particles bend the same way)
    uniforms: Object.assign({ uMap: { value: FX_TEX }, uScale: { value: 400 }, uBendOn: typeof BEND !== 'undefined' ? BEND.on : { value: 0 }, uBendC: typeof BEND !== 'undefined' ? BEND.c : { value: new T.Vector2() }, uBendR: typeof BEND !== 'undefined' ? BEND.r : { value: 1 } }, T.UniformsLib.fog),
    vertexShader: `uniform float uScale, uBendOn, uBendR; uniform vec2 uBendC; attribute float aSize, aAlpha, aTex, aRot; attribute vec3 aColor;
      varying vec3 vColor; varying float vAlpha, vTex, vRot; varying float vFogDepth;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0);
        if (uBendOn > 0.5) { float a = (w.x - uBendC.x) / uBendR, rad = uBendR - (w.y - uBendC.y); w.x = uBendC.x + rad * sin(a); w.y = uBendC.y + uBendR - rad * cos(a); }
        vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uScale / max(0.1, -mv.z); vColor = aColor; vAlpha = aAlpha; vTex = aTex; vRot = aRot; vFogDepth = -mv.z; }`,
    fragmentShader: `uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha, vTex, vRot; varying float vFogDepth;
      #ifdef USE_FOG
        uniform vec3 fogColor; uniform float fogNear, fogFar, fogDensity;
      #endif
      void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vRot), s = sin(vRot); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
        if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) discard;
        float a = texture2D(uMap, vec2((vTex + p.x) / 3.0, 1.0 - p.y)).a * vAlpha; if (a < 0.004) discard;
        vec3 col = vColor; float f = 0.0;
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            f = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            f = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
        #endif
        ${additive ? 'a *= 1.0 - f;' : '#ifdef USE_FOG\n col = mix(col, fogColor, f);\n #endif'}
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true, blending: additive ? T.AdditiveBlending : T.NormalBlending,
  });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = additive ? 6 : 5;
  const _v = new T.Vector4();
  pts.onBeforeRender = (r, sc, cam) => { r.getCurrentViewport(_v); mat.uniforms.uScale.value = _v.w / (2 * Math.tan((cam.fov || 50) * Math.PI / 360)); };
  return { pts, geo, A, cap, n: 0, P: [] };
}
const FX = { add: fxSystem(true, 1600), norm: fxSystem(false, 1200), debris: [], trails: new Set(), bullets: new Set(), flames: new Set(), added: false };
const _fc0 = new T.Color(), _fc1 = new T.Color();
// one particle. o: {x,y,z, vx,vy,vz, life, s0,s1 (sizes, m), c0,c1 (colours), a0,a1 (opacity), kind, add, drag, grav}
function fxEmit(o) {
  const sys = o.add ? FX.add : FX.norm;
  if (sys.P.length >= Math.min(sys.cap, TUNING.fx.maxParticles)) return;
  if (!FX.added) { scene.add(FX.add.pts); scene.add(FX.norm.pts); FX.added = true; }
  const k = TUNING.fx.size;
  sys.P.push({ x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, t: 0, life: o.life, s0: o.s0 * k, s1: o.s1 * k,
    c0: _fc0.set(o.c0 ?? 0xffffff).clone(), c1: _fc1.set(o.c1 ?? o.c0 ?? 0xffffff).clone(), a0: o.a0 ?? 1, a1: o.a1 ?? 0,
    kind: FX_KIND[o.kind || 'puff'], drag: o.drag ?? 1, grav: o.grav || 0, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 2 });
}
const fxR = (a, b) => a + Math.random() * (b - a);
const fxCount = n => Math.max(1, Math.round(n * TUNING.fx.amount));
function fxStep(sys, dt) {
  const A = sys.A, P = sys.P; let n = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; p.t += dt; if (p.t >= p.life) continue;
    const dr = Math.pow(p.drag, dt); p.vx *= dr; p.vy = p.vy * dr + p.grav * dt; p.vz *= dr;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
    const u = p.t / p.life, e = 1 - (1 - u) * (1 - u), cu = Math.min(1, u * 1.4);
    A.pos[n * 3] = p.x; A.pos[n * 3 + 1] = p.y; A.pos[n * 3 + 2] = p.z;
    A.size[n] = p.s0 + (p.s1 - p.s0) * e; A.alpha[n] = p.a0 + (p.a1 - p.a0) * u; A.tex[n] = p.kind; A.rot[n] = p.rot;
    A.col[n * 3] = p.c0.r + (p.c1.r - p.c0.r) * cu; A.col[n * 3 + 1] = p.c0.g + (p.c1.g - p.c0.g) * cu; A.col[n * 3 + 2] = p.c0.b + (p.c1.b - p.c0.b) * cu;
    P[n++] = p;
  }
  P.length = n; sys.geo.setDrawRange(0, n);
  for (const a of Object.values(sys.geo.attributes)) a.needsUpdate = true;
}
// flying debris: little dark chunks that bounce on the road
const FX_DEB = { geo: new T.BoxGeometry(1, 1, 1), mat: new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.8, metalness: 0.3 }) };
function fxDebris(x, y, z, n, sp) {
  for (let i = 0; i < n; i++) {
    let d = FX.debris.find(q => !q.live);
    if (!d) { if (FX.debris.length >= 60) return; d = { m: new T.Mesh(FX_DEB.geo, FX_DEB.mat), v: new T.Vector3() }; d.m.castShadow = true; scene.add(d.m); FX.debris.push(d); }
    if (!d.m.parent) scene.add(d.m);
    const a = Math.random() * 6.28, s = fxR(0.3, 1) * sp;
    d.live = true; d.t = 0; d.life = 2.2; d.floor = y; d.m.visible = true; d.m.position.set(x, y + 1, z);
    d.m.scale.set(fxR(0.12, 0.35), fxR(0.06, 0.2), fxR(0.12, 0.4)); d.v.set(Math.cos(a) * s, fxR(5, 11), Math.sin(a) * s);
  }
}

// ----- explosions -----
const FX_SCORCH = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,255,255,.25)'; const a = rnd() * 6.28, r = 20 + rnd() * 38; x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + rnd() * 5, 0, 6.28); x.fill(); }
  return new T.CanvasTexture(c);
})();
function fxBoom(x, y, z, R) {
  const k = Math.max(0.5, Math.min(3.5, R / 8)), sm = TUNING.fx.smoke;
  for (let i = 0; i < fxCount(16); i++) fxEmit({ add: true, kind: 'fire', x: x + fxR(-0.8, 0.8) * k, y: y + fxR(0.4, 1.6) * k, z: z + fxR(-0.8, 0.8) * k, vx: fxR(-5, 5), vy: fxR(-1.5, 8.5), vz: fxR(-5, 5), drag: 0.08, life: fxR(0.55, 1.0), s0: 1, s1: fxR(3.2, 5.5) * k, c0: 0xffc040, c1: 0xff3a00, a0: 0.7 });
  fxEmit({ add: true, kind: 'glow', x, y: y + 1.2, z, life: 0.2, s0: 2, s1: 8 * k, c0: 0xfff0d0, c1: 0xff9040, a0: 0.8 });
  for (let i = 0; i < fxCount(9 * sm); i++) fxEmit({ kind: 'puff', x: x + fxR(-1.2, 1.2) * k, y: y + fxR(0.8, 2.4) * k, z: z + fxR(-1.2, 1.2) * k, vx: fxR(-1.5, 1.5), vy: fxR(2, 4.5), vz: fxR(-1.5, 1.5), drag: 0.35, life: fxR(1.6, 2.8), s0: 1.5, s1: fxR(5, 8) * k, c0: 0x8a8a92, c1: 0xe8ecf2, a0: 0.6 });
  for (let i = 0; i < fxCount(16); i++) { const a = i / 16 * 6.28; fxEmit({ kind: 'puff', x: x + Math.cos(a), y: y + 0.4, z: z + Math.sin(a), vx: Math.cos(a) * 11 * k, vy: 0.6, vz: Math.sin(a) * 11 * k, drag: 0.05, life: 1.1, s0: 1, s1: 3.2 * k, c0: 0xe6dccb, c1: 0xf3eee6, a0: 0.6 }); }
  for (let i = 0; i < fxCount(26); i++) { const a = Math.random() * 6.28, s = fxR(6, 18); fxEmit({ add: true, kind: 'glow', x, y: y + 1, z, vx: Math.cos(a) * s, vy: fxR(4, 14), vz: Math.sin(a) * s, grav: -18, drag: 0.4, life: fxR(0.5, 1.1), s0: 0.35, s1: 0.15, c0: 0xffe9a0, c1: 0xff6a00, a1: 0.2 }); }
  fxDebris(x, y, z, fxCount(8), 9 * Math.sqrt(k));
}
const _fxBoomFx = boomFx;
boomFx = function (x, y, z, R, color) {
  if (!fxStyled()) return _fxBoomFx.apply(this, arguments);
  const W = TUNING.weapons, f = W.flash, r = W.ring; W.flash = 0; W.ring = 0; // keep only the game's scorch mark...
  try { _fxBoomFx.apply(this, arguments); } finally { W.flash = f; W.ring = r; }
  for (const q of fxList) if (q.kind === 'scorch' && q.m.material.map !== FX_SCORCH) { q.m.material.map = FX_SCORCH; q.m.material.needsUpdate = true; } // ...with soft edges
  if (f > 0) fxBoom(x, y, z, R * Math.max(0.6, f));
};

// ----- missiles: a modelled body (white, orange nose and band, dark fins) instead of the glowing cone -----
const _fxOldMissile = { geo: shotGeo.missile, mat: shotMat.missile, homing: shotMat.homing, bullet: shotGeo.bullet, bulletMat: shotMat.bullet };
const FX_MISSILE = (() => {
  const s = 1.6, parts = [
    [new T.CylinderGeometry(0.1 * s, 0.1 * s, 1.1 * s, 14), 0xf4f4f0, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]],
    [new T.ConeGeometry(0.1 * s, 0.32 * s, 14), 0xff6a1a, [0, 0, 0.71 * s], [1, 1, 1], [Math.PI / 2, 0, 0]],
    [new T.CylinderGeometry(0.102 * s, 0.102 * s, 0.1 * s, 14), 0xff6a1a, [0, 0, 0.3 * s], [1, 1, 1], [Math.PI / 2, 0, 0]],
    [new T.SphereGeometry(0.09 * s, 10, 8), 0xffd080, [0, 0, -0.56 * s], [1, 1, 1], [0, 0, 0], 1],
  ];
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; parts.push([new T.BoxGeometry(0.02 * s, 0.34 * s, 0.26 * s), 0x2a2d31, [Math.sin(a) * 0.14 * s, Math.cos(a) * 0.14 * s, -0.42 * s], [1, 1, 1], [0, 0, -a]]); }
  return lookGeo(parts);
})();
const FX_MAT = {
  missile: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.35 }),
  homing: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.35, color: 0xffb3b3, emissive: 0x5a0000 }),
  tracer: new T.MeshBasicMaterial({ color: new T.Color(3.2, 2.7, 1.6) }),
};
const FX_TRACER = new T.CylinderGeometry(0.08, 0.08, 2.6, 6).rotateX(Math.PI / 2);
function fxSwapShots() {
  const on = fxStyled();
  shotGeo.missile = on ? FX_MISSILE : _fxOldMissile.geo; shotMat.missile = on ? FX_MAT.missile : _fxOldMissile.mat; shotMat.homing = on ? FX_MAT.homing : _fxOldMissile.homing;
  shotGeo.bullet = on ? FX_TRACER : _fxOldMissile.bullet; shotMat.bullet = on ? FX_MAT.tracer : _fxOldMissile.bulletMat;
}
fxSwapShots();
// every missile, homing missile and bullet mesh (the host's and a joined laptop's copies) is watched for its trail
function fxWatch(m, kind) { if (kind === 'missile' || kind === 'homing') FX.trails.add(m); else if (kind === 'bullet') FX.bullets.add(m); return m; }
const _fxAddShot = addShot;
addShot = function (kind, car, extra) { const s = _fxAddShot.apply(this, arguments); if (fxStyled()) fxWatch(s.m, kind); return s; };
const _fxNetObj = makeNetObj;
makeNetObj = function (r) { const o = _fxNetObj.apply(this, arguments); const [kind, a] = String(r).split(':'); if (kind === 'shot' && fxStyled()) fxWatch(o, a); if (kind === 'att' && a === 'flame' && fxStyled()) FX.flames.add(o); return o; };

// ----- the flamethrower: hand the cones over to particles (the attachment stays, so it's moved and sent as before) -----
const _fxAttObj = makeAttObj;
makeAttObj = function (kind) {
  if (kind !== 'flame' || !fxStyled()) return _fxAttObj.apply(this, arguments);
  const g = new T.Group(); FX.flames.add(g); return g;
};

const _fxV = new T.Vector3(), _fxF = new T.Vector3();
function fxTick(dt) {
  if (dt <= 0) return;
  const sm = TUNING.fx.smoke;
  // missile exhaust and smoke trail, spaced along the path it flew this frame
  for (const m of FX.trails) {
    if (!m.parent) { FX.trails.delete(m); continue; }
    if (!m.visible) continue;
    const prev = m.userData.fxPrev || m.position.clone(); m.userData.fxPrev = m.position.clone();
    _fxF.set(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y));
    const back = _fxV.copy(m.position).addScaledVector(_fxF, -1.1);
    fxEmit({ add: true, kind: 'glow', x: back.x, y: back.y, z: back.z, life: dt * 1.6, s0: fxR(1.3, 2), s1: 1.2, c0: 0xffe8b0, c1: 0xff7a20 });
    const d = prev.distanceTo(m.position), n = Math.min(24, Math.ceil(d / 0.45 / Math.max(0.3, TUNING.fx.amount)));
    if (sm > 0) for (let i = 1; i <= n; i++) {
      const u = i / n, x = prev.x + (m.position.x - prev.x) * u - _fxF.x * 1.2, y = prev.y + (m.position.y - prev.y) * u, z = prev.z + (m.position.z - prev.z) * u - _fxF.z * 1.2;
      fxEmit({ kind: 'puff', x, y, z, vx: fxR(-0.4, 0.4), vy: fxR(-0.1, 0.7), vz: fxR(-0.4, 0.4), drag: 0.3, life: fxR(0.52, 0.78) * sm, s0: 0.6, s1: 1.5, c0: 0xffffff, c1: 0xf2f6fb, a0: 0.45 });
    }
  }
  // tracers: a flash at the muzzle when one appears, sparks and a puff of dust where it ends
  for (const m of FX.bullets) {
    if (!m.userData.fxSeen) { m.userData.fxSeen = 1; fxEmit({ add: true, kind: 'glow', x: m.position.x, y: m.position.y, z: m.position.z, life: 0.06, s0: 1.4, s1: 0.5, c0: 0xfff2c8, c1: 0xffa040 }); }
    if (m.parent) { m.userData.fxLast = m.position.clone(); continue; }
    FX.bullets.delete(m); const p = m.userData.fxLast || m.position;
    for (let i = 0; i < fxCount(3); i++) fxEmit({ add: true, kind: 'glow', x: p.x, y: p.y, z: p.z, vx: fxR(-4, 4), vy: fxR(3, 7), vz: fxR(-3, 3), grav: -20, life: 0.3, s0: 0.25, s1: 0.1, c0: 0xffe9a0, c1: 0xff7a20 });
    fxEmit({ kind: 'puff', x: p.x, y: p.y - 0.6, z: p.z, vy: 1.2, life: 0.8, s0: 0.3, s1: 1.3, c0: 0xeae2d2, a0: 0.6 });
  }
  // flamethrower: fire pours out of the tail, picks up most of the car's speed, and cools as it goes
  for (const g of FX.flames) {
    if (!g.parent) { FX.flames.delete(g); continue; }
    const prev = g.userData.fxPrev || g.position.clone(); const vx = (g.position.x - prev.x) / dt, vz = (g.position.z - prev.z) / dt; g.userData.fxPrev = g.position.clone();
    const h = g.rotation.y, fx = Math.sin(h), fz = Math.cos(h), tx = g.position.x - fx * 2.4, ty = g.position.y - 0.35, tz = g.position.z - fz * 2.4;
    g.userData.acc = (g.userData.acc || 0) + dt * 190 * TUNING.fx.amount;
    while (g.userData.acc >= 1) {
      g.userData.acc -= 1; const sp = fxR(19, 26), side = fxR(-1.6, 1.6);
      fxEmit({ add: true, kind: 'fire', x: tx + fxR(-0.1, 0.1), y: ty + fxR(-0.1, 0.1), z: tz + fxR(-0.1, 0.1), vx: vx * 0.85 - fx * sp + fz * side, vy: fxR(-0.4, 1.4), vz: vz * 0.85 - fz * sp - fx * side, drag: 0.18, life: fxR(0.32, 0.5), s0: 0.4, s1: fxR(1.5, 2.3), c0: 0xffc060, c1: 0xb81c00, a0: 0.55 }); // warm, not white: many additive blobs over the car added up to white
    }
    fxEmit({ add: true, kind: 'glow', x: tx, y: ty, z: tz, life: dt * 1.6, s0: 0.9, s1: 0.7, c0: 0xffe0a0, c1: 0xffa040 });
  }
  fxStep(FX.add, dt); fxStep(FX.norm, dt);
  for (const d of FX.debris) {
    if (!d.live) continue; d.t += dt;
    if (d.t >= d.life) { d.live = false; d.m.visible = false; continue; }
    d.v.y -= 22 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += dt * 8; d.m.rotation.y += dt * 6;
    if (d.m.position.y < d.floor + 0.05) { d.m.position.y = d.floor + 0.05; d.v.y = Math.abs(d.v.y) * 0.35; d.v.x *= 0.6; d.v.z *= 0.6; }
  }
}
let _fxWas = 1;
const _fxUpdate = updateWeaponFx;
updateWeaponFx = function (dt) {
  if (_fxWas !== TUNING.fx.on) { _fxWas = TUNING.fx.on; fxSwapShots(); }
  const r = _fxUpdate.apply(this, arguments); fxTick(dt); return r;
};
const _fxClear = clearWeaponFx;
clearWeaponFx = function () {
  _fxClear.apply(this, arguments);
  FX.add.P.length = 0; FX.norm.P.length = 0; FX.add.geo.setDrawRange(0, 0); FX.norm.geo.setDrawRange(0, 0);
  for (const d of FX.debris) { d.live = false; d.m.visible = false; }
  FX.trails.clear(); FX.bullets.clear();
};
window.__fx = { FX, fxBoom, fxEmit, tuning: TUNING.fx, count: () => FX.add.P.length + FX.norm.P.length };
