// ---------- Driving help for kids, and a relaxed race pace (12-22) ----------
// (Quentin 12-22, after the kids first played: "Easy driving or autopilot for the kids with maybe just then using
// their weapons and being harder to be destroyed or knocked out"; "it was hard going with how fast and intense all
// the weapons and driving were".)
// Each player has their own help level, settings.helpOf[slot]:
//   normal  nothing changes (the driving he signed off on 12-18)
//   easy    the gas is automatic and the car steers itself round the bends; the stick still steers it
//   auto    the car drives itself, picks up weapons and reloads; every button fires, the stick picks the side of the road
// Easy and autopilot cars are also tougher: weapons barely shove them and can't spin them out, the road's edge
// bounces them back, they get a bit of extra speed when they fall behind, and the first few knock-outs of a round
// put them back with the pack instead (TUNING.easy.saves).
// Race pace (Settings > Game): 'Relaxed' slows every car, brings weapon boxes back slower, makes computer cars wait
// longer before firing and gives everyone longer before they are out.
// This file wraps the shared functions, so it must load after every lane that does the same.
TUNING.easy = {
  saves: 2,          // knock-outs per round that put a helped car back with the pack instead
  saveGrace: 3,      // seconds after that before it can be out for being off the picture
  shove: 0.35,       // share of a weapon's shove a helped car takes
  spin: 0.1,         // longest spin a helped car can be put in (s)
  catchUp: 0.25,     // extra top speed when well behind the leader (0.25 = 25%)
  autoPace: 0.95,    // autopilot top speed (x normal), so it doesn't simply win
  autoEase: 0.86,    // ...and when it leads by more than 25 m
  reload: 4,         // seconds with nothing to fire before autopilot hands over a new weapon (0 = only from the road)
  hold: 0.5,         // autopilot: seconds a button is held before it fires again
  assist: 0.7,       // easy: share of the car's own steering left with the stick hard over (0 = stick only)
  calmSpeed: 0.85,   // relaxed pace: every car's top speed (x normal)
  calmBoxes: 1.75,   // ...weapon boxes take this many times longer to come back
  calmHold: 2.5,     // ...computer cars wait this many times longer before firing
};
TUNING_RANGES.easy = {
  saves: [0, 9, 1, 'Driving help: knock-outs forgiven each round'], saveGrace: [0, 8, 0.5, 'Driving help: safe time after a rescue (s)'],
  shove: [0, 1, 0.05, 'Driving help: share of weapon shoves taken'], spin: [0, 1, 0.05, 'Driving help: longest spin (s)'],
  catchUp: [0, 0.6, 0.05, 'Driving help: extra speed when behind'],
  autoPace: [0.6, 1.1, 0.01, 'Autopilot speed (× normal)'], autoEase: [0.5, 1, 0.01, 'Autopilot speed when well ahead (× normal)'],
  reload: [0, 20, 0.5, 'Autopilot: new weapon after (s, 0 = off)'], hold: [0.1, 2, 0.1, 'Autopilot: hold to fire again after (s)'],
  assist: [0, 1, 0.05, 'Easy: car steering left at full stick'],
  calmSpeed: [0.6, 1, 0.01, 'Relaxed pace: speed (× normal)'], calmBoxes: [1, 4, 0.25, 'Relaxed pace: weapon boxes slower (×)'],
  calmHold: [1, 6, 0.5, 'Relaxed pace: computer cars hold fire longer (×)'],
};
const HELP_ORDER = ['normal', 'easy', 'auto'], HELP_NAMES = { normal: 'Normal', easy: 'Easy', auto: 'Autopilot' };
const HELP_TIPS = { normal: 'you do all the driving', easy: 'gas is automatic and the car helps you steer', auto: 'the car drives itself, any button fires' };
const AUTO_WEAPONS = ['missile', 'homing', 'gun', 'mortar'];
if (!settings.helpOf) settings.helpOf = ['normal', 'normal', 'normal', 'normal'];
if (!settings.pace) settings.pace = 'normal'; // normal | relaxed
const calmPace = () => settings.pace === 'relaxed' && !netClient;
function helpFor(car) { return car && car.human && !netClient ? settings.helpOf[car.i] || 'normal' : 'normal'; }
function helped(car) { return helpFor(car) !== 'normal'; }
// (the first lobby is drawn while the page loads, before the lines above have run, so this leans on none of them)
function helpLabel(i) { return { easy: 'Easy', auto: 'Autopilot' }[(settings.helpOf || [])[i]] || 'Normal'; }
function cycleHelp(i, dir = 1) {
  const k = Math.max(0, HELP_ORDER.indexOf(settings.helpOf[i])), id = settings.helpOf[i] = HELP_ORDER[(k + dir + HELP_ORDER.length) % HELP_ORDER.length];
  audio(); sfx('ui.move');
  toast(`<b style="color:${COLORS[i].css}">${COLORS[i].name}</b> ${HELP_NAMES[id]}: ${HELP_TIPS[id]}`);
  buildMenu();
}
function leaderProg() { let p = -Infinity; for (const o of activeCars()) if (o.alive && !o.falling) p = Math.max(p, o.prog); return p; }

