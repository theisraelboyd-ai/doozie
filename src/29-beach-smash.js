// ---------- Tsunami Beach: spectators smash the scenery ----------
// The people who aren't driving get to wreck the set: the mouse gunner on the TV (src/12) and the
// chopper riders on their phones (src/26). Their bombs and rockets break three things:
//   beach huts  the loose huts in hut alley smash to planks and leave a weapon crate (sometimes gold)
//               by the road. A smashed hut is rebuilt hutBack seconds later
//   boat ramp   the stranded boat on the seabed shortcut. Blown up, there's nothing to jump the river
//               with, and anyone who drives into the river falls in. Rebuilt rampBack s later, and with every wave
//   lighthouse  two hits: the first cracks it, the second topples it across the road at the Lighthouse
//               corner. It lies there for the rest of the wave cycle as a hump to jump over. It only
//               reaches part way across, so there's always a clear lane on the inside
// Fair play: everything you can break shows a 💥 marker while a spectator is around, and car weapons
// never break scenery (this is the spectators' toy). The host runs it; online viewers and chopper riders
// get the state through the snapshot events ('smash').
TUNING.smash = {
  hutBack: 30,     // seconds until a smashed hut is rebuilt
  rampBack: 40,    // seconds until the blown-up boat ramp is back (each new wave rebuilds it too)
  lhHits: 2,       // hits it takes to topple the lighthouse
  humpH: 1.8,      // how high the fallen lighthouse stands off the road, metres (it's a jump)
  humpW: 4.5,      // half its width as a hump, metres
  goldChance: 0.35, // chance a smashed hut has a gold crate inside
};
TUNING_RANGES.smash = {
  hutBack: [5, 120, 1, 'Smash: hut rebuilt after (s)'], rampBack: [5, 120, 1, 'Smash: boat ramp rebuilt after (s)'],
  lhHits: [1, 5, 1, 'Smash: hits to topple the lighthouse'], humpH: [0.5, 3, 0.1, 'Smash: fallen lighthouse height'],
  humpW: [2, 8, 0.25, 'Smash: fallen lighthouse width'], goldChance: [0, 1, 0.05, 'Smash: gold crate chance in a hut'],
};
const smash = {
  on: false, huts: [], ramp: { down: false, t: 0 }, rampSave: null, rubble: null,
  lh: { st: 0, hits: 0, t: 0, last: 0 }, // st: 0 standing, 1 cracked, 2 falling, 3 down
  chunks: [], marks: [], aimT: null, inDrops: false, syncT: 0, sent: '', dir: { x: 0, z: 1 }, len: 22.4,
};
const LH_FALL = 1.4, Y_UP = new T.Vector3(0, 1, 0), smQ = { up: new T.Quaternion(), crack: new T.Quaternion(), down: new T.Quaternion() };

// ----- markers: a pulsing 💥 over everything a spectator can break -----
let smashMarkTex = null;
function smashMarkMat() {
  if (!smashMarkTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    c.lineWidth = 12; c.strokeStyle = '#ffd600'; c.setLineDash([14, 10]); c.beginPath(); c.arc(64, 64, 54, 0, 6.29); c.stroke();
    c.setLineDash([]); c.lineWidth = 4; c.strokeStyle = '#000'; c.beginPath(); c.arc(64, 64, 46, 0, 6.29); c.stroke();
    c.font = '64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('💥', 64, 68);
    smashMarkTex = new T.CanvasTexture(cv); smashMarkTex.colorSpace = T.SRGBColorSpace;
  }
  return new T.SpriteMaterial({ map: smashMarkTex, transparent: true, depthWrite: false, fog: false });
}
function smashMark() { const s = new T.Sprite(smashMarkMat()); s.userData.dynamic = true; s.visible = false; s.renderOrder = 5; trackGroup.add(s); return s; }

