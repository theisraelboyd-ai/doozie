// ---------- Live feedback: the flag button (Guest experience lane) ----------
// Press Back on a pad (or ` on the keyboard) while playing. The game freezes, saves the moment
// (track, car, position, speed, TUNING, the last 10 s of inputs, a screenshot), and shows a
// tag picker: d-pad to choose, A to send, B to cancel. Type on a keyboard (or Win+H voice
// typing) to add words. The flag goes to feedback/inbox/ through tools/feedback-inbox.mjs,
// which the live agent on the K16 watches. Its reply ("Got it: trying grip 1.2") shows on the TV.

const FB_TAGS = [
  { id: 'too-slidey', label: 'Too slidey', icon: '🧊' },
  { id: 'too-grippy', label: 'Too grippy', icon: '🧲' },
  { id: 'steering', label: 'Steering', icon: '🕹️' },
  { id: 'camera', label: 'Camera', icon: '🎥' },
  { id: 'looks-wrong', label: 'Looks wrong', icon: '👀' },
  { id: 'bug', label: 'Bug', icon: '🐞' },
  { id: 'love-this', label: 'Love this', icon: '❤️' },
];
const FB_PENDING_KEY = 'doozie-flags-pending';
const FB_INBOX_PORT = 8090;
const fbLog = [];               // last 10 s of human inputs: one entry per car per frame
let fbOpenNow = false, fbSel = 0, fbFlag = null, fbPrevState = 'race', fbIdleT = 0, fbAcks = null;
let fbInboxBase = null;         // where the inbox server answered last time

// ----- recording: called by humanInput() for every human car, every frame of a race -----
function fbRecord(car, inp) {
  const now = performance.now();
  fbLog.push({ t: now, i: car.i, thr: +inp.thr.toFixed(2), st: +inp.st.toFixed(2), b: inp.boost ? 1 : 0, f: inp.fire ? 1 : 0, d: inp.drift ? 1 : 0,
    x: +car.pos.x.toFixed(2), z: +car.pos.z.toFixed(2), h: +car.h.toFixed(3), v: +car.vel.length().toFixed(2) });
  while (fbLog.length && now - fbLog[0].t > 10000) fbLog.shift();
}

// ----- the flag itself -----
// (only on the dev address: on the live game a child knocking Back froze the race for everyone behind the tag picker)
function fbCanFlag() { return IS_DEV && !netClient && !fbOpenNow && !devMenuOpen && (state === 'race' || state === 'countdown' || state === 'roundEnd'); }
function fbStamp(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}
function fbTuning() {
  // the Feel lane's TUNING table, once it exists; car stats and settings are always included
  try { if (typeof TUNING !== 'undefined') return JSON.parse(JSON.stringify(TUNING)); } catch (e) {}
  return null;
}
function fbScreenshot() {
  try {
    draw(); // render this exact frame, then read it before the browser clears it
    const src = renderer.domElement, w = Math.min(960, src.width), h = Math.round(src.height * w / src.width);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(src, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.75);
  } catch (e) { return ''; }
}
function fbCapture(slot, from) {
  const d = new Date(), now = performance.now();
  const car = cars[slot] && cars[slot].active ? cars[slot] : (activeCars().find(c => c.human) || activeCars()[0]);
  const carInfo = c => ({ slot: c.i, colour: PAINTS[c.color.paint].id, name: c.color.name, type: c.type, driver: settings.slots[c.i], alive: c.alive, points: c.points,
    x: +c.pos.x.toFixed(2), z: +c.pos.z.toFixed(2), heading: +c.h.toFixed(3), speed: +c.vel.length().toFixed(2), lapProgress: c.prog });
  const inputs = fbLog.filter(e => e.i === car.i).map(e => ({ t: +((e.t - now) / 1000).toFixed(3), thr: e.thr, st: e.st, boost: e.b, fire: e.f, drift: e.d, x: e.x, z: e.z, h: e.h, speed: e.v }));
  const id = `${fbStamp(d)}_B${BUILD.n}_${PAINTS[car.color.paint].id.toLowerCase()}`;
  return {
    id, time: d.toISOString(), localTime: d.toString().slice(0, 24), build: BUILD.n, buildName: BUILD.name, from,
    state: fbPrevState, round: roundNo, raceTime: +raceT.toFixed(2),
    track: curTrack ? { id: curTrack.id, name: (TRACKS.find(t => t.id === curTrack.id) || {}).name || curTrack.id } : null,
    mode: settings.mode, camera: settings.cam, gfx: settings.gfx, autoGas: settings.autoGas,
    car: Object.assign(carInfo(car), { stats: car.stats }),
    others: activeCars().filter(c => c !== car).map(carInfo),
    tuning: fbTuning(),
    replay: { note: 'One entry per frame for the flagged car, t in seconds before the flag (0 = the flag). Start pose = first entry.', inputs },
    tag: null, note: '',
    screenshot: fbScreenshot(),
  };
}
function fbOpen(slot, from) {
  if (!fbCanFlag()) return false;
  fbPrevState = state; state = 'paused';
  fbFlag = fbCapture(slot == null ? -1 : slot, from || 'keyboard');
  fbOpenNow = true; fbSel = 0; fbIdleT = performance.now();
  tone(660, 0.07, 'square', 0.08); setTimeout(() => tone(990, 0.09, 'square', 0.08), 80);
  fbRender();
  const note = document.getElementById('fbNote');
  if (note) setTimeout(() => note.focus(), 30); // a keyboard (or Win+H voice typing) types straight in
  return true;
}
function fbClose() {
  fbOpenNow = false; fbEl.style.display = 'none';
  if (state === 'paused') state = fbPrevState;
  try { if (document.activeElement) document.activeElement.blur(); } catch (e) {}
  // the main pad handler should not see the closing press as a fresh one
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) { const p = ps[i]; if (p && p.connected) padPrev[i] = p.buttons.map((b, k) => pressed(p, k)); }
}
function fbSend(tagId) {
  const f = fbFlag; if (!f) return;
  const note = document.getElementById('fbNote');
  f.tag = tagId || null; f.note = note ? note.value.trim().slice(0, 500) : '';
  fbFlag = null; fbClose();
  const tag = FB_TAGS.find(t => t.id === f.tag);
  fbPost(f).then(ok => toast(ok ? `🚩 Flagged${tag ? ': <b>' + tag.label + '</b>' : ''}` : `🚩 Flag kept on this screen (no inbox running)`));
}
function fbCancel() { fbFlag = null; fbClose(); toast('Flag cancelled'); }

