// ---------- Feel Lab (Feel lane) ----------
// A practice track with one of each kind of corner, one car, a live panel on the TUNING table,
// saved presets and a ghost of your last lap. Open it from the lobby: ?lab, Ctrl+Shift+L,
// or hold LB + RB and press X on a pad. Start/Esc pauses; B or M on the pause screen leaves.
//
// Pad: stick steers, RT gas, LT or B brake, X or LB boost, d-pad ▲▼ picks a value, ◀▶ changes it,
//      RB next preset, Y old/new driving model, click a stick to restart the lap.
// Keys: W A S D drive, Q boost, arrows pick and change, 1 2 3 4 presets, X model, R restart,
//       G ghost on/off, 0 back to the build's own values, K copy your changes.

// Start line, then: long straight, hairpin, fast sweeper, S-bend, narrow bridge, and home.
const FEEL_LAB_TRACK = {
  id: 'feel-lab', name: 'Feel Lab', theme: 'harbour',
  points: [[0, 0], [110, 0], [220, 0], [300, 4], [338, 30], [336, 66], [300, 84], [250, 80],
    [190, 96], [140, 135], [112, 190], [96, 245], [68, 285], [36, 262], [6, 288], [-26, 262], [-60, 280],
    [-110, 282], [-170, 282], [-215, 250], [-225, 180], [-200, 90], [-160, 30], [-90, 0]],
  zones: [], // the narrow bridge is placed from the layout when the lab first opens
};
// where each part starts, as a fraction of the lap (filled in by feelLabMarks)
const FEEL_LAB_PARTS = [['Straight', 0, 0], ['Hairpin', 300, 4], ['Sweeper', 250, 80], ['S-bend', 68, 285], ['Narrow bridge', -110, 282], ['Home straight', -200, 90]];

// ----- presets: values applied on top of the build's own numbers -----
const FEEL_PRESETS = [
  { name: 'Build default', v: {} },
  { name: 'Floaty', v: { grip: 3.2, turnRate: 2.3, accel: 18, coastDrag: 0.35, brake: 30, tyreGrip: 22, slipPeak: 14, slideGrip: 0.55, slideFalloff: 30, steerRampIn: 3, steerReturn: 5, steerSoften: 0.45 } },
  { name: 'Grippy', v: { grip: 14, turnRate: 2.9, accel: 30, brake: 60, tyreGrip: 70, slipPeak: 6, slideGrip: 0.9, slideFalloff: 10, steerRampIn: 10, steerReturn: 14, steerSoften: 0.25 } },
  { name: 'Mashed-ish', v: { grip: 6, turnRate: 3.3, accel: 28, topSpeed: 36, tyreGrip: 40, slipPeak: 9, slideGrip: 0.72, slideFalloff: 18, steerRampIn: 7, steerReturn: 12, steerSoften: 0.35 } },
];
const FEEL_DEFAULTS = {}; // the build's own values, per section, taken once everything has loaded
function feelSnapshotDefaults() { for (const s in TUNING) FEEL_DEFAULTS[s] = Object.assign({}, TUNING[s]); }

// ----- Quentin's changes are kept per build: a new build starts from the code's values -----
const FEEL_TWEAK_KEY = 'doozie-tuning', FEEL_MINE_KEY = 'doozie-tuning-mine';
function feelChanged() {
  const out = {};
  for (const s in TUNING) for (const k in TUNING[s]) {
    const d = FEEL_DEFAULTS[s] && FEEL_DEFAULTS[s][k];
    if (typeof TUNING[s][k] === 'number' && d !== TUNING[s][k]) (out[s] = out[s] || {})[k] = TUNING[s][k];
  }
  return out;
}
function feelSaveTweaks() { try { localStorage.setItem(FEEL_TWEAK_KEY, JSON.stringify({ build: BUILD.n, preset: feelLab.preset, values: feelChanged() })); } catch (e) {} }
function feelLoadTweaks() {
  try {
    const t = JSON.parse(localStorage.getItem(FEEL_TWEAK_KEY));
    if (!t || t.build !== BUILD.n) return;
    for (const s in t.values) if (TUNING[s]) for (const k in t.values[s]) if (typeof TUNING[s][k] === 'number') TUNING[s][k] = t.values[s][k];
    feelLab.preset = t.preset || 0;
  } catch (e) {}
}
function feelResetAll() { for (const s in FEEL_DEFAULTS) Object.assign(TUNING[s], FEEL_DEFAULTS[s]); }
function feelApplyPreset(i) {
  const pr = i < FEEL_PRESETS.length ? FEEL_PRESETS[i] : feelMinePreset();
  if (!pr) { feelLabNote('No saved setup yet: press S (or the Save button) to keep one'); return; }
  Object.assign(TUNING.feel, FEEL_DEFAULTS.feel);
  for (const k in pr.v) if (k in TUNING.feel) TUNING.feel[k] = pr.v[k];
  feelLab.preset = i; feelSaveTweaks(); feelPanel(true);
  feelLabNote(`Preset: <b>${pr.name}</b>`);
}
function feelMinePreset() { try { const v = JSON.parse(localStorage.getItem(FEEL_MINE_KEY)); return v ? { name: 'My setup', v } : null; } catch (e) { return null; } }
function feelSaveMine() {
  try { localStorage.setItem(FEEL_MINE_KEY, JSON.stringify(Object.assign({}, TUNING.feel))); } catch (e) {}
  feelLab.preset = FEEL_PRESETS.length; feelSaveTweaks(); feelPanel(true); feelLabNote('Saved as <b>My setup</b> (preset 5)');
}

