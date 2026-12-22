// ---------- Input ----------
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  onKey(e.code);
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ----- Gamepads -----
const padPrev = {}; // gamepad index -> previous pressed buttons
let padEndSeen = '', padEndAt = 0; // when the results screen appeared (A-to-restart grace)
function getPad(i) { const ps = navigator.getGamepads ? navigator.getGamepads() : []; const p = ps && ps[i]; return p && p.connected ? p : null; }
function btn(p, i) { const b = p.buttons[i]; return b ? (typeof b === 'object' ? b.value : b) : 0; }
function pressed(p, i) { const b = p.buttons[i]; return !!(b && (b.pressed || b.value > 0.5)); }
function padSlot(index) { return settings.padOf.findIndex((x, s) => x === index && settings.slots[s] === 'pad'); }
// the master controller's first A: it gets a car itself, a card waiting for a controller first, then the first free one
function joinPad(index) {
  if (padSlot(index) >= 0) return;
  padRule.joined.add(index);
  let s = settings.slots.findIndex((t, k) => t === 'pad' && settings.padOf[k] == null);
  if (s < 0) s = settings.slots.findIndex(t => !slotTaken(t));
  if (s < 0) { toast('All four cars are taken'); return; }
  padNav.key = 'slot:' + s;
  seatPad(index, s);
}
function rumblePad(index, strong, weak, ms) {
  const p = getPad(index); const a = p && p.vibrationActuator;
  if (a && a.playEffect) { try { a.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {}); } catch (e) {} }
}
function rumble(car, strong, weak, ms) {
  if (!car) return;
  if (settings.slots[car.i] === 'pad' && settings.padOf[car.i] !== null) rumblePad(settings.padOf[car.i], strong, weak, ms);
  else if (settings.slots[car.i] === 'phone') phoneRumble(car.i, ms * (0.5 + strong));
  else if (settings.slots[car.i] === 'touch') { try { navigator.vibrate && navigator.vibrate(Math.round(ms * (0.5 + strong))); } catch (e) {} }
}
// Called every frame: menu joining, Start/pause, play-again
function pollPads() {
  if (netClient) return; // a joined laptop's controller drives its car on the host instead
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  if (state !== 'matchEnd') padEndSeen = '';
  if (state !== 'menu' && nameDlg.slot >= 0) nameClose(false); // a phone started the race meanwhile
  padRuleTick();
  for (let i = 0; i < (ps ? ps.length : 0); i++) {
    const p = ps[i]; if (!p || !p.connected) continue;
    const prev = padPrev[i] || [];
    const now = p.buttons.map((b, k) => pressed(p, k));
    const hit = k => now[k] && !prev[k];
    padPrev[i] = now;
    if (fbOpenNow) { fbPad(i, hit); continue; } // the flag's tag picker has the pads
    if (hit(8) && fbCanFlag()) { fbOpen(padSlot(i), 'pad ' + (i + 1)); continue; } // Back = flag this moment
    if (padOverlays(hit)) continue; // music loading screen, Join a game box
    if (state === 'menu') {
      // moving round the lobby, A to press, LB/RB to change things: src/11b-pad-menu.js
      if (padMenu(i, p, now, hit)) continue;
      if (hit(9)) lobbyStart();
    } else if (!isMaster(i)) {
      // everyone else: START pauses and carries on if they're driving, A gets in line if they aren't
      if (padSlot(i) < 0) { if (hit(0)) queuePad(i); } else if (hit(9) && state !== 'matchEnd') togglePause();
    } else if (state === 'matchEnd') {
      // A is the fire button now, so a player still mashing it as the race ends mustn't skip the results:
      // A only restarts after a 2 s grace; START works straight away
      // A only works after a short grace; then a highlight sits on Play again, the D-pad / stick moves it
      // to Menu, and A presses it. START plays again and B goes to the menu straight away.
      if (padEndSeen !== state) { padEndSeen = state; padEndAt = performance.now(); padNav.key = null; }
      if (performance.now() - padEndAt > 1200) { padNav.on = true; padMenu(i, p, now, hit); }
      if (state !== 'matchEnd') continue; // A just pressed Play again or Menu
      if (hit(9)) { startMatch(); continue; }
      if (hit(1) || hit(8)) toMenu();
    } else if (state === 'paused') {
      padMenu(i, p, now, hit);
      if (hit(9)) togglePause();
      if (hit(1) || hit(8)) toMenu();
    } else if (hit(9)) togglePause();
    else if (hit(0) && padSlot(i) < 0) queuePad(i);
  }
}
window.addEventListener('gamepadconnected', e => { toast(`Controller ${e.gamepad.index + 1} connected${state === 'menu' ? ' – press A to join' : ''}`); if (state === 'menu') buildMenu(); });
window.addEventListener('gamepaddisconnected', e => { const s = padSlot(e.gamepad.index); if (s >= 0) toast(`<b style="color:${COLORS[s].css}">${COLORS[s].name}</b>'s controller disconnected`); if (state === 'menu') buildMenu(); });