// ----- sending to the inbox server -----
function fbBases() {
  const list = [];
  if (location.protocol.startsWith('http')) list.push(location.origin);                    // the dev server, if it hosts the inbox
  list.push(`http://${location.protocol.startsWith('http') && location.hostname ? location.hostname : 'localhost'}:${FB_INBOX_PORT}`);
  if (location.hostname !== 'localhost') list.push(`http://localhost:${FB_INBOX_PORT}`);
  return [...new Set(list)];
}
async function fbTry(base, body) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 4000);
  try { const r = await fetch(base + '/__inbox/flag', { method: 'POST', headers: { 'content-type': 'text/plain' }, body, signal: ctl.signal }); return r.ok; }
  catch (e) { return false; } finally { clearTimeout(tm); }
}
async function fbPost(f) {
  const pending = devLoad(FB_PENDING_KEY, []);
  pending.push(f);
  const left = [];
  let ok = false;
  for (const item of pending) {
    const body = JSON.stringify(item);
    let sent = false;
    for (const base of fbInboxBase ? [fbInboxBase] : fbBases()) { if (await fbTry(base, body)) { fbInboxBase = base; sent = true; break; } }
    if (!sent && fbInboxBase) { fbInboxBase = null; for (const base of fbBases()) { if (await fbTry(base, body)) { fbInboxBase = base; sent = true; break; } } }
    if (sent) { if (item === f) ok = true; fbListen(); } else left.push(item);
  }
  // keep unsent flags (without their pictures, to stay small) until an inbox answers
  devStore(FB_PENDING_KEY, left.slice(-30).map(x => (left.length > 5 ? Object.assign({}, x, { screenshot: '' }) : x)));
  return ok;
}
// the live agent's replies, shown on the TV
function fbListen() {
  if (fbAcks || !fbInboxBase || typeof EventSource === 'undefined') return;
  fbAcks = new EventSource(fbInboxBase + '/__inbox/events');
  fbAcks.onmessage = e => { const t = String(e.data || '').trim(); if (t) fbAck(t); };
  fbAcks.onerror = () => { try { fbAcks.close(); } catch (x) {} fbAcks = null; setTimeout(fbListen, 3000); };
}
function fbAck(text) {
  const safe = text.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])).slice(0, 140);
  flashMsg(`🤖 ${safe}`, 5);
  tone(880, 0.08, 'triangle', 0.07); setTimeout(() => tone(1175, 0.12, 'triangle', 0.07), 90);
}
// a phone note or flag (phone controller page): 'note' text joins the last flag, or makes its own
function fbFromPhone(p, m) {
  if (m.t === 'flag') { if (p.slot >= 0) fbOpen(p.slot, 'phone'); return; }
  const text = String(m.text || '').trim().slice(0, 500); if (!text) return;
  if (fbOpenNow) { const n = document.getElementById('fbNote'); if (n) { n.value = (n.value ? n.value + ' ' : '') + text; return; } }
  const d = new Date();
  fbPost({ id: `${fbStamp(d)}_B${BUILD.n}_note`, time: d.toISOString(), localTime: d.toString().slice(0, 24), build: BUILD.n, buildName: BUILD.name,
    from: 'phone note', state, track: curTrack ? { id: curTrack.id } : null, tag: null, note: text, noteOnly: true })
    .then(ok => { toast(ok ? '📝 Note sent' : '📝 Note kept on this screen (no inbox running)'); phoneSend(p, { t: 'msg', text: ok ? 'Note sent' : 'Note saved on the TV' }); });
}

