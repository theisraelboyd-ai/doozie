// ---------- Look pass: shared tools for dressing tracks with lots of detail, cheaply ----------
// Quentin 12-18: "add lots of details on the tracks ... so much more parts and pieces". Props are built from
// simple shapes merged into one vertex-coloured geometry each (lookGeo), then stamped out many times as one
// instanced batch (lookBatch): hundreds of palms, rocks or sphinxes cost one draw call per kind. Used by
// 35-look-dunes.js and 35-look-starport.js. Nothing here changes how any track drives.

// lookPart(geo, colour, [x, y, z], [sx, sy, sz], [rx, ry, rz]): one piece of a prop
const _lkM = new T.Matrix4(), _lkQ = new T.Quaternion(), _lkE = new T.Euler(), _lkV = new T.Vector3(), _lkS = new T.Vector3(), _lkC = new T.Color();
function lookGeo(parts) {
  const geos = [];
  let total = 0;
  let anySurf = false;
  for (const [geo, colour, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], emis, surf] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    _lkE.set(r[0], r[1], r[2], 'YXZ'); _lkQ.setFromEuler(_lkE);
    _lkM.compose(_lkV.set(p[0], p[1], p[2]), _lkQ, _lkS.set(s[0], s[1], s[2]));
    g.applyMatrix4(_lkM);
    if (surf) anySurf = true;
    geos.push([g, _lkC.set(colour).clone(), emis || 0, surf || 0]); total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), glo = new Float32Array(total), srf = new Float32Array(total);
  let off = 0, anyGlow = false;
  for (const [g, c, e, sf] of geos) {
    const n = g.attributes.position.count; if (sf) srf.fill(sf, off, off + n);
    pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3);
    for (let i = 0; i < n; i++) { col[(off + i) * 3] = c.r; col[(off + i) * 3 + 1] = c.g; col[(off + i) * 3 + 2] = c.b; glo[off + i] = e; }
    if (e) anyGlow = true;
    off += n; g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
  if (anyGlow) out.setAttribute('glow', new T.BufferAttribute(glo, 1));
  if (anySurf) out.setAttribute('surf', new T.BufferAttribute(srf, 1)); // (34b-look-hd.js: which surface each part has)
  out.computeBoundingSphere();
  return out;
}
// a vertex-coloured material; parts marked with a glow (6th value of a part, 0..1) light up by
// mat.userData.glow.value (0 by day, up to 1 at night: the track's tick sets it), e.g. windows and lamps
function lookMat(o = {}) {
  const { glowOn, ...rest } = o;
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...rest });
  const glow = { value: glowOn != null ? glowOn : 0 }; m.userData.glow = glow; m.userData.keep = true;
  m.onBeforeCompile = sh => {
    sh.uniforms.uGlow = glow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * uGlow * 2.5;');
  };
  m.customProgramCacheKey = () => 'lookmat';
  return m;
}
// a batch of one prop: list of [x, y, z, rotY, scale] (or [x, y, z, rotY, sx, sy, sz]) -> one InstancedMesh
function lookBatch(parent, geo, mat, list, o = {}) {
  if (!list.length) return null;
  // split into map cells so the parts off screen (and out of the shadow's reach) are skipped
  const cell = o.cell || 200, cells = new Map();
  for (const q of list) { const key = Math.floor(q[0] / cell) * 65536 + Math.floor(q[2] / cell); (cells.get(key) || cells.set(key, []).get(key)).push(q); }
  const d = new T.Object3D(), out = [];
  for (const part of cells.values()) {
    const im = new T.InstancedMesh(geo, mat, part.length);
    part.forEach((q, n) => {
      d.position.set(q[0], q[1], q[2]); d.rotation.set(0, q[3] || 0, 0, 'YXZ');
      if (q.length >= 7) d.scale.set(q[4], q[5], q[6]); else d.scale.setScalar(q[4] || 1);
      d.updateMatrix(); im.setMatrixAt(n, d.matrix);
    });
    im.castShadow = o.shadow !== false; im.receiveShadow = true;
    im.computeBoundingSphere();
    if (o.detail) im.userData.detail = true; // hidden on Low graphics
    parent.add(im); out.push(im);
  }
  return out[0];
}
// a seeded random, so the dressing is the same every build
function lookRand(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
// a canvas texture
function lookTex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; } return t; }
// a glowing billboard dot texture (soft round light)
let _lookDot = null;
function lookDotTex() { return _lookDot || (_lookDot = lookTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); })); }
// glowing points (lamps, braziers): [x, y, z, ...]
function lookGlowPts(parent, arr, size, color, o = {}) {
  if (!arr.length) return null;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
  const p = new T.Points(g, new T.PointsMaterial({ color, size, map: lookDotTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: o.opacity ?? 1, fog: o.fog ?? true }));
  p.userData.dynamic = true; p.frustumCulled = false; parent.add(p); return p;
}

