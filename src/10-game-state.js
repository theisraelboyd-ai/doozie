// ---------- Game state ----------
let state = 'menu'; // menu | countdown | race | roundEnd | matchEnd | paused
let prevState = 'race';
let stateT = 0, timeScale = 1, slowT = 0, raceT = 0;
let outOrder = [];
let roundNo = 0;
let lastWinner = null;
const camTarget = new T.Vector3(), camLook = new T.Vector3();
let camDist = 60, camFocus = null;
const CAM_PITCH = 0.98; // radians above horizontal

function activeCars() { return cars.filter(c => c.active); }

function placeCars(atIdx) {
  const act = activeCars();
  act.forEach((c, n) => {
    const row = Math.floor(n / 2), side = n % 2 ? 1 : -1;
    const k = ((atIdx - row * Math.round(7 / SPACING)) % N + N) % N;
    const w = side * 3.6;
    c.idx = k; c.pos.set(P[k].x + NRM[k].x * w, 0, P[k].z + NRM[k].z * w);
    c.h = Math.atan2(TAN[k].x, TAN[k].z);
    c.vel.set(0, 0); c.y = 0; c.vy = 0; settleCar(c); c.alive = true; c.falling = false; c.lost = false; c.off = 0; c.gapT = 0; c.warn = 0; c.spin = 0; c.boostCd = 0;
    c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = true;
    c.mesh.group.rotation.set(0, c.h, 0);
    c.prog = atIdx - row * Math.round(7 / SPACING);
  });
  for (const c of cars) if (!c.active) c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = false;
}

function startMatch() {
  audio();
  if (!netClient) seatWaitingPhones(); // anyone who scanned in mid-match drives in this one, also on Play again (16-phones.js)
  cars.forEach((c, i) => {
    const s = settings.slots[i];
    c.active = s !== 'off'; c.human = s === 'keys' || s === 'pad' || s === 'phone' || s === 'touch' || s === 'net'; c.points = 0; c.alive = false;
  });
  if (netClient) { netSend({ t: 'start' }); return; }
  if (activeCars().length < 2) { flashMsg('Need at least 2 cars', 1.5); return; }
  if (settings.mode === 'teams' && new Set(activeCars().map(teamOf)).size < 2) { flashMsg('Teams needs a car on each side (cars 1 and 4 against cars 2 and 3)', 2.5); return; }
  teamPts = [0, 0];
  cars.forEach((c, i) => setCarType(c, settings.carOf[i]));
  applyGfx(); // new bodies need their headlights set for night tracks
  // pick the track (Random chooses a different one each match)
  const real = TRACKS.filter(t => !t.test), pool = real.length ? real : TRACKS; // Random skips testing tracks while real ones exist
  const want = settings.track === 'random' ? pool[Math.floor(Math.random() * pool.length)].id : settings.track;
  if (!curTrack || curTrack.id !== want || (curTrack.stale && curTrack.stale())) buildTrack(want); // stale: built for other graphics settings (beach detail props)
  roundNo = 0; lastWinner = null; gun.hits = 0; gun.cd = 0;
  document.getElementById('menu').style.display = 'none';
  document.getElementById('hud').style.display = 'flex';
  document.body.classList.add('playing');
  buildHud();
  newRound(0);
  netSendSetup();
}

function newRound(atIdx) {
  roundNo++;
  clearCreature(); resetAmbient();
  outOrder = [];
  placeCars(atIdx);
  resetWeapons();
  modeNewRound(atIdx);
  const lead = activeCars()[0];
  camTarget.copy(lead.pos); camLook.copy(lead.pos); camDist = 40; camFocus = null;
  camYaw = settings.cam === 'classic' ? Math.PI : trackYaw(atIdx + Math.round(20 / SPACING)); camPitch = settings.cam === 'calm' ? 0.95 : 0.85;
  state = 'countdown'; stateT = 3.2; timeScale = 1; raceT = 0;
  bigMsg(`Round ${roundNo}`, 'Get ready…');
}

// Knock-outs: a car that leaves the TV picture pops out straight away (Quentin, 12-16: "no wait,
// they're gone, just a sign on screen"). offGrace only stops a one-frame flicker at the edge counting.
// maxGap (Quentin, 12-17: "be more ruthless... if you drop so far back, you get destroyed"): a car this many
// metres of road behind the leader is out even if the camera could still fit it, so the camera keeps its
// set shots instead of pulling back for stragglers. 0 turns it off. The ring starts flashing at warnAt of it.
// Quentin 12-18: 40 m was far too strict ("the slightest bit ahead and the person behind gets blown up"; AI
// rounds ended in 10-25 s). Now 75 m (about where the old camera dropped stragglers) and you must stay past it
// for gapGrace seconds, with the ring flashing, so a boost can still save you. offGrace 0.15 -> 0.4 likewise.
TUNING.ko = { offGrace: 0.4, slowmo: 0, maxGap: 75, warnAt: 0.7, gapGrace: 1.0 };
TUNING_RANGES.ko = { offGrace: [0, 1.5, 0.05, 'Seconds off screen before out'], slowmo: [0, 1, 0.05, 'Slow-motion after a knock-out (s)'],
  maxGap: [0, 150, 5, 'Metres behind the leader before out (0 = off)'], warnAt: [0.3, 0.95, 0.05, 'Warning starts at this share of it'], gapGrace: [0, 3, 0.1, 'Seconds past it before out'] };