// ----- steering, gas and buttons -----
const latOf = car => (car.pos.x - P[car.idx].x) * NRM[car.idx].x + (car.pos.z - P[car.idx].z) * NRM[car.idx].z;
// which way the stick's right is, measured across the road (+1 or -1 along NRM)
const rightOf = k => Math.sign(-TAN[k].z * NRM[k].x + TAN[k].x * NRM[k].z) || 1;
// a weapon on the road ahead for an autopilot car with empty hands: which side of the road to take, or null
function autoPickupLane(car) {
  if (!settings.weapons || car.item) return null;
  let best = null, bd = 75;
  for (const c of crates) {
    if (c.gone > 0 || c.wing || c.lat == null || Math.abs(c.lat) > ROAD_W - 1) continue;
    let d = c.k - car.idx; if (d < 0) d += N; d *= SPACING;
    if (d < bd) { bd = d; best = c; }
  }
  return best && best.lat;
}
// the computer driver at the wheel, without its nastier habits (ramming people, boosting at random)
function helpDrive(car, lane) {
  const now = raceT, dt = Math.max(0, Math.min(0.1, now - (car.helpT == null ? now : car.helpT))); car.helpT = now;
  if (lane != null) { car.ai.lane = lane; car.ai.laneT = 1; }
  const skill = settings.skill; settings.skill = 0;
  try { return aiInput(car, dt); } finally { settings.skill = skill; }
}
const helpBaseHumanInput = humanInput;
humanInput = function (car) {
  const help = helpFor(car);
  if (help === 'normal') return helpBaseHumanInput(car);
  const gasWas = settings.autoGas; settings.autoGas = false; // (it would look like a button held all race)
  let me; try { me = helpBaseHumanInput(car); } finally { settings.autoGas = gasWas; }
  const lim = Math.min(5, ROAD_W - 2.5), clampLane = v => Math.max(-lim, Math.min(lim, v));
  if (help === 'auto') {
    const lane = Math.abs(me.st) > 0.25 ? clampLane(rightOf(car.idx) * me.st * lim) : autoPickupLane(car);
    const it = helpDrive(car, lane);
    // any button fires: each fresh press counts, even with another one held down (small hands hold the trigger; the drift button is just another fire button here)
    const f = !!(me.fire || me.drift), g = Math.abs(me.thr) > 0.4, was = car.helpBtn || [false, false];
    car.helpEdge = (f && !was[0]) || (g && !was[1]); car.helpBtn = [f, g];
    const behind = (leaderProg() - car.prog) * SPACING > 30;
    return { thr: it.thr, st: it.st, boost: !!me.boost || car.warn > 0.3 || behind, fire: f || g };
  }
  // easy: hold the side of the road they are on; the stick takes over as it is pushed
  const it = helpDrive(car, clampLane(latOf(car)));
  if (car.ai.rev > 0) return { thr: it.thr, st: it.st, boost: false, fire: me.fire }; // backing out of trouble
  const s = Math.abs(me.st), own = TUNING.easy.assist;
  let st = me.st + it.st * (1 - s * (1 - own));
  // already pointing well away from the road: the stick can't turn it any further round
  const off = wrapAng(car.h - Math.atan2(TAN[car.idx].x, TAN[car.idx].z)); // + = turned left
  if (Math.abs(off) > 0.7 && me.st * -off > 0) st = it.st;
  return { thr: me.thr < -0.3 ? me.thr : it.thr, st: Math.max(-1, Math.min(1, st)), boost: me.boost, fire: me.fire };
};

