// ---------- Dev tools (PM lane): build tag, hidden dev menu, Jo's vote questions, live-reload resume ----------
// BUILD ({ n, date, name }) is written in by build.mjs from the top line of CHANGELOG.md.

// Dev builds are anything that isn't the live game's address (the dev mirror, the K16's local
// server, a file on disk). ?dev forces dev on, ?live forces it off.
const IS_DEV = !URLQ.has('live') && (URLQ.has('dev') || location.hostname !== 'theisraelboyd-ai.github.io' || /\/dev\//.test(location.pathname));

// ----- Is the browser drawing on the graphics chip? Software WebGL (SwiftShader, llvmpipe, "Basic
// Render Driver") runs the game at a crawl, so say so: on the dev tag, and once as a toast for anyone.
const GPU_NAME = (() => {
  try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); }
  catch (e) { return ''; }
})();
const GPU_SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(GPU_NAME);
if (GPU_SOFTWARE && !navigator.webdriver) setTimeout(() => toast('⚠ This browser has <b>graphics acceleration off</b>, so the game will be slow.<br><small>Turn on "Use graphics acceleration" in the browser settings and restart it.</small>'), 1500);
if (GPU_SOFTWARE && !navigator.webdriver) setTimeout(() => { toastT = 8; }, 1600);

// ----- build number in the corner (dev only) -----
if (IS_DEV) {
  const tag = document.createElement('div');
  tag.id = 'devTag';
  tag.style.cssText = 'position:fixed;left:8px;top:6px;z-index:40;pointer-events:none;font:800 12px/1.2 system-ui,sans-serif;' +
    'letter-spacing:.5px;color:#fff;background:rgba(198,40,40,.85);border-radius:6px;padding:3px 8px;max-width:46vw;' +
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px #000';
  tag.textContent = `DEV B${BUILD.n}${BUILD.name ? ' · ' + BUILD.name : ''}`;
  tag.title = `Build B${BUILD.n} (${BUILD.date})`;
  document.body.appendChild(tag);
  // controller check: the tag says how many pads the browser can see, so "no controllers" is easy to diagnose
  setInterval(() => {
    let ps = [];
    try { ps = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected); }
    catch (e) { tag.textContent = `DEV B${BUILD.n} · 🎮 blocked (${e.name}) · ${BUILD.name}`; return; }
    const t = `DEV B${BUILD.n}${GPU_SOFTWARE ? ' · ⚠ NO GRAPHICS CHIP (slow)' : ''} · 🎮 ${ps.length ? ps.length + ' controller' + (ps.length > 1 ? 's' : '') + (ps.some(p => p.mapping !== 'standard') ? ' (odd mapping)' : '') : 'none: press a button'}${BUILD.name ? ' · ' + BUILD.name : ''}`;
    if (tag.textContent !== t) tag.textContent = t;
  }, 1000);
}