// ----- the lab itself -----
const feelLab = {
  sel: 0, preset: 0, ghostOn: true, lapT: 0, lapStart: 0, valid: true, rec: [], ghost: null, ghostT: 0,
  lastLap: null, bestLap: null, padPrev: {}, rep: 0, repKey: '', note: '', noteT: 0, ghostMesh: null, el: null, offT: 0, marks: [],
};
function feelRows() {
  const rows = [];
  const secs = Object.keys(TUNING_RANGES).sort((a, b) => (a === 'feel' ? -1 : b === 'feel' ? 1 : 0));
  for (const s of secs) for (const k of Object.keys(TUNING_RANGES[s])) if (TUNING[s] && typeof TUNING[s][k] === 'number') rows.push({ s, k, r: TUNING_RANGES[s][k] });
  return rows;
}
const FEEL_SECTION_NAMES = { feel: 'Driving', camera: 'Camera' };
function feelFmt(v, step) { const d = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3; return (+v).toFixed(d); }
function feelNudge(dir) {
  const row = feelRows()[feelLab.sel]; if (!row) return;
  const [mn, mx, st] = row.r;
  const v = Math.round((TUNING[row.s][row.k] + dir * st) / st) * st;
  TUNING[row.s][row.k] = +Math.max(mn, Math.min(mx, v)).toFixed(6);
  feelSaveTweaks(); feelPanel(true);
}
function feelLabNote(h) { feelLab.note = h; feelLab.noteT = 2.2; }

