// Phone driving test: a phone joins by QR link and drives with real (emulated) fingers and tilt.
// Checks that the weapon fires without the car coming off the gas, and what the TV actually receives.
//   node tests/phone-pad.mjs   (run node build.mjs first). Needs no internet.
//   PAD_SHOTS=<folder> also saves pictures of the pad.
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer(), browser = await launch();
const q = `?peerhost=127.0.0.1&peerport=${peers.port}`, errors = [], SHOTS = process.env.PAD_SHOTS;
const check = (ok, good, bad) => (ok ? pass(good) : fail(bad || good));

async function openPhone(name, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  errors.push(watchErrors(page, name));
  await page.goto(site.url + q + '&join=' + code);
  await waitFor(page, () => /choose|Connected/i.test((document.getElementById('pc-status') || {}).textContent || ''), null, 40000, name + ' never connected');
  await page.fill('#pc-name', name);
  await page.click('.pc-choice[data-role="player"]');
  await waitFor(host, n => [...window.__phones.values()].some(p => p.name === n && p.slot >= 0), name, 20000, `the TV never gave ${name} a car`);
  // fingers: id -> point, sent as whole touch frames like a real screen
  const pts = new Map();
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...pts].map(([id, p]) => ({ id, x: p.x, y: p.y })) });
  const mid = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  return {
    page, cdp, mid, name,
    down: async (id, p) => { pts.set(id, p); await send('touchStart'); },
    move: async (id, p) => { pts.set(id, p); await send('touchMove'); },
    up: async id => { const p = pts.get(id); pts.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: pts.size ? [{ id, x: p.x, y: p.y }] : [] }); } /* names the finger that lifts */,
    tilt: (beta, gamma) => cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta, gamma }),
    shot: async f => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${f}.png` }); },
  };
}
// everything the TV hears from this phone while fn runs
async function heard(ph, fn, settle = 350) {
  await host.evaluate(n => {
    const p = [...window.__phones.values()].find(x => x.name === n); window.__padLog = []; window.__padWho = n;
    if (!p.logged) { p.logged = true; p.conn.on('data', m => { if (m.t === 'in' && window.__padWho === n) window.__padLog.push({ st: m.st, thr: m.thr, boost: m.boost, fire: m.fire, drift: m.drift }); }); }
  }, ph.name);
  await fn(); await ph.page.waitForTimeout(settle);
  return host.evaluate(() => window.__padLog);
}
const shotsIn = log => log.filter((m, i) => m.fire && (i === 0 || !log[i - 1].fire)).length;

let host, code;
try {
  host = await browser.newPage({ viewport: { width: 640, height: 360 } });
  errors.push(watchErrors(host, 'TV'));
  await host.goto(site.url + q);
  await waitFor(host, () => window.__shunt && window.__net && /^[A-Z]{4}$/.test(window.__net.room || '') && document.querySelector('.pj-code'), null, 40000, 'the game never opened its room');
  code = await host.evaluate(() => { const s = window.__shunt.settings; s.gfx = 'low'; s.slots = ['cpu', 'cpu', 'cpu', 'cpu']; return window.__net.room; });

  // ----- a phone held sideways, thumb steering -----
  const a = await openPhone('Ann', 844, 390);
  check(await a.page.isVisible('#pc-how'), 'A new driver is asked how they want to steer');
  await a.shot('1-choose-steering');
  await a.page.click('.ph-opt[data-m="thumb"]');
  check(!(await a.page.isVisible('#pc-how')) && await a.page.evaluate(() => localStorage.getItem('doozie-steer')) === 'thumb', 'The steering choice is remembered');
  const gas = await a.mid('.tp-gas'), fire = await a.mid('.tp-right .tp-fire'), boost = await a.mid('.tp-boost'), brake = await a.mid('.tp-brake'), drift = await a.mid('.tp-drift'), bar = await a.mid('.tp-bar');

  let log = await heard(a, async () => { await a.down(1, gas); await a.page.waitForTimeout(250); await a.move(1, fire); await a.page.waitForTimeout(150); await a.shot('2-thumb-firing'); await a.move(1, gas); await a.page.waitForTimeout(150); await a.move(1, boost); await a.page.waitForTimeout(150); });
  const from = log.findIndex(m => m.thr === 1);
  check(from >= 0 && log.slice(from).every(m => m.thr === 1), 'Sliding GO → FIRE → GO → BOOST never lifts off the gas', 'the gas dropped during the slide: ' + JSON.stringify(log));
  check(shotsIn(log) === 1 && log.some(m => m.boost), 'That slide fires once and boosts', `slide gave ${shotsIn(log)} shots`);
  await a.up(1); await a.page.waitForTimeout(400);

  log = await heard(a, async () => { await a.down(1, gas); await a.page.waitForTimeout(150); await a.move(1, drift); await a.page.waitForTimeout(250); await a.shot('2b-drifting'); await a.move(1, gas); await a.page.waitForTimeout(200); });
  { const d0 = log.findIndex(m => m.drift); check(d0 >= 0 && !log[log.length - 1].drift && log.slice(d0).every(m => m.thr === 1 && !m.boost && !m.fire), 'Sliding GO → DRIFT → GO drifts with the gas on, and nothing else', JSON.stringify(log)); }
  await a.up(1); await a.page.waitForTimeout(400);

  log = await heard(a, async () => { await a.down(1, gas); await a.page.waitForTimeout(60); await a.up(1); await a.page.waitForTimeout(70); await a.down(1, gas); await a.page.waitForTimeout(500); });
  const f2 = log.findIndex(m => m.thr === 1);
  check(shotsIn(log) === 1 && !log[log.length - 1].fire, 'A double tap on GO fires once', `double tap gave ${shotsIn(log)} shots`);
  check(log.slice(f2).every(m => m.thr === 1), 'The double tap keeps the gas on');
  await a.up(1); await a.page.waitForTimeout(400);
  log = await heard(a, async () => { await a.down(1, gas); await a.page.waitForTimeout(500); await a.up(1); await a.page.waitForTimeout(100); await a.down(1, gas); await a.page.waitForTimeout(200); await a.up(1); });
  check(shotsIn(log) === 0, 'Lifting off and going again does not waste the weapon');
  check(log[log.length - 1].thr === 0, 'Letting go of GO stops the gas');

  log = await heard(a, async () => { await a.down(1, gas); await a.down(2, { x: bar.x + 80, y: bar.y }); await a.page.waitForTimeout(150); await a.move(2, { x: bar.x + 160, y: bar.y }); await a.page.waitForTimeout(150); await a.move(2, { x: bar.x + 100, y: bar.y }); await a.page.waitForTimeout(100); await a.move(2, { x: bar.x + 20, y: bar.y }); await a.page.waitForTimeout(100); });
  const sts = log.filter(m => m.st).map(m => m.st);
  check(Math.max(...sts) === 1 && sts[0] > 0.4 && sts[0] < 1 && sts[sts.length - 1] < 0, 'Left thumb steers more the further it slides, and turns back at once', 'steering came out as ' + sts.join(' '));
  check(log[log.length - 1].thr === 1, 'Steering and gas work together');
  await a.up(2); await a.up(1);
  log = await heard(a, async () => { await a.down(1, gas); await a.page.waitForTimeout(100); await a.move(1, brake); await a.page.waitForTimeout(150); });
  check(log[log.length - 1].thr === -1, 'BRAKE brakes straight away'); await a.up(1);

  // ----- tilt -----
  await a.page.click('#pc-steer'); // no tilt sensor answering yet
  try { await waitFor(a.page, () => /left thumb/.test(document.getElementById('pc-status').textContent), null, 5000, 'nothing said tilt was unavailable'); pass('A phone that won\'t share its tilt says so and keeps thumb steering'); } catch (err) { fail(err.message); }
  await a.tilt(0, -60); // level in landscape, leaning back
  await a.page.evaluate(() => { Object.defineProperty(screen.orientation, 'angle', { configurable: true, get: () => 90 }); });
  await a.page.click('#pc-steer');
  await waitFor(a.page, () => document.querySelector('#pc-pad').classList.contains('tilt'), null, 5000, 'tilt steering never switched on');
  const at = async (b, g) => { await a.tilt(b, g); for (let i = 0; i < 12; i++) { await a.tilt(b + (i % 2) * 0.01, g); await a.page.waitForTimeout(16); } await a.page.waitForTimeout(150); return host.evaluate(() => [...window.__phones.values()].find(p => p.name === 'Ann').inp.st); };
  const level = await at(0, -60), right = await at(15, -60), hard = await at(35, -60), left = await at(-15, -60);
  check(level === 0 && right > 0.2 && right < 0.9 && hard > 0.95 && left < -0.2, `Tilting steers: level ${level}, 15° right ${right.toFixed(2)}, 35° right ${hard.toFixed(2)}, 15° left ${left.toFixed(2)}`);
  await a.tilt(12, -60);
  const fl = await a.mid('.tp-fireL');
  log = await heard(a, async () => { await a.down(1, gas); await a.page.waitForTimeout(150); await a.down(2, fl); await a.up(2); await a.page.waitForTimeout(200); await a.down(2, fl); await a.shot('3-tilt-firing'); await a.up(2); });
  check(shotsIn(log) === 2 && log.slice(log.findIndex(m => m.thr)).every(m => m.thr === 1), 'With tilt, quick taps on the left side each fire while GO is held', `${shotsIn(log)} shots from two taps: ` + JSON.stringify(log));
  await a.up(1); await a.tilt(0, -60);

  // ----- a phone locked upright still gets a landscape pad -----
  const b = await openPhone('Bob', 390, 844);
  await b.page.click('.ph-opt[data-m="thumb"]');
  const box = await b.page.evaluate(() => { const r = document.querySelector('.tp-gas').getBoundingClientRect(), s = document.querySelector('.tp-bar').getBoundingClientRect(); return { gasY: r.top, barY: s.top, inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && s.top >= 0 }; });
  check(box.inside && box.gasY > box.barY, 'A phone locked upright shows the pad sideways, all on screen');
  await b.shot('4-locked-upright');
  const bg = await b.mid('.tp-gas'), bf = await b.mid('.tp-right .tp-fire'), bb = await b.mid('.tp-bar');
  log = await heard(b, async () => { await b.down(1, bg); await b.down(2, { x: bb.x, y: bb.y + 90 }); await b.page.waitForTimeout(150); await b.move(1, bf); await b.page.waitForTimeout(150); });
  const e = log[log.length - 1];
  check(e.thr === 1 && e.fire && e.st > 0.4, 'Its buttons and steering line up with the picture', JSON.stringify(log));
  await b.up(2); await b.up(1);

  // ----- a real race: the weapon goes off and the car moves -----
  await host.evaluate(() => window.__shunt.startMatch());
  await waitFor(host, () => window.__shunt.state === 'race', null, 40000, 'the race never started');
  await a.page.click('#pc-steer'); // back to thumb
  await a.down(1, gas);
  const slot = await host.evaluate(() => [...window.__phones.values()].find(p => p.name === 'Ann').slot);
  await waitFor(host, s => window.__shunt.cars[s].vel.length() > 5, slot, 30000, "the phone's car never moved");
  pass('GO on the phone drives the car');
  await host.evaluate(s => window.__weapons.giveItem(window.__shunt.cars[s], 'gun'), slot);
  await waitFor(a.page, () => document.querySelector('#pc-pad').classList.contains('armed'), null, 10000, 'FIRE never lit up with the weapon');
  pass('FIRE lights up with the weapon being held: ' + await a.page.evaluate(() => document.querySelector('.tp-right .tp-fire').innerText.replace(/\n/g, ' ')));
  if (await a.page.evaluate(() => { const i = document.querySelector('.tp-right .tp-fire img.wpic'); return !!i && i.naturalWidth > 0; })) pass('FIRE shows a picture of the real weapon'); else fail('No weapon picture on FIRE');
  await a.shot('5-armed');
  // the slow test graphics draw a few frames a second, so this short tap falls between two of them
  await a.move(1, fire); await a.move(1, gas);
  try { await waitFor(host, s => { const c = window.__shunt.cars[s]; return !c.item || c.ammo < 3 && c.gunT > 0 || !c.alive; }, slot, 10000, 'the weapon did not fire'); pass('A quick flick up to FIRE uses it, even at a low frame rate'); } catch (err) { fail(err.message); }
  await a.up(1);
  await waitFor(a.page, () => /ms/.test(document.getElementById('pc-lag').textContent), null, 5000, 'no delay reading on the phone');
  console.log('      delay reading on the phone: ' + await a.page.textContent('#pc-lag') + ' (there and back; slow test graphics)');
  const all = errors.flat(); if (all.length) fail('Console errors:\n      ' + all.join('\n      ')); else pass('No console errors');
} catch (e) { fail('stopped: ' + e.message); }
await browser.close(); site.close(); peers.close();
done('Phone driving test');