// ----- Jo's question bank and vote store -----
// Quentin picks two or three questions for the day in the dev menu. The vote screen (Guest
// experience lane) asks devQuestionsToday() and saves each tap with devSaveVote().
const DEV_QUESTIONS = [
  { id: 'weaponFav', text: 'Favourite weapon?', shows: 'a picture of each weapon' },
  { id: 'weaponLeast', text: 'Least favourite weapon?', shows: 'a picture of each weapon' },
  { id: 'car', text: 'Best car?', shows: 'a picture of each car' },
  { id: 'track', text: 'Best track?', shows: 'a thumbnail of each track' },
  { id: 'feel', text: 'How did that feel?', shows: 'five faces, bored to buzzing' },
  { id: 'ab', text: 'This or that?', shows: 'A or B, for a blind comparison' },
  { id: 'confusing', text: 'Was anything confusing?', shows: 'menu, camera, weapons, controls, or a tick for nothing' },
];
const DEV_Q_KEY = 'doozie-vote-questions', DEV_VOTES_KEY = 'doozie-votes';
function devToday() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function devLoad(k, fallback) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fallback : v; } catch (e) { return fallback; } }
function devStore(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
// today's picks; a new day starts with none picked
function devQuestionsToday() {
  const s = devLoad(DEV_Q_KEY, null);
  const ids = s && s.date === devToday() ? s.ids : [];
  return DEV_QUESTIONS.filter(q => ids.includes(q.id));
}
function devSetQuestions(ids) { devStore(DEV_Q_KEY, { date: devToday(), ids }); }
// one tap = one vote: saved with the date, build number, track, question and answer
function devSaveVote(qid, answer, extra) {
  const votes = devLoad(DEV_VOTES_KEY, []);
  const d = new Date();
  votes.push(Object.assign({ date: devToday(), time: d.toTimeString().slice(0, 5), build: BUILD.n, track: curTrack ? curTrack.id : '', q: qid, a: String(answer) }, extra || {}));
  devStore(DEV_VOTES_KEY, votes.slice(-2000));
}
function devVotesText(day) {
  day = day || devToday();
  const votes = devLoad(DEV_VOTES_KEY, []).filter(v => v.date === day);
  const qName = id => (DEV_QUESTIONS.find(q => q.id === id) || { text: id }).text;
  const lines = [`Doozie! votes · ${day} · ${votes.length} tap${votes.length === 1 ? '' : 's'}`];
  const picked = devQuestionsToday();
  if (day === devToday() && picked.length) lines.push('Questions today: ' + picked.map(q => q.text).join(' | '));
  for (const v of votes) lines.push(`${v.time} B${v.build} ${v.track} · ${qName(v.q)} → ${v.a}`);
  if (!votes.length) lines.push('(no votes yet today)');
  return lines.join('\n');
}

// ----- the hidden dev menu -----
// Open it on the lobby or the pause screen: hold LB + RB and press Y on a pad, or Ctrl+Shift+D.
// D-pad up/down moves, A picks, B closes.
let devMenuOpen = false, devSel = 0;
const devPadPrev = {};
const devEl = document.createElement('div');
devEl.id = 'devMenu';
devEl.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(5,10,20,.82);font-family:system-ui,sans-serif';
document.body.appendChild(devEl);
// other lanes' tools, opened from the dev menu (each closes the menu first)
const DEV_ACTIONS = [
  { kind: 'act', icon: '⟳', label: 'Load the newest build', sub: 'keeps your race', ok: () => IS_DEV, run: () => { devNewer ? devLoadNewest() : devCheckNewer().then(() => devNewer ? devLoadNewest() : toast(`B${BUILD.n} is the newest build`)); } },
  { kind: 'act', icon: '🗳️', label: 'Ask Jo now', sub: "today's questions on her phone", ok: () => typeof voteStart === 'function', run: () => voteStart() },
  { kind: 'act', icon: '🧪', label: 'Feel Lab', sub: 'practice track and live tuning', ok: () => typeof feelOpenLab === 'function', run: () => feelOpenLab() },
];
function devItems() {
  const picked = devQuestionsToday().map(q => q.id);
  return [
    ...DEV_QUESTIONS.map(q => ({ kind: 'q', q, on: picked.includes(q.id) })),
    { kind: 'copy' },
    ...DEV_ACTIONS.filter(a => a.ok()),
    { kind: 'close' },
  ];
}
function devRender(copied) {
  const items = devItems();
  devSel = Math.max(0, Math.min(items.length - 1, devSel));
  const n = items.filter(i => i.on).length;
  const row = (it, k) => {
    const sel = k === devSel ? 'background:#ffca28;color:#111;' : 'background:rgba(255,255,255,.08);';
    let body;
    if (it.kind === 'q') body = `<span style="display:inline-block;width:28px">${it.on ? '☑' : '☐'}</span><b>${it.q.text}</b> <small style="opacity:.7">· ${it.q.shows}</small>`;
    else if (it.kind === 'copy') body = `📋 <b>Copy today's votes</b>`;
    else if (it.kind === 'act') body = `${it.icon} <b>${it.label}</b>${it.sub ? ` <small style="opacity:.7">· ${it.sub}</small>` : ''}`;
    else body = `✕ <b>Close</b>`;
    return `<div data-k="${k}" style="${sel}border-radius:8px;padding:9px 14px;margin:5px 0;font-size:18px;cursor:pointer">${body}</div>`;
  };
  devEl.innerHTML = `<div style="width:min(720px,94vw);max-height:94vh;overflow:auto;background:#0d1b2a;border:3px solid #ffca28;border-radius:14px;padding:16px 20px;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:24px;color:#ffca28">Dev menu</b><span style="opacity:.7">Build B${BUILD.n} · ${BUILD.date}</span></div>
    <div style="margin:8px 0 4px;opacity:.85">Jo's questions for today (pick 2 or 3) · <b>${n} picked</b>${n > 3 ? ' · that\'s more than 3' : ''}</div>
    ${items.map(row).join('')}
    <textarea id="devVotesBox" readonly style="width:100%;height:${copied ? 150 : 0}px;${copied ? '' : 'display:none;'}margin-top:8px;background:#000;color:#cfe;border:1px solid #456;border-radius:6px;font:13px monospace">${copied ? devVotesText().replace(/</g, '&lt;') : ''}</textarea>
    ${copied ? `<div style="margin-top:4px;color:#8f8">${copied}</div>` : ''}
    <div style="margin-top:8px;font-size:13px;opacity:.65">D-pad ▲▼ move · A pick · B close · keyboard: arrows, Enter, Esc</div>
  </div>`;
  devEl.querySelectorAll('[data-k]').forEach(d => { d.onclick = () => { devSel = Number(d.dataset.k); devActivate(); }; });
}
function devOpen(padIndex) {
  if (devMenuOpen || netClient) return;
  if (state !== 'menu' && state !== 'paused') return;
  devMenuOpen = true; devSel = 0;
  devEl.style.display = 'flex'; devRender();
}
function devClose() {
  devMenuOpen = false; devEl.style.display = 'none';
  // the main pad handler should not see the closing B as a fresh press
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) { const p = ps[i]; if (p && p.connected) padPrev[i] = p.buttons.map((b, k) => pressed(p, k)); }
}
function devActivate() {
  const it = devItems()[devSel];
  if (!it) return;
  if (it.kind === 'q') {
    const ids = devQuestionsToday().map(q => q.id);
    devSetQuestions(it.on ? ids.filter(x => x !== it.q.id) : ids.concat(it.q.id));
    devRender();
  } else if (it.kind === 'copy') {
    const text = devVotesText();
    const done = msg => devRender(msg);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done('Copied: paste it into the chat with Claude'), () => done('Select the text above and copy it (Ctrl+C)'));
    else done('Select the text above and copy it (Ctrl+C)');
    setTimeout(() => { const b = document.getElementById('devVotesBox'); if (b) { b.focus(); b.select(); } }, 30);
  } else if (it.kind === 'act') { devClose(); it.run(); }
  else devClose();
}
function devMove(d) { devSel += d; devRender(); }
// called every frame by the main loop, before the normal pad handling
function devTick() {
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) {
    const p = ps[i]; if (!p || !p.connected) continue;
    const prev = devPadPrev[i] || [];
    const now = p.buttons.map((b, k) => pressed(p, k));
    const hit = k => now[k] && !prev[k];
    devPadPrev[i] = now;
    if (!devMenuOpen) { if (now[4] && now[5] && hit(3)) devOpen(i); continue; }
    if (hit(12)) devMove(-1);
    if (hit(13)) devMove(1);
    if (hit(0)) devActivate();
    if (hit(1)) devClose();
  }
}
window.addEventListener('keydown', e => {
  if (!devMenuOpen) {
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyD') { e.preventDefault(); e.stopImmediatePropagation(); devOpen(); }
    return;
  }
  e.stopImmediatePropagation();
  if (e.target && e.target.id === 'devVotesBox' && (e.ctrlKey || e.metaKey)) return; // let Ctrl+C copy
  e.preventDefault();
  if (e.code === 'ArrowUp') devMove(-1);
  else if (e.code === 'ArrowDown') devMove(1);
  else if (e.code === 'Enter' || e.code === 'Space') devActivate();
  else if (e.code === 'Escape' || e.code === 'Backspace') devClose();
}, true);

