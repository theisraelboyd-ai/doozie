// ---------- Track fun (Feel lane) ----------
// A short panel of plain sliders for the game, not the physics: five for every track (speed, boost,
// weapon boxes, knock-out distance, jumps) and up to three of the track you're on. Opens mid-race on
// any track: hold LB + RB and press B on a pad, F8 or Ctrl+Shift+T, or the "🎚 Track fun" dev button.
// While it's open the race waits. D-pad ▲▼ pick, ◀▶ change (hold to keep going), B or the combo closes.
// Changes are kept on this screen across builds (not tied to a build number); Reset puts them back.

const FUN_ALL = [
  ['fun', 'speed', 'Speed'],
  ['fun', 'boost', 'Boost strength'],
  ['pickups', 'back', 'Weapon boxes come back after (seconds)'],
  ['ko', 'maxGap', 'Knocked out this far behind the leader (m, 0 = never)'],
  ['fun', 'jumps', 'Jump height'],
];
// each track's own elements worth playing with (section, key, plain label)
const FUN_TRACK = {
  test: [['feel', 'slopePull', 'How much hills slow you down and speed you up']],
  beach: [['tsunami', 'height', 'Tsunami wave height'], ['smash', 'lhHits', 'Hits to knock the lighthouse down'], ['beachSign', 'rampH', 'Sign ramp height']],
  starport: [['starport', 'swarmEvery', 'Seconds between shuttle swarms'], ['starport', 'haulerSpeed', 'Cargo hauler speed'], ['starport', 'slingSpeed', 'Halo jump speed']],
  volcano: [['volcano', 'rocks2', 'Lava rocks a minute on lap 2'], ['volcano', 'rocks3', 'Lava rocks a minute on lap 3'], ['volcano', 'spillTop', 'Speed through lava (× normal)']],
  thistle: [['thistle', 'bounce', 'Wall bounce'], ['thistle', 'doorSlow', 'Speed kept smashing the inn doors'], ['thistle', 'cobbleTop', 'Top speed on the cobbles']],
};
function funRows() {
  const tid = curTrack ? curTrack.id : settings.track;
  const rows = [], add = (list, group) => {
    for (const [s, k, label] of list || []) {
      const r = TUNING_RANGES[s] && TUNING_RANGES[s][k];
      if (r && TUNING[s] && typeof TUNING[s][k] === 'number') rows.push({ s, k, r, label, group });
    }
  };
  add(FUN_ALL, 'Every track');
  add(FUN_TRACK[tid], curTrack ? curTrack.name : 'This track');
  return rows;
}

// ----- saving: only the values this panel shows, kept across builds -----
const FUN_KEY = 'doozie-fun', FUN_BASE = {};
function funBase(s, k) { return FUN_BASE[s] && k in FUN_BASE[s] ? FUN_BASE[s][k] : TUNING[s][k]; }
function funSave() {
  const out = {};
  for (const list of [FUN_ALL, ...Object.values(FUN_TRACK)]) for (const [s, k] of list)
    if (TUNING[s] && typeof TUNING[s][k] === 'number' && TUNING[s][k] !== funBase(s, k)) (out[s] = out[s] || {})[k] = TUNING[s][k];
  try { localStorage.setItem(FUN_KEY, JSON.stringify(out)); } catch (e) {}
  return out;
}
function funLoad() {
  // the build's own values, before anything saved is laid on top
  for (const list of [FUN_ALL, ...Object.values(FUN_TRACK)]) for (const [s, k] of list)
    if (TUNING[s] && typeof TUNING[s][k] === 'number') (FUN_BASE[s] = FUN_BASE[s] || {})[k] = TUNING[s][k];
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(FUN_KEY)); } catch (e) {}
  if (!saved) saved = funFromOldLab();
  for (const s in saved || {}) for (const k in saved[s]) {
    const r = TUNING_RANGES[s] && TUNING_RANGES[s][k], v = saved[s][k];
    if (r && typeof v === 'number' && v >= r[0] && v <= r[1]) TUNING[s][k] = v; // only sensible values
  }
}
// first run: carry over what was tweaked in the old Feel Lab panel, where it maps onto these sliders
function funFromOldLab() {
  let t = null; try { t = JSON.parse(localStorage.getItem('doozie-tuning')); } catch (e) {}
  const v = t && t.values; if (!v) return null;
  const out = {}, put = (s, k, x) => { (out[s] = out[s] || {})[k] = Math.round(x * 100) / 100; };
  if (v.feel && v.feel.topSpeed) put('fun', 'speed', v.feel.topSpeed / TUNING.feel.topSpeed);
  if (v.feel && v.feel.boostKick != null) put('fun', 'boost', v.feel.boostKick / TUNING.feel.boostKick);
  for (const list of [FUN_ALL, ...Object.values(FUN_TRACK)]) for (const [s, k] of list) if (s !== 'fun' && v[s] && typeof v[s][k] === 'number') put(s, k, v[s][k]);
  return out;
}