function feelPanel(full) {
  const el = feelLab.el; if (!el) return;
  const rows = feelRows();
  feelLab.sel = Math.max(0, Math.min(rows.length - 1, feelLab.sel));
  if (full || !el.dataset.built) {
    el.dataset.built = 1;
    const changed = feelChanged(), nCh = Object.values(changed).reduce((a, o) => a + Object.keys(o).length, 0);
    let html = `<div class="fl-head"><b>FEEL LAB</b> <span>B${BUILD.n}</span></div>
      <div class="fl-live" id="flLive"></div>
      <div class="fl-sub">Preset: <b>${(FEEL_PRESETS[feelLab.preset] || { name: 'My setup' }).name}</b> · ${nCh ? `<b style="color:#ffd54f">${nCh} value${nCh > 1 ? 's' : ''} changed</b>` : 'build values'}</div>
      <div class="fl-btns">${FEEL_PRESETS.map((p, i) => `<button data-p="${i}" class="${feelLab.preset === i ? 'on' : ''}">${i + 1} ${p.name.replace('Build default', 'Default')}</button>`).join('')}<button data-p="${FEEL_PRESETS.length}" class="${feelLab.preset === FEEL_PRESETS.length ? 'on' : ''}">5 Mine</button></div>
      <div class="fl-btns">${'model' in TUNING.feel ? `<button data-a="model">Y / X key ${TUNING.feel.model ? 'New tyres' : 'Old model'}</button>` : ''}<button data-a="ghost">G Ghost ${feelLab.ghostOn ? 'on' : 'off'}</button><button data-a="save">⇧S Save mine</button><button data-a="copy">K Copy</button><button data-a="reset">0 Reset</button></div>
      <div class="fl-rows">`;
    let sec = '';
    rows.forEach((row, i) => {
      if (row.s !== sec) { sec = row.s; html += `<div class="fl-sec">${FEEL_SECTION_NAMES[sec] || sec}</div>`; }
      const v = TUNING[row.s][row.k], d = FEEL_DEFAULTS[row.s] ? FEEL_DEFAULTS[row.s][row.k] : v, [mn, mx, st, label] = row.r;
      html += `<div class="fl-row${i === feelLab.sel ? ' sel' : ''}${v !== d ? ' ch' : ''}" data-i="${i}"><span class="fl-l">${label}</span><span class="fl-v">${feelFmt(v, st)}</span>
        <input type="range" min="${mn}" max="${mx}" step="${st}" value="${v}" data-i="${i}"></div>`;
    });
    html += `</div><div class="fl-help">RT gas · LT brake · X boost · ▲▼ pick · ◀▶ change · RB preset · Y model · stick click restart · START pause (B there to leave)<br>Keys: WASD drive · Q boost · arrows · 1-5 presets · R restart</div>`;
    el.innerHTML = html;
    el.querySelectorAll('input[type=range]').forEach(inp => {
      inp.oninput = () => { const row = rows[+inp.dataset.i]; TUNING[row.s][row.k] = +inp.value; feelLab.sel = +inp.dataset.i; feelSaveTweaks(); feelPanel(true); };
    });
    el.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => feelApplyPreset(+b.dataset.p); });
    el.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => feelAction(b.dataset.a); });
    const s = el.querySelector('.fl-row.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
  }
}
function feelAction(a) {
  if (a === 'model' && 'model' in TUNING.feel) { TUNING.feel.model = TUNING.feel.model ? 0 : 1; feelSaveTweaks(); feelPanel(true); feelLabNote(TUNING.feel.model ? 'New tyre grip and steering' : 'Old driving model'); }
  else if (a === 'ghost') { feelLab.ghostOn = !feelLab.ghostOn; feelPanel(true); }
  else if (a === 'save') feelSaveMine();
  else if (a === 'reset') { feelResetAll(); feelLab.preset = 0; feelSaveTweaks(); feelPanel(true); feelLabNote("Back to this build's own values"); }
  else if (a === 'copy') {
    const txt = `Feel Lab, build B${BUILD.n}, preset ${(FEEL_PRESETS[feelLab.preset] || { name: 'My setup' }).name}, changed values: ${JSON.stringify(feelChanged())}`;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => feelLabNote('Copied: paste it into the chat with Claude'), () => feelLabNote('Could not copy'));
    console.log(txt);
  }
}

function feelLabStyle() {
  if (document.getElementById('feelLabCss')) return;
  const st = document.createElement('style'); st.id = 'feelLabCss';
  st.textContent = `#feelLab{position:fixed;right:10px;top:10px;bottom:10px;width:min(380px,40vw);z-index:44;background:rgba(6,14,28,.84);color:#fff;border:2px solid #ffca28;border-radius:12px;padding:10px 12px;font:14px system-ui,sans-serif;display:flex;flex-direction:column}
  #feelLab .fl-head{display:flex;justify-content:space-between;font-size:20px;color:#ffca28}#feelLab .fl-head span{font-size:13px;opacity:.7;color:#fff}
  #feelLab .fl-live{font:600 15px/1.35 system-ui,sans-serif;margin:6px 0;white-space:pre-wrap}#feelLab .fl-sub{opacity:.85;margin-bottom:4px}
  #feelLab .fl-btns{display:flex;flex-wrap:wrap;gap:4px;margin:3px 0}#feelLab button{background:#1d3048;color:#fff;border:1px solid #456;border-radius:6px;padding:3px 7px;font:600 12px system-ui,sans-serif;cursor:pointer}
  #feelLab button.on{background:#ffca28;color:#111}#feelLab .fl-rows{overflow:auto;flex:1;margin-top:6px}
  #feelLab .fl-sec{color:#ffca28;font-weight:800;margin:8px 0 2px;text-transform:uppercase;font-size:12px;letter-spacing:1px}
  #feelLab .fl-row{display:grid;grid-template-columns:1fr auto;gap:0 8px;padding:3px 6px;border-radius:6px}#feelLab .fl-row.sel{background:rgba(255,202,40,.25);outline:1px solid #ffca28}
  #feelLab .fl-row.ch .fl-v{color:#ffd54f}#feelLab .fl-v{font-weight:800}#feelLab input[type=range]{grid-column:1/3;width:100%;height:14px;margin:0}
  #feelLab .fl-help{font-size:11px;opacity:.6;margin-top:6px}
  #feelLabNote{position:fixed;left:50%;top:22px;transform:translateX(-50%);z-index:45;background:rgba(6,14,28,.85);color:#fff;border-radius:10px;padding:8px 16px;font:700 20px system-ui,sans-serif;pointer-events:none;transition:opacity .3s}
  body.feel-lab #liveJoin{display:none!important}
  #feelLabTimer{position:fixed;left:14px;bottom:14px;z-index:44;color:#fff;font:800 22px/1.25 system-ui,sans-serif;text-shadow:0 2px 4px #000;pointer-events:none}`;
  document.head.appendChild(st);
}