// ----- firing for autopilot: press or hold anything -----
const helpBaseFireInput = fireInput;
fireInput = function (car, fire, dt) {
  if (helpFor(car) !== 'auto') return helpBaseFireInput(car, fire, dt);
  car.helpHeld = fire ? (car.helpHeld || 0) + dt : 0;
  car.firePrev = fire; car.chargeT = -1;
  if (!car.item || car.gunT > 0 || car.flameT > 0 || !(car.helpEdge || car.helpHeld > TUNING.easy.hold)) return;
  car.helpEdge = false; car.helpHeld = 0;
  if (!THROWABLE[car.item]) { useItem(car); return; }
  // oil, mines and drums: lobbed on to a rival ahead, dropped behind when somebody is following
  const T2 = TUNING.throw, a = rivalInCone(car, 1, T2.far + 10, 0.6), b = rivalInCone(car, -1, 25, 0.6);
  if (!a && b) { useItem(car); return; }
  const d = a ? Math.hypot(a.pos.x - car.pos.x, a.pos.z - car.pos.z) : T2.far;
  useItem(car, { throwK: Math.max(0, Math.min(1, (d - T2.near) / (T2.far - T2.near))) });
};
// a helped car's plain missile aims itself at a rival roughly ahead (homing ones already do)
const helpBaseUseItem = useItem;
useItem = function (car) {
  const id = car.item, n = shots.length, r = helpBaseUseItem.apply(this, arguments);
  if (id !== 'missile' || !helped(car)) return r;
  const t = rivalInCone(car, 1, 80, 0.5); if (!t) return r;
  for (let k = n; k < shots.length; k++) {
    const s = shots[k]; if (s.kind !== 'missile' || s.owner !== car) continue;
    const fl = Math.hypot(t.pos.x - car.pos.x, t.pos.z - car.pos.z) / Math.max(1, Math.abs(s.speed));
    const dx = t.pos.x + t.vel.x * fl - car.pos.x, dz = t.pos.z + t.vel.y * fl - car.pos.z, d = Math.hypot(dx, dz) || 1;
    s.vx = dx / d; s.vz = dz / d;
  }
  return r;
};
// autopilot never runs dry for long; relaxed pace brings weapon boxes back slower
const helpBaseUpdateWeapons = updateWeapons;
updateWeapons = function (dt) {
  if (settings.weapons && !netClient && state === 'race' && TUNING.easy.reload > 0) for (const c of activeCars()) {
    if (helpFor(c) !== 'auto' || !c.alive || c.falling || c.item || c.gunT > 0 || c.flameT > 0) { c.helpLoad = 0; continue; }
    c.helpLoad = (c.helpLoad || 0) + dt;
    if (c.helpLoad >= TUNING.easy.reload) { c.helpLoad = 0; giveItem(c, AUTO_WEAPONS[Math.floor(Math.random() * AUTO_WEAPONS.length)]); }
  }
  const PU = TUNING.pickups, back = PU.back;
  if (calmPace()) PU.back = back * TUNING.easy.calmBoxes;
  try { return helpBaseUpdateWeapons.apply(this, arguments); } finally { PU.back = back; }
};
const helpBaseGiveItem = giveItem;
giveItem = function (car) {
  const r = helpBaseGiveItem.apply(this, arguments);
  if (!car.human && calmPace()) car.holdT *= TUNING.easy.calmHold;
  return r;
};

