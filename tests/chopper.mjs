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
  await phone.waitForURL(/chopper=1/, { timeout: 10000 });
  pass('Phone controller offers Chopper and opens the chopper page');
  try {
    await waitFor(host, () => window.__chopper.choppers.length === 1 && window.__chopper.riders().length === 1, null, 40000, 'TV never got a chopper rider');
    await waitFor(phone, () => window.__chopper.view.name, null, 15000, 'phone was never put in a chopper');
    const name = await phone.evaluate(() => window.__chopper.view.name);
    pass(`Rider boards the ${name} chopper, one chopper in the air on the TV`);
  } catch (e) { fail(e.message); throw e; }

  await host.evaluate(() => { const s = window.__shunt.settings; s.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.skill = 1; s.weapons = true; window.__shunt.startMatch(); });
  await waitFor(phone, () => window.__net.client && window.__net.client.live && window.__net.client.snap && window.__net.client.snap.s === 'race', null, 60000, 'phone never saw the race');
  pass('Rider sees the race');
  await phone.evaluate(() => { window.__shunt.settings.gfx = 'low'; });
  // the rider's camera sits in the chopper door, high above the road
  const cam = await phone.evaluate(() => {
    const c = window.__shunt.camera, h = [...window.__net.client.objs.values()].find(o => o.userData.r === 'heli:' + window.__chopper.view.k);
    return h ? { d: c.position.distanceTo(h.position), up: c.position.y } : null;
  });
  if (cam && cam.d < 4) pass(`Camera rides in the door (${cam.d.toFixed(1)} m from the chopper)`); else fail('Camera is not in the chopper: ' + JSON.stringify(cam));
  const hasTouchPad = await phone.evaluate(() => document.body.classList.contains('touchplay'));
  if (!hasTouchPad) pass('No driving buttons on the rider\'s screen'); else fail('Driving buttons show on the rider\'s screen');

  // drag to look around
  const before = await phone.evaluate(() => window.__chopper.view.yaw);
  await phone.mouse.move(300, 180); await phone.mouse.down(); await phone.mouse.move(380, 190, { steps: 5 }); await phone.mouse.up();
  const after = await phone.evaluate(() => window.__chopper.view.yaw);
  if (Math.abs(after - before) > 0.1) pass('Dragging looks around'); else fail(`Drag did not turn the view (${before} → ${after})`);

  // aim straight down at the road and drop
  await phone.evaluate(() => { window.__chopper.view.yaw = 0; window.__chopper.view.pitch = -1.2; window.__chopper.view.idle = 0; });
  await waitFor(phone, () => window.__chopper.view.aim, null, 10000, 'crosshair never found the ground');
  await phone.evaluate(() => { window.__chopper.view.idle = 0; document.getElementById('heli-drop').click(); });
  try {
    await waitFor(host, () => window.__chopper.drops.length === 1, null, 10000, 'TV never showed the bomb target');
    pass('Bomb target appears on the TV');
    await waitFor(phone, () => [...window.__net.client.objs.values()].some(o => o.userData.r === 'tgt'), null, 5000, 'rider never saw the target');
    pass('Rider sees the same target');
    await waitFor(host, () => window.__chopper.drops.length === 0, null, 10000, 'bomb never went off');
    await waitFor(phone, () => /GOT|Missed/.test(document.getElementById('heli-hit').textContent), null, 5000, 'rider was never told hit or miss');
    pass('Bomb goes off and the rider is told: ' + await phone.evaluate(() => document.getElementById('heli-hit').textContent));
    const cool = await phone.evaluate(() => window.__chopper.view.cool > performance.now());
    if (cool) pass('DROP button reloads'); else fail('No cooldown after dropping');
  } catch (e) { fail(e.message); }

  // leaving: the chopper lands when nobody rides it
  await phone.close();
  try { await waitFor(host, () => window.__chopper.choppers.length === 0, null, 60000, 'chopper stayed up after the rider left'); pass('Chopper leaves when its rider goes'); }
  catch (e) { fail(e.message); }

  const all = errors.flat();
  if (all.length) fail('Console errors:\n      ' + all.join('\n      ')); else pass('No console errors');
} catch (e) { console.log('      stopped: ' + e.message); fail(e.message); }
await browser.close(); site.close(); peers.close();
done('Chopper rider test');
