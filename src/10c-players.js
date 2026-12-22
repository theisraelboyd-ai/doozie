// ---------- Players: names, paints, and who holds which controller ----------
// Quentin 12-22, after the kids' first go: "all persons could adjust the characters, levels and buttons" and
// "the controllers we had didn't match the players". So:
//   - ONE master controller runs the lobby, the pause screen and the results. It's the first one to press
//     anything in the lobby; Settings can hand it to another, and it moves on by itself if it's switched off.
//   - every other controller that presses A waits in line (padRule.queue) until the master gives it a car:
//     X on a card seats the next in line, or the card's Driver line picks any controller (it buzzes).
//   - a card is a person: it keeps their name, paint, car and voice, whichever controller they're holding.
// Used by 05-input.js (pollPads), 11-ui.js (the cards) and 11b-pad-menu.js.

// ----- names and paints -----
function cleanName(s) { return String(s == null ? '' : s).replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).toUpperCase(); }
function humanSlot(t) { return t === 'keys' || t === 'pad' || t === 'phone' || t === 'touch' || t === 'net'; }
function savePlayers() { try { localStorage.setItem('doozie-players', JSON.stringify({ names: settings.nameOf, paints: settings.paintOf, tags: settings.tags, ownCard: settings.ownCard })); } catch (e) {} }
// a phone or laptop player's own typed name wins; a computer car goes by its paint
function seatName(i) {
  const t = settings.slots[i], p = remoteSlot(t) ? phoneForSlot(i) : null;
  return (p && cleanName(p.name)) || (humanSlot(t) && settings.nameOf[i]) || PAINTS[settings.paintOf[i]].id;
}
function refreshLooks() {
  const L = netClient && netClient.looks;
  COLORS.forEach((c, i) => {
    const k = L ? L[i][0] : settings.paintOf[i], p = PAINTS[k];
    c.paint = k; c.hex = p.hex; c.css = p.css; c.ring = p.ring || p.hex;
    c.name = L ? (L[i][1] || p.id) : seatName(i);
  });
}
function netLooks() { return COLORS.map(c => [c.paint, c.name]); }
function setName(i, name) {
  const p = remoteSlot(settings.slots[i]) ? phoneForSlot(i) : null;
  if (p) p.name = cleanName(name); else settings.nameOf[i] = cleanName(name);
  savePlayers(); buildMenu(); tellPhone(i);
}
function tellPhone(i) { const p = phoneForSlot(i); if (p && !p.net) sayHello(p); } // its page shows the car's colour and name
// the next paint, passing over the ones other people have. A computer car that has it swaps
function cyclePaint(i, dir) {
  const n = PAINTS.length; let k = settings.paintOf[i];
  for (let t = 0; t < n; t++) {
    k = (k + dir + n) % n;
    const o = settings.paintOf.indexOf(k);
    if (o >= 0 && o !== i && humanSlot(settings.slots[o])) continue;
    if (o >= 0 && o !== i) settings.paintOf[o] = settings.paintOf[i];
    break;
  }
  settings.paintOf[i] = k; savePlayers(); refreshLooks();
  for (const j of [0, 1, 2, 3]) if (cars[j].paintHex !== cars[j].color.hex) setCarType(cars[j], cars[j].type);
  sfx('ui.move'); buildMenu(); tellPhone(i);
}

