// ---------- Bigfoot (Quentin 12-21: "a really cool Bigfoot that walks along and does the classic head turn and
// long arms and slow walk across the road") ----------
// The body is one sculpted, furry model (docs/models/forest/bigfoot.glb, made by tools/models/bigfoot.py) with a
// skeleton built and moved here, in one draw call. The walk is worked out from how far he has moved, never from a
// clock: each foot is planted on the ground and stays put while his body passes over it, on slopes too. So the
// joined laptops, which only hear where he is, show the same walk.
// Half way over he turns his head and shoulders to look at the cars coming at him, then walks on into the trees.
// 17-creatures.js decides when he turns up and what happens when a car hits him.
TUNING.bigfoot = {
  model: 0,      // 0 = the code-sculpted one (Quentin's pick, 12-21), 1 = his Tripo model
  size: 4.6,     // metres per unit (he is 2.4 units tall)
  speed: 3.6,    // m/s across the road
  lead: 4.4,     // he sets off this many seconds in front of the leader
  arms: 1,       // arm swing
  look: 1,       // how far he turns to look
  sway: 1,       // fur movement (code-sculpted one only)
  tint: 0xb59c86, // darkens the Tripo model's fur
};
TUNING_RANGES.bigfoot = {
  model: [0, 1, 1, 'Bigfoot model (1 = Tripo, 0 = built in code; shows from his next-but-one walk)'], size: [2.5, 8, 0.1, 'Bigfoot size'], speed: [1.5, 9, 0.1, 'Bigfoot walking speed (m/s)'], lead: [2, 8, 0.1, 'Bigfoot sets off ahead of the leader (s)'],
  arms: [0, 2, 0.05, 'Bigfoot arm swing'], look: [0, 1.3, 0.05, 'Bigfoot head turn'], sway: [0, 3, 0.1, 'Bigfoot fur sway'],
};
const BF_MODELS = ['forest/bigfoot.glb', 'forest/bigfoot-tripo.glb'];
// the same joints, in the same order, as tools/models/bigfoot.py: name, parent, where (feet at y 0, facing +z)
const BF_BONES = [['pelvis', null, [0, 1.08, -.02]], ['spine', 'pelvis', [0, 1.28, 0]], ['chest', 'spine', [0, 1.52, 0]], ['neck', 'chest', [0, 1.92, .02]], ['head', 'neck', [0, 2.04, .07]]];
for (const [s, S] of [[1, 'L'], [-1, 'R']]) BF_BONES.push(['uarm' + S, 'chest', [s * .42, 1.80, -.01]], ['farm' + S, 'uarm' + S, [s * .60, 1.34, -.03]], ['hand' + S, 'farm' + S, [s * .67, .92, .05]]);
for (const [s, S] of [[1, 'L'], [-1, 'R']]) BF_BONES.push(['thigh' + S, 'pelvis', [s * .16, 1.04, 0]], ['shin' + S, 'thigh' + S, [s * .17, .60, .05]], ['foot' + S, 'shin' + S, [s * .17, .13, -.01]]);
const BF = { geo: null, src: null, body: null, park: new T.Group(), loading: false, tried: -1, live: new Set(), last: 0, sway: { value: new T.Vector3() }, time: { value: 0 } };
BF.park.name = 'bigfootParked'; BF.park.visible = false; scene.add(BF.park); // kept in the scene, hidden, so the warm-up (39z) readies his surface before the race

function bigfootLoad() {
  const want = TUNING.bigfoot.model > .5 ? 1 : 0;
  if (BF.tried === want) return; BF.tried = want; BF.loading = true;
  modelLoad(BF_MODELS[want]).then(root => {
    if (BF.tried !== want) return;
    let m = null; if (root) root.traverse(o => { if (o.isMesh && !m) m = o; });
    if (m) { if (BF.body) BF.body.root.removeFromParent(); BF.geo = m.geometry; BF.src = m; BF.body = bigfootBody(); BF.park.add(BF.body.root); }
  }).catch(e => console.warn('bigfoot:', e)).finally(() => { BF.loading = false; });
}
const bfBaseBuild = buildTrack;
buildTrack = function (id) { const r = bfBaseBuild.apply(this, arguments); if ((curTrack && curTrack.theme === 'forest') || settings.creatures === 'anywhere') bigfootLoad(); return r; };

