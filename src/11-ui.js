// ---------- UI ----------
const elBig = document.getElementById('big'), elBigT = document.getElementById('bigT'), elBigS = document.getElementById('bigS');
function bigMsg(t, s) { elBigT.innerHTML = t; elBigS.innerHTML = s || ''; elBig.style.opacity = t ? 1 : 0; }
let toastT = 0;
function toast(h) { const el = document.getElementById('toast'); el.innerHTML = h; el.style.opacity = 1; toastT = 1.6; }
function flashMsg(t, dur) { toast(t); toastT = dur; }

let hudNames = ['', '', '', ''];
function buildHud() {
  refreshLooks();
  if (!netClient && typeof seatNames === 'function') hudNames = seatNames();
  const hud = document.getElementById('hud');
  hud.innerHTML = '';
  // half the cards in the top-left corner, half in the top-right, so the middle of the screen stays clear
  const left = document.createElement('div'), right = document.createElement('div');
  left.className = 'hud-side l'; right.className = 'hud-side r';
  hud.appendChild(left); hud.appendChild(right);
  const act = activeCars(), nLeft = Math.ceil(act.length / 2);
  act.forEach((c, k) => {
    const d = document.createElement('div');
    d.className = 'card'; d.id = 'card' + c.i;
    d.style.borderColor = c.color.css;
    if (settings.mode === 'teams') d.style.background = TEAMS[teamOf(c)].bg;
    d.innerHTML = `<div class="nm" style="color:${c.color.css}">${c.color.name}${settings.slots[c.i] === 'pad' ? ' <small>PAD ' + (settings.padOf[c.i] + 1) + '</small>' : settings.slots[c.i] === 'phone' ? ' <small>PHONE</small>' : settings.slots[c.i] === 'touch' ? ' <small>YOU</small>' : settings.slots[c.i] === 'net' ? ' <small>' + (netClient && netClient.slot === c.i ? 'YOU' : 'ONLINE') + '</small>' : c.human ? '' : ' <small>CPU</small>'}</div>
      <div class="pts"></div><div class="pips"></div><div class="md"></div><div class="bst"><i></i></div><div class="itm"></div><div class="out">OUT</div>`;
    (k < nLeft ? left : right).appendChild(d);
  });
  if (settings.gunner) {
    const d = document.createElement('div');
    d.className = 'card gun'; d.id = 'cardGun'; d.style.borderColor = '#ab47bc';
    d.innerHTML = `<div class="nm" style="color:#ce93d8">ROCKETS <small>MOUSE</small></div><div class="pts">0</div><div class="lbl">hits</div><div class="bst"><i style="background:#ce93d8"></i></div>`;
    right.appendChild(d);
  }
  updateHud(true);
}
// the left cards sit just under the Update / Full screen buttons when those show
function hudClearDevBar() {
  const bar = document.getElementById('devUpdate'), hud = document.getElementById('hud');
  let bottom = 0;
  if (bar && bar.parentElement) for (const b of bar.parentElement.children) { const r = b.getBoundingClientRect(); if (r.height) bottom = Math.max(bottom, r.bottom); }
  document.body.classList.toggle('devbar', bottom > 0);
  if (bottom > 0) hud.style.setProperty('--devbar', Math.max(0, Math.round(bottom + 6 - hud.getBoundingClientRect().top)) + 'px');
}
let hudT = 0;
let hudBarT = 0;
function updateHud(force) {
  if (force || (hudBarT += 1) >= 10) { hudBarT = 0; hudClearDevBar(); } // about once a second: the buttons can hide (Final view) or wrap
  for (const c of activeCars()) {
    const d = document.getElementById('card' + c.i); if (!d) continue;
    d.querySelector('.pts').textContent = c.points;
    let pips = '';
    for (let k = 0; k < settings.target; k++) pips += `<span class="${k < c.points ? 'on' : ''}" style="${k < c.points ? 'background:' + c.color.css : ''}"></span>`;
    if (force) d.querySelector('.pips').innerHTML = pips;
    else if (d.dataset.p !== String(c.points)) d.querySelector('.pips').innerHTML = pips;
    d.dataset.p = c.points;
    d.querySelector('.bst i').style.width = `${Math.round((1 - Math.max(0, c.boostCd) / 3) * 100)}%`;
    const it = c.item ? (weaponPic(c.item) || ITEMS[c.item].icon) + (c.ammo > 1 ? '<small>×' + c.ammo + '</small>' : '') : (c.shield > 0 ? weaponPic('shield') : '');
    if (d.dataset.it !== it) { d.dataset.it = it; d.querySelector('.itm').innerHTML = it; }
    const out = (state === 'race' || state === 'roundEnd') && !c.alive && c !== lastWinner;
    d.classList.toggle('isout', out && state === 'race' && !respawnMode());
    const md = modeLine(c);
    if (d.dataset.md !== md) { d.dataset.md = md; d.querySelector('.md').innerHTML = md; }
    d.classList.toggle('flag', flag.holder === c);
    d.classList.toggle('warn', state === 'race' && c.alive && c.warn > 0.05);
  }
  const gd = document.getElementById('cardGun');
  if (gd) { gd.querySelector('.pts').textContent = gun.hits; gd.querySelector('.bst i').style.width = `${Math.round((1 - Math.max(0, gun.cd) / GUN_CD) * 100)}%`; }
}

