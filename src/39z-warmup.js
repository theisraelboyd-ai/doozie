// ---------- Warm-up before the race, with a track map to look at (Quentin 12-21) ----------
// Quentin found the game froze for a couple of seconds "when the sandstorm starts" on Sunfall Dunes, and asked
// for everything to be loaded up front like a normal video game, behind a short loading screen that shows the
// track, where the weapons are and a few tactics.
//   Why it froze: three.js builds one shader program per surface for the exact set of lights in the scene.
//   The car headlights (a SpotLight in each car, 04-cars.js) were switched on by showing them, so the first
//   time they came on in a race (the sandstorm and dusk on Sunfall Dunes, night in the Magical Forest) every
//   lit surface on the track was rebuilt at once: 25 programs, 2.3 s in the test browser. A car knocked out at
//   night took its light with it and did the same again.
//   1) Headlight rig: the lights themselves now live in a fixed rig here, one per car in the match, shown for
//      the whole race on tracks whose headlights can come on. The car's own SpotLight is kept only as a
//      marker: the old code still switches it on and off and sets its brightness, the rig copies that across
//      as brightness only, so the light set never changes mid-race. Day-only tracks have no rig lights at all.
//   2) Warm-up: when a match starts, every surface on the track (shown or hidden: storm sand, night lights,
//      wreck pieces) is compiled and its pictures sent to the graphics card before the countdown, while the
//      game draws nothing but the loading screen (drawing a half-built surface makes the browser wait for it).
//   3) The loading screen: a map of the lap with a marker running round it, the section names, the weapon
//      pickups (stars = the good ones, most hidden inside props) and tips for the track. It goes up before
//      the track is built, so choosing a level never just freezes on the menu. With people playing it stays up at least
//      TUNING.warm.minShow seconds; A (or any key or tap) starts the race once the warm-up is done.
TUNING.warm = {
  on: 1,         // warm up before the race (0 = off, the old way)
  minShow: 4,    // seconds the track map shows at least when people are playing (computer-only races don't wait)
  maxWait: 20,   // start anyway once the bar has not moved for this long (a slow driver keeps it moving; 3 min at most)
  menu: 1,       // get a level ready in the background before it shows behind the menu (0 = off, the menu freezes meanwhile)
  lap: 7,        // seconds for the marker to run once round the map
};
TUNING_RANGES.warm = {
  on: [0, 1, 1, 'Warm up graphics before the race'], minShow: [0, 12, 0.5, 'Track map shows at least (s)'],
  maxWait: [3, 40, 1, 'Start anyway when loading stalls this long (s)'], menu: [0, 1, 1, 'Prepare menu levels in the background'], lap: [3, 20, 0.5, 'Map fly-round time (s)'],
};
// tracks whose headlights come on and off during a race (their day clocks)
const HL_LIVE = new Set(['dunes', 'forest']);
const HLR = { root: new T.Group(), lights: [], on: false };
HLR.root.name = 'headlightRig'; scene.add(HLR.root);
for (let i = 0; i < cars.length; i++) {
  const l = new T.SpotLight(0xfff1d6, 0, 46, 0.55, 0.55, 1.4), tg = new T.Object3D();
  l.target = tg; l.visible = false; HLR.root.add(l, tg); HLR.lights.push(l);
}
// the car's own SpotLight becomes a marker: three.js never counts it, the rig reads what the game asked for
function hlAnchor(hl) {
  if (!hl || hl.userData.hlAnchor) return;
  let want = !!hl.visible;
  Object.defineProperty(hl, 'visible', { configurable: true, get() { return false; }, set(v) { want = !!v; } });
  hl.userData.hlAnchor = () => want;
}
const hlrBaseMake = makeCarMesh;
makeCarMesh = function () { const m = hlrBaseMake.apply(this, arguments); hlAnchor(m.group.userData.headlight); return m; };
for (const c of cars) hlAnchor(c.mesh.group.userData.headlight);
const hlrV = new T.Vector3();
function hlrShown(o) { let p = o.parent; while (p) { if (!p.visible) return false; if (p === scene) return true; p = p.parent; } return false; }
function hlrTick() {
  HLR.on = !!(curTrack && (curTrack.night || HL_LIVE.has(curTrack.id)));
  cars.forEach((c, i) => {
    const l = HLR.lights[i], hl = c.mesh && c.mesh.group.userData.headlight;
    // fixed for the whole match: changes only when a match starts (in the menu: the lights the next match will have)
    l.visible = HLR.on && (state === 'menu' && !netClient ? settings.slots[i] !== 'off' : !!c.active);
    if (!l.visible) return;
    const on = hl && hl.userData.hlAnchor && hl.userData.hlAnchor() && hlrShown(hl);
    l.intensity = on ? hl.intensity : 0;
    if (!on) return;
    hl.updateWorldMatrix(true, false); l.position.setFromMatrixPosition(hl.matrixWorld);
    const tg = hl.target; tg.updateWorldMatrix(false, false); l.target.position.copy(hlrV.setFromMatrixPosition(tg.matrixWorld));
    l.color.copy(hl.color); l.distance = hl.distance; l.angle = hl.angle; l.penumbra = hl.penumbra; l.decay = hl.decay;
  });
}

