// Drifting test (src/48-drift.js): a stand-in car laps two tracks with and without drifting, the ways a slide can
// end, who may drift, and a real race with a pretend controller holding LB. Run node build.mjs first.
//   DRIFT_SHOTS=<folder> also saves pictures of the slide at each spark colour.
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer(), browser = await launch(), SHOTS = process.env.DRIFT_SHOTS;
const check = (ok, good, bad) => (ok ? pass(good) : fail(bad || good));
try {
  const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 480, height: 270 } });
  const errors = watchErrors(page, 'game', [/Failed to load resource/]);
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__padSet = (i, v) => { buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v }; }; window.__padSteer = v => { pad.axes[0] = v; };
  });
  await page.goto(`${site.url}?peerhost=127.0.0.1&peerport=${peers.port}`);
  await waitFor(page, () => window.__drift && window.__shunt && window.__feel, null, 60000, 'game did not load');

  const r = await page.evaluate(() => {
    const D = window.__drift, S = window.__shunt, out = { laps: {} };
    const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    for (const id of ['beach', 'test']) {
      S.buildTrack(id); const { P, TAN, N, SPACING, ROAD_W } = D.track(), ang = i => Math.atan2(TAN[i % N].x, TAN[i % N].z);
      const lap = drift => {
        let hold = false;
        const log = D.sim((t, car) => {
          if (car.prog >= N) return null;
          const q = P[(car.idx + Math.round((10 + car.vel.length() * 0.45) / SPACING)) % N], going = hold ? Math.atan2(car.vel.x, car.vel.y) : car.h;
          const diff = wrap(Math.atan2(q.x - car.pos.x, q.z - car.pos.z) - going), bend = wrap(ang(car.idx + Math.round(28 / SPACING)) - ang(car.idx + Math.round(4 / SPACING)));
          const st = Math.max(-1, Math.min(1, -diff * (hold ? 6 : 2.4)));
          if (drift) { const d = car.dr; if (!hold) hold = Math.abs(bend) > 0.3 && Math.abs(st) > 0.3; else if (Math.abs(bend) < 0.12 || (d && d.dir && Math.sign(-bend) !== d.dir)) hold = false; }
          return { thr: Math.abs(bend) > 1 && car.vel.length() > 24 && !hold ? 0 : 1, st, drift: hold };
        }, 150, { v: 20 });
        let boosts = 0, was = 0; for (const e of log) { if (e.boost > was + 0.1) boosts++; was = e.boost; }
        return { secs: log[log.length - 1].t, off: log.filter(e => Math.abs(e.lat) > ROAD_W).length, boosts, slide: Math.max(...log.map(e => e.slide)) };
      };
      out.laps[id] = [lap(false), lap(true)];
    }
    // how a slide ends, on a wide-open bit of road: let go early, let go after blue, brake
    const K = window.__drift.tuning, keep = { ...K }; K.turnMax = K.turnMin = 0.02; // nearly straight, so it stays on the road
    const end = f => { const l = D.sim(f, 4); return { lv: Math.max(...l.map(e => e.lv)), boost: Math.max(...l.map(e => e.boost)), v: Math.max(...l.map(e => e.v)) }; };
    out.early = end(t => ({ thr: 1, st: 1, drift: t < 0.4 })); out.blue = end(t => ({ thr: 1, st: 1, drift: t < 1 })); out.pink = end(t => ({ thr: 1, st: 1, drift: t < 2.9 }));
    out.brake = end(t => ({ thr: t > 1.2 ? -1 : 1, st: 1, drift: t < 1.5 })); out.straight = end(t => ({ thr: 1, st: 0, drift: t < 2 }));
    Object.assign(K, keep);
    const s = S.settings, h = s.helpOf; s.helpOf = ['normal', 'easy', 'auto', 'normal'];
    out.who = [0, 1, 2, 3].map(i => D.allowed({ human: i !== 3, i })); if (h) s.helpOf = h; else delete s.helpOf;
    return out;
  });
  for (const [id, [a, b]] of Object.entries(r.laps)) {
    check(b.secs < a.secs && b.secs > a.secs * 0.88, `${id}: drifting the bends is a bonus, not a must (lap ${a.secs.toFixed(1)} s without, ${b.secs.toFixed(1)} s with)`);
    check(!b.off && b.boosts >= 3 && b.slide > 15, `${id}: ${b.boosts} drift boosts, slides up to ${b.slide.toFixed(0)}°, never off the road`, `${id}: ${JSON.stringify(b)}`);
    check(a.slide < 15 && !a.boosts, `${id}: no button, no drifting`, `${id}: ${JSON.stringify(a)}`);
  }
  check(r.early.lv === 0 && r.early.boost === 0, 'Letting go before the blue sparks gives no boost', JSON.stringify(r.early));
  check(r.blue.lv === 1 && r.blue.boost > 0 && r.pink.lv === 3 && r.pink.boost > r.blue.boost * 2 && r.blue.v > 38, `A longer slide gives a longer boost (blue ${r.blue.boost.toFixed(1)} s, pink ${r.pink.boost.toFixed(1)} s, up to ${r.blue.v.toFixed(0)} m/s)`, JSON.stringify([r.blue, r.pink]));
  check(r.brake.lv >= 1 && r.brake.boost === 0, 'Braking ends the slide with no boost', JSON.stringify(r.brake));
  check(r.straight.lv === 0, 'Holding the button without steering just drives straight on');
  check(JSON.stringify(r.who) === '[true,false,false,false]', 'Only a driver without driving help can drift (not Easy, Autopilot or computer cars)', JSON.stringify(r.who));

  // a real race: the pad's LB
  await page.evaluate(low => {
    const S = window.__shunt, s = S.settings; s.gfx = low ? 'low' : 'fancy'; s.slots = ['pad', 'cpu', 'off', 'off']; s.padOf = [0, null, null, null]; s.track = 'beach'; s.weapons = false; s.creatures = 'off'; s.sound = 'off';
    S.tuning.ko.maxGap = 0; S.tuning.ko.offGrace = 1e9; S.tuning.warm.on = 0; S.tuning.drift.turnMin = S.tuning.drift.turnMax = 0.05; S.startMatch();
  }, !SHOTS);
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race did not start');
  await page.evaluate(() => { window.__padSet(7, 1); });
  await waitFor(page, () => window.__shunt.cars[0].vel.length() > 22, null, 60000, 'the car never got going');
  await page.evaluate(() => { window.__padSet(4, 1); window.__padSteer(1); });
  for (const lv of [1, 2, 3]) {
    await page.waitForFunction(lv => { const d = window.__shunt.cars[0].dr; return d && d.dir === 1 && d.lv >= lv; }, lv, { timeout: 60000, polling: 30 });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/drift-${lv}.png` });
  }
  const mid = await page.evaluate(() => { const c = window.__shunt.cars[0]; return { show: c.drShow, boostCd: c.boostCd, sparks: window.__fx.FX.add.P.length, cpu: window.__shunt.cars[1].dr }; });
  check(mid.show === 4 && mid.sparks > 0, `LB drifts in a real race, with sparks at the back wheels (${mid.sparks} in the air)`, JSON.stringify(mid));
  check(!(mid.boostCd > 0) && !mid.cpu, 'LB no longer uses up the X boost, and the computer car is not drifting');
  await page.evaluate(() => { window.__padSet(4, 0); window.__padSteer(0); });
  await page.waitForFunction(() => { const c = window.__shunt.cars[0]; return c.dr && c.dr.boost > 0 && c.turbo > 0; }, null, { timeout: 20000, polling: 30 }).then(() => pass('Letting go of LB fires the boost'), () => fail('Letting go of LB gave no boost'));
  if (SHOTS) { await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/drift-boost.png` }); }
  if (errors.length) fail('Console errors:\n      ' + errors.join('\n      ')); else pass('No console errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close(); peers.close();
done('Drifting');