// Menu
function cycleCar(i, dir) {
  const k = CAR_ORDER.indexOf(settings.carOf[i]);
  settings.carOf[i] = CAR_ORDER[(k + dir + CAR_ORDER.length) % CAR_ORDER.length];
  if (settings.carOf[i] !== 'random') setCarType(cars[i], settings.carOf[i]);
  sfx('ui.move');
  buildMenu();
}
// character voice per car (Quentin 12-21: "the characters we should be able to select with each car").
// The list is the cast in voices-cast.json (loaded by 20-v-voices.js), with Random first.
function voiceChoices() { return ['random', ...Object.keys(window.__voiceNames || {})]; }
function voiceLabel(id) { return id === 'random' ? 'Random voice' : (window.__voiceNames || {})[id] || 'Random voice'; }
function cycleVoice(i, dir) {
  const list = voiceChoices(); let k = list.indexOf(settings.voiceOf[i]); if (k < 0) k = 0;
  const id = settings.voiceOf[i] = list[(k + dir + list.length) % list.length];
  try { localStorage.setItem('doozie-voices', JSON.stringify(settings.voiceOf)); } catch (e) {}
  sfx('ui.move');
  if (id !== 'random' && typeof voicePreview === 'function') voicePreview(id); // let them hear who they picked
  buildMenu();
}
const TRACK_BLURB = {
  random: 'A different track every match',
};
const WHO = { keys: 'KEYBOARD', pad: 'CONTROLLER', phone: 'PHONE', touch: 'THIS SCREEN', net: 'ONLINE', cpu: 'COMPUTER', off: '' };
function buildMenu() {
  refreshLooks();
  const nc = netClient, lob = nc && nc.lobby;
  const slots = lob ? lob.slots : settings.slots, carOf = lob ? lob.carOf : settings.carOf, voiceOf = (lob ? lob.voiceOf : settings.voiceOf) || settings.voiceOf;
  const wrap = document.getElementById('slots'); wrap.innerHTML = '';
  COLORS.forEach((c, i) => {
    const s = slots[i], ct = CAR_TYPES[carOf[i]] || CAR_TYPES.classic, mine = nc && nc.slot === i;
    const d = document.createElement('button');
    d.className = 'slot ' + s + (mine ? ' me' : ''); d.style.setProperty('--c', c.css);
    d.dataset.slot = i;
    const picking = !lob && padPick.slot === i;
    if (picking) d.classList.add('picking');
    const named = !nc && humanSlot(s); // click the name to type one, the swatch for the next colour
    const band = `<div class="st-band"><em>0${i + 1}</em><b class="st-name${named ? ' edit' : ''}">${c.name}</b><i class="st-sw${nc ? '' : ' edit'}" style="background:#${c.hex.toString(16).padStart(6, '0')}"></i></div>`;
    const pic = () => carPic(carOf[i] in CAR_TYPES ? carOf[i] : 'classic', i);
    if (picking) { // being changed from a controller: one line per thing, the highlighted one has the arrows
      const rows = cardRows(i), on = rows.find(r => r.id === padPick.row) || rows[0]; padPick.row = on.id;
      const src = s === 'off' ? '' : pic();
      d.innerHTML = `${band}<div class="st-car">${src ? `<img alt="" src="${src}">` : ''}</div><div class="st-rows">` +
        rows.map(r => `<div class="st-row${r === on ? ' on' : ''}" data-row="${r.id}"><span>${r.label}</span>${r === on && r.change ? '<i class="ar">&#8249;</i>' : ''}<b>${r.value()}</b>${r === on && r.change ? '<i class="ar">&#8250;</i>' : ''}</div>`).join('') +
        `</div><div class="st-tip">${on.hint || '◀ ▶ change'} · B done</div>`;
    } else if (s === 'off') d.innerHTML = `${band}<div class="st-add">${nc ? 'Empty' : '+ Add a driver'}</div>`;
    else {
      const src = pic();
      const art = src ? `<img alt="" src="${src}">${carOf[i] === 'random' ? '<span class="st-q">?</span>' : ''}` : `<span class="st-emoji">${ct.icon}</span>`;
      const hint = lob ? '' : s === 'keys' ? KEYSETS[i].label : s === 'pad' ? (settings.padOf[i] == null ? 'press A on a controller' : getPad(settings.padOf[i]) ? (padRule.master === settings.padOf[i] ? 'runs the menu' : '') : 'switched off?') : s === 'phone' || s === 'net' ? 'click to remove' : s === 'touch' ? 'touch buttons' : s === 'cpu' ? 'computer drives' : '';
      d.innerHTML = `${band}
      <div class="st-car">${art}</div>
      <div class="st-carname">${!nc || mine ? '<span class="car-prev">&#8249;</span>' : '<i></i>'}${ct.name}${!nc || mine ? '<span class="car-next">&#8250;</span>' : '<i></i>'}</div>
      <div class="st-blurb">${ct.blurb}</div>
      <div class="st-voice">${!nc || mine ? '<span class="voice-prev">&#8249;</span>' : '<i></i>'}<b>${voiceLabel(voiceOf[i])}</b>${!nc || mine ? '<span class="voice-next">&#8250;</span>' : '<i></i>'}</div>
      ${!nc && named && typeof helpLabel === 'function' ? `<div class="st-help">Driving <b>${helpLabel(i)}</b></div>` : ''}
      <div class="st-stats">${carStatBars(ct)}</div>
      <div class="st-who"><span>${mine ? 'YOU' : WHO[s]}${s === 'pad' && !lob && settings.padOf[i] != null ? ' ' + (settings.padOf[i] + 1) : ''}</span><small>${hint}</small></div>`;
    }
    d.onclick = e => {
      audio(); sfx('ui.toggle');
      const dir = e.target.closest('.car-prev') ? -1 : e.target.closest('.car-next') ? 1 : 0;
      const vdir = e.target.closest('.voice-prev') ? -1 : e.target.closest('.voice-next') ? 1 : 0;
      if (nc) { if (mine && dir) netSend({ t: 'car', dir }); if (mine && vdir) netSend({ t: 'voice', dir: vdir }); return; }
      if (named && e.target.closest('.st-name')) { nameOpen(i, -1); return; }
      if (e.target.closest('.st-band .st-sw')) { cyclePaint(i, 1); return; }
      if (picking) { // the mouse can work the lines too
        const el = e.target.closest('.st-row'), r = el && cardRows(i).find(q => q.id === el.dataset.row); if (!r) return;
        padPick.row = r.id;
        if (r.change) { const b = el.getBoundingClientRect(); r.change(e.clientX < b.left + b.width / 2 ? -1 : 1); if (r.id === 'driver') driverSet(i); buildMenu(); } else if (r.press) r.press();
        return;
      }
      if (dir) { cycleCar(i, dir); return; }
      if (vdir) { cycleVoice(i, vdir); return; }
      if (s === 'phone' || s === 'net') { const p = phoneForSlot(i); if (p) unseatPhone(p, true); return; }
      // click cycles Keyboard -> Controller -> Computer -> Empty
      if (s === 'pad') settings.padOf[i] = null;
      settings.slots[i] = s === 'keys' ? 'pad' : s === 'pad' ? 'cpu' : s === 'cpu' ? 'off' : s === 'touch' ? 'cpu' : (IS_TOUCH ? 'cpu' : 'keys');
      if (settings.slots[i] === 'pad') {
        // take a connected controller nobody is using; if there isn't one, the slot waits for someone to press A
        const ps = navigator.getGamepads ? [...navigator.getGamepads()] : [];
        const free = padRule.queue.length ? ps[padRule.queue[0]] : ps.find(p => p && p.connected && padSlot(p.index) < 0);
        settings.padOf[i] = free ? free.index : null;
        padRule.queue = padRule.queue.filter(p => p !== settings.padOf[i]);
      }
      buildMenu();
    };
    wrap.appendChild(d);
  });
  const trackId = lob ? lob.track : settings.track, mode = lob ? lob.mode : settings.mode;
  document.getElementById('optTrack').textContent = trackId === 'random' ? 'Random' : (TRACKS.find(t => t.id === trackId) || TRACKS[0]).name;
  document.getElementById('trackSub').textContent = TRACK_BLURB[trackId] || '';
  document.getElementById('optMode').textContent = MODE_NAMES[mode] || 'Knockout';
  document.getElementById('modeTag').innerHTML = MODE_TAGS[mode] || '';
  document.getElementById('netBanner').innerHTML = nc ? `Connected to room <b>${nc.code}</b>${nc.slot >= 0 ? ` · you're <b style="color:${COLORS[nc.slot].css}">${COLORS[nc.slot].name}</b>` : ''} · the host picks the track and mode` : '';
  document.getElementById('go').textContent = nc ? 'Ready' : 'Start race';
  document.getElementById('padQueue').innerHTML = !nc && padRule.queue.length ? `${padRule.queue.map(p => `<b>${padName(p)}</b>`).join('')}<span>waiting for a car. <i class="pb">X</i> on a card gives it to ${padName(padRule.queue[0])}</span>` : '';
  document.getElementById('optMaster').textContent = padRule.master == null ? 'First to press' : padName(padRule.master);
  document.getElementById('optOwnCard').textContent = settings.ownCard ? 'On' : 'Off';
  document.getElementById('optTags').textContent = settings.tags ? 'On' : 'Off';
  document.getElementById('optTarget').textContent = settings.target;
  document.getElementById('optSkill').textContent = SKILL_NAMES[settings.skill];
  document.getElementById('optWater').textContent = settings.water === 'deadly' ? 'Fall = out' : 'Bouncy';
  document.getElementById('optSound').textContent = SOUND_NAMES[settings.sound];
  document.getElementById('optLiveQr').textContent = settings.liveQr ? 'On' : 'Off';
  document.body.classList.toggle('noliveqr', !settings.liveQr);
  document.getElementById('optGun').textContent = settings.gunner ? 'On' : 'Off';
  document.getElementById('optGfx').textContent = GFX_NAMES[settings.gfx];
  document.getElementById('optAuto').textContent = settings.autoGas ? 'On' : 'Off';
  document.getElementById('optCam').textContent = CAM_NAMES[settings.cam];
  document.getElementById('optWeapons').textContent = settings.weapons ? 'On' : 'Off';
  document.getElementById('optCreatures').textContent = CREATURE_NAMES_UI[settings.creatures];
}
for (const id of ['btnTarget', 'btnWeapons', 'btnCreatures', 'btnWater', 'btnSkill', 'btnAuto', 'btnGun', 'btnCam', 'btnMaster', 'btnOwnCard']) document.getElementById(id).classList.add('hostonly');
document.getElementById('btnTarget').onclick = () => { const o = [3, 5, 8, 10]; settings.target = o[(o.indexOf(settings.target) + 1) % o.length]; buildMenu(); };
document.getElementById('btnSkill').onclick = () => { settings.skill = (settings.skill + 1) % 3; buildMenu(); };
document.getElementById('btnWater').onclick = () => { settings.water = settings.water === 'deadly' ? 'bouncy' : 'deadly'; buildMenu(); };
document.getElementById('btnGfx').onclick = () => { nextGfx(); applyGfx(); buildMenu(); };
document.getElementById('btnGun').onclick = () => { settings.gunner = !settings.gunner; buildMenu(); };
function cycleTrack(dir = 1) {
  if (netClient) return;
  const ids = [...TRACKS.map(t => t.id), 'random'];
  settings.track = ids[(ids.indexOf(settings.track) + dir + ids.length) % ids.length];
  // the track behind the menu is built only once the choice rests (building one takes a second or more
  // on the K16, so scrolling through them was very slow); START builds it straight away if it isn't yet
  clearTimeout(menuTrackTimer);
  if (settings.track !== 'random') menuTrackTimer = setTimeout(() => {
    if (state === 'menu' && settings.track !== 'random' && (!curTrack || curTrack.id !== settings.track)) buildTrack(settings.track);
  }, TUNING.menu.buildDelay * 1000);
  buildMenu();
}
let menuTrackTimer = 0;
TUNING.menu = { buildDelay: 1.2 }; // s the track picker must rest before the backdrop switches
TUNING_RANGES.menu = { buildDelay: [0, 4, 0.1, 'Menu backdrop wait (s)'] };
document.getElementById('btnCreatures').onclick = () => { const o = ['off', 'own', 'anywhere']; settings.creatures = o[(o.indexOf(settings.creatures) + 1) % 3]; buildMenu(); };
document.getElementById('btnWeapons').onclick = () => { settings.weapons = !settings.weapons; buildMenu(); };
document.getElementById('btnSound').onclick = () => { audio(); settings.sound = SOUND_ORDER[(SOUND_ORDER.indexOf(settings.sound) + 1) % 3]; applySoundSetting(); try { localStorage.setItem('doozie-sound', settings.sound); } catch (e) {} audio(); sfx('ui.select'); buildMenu(); };
function cycleMode(dir = 1) { if (netClient) return; audio(); sfx('ui.move'); settings.mode = MODE_ORDER[(MODE_ORDER.indexOf(settings.mode) + dir + MODE_ORDER.length) % MODE_ORDER.length]; buildMenu(); }
document.getElementById('btnMode').onclick = () => cycleMode(1);
document.getElementById('modeNext').onclick = () => cycleMode(1);
document.getElementById('modePrev').onclick = () => cycleMode(-1);
document.getElementById('trackNext').onclick = () => { audio(); cycleTrack(1); };
document.getElementById('trackPrev').onclick = () => { audio(); cycleTrack(-1); };
document.getElementById('btnLiveQr').onclick = () => { settings.liveQr = !settings.liveQr; buildMenu(); };
document.getElementById('btnSettings').onclick = () => { audio(); document.getElementById('drawer').classList.add('open'); };
document.getElementById('drClose').onclick = () => document.getElementById('drawer').classList.remove('open');
document.getElementById('btnTrack').onclick = () => { audio(); cycleTrack(1); };
function cycleCam() { settings.cam = CAM_STYLES[(CAM_STYLES.indexOf(settings.cam) + 1) % CAM_STYLES.length]; buildMenu(); }
document.getElementById('btnCam').onclick = cycleCam;
document.getElementById('btnAuto').onclick = () => { settings.autoGas = !settings.autoGas; buildMenu(); };
document.getElementById('btnMaster').onclick = () => { const on = padsOn(); if (on.length) setMaster(on[(on.indexOf(padRule.master) + 1) % on.length], true); };
document.getElementById('btnOwnCard').onclick = () => { settings.ownCard = !settings.ownCard; savePlayers(); buildMenu(); };
document.getElementById('btnTags').onclick = () => { settings.tags = !settings.tags; savePlayers(); buildMenu(); };
document.getElementById('go').onclick = () => lobbyStart();
buildMenu();

