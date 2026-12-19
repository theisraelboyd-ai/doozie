// 3D models test (src/36-models.js): Test Hill's market corner loads its glb models from docs/models/test/
// in the background, swaps out the built-in stand-ins, the slider brings the stand-ins back, and a missing
// model leaves the stand-ins up without breaking the race.
//   node tests/models.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered|no-such-model|status of 404/] /* other missing files still show up, by name, from the response check */);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__models, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'test'; s.settings.mode = 'laps'; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race never started on Test Hill');
  await waitFor(page, () => window.__models.MODELS.sets.length && window.__models.MODELS.sets.every(s => s.ready) && window.__carModels.wheel, null, 30000, 'models never loaded');
  const st = await page.evaluate(() => {
    const M = window.__models.MODELS, s = M.sets[0]; let meshes = 0, tris = 0;
    s.real.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    return { loaded: M.loaded, failed: M.failed, real: s.real.visible, stand: s.stand.visible, meshes, tris: Math.round(tris) };
  });
  if (st.loaded === 10 && !st.failed) pass('All 8 market models and 2 wheels loaded'); else fail('Loads: ' + JSON.stringify(st));
  if (st.real && !st.stand && st.meshes > 30) pass(`The real models replace the stand-ins (${st.meshes} meshes, ${Math.round(st.tris / 1000)}k triangles)`); else fail('Swap: ' + JSON.stringify(st));
  const off = await page.evaluate(async () => { const M = window.__models; M.tuning.on = 0; await new Promise(r => setTimeout(r, 300)); const s = M.MODELS.sets[0], v = [s.real.visible, s.stand.visible]; M.tuning.on = 1; return v; });
  if (!off[0] && off[1]) pass('With the 3D models slider at 0 the old stand-ins come back'); else fail('Slider off: ' + JSON.stringify(off));
  const miss = await page.evaluate(async () => { const r = await window.__models.modelLoad('test/no-such-model.glb'); return { r, failed: window.__models.MODELS.failed }; });
  if (miss.r === null && miss.failed === 1) pass('A missing model gives nothing back (the stand-ins stay) without an error'); else fail('Missing: ' + JSON.stringify(miss));
  const wh = await page.evaluate(async () => {
    const s = window.__shunt, c = s.cars[1], sl = c.mesh.group.userData.wheelSlots || [];
    const a0 = sl.map(w => w.spin.rotation.x); await new Promise(r => setTimeout(r, 1500));
    return { n: sl.length, models: sl.filter(w => w.model && w.hold.visible && !w.tyre.visible).length, rolled: sl.every((w, i) => Math.abs(w.spin.rotation.x - a0[i]) > 0.5),
      front: c.mesh.group.userData.front.filter(o => sl.some(w => w.hold === o)).length };
  });
  if (wh.n === 4 && wh.models === 4) pass('Every car wheel is the modelled wheel'); else fail('Wheels: ' + JSON.stringify(wh));
  if (wh.rolled && wh.front === 2) pass('The wheels roll as the car drives and the front two steer'); else fail('Wheel motion: ' + JSON.stringify(wh));
  const run = await page.evaluate(async () => { const s = window.__shunt, p0 = s.cars.map(c => c.prog); await new Promise(r => setTimeout(r, 4000)); return s.state === 'race' && s.cars.some((c, i) => c.prog > p0[i] + 5); });
  if (run) pass('The race carries on'); else fail('Cars stopped');
} catch (e) { fail(e.message); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Models test');