// ----- live reload that puts the cars back where they were -----
// The local dev server (tools/dev-server.mjs) calls __dev.saveForReload() just before it reloads
// the page; on load, a fresh snapshot (under a minute old) starts the same race again.
const DEV_RESUME_KEY = 'doozie-dev-resume';
function devSnapshot() {
  const racing = state === 'race' || state === 'countdown' || state === 'paused' || state === 'roundEnd';
  const keep = ['mode', 'target', 'skill', 'water', 'gunner', 'weapons', 'creatures', 'gfx', 'cam', 'autoGas', 'sound', 'liveQr'];
  const s = {};
  for (const k of keep) s[k] = settings[k];
  // phones and laptops lose their link on reload, so the computer takes their cars
  s.slots = settings.slots.map(x => (x === 'phone' || x === 'net' || x === 'touch') ? 'cpu' : x);
  s.padOf = settings.padOf.slice();
  s.carOf = cars.map((c, i) => settings.carOf[i] === 'random' && c.type ? c.type : settings.carOf[i]);
  s.track = racing && curTrack ? curTrack.id : settings.track;
  return {
    at: Date.now(), racing, settings: s, roundNo,
    cars: cars.map(c => ({ x: c.pos.x, z: c.pos.z, h: c.h, vx: c.vel.x, vy: c.vel.y, idx: c.idx, prog: c.prog, points: c.points, alive: c.alive && !c.falling, active: c.active })),
  };
}
function devSaveForReload() { try { sessionStorage.setItem(DEV_RESUME_KEY, JSON.stringify(devSnapshot())); } catch (e) {} }
function devResume() {
  let snap = null;
  try { snap = JSON.parse(sessionStorage.getItem(DEV_RESUME_KEY)); sessionStorage.removeItem(DEV_RESUME_KEY); } catch (e) {}
  if (!snap || Date.now() - snap.at > 60000 || URLQ.has('join') || URLQ.has('room')) return devQuickStart();
  Object.assign(settings, snap.settings);
  buildMenu();
  if (!snap.racing) { toast(`Reloaded · build B${BUILD.n}`); return; }
  startMatch();
  if (state !== 'countdown') return;
  roundNo = snap.roundNo || 1;
  cars.forEach((c, i) => {
    const s = snap.cars[i]; if (!s || !c.active) return;
    c.pos.set(s.x, 0, s.z); c.h = s.h; c.vel.set(s.vx, s.vy); c.idx = s.idx; c.prog = s.prog; c.points = s.points;
    c.mesh.group.rotation.set(0, c.h, 0);
    if (!s.alive) { c.alive = false; outOrder.push(c); c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = false; }
  });
  const lead = activeCars().find(c => c.alive) || activeCars()[0];
  camTarget.copy(lead.pos); camLook.copy(lead.pos);
  state = 'race'; stateT = 0; raceT = 0; // raceT 0 gives two seconds before anyone can be left behind
  bigMsg('', ''); updateHud(true);
  toast(`Reloaded · build B${BUILD.n} · back where you were`);
}
// ?track=<id> (e.g. dev.html?track=volcano): go straight into a race on that track. Car 1 is a
// controller (the first pad to press A takes it), the rest are computer cars.
function devQuickStart() {
  const id = URLQ.get('track');
  if (!id || URLQ.has('join') || URLQ.has('room') || state !== 'menu') return;
  if (!TRACKS.some(t => t.id === id)) { toast(`No track called "${id}" (try ${TRACKS.map(t => t.id).join(', ')})`); return; }
  settings.track = id;
  settings.slots = ['pad', 'cpu', 'cpu', 'cpu']; settings.padOf = [null, null, null, null];
  const ps = navigator.getGamepads ? [...navigator.getGamepads()] : [], p = ps.find(q => q && q.connected);
  if (p) settings.padOf[0] = p.index;
  buildMenu(); startMatch();
  toast(`${(TRACKS.find(t => t.id === id) || {}).name} · build B${BUILD.n}${p ? '' : ' · press A on a controller to drive RED'}`);
}
setTimeout(devResume, 0);

