// ---------- Pad menus: drive the lobby, the settings drawer and the pause screen from a controller ----------
// Also the end-of-match screen (Play again / Menu).
// Only the master controller (10c-players.js): D-pad or left stick moves a yellow highlight, A presses the
// highlighted thing. A on a player card opens it: driver, name, colour, car, voice; up / down picks the line,
// left / right changes it, A or B finishes. X on a card gives it to the next controller in line.
// LB / RB change the highlighted card's car, or step the highlighted track / mode / setting back and forth.
// Every other controller: A gets in line for a car, B leaves the line, and once driving any button makes
// their card jump. Settings can also let them open their own card (never the driver line).
const padNav = { key: null, held: {}, rep: {}, on: false }; // key = what's highlighted ('slot:2', '#go', ...)

function padNavItems() {
  const vis = el => el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
  const dr = document.getElementById('drawer');
  if (state === 'matchEnd') return [...document.querySelectorAll('#big .bigbtns button')].filter(vis).map(el => ({ key: 'end:' + el.dataset.act, el }));
  if (state === 'paused') return [...document.querySelectorAll('#pause .bigbtns button')].filter(vis).map(el => ({ key: 'pause:' + el.dataset.act, el }));
  if (dr.classList.contains('open')) return [...dr.querySelectorAll('button.opt, #drClose, details.dr-help > summary')].filter(vis).map(el => ({ key: el.id ? '#' + el.id : 'help', el }));
  const items = [...document.querySelectorAll('#slots > .slot')].map((el, i) => ({ key: 'slot:' + i, el }));
  for (const id of ['pickTrack', 'pickMode', 'go', 'btnSettings', 'btnJoin', 'btnLeave', 'btnTouch']) { const el = document.getElementById(id); if (vis(el)) items.push({ key: '#' + id, el }); }
  return items.filter(it => vis(it.el));
}
function padNavShow(items) {
  items = items || padNavItems();
  let cur = items.find(it => it.key === padNav.key);
  if (!cur && items.length) { cur = items[0]; padNav.key = cur.key; }
  for (const el of document.querySelectorAll('.padfocus')) if (!cur || el !== cur.el) el.classList.remove('padfocus');
  if (cur) cur.el.classList.add('padfocus');
  return cur;
}
// move to the nearest item in that direction, by where things are on screen
// the lobby moves row by row (cards, then track, then mode, then START, then the buttons along the bottom),
// so down always goes to the next row whatever is nearest on screen. On the track and mode pickers
// left / right change the track / mode itself (Quentin 12-21: no more pressing A to scroll through them).
function padLobbyRow(key) {
  if (key.startsWith('slot:')) return 0;
  if (key === '#pickTrack') return 1;
  if (key === '#pickMode') return 2;
  if (key === '#go') return 3;
  return 4;
}
function padNavMove(dx, dy) {
  const items = padNavItems(), cur = padNavShow(items); if (!cur) return;
  if (state === 'menu' && !document.getElementById('drawer').classList.contains('open') && items.every(it => /^(slot:|#)/.test(it.key))) {
    const row = padLobbyRow(cur.key), cx = it => { const r = it.el.getBoundingClientRect(); return r.left + r.width / 2; };
    let best = null;
    if (dy) {
      // nearest row above / below that has something in it, then the item closest across
      for (let r = row + dy; r >= 0 && r <= 4 && !best; r += dy) {
        const inRow = items.filter(it => padLobbyRow(it.key) === r); if (!inRow.length) continue;
        const x0 = cx(cur); best = inRow.reduce((a, it) => Math.abs(cx(it) - x0) < Math.abs(cx(a) - x0) ? it : a);
      }
    } else if (cur.key === '#pickTrack' || cur.key === '#pickMode') {
      padNavStep(dx, -1); return;
    } else {
      const inRow = items.filter(it => padLobbyRow(it.key) === row).sort((a, b) => cx(a) - cx(b));
      best = inRow[inRow.indexOf(cur) + dx] || null;
    }
    if (!best) return;
    padNav.key = best.key; padNavShow(items);
    best.el.scrollIntoView && best.el.scrollIntoView({ block: 'nearest' });
    audio(); sfx('ui.move');
    return;
  }
  const r0 = cur.el.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2;
  let best = null, bestS = Infinity;
  for (const it of items) {
    if (it === cur) continue;
    const r = it.el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const along = (x - x0) * dx + (y - y0) * dy, side = Math.abs((x - x0) * dy) + Math.abs((y - y0) * dx);
    if (along <= 4) continue;
    const s = along + side * 2.5;
    if (s < bestS) { bestS = s; best = it; }
  }
  if (!best) return;
  padNav.key = best.key; padNavShow(items);
  best.el.scrollIntoView && best.el.scrollIntoView({ block: 'nearest' });
  audio(); sfx('ui.move');
}
// LB / RB (dir -1 / +1) on the highlighted item
function padNavStep(dir, ownSlot) {
  const k = padNav.key || '';
  if (k.startsWith('slot:')) { const i = +k.slice(5); if (settings.slots[i] !== 'off') { audio(); sfx('ui.toggle'); cycleCar(i, dir); } return; }
  if (k === '#pickTrack') { audio(); cycleTrack(dir); return; }
  if (k === '#pickMode') { cycleMode(dir); return; }
  if (k.startsWith('#btn') && document.getElementById('drawer').classList.contains('open')) { document.getElementById(k.slice(1)).click(); return; }
  if (ownSlot >= 0) cycleCar(ownSlot, dir); // anywhere else: your own car, as before
}
function padNavPress() {
  const cur = padNavShow(); if (!cur) return;
  const k = cur.key;
  if (k.startsWith('slot:')) { padPickStart(padRule.master, +k.slice(5)); return; }
  if (k === '#pickTrack') { audio(); cycleTrack(1); return; }
  if (k === '#pickMode') { cycleMode(1); return; }
  if (k === '#btnSettings') { cur.el.click(); padNav.key = '#btnTarget'; padNavShow(); return; }
  if (k === '#drClose') { cur.el.click(); padNav.key = '#btnSettings'; padNavShow(); return; }
  if (k === 'help') { cur.el.parentElement.open = !cur.el.parentElement.open; return; }
  if (k.startsWith('pause:')) { audio(); sfx('ui.select'); const a = k.slice(6); padNav.key = null; if (a === 'menu') { toMenu(); padNav.key = '#go'; } else togglePause(); return; }
  cur.el.click();
  padNavShow();
}
// screens in front of everything that the pad must be able to get past. Returns true when one was up.
function padOverlays(hit) {
  // the "Loading the music…" screen before a race: A, B or START skips it (it used to need a mouse)
  const ml = document.getElementById('musicLoad');
  if (ml && ml.style.display !== 'none') { if (hit(0) || hit(1) || hit(9)) { const s = ml.querySelector('[data-s]'); if (s) s.click(); } return true; }
  // the Join a game box needs a keyboard to type the code; B (or A) closes it again
  const jd = document.getElementById('joinDlg');
  if (jd && jd.style.display === 'flex') { if (hit(1) || hit(0)) { const c = document.getElementById('joinCancel'); if (c) c.click(); else jd.style.display = 'none'; } return true; }
  return false;
}
// called by pollPads for each pad while the lobby or pause screen is up. Returns true when it used B.
function padMenu(i, p, now, hit) {
  if (netClient || (typeof devMenuOpen !== 'undefined' && devMenuOpen)) return false;
  if (document.getElementById('joinDlg').style.display === 'flex') return false; // typing a room code needs a keyboard
  const own = padSlot(i), dirs = padDirs(i, p, now);
  if (nameDlg.slot >= 0) { namePad(i, dirs, hit); return true; }
  if (state === 'menu' && padRule.master == null && (now.some((on, k) => on && hit(k)) || dirs.length)) setMaster(i, false); // the first one to touch anything
  // a card is open: only its controller works it. The master can still close somebody else's by opening another
  if (padPick.pad === i && state !== 'menu') padPickEnd(false);
  if (padPick.pad === i) {
    const s = padPick.slot, rows = cardRows(s), k = Math.max(0, rows.findIndex(r => r.id === padPick.row)), row = rows[k];
    for (const d of dirs) {
      if (d === 'l' || d === 'r') { if (row.change) { row.change(d === 'l' ? -1 : 1); if (row.id === 'driver') sfx('ui.move'); } }
      else {
        if (row.id === 'driver') driverSet(s); // moving off the line keeps the driver it shows
        const now2 = cardRows(s); padPick.row = now2[(Math.min(k, now2.length - 1) + (d === 'u' ? -1 : 1) + now2.length) % now2.length].id;
        audio(); sfx('ui.move');
      }
    }
    if (hit(4)) cycleCar(s, -1);
    if (hit(5)) cycleCar(s, 1);
    if (hit(1)) { padPick.drv = null; padPickEnd(true); }
    else if (hit(9)) { if (row.id === 'driver') driverSet(s); padPickEnd(true); if (isMaster(i)) lobbyStart(); }
    else if (hit(0)) { if (row.press) row.press(); else { if (row.id === 'driver') driverSet(s); padPickEnd(true); } }
    else if (dirs.length) buildMenu();
    padNavShow();
    return true;
  }
  if (!isMaster(i)) { padGuest(i, own, now, hit); return true; }
  for (const d of dirs) padNavMove(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0);
  if (now.some(Boolean) || dirs.length) padNav.on = true;
  if (state === 'menu') {
    if (hit(4)) padNavStep(-1, own);
    if (hit(5)) padNavStep(1, own);
    if (hit(2) && (padNav.key || '').startsWith('slot:') && !drawerOpen()) seatNext(+padNav.key.slice(5));
    if (hit(0)) { if (own < 0 && !padRule.joined.has(i)) joinPad(i); else padNavPress(); }
  } else if (hit(0)) padNavPress();
  if (hit(1) && drawerOpen()) { document.getElementById('drClose').click(); padNav.key = '#btnSettings'; padNavShow(); return true; }
  if (padNav.on) padNavShow(); // the lobby rebuilds its cards, so put the highlight back
  return false;
}
function drawerOpen() { return document.getElementById('drawer').classList.contains('open'); }
// D-pad presses, or the stick pushed past halfway; hold to repeat. Returns the directions that count this frame
function padDirs(i, p, now) {
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0, t = performance.now(), out = [];
  const on = { u: now[12] || ay < -0.55, d: now[13] || ay > 0.55, l: now[14] || ax < -0.55, r: now[15] || ax > 0.55 };
  const held = padNav.held[i] || (padNav.held[i] = {}), rep = padNav.rep[i] || (padNav.rep[i] = {});
  // a frame that took long (drawing a new car picture) isn't the player holding the button down
  const gap = t - (rep.at || t); rep.at = t; if (gap > 120) for (const d in on) rep[d] += gap;
  for (const d in on) {
    if (on[d] && !held[d]) { rep[d] = t + 380; out.push(d); }
    else if (on[d] && t > rep[d]) { rep[d] = t + (padPick.pad === i ? 220 : 140); out.push(d); }
    held[d] = on[d];
  }
  return out;
}
// any controller but the master, in the lobby: it can't change anything (Quentin 12-22: it was chaos)
function padGuest(i, own, now, hit) {
  if (state !== 'menu' || !now.some((on, k) => on && hit(k))) return;
  if (own < 0) {
    if (hit(1) && padRule.queue.includes(i)) { padRule.queue = padRule.queue.filter(q => q !== i); sfx('ui.leave'); buildMenu(); }
    else if (hit(0)) { if (padRule.queue.includes(i)) flashMsg(`<b>${padName(i)}</b> is in line`, 1.6); else queuePad(i); }
    return;
  }
  if (settings.ownCard && hit(0) && padPick.pad < 0) { padPickStart(i, own); return; }
  pingCard(own); rumblePad(i, 0.2, 0.4, 90);
}
// mouse users don't need the pad highlight; it comes back with the next pad move
window.addEventListener('mousemove', () => { padNav.on = false; for (const el of document.querySelectorAll('.padfocus')) el.classList.remove('padfocus'); });

function padPickStart(pad, slot) {
  audio(); sfx('ui.select');
  padPick.pad = pad == null ? -1 : pad; padPick.slot = slot; padPick.drv = null;
  padPick.row = !humanSlot(settings.slots[slot]) ? 'driver' : 'name';
  if (isMaster(pad)) padNav.key = 'slot:' + slot;
  buildMenu();
}
function padPickEnd(sound) {
  if (padPick.slot < 0) return;
  padPick.pad = -1; padPick.slot = -1; padPick.row = ''; padPick.drv = null;
  if (sound) { audio(); sfx('ui.select'); }
  if (state === 'menu') buildMenu();
}