// ----- the things you can break, and where -----
function smashRampMid() { const r = smash.rampSave; return r ? { x: r.x + r.dx * RAMP_LEN / 2, y: BEACH.groundH(r.x, r.z) + RAMP_H / 2, z: r.z + r.dz * RAMP_LEN / 2 } : null; }
function smashTargets() {
  const out = [];
  smash.huts.forEach((s, n) => { const h = BEACH.looseHuts[n]; if (!s.down && h && !s.wreck) out.push({ kind: 'hut', n, x: h.g.position.x, y: h.g.position.y, z: h.g.position.z, r: 2.6, aimY: 2 }); });
  const rm = smashRampMid(); if (rm && !smash.ramp.down) out.push({ kind: 'ramp', x: rm.x, y: rm.y, z: rm.z, r: 5.5, aimY: 0 });
  const L = BEACH.lighthouse; if (L && smash.lh.st < 2) out.push({ kind: 'lh', x: L.x, y: L.y, z: L.z, r: 5, aimY: 10, aimR: 7 });
  return out;
}

// set up again for a new match or a new wave (called after the wave's own reset)
function smashReset() {
  smash.on = !!(curTrack && curTrack.theme === 'beach' && typeof BEACH !== 'undefined' && BEACH.looseHuts && BEACH.lighthouse);
  for (const c of smash.chunks) if (c.m.parent) c.m.parent.remove(c.m);
  smash.chunks = [];
  if (!smash.on) return;
  smash.huts = BEACH.looseHuts.map(h => { h.g.visible = true; h.g.scale.setScalar(1); return { down: false, t: 0, wreck: false }; });
  // the boat ramp
  if (tsu.ramp) smash.rampSave = tsu.ramp; else tsu.ramp = smash.rampSave;
  smashRampUp();
  // the lighthouse stands again
  smashLhUp();
  // markers (rebuilt if the track was)
  if (!smash.marks.length || !smash.marks[0].parent || smash.marks[0].parent !== trackGroup) smash.marks = [];
  while (smash.marks.length < BEACH.looseHuts.length + 2) smash.marks.push(smashMark());
  stripBonusCrates();
}
function smashRampUp() {
  smash.ramp.down = false; smash.ramp.t = 0;
  if (smash.rampSave) tsu.ramp = smash.rampSave;
  if (tsu.rampMesh) tsu.rampMesh.visible = true;
  if (smash.rubble && smash.rubble.parent) smash.rubble.parent.remove(smash.rubble);
  smash.rubble = null;
}
function smashLhUp() {
  const L = BEACH.lighthouse; if (!L) return;
  smash.lh.st = 0; smash.lh.hits = 0; smash.lh.t = 0;
  L.g.quaternion.identity(); L.g.position.set(L.x, L.y, L.z); L.g.scale.setScalar(1);
  if (BEACH.beam) BEACH.beam.visible = true;
  // it falls towards the road, a little along it, so it lies across the sea-side lanes at an angle
  const k = L.k, nx = P[k].x - L.x, nz = P[k].z - L.z, nl = Math.hypot(nx, nz) || 1, a = 0.3;
  const dx = nx / nl * Math.cos(a) + TAN[k].x * Math.sin(a), dz = nz / nl * Math.cos(a) + TAN[k].z * Math.sin(a), dl = Math.hypot(dx, dz);
  smash.dir = { x: dx / dl, z: dz / dl };
  smQ.down.setFromUnitVectors(Y_UP, new T.Vector3(smash.dir.x, 0, smash.dir.z));
  smQ.crack.setFromUnitVectors(Y_UP, new T.Vector3(smash.dir.x * 0.08, 1, smash.dir.z * 0.08).normalize());
}