// where (x, z) sits along a track's centre line, as a fraction of the lap (same curve as buildTrack)
function feelTrackFrac(def, x, z) {
  const curve = new T.CatmullRomCurve3(def.points.map(p => new T.Vector3(p[0], 0, p[1])), true, 'centripetal');
  let bi = 0, bd = 1e18;
  for (let i = 0; i < N; i++) { const p = curve.getPointAt(i / N), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return bi / N;
}
// The Tracks lane's test track (id 'test', or flagged test: true) wins when it exists; it names
// its parts with sections: [{ name, from, to }] (fractions of the lap). Otherwise the lab's own layout.
function feelLabDef() {
  const t = TRACKS.find(d => d.id === 'test') || TRACKS.find(d => d.test);
  if (t) { feelLab.marks = (t.sections || []).map(p => ({ name: p.name, f: p.from })).sort((a, b) => a.f - b.f); return t; }
  const d = FEEL_LAB_TRACK;
  if (!d.marked) {
    d.marked = true;
    d.parts = FEEL_LAB_PARTS.map(([name, x, z]) => ({ name, f: feelTrackFrac(d, x, z) }));
    const nb = d.parts.find(m => m.name === 'Narrow bridge'), hs = d.parts.find(m => m.name === 'Home straight');
    d.zones = [{ type: 'narrow', from: nb.f + 0.004, to: nb.f + (hs.f - nb.f) * 0.45 }];
  }
  feelLab.marks = d.parts.slice();
  return d;
}
function feelGhostMesh(type) {
  if (feelLab.ghostMesh) { scene.remove(feelLab.ghostMesh); feelLab.ghostMesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  const m = makeCarMesh(0x80d8ff, type);
  m.group.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.35; o.material.depthWrite = false; o.castShadow = false; } });
  m.shadow.geometry.dispose(); m.ring.geometry.dispose();
  m.group.visible = false; scene.add(m.group);
  feelLab.ghostMesh = m.group;
}
function feelLabRestart(car) {
  feelPlace(car, 0);
  car.mesh.group.rotation.set(0, car.h, 0);
  feelLab.lapT = 0; feelLab.valid = true; feelLab.rec = [];
}
function feelOpenLab(resume) {
  if (netClient || feelSolo.on) return;
  if (state !== 'menu') return;
  // the narrow bridge: set its zone from the track before building it
  const type = (settings.carOf[0] && settings.carOf[0] !== 'random') ? settings.carOf[0] : 'classic';
  const car = feelEnterSolo(feelLabDef(), feelLabFrame, feelLabClose);
  setCarType(car, type);
  feelGhostMesh(type);
  feelLabStyle();
  document.body.classList.add('feel-lab');
  feelLab.el = document.createElement('div'); feelLab.el.id = 'feelLab'; document.body.appendChild(feelLab.el);
  feelLab.noteEl = document.createElement('div'); feelLab.noteEl.id = 'feelLabNote'; document.body.appendChild(feelLab.noteEl);
  feelLab.timerEl = document.createElement('div'); feelLab.timerEl.id = 'feelLabTimer'; document.body.appendChild(feelLab.timerEl);
  feelLab.ghost = null; feelLab.lastLap = feelLab.bestLap = null;
  feelLabRestart(car);
  if (resume) { car.pos.set(resume.x, 0, resume.z); car.h = resume.h; car.idx = nearestIdx(car, true); car.y = 0; car.gy = car.gyTick = carGround(car); feelLab.valid = false; }
  camTarget.copy(car.pos); camLook.copy(car.pos); camDist = 40; camYaw = car.h;
  feelPanel(true);
  feelLabNote('Feel Lab: drive, tune, compare');
}
function feelLabClose() {
  for (const id of ['feelLab', 'feelLabNote', 'feelLabTimer']) { const e = document.getElementById(id); if (e) e.remove(); }
  feelLab.el = null; document.body.classList.remove('feel-lab');
  if (feelLab.ghostMesh) feelLab.ghostMesh.visible = false;
}

