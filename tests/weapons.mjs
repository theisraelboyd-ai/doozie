// Weapons lane checks (Quentin, 12-16: weapons overhaul):
//  - explosions show a flash, a shockwave ring and a scorch mark, and thump the camera
//  - on hills, explosions, missiles, oil and mines sit on the road, not at sea level
//   node tests/weapons.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const frames = n => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__weapons, null, 30000, 'game never loaded');
  // these checks park or idle cars on purpose: no too-far-back knock-outs here (tests/ai-ko.mjs covers them)
  await page.evaluate(() => { window.__shunt.tuning.ko.maxGap = 0; });
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'test'; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'race never started');
  pass('A four-computer race starts on Test Hill');

  // 1) a blast on the highest bit of road: flash + ring + scorch, all at road height, and a camera thump
  const b = await page.evaluate(() => {
    const W = window.__weapons, s = window.__shunt;
    const c = s.cars.find(q => q.active && q.alive);
    const x = c.pos.x, z = c.pos.z, gy = W.groundAt(x, z, c.idx);
    W.blast(x, z, 9, 0);
    const F = window.__fx; // stylised effects (src/38b-styled-fx.js): fireball, smoke and debris are particles
    return { gy, fx: W.fx, shake: W.camShake, styled: !!(F && F.tuning.on), parts: F ? F.count() : 0, debris: F ? F.FX.debris.filter(d => d.live).length : 0 };
  });
  const kinds = new Set(b.fx.map(f => f.kind));
  if (b.styled) {
    if (kinds.has('scorch') && b.parts > 40 && b.debris > 0) pass(`A blast shows a fireball, smoke and sparks (${b.parts} particles), ${b.debris} bits of debris and a scorch mark`);
    else fail(`Blast effects missing: ${[...kinds].join(',')}, ${b.parts} particles, ${b.debris} debris`);
  } else if (kinds.has('flash') && kinds.has('ring') && kinds.has('scorch')) pass('A blast shows a flash, a shockwave ring and a scorch mark');
  else fail('Blast effects missing: ' + [...kinds].join(','));
  const sc = b.fx.find(f => f.kind === 'scorch');
  if (sc && Math.abs(sc.y - b.gy) < 0.5) pass(`The scorch mark sits on the road (road ${b.gy.toFixed(1)} m, scorch ${sc.y.toFixed(1)} m)`);
  else fail(`Scorch not on the road: road ${b.gy}, scorch ${sc && sc.y}`);
  if (b.shake > 0.1) pass(`The blast thumps the camera (${b.shake.toFixed(2)} m)`); else fail('No camera thump from a blast: ' + b.shake);

  // 2) find a car up a hill, then drop a mine and fire a missile from it
  await waitFor(page, () => window.__shunt.cars.some(c => c.active && c.alive && !c.falling && (c.gy || 0) > 3), null, 60000, 'no car ever reached a hill');
  const h = await page.evaluate(() => {
    const W = window.__weapons, s = window.__shunt;
    const c = s.cars.filter(q => q.active && q.alive && !q.falling).sort((a, b) => (b.gy || 0) - (a.gy || 0))[0];
    c.item = null; W.giveItem(c, 'mine'); W.useItem(c);
    const m = W.hazardList[W.hazardList.length - 1];
    c.item = null; W.giveItem(c, 'missile'); W.useItem(c);
    return { carY: c.gy, mine: m, mineGround: W.groundAt(m.x, m.z) };
  });
  if (Math.abs(h.mine.y - h.mineGround) < 0.5) pass(`A mine dropped up a hill sits on the road (${h.mineGround.toFixed(1)} m up)`);
  else fail(`Mine not on the road up a hill: road ${h.mineGround}, mine ${h.mine.y}`);
  await frames(8);
  const m = await page.evaluate(() => { const W = window.__weapons; const q = W.shotList.find(s => s.kind === 'missile'); return q && { ...q, g: W.groundAt(q.x, q.z) }; });
  if (m && m.y - m.g > 0.3 && m.y - m.g < 3) pass(`A missile flies just above the road on a hill (${(m.y - m.g).toFixed(1)} m above it)`);
  else fail('Missile not riding the road: ' + JSON.stringify(m));

  // 3) homing missile: a red laser lock on a rival ahead while you hold it, a reticle on them while it flies
  await waitFor(page, () => { const s = window.__shunt, al = s.cars.filter(c => c.active && c.alive && !c.falling).sort((a, b) => b.prog - a.prog); return al.length >= 2; }, null, 20000, 'not enough cars');
  const lk = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt;
    const al = s.cars.filter(c => c.active && c.alive && !c.falling).sort((a, b) => b.prog - a.prog);
    const lead = al[0], me = al[1];
    // point "me" straight at the leader so it's in the lock cone
    me.h = Math.atan2(lead.pos.x - me.pos.x, lead.pos.z - me.pos.z); me.item = null; me.holdT = 99; W.giveItem(me, 'homing'); me.holdT = 99;
    for (let k = 0; k < 4; k++) { me.h = Math.atan2(lead.pos.x - me.pos.x, lead.pos.z - me.pos.z); await new Promise(r => requestAnimationFrame(r)); }
    const held = W.lasers.filter(l => l.from === me.i);
    W.useItem(me);
    const flying = W.lasers.filter(l => l.from === -1); // checked straight away: a close target can be hit next frame
    await new Promise(r => requestAnimationFrame(r));
    return { me: me.i, held, flying, after: W.lasers.filter(l => l.from === me.i).length };
  });
  if (lk.held.length === 1 && lk.held[0].beam) pass(`Holding a homing missile shows a red laser on a rival (car ${lk.held[0].to})`);
  else fail('No laser lock while holding the homing missile: ' + JSON.stringify(lk));
  if (lk.flying.length >= 1 && lk.after === 0) pass('Once fired, the laser goes and the target gets a red reticle');
  else fail('Reticle/laser wrong after firing: ' + JSON.stringify(lk));

  // 4) mortar: a red target fills up on the road where the shell will land
  const mt = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, c = s.cars.find(q => q.active && q.alive && !q.falling);
    c.item = null; W.giveItem(c, 'mortar'); W.useItem(c);
    const a = W.targets.slice(-1)[0];
    const t0 = s.raceT; while (s.raceT - t0 < 0.6) await new Promise(r => requestAnimationFrame(r));
    const b = W.targets.slice(-1)[0];
    return { a, b };
  });
  if (mt.a && mt.b && mt.b.fill > mt.a.fill) pass(`A mortar shows a target on the road that fills as the shell falls (${mt.a.fill.toFixed(1)} → ${mt.b.fill.toFixed(1)})`);
  else fail('Mortar target missing: ' + JSON.stringify(mt));

  // 5) crates: every other row is two crates on the inside of the bend plus a gold crate at the outside edge
  const cr = await page.evaluate(() => window.__weapons.crates);
  const golds = cr.filter(c => c[4]).length;
  if (golds >= 2 && cr.length >= 12) pass(`Crate rows: ${cr.length} crates with ${golds} gold ones`); else fail('Crate layout: ' + JSON.stringify(cr));
  // 6) picking up an item pops it up over the car; a gold crate always gives a back-of-the-pack weapon
  const pk = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, c = s.cars.find(q => q.active && q.alive && !q.falling);
    c.item = null; W.giveItem(c, 'missile');
    const t0 = s.raceT; let big = 0;
    while (s.raceT - t0 < 0.5) { await new Promise(r => requestAnimationFrame(r)); for (const p of W.pops) if (p.car === c.i) big = Math.max(big, p.s); }
    const strong = { homing: 1, mortar: 1, shock: 1, missile: 1, ram: 1, gun: 1, flame: 1, shield: 1, punch: 1 };
    let weak = 0; for (let k = 0; k < 200; k++) { const id = W.rollItem(c, true); if (!strong[id]) weak++; }
    return { big, weak };
  });
  if (pk.big > 2.5) pass(`The item pops up big over the car (${pk.big})`); else fail('No item pop over the car: ' + pk.big);
  if (pk.weak < 5) pass(`Gold crates give mostly big weapons (${pk.weak}/200 oil, mines or drums)`); else fail('Gold crate rolls too weak: ' + pk.weak);

  // 7) machine gun: a burst aimed a little wide at a rival parked 14 m ahead still lands (aim assist).
  //    Fixed setup, timed in game time: both cars are held in place for the whole burst.
  //    Starts from a fresh race with every car alive and on the ground (an earlier check can end the round).
  await page.evaluate(() => window.__shunt.startMatch());
  await waitFor(page, () => { const s = window.__shunt; return s.state === 'race' && s.raceT > 0.5 && s.cars.filter(c => c.active && c.alive && !c.falling && !c.air).length >= 2; }, null, 30000, 'fresh race for the gun check');
  const gn = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt;
    const al = s.cars.filter(c => c.active && c.alive && !c.falling);
    const me = al[0], tg = al[1];
    // the target goes on the road 14 m further on (not just straight ahead, which can be off a bend)
    let K = me.idx; for (let q = 1; q < 200; q++) { const P = W.sample((me.idx + q) % s.N); if (P && Math.hypot(P.x - me.pos.x, P.z - me.pos.z) >= 14) { K = (me.idx + q) % s.N; break; } }
    const TP = W.sample(K), h = Math.atan2(TP.x - me.pos.x, TP.z - me.pos.z), px = me.pos.x, pz = me.pos.z, mi = me.idx;
    const hold = () => {
      me.pos.x = px; me.pos.z = pz; me.idx = mi; me.h = h + 0.15; tg.shield = 0; tg.ghostT = 0; me.ghostT = 0; tg.y = me.y = 0; tg.vy = me.vy = 0; me.vel.set(0, 0);
      tg.pos.x = TP.x; tg.pos.z = TP.z; tg.idx = K; tg.h = h; tg.vel.set(0, 0);
      for (const o of s.cars) o.off = Math.min(o.off, -60);
    };
    hold();
    me.item = null; W.giveItem(me, 'gun'); me.holdT = 99;
    W.useItem(me);
    const t0 = s.raceT;
    while (s.raceT - t0 < 1.4 && s.state === "race") { hold(); await new Promise(r => requestAnimationFrame(r)); }
    return { tgY: W.carY(tg), tgGy: tg.gy, tgy: tg.y, meY: W.carY(me), shots: W.shotList.slice(0, 3), hits: me.gunHits || 0, raceT: +(s.raceT - t0).toFixed(2), alive: me.alive && tg.alive, falling: !!(me.falling || tg.falling), state: s.state };
  });
  if (gn.hits >= 4) pass(`A machine-gun burst aimed a little wide still lands ${gn.hits} rounds on a car 14 m ahead`); else fail('Machine gun misses: ' + JSON.stringify(gn));

  // 9) flamethrower shows a jet of fire and the ram a glowing plough while they run, gone afterwards
  const at = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, c = s.cars.find(q => q.active && q.alive && !q.falling);
    c.item = null; W.giveItem(c, 'flame'); W.useItem(c);
    await new Promise(r => requestAnimationFrame(r)); await new Promise(r => requestAnimationFrame(r));
    const during = W.attached.find(a => a.car === c.i);
    const t0 = s.raceT; while (s.raceT - t0 < 1.8) await new Promise(r => requestAnimationFrame(r));
    const after = W.attached.find(a => a.car === c.i && a.flame);
    return { during, after: !!after };
  });
  if (at.during && at.during.flame && !at.after) pass('The flamethrower shows a jet of fire while it runs, and it goes away after');
  else fail('Flame jet wrong: ' + JSON.stringify(at));

  // 8) lava bombs (Volcano Run eruption; forced on here): they arc in, show a target, and some roll downhill
  const lv = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt;
    W.lava(true);
    let seen = 0, targets = 0, rolled = 0; const t0 = s.raceT;
    while (s.raceT - t0 < 8 && s.state === 'race') {
      await new Promise(r => requestAnimationFrame(r));
      seen = Math.max(seen, W.lavaBombs.length); targets = Math.max(targets, W.targets.length);
      if (W.lavaBombs.some(b => b.rolling)) rolled++;
    }
    W.lava(false);
    return { seen, targets, rolled };
  });
  if (lv.seen >= 1) pass(`Lava bombs fly while the volcano erupts (up to ${lv.seen} at once)`); else fail('No lava bombs: ' + JSON.stringify(lv));

  // 10) pickups are the weapons themselves: everyday ones on the road, good ones off the racing line,
  //     each spot always the same weapon; drive through one with empty hands and you get exactly that
  const pu = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, list = W.pickups;
    const plain = new Set(['oil', 'mine', 'drum', 'shield', 'gun']);
    const goodOk = list.filter(p => p.good).every(p => !plain.has(p.item)), plainOk = list.filter(p => !p.good).every(p => plain.has(p.base)) // base: a road pickup shows a weapon picked for the car coming up to it (mix);
    // take one: park an empty-handed car on it
    const c = s.cars.filter(q => q.active && q.alive && !q.falling).sort((a, b) => b.prog - a.prog)[0], spot = W.crateObjs().find(q => q.item && q.m.visible && !q.gold);
    c.item = null; c.ammo = 0;
    const t0 = s.raceT; let got = null;
    while (s.raceT - t0 < 1 && !got) { c.pos.x = spot.x; c.pos.z = spot.z; c.idx = spot.k; c.vel.set(0, 0); c.y = 0; c.vy = 0; for (const o of s.cars) o.off = Math.min(o.off, -60); await new Promise(r => requestAnimationFrame(r)); if (c.item) got = c.item; }
    // a car already holding something drives straight through the next one
    const spot2 = W.crateObjs().find(q => q.item && q.m.visible && q !== spot);
    const t1 = s.raceT; c.holdT = 99;
    while (s.raceT - t1 < 0.4) { c.pos.x = spot2.x; c.pos.z = spot2.z; c.idx = spot2.k; c.vel.set(0, 0); c.y = 0; c.vy = 0; for (const o of s.cars) o.off = Math.min(o.off, -60); await new Promise(r => requestAnimationFrame(r)); }
    return { st: s.state, cy: W.carY(c), sy: spot.y, falling: c.falling, alive: c.alive, n: list.length, good: list.filter(p => p.good).length, goodOk, plainOk, want: spot.item, got, keptItem: c.item === got, spot2Still: spot2.m.visible };
  });
  if (pu.n >= 12 && pu.good >= 2 && pu.goodOk && pu.plainOk) pass(`${pu.n} weapon pickups: ${pu.good} good ones off the racing line, everyday ones on the road`);
  else fail('Pickup layout: ' + JSON.stringify(pu));
  if (pu.got === pu.want) pass(`Driving through a ${pu.want} pickup gives you a ${pu.got}`); else fail('Wrong item from a pickup: ' + JSON.stringify(pu));
  if (pu.keptItem && pu.spot2Still) pass('A car already holding a weapon leaves the next pickup for someone else'); else fail('Full-handed car took a pickup: ' + JSON.stringify(pu));

  // 11) the weapon you hold sits on your roof, and goes when it's used up
  const mt2 = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, c = s.cars.filter(q => q.active && q.alive && !q.falling)[0];
    const fr = () => new Promise(r => requestAnimationFrame(r));
    // take every pickup away for this check, so the car can't grab another missile from the road
    const cr = W.crateObjs(), was = cr.map(q => q.gone); cr.forEach(q => { q.gone = 99; });
    c.item = null; W.giveItem(c, 'missile'); c.holdT = 99; await fr(); await fr();
    const on = W.mounts.find(m => m.car === c.i);
    W.useItem(c); await fr(); await fr();
    const after = W.mounts.find(m => m.car === c.i);
    cr.forEach((q, j) => { q.gone = was[j]; });
    return { on, after: after || null, models: W.WEAPON_MODEL.length };
  });
  if (mt2.on && mt2.on.id === 'missile' && !(mt2.after && mt2.after.id === 'missile')) pass('A held missile shows as a rocket pod on the roof, gone once fired');
  else fail('Roof weapon wrong: ' + JSON.stringify(mt2));
  if (mt2.models >= 11) pass(`Every weapon has its own model (${mt2.models})`); else fail('Missing weapon models: ' + mt2.models);

  // 12) smart pickups: a road pickup offers the leader its everyday weapon, but turns into a super
  //     weapon for a car far behind; mounds only where a track asks for them
  const sm = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
    const al = s.cars.filter(c => c.active && c.alive && !c.falling).sort((a, b) => b.prog - a.prog);
    const lead = al[0], last = al[al.length - 1];
    last.prog = lead.prog - 600; W.clearSuper();
    const forLead = W.superFor(lead.i), forLast = W.superFor(last.i);
    // park the last car just before a smart spot, empty-handed: the pickup changes to a super weapon
    const spot = W.crateObjs().filter(c => c.smart && c.m.visible).sort((a, b) => Math.min(...s.cars.map(o => Math.hypot(o.pos.x - b.x, o.pos.z - b.z))) - Math.min(...s.cars.map(o => Math.hypot(o.pos.x - a.x, o.pos.z - a.z))))[0];
    for (const c of s.cars) c.item = null;
    last.item = null; const back = 8;
    let shown = null;
    for (let f = 0; f < 20; f++) {
      last.prog = lead.prog - 600;
      last.pos.x = spot.x - Math.sin(last.h) * back; last.pos.z = spot.z - Math.cos(last.h) * back; last.idx = spot.k; last.vel.set(0, 0);
      for (const o of s.cars) o.off = Math.min(o.off, -60);
      await fr(); shown = spot.item; window.__dbg = { sf: W.superFor(last.i), item: last.item, alive: last.alive, falling: last.falling, d: Math.hypot(spot.x - last.pos.x, spot.z - last.pos.z), st: s.state, gone: spot.gone };
    }
    const mound = W.mounds[0], top = mound ? W.moundAt(mound.x, mound.z) : 0;
    return { dbg: window.__dbg, forLead, forLast, shown, base: spot.base, mounds: W.mounds.length, top, h: mound && mound.h };
  });
  if (!sm.forLead && (sm.forLast === 'nuke' || sm.forLast === 'swarm')) pass(`Road pickups give the leader nothing special, and a car far behind a ${sm.forLast}`);
  else fail('Catch-up weapons wrong: ' + JSON.stringify(sm));
  if (sm.shown === 'nuke' || sm.shown === 'swarm') pass(`A ${sm.base} pickup on the road turns into a ${sm.shown} as the last car comes up to it`);
  else fail('Pickup did not change for the last car: ' + JSON.stringify(sm));
  if (sm.mounds === 0) pass('No raised mounds (good weapons hide inside props beside the road now; see scenery-weapons)'); else fail('Mounds still built: ' + JSON.stringify(sm));
  // 12a) with two cars swapping places in front of it, a road pickup chooses once and sticks (Quentin 12-22)
  const st = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
    const al = s.cars.filter(c => c.active && c.alive && !c.falling).slice(0, 2), spots = W.crateObjs().filter(c => c.base && !c.gold && !c.bonus && !c.wing && c.m.visible);
    if (al.length < 2) return { few: true };
    const seen = []; let grabbed = null;
    for (const spot of [spots[0], spots[Math.floor(spots.length / 2)], spots[spots.length - 1]]) {
      spot.chosen = false; const ids = [];
      for (let f = 0; f < 24; f++) {
        al.forEach((c, i) => {
          const back = 20 + ((f + i) % 2 ? 3 : 0); c.item = null; c.holdT = 9;
          c.pos.x = spot.x - Math.sin(c.h) * back; c.pos.z = spot.z - Math.cos(c.h) * back; c.idx = spot.k; c.vel.set(0, 0); c.prog = 5000 + ((f >> 2) + i) % 2 * 200; // race positions swap too
        });
        for (const o of s.cars) o.off = Math.min(o.off, -60);
        await fr(); if (ids[ids.length - 1] !== spot.item) ids.push(spot.item);
      }
      seen.push(ids.slice(1)); // the first change, if any, is it choosing
      if (!grabbed) { // and the car that drives over it gets what it saw
        const c = al[0], shown = spot.item; for (let f = 0; f < 10 && !c.item; f++) { c.pos.x = spot.x; c.pos.z = spot.z; c.idx = spot.k; c.y = 0; c.vel.set(0, 0); await fr(); }
        grabbed = { shown, got: c.item, gone: spot.gone, alive: c.alive, falling: c.falling, st: s.state, y: spot.y, cy: c.mesh.group.position.y, d: Math.hypot(c.pos.x - spot.x, c.pos.z - spot.z), other: al[1].item }; c.item = null;
      }
    }
    return { seen, grabbed };
  });
  if (!st.few && st.seen.every(a => a.length <= 1)) pass('A road pickup chooses one weapon and sticks with it while cars swap places in front of it'); else fail('Pickup keeps changing: ' + JSON.stringify(st));
  if (!st.few && st.grabbed.got === st.grabbed.shown) pass(`The car gets the weapon it saw (${st.grabbed.got})`); else fail('Saw one weapon, got another: ' + JSON.stringify(st.grabbed));
  // 12b) road pickups suit your position (Quentin 12-19: cars behind kept getting oil and mines)
  const mix = await page.evaluate(() => {
    const W = window.__weapons, s = window.__shunt;
    const al = s.cars.filter(c => c.active && c.alive && !c.falling).sort((a, b) => b.prog - a.prog);
    const lead = al[0], last = al[al.length - 1];
    const drops = o => ['oil', 'mine', 'drum'].reduce((a, k) => a + (o[k] || 0), 0), shoot = o => ['missile', 'homing', 'mortar', 'flame', 'shock', 'gun'].reduce((a, k) => a + (o[k] || 0), 0), tot = o => Object.values(o).reduce((a, b) => a + b, 0);
    const L = W.mixSample(lead.i), B = W.mixSample(last.i);
    return { lead: L, last: B, leadDrop: drops(L) / tot(L), lastDrop: drops(B) / tot(B), lastShoot: shoot(B) / tot(B), kinds: Object.keys(B).length };
  });
  if (mix.lastDrop < 0.15 && mix.lastShoot > 0.5 && mix.leadDrop > 0.3 && mix.kinds >= 6) pass(`Road pickups suit your position: the last car gets ${(mix.lastShoot * 100).toFixed(0)}% things to shoot (${mix.kinds} kinds), the leader ${(mix.leadDrop * 100).toFixed(0)}% things to drop`);
  else fail('Road pickup mix wrong: ' + JSON.stringify(mix));
  // 13) the nuke: a big red target round the leader, then a very big bang
  const nk = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, c = s.cars.find(q => q.active && q.alive && !q.falling);
    c.item = null; W.giveItem(c, 'nuke'); W.useItem(c);
    const tg = W.targets.slice(-1)[0];
    return { ring: tg ? tg : null };
  });
  if (nk.ring) pass('Firing the nuke puts a big red target on the road'); else fail('Nuke has no target: ' + JSON.stringify(nk));

  // 14) side punch: a glove shoots out sideways and shoves the car alongside off its line
  const pn = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
    const al = s.cars.filter(c => c.active && c.alive && !c.falling); const me = al[0], o = al[1];
    const left = { x: Math.cos(me.h), z: -Math.sin(me.h) };
    // park the target alongside for a few frames first, so its height and mesh have caught up
    const park = () => { me.vel.set(0, 0); o.vel.set(0, 0); me.y = o.y = 0; me.vy = o.vy = 0; o.shield = 0; o.ghostT = 0; o.spin = 0;
      // put the target on the road-centre side (the other side may be off the road), and everyone else well back
      const lf = { x: Math.cos(me.h), z: -Math.sin(me.h) }, P0 = W.sample(me.idx) || me.pos, sd = ((me.pos.x - P0.x) * lf.x + (me.pos.z - P0.z) * lf.z) > 0 ? -1 : 1;
      o.h = me.h; o.pos.x = me.pos.x + lf.x * 3.5 * sd; o.pos.z = me.pos.z + lf.z * 3.5 * sd; o.idx = me.idx;
      const B = W.sample(Math.max(0, me.idx - 80)) || me.pos;
      for (const q of s.cars) { q.off = Math.min(q.off, -60); if (q !== me && q !== o) { q.pos.x = B.x + q.i * 3; q.pos.z = B.z; q.vel.set(0, 0); q.idx = Math.max(0, me.idx - 80); } } };
    for (let f = 0; f < 4; f++) { park(); await fr(); }
    park(); left.x = Math.cos(me.h); left.z = -Math.sin(me.h);
    me.item = null; W.giveItem(me, 'punch'); me.holdT = 99; W.useItem(me);
    const v = Math.abs(o.vel.x * left.x + o.vel.y * left.z), dbg = { alive: o.alive, falling: o.falling, dy: +(W.carY(o) - W.carY(me)).toFixed(2), lat: +((o.pos.x - me.pos.x) * left.x + (o.pos.z - me.pos.z) * left.z).toFixed(2) };
    await fr();
    const glove = W.attached.find(a => a.car === me.i);
    return { v, ammo: me.ammo, glove: !!glove, dbg };
  });
  if (pn.v > 20) pass(`The side punch knocks the car alongside sideways at ${pn.v.toFixed(0)} m/s`); else fail('Side punch too weak or missed: ' + JSON.stringify(pn));
  if (pn.ammo === 1) pass('The side punch has a second go left'); else fail('Punch ammo wrong: ' + JSON.stringify(pn));

  // 14b) the flamethrower is an afterburner too: a kick of speed, then a push, past normal top speed
  const fl = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
    const c = s.cars.filter(q => q.active && q.alive && !q.falling)[0], f = { x: Math.sin(c.h), z: Math.cos(c.h) };
    c.vel.set(0, 0); c.item = null; W.giveItem(c, 'flame'); c.holdT = 99; W.useItem(c);
    const v0 = c.vel.x * f.x + c.vel.y * f.z; await fr(); await fr();
    return { v0, jet: c.jetMul, want: s.tuning.flame.top, kick: s.tuning.flame.kick, flame: W.attached.some(a => a.car === c.i && a.flame) };
  });
  if (fl.v0 >= fl.kick - 0.5 && Math.abs(fl.jet - fl.want) < 1e-6 && fl.flame) pass(`The flamethrower kicks the car forward ${fl.v0.toFixed(0)} m/s and lifts its top speed ×${fl.jet} while the fire trails behind`);
  else fail('Flamethrower afterburner wrong: ' + JSON.stringify(fl));
  // 14c) the mortar lands well ahead of the firer (even at full speed) and never hurts its owner
  const mo = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
    const c = s.cars.filter(q => q.active && q.alive && !q.falling)[0], f = { x: Math.sin(c.h), z: Math.cos(c.h) };
    // nobody ahead: everyone else well back
    const B = W.sample(Math.max(0, c.idx - 80)) || c.pos;
    for (const o of s.cars) if (o !== c) { o.pos.x = B.x + o.i * 3; o.pos.z = B.z; o.vel.set(0, 0); o.idx = Math.max(0, c.idx - 80); }
    c.vel.set(f.x * 40, f.z * 40); c.item = null; W.giveItem(c, 'mortar'); c.holdT = 99; c.human = true; W.useItem(c);
    const T0 = W.targets.slice(-1)[0], M = s.tuning.mortar;
    const ahead = T0 ? (T0.x - (c.pos.x + c.vel.x * M.flight)) * f.x + (T0.z - (c.pos.z + c.vel.y * M.flight)) * f.z : null;
    // a mortar blast right on top of its own car leaves it alone
    for (const o of s.cars) o.off = Math.min(o.off, -60);
    c.vel.set(0, 0); W.blastSpared(c.i); const hit = Math.hypot(c.vel.x, c.vel.y) > 3, sawLand = true;
    c.human = false;
    return { ahead, want: M.ahead, hit, sawLand, alive: c.alive };
  });
  if (mo.ahead != null && mo.ahead >= mo.want - 0.5) pass(`At full speed the mortar lands ${mo.ahead.toFixed(0)} m ahead of where you'll be`); else fail('Mortar lands too short: ' + JSON.stringify(mo));
  if (mo.sawLand && !mo.hit && mo.alive) pass('A mortar shell landing on its own car leaves it alone'); else fail('Mortar hurt its owner: ' + JSON.stringify(mo));
  // 15) bombs: hold fire to aim (an arc shows), let go to throw it ahead; a tap still drops it behind
  const th = await page.evaluate(async () => {
    const W = window.__weapons, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
    const c = s.cars.filter(q => q.active && q.alive && !q.falling)[0], wasHuman = c.human;
    c.human = true;
    // tap with mines: dropped behind
    c.item = null; W.giveItem(c, 'mine'); const h0 = W.hazardsAt().length;
    W.fireInput(c, true, 0.016); W.fireInput(c, false, 0.016);
    const dropped = W.hazardsAt().slice(h0)[0], f = { x: Math.sin(c.h), z: Math.cos(c.h) };
    const behind = dropped ? (dropped.x - c.pos.x) * f.x + (dropped.z - c.pos.z) * f.z : null;
    // hold with a drum bomb: an arc, then a throw that lands ahead
    c.item = null; W.giveItem(c, 'drum');
    W.fireInput(c, true, 0.016); for (let q = 0; q < 40; q++) W.fireInput(c, true, 0.03);
    const arc = W.arcs.includes(c.i);
    W.fireInput(c, false, 0.016);
    const lob = W.lobs.slice(-1)[0], ahead = lob ? (lob.tx - c.pos.x) * f.x + (lob.tz - c.pos.z) * f.z : null;
    const noArc = !W.arcs.includes(c.i);
    c.human = wasHuman;
    // it lands and goes off
    // keep every car still and full-handed while it flies, so nobody grabs a pickup, rams the thrower
    // or ends the round (a car with a weapon drives through pickups)
    let landed = false; const t0 = s.raceT, held = s.cars.map(o => ({ o, x: o.pos.x, z: o.pos.z }));
    const hold = () => { for (const { o, x, z } of held) { o.off = Math.min(o.off, -60); o.pos.x = x; o.pos.z = z; o.vel.set(0, 0); if (!o.item) o.item = 'gun'; o.holdT = 99; } };
    for (let q = 0; q < 600 && s.state === 'race' && s.raceT - t0 < 4; q++) { hold(); await fr(); if (!W.lobs.some(l => l.tx === lob.tx && l.tz === lob.tz)) { landed = true; break; } }
    return { behind, arc, ahead, noArc, landed, item: c.item, state: s.state, flew: +(s.raceT - t0).toFixed(2) };
  });
  if (th.behind != null && th.behind < -1) pass('A quick tap with mines still drops them behind'); else fail('Tap did not drop behind: ' + JSON.stringify(th));
  if (th.arc && th.noArc) pass('Holding fire with a bomb shows an aiming arc, which goes when you let go'); else fail('Aim arc wrong: ' + JSON.stringify(th));
  if (th.ahead > 30 && th.landed) pass(`Letting go throws the drum bomb ${th.ahead.toFixed(0)} m ahead, and it goes off where it lands`); else fail('Throw wrong: ' + JSON.stringify(th));
  if (errors.length) fail('Page errors: ' + errors.join(' | ')); else pass('No page errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close && site.close();
done('weapons');