function humanInput(car) {
  let thr = 0, st = 0, boost = false, fire = false, drift = false;
  if (settings.slots[car.i] === 'pad') {
    const p = getPad(settings.padOf[car.i]);
    if (p) {
      const ax = p.axes[0] || 0;
      if (Math.abs(ax) > 0.18) st = Math.sign(ax) * (Math.abs(ax) - 0.18) / 0.82;
      if (pressed(p, 14)) st = -1; if (pressed(p, 15)) st = 1;
      // Quentin's layout (12-16): RT gas and LT brake/reverse (both analogue), A fires, X boosts.
      // B still brakes and RB still fires as spares. LB drifts (12-22, src/48-drift.js); LB + RB is the start of the dev combos.
      let gas = btn(p, 7), brk = Math.max(btn(p, 6), pressed(p, 1) ? 1 : 0);
      if (p.mapping !== 'standard') { const ay = p.axes[1] || 0; if (ay < -0.5) gas = Math.max(gas, 1); if (ay > 0.5) brk = Math.max(brk, 1); }
      thr = gas - brk;
      fire = pressed(p, 0) || pressed(p, 5);   // A or RB
      boost = pressed(p, 2);                   // X
      drift = pressed(p, 4) && !pressed(p, 5); // LB
    }
  } else if (settings.slots[car.i] === 'phone' || settings.slots[car.i] === 'net') {
    const p = phoneForSlot(car.i);
    // phone gone quiet (dropped signal, screen locked): the computer drives until it's back
    if (!p || !p.conn || performance.now() - p.lastIn > 1500) return aiInput(car, 1 / 60);
    st = p.inp.st; thr = p.inp.thr; boost = p.inp.boost; fire = p.inp.fire || !!p.inp.shot; drift = !!p.inp.drift; p.inp.shot = false;
  } else if (settings.slots[car.i] === 'touch') {
    st = touchInput.st; thr = touchInput.thr; boost = touchInput.boost; fire = touchInput.fire; drift = !!touchInput.drift;
  } else {
    const ks = KEYSETS[car.i];
    thr = (keys[ks.up] ? 1 : 0) - (keys[ks.down] ? 1 : 0);
    st = (keys[ks.right] ? 1 : 0) - (keys[ks.left] ? 1 : 0);
    boost = !!keys[ks.boost]; fire = !!keys[ks.fire]; drift = !!keys[ks.drift];
  }
  if (settings.autoGas && thr >= 0) thr = 1;
  const out = { thr, st, boost, fire, drift };
  fbRecord(car, out); // the last 10 s of inputs, for a flag's replay
  return out;
}

function wrapAng(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

function aiInput(car, dt) {
  const ai = car.ai;
  const speed = car.vel.length();
  ai.laneT -= dt;
  if (ai.laneT <= 0) { ai.lane = (Math.random() * 2 - 1) * 4; ai.laneT = 2 + Math.random() * 3; }
  const ahead = Math.round((14 + speed * 0.55) / SPACING);
  const ti = (car.idx + ahead) % N;
  let tx = P[ti].x + NRM[ti].x * ai.lane, tz = P[ti].z + NRM[ti].z * ai.lane;
  // aggression: steer toward a nearby rival
  if (settings.skill > 0) {
    for (const o of cars) {
      if (o === car || !o.alive || o.falling || sameTeam(o, car)) continue;
      const dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, d = Math.hypot(dx, dz);
      const fwd = (dx * Math.sin(car.h) + dz * Math.cos(car.h)) / (d || 1);
      if (d < 9 && fwd > 0.5 && (o.human || settings.skill === 2)) { tx = tx * 0.5 + o.pos.x * 0.5; tz = tz * 0.5 + o.pos.z * 0.5; break; }
    }
  }
  const mt = modeAiTarget(car);
  if (mt) { tx = mt.x; tz = mt.z; }
  const want = Math.atan2(tx - car.pos.x, tz - car.pos.z);
  const diff = wrapAng(want - car.h);
  let st = Math.max(-1, Math.min(1, -diff * 2.4));
  // corner anticipation
  const far = (car.idx + Math.round(40 / SPACING)) % N;
  const bend = Math.abs(wrapAng(Math.atan2(TAN[far].x, TAN[far].z) - Math.atan2(TAN[car.idx].x, TAN[car.idx].z)));
  let thr = 1;
  if (bend > 0.9 && speed > 22) thr = 0;
  // pointing the wrong way (spun by oil, a bump, the wave): brake only while still rolling forwards,
  // then drive forwards on full lock to come round. The old "brake" here was reverse gear once the car
  // was rolling backwards, so a spun car kept reversing down the track (Quentin, 12-16).
  const vf = car.vel.x * Math.sin(car.h) + car.vel.y * Math.cos(car.h);
  if (Math.abs(diff) > 0.9) {
    if (vf > 10) thr = -0.3;
    else { thr = 1; if (Math.abs(diff) > 1.6) st = diff > 0 ? -1 : 1; }
  }
  // unstick
  if (speed < 2 && ai.rev <= 0) ai.stuck += dt; else ai.stuck = 0;
  if (ai.stuck > 1.2) { ai.rev = 0.9; ai.stuck = 0; }
  if (ai.rev > 0) { ai.rev -= dt; thr = -1; st = -st; }
  let boost = false;
  if (settings.skill > 0 && bend < 0.3 && Math.random() < 0.01 * settings.skill) boost = true;
  if (car.warn > 0.3) boost = true;
  return { thr, st, boost, fire: settings.weapons && aiWantsFire(car) };
}