function bigfootFur() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: T.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uSway = BF.sway; sh.uniforms.uFurT = BF.time;
    // hair tips (vertex colour alpha 1) trail behind the walk and stir a little
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSway; uniform float uFurT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float tip = color.a * color.a; vec3 q = position * 5.0;
          transformed += tip * (uSway * (0.7 + 0.3 * sin(q.y + q.x)) + 0.007 * vec3(sin(uFurT * 2.1 + q.y), 0.0, sin(uFurT * 1.7 + q.x * 1.3))); }`);
    // light catches the edge of the coat
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', `
        { float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5); material.diffuseColor *= 1.0 + 0.7 * rim; }
        #include <lights_fragment_begin>`);
  };
  m.customProgramCacheKey = () => 'bigfootFur';
  return m;
}
// the Tripo model's own picture and bumps, toned down to a dark woodland brown
function bigfootCoat(src) {
  const m = src.clone(); m.color.set(TUNING.bigfoot.tint); m.roughness = 0.95; m.metalness = 0; return m;
}
function bigfootBody() {
  const root = new T.Group(), bones = {}, list = [], at = {}, J = BF.src.userData.joints || {}, tripo = !!BF.src.userData.joints;
  for (const [name, parent, p0] of BF_BONES) {
    const p = J[name] || p0;
    const b = new T.Bone(); b.name = name; at[name] = p; bones[name] = b; list.push(b);
    const q = parent ? at[parent] : [0, 0, 0]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); b.userData.rest = b.position.clone();
    (parent ? bones[parent] : root).add(b);
  }
  for (const n of ['thighL', 'thighR', 'uarmL', 'uarmR']) bones[n].rotation.order = 'ZXY';
  for (const n of ['chest', 'neck', 'head']) bones[n].rotation.order = 'YXZ';
  const mesh = new T.SkinnedMesh(BF.geo, tripo ? bigfootCoat(BF.src.material) : bigfootFur());
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh);
  mesh.bind(new T.Skeleton(list, BF_BONES.map(([b]) => new T.Matrix4().makeTranslation(-at[b][0], -at[b][1], -at[b][2]))), new T.Matrix4());
  // the numbers the walk needs from this body: leg lengths, how they lean at rest, step length, how far apart he puts his feet
  const [h0, k0, f0] = ['thighL', 'shinL', 'footL'].map(n => at[n]), m = {
    hip: at.pelvis[1], hipZ: at.pelvis[2], ank: f0[1], L1: Math.hypot(h0[1] - k0[1], k0[2] - h0[2]), L2: Math.hypot(k0[1] - f0[1], f0[2] - k0[2]),
    A1: Math.atan2(k0[2] - h0[2], h0[1] - k0[1]), A2: Math.atan2(f0[2] - k0[2], k0[1] - f0[1]),
    ...(tripo ? { stride: 1.12, foot: .225, ball: .28, heel: -.10, sink: .05, long: 1.17, elbow: -.10, thighR: Math.atan2(k0[0] - h0[0], h0[1] - k0[1]), arm: -.24, fold: .06, lean: .02, turn: 1 } : { stride: 1.26, foot: .125, ball: .20, heel: -.05, sink: .085, long: 1, elbow: -.24, thighR: 0, arm: -.17, fold: 0, lean: .13, turn: 1 }),
  };
  for (const S of 'LR') for (const n of ['farm', 'hand']) bones[n + S].position.multiplyScalar(m.long); // longer arms: the joints move out and the skin stretches with them
  if (tripo) return { root, mesh, bones, at, m };
  // eyes: dark, with an amber ring that shines back at headlights
  const ball = new T.SphereGeometry(.0175, 14, 10), dark = new T.MeshStandardMaterial({ color: 0x120a06, roughness: 0.12, metalness: 0 });
  const iris = new T.MeshStandardMaterial({ color: 0x9a5a1c, emissive: 0xff9a2a, emissiveIntensity: 0.22, roughness: 0.3 }), ring = new T.SphereGeometry(.0177, 18, 6, 0, Math.PI * 2, .24, .36);
  const h = at.head; BF.iris = iris;
  for (const s of [1, -1]) {
    const e = new T.Group(); e.position.set(s * .047 - h[0], 2.104 - h[1], .226 - h[2]); e.scale.y = .86; e.add(new T.Mesh(ball, dark));
    const r = new T.Mesh(ring, iris); r.rotation.x = Math.PI / 2; e.add(r); e.rotation.y = s * .12; bones.head.add(e);
  }
  return { root, mesh, bones, at, m };
}

