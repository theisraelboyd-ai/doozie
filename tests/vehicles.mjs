// Funny vehicles (src/43-vehicles.js): lorry, tractor, bicycle, horse and spaceship race, animate,
// and each one's own weapon works
//   node tests/vehicles.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const NEW = ['lorry', 'tractor', 'bike', 'horse', 'ufo'];
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__vehicles && document.querySelectorAll('#slots > *').length >= 4, null, 40000, 'game never loaded');
  const order = await page.evaluate(() => window.__shunt.settings && Object.keys(window.__vehicles.VEH));
  if (order.join() === NEW.join()) pass('Five new vehicles are on the car list'); else fail('Vehicle list: ' + order);
  // a race with four of them
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.settings.carOf = ['lorry', 'tractor', 'bike', 'horse']; s.settings.mode = 'laps'; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race' && window.__shunt.raceT > 3, null, 90000, 'race never got going');
  const rigs = await page.evaluate(() => [0, 1, 2, 3].map(i => window.__vehicles.rig(i)));
  if (rigs.every((r, i) => r && r.type === ['lorry', 'tractor', 'bike', 'horse'][i])) pass('Each vehicle has its moving parts (trailer, legs, pedals)'); else fail('Rigs: ' + JSON.stringify(rigs));
  const moving = await page.evaluate(() => window.__shunt.cars.slice(0, 4).map(c => Math.round(c.prog)));
  if (moving.every(p => p > 10)) pass(`All four drive round (${moving.join(', ')} samples)`); else fail('Stuck: ' + moving);
  // their own weapons
  const used = await page.evaluate(async () => {
    const V = window.__vehicles, s = window.__shunt, fr = n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const out = {};
    V.use(1, 'hay'); await fr(2); out.hay = V.shots.some(q => q.kind === 'bale');
    V.use(2, 'bell'); await fr(2); out.bell = V.shots.some(q => q.kind === 'ring') && s.cars[2]._turboT > 0;
    // the trailer whips out: watch its angle for a moment (slow test machines take few frames)
    // the super air horn: a shock wave rolls ahead and throws a car parked in front aside
    const c0 = s.cars[0], o2 = s.cars[2], fx = Math.sin(c0.h), fz = Math.cos(c0.h);
    o2.pos.x = c0.pos.x + fx * 15; o2.pos.z = c0.pos.z + fz * 15; o2.vel.x = o2.vel.y = 0; o2.y = c0.y;
    V.use(0, 'jack'); const hv = Math.hypot(o2.vel.x, o2.vel.y); await fr(2);
    out.horn = V.shots.some(q => q.kind === 'wave') && hv > 8 && c0._vm && c0._vm.move === 'horn';
    V.use(3, 'kick'); await fr(2); out.kick = !!(s.cars[3]._vm && s.cars[3]._vm.move === 'kick');
    V.use(1, 'beam'); await fr(2); out.beam = V.shots.some(q => q.kind === 'beam') || s.cars[1]._vm.move === 'beam';
    return out;
  });
  const bad = Object.keys(used).filter(k => !used[k]);
  if (!bad.length) pass('Super air horn, hay bales, bell boost, buck kick and abducto-beam all fire'); else fail('Did not work: ' + bad.join(', ') + ' ' + JSON.stringify(used));
  // buck kick hits a car right behind, and the horse is quicker off the road than on it
  const hk = await page.evaluate(async () => {
    const V = window.__vehicles, s = window.__shunt, h = s.cars[3], o = s.cars[0], fr = n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const fx = Math.sin(h.h), fz = Math.cos(h.h);
    o.pos.x = h.pos.x - fx * 9; o.pos.z = h.pos.z - fz * 9; o.vel.x = o.vel.y = 0; o.y = h.y; o.alive = true; o._hwT = undefined;
    V.use(3, 'kick'); const v = Math.hypot(o.vel.x, o.vel.y), word = o._hwT !== undefined;
    await fr(20); V.sideways(3, 0); await fr(2); const on = V.horse(3);
    V.sideways(3, 14); await fr(2); const off = V.horse(3);
    // with weapons switched off nothing resets the speed multiplier each frame: it must not snowball
    s.settings.weapons = false; V.sideways(3, 0); await fr(30); const offW = V.horse(3); s.settings.weapons = true;
    return { v, on, off, offW, word };
  });
  if (hk.v > 8) pass(`Buck kick sends a car behind flying (${hk.v.toFixed(1)} m/s)`); else fail('Buck kick missed a car 9 m behind: ' + JSON.stringify(hk));
  if (!hk.word) pass('No comic word pops up over the kicked car'); else fail('A comic word showed on the kicked car');
  if (hk.off.off && !hk.on.off && hk.off.top > hk.on.top * 1.1) pass(`The horse goes faster off the road (top ${hk.off.top.toFixed(1)} vs ${hk.on.top.toFixed(1)} m/s)`); else fail('Horse speeds: ' + JSON.stringify(hk));
  if (Math.abs(hk.offW.top - hk.on.top) < 0.5) pass('Horse speed stays put with weapons off'); else fail('Horse speed snowballs with weapons off: ' + JSON.stringify(hk));
  // pickups: a vehicle sometimes gets its own weapon, other cars never do
  const pk = await page.evaluate(() => {
    const W = window.__weapons, V = window.__vehicles, s = window.__shunt, cr = W.crateObjs(), own = {}, other = {};
    const classic = s.cars[0]; const was = classic.type; s.cars[1].lastRoad = null;
    for (let ci = 0; ci < cr.length; ci++) for (let v = 0; v < 6; v++) { cr[ci].visits = v; cr[ci].mixKey = null; const a = V.pickupFor(ci, 1); own[a] = (own[a] || 0) + 1; }
    window.__carModels.setType(0, 'classic');
    for (let ci = 0; ci < cr.length; ci++) for (let v = 0; v < 6; v++) { cr[ci].visits = v; cr[ci].mixKey = null; const a = V.pickupFor(ci, 0); other[a] = (other[a] || 0) + 1; }
    window.__carModels.setType(0, was);
    return { own, other };
  });
  const sigs = ['jack', 'hay', 'bell', 'kick', 'beam'];
  if (pk.own.hay > 0 && !sigs.some(k => k !== 'hay' && pk.own[k])) pass(`The tractor's pickups include hay bales (${pk.own.hay} of the time) and nobody else's weapon`); else fail('Tractor pickups: ' + JSON.stringify(pk.own));
  if (!sigs.some(k => pk.other[k])) pass('An ordinary car never gets a vehicle weapon'); else fail('Classic pickups: ' + JSON.stringify(pk.other));
  // the saucer
  await page.evaluate(() => window.__carModels.setType(3, 'ufo'));
  await page.waitForTimeout(1500);
  const ufo = await page.evaluate(() => { const r = window.__vehicles.rig(3), g = window.__shunt.cars[3].mesh.group, m = g.userData.styled.model; return { r, hover: m.position.y + g.userData.body.userData.pivot }; });
  if (ufo.r && ufo.r.type === 'ufo' && ufo.hover > 0.5) pass(`The spaceship hovers (${ufo.hover.toFixed(2)} m)`); else fail('Spaceship: ' + JSON.stringify(ufo));
  const st = await page.evaluate(() => window.__shunt.state);
  if (st === 'race' || st === 'roundEnd') pass('The race carries on'); else fail('State: ' + st);
} catch (e) { fail(e.message); }
if (errors.length) fail(errors.slice(0, 5).join(' | ')); else pass('No errors');
await browser.close(); site.close(); done('Vehicles');
