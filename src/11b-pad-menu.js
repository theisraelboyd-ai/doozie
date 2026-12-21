// ---------- Pad menus: drive the lobby, the settings drawer and the pause screen from a controller ----------
// Also the end-of-match screen (Play again / Menu).
// Any connected pad: D-pad or left stick moves a yellow highlight, A presses the highlighted thing
// (on a player card it cycles Controller -> Computer -> Empty -> Keyboard, like a click),
// LB / RB change the highlighted card's car, or step the highlighted track / mode / setting back and forth.
// B closes the drawer; with nothing open, B in the lobby leaves your car (as before).
// A pad that hasn't joined yet joins with its first A, then A selects like everyone else's.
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
  // directions: d-pad presses, or the stick pushed past halfway; hold to repeat
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0, t = performance.now();
  const own = padSlot(i);
  // picking a car on your own card: left / right change it, A, B or up / down finish
  if (padPick.pad === i && (state !== 'menu' || padPick.slot !== own || settings.slots[own] === 'off')) padPickEnd(false);
  if (padPick.pad === i) {
    const ph = padNav.held[i] || (padNav.held[i] = {}), pr = padNav.rep[i] || (padNav.rep[i] = {});
    const pd = { l: now[14] || ax < -0.55, r: now[15] || ax > 0.55, ud: now[12] || now[13] || Math.abs(ay) > 0.55 };
    const change = dir => padPick.row ? cycleVoice(own, dir) : cycleCar(own, dir);
    for (const d of ['l', 'r']) {
      if (pd[d] && !ph[d]) { pr[d] = t + 380; change(d === 'l' ? -1 : 1); }
      else if (pd[d] && t > pr[d]) { pr[d] = t + 220; change(d === 'l' ? -1 : 1); }
      ph[d] = pd[d];
    }
    if (hit(4)) cycleCar(own, -1);
    if (hit(5)) cycleCar(own, 1);
    if (pd.ud && !ph.ud) { padPick.row = padPick.row ? 0 : 1; audio(); sfx('ui.move'); buildMenu(); } // up / down: car row <-> voice row
    if (hit(0) || hit(1)) { padPickEnd(true); ph.u = ph.d = true; }
    ph.ud = pd.ud;
    padNavShow();
    return true;
  }
  const dirs = { u: now[12] || ay < -0.55, d: now[13] || ay > 0.55, l: now[14] || ax < -0.55, r: now[15] || ax > 0.55 };
  const held = padNav.held[i] || (padNav.held[i] = {}), rep = padNav.rep[i] || (padNav.rep[i] = {});
  for (const [d, on] of Object.entries(dirs)) {
    if (on && !held[d]) { rep[d] = t + 380; go(d); }
    else if (on && t > rep[d]) { rep[d] = t + 140; go(d); }
    held[d] = on;
  }
  function go(d) { padNavMove(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); }
  if (now.some(Boolean)) padNav.on = true;
  if (state === 'menu') {
    if (hit(4)) padNavStep(-1, own);
    if (hit(5)) padNavStep(1, own);
    if (hit(0)) { if (own < 0) joinPad(i); else if (padNav.key === 'slot:' + own) padPickStart(i, own); else padNavPress(); }
  } else if (hit(0)) padNavPress();
  if (hit(1) && document.getElementById('drawer').classList.contains('open')) { document.getElementById('drClose').click(); padNav.key = '#btnSettings'; padNavShow(); return true; }
  if (padNav.on) padNavShow(); // the lobby rebuilds its cards, so put the highlight back
  return false;
}
// mouse users don't need the pad highlight; it comes back with the next pad move
window.addEventListener('mousemove', () => { padNav.on = false; for (const el of document.querySelectorAll('.padfocus')) el.classList.remove('padfocus'); });

function padPickStart(pad, slot) {
  audio(); sfx('ui.select');
  padPick.pad = pad; padPick.slot = slot; padPick.row = 0; padNav.key = 'slot:' + slot;
  buildMenu();
}
function padPickEnd(sound) {
  if (padPick.pad < 0) return;
  padPick.pad = -1; padPick.slot = -1; padPick.row = 0;
  if (sound) { audio(); sfx('ui.select'); }
  if (state === 'menu') buildMenu();
}