// plain blocks, only seen if the model has not arrived (no connection)
function bigfootStandIn() {
  const g = new T.Group(), fur = new T.MeshStandardMaterial({ color: 0x5a3d26, roughness: 1, flatShading: true });
  const part = (w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), fur); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
  part(.62, .85, .4, 0, 1.45, 0); part(.3, .36, .32, 0, 2.1, .1);
  for (const s of [-1, 1]) { part(.2, 1.05, .24, s * .18, .52, 0); part(.17, 1.15, .2, s * .45, 1.25, 0); }
  return g;
}
// One Bigfoot at a time on a track; a new one takes the body over from the last.
function makeBigfoot() {
  bigfootLoad();
  const g = new T.Group(); g.scale.setScalar(TUNING.bigfoot.size);
  const w = { g, dist: 0, prev: null, look: 0, yaw: 0, side: 0, k: -1, gy: null, flinch: 0, vel: new T.Vector3(), steps: 0, onStep: null };
  if (BF.body) { for (const o of BF.live) if (o.body) { o.body = null; BF.live.delete(o); } w.body = BF.body; g.add(BF.body.root); }
  else g.add(bigfootStandIn());
  g.userData.walk = w; BF.live.add(w);
  return { g, walk: w };
}
function bigfootPark() { if (BF.body && BF.body.root.parent !== BF.park) BF.park.add(BF.body.root); }