// A car moved by the game (grid, respawn) lands fresh: without this the physics read the jump in
// road height between where it was and where it was put as the road shooting upwards, and launched it.
function settleCar(c) { c.gyTick = null; c.air = false; c.load = 1; c.pitch = 0; c.vy = 0; c.y = 0; carBodyReset(c); }

function knockOut(car, why) {
  if (respawnMode()) { if (state === 'race') respawnCar(car, why); return; }
  if (outOrder.includes(car)) return;
  outOrder.push(car);
  car.alive = false;
  rumble(car, 1, 1, 450);
  const remaining = activeCars().filter(c => c.alive && !c.falling).length;
  if (car.lost) {
    const lc = curTrack.lostColors || [0x2e7d32, 0x8bc34a];
    burst(car.pos.x, 1.5, car.pos.z, lc[0], 26, 9, 9, 1.1); burst(car.pos.x, 2, car.pos.z, lc[1], 14, 6, 10, 0.9);
    koSound(car);
  } else if (car.falling) {
    koSound(car);
    burst(car.pos.x, -0.5, car.pos.z, 0xe3f2fd, 26, 7, 10, 1);
  } else {
    // left behind (or zapped) on the road: pop in a burst and vanish, instead of sitting there frozen
    const y = (car.gy || 0) + (car.y || 0);
    burst(car.pos.x, y + 1, car.pos.z, car.color.hex, 26, 12, 10, 1); burst(car.pos.x, y + 1, car.pos.z, 0xffffff, 14, 8, 8, 0.7);
    car.mesh.group.visible = car.mesh.shadow.visible = car.mesh.ring.visible = false;
    koSound(car);
  }
  if (remaining >= 1 && TUNING.ko.slowmo > 0) { slowT = TUNING.ko.slowmo; }
  toast(`<b style="color:${car.color.css}">${car.color.name}</b> ${why}!`);
  if (settings.mode === 'teams' ? new Set(activeCars().filter(c => c.alive && !c.falling).map(teamOf)).size <= 1 : remaining <= 1) endRound();
}

function endRound(modeRanking) {
  if (state !== 'race') return;
  if (settings.mode === 'teams') return endTeamRound();
  const act = activeCars();
  let winner = modeRanking ? modeRanking[0] : act.find(c => c.alive && !c.falling) || outOrder[outOrder.length - 1];
  const ranking = modeRanking || [winner, ...outOrder.filter(c => c !== winner).reverse()];
  if (respawnMode()) for (const c of act) { c.respawnT = 0; c.ghostT = 0; }
  const n = ranking.length;
  const deltas = new Map();
  ranking.forEach((c, r) => {
    let d = 0;
    if (r === 0) d = 2; else if (r === 1 && n >= 3) d = 1; else if (r === n - 1 && n >= 3) d = -1;
    deltas.set(c, d);
    c.points = Math.max(0, c.points + d);
  });
  lastWinner = winner;
  camFocus = winner;
  state = 'roundEnd'; stateT = 3.2; slowT = 1.0;
  winner.alive = true;
  burst(winner.pos.x, 2, winner.pos.z, 0xffffff, 30, 10, 14, 1.4);
  sfx('round.win');
  const sub = ranking.map(c => {
    const d = deltas.get(c);
    return `<span style="color:${c.color.css}">${c.color.name} ${d > 0 ? '+' + d : d < 0 ? d : '0'}</span>`;
  }).join(' &nbsp; ');
  bigMsg(`<span style="color:${winner.color.css}">${winner.color.name}</span> wins the round!`, sub);
  cheer(1);
  updateHud(true);
}

function endMatch(champ) {
  if (settings.mode === 'teams') return endTeamMatch(champ);
  state = 'matchEnd'; camFocus = champ;
  const order = activeCars().slice().sort((a, b) => b.points - a.points);
  bigMsg(`<span style="color:${champ.color.css}">${champ.color.name}</span> wins the match`,
    '<div class="standings">' + order.map((c, k) => `<div class="sd-row" style="--c:${c.color.css}"><b>${k + 1}</b><span>${c.color.name}</span><i>${c.points}</i></div>`).join('') + '</div>' +
    '<br><small>A picks · START or ENTER plays again · B or M for menu</small><div class="bigbtns"><button data-act="again">Play again</button><button data-act="menu">Menu</button></div>');
  sfx('match.win');
  cheer(1.6);
}
