// Bigfoot test (Magical Forest): his model loads before the race, he walks right across the road on feet that
// stay put on the ground, turns to look at the cars half way, a car that drives into him bounces off, and he is
// put away afterwards. Both bodies (the Tripo model and the code-sculpted one) are walked.
//   node tests/bigfoot.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__bigfoot, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.creatures = 'off'; s.settings.track = 'forest'; s.settings.mode = 'knockout'; s.settings.weapons = false; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race never started on Magical Forest');
  if (await page.evaluate(() => !!window.__bigfoot.BF.body)) pass('His model is loaded and ready before the race starts'); else fail('Model not ready at the start');
  for (const [model, name] of [[1, 'Tripo model'], [0, 'code-sculpted model']]) {
    const r = await page.evaluate(async model => {
      const s = window.__shunt, Cr = window.__creature, B = window.__bigfoot, T = window.THREE, frame = () => new Promise(r => requestAnimationFrame(r));
      B.tuning.model = model; B.load(); const t0 = performance.now(); while (B.BF.loading && performance.now() - t0 < 15000) await frame();
      Cr.clear(); for (const o of s.cars) o.off = Math.min(o.off || 0, -60);
      while (s.state !== 'race') await frame();
      if (!Cr.spawnBigfoot()) return { spawned: false };
      const c = Cr.obj, w = c.walk, a = c.g.position.clone(), v = new T.Vector3(), feet = { L: null, R: null }; let look = 0, slip = 0, low = 9, planted = 0, hit = null, bounced = false;
      const lead = s.cars.reduce((x, y) => (y.prog > x.prog ? y : x)); const t1 = performance.now();
      while (Cr.obj === c && performance.now() - t1 < 60000) {
        for (const o of s.cars) o.off = Math.min(o.off || 0, -60);
        await frame(); if (!w.body || Cr.obj !== c) continue;
        look = Math.max(look, Math.abs(w.yaw));
        const st = w.body.m.stride, p = w.dist / c.g.scale.x / st;
        for (const [S, o] of [['L', 0], ['R', .5]]) { // flat on the ground between these shares of the step
          const u = (p + o) % 1; w.body.bones['foot' + S].updateWorldMatrix(true, false); v.setFromMatrixPosition(w.body.bones['foot' + S].matrixWorld);
          if (u > .12 && u < .34) { if (feet[S]) { slip = Math.max(slip, Math.hypot(v.x - feet[S].x, v.z - feet[S].z)); planted++; } else feet[S] = v.clone(); low = Math.min(low, v.y - c.g.position.y); } else feet[S] = null;
        }
        if (!hit && c.t > c.dur * .5) { hit = lead; const h = c.g.position; lead.pos.x = h.x + 5; lead.pos.z = h.z; lead.vel.set(-14, 0); lead.idx = c.idx; }
        if (hit && c.hit.has(hit)) bounced = true;
      }
      return { spawned: true, tripo: !!B.BF.src.userData.joints, gone: Cr.obj !== c, walked: +w.dist.toFixed(1), wide: +a.distanceTo(c.to).toFixed(1), look: +look.toFixed(2), slip: +slip.toFixed(2), planted, bounced, parked: B.BF.body.root.parent === B.BF.park };
    }, model);
    const ok = r.spawned && r.tripo === !!model && r.gone && r.walked > r.wide * .97 && r.look > .7 && r.planted > 10 && r.slip < .5 && r.bounced && r.parked;
    if (ok) pass(`${name}: walks ${r.walked} m across the road, feet stay put (${r.slip} m at most), looks round ${Math.round(r.look * 57)} degrees at the cars, a car bounces off him, then he's put away`); else fail(`${name}: ` + JSON.stringify(r));
  }
} catch (e) { fail(e.message); }
if (errors.length) fail('Errors on the page: ' + errors.slice(0, 5).join(' | ')); else pass('No errors on the page');
await browser.close(); site.close(); done('Bigfoot');