// the ground under a foot: the road's own height on the road, the forest floor beside it
function bigfootGround(w, x, z) {
  if (w.k < 0) return 0;
  const lat = Math.abs((x - P[w.k].x) * NRM[w.k].x + (z - P[w.k].z) * NRM[w.k].z), road = groundYAt(x, z, w.k);
  const F = curTrack.theme === 'forest' && window.__forest; if (!F || !F.gH || lat < ROAD_W) return road;
  return road + (F.gH(x, z) - road) * Math.min(1, (lat - ROAD_W) / 2);
}
const BF_DUTY = 0.62; // share of the walk each foot is on the ground
const bfV = new T.Vector3(), bfQ = new T.Quaternion(), bfE = new T.Euler(), bfM = new T.Matrix4(), bfM2 = new T.Matrix4();
const bfSm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// where a foot is at u (0 heel lands .. DUTY toes leave .. 1): z ahead of him, height, tilt (toes down +)
function bigfootFoot(u, BF_STRIDE) {
  const half = BF_STRIDE * BF_DUTY / 2;
  if (u < BF_DUTY) {
    const roll = Math.pow(bfSm((u - .36) / (BF_DUTY - .36)), 1.4) * .85, heel = -.24 * (1 - bfSm(u / .09));
    return { z: half - u * BF_STRIDE, lift: 0, tilt: roll + heel };
  }
  const t = (u - BF_DUTY) / (1 - BF_DUTY), e = t - Math.sin(t * Math.PI * 2) / (Math.PI * 2) * .55;
  return { z: -half + 2 * half * e, lift: .085 * Math.sin(Math.PI * Math.min(1, t * 1.02)), tilt: .85 * (1 - bfSm(t / .55)) - .24 * bfSm((t - .5) / .5) };
}
function bigfootPose(w, dt) {
  const B = w.body.bones, T0 = TUNING.bigfoot, g = w.g, m = w.body.m, sc = g.scale.x || 1, p = w.dist / sc / m.stride;
  const frac = x => x - Math.floor(x), uL = frac(p), uR = frac(p + .5), c1 = Math.cos((p - .06) * Math.PI * 2), s1 = Math.sin((p - .06) * Math.PI * 2), c2 = Math.cos((p + .02) * Math.PI * 4);
  const fl = w.flinch, wob = Math.sin(fl * 22) * fl;
  // hips: sink onto each foot, swing with the leading leg, lean over the standing one
  B.pelvis.position.set(.034 * s1, m.hip - m.sink - .018 * c2 - .05 * fl, m.hipZ);
  B.pelvis.rotation.set(.05, -.13 * c1, -.035 * s1);
  const lookA = w.yaw * T0.look; // shared out: shoulders first, then neck, then head
  B.spine.rotation.set(.12 - .25 * fl, .07 * c1 + lookA * .10, .02 * s1);
  B.chest.rotation.set(m.lean - .25 * fl + .012 * c2, .17 * c1 + lookA * .24, .035 * s1 + .10 * wob);
  B.neck.rotation.set(.06, -.06 * c1 + lookA * .28, 0);
  B.head.rotation.set(-.11 - m.lean + .03 * c2 - .05 * w.look + .2 * fl, -.05 * c1 + lookA * .38 + .35 * wob, -.05 * lookA);
  // long loose arms, each swinging with the other side's leg; the elbow and hand trail behind
  for (const [S, s, sw, lag] of [['L', 1, -c1, -Math.cos((p - .17) * Math.PI * 2)], ['R', -1, c1, Math.cos((p - .17) * Math.PI * 2)]]) {
    const A = T0.arms;
    B['uarm' + S].rotation.set(-.06 - .50 * sw * A - 1.1 * fl, 0, s * (m.arm + .5 * fl));
    B['farm' + S].rotation.set(m.elbow - .26 * Math.max(-.4, lag) * A - .6 * fl, 0, s * (-.10 + m.fold));
    B['hand' + S].rotation.set(-.05 + .22 * lag * A, 0, s * -.05);
  }
  // legs: put each ankle where the foot needs it (two-bone reach)
  g.updateWorldMatrix(true, false); bfM.compose(B.pelvis.position, bfQ.setFromEuler(B.pelvis.rotation), bfV.set(1, 1, 1)); bfM2.copy(bfM).invert();
  for (const [S, s, u] of [['L', 1, uL], ['R', -1, uR]]) {
    const f = bigfootFoot(u, m.stride), ct = Math.cos(f.tilt), st = Math.sin(f.tilt), pz = f.tilt > 0 ? m.ball : m.heel; // tilts about the ball of the foot, or the heel
    const fx = s * m.foot, ay = m.ank * ct + pz * st, az = m.hipZ + (m.hipZ ? .02 : 0) + pz + m.ank * st - pz * ct;
    bfV.set(fx, 0, f.z).applyMatrix4(g.matrixWorld); const gy = w.k >= 0 ? (bigfootGround(w, bfV.x, bfV.z) - g.position.y) / sc : 0;
    bfV.set(fx, Math.max(-.4, Math.min(.4, gy)) + f.lift + ay, f.z + az).applyMatrix4(bfM2);
    const th = B['thigh' + S], hip = th.userData.rest, dx = bfV.x - hip.x, dy = bfV.y - hip.y, dz = bfV.z - hip.z;
    const down = Math.hypot(dx, dy), L = Math.min(m.L1 + m.L2 - .002, Math.hypot(down, dz)), dir = Math.atan2(dz, down);
    const kn = Math.acos(Math.max(-1, Math.min(1, (m.L1 * m.L1 + L * L - m.L2 * m.L2) / (2 * m.L1 * L)))), a1 = dir + kn;
    const a2 = Math.atan2(L * Math.sin(dir) - m.L1 * Math.sin(a1), L * Math.cos(dir) - m.L1 * Math.cos(a1));
    th.rotation.set(-(a1 - m.A1), 0, Math.atan2(dx, -dy) - s * m.thighR); // (x turns a hanging limb backwards)
    B['shin' + S].rotation.x = -(a2 - m.A2) + (a1 - m.A1);
    B['foot' + S].rotation.set(f.tilt + (a2 - m.A2) - B.pelvis.rotation.x, 0, -th.rotation.z);
  }
  // hair trails the walk (in his own axes)
  bfV.copy(w.vel).multiplyScalar(-.0045 * T0.sway); bfE.setFromQuaternion(g.quaternion, 'YXZ');
  BF.sway.value.set(.006 * s1 * T0.sway, -.004 * Math.abs(c2) * T0.sway, -bfV.length());
}
// every drawn frame, on the TV and on joined laptops: turn his movement into the walk
function bigfootTick() {
  const now = performance.now(), dt = Math.max(0, Math.min(.1, (now - BF.last) / 1000)); BF.last = now;
  for (const w of BF.live) {
    const g = w.g;
    if (!g.parent) { if (w.prev) { BF.live.delete(w); if (w.body) { w.body = null; bigfootPark(); } } continue; }
    if (!w.body) continue;
    if (!w.prev) {
      w.prev = g.position.clone(); let bd = 1e9; // the bit of road he is crossing
      for (let i = 0; i < N; i++) { const d = (P[i].x - g.position.x) ** 2 + (P[i].z - g.position.z) ** 2; if (d < bd) { bd = d; w.k = i; } }
    }
    const mx = g.position.x - w.prev.x, mz = g.position.z - w.prev.z, m = Math.hypot(mx, mz); w.prev.copy(g.position);
    if (m < 6) { w.dist += m; if (dt > 0) w.vel.lerp(bfV.set(mx / dt, 0, mz / dt), Math.min(1, dt * 6)); }
    BF.time.value += dt; w.flinch = Math.max(0, w.flinch - dt * 1.3);
    // the look: from just before the middle of the road, at the nearest car on its way, always over the same shoulder
    const lat = (g.position.x - P[w.k].x) * NRM[w.k].x + (g.position.z - P[w.k].z) * NRM[w.k].z, h = Math.atan2(2 * (g.quaternion.w * g.quaternion.y + g.quaternion.x * g.quaternion.z), 1 - 2 * (g.quaternion.y ** 2 + g.quaternion.x ** 2));
    const on = lat * Math.sign(Math.sin(h) * NRM[w.k].x + Math.cos(h) * NRM[w.k].z || 1); // metres past the middle, the way he's going
    const want = on > -ROAD_W * .95 && on < ROAD_W * .55;
    let aim = 0;
    if (want) {
      let best = null, bd = 220 * 220;
      for (const c of cars) { if (!c.active || !c.alive || c.falling) continue; const q = c.mesh.group.position, d = (q.x - g.position.x) ** 2 + (q.z - g.position.z) ** 2; if (d < bd) { bd = d; best = q; } }
      const bx = best ? best.x - g.position.x : -TAN[w.k].x, bz = best ? best.z - g.position.z : -TAN[w.k].z;
      let a = Math.atan2(bx, bz) - h; a = Math.atan2(Math.sin(a), Math.cos(a));
      if (!w.side) w.side = Math.sign(-TAN[w.k].x * Math.cos(h) + TAN[w.k].z * Math.sin(h)) || 1;
      aim = w.side * Math.max(.7, Math.min(1.45, a * w.side < -.4 ? .7 : a * w.side));
    }
    w.look += ((want ? 1 : 0) - w.look) * Math.min(1, dt * 3); w.yaw += (aim - w.yaw) * Math.min(1, dt * 3.2);
    const step = Math.floor(w.dist / g.scale.x / w.body.m.stride * 2 + 1 - .04); if (step !== w.steps) { w.steps = step; if (w.onStep) w.onStep(step & 1 ? 1 : -1); }
    bigfootPose(w, dt);
  }
}
const bfBaseDraw = draw;
draw = function () { try { bigfootTick(); } catch (e) { if (!BF.err) { BF.err = e; console.error('bigfoot:', e); } } return bfBaseDraw.apply(this, arguments); };
window.__bigfoot = { BF, load: bigfootLoad, tuning: TUNING.bigfoot, tick: bigfootTick, pose: bigfootPose };
