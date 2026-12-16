// Pad layout test: a pretend controller joins with A, the dev menu combo (LB+RB+Y) opens, and in a race
// RT is the gas (analogue), LT brakes/reverses, A fires, X boosts. Run node build.mjs first.
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = watchErrors(page, 'game');
  // one fake standard-mapping pad; the test sets window.__padSet(buttonIndex, value)
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__padSet = (i, v) => { buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v }; };
    window.__padClear = () => { for (let i = 0; i < buttons.length; i++) window.__padSet(i, 0); };
  });
  await page.goto(`${site.url}?peerhost=127.0.0.1&peerport=${peers.port}`);
  await waitFor(page, () => window.__shunt && document.querySelectorAll('#slots > *').length >= 4, null, 30000, 'menu did not appear');
  await page.evaluate(() => { window.__shunt.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; window.__shunt.settings.padOf = [null, null, null, null]; window.__shunt.settings.gfx = 'low'; });
  const tap = async i => { await page.evaluate(i => window.__padSet(i, 1), i); await page.waitForTimeout(250); await page.evaluate(i => window.__padSet(i, 0), i); await page.waitForTimeout(250); };

  await tap(0);
  const joined = await page.evaluate(() => window.__shunt.settings.slots[0] === 'pad' && window.__shunt.settings.padOf[0] === 0);
  joined ? pass('A on the lobby joins the controller as RED') : fail('A on the lobby did not join a car');

  await page.evaluate(() => { window.__padSet(4, 1); window.__padSet(5, 1); });
  await page.waitForTimeout(200);
  await tap(3);
  const devOpened = await page.evaluate(() => window.__dev && window.__dev.open_);
  await page.evaluate(() => window.__padClear());
  await page.waitForTimeout(200);
  if (devOpened) { pass('LB + RB + Y opens the dev menu'); await tap(1); }
  else fail('LB + RB + Y did not open the dev menu');
  const devClosed = await page.evaluate(() => !window.__dev.open_);
  devClosed ? pass('B closes the dev menu') : fail('B did not close the dev menu');

  await page.evaluate(() => { window.__shunt.settings.mode = 'knockout'; window.__shunt.startMatch(); });
  await page.waitForTimeout(5000); // countdown
  const last = () => page.evaluate(() => { const l = window.__flag.log.filter(e => e.i === 0); return l[l.length - 1] || null; });
  const hold = async (set, ms = 600) => { await page.evaluate(set => { window.__padClear(); for (const [i, v] of set) window.__padSet(i, v); }, set); await page.waitForTimeout(ms); return last(); };

  let r = await hold([[7, 0.6]]);
  r && Math.abs(r.thr - 0.6) < 0.05 ? pass(`Right trigger half-pressed gives part throttle (${r.thr})`) : fail('Right trigger throttle wrong: ' + JSON.stringify(r));
  r = await hold([[7, 1]]);
  r && r.thr === 1 ? pass('Right trigger fully pressed is full throttle') : fail('Full RT wrong: ' + JSON.stringify(r));
  r = await hold([[6, 1]]);
  r && r.thr === -1 ? pass('Left trigger brakes / reverses') : fail('LT wrong: ' + JSON.stringify(r));
  r = await hold([[0, 1]]);
  r && r.f === 1 && r.thr === 0 && r.b === 0 ? pass('A fires the weapon (and no longer accelerates)') : fail('A wrong: ' + JSON.stringify(r));
  r = await hold([[2, 1]]);
  r && r.b === 1 && r.f === 0 ? pass('X boosts') : fail('X wrong: ' + JSON.stringify(r));
  r = await hold([[3, 1]]);
  r && r.b === 0 && r.f === 0 ? pass('Y does nothing in a race') : fail('Y wrong: ' + JSON.stringify(r));
  await page.evaluate(() => window.__padClear());

  if (errors.length) fail('Console errors:\n  ' + errors.slice(0, 5).join('\n  ')); else pass('No console errors');
} catch (e) { fail(e.message); }
finally { await browser.close(); site.close(); peers.close(); }
done('Pad layout test');