// ----- the warm-up -----
const WARM = { busy: false, t0: 0, minT: 0, total: 0, left: 0, tex: [], mats: null, el: null, cv: null, map: null, skip: false, ready: false };
const warmBaseNewRound = newRound;
newRound = function () { const r = warmBaseNewRound.apply(this, arguments); if (roundNo === 1) warmStart(); return r; };
function warmStart() {
  if (!TUNING.warm.on || netClient) return;
  const human = activeCars().some(c => c.human);
  menuWarmStop(); // (whatever the menu had got ready is kept by the graphics card, so this goes quickly)
  WARM.busy = true; WARM.t0 = performance.now(); WARM.progT = null; WARM.left = -1; WARM.skip = false; WARM.ready = false;
  WARM.compiled = false; WARM.rehearsed = false; WARM.mats = []; WARM.tex = []; WARM.total = 0; WARM.compileMs = 0;
  WARM.minT = human ? TUNING.warm.minShow : 0;
  warmShow();
}
// the compile runs from draw (after the frame's track tick has set the day's lights, fog and reflections) and
// only once the track's sky pictures are in (they change the surfaces), into the same kind of target Fancy
// draws into: three.js builds a different program for the screen and for an off-screen picture (no tone
// mapping, linear colour), and Fancy draws through the effects chain, so compiling for the screen built the
// wrong ones (12-21: the Dunes pyramid still froze, one surface at a time, as each came into view)
function warmCompile() {
  hlrTick(); // the match's light set, before anything is compiled
  const t0 = performance.now(), fancy = settings.gfx === 'fancy' && typeof composer !== 'undefined' && composer;
  // things that only appear mid-race get a sample in the scene while it compiles (the item pop-up over a car)
  const samples = [];
  try { if (typeof makePopSprite === 'function') { const sp = makePopSprite(Object.keys(ITEMS)[0]); scene.add(sp); samples.push(sp); } } catch (e) { }
  // ... and one of each weapon, pickup, mine and roof attachment, put far below the track while it compiles
  // (their materials are shared with the real ones, so they're only taken out again, not thrown away)
  const onCar = [], S = (fn, roof) => { try { const o = fn(); if (o && o.isObject3D) { o.position.set(0, -500, 0); scene.add(o); samples.push(o); if (roof) onCar.push(o); } } catch (e) { } };
  const ids = typeof ITEMS !== 'undefined' ? Object.keys(ITEMS) : [];
  for (const id of ids) { if (typeof makeWeaponModel === 'function') S(() => makeWeaponModel(id), true); if (typeof makePickup === 'function') { S(() => makePickup(id, true)); S(() => makePickup(id, false)); } }
  if (typeof makeHazardMesh === 'function') for (const k of ['oil', 'mine']) S(() => makeHazardMesh(k));
  if (typeof makeAttObj === 'function') for (const k of ['flame', 'ram', 'gloveL', 'gloveR', 'ball0', 'ball1', 'ball2', 'ball3']) S(() => makeAttObj(k), true);
  for (const f of [typeof makeArcDot === 'function' && makeArcDot, typeof makeArcRing === 'function' && makeArcRing, typeof makeBtLock === 'function' && makeBtLock]) if (f) S(f);
  // the boost-pad turbo: flames, wind streaks and the see-through ghost copies of the car
  // (copies, as turboFor makes them: the originals are never in the scene, so Starport's bend never marks them)
  if (typeof turboGeo === 'function') S(() => { const G = turboGeo(), g = new T.Group(); g.add(new T.Mesh(G.cone, G.outer.clone()), new T.Mesh(G.cone, G.inner.clone()), new T.Mesh(G.streak, G.wind.clone()), new T.Mesh(G.cone, new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); return g; });
  // the nuke's target markings on the road (picture discs, plain and glowing)
  if (typeof wmFlat === 'function' && typeof WM_TEX !== 'undefined') S(() => { const g = new T.Group(), d = new T.CircleGeometry(1, 8); g.add(new T.Mesh(d, wmFlat(WM_TEX.stripes, 0xffffff, 0.9)), new T.Mesh(d, wmFlat(WM_TEX.glowRing, 0xff2a1a, 0.5, true))); return g; });
  // a machine gun's hot barrel (its own copy of the trim paint, glowing; cars' weapons get the headlight fix)
  if (typeof WS !== 'undefined' && WS.trim) S(() => { const m = WS.trim.clone(); m.emissive = new T.Color(0xff5a10); return new T.Mesh(new T.BoxGeometry(0.1, 0.1, 0.1), m); }, true);
  // the broken-scenery chunks (one shared batch, made the first time something breaks)
  if (typeof wkPool === 'function') S(() => { const w = wkPool(), o = new T.InstancedMesh(w.geometry, w.material, 1); o.setMatrixAt(0, new T.Matrix4()); o.setColorAt(0, new T.Color(1, 1, 1)); o.castShadow = true; o.frustumCulled = false; return o; });
  // the vehicles' own weapons (air horn waves, hay bale, bell rings, abducto-beam and its ship) and the comic hit words
  if (typeof vNetMesh === 'function') for (const k of ['wave', 'bale', 'ring', 'beam']) S(() => vNetMesh(k));
  if (typeof hitWordTex === 'function') HIT_WORDS.forEach((w, i) => { const t = hitWordTex(i); if (!t.userData.sent) { t.userData.sent = true; renderer.initTexture(t); } });
  // the shield bubble (built the first time a car picks one up)
  S(() => { const m = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ transparent: true, opacity: 0.5 })); if (typeof wsShieldLook === 'function' && TUNING.models && TUNING.models.styled) wsShieldLook(m); return m; });
  // the explosion and spark pools: made now (far below, gone at once) so they're in the scene to compile
  try {
    if (typeof boomFx === 'function' && typeof fxList !== 'undefined') { boomFx(0, -500, 0, 4); for (const f of fxList) { f.live = false; f.m.visible = false; } }
    if (typeof burst === 'function' && typeof parts !== 'undefined') { burst(0, -500, 0, 0xff6f00, 2, 1, 1, 0.01); burst(0, -500, 0, 0x777777, 2, 1, 1, 0.01); }
  } catch (e) { }
  // a roof weapon gets the headlight fix (39-headlight-wash.js) once it's on a car: do that now, as it will be
  if (typeof hlWashGroup === 'function') for (const o of onCar) hlWashGroup(o);
  WARM.samples = samples;
  let mats; const prevRT = renderer.getRenderTarget();
  try {
    if (fancy) renderer.setRenderTarget(composer.readBuffer);
    mats = renderer.compile(scene, camera);
    // Starport bends everything new in the scene a few frames after it appears, so a new weapon or flash is
    // drawn once straight and then bent: both versions are made now
    if (curTrack && curTrack.id === 'starport' && typeof spBendTick === 'function') { spBendScan = 0; spBendTick(); for (const m of renderer.compile(scene, camera)) mats.add(m); }
    for (const m of warmShadowCompile()) mats.add(m);
  } catch (e) { console.warn('warm-up:', e); mats = mats || new Set(); }
  finally { renderer.setRenderTarget(prevRT); } // (the samples stay, far below, for the rehearsal frame's shadow versions)
  // pictures not on the graphics card yet (hidden things, night maps...): sent a few per frame
  const tex = new Set(), add = t => { if (t && t.isTexture && !t.isRenderTargetTexture) tex.add(t); };
  for (const m of mats) {
    for (const k in m) { const v = m[k]; if (v && v.isTexture) add(v); }
    if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) add(v); else if (Array.isArray(v)) v.forEach(add); }
  }
  // with parallel compiling the driver works in the background and we only ask whether each is done; without
  // it, each program is finished one at a time across frames (a few per frame), so the bar keeps moving
  WARM.par = !!renderer.extensions.get('KHR_parallel_shader_compile');
  WARM.mats = [...new Set([...mats].map(m => renderer.properties.get(m).currentProgram).filter(Boolean))];
  WARM.total = WARM.mats.length + tex.size; WARM.tex = [...tex]; WARM.progT = null;
  WARM.compileMs = Math.round(performance.now() - t0); WARM.compiled = true;
}
// Shadows are drawn with three.js's own plain depth surface, one version for every kind of thing that casts one
// (single or many copies, tinted copies, which side) and number of lights. Made while drawing, each one stops the
// page, so a stand-in of every kind is prepared with everything else (without fog, as three.js draws shadows).
const WARM_DEPTH = {}; // (kept: a surface that is thrown away takes its program with it)
const WARM_SHADOW_SIDE = { [T.FrontSide]: T.BackSide, [T.BackSide]: T.FrontSide, [T.DoubleSide]: T.DoubleSide };
function warmShadowCompile() {
  if (!renderer.shadowMap.enabled || !sun.castShadow) return [];
  const seen = new Set(), g = new T.Group();
  scene.traverse(o => {
    if (!o.isMesh || !o.castShadow || o.customDepthMaterial) return;
    for (const m of [].concat(o.material || [])) {
      if (!m || m.alphaTest > 0 || m.alphaMap || m.displacementMap) continue; // (these get a surface of their own)
      const side = m.shadowSide != null ? m.shadowSide : WARM_SHADOW_SIDE[m.side], k = [side, !!o.isInstancedMesh, !!o.instanceColor].join();
      if (seen.has(k)) continue; seen.add(k);
      const d = WARM_DEPTH[side] || (WARM_DEPTH[side] = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side }));
      const s = o.isInstancedMesh ? new T.InstancedMesh(o.geometry, d, 1) : new T.Mesh(o.geometry, d);
      if (o.instanceColor) s.setColorAt(0, new T.Color(1, 1, 1));
      g.add(s);
    }
  });
  const fog = scene.fog; scene.fog = null;
  try { return renderer.compile(g, camera, scene); } finally { scene.fog = fog; }
}
function warmPending() {
  if (BF.loading) return true; // Bigfoot's model (17-b-bigfoot.js)
  if (typeof DSKY !== 'undefined' && DSKY.loading) return true;  // the Blender skies change surfaces when they arrive
  if (typeof VSKY !== 'undefined' && VSKY.loading) return true;
  // Thistlebridge's photo sky brings its own reflections: surfaces compiled before it arrives are built again
  if (typeof TH_SKY !== 'undefined' && curTrack && curTrack.id === 'thistle' && settings.gfx === 'fancy' && TH_SKY.mesh && !TH_SKY.mesh.visible) return true;
  return false;
}
function warmStep() {
  if (!WARM.compiled) {
    if (warmPending() && (performance.now() - WARM.t0) / 1000 < TUNING.warm.maxWait) return; // the sky pictures first
    warmCompile();
  }
  const T0 = performance.now();
  while (WARM.tex.length && performance.now() - T0 < 12) { const t = WARM.tex.pop(); try { if (t.image || t.isDataTexture) renderer.initTexture(t); } catch (e) { } }
  if (WARM.mats.length && WARM.par) WARM.mats = WARM.mats.filter(p => !p.isReady());
  else if (WARM.mats.length) { const T1 = performance.now(); do { const p = WARM.mats.pop(); try { p.getUniforms(); } catch (e) { } } while (WARM.mats.length && performance.now() - T1 < 25); }
  const left = WARM.mats.length + WARM.tex.length, nowT = performance.now();
  if (left !== WARM.left || WARM.progT == null) WARM.progT = nowT; // the bar moved: keep waiting, however long the graphics driver takes
  WARM.left = left;
  const el = (nowT - WARM.t0) / 1000, stuck = (nowT - WARM.progT) / 1000;
  WARM.ready = !WARM.left || stuck > TUNING.warm.maxWait || el > 180;
  // one rehearsal frame, drawn behind the loading screen with nothing culled: builds the shadow and depth
  // versions of every surface (those are only made while drawing), then the race starts on a warm cache
  if (MENUW.busy && (MENUW.queue || WARM.ready) && !menuCaughtUp()) return;
  if (WARM.ready && !WARM.rehearsed && MENUW.busy && settings.gfx === 'fancy') { if (!menuRehearse()) return; WARM.rehearsed = true; }
  if (WARM.ready && !WARM.rehearsed) { WARM.rehearsed = true; warmRehearse(); return; }
  if (WARM.ready && (el >= WARM.minT || WARM.skip)) warmEnd();
}
function warmRehearse() {
  const t0 = performance.now(), off = [];
  scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.frustumCulled) { o.frustumCulled = false; off.push(o); } });
  try { warmBaseDraw(); } catch (e) { console.warn('warm-up rehearsal:', e); }
  for (const o of off) o.frustumCulled = true;
  warmDropSamples();
  WARM.rehearseMs = Math.round(performance.now() - t0);
}
// (taken out, not disposed: a program with no users left is thrown away and built again)
function warmDropSamples() { for (const o of WARM.samples || []) if (o.parent) o.parent.remove(o); WARM.samples = null; }
function warmEnd() {
  warmDropSamples();
  if (MENUW.busy) { MENUW.runs++; MENUW.ms = Math.round(performance.now() - WARM.t0); menuWarmStop(); return; }
  MENUW.key = menuWarmKey(); // back in the menu after this race, nothing needs doing
  WARM.busy = false; window.__warm.last = { ms: Math.round(performance.now() - WARM.t0), compileMs: WARM.compileMs, rehearseMs: WARM.rehearseMs, items: WARM.total, programs: renderer.info.programs.length };
  if (WARM.el) WARM.el.style.display = 'none';
}
// ----- the same for the level behind the menu (Quentin 12-22: still slow "when it's displaying the levels in the background") -----
// A new level behind the menu used to be drawn straight away: about 30 surfaces were then built one after the
// other in the middle of a frame, and the whole menu froze for it (4-5 s in the test browser). Now the last
// picture stays up, with a small "Getting ... ready" note, while the level is prepared exactly as for a race.
// The menu keeps working meanwhile, and the race's own loading screen then finds nearly everything done.
const MENUW = { key: '', busy: false, runs: 0, ms: 0, el: null, queue: null, rt: null, sent: false, fence: null, fenceT: 0 };
function menuWarmKey() { // anything that makes three.js build the surfaces again
  const e = scene.environment;
  return [trackGroup && trackGroup.uuid, settings.gfx, e && e.image ? e.image.height : 0, HLR.lights.filter(l => l.visible).length].join('|');
}
function menuWarmStop() { warmDropSamples(); menuRehearseDrop(); if (MENUW.fence) { renderer.getContext().deleteSync(MENUW.fence); MENUW.fence = null; } MENUW.busy = false; if (MENUW.el) MENUW.el.style.opacity = 0; }
// the rehearsal for the menu, a few surfaces per frame into a small off-screen picture: done in one go it froze
// the menu for as long as all the building it replaces. True once everything has been drawn once.
// Has the graphics card finished what it was given? Asked without waiting: drawing on top of a backlog makes the
// whole page stand still until the card is through it.
function menuCaughtUp() {
  const gl = renderer.getContext();
  if (!MENUW.fence) { if (!MENUW.sent) return true; MENUW.sent = false; MENUW.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); MENUW.fenceT = performance.now(); return false; }
  if (gl.getSyncParameter(MENUW.fence, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - MENUW.fenceT < TUNING.warm.maxWait * 1000) return false;
  gl.deleteSync(MENUW.fence); MENUW.fence = null; return true;
}
const MENU_BATCH = { programs: 3, points: 400000 }; // per frame
function menuRehearse() {
  MENUW.sent = true; // (work for the graphics card follows)
  if (!MENUW.queue) {
    const by = new Map();
    scene.traverseVisible(o => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material, k = (m && renderer.properties.get(m).currentProgram) || m;
      if (!by.has(k)) by.set(k, []); by.get(k).push(o);
    });
    const q = MENUW.queue = []; let cur = null, progs = 0, pts = 0;
    for (const list of by.values()) {
      progs++;
      for (const o of list) {
        const at = o.geometry && o.geometry.attributes.position, n = (at ? at.count : 0) * (o.isInstancedMesh ? o.count : 1);
        if (!cur || progs > MENU_BATCH.programs || pts + n > MENU_BATCH.points) { q.push(cur = []); progs = 1; pts = 0; }
        cur.push(o); pts += n;
      }
    }
    MENUW.batches = q.length; MENUW.rt = composer.readBuffer.clone(); MENUW.rt.setSize(160, 90);
    // three.js asks each program for its settings the first time it's used, and the answer waits for everything drawn
    // so far: ask now, while the card is idle, so nothing has to wait in the middle of the drawing
    for (const p of renderer.info.programs) { try { p.getUniforms(); p.getAttributes(); } catch (e) { } }
    return false;
  }
  const batch = MENUW.queue.shift();
  if (batch) {
    const now = new Set(batch), undo = [], prevRT = renderer.getRenderTarget();
    scene.traverseVisible(o => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      undo.push(o, o.layers.mask, o.frustumCulled);
      if (now.has(o)) o.frustumCulled = false; else o.layers.mask = 0; // (not drawn this time, its children still are)
    });
    try { renderer.setRenderTarget(MENUW.rt); renderer.render(scene, camera); }
    finally { renderer.setRenderTarget(prevRT); for (let i = 0; i < undo.length; i += 3) { undo[i].layers.mask = undo[i + 1]; undo[i].frustumCulled = undo[i + 2]; } }
  }
  if (MENUW.queue.length) return false;
  menuRehearseDrop(); return true;
}
function menuRehearseDrop() { MENUW.queue = null; if (MENUW.rt) { MENUW.rt.dispose(); MENUW.rt = null; } }
function menuWarmNote() {
  if (performance.now() - WARM.t0 < 500 || !curTrack) return; // (not for a blink)
  if (!MENUW.el) {
    const el = MENUW.el = document.createElement('div'); el.id = 'menuLoad';
    el.style.cssText = 'position:fixed;left:50%;bottom:2vh;transform:translateX(-50%);z-index:57;padding:.8vh 1.6vh;border-radius:.6vh;background:#0c0e12d0;color:#eef0f2;font:600 2vh \'Barlow Condensed\',system-ui,sans-serif;letter-spacing:.04em;pointer-events:none;opacity:0;transition:opacity .25s';
    document.body.appendChild(el);
  }
  const t = `Getting ${curTrack.name} ready…`; if (MENUW.el.textContent !== t) MENUW.el.textContent = t;
  MENUW.el.style.opacity = 1;
}
function menuWarmTick() { // true while the level isn't ready to be drawn
  if (!TUNING.warm.on || !TUNING.warm.menu || state !== 'menu' || netClient) { if (MENUW.busy) menuWarmStop(); return false; }
  if (warmPreBusy) return true; // START was pressed: the race's loading screen is about to take over
  const key = menuWarmKey();
  if (key !== MENUW.key) {
    menuWarmStop(); MENUW.key = key; MENUW.busy = true; MENUW.sent = true;
    Object.assign(WARM, { t0: performance.now(), progT: null, left: -1, skip: false, ready: false, compiled: false, rehearsed: false, mats: [], tex: [], total: 0, minT: 0 });
  }
  if (!MENUW.busy) return false;
  try { warmStep(); } catch (e) { console.warn('menu warm-up:', e); menuWarmStop(); }
  if (MENUW.busy) menuWarmNote();
  return MENUW.busy;
}
const warmBaseDraw = draw;
draw = function () {
  hlrTick();
  if (menuWarmTick()) return;
  if (WARM.busy) {
    if (state === 'countdown') stateT = 3.2; // hold the countdown behind the loading screen
    warmStep(); warmPaint();
    if (WARM.busy) return; // nothing is drawn until every surface is ready
  }
  return warmBaseDraw.apply(this, arguments);
};
addEventListener('keydown', () => { if (WARM.busy) WARM.skip = true; });
addEventListener('pointerdown', () => { if (WARM.busy) WARM.skip = true; });
// pads: A or START starts the race once it's ready (polled here: the pad code is busy with the race)
let warmPadPrev = false;
setInterval(() => {
  if (!WARM.busy) { warmPadPrev = true; return; }
  let down = false; for (const p of (navigator.getGamepads ? navigator.getGamepads() : [])) if (p && p.buttons && ((p.buttons[0] && p.buttons[0].pressed) || (p.buttons[9] && p.buttons[9].pressed))) down = true;
  if (down && !warmPadPrev) WARM.skip = true; warmPadPrev = down;
}, 50);