// the lab car's controls: any pad, plus the keyboard
function feelLabInput(dt) {
  let thr = 0, st = 0, boost = false;
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) {
    const p = ps[i]; if (!p || !p.connected) continue;
    const prev = feelLab.padPrev[i] || [], now = p.buttons.map((b, k) => pressed(p, k)), hit = k => now[k] && !prev[k];
    feelLab.padPrev[i] = now;
    const ax = p.axes[0] || 0;
    if (Math.abs(ax) > 0.18) st += Math.sign(ax) * (Math.abs(ax) - 0.18) / 0.82;
    thr += btn(p, 7) - Math.max(btn(p, 6), now[1] ? 1 : 0);
    if (now[2] || now[4]) boost = true;
    if (devMenuOpen) continue;
    if (hit(12)) { feelLab.sel--; feelPanel(true); }
    if (hit(13)) { feelLab.sel++; feelPanel(true); }
    if (hit(14)) feelNudge(-1);
    if (hit(15)) feelNudge(1);
    // hold ◀ or ▶ to keep changing
    const held = now[14] ? -1 : now[15] ? 1 : 0;
    if (held && (prev[14] || prev[15])) { feelLab.rep += dt; if (feelLab.rep > 0.35) { feelLab.rep -= 0.07; feelNudge(held); } } else feelLab.rep = 0;
    if (hit(5)) feelApplyPreset((feelLab.preset + 1) % (FEEL_PRESETS.length + (feelMinePreset() ? 1 : 0)));
    if (hit(3)) feelAction('model');
    if (hit(10) || hit(11)) feelLabRestart(feelSolo.car);
  }
  thr += (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  st += (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (keys.KeyQ) boost = true;
  return { thr: Math.max(-1, Math.min(1, thr)), st: Math.max(-1, Math.min(1, st)), boost };
}
window.addEventListener('keydown', e => {
  if (!feelSolo.on || feelSolo.frame !== feelLabFrame || state !== 'lab' || devMenuOpen) return;
  const c = e.code;
  if (c === 'ArrowUp') { feelLab.sel--; feelPanel(true); }
  else if (c === 'ArrowDown') { feelLab.sel++; feelPanel(true); }
  else if (c === 'ArrowLeft') feelNudge(-1);
  else if (c === 'ArrowRight') feelNudge(1);
  else if (/^Digit[1-5]$/.test(c)) feelApplyPreset(+c.slice(5) - 1);
  else if (c === 'Digit0') feelAction('reset');
  else if (c === 'KeyX') feelAction('model');
  else if (c === 'KeyG') feelAction('ghost');
  else if (c === 'KeyK') feelAction('copy');
  else if (c === 'KeyR') feelLabRestart(feelSolo.car);
  else if (c === 'KeyS' && e.shiftKey) feelSaveMine();
  else return;
  e.preventDefault();
});

function feelLabFrame(dt, paused) {
  const car = feelSolo.car;
  if (!paused) {
    const inp = feelLabInput(dt);
    driveCar(car, inp, dt);
    feelFollowTrack(car);
    // fell off: straight back onto the road, and this lap doesn't count
    const k = car.idx, lat = feelLateral(car);
    if (Math.abs(lat) > ROAD_W + SH[k] + 0.6) {
      car.pos.set(P[k].x, 0, P[k].z); car.h = Math.atan2(TAN[k].x, TAN[k].z); car.vel.set(0, 0); car.tBank = 0; car.steer = 0;
      car.vy = 0; car.y = 0; car.gy = car.gyTick = carGround(car); car.air = false; car.load = 1;
      feelLab.valid = false; feelLabNote('Off! Back on the road (lap not counted)');
    }
    feelLab.lapT += dt;
    feelLab.rec.push([feelLab.lapT, car.pos.x, car.pos.z, car.h, carGround(car) + (car.y || 0), car.pitch || 0]);
    if (car.prog >= N) { // over the line
      car.prog -= N;
      if (feelLab.valid) {
        feelLab.lastLap = feelLab.lapT; feelLab.bestLap = Math.min(feelLab.bestLap || 1e9, feelLab.lapT);
        feelLab.ghost = feelLab.rec; feelLabNote(`Lap ${feelLab.lapT.toFixed(2)} s · the ghost now drives it`);
      } else feelLabNote('New lap');
      feelLab.lapT = 0; feelLab.valid = true; feelLab.rec = [];
    }
    if (car.prog < -N * 0.05) { car.prog += N; feelLab.valid = false; } // wrong way round
  }
  // the ghost: the last good lap, at the same time into the lap
  const gm = feelLab.ghostMesh, G = feelLab.ghost;
  if (gm) {
    gm.visible = !!(feelLab.ghostOn && G && feelLab.lapT <= G[G.length - 1][0]);
    if (gm.visible) {
      let j = feelLab.ghostI || 0; if (j >= G.length || G[j][0] > feelLab.lapT) j = 0;
      while (j < G.length - 1 && G[j + 1][0] <= feelLab.lapT) j++;
      feelLab.ghostI = j;
      const p = G[j], q = G[Math.min(j + 1, G.length - 1)], f = q[0] > p[0] ? (feelLab.lapT - p[0]) / (q[0] - p[0]) : 0;
      gm.position.set(p[1] + (q[1] - p[1]) * f, p[4] + (q[4] - p[4]) * f, p[2] + (q[2] - p[2]) * f);
      let dh = q[3] - p[3]; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
      gm.rotation.order = 'YXZ'; gm.rotation.set(p[5], p[3] + dh * f, 0);
    }
  }
  feelShowCar(car, dt);
  // read-outs
  const f = car.idx / N; let part = feelLab.marks[0] ? feelLab.marks[0].name : '';
  for (const m of feelLab.marks) if (f >= m.f) part = m.name;
  const live = document.getElementById('flLive');
  if (live) live.textContent = `${Math.round(car.vel.length() * 3.6)} km/h · slide ${Math.round(feelSlideDeg(car))}°${car.steer != null && 'model' in TUNING.feel && TUNING.feel.model ? ` · steer ${Math.round((car.steer || 0) * 100)}%` : ''}\n${part}${paused ? ' · PAUSED' : ''}`;
  if (feelLab.timerEl) feelLab.timerEl.innerHTML = `Lap ${feelLab.lapT.toFixed(1)}${feelLab.valid ? '' : ' <small>(not counted)</small>'}<br><small>Last ${feelLab.lastLap ? feelLab.lastLap.toFixed(2) : '–'} · Best ${feelLab.bestLap ? feelLab.bestLap.toFixed(2) : '–'}</small>`;
  if (feelLab.noteEl) { feelLab.noteT -= dt; feelLab.noteEl.innerHTML = feelLab.note; feelLab.noteEl.style.opacity = feelLab.noteT > 0 ? 1 : 0; }
}

// open from the lobby: LB + RB + X on a pad (checked every frame), Ctrl+Shift+L, or ?lab
const feelOpenPrev = {};
const feelDraw1 = draw;
draw = function () {
  if (state === 'menu' && !feelSolo.on && !devMenuOpen) {
    const ps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < (ps ? ps.length : 0); i++) {
      const p = ps[i]; if (!p || !p.connected) continue;
      const x = pressed(p, 2);
      if (x && !feelOpenPrev[i] && pressed(p, 4) && pressed(p, 5)) feelOpenLab();
      feelOpenPrev[i] = x;
    }
  }
  feelDraw1();
};
window.addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && e.code === 'KeyL') { e.preventDefault(); feelOpenLab(); } });

// live reload (dev server): come back to the lab where the car was
const FEEL_RESUME_KEY = 'doozie-feel-resume';
window.addEventListener('beforeunload', () => {
  if (feelSolo.on && feelSolo.frame === feelLabFrame) { const c = feelSolo.car; try { sessionStorage.setItem(FEEL_RESUME_KEY, JSON.stringify({ at: Date.now(), x: c.pos.x, z: c.pos.z, h: c.h })); } catch (e) {} }
});
setTimeout(() => {
  feelSnapshotDefaults(); feelLoadTweaks();
  let res = null; try { res = JSON.parse(sessionStorage.getItem(FEEL_RESUME_KEY)); sessionStorage.removeItem(FEEL_RESUME_KEY); } catch (e) {}
  if (res && Date.now() - res.at < 60000 && state === 'menu') feelOpenLab(res);
  else if (URLQ.has('lab') && state === 'menu') feelOpenLab();
}, 50);
window.__feel.lab = { frame: feelLabFrame, centre: k => P[((k % N) + N) % N], N, open: feelOpenLab, close: () => feelExitSolo(), presets: FEEL_PRESETS, state: feelLab, apply: feelApplyPreset, action: feelAction };