// Updates on dev builds: every 20 s look for a newer dev build. On GitHub Pages (/doozie/dev/) and the
// local dev server that's build.json next to the page; on an old githack link it's GitHub's API.
// A newer build loads by itself unless a race is on; mid-race the Update button lights up instead.
// Either way the race is remembered and comes back where it was.
const DEV_SHA = (location.pathname.match(/\/([0-9a-f]{40})\//) || [])[1];
let devNewer = null; // { n } or { sha }
function devLoadNewest() {
  devSaveForReload();
  try { sessionStorage.setItem('doozie-dev-updated', String(BUILD.n)); } catch (e) {}
  if (devNewer && devNewer.sha && DEV_SHA) location.replace(location.href.replace(DEV_SHA, devNewer.sha));
  else location.reload();
}
async function devCheckNewer() {
  try {
    if (DEV_SHA && /githack\.com$/.test(location.hostname)) {
      // 'no-cache' makes the browser revalidate with its own If-None-Match: no CORS preflight, and unchanged answers don't count against GitHub's limit
      const r = await fetch('https://api.github.com/repos/theisraelboyd-ai/doozie/commits/dev', { cache: 'no-cache', headers: { Accept: 'application/vnd.github.sha' } });
      const sha = r.ok ? (await r.text()).trim() : '';
      if (/^[0-9a-f]{40}$/.test(sha) && sha !== DEV_SHA) devNewer = { sha };
    } else if (location.protocol.startsWith('http')) {
      const r = await fetch('build.json?t=' + Date.now(), { cache: 'no-store' });
      const b = r.ok ? await r.json() : null;
      if (b && b.n > BUILD.n) devNewer = { n: b.n, name: b.name };
    }
  } catch (e) {}
  devBar();
  const racing = state === 'race' || state === 'countdown' || state === 'lab' || devMenuOpen;
  if (devNewer && !racing && IS_DEV) devLoadNewest(); // the live game only lights the button up
}
// two small buttons under the build tag: Update and Full screen. The live game shows them too
// (fainter, top left), so the TV can pick up a new build; guest phones never do.
const SHOW_UPDATE = IS_DEV || !JOIN_CODE;
let devBarEl = null;
function devBar() {
  if (!SHOW_UPDATE) return;
  if (!IS_DEV) { liveSettingsLabels(); return; } // the live game keeps them in Settings
  if (!devBarEl) {
    devBarEl = document.createElement('div');
    devBarEl.style.cssText = 'position:fixed;left:8px;top:' + (IS_DEV ? 30 : 8) + 'px;z-index:40;display:flex;gap:6px' + (IS_DEV ? '' : ';opacity:.45');
    if (!IS_DEV) { devBarEl.onmouseenter = () => devBarEl.style.opacity = '1'; devBarEl.onmouseleave = () => devBarEl.style.opacity = '.45'; }
    const mk = (id, txt, fn) => { const b = document.createElement('button'); b.id = id; b.textContent = txt; b.style.cssText = 'font:700 12px system-ui,sans-serif;color:#fff;background:rgba(10,20,40,.75);border:1px solid rgba(255,255,255,.45);border-radius:6px;padding:3px 9px;cursor:pointer'; b.addEventListener('click', e => { e.stopPropagation(); fn(); b.blur(); }); devBarEl.appendChild(b); return b; };
    mk('devUpdate', '⟳ Update', () => { if (devNewer) devLoadNewest(); else { toast('Checking for a newer build…'); devCheckNewer().then(() => { if (!devNewer) toast(`B${BUILD.n} is the newest build`); else devLoadNewest(); }); } });
    mk('devFull', '⛶ Full screen', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Press F11 for full screen')); });
    document.body.appendChild(devBarEl);
  }
  const u = document.getElementById('devUpdate');
  const t = devNewer ? `⟳ Load ${devNewer.n ? 'B' + devNewer.n : 'the new build'}` : '⟳ Update';
  if (u.textContent !== t) { u.textContent = t; u.style.background = devNewer ? '#2e7d32' : 'rgba(10,20,40,.75)'; }
}
// The live game (Quentin 12-22): no buttons on the main screen; Update and Full screen live in Settings,
// and the TV goes full screen by itself (installed app: at once if Chrome allows it, else on the first key / click / tap).
function liveSettingsButtons() {
  const near = document.getElementById('btnLiveQr'); if (!near || document.getElementById('btnUpdate')) return;
  const mk = (id, label, fn) => { const b = document.createElement('button'); b.className = 'opt'; b.id = id; b.innerHTML = label + '<b></b>'; b.onclick = fn; near.after(b); return b; };
  mk('btnFull', 'Full screen', () => { if (document.fullscreenElement) { fsWanted = false; document.exitFullscreen().catch(() => {}); } else { fsWanted = true; fsGrab(true); } setTimeout(liveSettingsLabels, 300); });
  mk('btnUpdate', 'Update the game', () => { if (devNewer) devLoadNewest(); else { toast('Checking for a newer build…'); devCheckNewer().then(() => { if (!devNewer) toast(`B${BUILD.n} is the newest build`); else devLoadNewest(); liveSettingsLabels(); }); } });
  liveSettingsLabels();
}
function liveSettingsLabels() {
  const u = document.getElementById('btnUpdate'), f = document.getElementById('btnFull'); if (!u) return;
  u.querySelector('b').textContent = devNewer ? `Load ${devNewer.n ? 'B' + devNewer.n : 'new build'}` : `B${BUILD.n}`;
  u.querySelector('b').style.color = devNewer ? '#7bd88f' : '';
  f.querySelector('b').textContent = document.fullscreenElement ? 'On' : 'Off';
}
let fsWanted = true;
function fsGrab(say) {
  if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(liveSettingsLabels).catch(() => { if (say) toast('Press any key or click the mouse to go full screen'); }); // (browsers don't allow it from a gamepad)
}
if (!IS_DEV && !JOIN_CODE) {
  liveSettingsButtons();
  fsGrab(); // allowed straight away in some installed-app setups; otherwise the first press does it
  for (const ev of ['keydown', 'pointerdown', 'click']) addEventListener(ev, e => { if (fsWanted && !(e.target && e.target.closest && e.target.closest('#btnFull'))) fsGrab(); }, true); // (the Settings button does its own switching)
  document.addEventListener('fullscreenchange', liveSettingsLabels);
  setInterval(devCheckNewer, 60000); setTimeout(devCheckNewer, 4000);
  setInterval(liveSettingsLabels, 5000);
} else if (SHOW_UPDATE) { devBar(); setInterval(devCheckNewer, IS_DEV ? 20000 : 60000); setTimeout(devCheckNewer, 4000); }
try { const was = sessionStorage.getItem('doozie-dev-updated'); if (was) { sessionStorage.removeItem('doozie-dev-updated'); setTimeout(() => toast(`New build: B${BUILD.n} loaded (was B${was})`), 600); } } catch (e) {}

window.__dev = { IS_DEV, BUILD, open: devOpen, close: devClose, get open_() { return devMenuOpen; }, questionsToday: devQuestionsToday, setQuestions: devSetQuestions, saveVote: devSaveVote, votesText: devVotesText, snapshot: devSnapshot, saveForReload: devSaveForReload };