// ----- the master controller and the line -----
const padRule = { master: null, lostAt: 0, queue: [], joined: new Set(), warnAt: -1e9 };
function padName(i) { return 'Controller ' + (i + 1); }
function padsOn() { return (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(p => p && p.connected).map(p => p.index); }
function isMaster(i) { return padRule.master == null || padRule.master === i; }
function setMaster(i, say) {
  if (padRule.master === i) return;
  padRule.master = i; padPickEnd(false); if (state === 'menu') buildMenu();
  if (say && i != null) { flashMsg(`<b>${padName(i)}</b> runs the menu now`, 3); rumblePad(i, 0.5, 0.5, 200); }
}
// once a frame: a master that's been off for a few seconds hands over to the first driver still here
function padRuleTick() {
  const on = padsOn(), was = padRule.queue.length;
  padRule.queue = padRule.queue.filter(i => on.includes(i) && padSlot(i) < 0);
  if (padRule.queue.length !== was && state === 'menu') buildMenu();
  if (padRule.master == null || on.includes(padRule.master)) { padRule.lostAt = 0; return; }
  const now = performance.now();
  if (!padRule.lostAt) padRule.lostAt = now;
  if (now - padRule.lostAt < 5000) return;
  padRule.lostAt = 0;
  const next = settings.padOf.find((p, s) => p != null && settings.slots[s] === 'pad' && on.includes(p));
  setMaster(next != null ? next : padRule.queue.length ? padRule.queue[0] : null, true);
}
function queuePad(index) {
  if (padSlot(index) >= 0 || padRule.queue.includes(index)) return;
  const s = settings.slots.findIndex((t, k) => t === 'pad' && settings.padOf[k] == null); // a card already waiting for one
  if (s >= 0) { seatPad(index, s); return; }
  padRule.queue.push(index);
  audio(); sfx('ui.join'); rumblePad(index, 0.3, 0.3, 120);
  flashMsg(`<b>${padName(index)}</b> is in line for a car`, 2.5);
  if (state === 'menu') buildMenu();
}
// give a car to a controller. The controller that had it goes to the back of the line
function seatPad(index, s) {
  const from = padSlot(index), had = settings.slots[s] === 'pad' ? settings.padOf[s] : null;
  if (from === s) return;
  if (remoteSlot(settings.slots[s])) { const p = phoneForSlot(s); if (p) unseatPhone(p, true); }
  if (from >= 0) { // two drivers swap; otherwise the computer takes the car that was left
    if (had != null) settings.padOf[from] = had; else { settings.slots[from] = 'cpu'; settings.padOf[from] = null; }
  } else if (had != null && getPad(had)) padRule.queue.push(had);
  settings.slots[s] = 'pad'; settings.padOf[s] = index;
  padRule.queue = padRule.queue.filter(i => i !== index);
  refreshLooks(); audio(); sfx('ui.join');
  flashMsg(`<b>${padName(index)}</b> is driving <b style="color:${COLORS[s].css}">${COLORS[s].name}</b>`, 2.5);
  rumblePad(index, 0.6, 0.6, 180);
  buildMenu(); pingCard(s);
}
// X on a card: the next controller in line gets it, and the highlight moves on to the next free card
function seatNext(s) {
  const index = padRule.queue[0];
  if (index == null) { flashMsg('Nobody is waiting. Press A on another controller to get in line', 3); return; }
  seatPad(index, s);
  for (let k = 1; k < 4; k++) { const j = (s + k) % 4; if (!slotTaken(settings.slots[j])) { padNav.key = 'slot:' + j; break; } }
  padNavShow();
}
// the card jumps when its controller presses something, so everyone can see who is who
function pingCard(s) {
  const el = document.querySelectorAll('#slots > .slot')[s]; if (!el) return;
  el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping');
}
// START, from the button or a controller: say so once if somebody is still waiting for a car
function lobbyStart() {
  const w = netClient ? [] : padRule.queue, now = performance.now();
  if (w.length && settings.slots.some(t => !slotTaken(t)) && now - padRule.warnAt > 10000) {
    padRule.warnAt = now; sfx('ui.toggle');
    flashMsg(`${w.map(i => `<b>${padName(i)}</b>`).join(' and ')} ${w.length > 1 ? 'have' : 'has'} no car yet. Start again to race anyway`, 5);
    return;
  }
  startMatch();
}

// ----- the lines on a card while it's being changed -----
function driverList(i) {
  const cur = settings.slots[i], l = padsOn().map(p => 'pad:' + p);
  if (cur === 'pad') { const me = 'pad:' + settings.padOf[i]; if (!l.includes(me)) l.push(me); }
  if (cur === 'phone' || cur === 'net' || cur === 'touch') l.unshift(cur);
  return [...l, 'cpu', 'keys', 'off'];
}
function driverNow(i) { return settings.slots[i] === 'pad' ? 'pad:' + settings.padOf[i] : settings.slots[i]; }
function driverLabel(i, d) {
  if (d === 'pad:null') return 'Any controller';
  if (d.startsWith('pad:')) { const p = +d.slice(4), s = padSlot(p); return padName(p) + (s >= 0 && s !== i ? ` (${COLORS[s].name})` : ''); }
  return { cpu: 'Computer', keys: 'Keyboard', off: 'No car', phone: 'Phone', net: 'Online', touch: 'This screen' }[d] || d;
}
function driverStep(i, dir) {
  const l = driverList(i); let k = l.indexOf(padPick.drv || driverNow(i)); if (k < 0) k = 0;
  padPick.drv = l[(k + dir + l.length) % l.length];
  if (padPick.drv.startsWith('pad:') && +padPick.drv.slice(4) !== padPick.pad) rumblePad(+padPick.drv.slice(4), 0.6, 0.6, 250); // whoever holds it feels it
}
function driverSet(i) {
  const d = padPick.drv; padPick.drv = null;
  if (!d || d === driverNow(i) || !driverList(i).includes(d)) return;
  if (d.startsWith('pad:')) { seatPad(+d.slice(4), i); return; }
  const had = settings.slots[i] === 'pad' ? settings.padOf[i] : null;
  if (remoteSlot(settings.slots[i])) { const p = phoneForSlot(i); if (p) unseatPhone(p, true); }
  settings.slots[i] = d; settings.padOf[i] = null;
  if (had != null && had !== padRule.master && getPad(had)) padRule.queue.push(had);
  buildMenu();
}
// each line: its id and label, the value to show, and what left / right does (dir -1 or +1). press = what A does there
function cardRows(i) {
  const t = settings.slots[i], R = [], full = padPick.slot !== i || isMaster(padPick.pad); // your own card only: no swapping drivers
  if (full) R.push({ id: 'driver', label: 'Driver', value: () => driverLabel(i, padPick.drv || driverNow(i)), change: dir => driverStep(i, dir), hint: '◀ ▶ choose · A to give them the car' });
  if (t === 'off') return R;
  if (humanSlot(t)) R.push({ id: 'name', label: 'Name', value: () => seatName(i), press: () => nameOpen(i, padPick.pad), hint: 'A to type a name' });
  R.push({ id: 'paint', label: 'Colour', value: () => `<i class="st-sw" style="background:#${COLORS[i].hex.toString(16).padStart(6, '0')}"></i>${PAINTS[COLORS[i].paint].id}`, change: dir => cyclePaint(i, dir) });
  R.push({ id: 'car', label: 'Car', value: () => CAR_TYPES[settings.carOf[i]].name, change: dir => cycleCar(i, dir) });
  R.push({ id: 'voice', label: 'Voice', value: () => voiceLabel(settings.voiceOf[i]), change: dir => cycleVoice(i, dir) });
  if (humanSlot(t) && typeof cycleHelp === 'function') R.push({ id: 'help', label: 'Driving', value: () => helpLabel(i), change: dir => cycleHelp(i, dir) }); // 46-easy-driving.js
  return R;
}

// ----- typing a name from a controller (or the keyboard, or by clicking) -----
const NAME_KEYS = ['ABCDEFGHIJ', 'KLMNOPQRST', "UVWXYZ-' <"].map(r => [...r]).concat([['CLEAR', 'DONE']]); // ' ' = space, '<' = rub out
const nameDlg = { slot: -1, pad: -1, text: '', r: 0, c: 0 };
function nameOpen(i, pad) {
  Object.assign(nameDlg, { slot: i, pad: pad == null ? -1 : pad, r: 0, c: 0, text: seatName(i) === PAINTS[settings.paintOf[i]].id ? '' : seatName(i) });
  audio(); sfx('ui.select');
  document.getElementById('nameDlg').style.display = 'flex'; nameDraw();
}
function nameClose(keep) {
  const i = nameDlg.slot; if (i < 0) return;
  nameDlg.slot = -1; document.getElementById('nameDlg').style.display = 'none';
  if (!keep) return;
  sfx('ui.select');
  if (padPick.slot === i) padPick.row = 'paint'; // on to the next line
  setName(i, nameDlg.text);
}
function nameKey(k) {
  if (k === 'DONE') { nameClose(true); return; }
  if (k === 'CLEAR') nameDlg.text = '';
  else if (k === '<') nameDlg.text = nameDlg.text.slice(0, -1);
  else if (nameDlg.text.length < 12) nameDlg.text = (nameDlg.text + k).replace(/^ +/, '').replace(/ {2,}/g, ' ');
  sfx('ui.toggle'); nameDraw();
}
function nameDraw() {
  const box = document.getElementById('nameDlg'), css = COLORS[nameDlg.slot].css;
  box.querySelector('.nd-text').innerHTML = `<b>${nameDlg.text.replace(/ /g, '&nbsp;')}</b><i></i>`;
  box.querySelector('.jd-box').style.borderTopColor = css;
  box.querySelector('.nd-keys').innerHTML = NAME_KEYS.map((row, r) => `<div>${row.map((k, c) =>
    `<button data-r="${r}" data-c="${c}" class="${r === nameDlg.r && c === nameDlg.c ? 'on' : ''}${k.length > 1 ? ' wide' : k === ' ' ? ' sp' : ''}">${k === ' ' ? 'SPACE' : k === '<' ? '&#9003;' : k}</button>`).join('')}</div>`).join('');
}
function nameMove(d) {
  const from = NAME_KEYS[nameDlg.r].length;
  if (d === 'l' || d === 'r') nameDlg.c = (nameDlg.c + (d === 'l' ? -1 : 1) + from) % from;
  else {
    nameDlg.r = (nameDlg.r + (d === 'u' ? -1 : 1) + NAME_KEYS.length) % NAME_KEYS.length;
    const to = NAME_KEYS[nameDlg.r].length; if (to !== from) nameDlg.c = Math.min(to - 1, Math.floor((nameDlg.c + 0.5) / from * to));
  }
  sfx('ui.move'); nameDraw();
}
function namePad(i, dirs, hit) {
  if (i !== nameDlg.pad && !isMaster(i)) return;
  for (const d of dirs) nameMove(d);
  if (hit(0)) nameKey(NAME_KEYS[nameDlg.r][nameDlg.c]);
  else if (hit(9)) nameClose(true);
  else if (hit(2) || (hit(1) && nameDlg.text)) nameKey('<');
  else if (hit(1)) nameClose(false);
}
document.querySelector('#nameDlg .nd-keys').onclick = e => { const b = e.target.closest('button'); if (b) nameKey(NAME_KEYS[+b.dataset.r][+b.dataset.c]); };
document.getElementById('nameDlg').onclick = e => { if (e.target.id === 'nameDlg') nameClose(false); };
window.addEventListener('keydown', e => {
  if (nameDlg.slot < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (e.key === 'Enter') nameClose(true);
  else if (e.key === 'Escape') nameClose(false);
  else if (e.key === 'Backspace') nameKey('<');
  else if (e.key.length === 1 && /[\p{L}\p{N} '\-]/u.test(e.key)) nameKey(e.key.toUpperCase());
}, true);
window.__players = { rule: padRule, nameDlg, setName, cyclePaint, queuePad, seatPad, get looks() { return COLORS.map(c => ({ ...c })); } };