// ----- chunks: bits of wreckage that fly and fall (local on every screen) -----
const chunkMats = {};
function smashChunks(x, y, z, colours, n, sp = 9, size = 0.8) {
  for (let i = 0; i < n; i++) {
    const col = colours[i % colours.length], m = new T.Mesh(boxGeo, chunkMats[col] || (chunkMats[col] = new T.MeshStandardMaterial({ color: col, roughness: 0.8 })));
    m.scale.set(size * (0.4 + Math.random()), size * (0.2 + Math.random() * 0.4), size * (0.8 + Math.random() * 1.6));
    m.position.set(x + (Math.random() - 0.5) * 2, y + Math.random() * 2, z + (Math.random() - 0.5) * 2); m.castShadow = true; scene.add(m);
    const a = Math.random() * 6.28, s = sp * (0.4 + Math.random() * 0.6);
    smash.chunks.push({ m, vx: Math.sin(a) * s, vy: 5 + Math.random() * sp, vz: Math.cos(a) * s, rx: (Math.random() - 0.5) * 12, rz: (Math.random() - 0.5) * 12, t: 0 });
  }
}
function chunksTick(dt) {
  for (let i = smash.chunks.length - 1; i >= 0; i--) {
    const c = smash.chunks[i]; c.t += dt; c.vy -= 22 * dt;
    c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt;
    c.m.rotation.x += c.rx * dt; c.m.rotation.z += c.rz * dt;
    const g = groundYAt(c.m.position.x, c.m.position.z, nearestOnTrack(c.m.position.x, c.m.position.z).i);
    if (c.m.position.y < g + 0.15 && c.vy < 0) { c.m.position.y = g + 0.15; c.vy *= -0.3; c.vx *= 0.5; c.vz *= 0.5; c.rx *= 0.4; c.rz *= 0.4; }
    if (c.t > 2.6) { const u = Math.max(0.01, 1 - (c.t - 2.6) / 0.5); c.m.scale.multiplyScalar(u > 0.02 ? 0.9 : 0); }
    if (c.t > 3.1) { scene.remove(c.m); smash.chunks.splice(i, 1); }
  }
}

