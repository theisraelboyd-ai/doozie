// ---------- Camera track editor (dev builds) ----------
// Plot the camera's own track beside the race track and edit it on the TV.
// Open: L3 (left-stick click) on a pad, K on the keyboard, or the 🛤 button by the camera button.
// The race freezes; a red ghost marks a spot on the race line and the screen shows what the
// camera sees from its track when the pack is there. The yellow line is the camera track
// (cyan where a key hands over to a Director shot, grey where Director chooses).
//   Left stick ◀▶ ......... slide along the track (D-pad ◀▶ jumps key to key)
//   Right stick ........... swing the camera round the spot it films (◀▶), nearer / further (▲▼)
//   RT / LT ............... camera up / down        RB / LB ... zoom in / out (lens)
//   A ..................... add a key here (just after opening: pins the view you had)
//   X ..................... delete this key         Y ......... what this key does: Camera track,
//                           or hand over to a Director shot (Wide, Close-up, ...), or Auto
//   D-pad ▲ ............... whole-track view (drag keys with the mouse there)
//   D-pad ▼ ............... play: drive the ghost round at race speed
//   B / L3 / Start ........ save on this TV and carry on racing
// Keyboard: ←→ slide, ,. key to key, A/D swing round, W/S nearer/further, R/F up/down, [ ] lens, Enter add, Delete,
// M mode, O view, Space play, Esc close. Mouse: buttons on the panel, drag keys, click the track.
// "Copy" gives text for Claude to build the track in (CAM_RAILS in src/14-camera.js).
const CAM_ED_MODES = ['rail', 'wide', 'close', 'chase', 'sweep', 'flyby', 'ground', 'crane', 'reveal', 'jump', 'auto'];
const CAM_ED_NAMES = Object.assign({}, DIR_NAMES, { rail: 'Camera track', auto: 'Auto (Director chooses)' });
const camEd = {
  open: false, u: 0, sel: -1, overview: false, play: false, prev: 'race', grab: null, keys: null, track: '',
  el: null, group: null, line: null, dots: [], ghost: null, camDot: null, padPrev: {}, lastT: 0, drag: -1, dirty: false, stale: true, copied: '',
  look: new T.Vector3(), pos: new T.Vector3(), msg: '', msgT: 0,
};
function camEdLen() { return Math.max(1, SPACING * N); }
function camEdSection(u) {
  if (!curTrack || !curTrack.sections) return '';
  for (const s of curTrack.sections) if (u >= s.from && u < s.to) return s.name;
  return '';
}
// a track with no camera track yet starts from its section cues: one key per named section
function camEdSeed() {
  const cues = Object.assign({}, CAM_CUES[curTrack.id] || {}, camSavedCues[curTrack.id] || {});
  const secs = curTrack.sections && curTrack.sections.length ? curTrack.sections : [{ name: '', from: 0 }];
  return secs.map((s, i) => ({ f: +s.from.toFixed(4), s: i % 2 ? -14 : 14, b: 30, h: 22, fov: 50, shot: cues[s.name] || 'auto' }));
}
function camEdCopyKeys(k) { return k.map(o => Object.assign({}, o)); }
function camEdSay(m) { camEd.msg = m; camEd.msgT = 3; }
function camEdOpen() {
  if (camEd.open || typeof IS_DEV === 'undefined' || !IS_DEV || netClient || !curTrack) return;
  if (!['race', 'countdown', 'roundEnd'].includes(state)) return;
  if (typeof fbOpenNow !== 'undefined' && fbOpenNow) return;
  camEd.prev = state; state = 'paused';
  camEd.track = curTrack.id;
  const k = camRailKeys(curTrack.id);
  camEd.keys = k ? camEdCopyKeys(k) : camEdSeed();
  camEd.keys.sort((a, b) => a.f - b.f);
  // start where the race is, with the view the TV had (A pins it)
  const alive = activeCars().filter(c => c.alive && !c.falling);
  const lead = alive.length ? alive.reduce((a, b) => (b.prog > a.prog ? b : a)) : null;
  camEd.u = lead ? lead.idx / N : 0;
  camEd.grab = { pos: camera.position.clone(), look: camTarget.clone(), fov: camera.fov, u: camEd.u };
  camEd.aim = camTarget.clone();
  camEd.open = true; camEd.overview = false; camEd.play = false; camEd.dirty = false; camEd.stale = true; camEd.copied = '';
  camEd.lastT = performance.now();
  camEdBuildUi(); camEdBuild3d(); camEdPaint();
  const hud = document.getElementById('hud'); if (hud) { camEd.hud = hud.style.visibility; hud.style.visibility = 'hidden'; } // the score boxes hide the view
  elBig.style.visibility = 'hidden';
  // the pads' current buttons are not fresh presses
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) { const p = ps[i]; if (p && p.connected) camEd.padPrev[i] = p.buttons.map((b, q) => pressed(p, q)); }
}
function camEdSave() {
  if (!camEd.keys) return;
  camEd.keys.sort((a, b) => a.f - b.f);
  camSavedRails[camEd.track] = camEdCopyKeys(camEd.keys);
  try { localStorage.setItem(CAM_RAILS_KEY, JSON.stringify(camSavedRails)); } catch (e) {}
  camEd.dirty = false;
}
function camEdClose() {
  if (!camEd.open) return;
  if (camEd.dirty) camEdSave();
  camEd.open = false;
  if (camEd.el) camEd.el.style.display = 'none';
  if (camEd.group) { scene.remove(camEd.group); }
  camEdSky();
  const hud = document.getElementById('hud'); if (hud && camEd.hud != null) hud.style.visibility = camEd.hud;
  elBig.style.visibility = '';
  if (state === 'paused') state = camEd.prev;
  if (camEd.aim) camTarget.copy(camEd.aim);
  camRailU = -1; camRigOn = false; camRailBlend = 0; // the race camera starts fresh from its new track
  if (camSavedRails[camEd.track] && settings.cam !== 'director') { settings.cam = 'director'; if (typeof buildMenu === 'function') buildMenu(); }
  if (typeof toast === 'function') toast(camSavedRails[camEd.track] ? 'Camera track saved on this TV: <b>Director</b> rides it' : 'Camera track closed');
  // the main pad handler must not see the closing press as fresh
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) { const p = ps[i]; if (p && p.connected) padPrev[i] = p.buttons.map((b, q) => pressed(p, q)); }
}
// the key at the ghost's spot (within about 15 m), or -1
function camEdNear(u) {
  const keys = camEd.keys, tol = 15 / camEdLen();
  let best = -1, bd = tol;
  keys.forEach((k, i) => { let d = Math.abs(k.f - u); d = Math.min(d, 1 - d); if (d <= bd) { bd = d; best = i; } });
  return best;
}
// the camera's pose at u, as a key (what the curve gives there)
function camEdPoseKey(u) {
  const w = new T.Vector3(), r = camRailAt(camEd.keys, u, w);
  const k = camKeyFromWorld(u, w, r.fov);
  k.shot = r.mode;
  return k;
}
function camEdAdd(fromGrab) {
  const u = camEd.u;
  if (camEdNear(u) >= 0 && !fromGrab) { camEdSay('There is already a key here'); return camEdNear(u); }
  let k;
  if (fromGrab && camEd.grab) { k = camKeyFromWorld(u, camEd.grab.pos, camEd.grab.fov); k.shot = 'rail'; }
  else k = camEd.keys.length ? camEdPoseKey(u) : Object.assign(camKeyFromWorld(u, camEd.pos, 50), { shot: 'rail' });
  k.shot = 'rail'; // a new key is a camera track point (Y / M changes what it does)
  const near = camEdNear(u); if (near >= 0) camEd.keys.splice(near, 1);
  camEd.keys.push(k); camEd.keys.sort((a, b) => a.f - b.f);
  camEd.grab = null; camEd.dirty = true; camEd.stale = true;
  camEdSay(fromGrab ? 'Pinned the view you had' : 'Key added');
  return camEd.keys.indexOf(k);
}
function camEdDelete() {
  const i = camEdNear(camEd.u);
  if (i < 0) { camEdSay('No key here to delete'); return; }
  if (camEd.keys.length <= 1) { camEdSay('A camera track needs at least one key'); return; }
  camEd.keys.splice(i, 1); camEd.dirty = true; camEd.stale = true; camEdSay('Key deleted');
}
// the key to change: the one here, or a new one made from the curve at this spot
function camEdSelKey() {
  let i = camEdNear(camEd.u);
  if (i < 0) i = camEdAdd(false);
  return camEd.keys[i];
}
function camEdMode(dir) {
  const k = camEdSelKey();
  const m = CAM_ED_MODES.indexOf(k.shot || 'rail');
  k.shot = CAM_ED_MODES[(m + (dir || 1) + CAM_ED_MODES.length) % CAM_ED_MODES.length];
  camEd.dirty = true; camEd.stale = true;
  camEdSay('From here: ' + CAM_ED_NAMES[k.shot]);
}
function camEdJump(dir) {
  const keys = camEd.keys; if (!keys.length) return;
  const u = camEd.u, eps = 1e-4;
  let pick = null;
  if (dir > 0) { pick = keys.find(k => k.f > u + eps) || keys[0]; } else { for (const k of keys) if (k.f < u - eps) pick = k; pick = pick || keys[keys.length - 1]; }
  camEd.u = pick.f; camEd.grab = null;
}
function camEdNudge(ds, db, dh, dfov) {
  if (!ds && !db && !dh && !dfov) return;
  const k = camEdSelKey();
  // moving a point that hands over to a Director shot makes it a camera track point (else the move would do nothing)
  if (k.shot && k.shot !== 'rail') { k.shot = 'rail'; camEdSay('This point now rides the camera track'); }
  k.s = +(k.s + ds).toFixed(1); k.b = +(k.b + db).toFixed(1); k.h = +Math.max(1, k.h + dh).toFixed(1);
  k.fov = clamp(Math.round((k.fov + dfov) * 10) / 10, 20, 100);
  camEd.dirty = true; camEd.stale = true;
}
// swing the camera round the spot it films (the race line at its point), or move it nearer / further
function camEdOrbit(dAng, dDist) {
  if (!dAng && !dDist) return;
  const k = camEdSelKey();
  if (k.shot && k.shot !== 'rail') { k.shot = 'rail'; camEdSay('This point now rides the camera track'); }
  const w = camKeyWorld(k, new T.Vector3()), g = camRaceLine(k.f).clone();
  let vx = w.x - g.x, vz = w.z - g.z, r = Math.hypot(vx, vz);
  if (r < 0.5) { vx = -camRlT.x; vz = -camRlT.z; r = 1; } // right on the spot: start from behind it
  const a = Math.atan2(vx, vz) + dAng, r2 = Math.max(5, r + dDist);
  w.x = g.x + Math.sin(a) * r2; w.z = g.z + Math.cos(a) * r2;
  const nk = camKeyFromWorld(k.f, w, k.fov); k.s = nk.s; k.b = nk.b;
  camEd.dirty = true; camEd.stale = true;
}
function camEdReset() {
  delete camSavedRails[camEd.track];
  try { localStorage.setItem(CAM_RAILS_KEY, JSON.stringify(camSavedRails)); } catch (e) {}
  const k = camRailKeys(camEd.track);
  camEd.keys = k ? camEdCopyKeys(k) : camEdSeed(); camEd.dirty = false; camEd.stale = true;
  camEdSay(k ? 'Back to the built-in camera track' : 'Back to the section cues');
}
function camEdText() {
  const keys = camEd.keys.slice().sort((a, b) => a.f - b.f);
  const lines = keys.map(k => `    { f: ${k.f}, s: ${k.s}, b: ${k.b}, h: ${k.h}, fov: ${k.fov}${k.shot && k.shot !== 'rail' ? `, shot: '${k.shot}'` : ''} }, // ${camEdSection(k.f)}`);
  return `Camera track for ${curTrack.name || camEd.track} (${keys.length} keys):\nCAM_RAILS.${camEd.track} = [\n${lines.join('\n')}\n];`;
}
function camEdCopy() {
  camEdSave();
  const text = camEdText();
  const box = document.getElementById('camEdText');
  if (box) { box.value = text; box.style.display = 'block'; }
  const done = m => { camEd.copied = m; camEdPaint(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done('Copied: paste it into the chat with Claude'), () => done('Select the text below and copy it (Ctrl+C)'));
  else done('Select the text below and copy it (Ctrl+C)');
}

// ----- on screen -----
function camEdBuildUi() {
  if (camEd.el) { camEd.el.style.display = 'block'; return; }
  const el = camEd.el = document.createElement('div');
  el.id = 'camEd';
  el.style.cssText = 'position:fixed;right:12px;top:12px;z-index:80;width:min(340px,40vw);max-height:92vh;overflow:auto;font:14px/1.35 system-ui,sans-serif;color:#fff;background:rgba(8,14,30,.86);border:2px solid rgba(255,210,60,.7);border-radius:14px;padding:12px 14px';
  el.addEventListener('pointerdown', e => e.stopPropagation());
  document.body.appendChild(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    e.preventDefault();
    const a = b.dataset.act;
    if (a === 'prev') camEdJump(-1); else if (a === 'next') camEdJump(1);
    else if (a === 'add') camEdAdd(!!camEd.grab); else if (a === 'del') camEdDelete();
    else if (a === 'mode') camEdMode(1); else if (a === 'play') camEd.play = !camEd.play;
    else if (a === 'view') camEd.overview = !camEd.overview; else if (a === 'copy') { camEdCopy(); return; }
    else if (a === 'reset') camEdReset(); else if (a === 'close') { camEdClose(); return; }
    camEdPaint();
  });
}
function camEdPaint() {
  if (!camEd.el || !camEd.open) return;
  const i = camEdNear(camEd.u), k = i >= 0 ? camEd.keys[i] : null;
  const here = camRailAt(camEd.keys, camEd.u, new T.Vector3());
  const btn = (act, label) => `<button data-act="${act}" style="font:700 14px system-ui,sans-serif;color:#fff;background:rgba(255,255,255,.13);border:2px solid rgba(255,255,255,.35);border-radius:10px;padding:5px 9px;margin:3px 2px">${label}</button>`;
  const metres = Math.round(camEd.u * camEdLen());
  const saved = camSavedRails[camEd.track] ? 'saved on this TV' : (CAM_RAILS[camEd.track] ? 'built in' : 'new (from the section cues)');
  camEd.el.innerHTML = `
    <div style="font-weight:800;font-size:18px;color:#ffd23c">🛤 Camera track · ${curTrack.name || camEd.track}</div>
    <div style="opacity:.75;font-size:13px">${camEd.keys.length} keys · ${saved}${camEd.dirty ? ' · <b style="color:#ffb">changed</b>' : ''}</div>
    <div style="margin-top:6px">At <b>${metres} m</b> · ${camEdSection(camEd.u) || '–'}${camEd.play ? ' · <b style="color:#8f8">▶ playing</b>' : ''}${camEd.overview ? ' · <b>whole-track view</b>' : ''}</div>
    <div style="margin-top:4px">${k ? `Key <b>${i + 1}</b>: ` : 'Between keys: '}<b style="color:${here.mode === 'rail' ? '#ffd23c' : here.mode === 'auto' ? '#bbb' : '#6ef'}">${CAM_ED_NAMES[k ? (k.shot || 'rail') : here.mode]}</b></div>
    ${k ? `<div style="font-size:13px;opacity:.85">${k.s >= 0 ? 'left' : 'right'} ${Math.abs(k.s)} m · ${k.b >= 0 ? 'behind' : 'ahead'} ${Math.abs(k.b)} m · up ${k.h} m · lens ${k.fov}°</div>` : ''}
    ${camEd.grab ? '<div style="margin-top:4px;color:#8f8">A: pin the view you just had as a key here</div>' : ''}
    ${camEd.msgT > 0 ? `<div style="margin-top:4px;color:#ffb">${camEd.msg}</div>` : ''}
    <div style="margin-top:6px">${btn('prev', '◀ Key')}${btn('next', 'Key ▶')}${btn('add', '＋ Add')}${btn('del', '✕ Delete')}${btn('mode', '⇄ What it does')}</div>
    <div>${btn('play', camEd.play ? '■ Stop' : '▶ Play')}${btn('view', camEd.overview ? '🎥 Camera view' : '🗺 Whole track')}${btn('copy', '⧉ Copy')}${btn('reset', '↺ Reset')}${btn('close', '✓ Save & race')}</div>
    ${camEd.copied ? `<div style="margin-top:4px;color:#8f8">${camEd.copied}</div>` : ''}
    <textarea id="camEdText" readonly style="display:${camEd.copied ? 'block' : 'none'};width:100%;height:110px;margin-top:6px;background:#000;color:#cfe;border:1px solid #456;border-radius:6px;font:12px monospace">${camEd.copied ? camEdText().replace(/</g, '&lt;') : ''}</textarea>
    <div style="margin-top:8px;font-size:12.5px;opacity:.7;line-height:1.45">
      Pad: left stick slide · D-pad ◀▶ key to key · right stick ◀▶ swing round the spot, ▲▼ nearer/further · RT/LT up/down · RB/LB zoom ·
      A add · X delete · Y what it does · D-pad ▲ whole track · ▼ play · B save &amp; race<br>
      Keys: ←→ slide · , . key to key · A D swing · W S nearer/further · R F up/down · [ ] zoom · Enter add · Del · M · O · Space · Esc
    </div>`;
}
// the camera track drawn into the world while editing
function camEdBuild3d() {
  if (!camEd.group) {
    camEd.group = new T.Group();
    const lm = new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.6 });
    camEd.line = new T.Line(new T.BufferGeometry(), lm); camEd.line.renderOrder = 999; camEd.line.frustumCulled = false;
    camEd.tethers = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.35 }));
    camEd.tethers.renderOrder = 998; camEd.tethers.frustumCulled = false;
    camEd.group.add(camEd.line, camEd.tethers);
    const ball = (c, r) => { const m = new T.Mesh(new T.SphereGeometry(r, 12, 8), new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })); m.renderOrder = 1000; return m; };
    camEd.view = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: 0xff5050, depthTest: false, transparent: true, opacity: 0.9 }));
    camEd.view.renderOrder = 1001; camEd.view.frustumCulled = false; camEd.group.add(camEd.view);
    camEd.ghost = ball(0xff3030, 0.7); camEd.ghost.material.opacity = 0.75; camEd.camDot = ball(0xffffff, 1.4); camEd.group.add(camEd.ghost, camEd.camDot);
    camEd.ball = ball;
  }
  if (camEd.group.parent !== scene) scene.add(camEd.group);
  camEd.stale = true;
}
function camEdRefresh3d() {
  if (!camEd.stale || !camEd.group) return;
  camEd.stale = false;
  const keys = camEd.keys.slice().sort((a, b) => a.f - b.f); camEd.keys = keys;
  const M = Math.max(200, Math.min(1200, Math.round(camEdLen() / 3)));
  const pos = new Float32Array((M + 1) * 3), col = new Float32Array((M + 1) * 3), w = new T.Vector3();
  for (let j = 0; j <= M; j++) {
    const r = camRailAt(keys, j / M, w);
    pos.set([w.x, w.y, w.z], j * 3);
    col.set(r.mode === 'rail' ? [1, 0.82, 0.2] : r.mode === 'auto' ? [0.6, 0.6, 0.6] : [0.3, 0.9, 1], j * 3);
  }
  const g = camEd.line.geometry;
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeBoundingSphere();
  // a dot for each key and a thin line down to its spot on the race line
  const tp = new Float32Array(keys.length * 6);
  while (camEd.dots.length < keys.length) { const d = camEd.ball(0xffd23c, 1.2); camEd.dots.push(d); camEd.group.add(d); }
  camEd.dots.forEach((d, i) => { d.visible = i < keys.length; });
  keys.forEach((k, i) => {
    camKeyWorld(k, w); camEd.dots[i].position.copy(w);
    camEd.dots[i].material.color.set(k.shot && k.shot !== 'rail' ? (k.shot === 'auto' ? 0x999999 : 0x4ee6ff) : 0xffd23c);
    camRaceLine(k.f);
    tp.set([w.x, w.y, w.z, camRlP.x, camRlP.y + 0.5, camRlP.z], i * 6);
  });
  camEd.tethers.geometry.setAttribute('position', new T.BufferAttribute(tp, 3)); camEd.tethers.geometry.computeBoundingSphere();
}
function camEdSky() {
  if (!camEd.sky) return;
  camera.far = camEd.sky.far; if (scene.fog) { scene.fog.near = camEd.sky.fn; scene.fog.far = camEd.sky.ff; }
  camera.updateProjectionMatrix(); camEd.sky = null;
}
// every frame while open (the race is frozen, so this drives the camera itself)
function camEdTick() {
  const now = performance.now(), dt = Math.min(0.1, (now - camEd.lastT) / 1000); camEd.lastT = now;
  if (!curTrack || curTrack.id !== camEd.track) { camEdClose(); return; }
  camEdInput(dt);
  if (!camEd.open) return; // closed by a button just now: leave the race camera alone
  if (camEd.play) { camEd.u = (camEd.u + 28 * dt / camEdLen()) % 1; camEd.grab = null; }
  if (camEd.msgT > 0) { camEd.msgT -= dt; if (camEd.msgT <= 0) camEdPaint(); }
  camEdRefresh3d();
  const sel = camEdNear(camEd.u);
  const big = camEd.overview ? 5 : 1; camEd.line.material.opacity = camEd.overview ? 0.95 : 0.45; camEd.tethers.visible = camEd.overview; camEd.dots.forEach((d, i) => d.scale.setScalar((i === sel ? 1.9 : 1) * big)); camEd.ghost.scale.setScalar(camEd.overview ? 8 : 1); camEd.camDot.scale.setScalar(camEd.overview ? 4 : 1);
  // the ghost: where the pack would be
  const G = camRaceLine(camEd.u).clone(); G.y += 1;
  camEd.ghost.position.copy(G);
  camTarget.copy(G); // track scenery that follows the camera's aim (Starport's ring, shadows) follows the ghost
  const look = camEd.look.copy(G).addScaledVector(camRlT, 6);
  const r = camRailAt(camEd.keys, camEd.u, camEd.pos);
  let fov = r.fov;
  if (r.mode !== 'rail') {
    // a zone: roughly the Director shot it hands over to (Auto shows a plain chase)
    const sh = r.mode === 'auto' ? { yaw: 0.2, pitch: 0.6, zoomMin: 40, fov: 52 } : DIR_SHOTS[r.mode] ? DIR_SHOTS[r.mode]() : DIR_SHOTS.chase();
    const yaw = Math.atan2(camRlT.x, camRlT.z) + sh.yaw, d = sh.zoomMin || 38, p = sh.pitch;
    camEd.pos.set(look.x - Math.sin(yaw) * Math.cos(p) * d, look.y + Math.sin(p) * d, look.z - Math.cos(yaw) * Math.cos(p) * d);
    fov = sh.fov || 50;
  }
  camEd.camDot.position.copy(camEd.pos);
  if (camEd.overview) {
    // the whole track from high above
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = -1e9;
    for (let i = 0; i < N; i += 4) { const p = P[i]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); y1 = Math.max(y1, p.y || 0); }
    const ext = Math.max(x1 - x0, (z1 - z0) * camera.aspect) / 2 + 40;
    const hgt = (ext / Math.tan(25 * Math.PI / 180) / camera.aspect) * 1.3 + y1;
    // the track sits left of the panel
    const cx = (x0 + x1) / 2 + hgt * Math.tan(25 * Math.PI / 180) * camera.aspect * 0.3, cz = (z0 + z1) / 2;
    camera.position.set(cx, hgt, cz + hgt * 0.25); camera.up.set(0, 1, 0); camera.lookAt(cx, 0, cz);
    fov = 50;
    // see all of it: no fog, a long view
    if (!camEd.sky) { camEd.sky = { far: camera.far, fn: scene.fog && scene.fog.near, ff: scene.fog && scene.fog.far }; }
    camera.far = Math.max(camEd.sky.far, hgt * 2.5); if (scene.fog) { scene.fog.near = 1e5; scene.fog.far = 2e5; }
    camera.updateProjectionMatrix();
  } else {
    camEdSky();
    // the camera on its track (never inside the road or the ground)
    const floor = camRoadTop(camEd.pos.x, camEd.pos.z, 2) + 1.5;
    camera.position.set(camEd.pos.x, Math.max(camEd.pos.y, floor), camEd.pos.z);
    if (camEd.grab) { camera.position.copy(camEd.grab.pos); look.copy(camEd.grab.look); fov = camEd.grab.fov; }
    camera.lookAt(look);
  }
  camEd.camDot.visible = camEd.overview;
  // the line of sight: from the camera to what it films (whole-track view)
  camEd.view.visible = camEd.overview;
  if (camEd.overview) { const a = camEd.view.geometry.attributes.position; a.setXYZ(0, camEd.pos.x, camEd.pos.y, camEd.pos.z); a.setXYZ(1, look.x, look.y, look.z); a.needsUpdate = true; }
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (camEd.paintT === undefined || (camEd.paintT -= dt) <= 0) { camEd.paintT = 0.2; camEdPaint(); }
}
function camEdInput(dt) {
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  let scrub = 0, ds = 0, db = 0, dh = 0, dfov = 0, orb = 0, near = 0;
  const dz = v => (Math.abs(v) < 0.18 ? 0 : Math.sign(v) * (Math.abs(v) - 0.18) / 0.82);
  for (let i = 0; i < (ps ? ps.length : 0); i++) {
    const p = ps[i]; if (!p || !p.connected) continue;
    const prev = camEd.padPrev[i] || [], nowB = p.buttons.map((b, q) => pressed(p, q));
    const hit = q => nowB[q] && !prev[q];
    camEd.padPrev[i] = nowB;
    scrub += dz(p.axes[0] || 0);
    orb += dz(p.axes[2] || 0); near += dz(p.axes[3] || 0);
    dh += btn(p, 7) - btn(p, 6);
    dfov += (pressed(p, 4) ? 1 : 0) - (pressed(p, 5) ? 1 : 0);
    if (hit(0)) camEdAdd(!!camEd.grab);
    if (hit(2)) camEdDelete();
    if (hit(3)) camEdMode(1);
    if (hit(14)) camEdJump(-1);
    if (hit(15)) camEdJump(1);
    if (hit(12)) camEd.overview = !camEd.overview;
    if (hit(13)) camEd.play = !camEd.play;
    if (hit(1) || hit(10) || hit(9)) { camEdClose(); return; }
    if (hit(0) || hit(2) || hit(3) || hit(12) || hit(13) || hit(14) || hit(15)) camEdPaint();
  }
  const K = camEdKeys;
  scrub += (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0);
  orb += (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); near += (K.KeyS ? 1 : 0) - (K.KeyW ? 1 : 0); dh += (K.KeyR ? 1 : 0) - (K.KeyF ? 1 : 0);
  // J / L slide the camera sideways along the road, I / , in front / behind (the old moves)
  ds += (K.KeyJ ? 1 : 0) - (K.KeyL ? 1 : 0); db += (K.KeyI ? -1 : 0);
  dfov += (K.BracketLeft ? 1 : 0) - (K.BracketRight ? 1 : 0);
  if (scrub) { camEd.u = (camEd.u + scrub * dt * 60 / camEdLen() + 1) % 1; camEd.grab = null; }
  // the camera moves the way the stick points on screen: sideways is left/right of the road
  camEdNudge(ds * 22 * dt, db * 22 * dt, dh * 14 * dt, dfov * 20 * dt);
  // right stick: swing round the spot it films (about 70° a second) and move nearer / further
  camEdOrbit(-orb * 1.2 * dt, near * 25 * dt);
}
const camEdKeys = {};
window.addEventListener('keydown', e => {
  if (typeof IS_DEV === 'undefined' || !IS_DEV) return;
  if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) { if (camEd.open && e.code === 'Escape') document.activeElement.blur(); return; }
  if (!camEd.open) {
    if (e.code === 'KeyK' && !e.ctrlKey && !e.metaKey && !e.altKey && state !== 'lab') { e.preventDefault(); e.stopImmediatePropagation(); camEdOpen(); }
    return;
  }
  // while editing, the game doesn't see the keyboard
  e.preventDefault(); e.stopImmediatePropagation();
  camEdKeys[e.code] = true;
  const c = e.code;
  if (c === 'Escape' || c === 'KeyK') camEdClose();
  else if (c === 'Comma') camEdJump(-1); else if (c === 'Period') camEdJump(1);
  else if (c === 'Enter') camEdAdd(!!camEd.grab); else if (c === 'Delete' || c === 'Backspace') camEdDelete();
  else if (c === 'KeyM') camEdMode(e.shiftKey ? -1 : 1); else if (c === 'KeyO') camEd.overview = !camEd.overview;
  else if (c === 'Space') camEd.play = !camEd.play;
  else return;
  camEdPaint();
}, true);
window.addEventListener('keyup', e => { camEdKeys[e.code] = false; }, true);
window.addEventListener('blur', () => { for (const k in camEdKeys) camEdKeys[k] = false; });
// mouse: drag a key (it slides at its own height), or click the track to go there
function camEdMouse(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  return { x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: -((e.clientY - rect.top) / rect.height) * 2 + 1, px: e.clientX - rect.left, py: e.clientY - rect.top, w: rect.width, h: rect.height };
}
renderer.domElement.addEventListener('pointerdown', e => {
  if (!camEd.open) return;
  const m = camEdMouse(e), w = new T.Vector3();
  let best = -1, bd = 28;
  camEd.keys.forEach((k, i) => {
    camKeyWorld(k, w).project(camera); if (w.z > 1) return;
    const d = Math.hypot((w.x + 1) / 2 * m.w - m.px, (1 - w.y) / 2 * m.h - m.py); if (d < bd) { bd = d; best = i; }
  });
  if (best >= 0) { camEd.drag = best; camEd.u = camEd.keys[best].f; camEd.grab = null; e.preventDefault(); return; }
  // click on the ground: jump the ghost to the nearest bit of race line
  const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(m.x, m.y), camera);
  const hit = new T.Vector3(); if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -camRaceLine(camEd.u).y), hit)) return;
  const n = nearestOnTrack(hit.x, hit.z); camEd.u = n.i / N; camEd.grab = null; camEdPaint();
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!camEd.open || camEd.drag < 0) return;
  const k = camEd.keys[camEd.drag]; if (!k) return;
  const m = camEdMouse(e), w = camKeyWorld(k, new T.Vector3());
  const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(m.x, m.y), camera);
  const hit = new T.Vector3(); if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -w.y), hit)) return;
  const nk = camKeyFromWorld(k.f, hit, k.fov); k.s = nk.s; k.b = nk.b;
  if (k.shot && k.shot !== 'rail') { k.shot = 'rail'; camEdSay('This point now rides the camera track'); }
  camEd.dirty = true; camEd.stale = true;
});
window.addEventListener('pointerup', () => { if (camEd.drag >= 0) { camEd.drag = -1; camEdPaint(); } });