// the loading screen goes up before the track is built (building is one big step that can take seconds on
// the K16), so the screen never just freezes on the menu
let warmPreBusy = false;
const warmBaseStart = startMatch;
startMatch = function () {
  if (warmPreBusy) return; // already on its way: a second START must not start the match twice
  const args = arguments, self = this;
  const def = settings.track !== 'random' && TRACKS.find(t => t.id === settings.track);
  const rebuild = def && (!curTrack || curTrack.id !== def.id || (curTrack.stale && curTrack.stale()));
  if (!TUNING.warm.on || netClient || !rebuild || (state !== 'menu' && state !== 'matchEnd')) return warmBaseStart.apply(self, args);
  warmPreBusy = true; warmPanel(def, null);
  requestAnimationFrame(() => requestAnimationFrame(() => { warmPreBusy = false; try { warmBaseStart.apply(self, args); } finally { if (!WARM.busy && WARM.el) WARM.el.style.display = 'none'; } }));
};
// ----- the loading screen: track map, weapons, tips -----
const WARM_TIPS = {
  dunes: ['Three roads over The pyramid: straight up and over the top for the gold homing missile, or round the sides for missiles (right) and mines (left).',
    'Camel corner: the red rug on the inside is a short cut, if the herd lets you through.',
    'The day runs on as you race. At sunset a sandstorm blows in and the headlights come on.'],
  beach: ['Blast the lighthouse and it falls across the road.', 'When the wave comes, the water drags cars and props along: hold your line.', 'Jump the mansion roofs for a faster way through.'],
  starport: ['Ride the boost chevrons and fly the jumps, and keep the track ahead in sight.', 'Fall too far behind and the station wipes you out.'],
  volcano: ['The volcano gets angrier every lap: ash, lava, falling rocks, burning bridges.', 'It erupts when every car is on the bottom straight.'],
  thistle: ['The castle courtyard is a quarter of the lap: watch the walls.', 'Smash the loot carts for weapons.'],
  forest: ['Bounce off the big mushrooms.', 'Mind the deer herds crossing the road.', 'The seasons change as you race: night brings the headlights on.'],
};
const WARM_COMMON = ['Hold fire to lob a bomb ahead of you.', 'The good weapons hide inside smashable things by the road.', 'Drop too far behind the leader and you are out.'];
function warmShow() { warmPanel(curTrack || {}, true); }
function warmPanel(def, withMap) {
  if (!WARM.el) {
    const el = WARM.el = document.createElement('div'); el.id = 'warmLoad';
    el.style.cssText = 'position:fixed;inset:0;z-index:58;display:flex;align-items:center;justify-content:center;gap:3vw;padding:4vh 4vw;box-sizing:border-box;background:radial-gradient(ellipse at 40% 40%,#22262e,#0c0e12);color:#eef0f2;font-family:Barlow,system-ui,sans-serif';
    el.innerHTML = '<canvas data-c style="height:84vh;max-width:58vw;aspect-ratio:1"></canvas><div style="flex:1;max-width:34vw;display:flex;flex-direction:column;gap:1.6vh">'
      + '<div style="font:700 1.6vh \'Barlow Condensed\',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#ffb300">Next track</div>'
      + '<div data-n style="font:800 italic 6vh/1 \'Barlow Condensed\',sans-serif"></div><div data-s style="font:600 2.6vh \'Barlow Condensed\',sans-serif;color:#ffb300;min-height:3.2vh"></div>'
      + '<ul data-t style="margin:0;padding-left:1.2em;font-size:2.2vh;line-height:1.35;display:flex;flex-direction:column;gap:1vh"></ul>'
      + '<div style="font-size:1.8vh;color:#aab"><span style="color:#ffd740">★</span> good weapon (most hide inside a prop: smash it) &nbsp; <span style="color:#fff">●</span> weapon</div>'
      + '<div style="height:1vh;border-radius:.5vh;background:#ffffff1c;overflow:hidden"><div data-b style="height:100%;width:0;background:#ffb300;transition:width .2s"></div></div><div data-g style="font-size:1.9vh;color:#aab"></div></div>';
    document.body.appendChild(el); WARM.cv = el.querySelector('[data-c]');
  }
  const el = WARM.el;
  el.querySelector('[data-n]').textContent = def.name || 'Get ready';
  const ul = el.querySelector('[data-t]'); ul.textContent = '';
  for (const t of [...(WARM_TIPS[def.id] || []), ...WARM_COMMON].slice(0, 5)) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }
  el.style.display = 'flex';
  if (!withMap) { WARM.map = null; const c = WARM.cv; c.getContext('2d').clearRect(0, 0, c.width, c.height); el.querySelector('[data-s]').textContent = ''; el.querySelector('[data-b]').style.width = '4%'; el.querySelector('[data-g]').textContent = 'Welcome to Doozie! Loading, please wait…'; return; }
  WARM.map = warmMapData();
  warmPaint();
}
function warmMapData() {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const items = settings.weapons && typeof crates !== 'undefined' ? crates.map(c => ({ x: c.x, z: c.z, gold: !!c.gold })) : [];
  return { x0, x1, z0, z1, y0, y1, items, secs: (curTrack && curTrack.sections) || [] };
}
function warmPaint() {
  const cv = WARM.cv, M = WARM.map; if (!cv || !M || !P.length) return;
  const S = Math.round(Math.min(1400, cv.clientHeight * Math.min(2, devicePixelRatio || 1))) || 800;
  if (cv.width !== S) { cv.width = cv.height = S; }
  const g = cv.getContext('2d'), pad = S * 0.08, sc = (S - 2 * pad) / Math.max(M.x1 - M.x0, M.z1 - M.z0, 1);
  const ox = pad + ((S - 2 * pad) - (M.x1 - M.x0) * sc) / 2, oz = pad + ((S - 2 * pad) - (M.z1 - M.z0) * sc) / 2;
  const X = x => ox + (x - M.x0) * sc, Z = z => oz + (z - M.z0) * sc; // seen from above, the camera's usual way round
  g.clearRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
  const path = () => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z)))); g.closePath(); };
  path(); g.strokeStyle = '#00000080'; g.lineWidth = S * 0.03; g.stroke();
  // the road, lighter where it's higher
  const hy = Math.max(1, M.y1 - M.y0), w = Math.max(S * 0.012, ROAD_W * 2 * sc);
  for (let i = 0; i < N; i += 2) { const a = P[i], b = P[(i + 2) % N], h = (a.y - M.y0) / hy; g.strokeStyle = `rgb(${90 + h * 120},${96 + h * 120},${108 + h * 115})`; g.lineWidth = w; g.beginPath(); g.moveTo(X(a.x), Z(a.z)); g.lineTo(X(b.x), Z(b.z)); g.stroke(); }
  // start line
  { const p = P[0], n = NRM[0]; g.strokeStyle = '#fff'; g.lineWidth = S * 0.006; g.beginPath(); g.moveTo(X(p.x + n.x * 14), Z(p.z + n.z * 14)); g.lineTo(X(p.x - n.x * 14), Z(p.z - n.z * 14)); g.stroke(); }
  // weapons
  for (const it of M.items) {
    const x = X(it.x), z = Z(it.z), r = S * 0.009;
    if (it.gold) { g.fillStyle = '#ffd740'; g.font = `900 ${Math.round(S * 0.032)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', x, z); }
    else { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, z, r * 0.8, 0, 6.283); g.fill(); }
  }
  // the fly-round: a marker running the lap with a trail, naming each section as it passes
  const u = ((performance.now() - WARM.t0) / 1000 / TUNING.warm.lap) % 1, k = Math.floor(u * N);
  for (let j = 0; j < 40; j++) { const i = (k - j * 3 + N * 4) % N, p = P[i]; g.fillStyle = `rgba(255,179,0,${0.5 * (1 - j / 40)})`; g.beginPath(); g.arc(X(p.x), Z(p.z), w * 0.45 * (1 - j / 60), 0, 6.283); g.fill(); }
  const p = P[k]; g.fillStyle = '#ffb300'; g.strokeStyle = '#000'; g.lineWidth = S * 0.004; g.beginPath(); g.arc(X(p.x), Z(p.z), w * 0.75, 0, 6.283); g.fill(); g.stroke();
  const sec = M.secs.find(s => u >= s.from && u < s.to);
  const el = WARM.el; el.querySelector('[data-s]').textContent = sec ? sec.name.trim() : '';
  const fr = WARM.total ? 1 - (WARM.left < 0 ? WARM.total : WARM.left) / WARM.total : 1;
  el.querySelector('[data-b]').style.width = Math.round(Math.max(0.04, WARM.ready ? 1 : fr) * 100) + '%';
  el.querySelector('[data-g]').textContent = WARM.ready ? 'Ready! Press A to race' : 'Loading, please wait…';
}

// ----- clean-up between tracks (Quentin 12-21: the K16 froze on the menu after a race) -----
// The K16's graphics share the computer's memory. Measured in the test browser on Fancy, the pictures on the
// graphics card grew from 118 MB (Tsunami Beach) to 580 MB after visiting every track twice: each track's sky
// photos and sky reflections stayed on the card after leaving it (Starport added a fresh set on every visit).
// B195's white page came at about 450 MB. Now, when a track is built:
//   - every picture the old track used and the new one doesn't is let go (three.js uploads it again from the
//     loaded picture if it's ever needed, so nothing breaks, it just costs a moment then),
//   - sky reflections (made by PMREMGenerator) really free their memory when let go: three.js only freed the
//     picture's name, not the memory behind it,
//   - the beach, Starport and Thistlebridge sky reflections are let go on leaving and made again on return.
const PM_HOOKED = new WeakSet();
for (const fn of ['fromEquirectangular', 'fromScene', 'fromCubemap']) {
  const base = T.PMREMGenerator.prototype[fn];
  T.PMREMGenerator.prototype[fn] = function () { const rt = base.apply(this, arguments); if (rt && rt.texture && !PM_HOOKED.has(rt)) { PM_HOOKED.add(rt); rt.texture.addEventListener('dispose', () => rt.dispose()); } return rt; };
}
function texOf(root, set) {
  root.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      if (!m) continue;
      for (const k in m) { const v = m[k]; if (v && v.isTexture) set.add(v); }
      if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) set.add(v); else if (Array.isArray(v)) for (const x of v) if (x && x.isTexture) set.add(x); }
    }
  });
  return set;
}
const CLEAN = { last: null };
const cleanBaseBuild = buildTrack;
buildTrack = function (id) {
  const prev = curTrack && curTrack.id, old = trackGroup ? texOf(trackGroup, new Set()) : new Set();
  try {
    // (the beach keeps its picture object, which other beach parts hold on to: only its upload is let go, and its reflection is made again on return)
    if (prev === 'beach' && id !== 'beach' && typeof BEACH_SKY !== 'undefined') { const S = BEACH_SKY; if (S.env) S.env.dispose(); if (S.tex) S.tex.dispose(); S.env = null; }
    if (prev === 'starport' && typeof SKYP !== 'undefined' && SKYP.env) { SKYP.env.dispose(); SKYP.env = null; } // (Starport makes a new one every build)
    if (prev === 'thistle' && id !== 'thistle' && typeof TH_SKY !== 'undefined' && TH_SKY.env) { TH_SKY.env.dispose(); TH_SKY.env = null; }
  } catch (e) { console.warn('track clean-up:', e); }
  const r = cleanBaseBuild.apply(this, arguments);
  try {
    if (id === 'beach' && typeof BEACH_SKY !== 'undefined') { const S = BEACH_SKY; if (S.tex && S.tex.image && !S.env) { const pm = new T.PMREMGenerator(renderer); S.env = pm.fromEquirectangular(S.tex).texture; pm.dispose(); } }
  } catch (e) { console.warn('beach sky reflection:', e); }
  try {
    const keep = texOf(scene, new Set());
    for (const t of [scene.background, scene.environment, curTrack && curTrack.env, typeof envTex !== 'undefined' ? envTex : null]) if (t && t.isTexture) keep.add(t);
    let n = 0; for (const t of old) if (!keep.has(t) && !t.isRenderTargetTexture) { t.dispose(); n++; }
    CLEAN.last = { from: prev, to: id, freed: n };
  } catch (e) { console.warn('track clean-up:', e); }
  return r;
};
window.__warm = { WARM, HLR, MENUW, WARM_DEPTH, CLEAN, last: null, tick: hlrTick };