// ----- breaking things (host) -----
// a spectator's bomb or rocket went off at (x, z), radius R. who: { p: chopper rider's phone, heli: chopper number } or {} for the mouse
function smashAt(x, z, R, who = {}) {
  if (!smash.on || netClient || state !== 'race') return [];
  const hits = [], now = performance.now() / 1000;
  for (const t of smashTargets()) {
    const d = Math.hypot(t.x - x, t.z - z);
    if (d > R * 0.7 + t.r) continue;
    if (t.kind === 'hut') { smashHut(t.n, true); hits.push('a beach hut'); }
    else if (t.kind === 'ramp') { smashRamp(true); hits.push('the boat ramp'); }
    else if (t.kind === 'lh' && now - smash.lh.last > 1) { smash.lh.last = now; smash.lh.hits++; hits.push(smashLhHit(true)); }
  }
  if (hits.length) {
    const by = who.car && who.car.color ? `<b style="color:${who.car.color.css}">${who.car.color.name}</b>` : who.heli != null && typeof HELI_NAMES !== 'undefined' ? `🚁 <b>${HELI_NAMES[who.heli % HELI_NAMES.length]} chopper</b>` : '🖱️ <b>The gunner</b>';
    const uniq = [...new Set(hits)], crate = hits.includes('a beach hut') && settings.weapons;
    toast(`${by} smashed ${uniq.join(' + ')}!${crate ? ' Weapons inside!' : ''}`);
    if (who.p) phoneSend(who.p, { t: 'msg', text: `💥 You smashed ${uniq.join(' + ')}!` });
    smashSend();
  }
  return hits;
}
function smashHut(n, host) {
  const h = BEACH.looseHuts[n], s = smash.huts[n]; if (!h || !s || s.down) return;
  s.down = true; s.t = TUNING.smash.hutBack; h.g.visible = false;
  const p = h.g.position; let col = h.g.userData.col || 0; h.g.traverse(o => { if (!col && o.isMesh && o.material && o.material.color) col = o.material.color.getHex(); }); col = col || 0xff8fb1; // (huts are a group in a group since 12-19)
  smashChunks(p.x, p.y + 1, p.z, [col, 0xffffff, 0xf5f0e8, 0x6d4c41], 14, 10, 0.9);
  if (!host) return;
  burst(p.x, p.y + 2, p.z, col, 18, 9, 9, 0.8); burst(p.x, p.y + 2, p.z, 0xd7b98a, 10, 6, 6, 1.1);
  noise(0.35, 0.35, 1900); tone(180, 0.25, 'square', 0.06, -120);
  // a hut the wave threw onto the road was debris to barge through: now it's gone
  const d = tsu.debris.find(o => o.g === h.g);
  if (d) { d.x = d.z = 1e5; d.vx = d.vz = 0; s.wreck = true; }
  // weapons inside: a crate by the road where the hut stood (sometimes a gold one)
  if (settings.weapons) {
    const k = nearestOnTrack(p.x, p.z).i, lat = (p.x - P[k].x) * NRM[k].x + (p.z - P[k].z) * NRM[k].z;
    const sl = Math.sign(lat) || 1, c = d ? { x: p.x, z: p.z, y: groundYAt(p.x, p.z, k) } : (() => { const q = trackPoint(k, sl * (ROAD_W - 1.8)); return { x: q.x, z: q.z, y: q.y }; })();
    addBonusCrate(c.x, c.y, c.z, Math.random() < TUNING.smash.goldChance);
  }
}
function addBonusCrate(x, y, z, gold) {
  const m = netMark(new T.Mesh(gold ? goldGeo : crateGeo, gold ? goldMat : crateMat), 'smashcrate:' + (gold ? 1 : 0)); m.castShadow = true;
  const cy = y + (gold ? 1.7 : 1.4); m.position.set(x, cy, z); m.scale.setScalar(0.01); scene.add(m);
  crates.push({ m, x, z, y: cy, gold, gone: 0, grow: 0, ph: Math.random() * 6, bonus: true });
}
function stripBonusCrates() {
  for (let i = crates.length - 1; i >= 0; i--) if (crates[i].bonus) { scene.remove(crates[i].m); crates.splice(i, 1); }
}
function smashRamp(host) {
  if (smash.ramp.down || !smash.rampSave) return;
  smash.ramp.down = true; smash.ramp.t = TUNING.smash.rampBack;
  tsu.ramp = null; if (tsu.rampMesh) tsu.rampMesh.visible = false;
  // what's left: a few planks of hull lying flat on the sand
  const r = smash.rampSave, g = new T.Group(); g.userData.dynamic = true; trackGroup.add(g); smash.rubble = g;
  for (let i = 0; i < 7; i++) {
    const m = new T.Mesh(boxGeo, chunkMats[i % 2 ? 0x2e7d5b : 0x1b4d38] || (chunkMats[i % 2 ? 0x2e7d5b : 0x1b4d38] = new T.MeshStandardMaterial({ color: i % 2 ? 0x2e7d5b : 0x1b4d38, roughness: 0.8 })));
    const s = Math.random() * RAMP_LEN, l = (Math.random() - 0.5) * RAMP_HALF * 2.6, x = r.x + r.dx * s - r.dz * l, z = r.z + r.dz * s + r.dx * l;
    m.position.set(x, BEACH.groundH(x, z) + 0.15, z); m.scale.set(1 + Math.random() * 3, 0.25, 0.6 + Math.random()); m.rotation.y = Math.random() * 6.28; m.castShadow = true; g.add(m);
  }
  const mid = smashRampMid();
  smashChunks(mid.x, mid.y, mid.z, [0x2e7d5b, 0x1b4d38, 0xf5f0e0, 0xff7043], 16, 11, 1);
  if (!host) return;
  burst(mid.x, mid.y + 1, mid.z, 0x2e7d5b, 20, 10, 10, 0.9); burst(mid.x, mid.y + 1, mid.z, 0xffffff, 10, 8, 8, 0.6);
  noise(0.5, 0.4, 900);
  // computer cars that haven't reached the river yet give up on the shortcut
  const c = BEACH.cut;
  for (const car of [...tsu.greedy]) { const s = (car.pos.x - c.a.x) * c.dx + (car.pos.z - c.a.z) * c.dz; if (s < c.riverS - c.riverHalf - 6) tsu.greedy.delete(car); }
}
function smashLhHit(host) {
  const L = BEACH.lighthouse;
  if (smash.lh.hits >= TUNING.smash.lhHits) { smashLhFall(host); return 'the lighthouse'; }
  smash.lh.st = 1; L.g.quaternion.copy(smQ.crack);
  smashChunks(L.x, L.y + 8, L.z, [0xffffff, 0xe53935, 0x9b8b78], 8, 7, 0.7);
  if (host) { burst(L.x, L.y + 8, L.z, 0x9e9e9e, 14, 6, 6, 1.4); noise(0.8, 0.3, 300); tone(70, 0.9, 'sawtooth', 0.08, -20); toast('🗼 The lighthouse is cracking… one more hit!'); }
  return 'a crack in the lighthouse';
}
function smashLhFall(host) {
  smash.lh.st = 2; smash.lh.t = 0;
  if (BEACH.beam) BEACH.beam.visible = false;
  if (host) { noise(1.4, 0.25, 260); tone(90, 1.4, 'sawtooth', 0.07, -50); }
}
// the fallen tower, as a hump across the road: how high it lifts the ground at (x, z) (0 = not on it)
function lhHump(x, z) {
  if (smash.lh.st !== 3) return 0;
  const L = BEACH.lighthouse, d = smash.dir, rx = x - L.x, rz = z - L.z, s = rx * d.x + rz * d.z, u = Math.abs(-rx * d.z + rz * d.x), W = TUNING.smash.humpW;
  if (s < 0 || s > smash.len || u > W) return 0;
  const c = Math.cos(Math.PI / 2 * u / W), tip = Math.min(1, (smash.len - s) / 1.5); // rounded off at the lantern end
  return TUNING.smash.humpH * c * c * tip;
}
function lhTick(dt, host) {
  const L = BEACH.lighthouse, lh = smash.lh; if (!L || lh.st !== 2) return;
  lh.t += dt;
  const u = Math.min(1, lh.t / LH_FALL), e = u * u; // speeds up as it goes over
  L.g.quaternion.slerpQuaternions(smQ.crack, smQ.down, e);
  if (host && Math.random() < dt * 20) burst(L.x, L.y + 1, L.z, 0xbcaaa4, 2, 4, 3, 1); // dust off the foot
  if (u < 1) return;
  // CRASH: it lands flattened, half sunk into the road, a hump you can jump
  lh.st = 3;
  const sq = 0.7, roadY = P[L.k].y; L.g.scale.set(sq, 1, sq); L.g.position.y = roadY + TUNING.smash.humpH - 2.6 * sq;
  const d = smash.dir;
  for (let s = 2; s < smash.len; s += 3) smashChunks(L.x + d.x * s, roadY + 1, L.z + d.z * s, [0xffffff, 0xe53935, 0x9b8b78], 2, 8, 0.8);
  if (!host) return;
  for (let s = 0; s < smash.len; s += 2.5) { burst(L.x + d.x * s, roadY + 1, L.z + d.z * s, 0xd7ccc8, 6, 7, 6, 1.3); }
  wsfx('explode.big', { x: L.x + d.x * 12, z: L.z + d.z * 12 }, 1, () => { noise(1.6, 0.6, 200); tone(40, 1.4, 'sine', 0.3, -15); });
  if (typeof camShake !== 'undefined') camShake = Math.max(camShake, TUNING.weapons.shake * 1.8);
  // anyone underneath is thrown clear (not knocked out)
  for (const c of activeCars()) {
    if (!c.alive || c.falling) continue;
    const rx = c.pos.x - L.x, rz = c.pos.z - L.z, s = rx * d.x + rz * d.z, side = -rx * d.z + rz * d.x;
    if (s < -1 || s > smash.len + 1 || Math.abs(side) > TUNING.smash.humpW + 1.5) continue;
    const sg = side >= 0 ? 1 : -1; shove(c, -d.z * sg, d.x * sg, 16, 8, 0.6);
  }
  toast('🗼 <b>TIMBER!</b> The lighthouse is down across the road. Jump it!');
  for (const c of activeCars()) if (c.human) rumble(c, 0.8, 0.8, 500);
  smashSend();
}