// ----- the tag picker on the TV -----
const fbEl = document.createElement('div');
fbEl.id = 'flagPicker';
fbEl.style.cssText = 'position:fixed;left:0;right:0;bottom:4vh;z-index:55;display:none;justify-content:center;font-family:system-ui,sans-serif;pointer-events:none';
document.body.appendChild(fbEl);
function fbRender() {
  fbEl.innerHTML = `<div style="pointer-events:auto;background:rgba(13,27,42,.94);border:3px solid #ff5252;border-radius:16px;padding:12px 16px 10px;color:#fff;max-width:96vw;box-shadow:0 8px 30px rgba(0,0,0,.5)">
    <div style="display:flex;gap:12px;align-items:baseline;margin-bottom:8px"><b style="font-size:22px;color:#ff8a80">🚩 Flag this moment</b>
      <span style="opacity:.75;font-size:14px">D-pad to choose · A send · B cancel · or just type</span></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${FB_TAGS.map((t, k) =>
      `<div data-fb="${k}" style="cursor:pointer;min-width:92px;text-align:center;border-radius:12px;padding:8px 10px;${k === fbSel ? 'background:#ffca28;color:#111;transform:scale(1.08)' : 'background:rgba(255,255,255,.1)'}">
        <div style="font-size:34px;line-height:1.1">${t.icon}</div><div style="font-weight:800;font-size:15px">${t.label}</div></div>`).join('')}</div>
    <input id="fbNote" placeholder="Add words (keyboard or Win+H), Enter sends" maxlength="500" autocomplete="off"
      style="margin-top:10px;width:100%;box-sizing:border-box;font:16px system-ui;padding:7px 10px;border-radius:8px;border:1px solid #456;background:#06101c;color:#fff">
  </div>`;
  fbEl.style.display = 'flex';
  fbEl.querySelectorAll('[data-fb]').forEach(d => { d.onclick = () => { fbSel = Number(d.dataset.fb); fbSend(FB_TAGS[fbSel].id); }; });
}
function fbMove(d) {
  fbSel = (fbSel + d + FB_TAGS.length) % FB_TAGS.length; fbIdleT = performance.now();
  const keep = document.getElementById('fbNote'), v = keep ? keep.value : '', focused = document.activeElement === keep;
  fbRender(); const n = document.getElementById('fbNote'); if (n) { n.value = v; if (focused) n.focus(); }
  tone(600 + fbSel * 40, 0.04, 'square', 0.05);
}
// called from pollPads() for each pad while the picker is open
function fbPad(i, hit) {
  if (hit(14) || hit(12)) fbMove(-1);
  if (hit(15) || hit(13)) fbMove(1);
  if (hit(0)) fbSend(FB_TAGS[fbSel].id);
  else if (hit(1)) fbCancel();
}
// a picker left alone for 20 s sends itself untagged, so the game never stays frozen
setInterval(() => { if (fbOpenNow && performance.now() - fbIdleT > 20000 && document.activeElement !== document.getElementById('fbNote')) fbSend(null); }, 1000);
window.addEventListener('input', e => { if (e.target && e.target.id === 'fbNote') fbIdleT = performance.now(); }, true);
window.addEventListener('keydown', e => {
  if (!fbOpenNow) {
    if (e.code === 'Backquote' && fbCanFlag()) { e.preventDefault(); e.stopImmediatePropagation(); fbOpen(activeCars().findIndex(c => c.human && settings.slots[c.i] === 'keys'), 'keyboard'); }
    return;
  }
  // while the picker is open, keys belong to it (and to the note box)
  e.stopImmediatePropagation();
  const inNote = e.target && e.target.id === 'fbNote';
  if (e.code === 'Enter') { e.preventDefault(); fbSend(FB_TAGS[fbSel].id); }
  else if (e.code === 'Escape') { e.preventDefault(); fbCancel(); }
  else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { if (!inNote || e.code === 'ArrowUp') { e.preventDefault(); fbMove(-1); } }
  else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { if (!inNote || e.code === 'ArrowDown') { e.preventDefault(); fbMove(1); } }
}, true);
// on the local dev server, connect to the inbox early so the agent's replies show before the first flag
// (elsewhere it connects after the first flag that gets through, so nothing is fetched for nothing).
// The dev server adds its small live-reload script at the end of the page, after this one has run.
setTimeout(async () => {
  const onDevServer = [...document.scripts].some(s => s.textContent.length < 2000 && s.textContent.includes("EventSource('/__reload"));
  if (!onDevServer && !URLQ.has('inbox')) return;
  for (const base of fbBases()) {
    try { const r = await fetch(base + '/__inbox/ping', { cache: 'no-store' }); if (r.ok) { fbInboxBase = base; fbListen(); break; } } catch (e) {}
  }
}, 1500);

window.__flag = { open: fbOpen, send: fbSend, cancel: fbCancel, get isOpen() { return fbOpenNow; }, get base() { return fbInboxBase; }, log: fbLog, tags: FB_TAGS, ack: fbAck };