// ----- tougher -----
const helpBaseShove = shove;
shove = function (car, nx, nz, power, up = 0, spin = 0) {
  if (!helped(car)) return helpBaseShove.apply(this, arguments);
  const k = TUNING.easy.shove;
  return helpBaseShove(car, nx, nz, power * k, up * k, Math.min(spin, TUNING.easy.spin));
};
// rockets from the sky (phone viewers, the mouse) set the speed themselves: keep most of what the car had
const helpBaseExplode = explode;
explode = function () {
  const was = activeCars().filter(c => helped(c) && c.alive).map(c => [c, c.vel.x, c.vel.y, c.vy || 0]);
  const r = helpBaseExplode.apply(this, arguments), k = TUNING.easy.shove;
  for (const [c, x, z, vy] of was) if (c.vel.x !== x || c.vel.y !== z) { c.vel.x = x + (c.vel.x - x) * k; c.vel.y = z + (c.vel.y - z) * k; c.vy = vy + (c.vy - vy) * k; }
  return r;
};
const helpBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  const E = TUNING.easy, help = helpFor(car); let top = calmPace() ? E.calmSpeed : 1;
  if (help !== 'normal') {
    car.spin = Math.min(car.spin || 0, E.spin); car.slip = Math.min(car.slip || 0, 0.3); car.burn = Math.min(car.burn || 0, 0.4);
    if (state === 'race') {
      const lead = leaderProg(), gap = (lead - car.prog) * SPACING;
      top *= 1 + E.catchUp * Math.max(0, Math.min(1, (gap - 12) / 30));
      if (help === 'auto' && gap < 12) {
        let next = -Infinity; for (const o of activeCars()) if (o !== car && o.alive && !o.falling) next = Math.max(next, o.prog);
        top *= gap <= 0 && (car.prog - next) * SPACING > 25 ? E.autoEase : E.autoPace;
      }
    }
  }
  if (top === 1) return helpBaseDriveCar(car, inp, dt);
  const F = TUNING.feel, was = F.topSpeed; F.topSpeed *= top;
  try { return helpBaseDriveCar(car, inp, dt); } finally { F.topSpeed = was; }
};
// the edge of the road bounces a helped car back, whatever the Edges setting says
const helpBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (!helped(car) || car.falling) return helpBaseEdgeCheck(car, dt);
  // Volcano Run's bridges and trestle have open sides of their own (28-volcano.js): a rail there too
  if (curTrack && curTrack.id === 'volcano' && VOLC.side) {
    const k = car.idx, lat = latOf(car), s = Math.sign(lat) || 1, sd = VOLC.side[k], ch = VOLC.hole && VOLC.hole[k];
    const edge = (ROAD_W + SH[k]) * (ch && ch.side === s && ch.br.dmg > 0 ? VOLC.CUTS[ch.br.dmg] : 1);
    if (sd && sd[s > 0 ? 'L' : 'R'] === 'drop' && Math.abs(lat) > edge) {
      const push = Math.abs(lat) - edge, vn = car.vel.x * NRM[k].x + car.vel.y * NRM[k].z;
      car.pos.x -= NRM[k].x * s * push; car.pos.z -= NRM[k].z * s * push;
      if (vn * s > 0) { car.vel.x -= NRM[k].x * vn * 1.4; car.vel.y -= NRM[k].z * vn * 1.4; }
    }
  }
  const water = settings.water; settings.water = 'bouncy';
  try { return helpBaseEdgeCheck(car, dt); } finally { settings.water = water; }
};
// the first few knock-outs of a round put a helped car back with the pack
const helpBaseKnockOut = knockOut;
knockOut = function (car, why) {
  if (state !== 'race' || respawnMode() || !helped(car) || !car.alive || !(car.saves > 0) || outOrder.includes(car)) return helpBaseKnockOut.apply(this, arguments);
  car.saves--;
  burst(car.pos.x, (car.gy || 0) + (car.y || 0) + 1, car.pos.z, car.color.hex, 18, 9, 8, 0.8);
  finishRespawn(car); // back with the pack, see-through and untouchable for a moment (19-modes.js)
  car.mesh.group.visible = car.mesh.shadow.visible = car.mesh.ring.visible = true;
  car.off = Math.min(car.off || 0, -TUNING.easy.saveGrace); car.gapT = 0; car.slip = 0; car.burn = 0; car.ai.rev = 0; car.ai.stuck = 0;
  burst(car.pos.x, (car.gy || 0) + 1, car.pos.z, 0xffffff, 16, 8, 8, 0.7);
  sfx('shield.pop', car, 0.8); rumble(car, 0.5, 0.5, 200);
  toast(`<b style="color:${car.color.css}">${car.color.name}</b> rescued! ${car.saves ? car.saves + (car.saves === 1 ? ' rescue left' : ' rescues left') : 'Next time you are out'}`);
};
const helpBaseNewRound = newRound;
newRound = function () {
  for (const c of cars) { c.saves = TUNING.easy.saves; c.helpT = null; c.helpLoad = 0; c.helpHeld = 0; c.helpBtn = null; c.helpEdge = false; }
  return helpBaseNewRound.apply(this, arguments);
};
// longer before a car off the picture or too far back is out: helped cars always, everyone at relaxed pace
// (the main loop adds this frame's time to c.off and c.gapT; taking half of it back here makes the wait twice as long)
const helpBaseUpdateCamera = updateCamera;
updateCamera = function (dt) {
  const r = helpBaseUpdateCamera.apply(this, arguments);
  if (state === 'race' && !netClient) for (const c of activeCars()) if (calmPace() || helped(c)) {
    if (c.off > 0) c.off = Math.max(0, c.off - dt * 0.5);
    if (c.gapT > 0) c.gapT = Math.max(0, c.gapT - dt * 0.5);
  }
  return r;
};