// ----- every frame (host and viewers alike) -----
function smashTick(dt) {
  if (!curTrack || curTrack.theme !== 'beach' || !smash.on) return;
  const host = !netClient;
  chunksTick(dt);
  lhTick(dt, host);
  // markers: only while someone can bomb (a mouse gunner on the TV, or chopper riders)
  const spect = smash.forceMarks || (netClient ? !!netClient.chopper : (settings.gunner && gun.has && state === 'race') || (typeof chopperRiders === 'function' && chopperRiders().length > 0));
  const tg = spect ? smashTargets() : [], pulse = 1 + 0.12 * Math.sin(performance.now() / 160);
  const seaLow = BEACH.water && BEACH.water.position.y < BEACH.seaY - 1.5;
  smash.marks.forEach((m, i) => {
    const t = tg[i]; m.visible = !!t && (t.kind !== 'ramp' || seaLow);
    if (!m.visible) return;
    const h = t.kind === 'lh' ? 25 : t.kind === 'hut' ? 5.2 : 5;
    m.position.set(t.x, t.y + h + Math.sin(performance.now() / 300 + i) * 0.3, t.z); m.scale.setScalar((t.kind === 'lh' ? 5 : 3) * pulse);
  });
  // huts rebuilt after a while pop back up (with a puff)
  smash.huts.forEach((s, n) => {
    const h = BEACH.looseHuts[n]; if (!h) return;
    if (s.pop != null) { s.pop = Math.min(1, s.pop + dt * 3); h.g.scale.setScalar(Math.max(0.01, 1 + Math.sin(s.pop * Math.PI) * 0.25 * (1 - s.pop) - (1 - s.pop) * (1 - s.pop))); if (s.pop >= 1) s.pop = null; }
    if (!host || !s.down || s.wreck) return;
    s.t -= dt; if (s.t > 0 || state !== 'race') return;
    s.down = false; s.pop = 0; h.g.visible = true; burst(h.g.position.x, h.g.position.y + 2, h.g.position.z, 0xffffff, 10, 5, 4, 0.8); smashSend();
  });
  if (!host) return;
  // the boat ramp comes back
  if (smash.ramp.down && state === 'race') { smash.ramp.t -= dt; if (smash.ramp.t <= 0) { smashRampUp(); smashSend(); } }
  // with the ramp gone, drive into the river and you fall in
  if (smash.ramp.down && state === 'race' && tsuSeabedOpen()) for (const c of activeCars()) {
    if (!c.alive || c.falling || !c.tsuSea) continue;
    // in the channel and dropped below the sand around it (flying over it high enough is fine)
    if (BEACH.riverCut(c.pos.x, c.pos.z) > 1.5 && (c.gy || 0) + (c.y || 0) < BEACH.bayFloor - 1.2) {
      c.falling = true; c.vy = -2;
      burst(c.pos.x, (c.gy || 0) + 1, c.pos.z, 0xe1f5fe, 22, 8, 10, 0.9); burst(c.pos.x, (c.gy || 0) + 1, c.pos.z, 0x4fc3f7, 12, 5, 8, 0.8); noise(0.6, 0.35, 1400);
      knockOut(c, 'fell in the river');
    }
  }
  // bonus crates from huts go for good once picked up
  for (let i = crates.length - 1; i >= 0; i--) if (crates[i].bonus && crates[i].gone > 0) { scene.remove(crates[i].m); crates.splice(i, 1); }
  // tell online viewers (on every change, and every second for anyone who just joined)
  smash.syncT -= dt; if (smash.syncT <= 0) { smash.syncT = 1; smashSend(true); }
}
function smashState() { return [smash.huts.map(s => s.down ? 1 : 0).join(''), smash.ramp.down ? 1 : 0, smash.lh.st, smash.lh.hits]; }
function smashSend(quiet) {
  if (netClient || typeof netPlayers !== 'function' || !netPlayers().length) return;
  const st = smashState(), key = JSON.stringify(st);
  if (quiet && key === smash.sent && Math.random() < 0.8) return;
  smash.sent = key; netEvents.push(['smash', st]);
}
// viewers: bring the scenery in line with the host's
function smashSync(huts, ramp, lhSt, lhHits) {
  if (!smash.on) return;
  String(huts || '').split('').forEach((b, n) => {
    const s = smash.huts[n], h = BEACH.looseHuts[n]; if (!s || !h) return;
    if (b === '1' && !s.down) smashHut(n, false);
    else if (b === '0' && s.down) { s.down = false; s.wreck = false; s.pop = 0; h.g.visible = true; }
  });
  if (ramp && !smash.ramp.down) smashRamp(false); else if (!ramp && smash.ramp.down) smashRampUp();
  smash.lh.hits = lhHits | 0;
  if (lhSt === 0 && smash.lh.st !== 0) smashLhUp();
  else if (lhSt === 1 && smash.lh.st === 0) smashLhHit(false);
  else if (lhSt >= 2 && smash.lh.st < 2) smashLhFall(false);
}

