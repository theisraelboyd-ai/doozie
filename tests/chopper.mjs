// Chopper rider test: a phone scans the QR, picks "Chopper", rides a helicopter over the race,
// aims at the road and drops a bomb that the host telegraphs and then sets off.
// Uses a local PeerServer, so it needs no internet.   node tests/chopper.mjs   (run node build.mjs first)
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer();
const browser = await launch();
const q = `peerhost=127.0.0.1&peerport=${peers.port}`;
const errors = [];
try {
  const hctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const host = await hctx.newPage(); errors.push(watchErrors(host, 'TV'));
  await host.goto(site.url + '?' + q);
  await waitFor(host, () => window.__net && window.__net.room && document.querySelector('.pj-code'), null, 30000, 'TV room never opened');
  await host.evaluate(() => { window.__shunt.settings.gfx = 'low'; });
  const code = await host.evaluate(() => window.__net.room);
  pass(`TV opens room ${code}`);

  // the phone scans the QR (controller page) and taps Chopper
  const pctx = await browser.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true });
  const phone = await pctx.newPage(); errors.push(watchErrors(phone, 'phone'));
  await phone.goto(`${site.url}?join=${code}&${q}`);
  await waitFor(phone, () => document.querySelector('.pc-choice[data-role="chopper"]') && /choose/i.test(document.getElementById('pc-status').textContent), null, 30000, 'controller never connected');
  await phone.click('.pc-choice[data-role="chopper"]');
  const asked = await phone.evaluate(() => document.activeElement && document.activeElement.id === 'pc-name' && /name/i.test(document.getElementById('pc-status').textContent));
  if (asked) pass('Tapping with no name asks for a name first'); else fail('No name prompt');
  await phone.fill('#pc-name', 'Jo');
  await phone.click('.pc-choice[data-role="chopper"]');
  await phone.waitForURL(/chopper=1/, { timeout: 90000, waitUntil: 'commit' });
  pass('Phone controller offers Fly & bomb and opens the chopper page');
  try {
    await waitFor(host, () => window.__chopper.choppers.length === 1 && window.__chopper.riders().length === 1, null, 120000, 'TV never got a chopper rider');
    await waitFor(phone, () => window.__chopper.view.name, null, 15000, 'phone was never put in a chopper');
    const name = await phone.evaluate(() => window.__chopper.view.name);
    pass(`Rider boards the ${name} chopper, one chopper in the air on the TV`);
    const tvName = await host.evaluate(() => window.__chopper.riders()[0].name);
    if (tvName === 'Jo') pass('The TV knows the guest is Jo'); else fail('Guest name on the TV: ' + tvName);
  } catch (e) { fail(e.message); throw e; }

  await host.evaluate(() => { const s = window.__shunt.settings; s.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.skill = 1; s.weapons = true; s.mode = 'laps'; s.target = 99; window.__shunt.startMatch(); }); // laps: nobody is knocked out mid-test
  await waitFor(phone, () => window.__net.client && window.__net.client.live && window.__net.client.snap && window.__net.client.snap.s === 'race', null, 60000, 'phone never saw the race');
  pass('Rider sees the race');
  await phone.tap('#heli-chips');
  await phone.waitForTimeout(500);
  const fs = await phone.evaluate(() => !!document.fullscreenElement);
  if (fs) pass('A tap puts the guest phone in full screen'); else fail('Phone did not go full screen after a tap');
  await phone.evaluate(() => { window.__shunt.settings.gfx = 'low'; });
  // the rider's camera hangs near the car it's chasing (in front of it, looking back)
  await phone.waitForTimeout(2500);
  const camAt = () => phone.evaluate(() => {
    const c = window.__shunt.camera, car = window.__shunt.cars[window.__chopper.view.car];
    if (!car) return null;
    const g = car.mesh.group.position, f = [c.position.x - g.x, c.position.z - g.z];
    return { d: c.position.distanceTo(g), ahead: f[0] * Math.sin(car.h) + f[1] * Math.cos(car.h), up: c.position.y - g.y };
  });
  const cam = await camAt();
  if (cam && cam.d > 8 && cam.d < 70 && cam.ahead > 0) pass(`Camera is in front of the chased car (${cam.d.toFixed(0)} m)`); else fail('Camera is not in front of its car: ' + JSON.stringify(cam));
  await phone.locator('.hl-view[data-v="behind"]').dispatchEvent('pointerdown');
  await phone.waitForTimeout(2500);
  const camB = await camAt();
  if (camB && camB.ahead < 0) pass(`BEHIND view puts the camera behind the car (${camB.d.toFixed(0)} m)`); else fail('Behind view: ' + JSON.stringify(camB));
  await phone.locator('.hl-view[data-v="front"]').dispatchEvent('pointerdown');
  const music = await phone.evaluate(() => window.__shunt.settings.sound);
  if (music === 'sfx') pass('No music on the guest phone'); else fail('Guest phone sound setting: ' + music);
  const hasTouchPad = await phone.evaluate(() => document.body.classList.contains('touchplay'));
  if (!hasTouchPad) pass('No driving buttons on the rider\'s screen'); else fail('Driving buttons show on the rider\'s screen');

  // the chopper chases a car, and Jo's name is on its tag on the TV
  await waitFor(host, () => window.__chopper.choppers[0].car >= 0, null, 10000, 'chopper never picked a car to chase');
  const tag = await host.evaluate(() => window.__chopper.choppers[0].tagSaid);
  if (/JO/.test(tag)) pass(`TV tag over the chopper says "${tag}"`); else fail('Chopper tag: ' + tag);
  await waitFor(phone, () => window.__chopper.view.car >= 0 && document.querySelectorAll('.hl-chip').length >= 2, null, 10000, 'phone never showed the cars to chase');
  pass('Phone shows the cars to chase');
  // the chopper keeps up with its car
  await phone.waitForTimeout(4000);
  const gap = await host.evaluate(() => { const h = window.__chopper.choppers[0], c = window.__shunt.cars[h.car]; return Math.hypot(h.pos.x - c.pos.x, h.pos.z - c.pos.z); });
  if (gap < 70) pass(`Chopper stays close to its car (${gap.toFixed(0)} m)`); else fail(`Chopper fell behind its car (${gap.toFixed(0)} m)`);
  // pick another car to chase
  // (slow software graphics on a test machine: allow plenty of time, and tap again if a tap is missed)
  const other = await host.evaluate(() => { const h = window.__chopper.choppers[0]; const c = window.__shunt.cars.find(c => c.active && c.alive && !c.falling && c.i !== h.car); return c ? c.i : -1; });
  try {
    for (let t = 0; t < 3; t++) {
      await phone.locator(`.hl-chip[data-i="${other}"]`).dispatchEvent('pointerdown');
      try { await waitFor(host, (i) => window.__chopper.choppers[0].car === i, other, 10000, 'chase pick never reached the TV'); break; } catch (e) { if (t === 2) throw e; }
    }
    pass('Tapping a car chip chases that car');
  } catch (e) { fail(e.message); }

  // tap right on the chased car: a bomb aimed where it's going
  await phone.waitForTimeout(1000);
  const spot = await phone.evaluate(() => { const c = window.__shunt.cars[window.__chopper.view.car], v = c.mesh.group.position.clone().project(window.__shunt.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 }; });
  if (spot.on) pass('The chased car is on the phone screen'); else fail('Chased car is off screen: ' + JSON.stringify(spot));
  try {
    for (let t = 0; t < 3; t++) {
      if (t === 0) await phone.evaluate(s => window.__chopper.tap(s.x, s.y), spot);
      else await phone.evaluate(() => { window.__chopper.view.cd.bomb = 0; document.getElementById('heli-pow-bomb').dispatchEvent(new PointerEvent('pointerdown')); }); // the bomb button: drop on the chased car
      try { await waitFor(host, () => window.__chopper.drops.length >= 1, null, 15000, 'TV never showed the bomb target'); break; } catch (e) { if (t === 2) throw e; }
    }
    pass('Bomb target appears on the TV');
    // read the reload straight away: on slow software graphics it can be over before the bomb's checks finish
    try { await waitFor(phone, () => window.__chopper.view.cd.bomb - performance.now() > 1000, null, 10000, 'no cooldown'); pass('Bomb reloads'); }
    catch (e) { fail('No cooldown after dropping'); }
    await waitFor(phone, () => [...window.__net.client.objs.values()].some(o => o.userData.r === 'tgt'), null, 10000, 'rider never saw the target');
    pass('Rider sees the same target');
    await waitFor(host, () => window.__chopper.drops.length === 0, null, 20000, 'bomb never went off');
    await waitFor(phone, () => /GOT|close/.test(document.getElementById('heli-hit').textContent), null, 10000, 'rider was never told hit or miss');
    pass('Bomb goes off and the rider is told: ' + await phone.evaluate(() => document.getElementById('heli-hit').textContent));
    const said = await phone.evaluate(() => document.getElementById('heli-say').textContent);
    if (said) pass('Pilot says: ' + said); else fail('The pilot never spoke');
  } catch (e) { fail(e.message); }

  // 🎁 throw the chased car a weapon, then ⚡ boost it
  try {
    await phone.locator('#heli-pow-gift').dispatchEvent('pointerdown');
    const ci = await phone.evaluate(() => window.__chopper.view.car);
    await host.evaluate(i => { window.__shunt.cars[i].item = null; }, ci);
    await phone.locator('#heli-pow-gift').dispatchEvent('pointerdown'); // pressed again: use it on the chased car
    await waitFor(host, i => !!window.__shunt.cars[i].item, ci, 15000, 'thrown weapon never reached the car');
    pass('Weapon thrown to the car: ' + await host.evaluate(i => window.__shunt.cars[i].item, ci));
    await waitFor(phone, () => window.__chopper.view.gifts >= 1, null, 10000, 'rider never heard the weapon arrived');
    pass('Rider is told the car caught it');
    await phone.locator('#heli-pow-boost').dispatchEvent('pointerdown');
    const sp0 = await host.evaluate(i => Math.hypot(window.__shunt.cars[i].vel.x, window.__shunt.cars[i].vel.y), ci);
    await phone.locator('#heli-pow-boost').dispatchEvent('pointerdown');
    await waitFor(phone, () => window.__chopper.view.boosts >= 1, null, 10000, 'boost never happened');
    const tv = await host.evaluate(() => document.getElementById('heliTv').textContent);
    pass(`Boost works (car was doing ${sp0.toFixed(0)} m/s); TV corner says "${tv.trim()}"`);
  } catch (e) { fail(e.message); }

  // leaving: the chopper lands when nobody rides it
  try {
    await phone.tap('#heli-leave');
    await waitFor(phone, () => document.getElementById('heli-sure').style.display === 'flex', null, 3000, 'Leave? box never opened');
    await phone.tap('#heli-go');
    await phone.waitForURL(/join=/, { timeout: 5000 });
    pass('✕ then Leave goes back to the join page');
  } catch (e) { fail('Leaving: ' + e.message); }
  await phone.close();
  try { await waitFor(host, () => window.__chopper.choppers.length === 0, null, 60000, 'chopper stayed up after the rider left'); pass('Chopper leaves when its rider goes'); }
  catch (e) { fail(e.message); }

  const all = errors.flat();
  if (all.length) fail('Console errors:\n      ' + all.join('\n      ')); else pass('No console errors');
} catch (e) { console.log('      stopped: ' + e.message); fail(e.message); }
await browser.close(); site.close(); peers.close();
done('Chopper rider test');