// ----- the panel -----
const fun = { open: false, sel: 0, prevState: null, el: null, padPrev: {}, rep: 0 };
function funFmt(v, step) { const d = step >= 1 ? 0 : step >= 0.1 ? 1 : 2; return (+v).toFixed(d); }
function funNudge(dir) {
  const row = funRows()[fun.sel]; if (!row) return;
  const [mn, mx, st] = row.r;
  TUNING[row.s][row.k] = +Math.max(mn, Math.min(mx, Math.round((TUNING[row.s][row.k] + dir * st) / st) * st)).toFixed(4);
  funSave(); funRender();
}
function funReset() {
  for (const s in FUN_BASE) for (const k in FUN_BASE[s]) TUNING[s][k] = FUN_BASE[s][k];
  funSave(); funRender(); toast('Track fun: back to normal');
}
function funRender() {
  if (!fun.el) return;
  const rows = funRows();
  fun.sel = Math.max(0, Math.min(rows.length - 1, fun.sel));
  let html = `<div class="tf-head"><b>🎚 TRACK FUN</b><span>B${BUILD.n}</span></div>`, group = '';
  rows.forEach((row, i) => {
    if (row.group !== group) { group = row.group; html += `<div class="tf-sec">${group}</div>`; }
    const v = TUNING[row.s][row.k], [mn, mx, st] = row.r, ch = v !== funBase(row.s, row.k);
    html += `<div class="tf-row${i === fun.sel ? ' sel' : ''}${ch ? ' ch' : ''}" data-i="${i}"><span>${row.label}</span><b>${funFmt(v, st)}</b>
      <input type="range" min="${mn}" max="${mx}" step="${st}" value="${v}" data-i="${i}"></div>`;
  });
  html += `<div class="tf-btns"><button data-a="reset">Reset to normal</button><button data-a="close">Close</button></div>
    <div class="tf-help">▲▼ pick · ◀▶ change · B close (race waits while this is open) · keys: arrows, Esc</div>`;
  fun.el.innerHTML = html;
  fun.el.querySelectorAll('input').forEach(inp => {
    inp.oninput = () => { const row = rows[+inp.dataset.i]; TUNING[row.s][row.k] = +inp.value; fun.sel = +inp.dataset.i; funSave(); funRender(); };
  });
  fun.el.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => (b.dataset.a === 'reset' ? funReset() : funClose()); });
}
function funStyle() {
  if (document.getElementById('trackFunCss')) return;
  const st = document.createElement('style'); st.id = 'trackFunCss';
  st.textContent = `#trackFun{position:fixed;right:12px;top:50%;transform:translateY(-50%);width:min(420px,92vw);max-height:92vh;overflow:auto;z-index:58;background:rgba(6,14,28,.9);color:#fff;border:3px solid #ffca28;border-radius:14px;padding:12px 14px;font:15px system-ui,sans-serif}
  #trackFun .tf-head{display:flex;justify-content:space-between;align-items:baseline;font-size:22px;color:#ffca28}#trackFun .tf-head span{font-size:12px;opacity:.6;color:#fff}
  #trackFun .tf-sec{color:#ffca28;font-weight:800;margin:10px 0 3px;text-transform:uppercase;font-size:12px;letter-spacing:1px}
  #trackFun .tf-row{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:5px 8px;border-radius:8px}#trackFun .tf-row.sel{background:rgba(255,202,40,.25);outline:2px solid #ffca28}
  #trackFun .tf-row b{font-size:17px}#trackFun .tf-row.ch b{color:#ffd54f}#trackFun input{grid-column:1/3;width:100%;margin:0}
  #trackFun .tf-btns{display:flex;gap:8px;margin-top:10px}#trackFun button{flex:1;background:#1d3048;color:#fff;border:1px solid #456;border-radius:8px;padding:7px;font:700 14px system-ui,sans-serif;cursor:pointer}
  #trackFun .tf-help{font-size:12px;opacity:.6;margin-top:8px}`;
  document.head.appendChild(st);
}
function funFreshPads(into) {
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) { const p = ps[i]; if (p && p.connected) into[i] = p.buttons.map((b, k) => pressed(p, k)); }
}
function funOpen() {
  if (fun.open || netClient || (typeof devMenuOpen !== 'undefined' && devMenuOpen)) return;
  fun.open = true; fun.sel = 0;
  // the race waits (like the flag button): no pause screen, the panel sits over the game
  if (state !== 'menu' && state !== 'paused' && state !== 'matchEnd') { fun.prevState = state; state = 'paused'; } else fun.prevState = null;
  funStyle();
  fun.el = document.createElement('div'); fun.el.id = 'trackFun'; document.body.appendChild(fun.el);
  funFreshPads(fun.padPrev);
  funRender();
}
function funClose() {
  if (!fun.open) return;
  fun.open = false;
  if (fun.el) { fun.el.remove(); fun.el = null; }
  if (fun.prevState && state === 'paused') state = fun.prevState;
  fun.prevState = null;
  funFreshPads(padPrev); // the closing press is not a fresh one for the game
  try { if (document.activeElement) document.activeElement.blur(); } catch (e) {}
}
function funToggle() { if (fun.open) funClose(); else funOpen(); }