function togglePause() {
  if (state === 'paused') { state = prevState; document.getElementById('pause').style.display = 'none'; }
  else if (state !== 'menu' && state !== 'matchEnd') { prevState = state; state = 'paused'; document.getElementById('pause').style.display = 'flex'; }
}
function toMenu() {
  clearCreature(); stopEngines();
  state = 'menu'; bigMsg('', '');
  document.getElementById('menu').style.display = 'flex';
  document.getElementById('hud').style.display = 'none';
  document.body.classList.remove('playing');
  document.getElementById('pause').style.display = 'none';
  seatWaitingPhones();
  if (typeof startBadgeEngine === 'function') startBadgeEngine();
}

function onKey(code) {
  const dr = document.getElementById('drawer');
  if (code === 'Escape' && dr.classList.contains('open')) { dr.classList.remove('open'); return; }
  if (netClient) {
    if (code === 'KeyV') { nextGfx(); applyGfx(); buildMenu(); toast(`Graphics: <b>${GFX_NAMES[settings.gfx]}</b>`); }
    if (code === 'KeyN') toggleFps();
    if (code === 'Escape' || code === 'KeyP') netSend({ t: 'pause' });
    if (code === 'Enter' && (state === 'menu' || state === 'matchEnd')) netSend({ t: 'start' });
    return;
  }
  // B / Z summon Bigfoot / the Ghost car during a race (for the host, or for testing)
  if (state === 'race' && code === 'KeyB') { if (spawnBigfoot()) toast('<b>BIGFOOT</b> summoned!'); return; }
  if (state === 'race' && code === 'KeyZ') { if (spawnGhost()) toast('The <b>Ghost car</b> is coming…'); return; }
  if (code === 'KeyV') { nextGfx(); applyGfx(); buildMenu(); toast(`Graphics: <b>${GFX_NAMES[settings.gfx]}</b>`); return; }
  if (code === 'KeyN') { toggleFps(); return; }
  if (state === 'menu') { if (code === 'Enter' || code === 'Space') startMatch(); return; }
  if (state === 'matchEnd') {
    if (code === 'Enter') { document.getElementById('menu').style.display = 'none'; startMatch(); }
    if (code === 'KeyM') toMenu();
    return;
  }
  if (code === 'Escape' || code === 'KeyP') { togglePause(); return; }
  if (state === 'paused' && code === 'KeyM') toMenu();
}