// ---------- screenshots for set dressing ----------
// window.__look.snap(frac, opts): one frame from a chase-style spot at a share of the lap, through the real
// graphics path (Fancy: bloom, tone mapping, shadows), for tools/look-shots.mjs. On Sunfall Dunes opts.day
// picks the time of day (0 dawn, 1 midday, 2 sunset, 3 night).
window.__look = {
  snap(frac, o = {}) {
    const back = o.back ?? 16, up = o.up ?? 7, ahead = o.ahead ?? 30, lat = o.lat ?? 0, fov = o.fov ?? 50;
    const k = ((Math.round(frac * N) % N) + N) % N, ka = (k + Math.round(ahead / SPACING)) % N, kb = ((k - Math.round(back / SPACING)) % N + N) % N;
    const gy = kk => (typeof groundY === 'function' ? groundY(kk) : P[kk].y);
    const far = camera.far, f0 = camera.fov;
    camTarget.set(P[k].x, gy(k), P[k].z);
    camera.position.set(P[kb].x + NRM[kb].x * lat, gy(kb) + up, P[kb].z + NRM[kb].z * lat);
    if (o.pos) camera.position.set(...o.pos);
    camera.fov = fov; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0);
    if (o.lookDir) { const d = new T.Vector3(...o.lookDir).normalize(), sd = new T.Vector3().crossVectors(d, camera.up).normalize(); d.addScaledVector(sd, o.off || 0); o = { ...o, look: camera.position.clone().addScaledVector(d, 100).toArray() }; } // (aim along a direction, e.g. at the sun)
    camera.lookAt(o.look ? new T.Vector3(...o.look) : new T.Vector3(P[ka].x + NRM[ka].x * (o.aimLat || 0), gy(ka) + 1.5 + (o.aimUp || 0), P[ka].z + NRM[ka].z * (o.aimLat || 0)));
    if (themeTick) themeTick(0.016, wt);
    if (o.day != null && typeof dunesApplyDay === 'function' && curTrack.id === 'dunes') { dunesClock.day = o.day; dunesApplyDay(o.day, o.storm || 0); if (typeof lookDunesNight === 'function') lookDunesNight(); }
    draw();
    const url = renderer.domElement.toDataURL(o.jpg ? 'image/jpeg' : 'image/png', 0.85);
    renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera);
    this.last = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; renderer.info.autoReset = true;
    camera.far = far; camera.fov = f0; camera.updateProjectionMatrix();
    return url;
  },
  info() { return this.last || {}; },
};

// ---------- merge plain static meshes that share a material into one mesh each ----------
// (Starport: every object there is drawn even off screen, because the world is bent round the halo, so a
// few hundred little lamps, thrusters and plates cost a draw call each, every frame.) Skips anything
// moving (userData.dynamic on it or a parent), instanced, transparent, or listed in keep (a Set of objects
// some code changes later, e.g. lights that blink by hiding).
// materials that look the same merge together, even when each lamp made its own copy
function lookMatSig(m) {
  if (m.onBeforeCompile && m.onBeforeCompile.toString().length > 60 && !m.userData.spBend) return m.uuid; // (custom shaders: only exact matches)
  const h = c => (c ? c.getHex() : -1);
  return [m.type, h(m.color), h(m.emissive), m.emissiveIntensity, m.roughness, m.metalness, m.map ? m.map.uuid : 0, m.side, m.vertexColors, m.opacity, m.blending, m.depthWrite, m.fog, m.flatShading, m.wireframe, m.userData.noBend ? 1 : 0].join('|');
}
function lookMergeStatic(root, keep) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), mtx = new T.Matrix4(), groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    for (let a = o; a && a !== root; a = a.parent) if (a.userData.dynamic || (keep && keep.has(a))) return;
    const m = o.material, g = o.geometry;
    if (m.transparent || !g.attributes.position || g.morphAttributes.position || !o.visible) return;
    const names = Object.keys(g.attributes).sort().join(',');
    const key = lookMatSig(m) + '#' + o.castShadow + '#' + o.receiveShadow + '#' + names + '#' + o.renderOrder;
    (groups.get(key) || groups.set(key, []).get(key)).push(o);
  });
  let saved = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = []; let total = 0;
    for (const o of list) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); mtx.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mtx); parts.push(g); total += g.attributes.position.count; }
    const out = new T.BufferGeometry();
    for (const name of Object.keys(parts[0].attributes)) {
      const sz = parts[0].attributes[name].itemSize, arr = new Float32Array(total * sz); let off = 0;
      for (const g of parts) { const a = g.attributes[name]; for (let i = 0; i < a.count; i++) for (let c = 0; c < sz; c++) arr[(off + i) * sz + c] = a.array[i * sz + c] ?? a.getComponent(i, c); off += a.count; }
      out.setAttribute(name, new T.BufferAttribute(arr, sz));
    }
    for (const g of parts) g.dispose();
    out.computeBoundingSphere();
    const mesh = new T.Mesh(out, list[0].material); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.renderOrder = list[0].renderOrder; mesh.frustumCulled = false;
    root.add(mesh);
    for (const o of list) o.parent.remove(o);
    saved += list.length - 1;
  }
  return saved;
}
