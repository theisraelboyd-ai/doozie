// ---------- The race camera goes under things that cross the road (12-21) ----------
// The chase camera rides 12 to 40 m up behind the cars. Where a town gate, a temple gate or the hollow log stands
// over the road, it used to sail over the top while the cars were underneath, so nobody could see their car. Each
// of these is a "cover": from the moment the leader gets near until the camera itself is out the other side, the
// camera is held below it (still behind the cars, still looking at them), then drifts back up. In a tunnel it also
// keeps to the middle. Volcano Run's own bridge has the same idea in 28-volcano.js (volcanoDuckCam).
TUNING.camClear = {
  on: 1,         // 1 = the camera goes under gates and through the log
  gap: 2,        // how far below the underside it stays (m)
  ahead: 55,     // starts coming down when the leader is this far short of it (m)
  inSpeed: 1.1,  // how fast it comes down (1 = a second)...
  line: 45,      // lines up with the opening from this far away (m)...
  sideSpeed: 3,  // ...this briskly
  outSpeed: 0.7, // ...and drifts back up
};
TUNING_RANGES.camClear = {
  on: [0, 1, 1, 'Camera goes under gates (1 = on)'], gap: [0.5, 8, 0.5, 'Gates: camera stays this far under (m)'],
  ahead: [10, 120, 5, 'Gates: starts coming down this far before (m)'], inSpeed: [0.3, 4, 0.1, 'Gates: comes down speed'], line: [10, 100, 5, 'Gates: lines up from this far (m)'], sideSpeed: [0.5, 8, 0.1, 'Gates: lines up speed'], outSpeed: [0.2, 4, 0.1, 'Gates: goes back up speed'],
};
// each track's covers: k = where on the lap, half = half its length along the road (m), under = height of its underside
// above the road there, side = how far off the middle of the road the camera may be inside it (m);
// axis = lines up with the opening itself instead of the road (a deep gate on a bend, with open ground in front of it)
const CAM_COVERS = {
  thistle: () => (THISTLE.gates || []).map(g => ({ k: g.k, half: 6, under: 20, side: 2, axis: true })), // (the raised portcullis's teeth)
  dunes: () => [{ k: 0, half: 4, under: 14.8, side: 9 }], // the start banner, under the temple gate's lintel
  forest: () => [{ k: 0, half: 3, under: 16.6, side: 7 }].concat(FOREST.hollowLogK != null ? [{ k: FOREST.hollowLogK, half: FOREST.hollowLen / 2 + 1, under: 2 * FOREST.hollowR - 2.6 - 5, side: 5 }] : [], (FOREST.rootArchK || []).map(k => ({ k, half: 2, under: 18, side: 5 }))), // (roots hang from the log's roof, lanterns from the root arches)
  volcano: () => (VOLC.archK != null ? [{ k: VOLC.archK, half: 2, under: VOLC.archH - 0.4, side: 10 }] : []),
};
// tracks with trees close to the road: when the camera strays this wide of the road (a pack split between a short
// cut and the road, a tight bend), it rises over the tree tops instead of flying through them
const CAM_TREES = { forest: { from: 21, top: 30 }, dunes: { from: 22, top: 18 } }; // from = metres off the middle, top = metres above the road
function camTreesTick(dt) {
  const t = curTrack && CAM_TREES[curTrack.id], cp = camera.position, H = camClear;
  let want = 0;
  if (t && TUNING.camClear.on && state === 'race' && !camFocus) {
    const n = nearestOnTrack(cp.x, cp.z);
    want = Math.max(0, (P[n.i].y || 0) + t.top - cp.y) * smooth01((n.d - t.from) / 10);
  }
  H.up += (want - H.up) * ease(want > H.up ? 3.5 : 1.2, dt);
  if (H.up < 0.05) return;
  camera.getWorldDirection(H.dir);
  H.look.copy(cp).addScaledVector(H.dir, Math.max(10, cp.distanceTo(camTarget)));
  cp.y += H.up; camera.lookAt(H.look); camera.updateMatrixWorld();
}
// tall things on the inside of a bend (Tsunami Beach's lighthouse): while one stands between the camera and the cars,
// the camera swings out towards the road, round it
const CAM_POLES = {
  beach: () => (BEACH.lighthouse && !(window.__smash && window.__smash.smash.lh.st >= 2) ? [{ x: BEACH.lighthouse.x, z: BEACH.lighthouse.z, k: BEACH.lighthouse.k, r: 13 }] : []),
};
function camPolesTick(dt) {
  const f = curTrack && CAM_POLES[curTrack.id], H = camClear, cp = camera.position;
  let want = 0;
  if (f && TUNING.camClear.on && state === 'race' && !camFocus) for (const o of f()) {
    const dx = camTarget.x - cp.x, dz = camTarget.z - cp.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    const a = (o.x - cp.x) * ux + (o.z - cp.z) * uz, l = -(o.x - cp.x) * uz + (o.z - cp.z) * ux; // the pole: this far in front of the camera, this far to the side
    const road = P[o.k], rs = Math.sign(-(road.x - o.x) * uz + (road.z - o.z) * ux) || 1; // which side of it the road is
    const push = Math.max(0, Math.min(26, o.r + l * rs)) * smooth01((a + 14) / 12) * smooth01((L - a) / 12);
    if (push > Math.abs(want)) want = push * rs;
    H.px = -uz; H.pz = ux;
  }
  H.pole += (want - H.pole) * ease(3.5, dt);
  if (Math.abs(H.pole) < 0.05) return;
  camera.getWorldDirection(H.dir);
  H.look.copy(cp).addScaledVector(H.dir, Math.max(10, cp.distanceTo(camTarget)));
  cp.x += H.px * H.pole; cp.z += H.pz * H.pole; camera.lookAt(H.look); camera.updateMatrixWorld();
}
const camClear = { up: 0, pole: 0, px: 0, pz: 0, key: null, list: [], w: 0, dl: 0, top: 0, side: 1e9, k: 0, look: new T.Vector3(), dir: new T.Vector3() };
function camCovers() {
  const key = curTrack ? curTrack.id + ' ' + N : ''; // (P is the same array on every track, so it can't tell them apart)
  if (camClear.key !== key) {
    camClear.key = key; camClear.w = 0; camClear.list = [];
    const f = curTrack && CAM_COVERS[curTrack.id]; if (f) try { camClear.list = f(); } catch (e) { console.warn('camera covers:', e); }
  }
  return camClear.list;
}
function camClearTick(dt) {
  const C = TUNING.camClear, H = camClear, list = camCovers();
  if (!C.on || !list.length || camFocus || (state !== 'race' && state !== 'countdown')) { H.w = 0; return; }
  const gap = (from, to) => { let d = to - from; if (d > N / 2) d -= N; if (d < -N / 2) d += N; return d * SPACING; }; // metres along the lap
  const alive = activeCars().filter(c => c.alive && !c.falling); if (!alive.length) { H.w = 0; return; }
  const lead = alive.reduce((a, b) => (b.prog > a.prog ? b : a)), cp = camera.position, kc = nearestOnTrack(cp.x, cp.z).i;
  let on = null;
  for (const c of list) {
    const l = gap(c.k, lead.idx), e = gap(c.k, kc); // the leader and the camera, metres past the middle of it
    if (l > -c.half - C.ahead && e < c.half + 4 && e > -200 && l < 200) { on = c; break; }
  }
  if (on) { H.top = (P[on.k].y || 0) + on.under - C.gap; H.side = on.side; H.k = on.k; H.half = on.half; H.axis = !!on.axis; }
  H.w = Math.max(0, Math.min(1, H.w + (on ? C.inSpeed : -C.outSpeed) * dt));
  if (H.w <= 0) { H.dl = 0; return; }
  const w = smooth01(H.w), dy = Math.min(0, H.top - cp.y) * w;
  // inside it (or close), keep to the middle of the road so the camera doesn't go through the wall
  // (over the road itself, not the straight line through the opening: on a bend that line runs through the trees)
  const p = P[H.axis ? H.k : kc], n = NRM[H.axis ? H.k : kc], along = gap(H.k, kc), near = w * smooth01(1 - (Math.abs(along) - H.half) / C.line);
  const lat = (cp.x - p.x) * n.x + (cp.z - p.z) * n.z, dlWant = Math.max(-30, Math.min(30, (Math.max(-H.side, Math.min(H.side, lat)) - lat) * near));
  H.dl += (dlWant - H.dl) * ease(C.sideSpeed, dt); const dl = H.dl; // (eased, so lining up with the gate is a glide)
  if (dy > -0.01 && Math.abs(dl) < 0.01) return;
  camera.getWorldDirection(H.dir);
  H.look.copy(cp).addScaledVector(H.dir, Math.max(10, cp.distanceTo(camTarget))); // keep the aim on the cars
  cp.x += n.x * dl; cp.z += n.z * dl; cp.y += dy;
  camera.lookAt(H.look); camera.updateMatrixWorld();
}
const camClearBase = updateCamera;
updateCamera = function (dt) { camClearBase(dt); camTreesTick(dt); camPolesTick(dt); camClearTick(dt); };
window.__camClear = { cam: camClear, covers: camCovers, dbg: () => ({ aim: [camTarget.x, camTarget.y, camTarget.z].map(Math.round), dist: Math.round(camDist), split: +camSplit.toFixed(2), panic: +camPanic.toFixed(2), yaw: +camYaw.toFixed(2), road: +camRoadYaw.toFixed(2) }) }; // (dbg: for tools/camera-audit.mjs)
