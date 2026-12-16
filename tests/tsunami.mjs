// Tsunami Beach wave test: a race on the beach with the wave forced early (?wave=24), checking every
// beat of it happens: gulls take off, the sea drains, a car can sit on the open seabed, the TV
// hard-cuts to the low beach shot, the wave passes, the sea comes back.   node tests/tsunami.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url + '?wave=24');
  await waitFor(page, () => window.__shunt && window.__tsu, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.slots = ['keys', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__tsu.tsu.on && window.__shunt.state === 'race', null, 20000, 'race on the beach never started');
  pass('A race starts on Tsunami Beach with the wave armed');

  await waitFor(page, () => window.__beach.gulls.length && window.__beach.gulls.every(g => g.flee), null, 30000, 'the gulls never took off');
  pass(`All ${await page.evaluate(() => window.__beach.gulls.length)} seagulls take off at once (the first clue)`);

  await waitFor(page, () => window.__beach.water.position.y < window.__beach.bayFloor - 0.5, null, 30000, 'the sea never drained');
  pass('The sea drains out of the bay');

  // put the keyboard car (no one pressing anything) out on the open seabed
  const sat = await page.evaluate(async () => {
    const s = window.__shunt, t = window.__tsu.tsu, c = s.cars[0];
    c.pos.x = t.origin.x; c.pos.z = t.origin.z; c.vel.set(0, 0); c.alive = true; c.falling = false;
    c.idx = t.bk;
    await new Promise(r => setTimeout(r, 600));
    return { alive: c.alive, falling: c.falling, gy: c.gy };
  });
  if (sat.alive && !sat.falling && sat.gy < -1) pass(`A car can sit on the open seabed (ground ${sat.gy.toFixed(1)} m, below the road)`);
  else fail('A car on the open seabed: ' + JSON.stringify(sat));

  await waitFor(page, () => {
    const t = window.__tsu.tsu, cam = window.__shunt.camera;
    return t.cut && cam.position.distanceTo(t.camPos) < 1;
  }, null, 30000, 'the TV never cut to the beach shot');
  pass('Silence and the hard cut to the low shot from the sand');

  await waitFor(page, () => !window.__tsu.tsu.cut && window.__tsu.tsu.rel > 0.5, null, 20000, 'the TV never cut back after the wave');
  pass('The wave passes and the TV cuts back to the race');

  await waitFor(page, () => window.__tsu.tsu.wrecked && window.__beach.water.position.y < -2, null, 40000, 'the flood never drained back');
  pass('The flood drains back to the normal sea');
} catch (e) { fail(e.message + ' ' + JSON.stringify(await page.evaluate(() => ({ state: window.__shunt.state, rel: window.__tsu.tsu.rel, sea: window.__beach.water.position.y, wrecked: window.__tsu.tsu.wrecked })))); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Tsunami wave test');