// hooks: the frozen race still draws every frame, so the editor drives the camera just before;
// the pads belong to the editor while it's open; L3 opens it mid-race
const camEdBaseDraw = draw;
draw = function () { if (camEd.open) camEdTick(); return camEdBaseDraw.apply(this, arguments); };
const camEdBasePoll = pollPads;
let camEdL3Was = {};
pollPads = function () {
  if (camEd.open) return;
  if (typeof IS_DEV !== 'undefined' && IS_DEV && state !== 'lab') {
    const ps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < (ps ? ps.length : 0); i++) {
      const p = ps[i]; if (!p || !p.connected) continue;
      const down = pressed(p, 10);
      if (down && !camEdL3Was[i]) { camEdL3Was[i] = true; camEdOpen(); if (camEd.open) return; }
      camEdL3Was[i] = down;
    }
  }
  return camEdBasePoll.apply(this, arguments);
};
// the 🛤 button sits with the camera buttons (dev builds)
setInterval(() => {
  if (typeof IS_DEV === 'undefined' || !IS_DEV || document.getElementById('camEdBtn')) return;
  const row = document.getElementById('camStyleBtn') && document.getElementById('camStyleBtn').parentElement; if (!row) return;
  const b = document.createElement('button'); b.id = 'camEdBtn'; b.textContent = '🛤'; b.title = 'Camera track editor (L3 / K)';
  b.style.cssText = 'font:700 16px system-ui,sans-serif;color:#fff;background:rgba(10,20,40,.7);border:2px solid rgba(255,255,255,.5);border-radius:18px;padding:5px 12px;touch-action:manipulation';
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (camEd.open) camEdClose(); else camEdOpen(); });
  row.insertBefore(b, row.firstChild);
}, 1000);
function camEdDump() {
  const pt = f => { camRaceLine(f); return { x: Math.round(camRlP.x), y: +camRlP.y.toFixed(1), z: Math.round(camRlP.z), hdg: Math.round(Math.atan2(camRlT.x, camRlT.z) * 180 / Math.PI) }; };
  const secs = (curTrack.sections || []).map(s => ({ name: s.name, from: +s.from.toFixed(4), to: +s.to.toFixed(4), a: pt(s.from), m: pt((s.from + s.to) / 2) }));
  const lh = typeof BEACH !== 'undefined' && BEACH.lighthouse ? { x: Math.round(BEACH.lighthouse.x), y: Math.round(BEACH.lighthouse.y), z: Math.round(BEACH.lighthouse.z) } : null;
  return { id: curTrack.id, N, len: Math.round(camEdLen()), secs, lighthouse: lh };
}
window.__camRail = { get blend() { return camRailBlend; }, get u() { return camRailU; }, dir: camDir, fromWorld: (f, x, y, z, fov) => camKeyFromWorld(f, new T.Vector3(x, y, z), fov), setKeys: (k) => { camEd.keys = k; camEd.stale = true; camEd.dirty = true; }, dump: camEdDump, ed: camEd, open: camEdOpen, close: camEdClose, keys: () => camRailKeys(), text: () => camEd.keys && camEdText(), rails: CAM_RAILS, saved: () => camSavedRails, now: camRailNow, at: (u) => { const k = camRailKeys(); if (!k) return null; const w = new T.Vector3(); const r = camRailAt(k, u, w); return { x: w.x, y: w.y, z: w.z, fov: r.fov, mode: r.mode }; }, addKey: () => camEdAdd(false), orbit: camEdOrbit, mode: camEdMode, nudge: camEdNudge, jump: camEdJump, save: camEdSave };
