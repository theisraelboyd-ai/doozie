// ---------- Creatures (viewer cards) ----------
// One creature on the track at a time. They cause chaos but never knock a car out directly:
// cars bounce off Bigfoot and spin when the Ghost car passes through them.
let creature = null;
let ambientT = 15; // seconds until a creature wanders in by itself
// Creatures that turn up by themselves: Bigfoot lives in the forest; with 'anywhere'
// he and the Ghost car visit every track.
function ambientCreatures(dt) {
  if (settings.creatures === 'off' || state !== 'race' || raceT < 4 || creature) return;
  ambientT -= dt;
  if (ambientT > 0) return;
  ambientT = 30 + Math.random() * 15;
  if (curTrack.theme === 'forest') { if (spawnBigfoot()) toast('Something is moving in the trees… <b>BIGFOOT!</b>'); }
  else if (settings.creatures === 'anywhere') {
    if (Math.random() < 0.5) { if (spawnBigfoot()) toast('<b>BIGFOOT</b> has wandered onto the track!'); }
    else if (spawnGhost()) toast('A <b>Ghost car</b> is coming…');
  }
}
function resetAmbient() { ambientT = 10 + Math.random() * 8; }

function leadCar() { const a = activeCars().filter(c => c.alive && !c.falling); return a.length ? a.reduce((x, y) => (y.prog > x.prog ? y : x)) : null; }
function backCar() { const a = activeCars().filter(c => c.alive && !c.falling); return a.length ? a.reduce((x, y) => (y.prog < x.prog ? y : x)) : null; }
function clearCreature() { if (creature) { scene.remove(creature.g); creature = null; bigfootTick(); } }

// ----- Bigfoot: walks slowly across the road ahead of the leader (his body, walk and head turn: 17-b-bigfoot.js) -----
function spawnBigfoot() {
  if (creature || state !== 'race') return false;
  const lead = leadCar(); if (!lead) return false;
  const B = TUNING.bigfoot, forest = curTrack.theme === 'forest';
  // far enough ahead that he is about in the middle when the leader gets there, on the flattest bit of road nearby
  const ahead = Math.max(70, Math.min(190, lead.vel.length() * B.lead)), from0 = lead.idx + Math.round(ahead / SPACING), kk = i => ((i % N) + N) % N, d = Math.max(1, Math.round(4 / SPACING));
  let idx = from0, best = 1e9;
  for (let i = from0, e = from0 + Math.round(45 / SPACING); i <= e; i++) { const s = Math.abs(P[kk(i + d)].y - P[kk(i - d)].y) + Math.abs(P[kk(i + 2 * d)].y - P[kk(i)].y) + (i - from0) * SPACING * 0.01; if (s < best) { best = s; idx = i; } }
  // in the forest he comes out of the trees and goes back into them; anywhere else he stays by the road
  const side = Math.random() < 0.5 ? -1 : 1, verge = forest ? 4 : 2, off = forest ? 11 : 2;
  const b = makeBigfoot(), from = trackPoint(idx, side * (ROAD_W + verge)), to = trackPoint(idx, -side * (ROAD_W + off));
  b.g.position.copy(from); b.g.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
  netMark(b.g, 'bigfoot'); scene.add(b.g);
  creature = { kind: 'bigfoot', ...b, from, to, idx: kk(idx), t: 0, dur: from.distanceTo(to) / B.speed, R: 0.46 * B.size, hit: new Set() };
  b.walk.onStep = foot => { // a heavy footfall, with a puff of dust
    const h = b.g.rotation.y, x = b.g.position.x + Math.cos(h) * foot * 0.6 + Math.sin(h) * 1.8, z = b.g.position.z - Math.sin(h) * foot * 0.6 + Math.cos(h) * 1.8;
    noise(0.16, 0.26, 150); tone(52, 0.18, 'sine', 0.16, -18); burst(x, b.g.position.y + 0.2, z, 0x9a8468, 4, 2.2, 1.2, 0.5);
  };
  noise(0.9, 0.35, 220); tone(90, 0.9, 'sawtooth', 0.12, -40);
  return true;
}