// pads: the combo opens it anywhere; while open the panel takes the pads and the game doesn't see them
const funComboPrev = {};
const funPollPads0 = pollPads;
pollPads = function () {
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) {
    const p = ps[i]; if (!p || !p.connected) continue;
    const b = pressed(p, 1), combo = b && pressed(p, 4) && pressed(p, 5);
    if (combo && !funComboPrev[i] && !fun.open) { funComboPrev[i] = true; funOpen(); return; }
    funComboPrev[i] = b;
  }
  if (!fun.open) { funPollPads0(); return; }
  const dt = 1 / 60;
  for (let i = 0; i < (ps ? ps.length : 0); i++) {
    const p = ps[i]; if (!p || !p.connected) continue;
    const prev = fun.padPrev[i] || [], now = p.buttons.map((x, k) => pressed(p, k)), hit = k => now[k] && !prev[k];
    fun.padPrev[i] = now;
    if (hit(12)) { fun.sel--; funRender(); }
    if (hit(13)) { fun.sel++; funRender(); }
    if (hit(14)) funNudge(-1);
    if (hit(15)) funNudge(1);
    const held = now[14] ? -1 : now[15] ? 1 : 0;
    if (held && (prev[14] || prev[15])) { fun.rep += dt; if (fun.rep > 0.35) { fun.rep -= 0.08; funNudge(held); } } else fun.rep = 0;
    if (hit(1) || hit(9)) { funClose(); return; }
  }
  funFreshPads(padPrev);
};
window.addEventListener('keydown', e => {
  if (!fun.open) {
    if (e.code === 'F8' || (e.ctrlKey && e.shiftKey && e.code === 'KeyT')) { e.preventDefault(); funOpen(); }
    return;
  }
  if (e.target && e.target.tagName === 'INPUT') return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (e.code === 'ArrowUp') { fun.sel--; funRender(); }
  else if (e.code === 'ArrowDown') { fun.sel++; funRender(); }
  else if (e.code === 'ArrowLeft') funNudge(-1);
  else if (e.code === 'ArrowRight') funNudge(1);
  else if (e.code === 'Escape' || e.code === 'F8' || e.code === 'Enter') funClose();
}, true);

// dev menu item and a dev button under the build tag
if (typeof DEV_ACTIONS !== 'undefined') DEV_ACTIONS.push({ kind: 'act', icon: '🎚', label: 'Track fun', sub: 'speed, boost, weapons, knock-outs, jumps and this track', ok: () => true, run: () => setTimeout(funOpen, 0) });
setTimeout(function funButton() {
  if (typeof devBarEl === 'undefined' || !devBarEl) { if (typeof IS_DEV !== 'undefined' && IS_DEV) setTimeout(funButton, 500); return; }
  if (document.getElementById('devTrackFun')) return;
  const b = document.createElement('button'); b.id = 'devTrackFun'; b.textContent = '🎚 Track fun';
  b.style.cssText = 'font:700 12px system-ui,sans-serif;color:#fff;background:rgba(10,20,40,.75);border:1px solid rgba(255,255,255,.45);border-radius:6px;padding:3px 9px;cursor:pointer';
  b.addEventListener('click', e => { e.stopPropagation(); funToggle(); b.blur(); });
  devBarEl.appendChild(b);
}, 0);

setTimeout(funLoad, 30); // after every lane has filled in its section (and before the Feel Lab takes its defaults)
window.__fun = { open: funOpen, close: funClose, rows: funRows, state: fun, reset: funReset, nudge: funNudge };