// ----- hooks into the shared game, kept here so the other lanes' files stay untouched -----
// every new match / wave: put the beach back together
const smBaseTsuReset = tsunamiReset;
tsunamiReset = function () { smBaseTsuReset(); smashReset(); };
// a hut the wave throws onto the road after it was smashed stays gone
const smBaseWreckApply = wreckApply;
wreckApply = function (layout) {
  smBaseWreckApply(layout);
  for (const d of tsu.debris) { const n = BEACH.looseHuts.findIndex(h => h.g === d.g), s = smash.huts[n]; if (s && s.down) { s.wreck = true; d.x = d.z = 1e5; d.g.visible = false; } }
};
// the scenery tick
const smBaseBeachTick = beachTick;
beachTick = function (dt, t) { smBaseBeachTick(dt, t); smashTick(dt); };
// the fallen lighthouse is a hump in the road
const smBaseGround = tsunamiGround;
tsunamiGround = function (x, z, k) {
  const g = smBaseGround(x, z, k); if (g !== null) return g;
  const h = lhHump(x, z); if (!h) return null;
  const p = P[k], t = TAN[k], along = (x - p.x) * t.x + (z - p.z) * t.z;
  const q = P[(k + (along >= 0 ? 1 : N - 1)) % N], u = Math.min(1, Math.abs(along) / Math.max(1e-6, SPACING));
  return p.y + (q.y - p.y) * u + h;
};
// the mouse gunner's rockets (src/12): count, and aim straight at a thing you can break when the mouse is over it
const smBaseExplode = explode;
explode = function (x, z, byGun = true, y) { smBaseExplode(x, z, byGun, y); if (byGun) smashAt(x, z, BLAST_R, {}); };
const smBaseAim = aimUpdate;
aimUpdate = function () {
  const ok = smBaseAim(); smash.aimT = null;
  if (!smash.on || gun.lock) return ok;
  let best = 1e9;
  for (const t of smashTargets()) {
    if (t.kind === 'ramp' && !(BEACH.water.position.y < BEACH.seaY - 1.5)) continue;
    const sph = new T.Sphere(new T.Vector3(t.x, t.y + t.aimY, t.z), t.aimR || t.r + 1), hit = ray.ray.intersectSphere(sph, rTmp);
    if (hit) { const d = hit.distanceTo(ray.ray.origin); if (d < best) { best = d; smash.aimT = t; } }
  }
  if (smash.aimT) { gun.aim.set(smash.aimT.x, smash.aimT.y + 0.5, smash.aimT.z); return true; }
  return ok;
};
const smBaseUpdateGun = updateGun;
updateGun = function (dt) {
  smBaseUpdateGun(dt);
  if (smash.aimT && cross.visible) { cross.position.set(gun.aim.x, gun.aim.y + 0.3, gun.aim.z); crossMat.color.setHex(0xffab00); }
};
// chopper bombs (src/26): blast() inside the drops tick is a rider's bomb
const smBaseDropsTick = dropsTick;
dropsTick = function (dt) { smash.inDrops = true; try { smBaseDropsTick(dt); } finally { smash.inDrops = false; } };
const smBaseBlast = blast;
blast = function (x, z, R, power, color, y) {
  smBaseBlast(x, z, R, power, color, y);
  if (smash.inDrops) { const d = drops.find(o => o.x === x && o.z === z); smashAt(x, z, R, d ? { p: d.p, heli: d.k } : {}); }
  else if (typeof blastBy !== 'undefined' && blastBy) smashAt(x, z, R, { car: blastBy }); // car weapons break things too (Quentin, 12-18)
};
// a new round: hut crates from last round go
const smBaseResetWeapons = resetWeapons;
resetWeapons = function () { stripBonusCrates(); smBaseResetWeapons(); };
// viewers: the bonus crates are net objects, and the 'smash' event carries the scenery state
const smBaseMakeNetObj = makeNetObj;
makeNetObj = function (r) {
  if (r.startsWith('smashcrate:')) { const gold = r.endsWith(':1'); return new T.Mesh(gold ? goldGeo : crateGeo, gold ? goldMat : crateMat); }
  return smBaseMakeNetObj(r);
};
const smBaseOnSnap = onSnap;
onSnap = function (m) {
  smBaseOnSnap(m);
  for (const [name, a] of (m && m.ev) || []) if (name === 'smash') { try { smashSync(...a); } catch (e) {} }
};
window.__smash = { smash, at: smashAt, targets: smashTargets, hump: lhHump, rocket: (x, z) => explode(x, z, true), ground: (x, z) => groundYAt(x, z, nearestOnTrack(x, z).i), crates: () => crates.filter(c => c.bonus).length }; // for tests