// ----- Ghost car: a see-through phantom that races through the pack -----
function makeGhostMesh() {
  const m = makeCarMesh(0xffffff);
  const mat = new T.MeshBasicMaterial({ color: 0xc8fff4, transparent: true, opacity: 0.38, depthWrite: false });
  m.group.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; } });
  const hl = m.group.userData.headlight; if (hl) m.group.remove(hl);
  const glow = new T.PointLight(0x9effe5, 60, 18, 2); glow.position.y = 1.5; m.group.add(glow);
  m.group.userData.mat = mat;
  return m.group;
}
function spawnGhost() {
  if (creature || state !== 'race') return false;
  const back = backCar(); if (!back) return false;
  const g = netMark(makeGhostMesh(), 'ghost'), mat = g.userData.mat;
  scene.add(g);
  const m = { group: g };
  const startIdx = back.idx - Math.round(30 / SPACING);
  creature = { kind: 'ghost', g: m.group, mat, prog: startIdx, t: 0, dur: 9, R: 2.6, hit: new Set(), phase: Math.random() * 6 };
  tone(660, 1.2, 'sine', 0.08, -420); setTimeout(() => tone(520, 1.0, 'sine', 0.06, -300), 250);
  return true;
}

function updateCreature(dt) {
  if (!creature) return;
  const c = creature;
  c.t += dt;
  if (c.kind === 'bigfoot') {
    const f = Math.min(1, c.t / c.dur);
    c.g.position.lerpVectors(c.from, c.to, f);
    // up and down with the ground, smoothed: his feet find the exact height themselves
    const gy = (c.walk.k = c.idx, bigfootGround(c.walk, c.g.position.x, c.g.position.z)); if (c.gy == null) c.gy = gy; c.gy += (gy - c.gy) * Math.min(1, dt * 5); c.g.position.y = c.gy;
    // cars bounce off him like a wall
    for (const car of cars) {
      if (!car.active || !car.alive || car.falling) continue;
      const dx = car.pos.x - c.g.position.x, dz = car.pos.z - c.g.position.z, d = Math.hypot(dx, dz), min = c.R + 1.6;
      if (d >= min || d === 0) continue;
      const nx = dx / d, nz = dz / d;
      car.pos.x = c.g.position.x + nx * min; car.pos.z = c.g.position.z + nz * min;
      const vn = car.vel.x * nx + car.vel.y * nz;
      if (vn < 0) { car.vel.x -= nx * vn * 1.7; car.vel.y -= nz * vn * 1.7; }
      if (!c.hit.has(car)) {
        c.hit.add(car); car.spin = 0.3; c.walk.flinch = 1; burst(car.pos.x, c.g.position.y + 1.5, car.pos.z, 0x8d6e58, 14, 7, 6, 0.6);
        noise(0.25, 0.35, 300); rumble(car, 0.9, 0.9, 300);
        toast(`<b style="color:${car.color.css}">${car.color.name}</b> bounced off Bigfoot!`);
      }
    }
    if (f >= 1) clearCreature();
  } else if (c.kind === 'ghost') {
    c.prog += (52 * dt) / SPACING;
    const i = Math.floor(c.prog), lat = Math.sin(c.t * 1.7 + c.phase) * 4.5;
    const p = trackPoint(i, lat, 0.25 + Math.sin(c.t * 3) * 0.25), q = trackPoint(i + 4, lat);
    c.g.position.copy(p); c.g.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    c.mat.opacity = 0.28 + Math.sin(c.t * 8) * 0.1;
    if (Math.random() < 0.5) burst(p.x, 0.8, p.z, 0xb2fff0, 1, 1, 1, 0.5);
    for (const car of cars) {
      if (!car.active || !car.alive || car.falling || c.hit.has(car)) continue;
      if (Math.hypot(car.pos.x - p.x, car.pos.z - p.z) < c.R + 1.4) {
        c.hit.add(car); car.spin = 0.55; car.vel.multiplyScalar(0.6);
        burst(car.pos.x, 1.2, car.pos.z, 0xb2fff0, 16, 6, 5, 0.7);
        tone(880, 0.4, 'sine', 0.07, -500); rumble(car, 0.5, 1, 350);
        toast(`<b style="color:${car.color.css}">${car.color.name}</b> was spooked by the Ghost car!`);
      }
    }
    const lead = leadCar();
    const ahead = lead ? (((Math.floor(c.prog) - lead.idx) % N) + N) % N : 0;
    if (c.t > c.dur || (c.t > 3 && ahead > 70 / SPACING && ahead < N / 2)) clearCreature();
  }
}
window.__creature = { spawnBigfoot, spawnGhost, get current() { return creature && creature.kind; }, get obj() { return creature; }, clear: clearCreature };