// ----- score card, lobby card, pause screen, settings -----
const helpBaseModeLine = modeLine;
modeLine = function (c) {
  const base = helpBaseModeLine(c); if (base || !helped(c)) return base;
  return (helpFor(c) === 'auto' ? 'AUTO ' : 'EASY ') + '♥'.repeat(Math.max(0, Math.min(5, c.saves || 0))); // hearts = rescues left
};
const helpDriven = i => settings.slots[i] !== 'cpu' && settings.slots[i] !== 'ai' && settings.slots[i] !== 'off';
const helpBaseBuildMenu = buildMenu;
buildMenu = function () {
  for (let i = 0; i < settings.helpOf.length; i++) if (!helpDriven(i)) settings.helpOf[i] = 'normal'; // the next person to take this car starts fresh
  helpBaseBuildMenu.apply(this, arguments);
  const pace = document.getElementById('optPace'); if (pace) pace.textContent = settings.pace === 'relaxed' ? 'Relaxed' : 'Normal';
  if (netClient) return;
  document.querySelectorAll('#slots > .slot').forEach((el, i) => {
    if (!helpDriven(i) || el.querySelector('.st-help')) return;
    const row = document.createElement('div'); row.className = 'st-help fb' + (settings.helpOf[i] !== 'normal' ? ' on' : '');
    row.innerHTML = `<span class="help-prev">&#8249;</span><b><em>Driving</em> ${helpLabel(i)}</b><span class="help-next">&#8250;</span>`;
    row.addEventListener('click', e => { e.stopPropagation(); cycleHelp(i, e.target.closest('.help-prev') ? -1 : 1); });
    const at = el.querySelector('.st-voice'); if (at) at.after(row); else el.appendChild(row);
  });
};
// Y on the pause screen changes your own help mid-match, whoever holds the master controller (10c-players.js).
// In the lobby it is the Driving line on the card.
const helpBasePollPads = pollPads;
pollPads = function () {
  if (state === 'paused' && !netClient && !fbOpenNow && !fun.open && document.getElementById('pause').style.display === 'flex') {
    const ps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < (ps ? ps.length : 0); i++) {
      const p = ps[i]; if (!p || !p.connected || !pressed(p, 3) || (padPrev[i] || [])[3] || pressed(p, 4) || pressed(p, 5)) continue;
      const own = padSlot(i); if (own >= 0) cycleHelp(own, 1);
    }
  }
  return helpBasePollPads.apply(this, arguments);
};
{
  const css = document.createElement('style');
  css.textContent = `.slot .st-help.fb { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 0 10px; margin-top: 4px; font-family: var(--disp); font-weight: 600; font-size: 15px; letter-spacing: 1px; text-transform: uppercase; color: var(--mute); }
  .slot .st-help.fb b { font-weight: 600; white-space: nowrap; } .slot .st-help.fb em { font-style: normal; opacity: .7; } .slot .st-help.fb.on b { color: var(--acc); }
  .slot .st-help.fb span { display: inline-flex; width: 24px; height: 24px; align-items: center; justify-content: center; border-radius: var(--r); background: rgba(255,255,255,.06); border: 1px solid var(--line); font-family: var(--ui); line-height: 1; }
  .slot .st-help.fb span:hover { background: rgba(255,255,255,.16); color: var(--text); }
  #pauseHelp { margin-top: 14px; font-size: 15px; opacity: .8; }
  @media (max-height: 560px) { .slot .st-help.fb { font-size: 12px; padding: 0 6px; } .slot .st-help.fb em { display: none; } .slot .st-help.fb span { width: 20px; height: 20px; } }`;
  document.head.appendChild(css);
  const after = document.getElementById('btnSkill');
  if (after && !document.getElementById('btnPace')) {
    const b = document.createElement('button'); b.className = 'opt hostonly'; b.id = 'btnPace'; b.innerHTML = 'Race pace<b id="optPace"></b>';
    b.onclick = () => { settings.pace = settings.pace === 'relaxed' ? 'normal' : 'relaxed'; buildMenu(); };
    after.after(b);
  }
  const btns = document.querySelector('#pause .bigbtns');
  if (btns && !document.getElementById('pauseHelp')) { const d = document.createElement('div'); d.id = 'pauseHelp'; d.textContent = 'Press Y to change your driving help: Normal, Easy or Autopilot'; btns.after(d); }
}
buildMenu();
window.__easy = { helpFor: i => helpFor(cars[i]), cycleHelp, helpLabel, knockOut: (i, why) => knockOut(cars[i], why), shove: (i, ...a) => shove(cars[i], ...a), explode: (...a) => explode(...a), T: TUNING.easy };
