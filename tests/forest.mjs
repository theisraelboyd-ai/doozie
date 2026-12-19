// Magical Forest test: a four-computer race on the forest track, then the features one at a time:
// the bouncy mushrooms throw cars up, the log hops, ford and Lion Rock jumps fly, the woodland banks bounce
// you back, a deer herd runs across, the magic mushroom turns the screen upside-down colours and lowers
// gravity then wears off, the seasons change as the leader laps, and the computer cars get all the way round.
//   node tests/forest.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__forestPlay, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'forest'; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 30000, 'race never started on Magical Forest');
  const lap = await page.evaluate(() => Math.round(window.__forest.L));
  if (lap > 2000) pass(`A four-computer race starts on Magical Forest (lap ${lap} m)`); else fail(`Lap too short: ${lap} m`);
  await page.evaluate(() => {
    const s = window.__shunt, F = window.__forest, Q = window.__forestPlay;
    if (!window.__hGuard) { window.__hGuard = true; const g = () => { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); requestAnimationFrame(g); }; g(); }
    window.__h = {
      frame: () => new Promise(r => requestAnimationFrame(r)),
      async ready() { const t0 = performance.now(); while (s.state !== 'race' && performance.now() - t0 < 90000) await this.frame(); },
      async wait(sec, each) { const t0 = s.raceT; while (s.raceT - t0 < sec && s.state === 'race') { if (each && each() === false) break; await this.frame(); } },
      k(sec, x) { return ((Math.round((F.S[sec].from + x) / s.spacing) % s.N) + s.N) % s.N; },
      place(c, sec, x, lat, speed) {
        const k = this.k(sec, x), p = s.trackPoint(k, lat), q = s.trackPoint(k + 2, lat), h = Math.atan2(q.x - p.x, q.z - p.z);
        c.alive = true; c.falling = false; c.pos.x = p.x; c.pos.z = p.z; c.h = h; c.vel.set(Math.sin(h) * speed, Math.cos(h) * speed);
        c.y = 0; c.vy = 0; c.air = false; c.idx = k; c.prog = Math.floor(c.prog / s.N) * s.N + k; c.gyTick = null; c.mesh.group.visible = true;
        for (const o of s.cars) if (o !== c && o.active) { const kk = this.k('Toadstool Village', 20 + o.i * 8), r = s.trackPoint(kk, 0); o.pos.x = r.x; o.pos.z = r.z; o.vel.set(0, 0); o.idx = kk; o.gyTick = null; }
      },
      async run(c, sec, x, lat, speed, sec2) {
        this.place(c, sec, x, lat, speed);
        let top = -1e9, air = 0, tPrev = s.raceT, y0 = (c.gy || 0);
        await this.wait(sec2, () => { const dt = s.raceT - tPrev; tPrev = s.raceT; top = Math.max(top, c.y || 0); if (c.air && c.y > 0.6) air += dt; });
        return { top: +top.toFixed(1), air: +air.toFixed(2), alive: c.alive && !c.falling, sp: +c.vel.length().toFixed(1), at: Math.round(c.idx * s.spacing - F.S[sec].from) };
      },
    };
  });

  const jumps = [['Bouncy Mushrooms', 20, 28, 6, 2.5, 'Bouncy mushrooms'], ['Squirrel Woods', 10, 28, 5, 0.5, 'Squirrel Woods log hops'],
    ['Babbling Brook', 70, 30, 4, 0.6, 'Babbling Brook bank jump'], ['Lion Rock', 120, 30, 4, 0.6, 'Lion Rock leap']];
  for (const [sec, x, sp, t, need, label] of jumps) {
    const r = await page.evaluate(async a => { await window.__h.ready(); return window.__h.run(window.__shunt.cars[0], a[0], a[1], 0, a[2], a[3]); }, [sec, x, sp, t]);
    if (r.alive && r.air >= need) pass(`${label}: ${r.air} s in the air, up to ${r.top} m, still racing`); else fail(`${label}: ` + JSON.stringify(r));
  }

  const bank = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, c = s.cars[0], Q = window.__forestPlay; window.__h.place(c, 'Deer Meadow', 60, 0, 25);
    c.h += 1.2; c.vel.set(Math.sin(c.h) * 25, Math.cos(c.h) * 25); let far = 0;
    await window.__h.wait(3, () => { far = Math.max(far, Math.abs(Q.lat(c.pos.x, c.pos.z, c.idx))); });
    return { alive: c.alive && !c.falling, far: +far.toFixed(1) }; });
  if (bank.alive && bank.far < 24) pass(`Woodland banks: a car driven off the road bounces back (never more than ${bank.far} m out)`); else fail('Bank: ' + JSON.stringify(bank));

  const herd = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, F = window.__forest, c = s.cars[0];
    const h = F.herds[0]; h.lap = -9; const k = h.k, back = Math.round(60 / s.spacing);
    let sec = Object.keys(F.S).find(n => { const S = F.S[n], d = ((k - back) * s.spacing + F.L) % F.L; return d >= S.from && d < S.to; });
    window.__h.place(c, sec, (((k - back) * s.spacing + F.L) % F.L) - F.S[sec].from, 0, 20); let ran = false;
    await window.__h.wait(6, () => { if (h.t > 0) ran = true; }); return { ran, name: h.name }; });
  if (herd.ran) pass(`A herd of deer runs across the track at ${herd.name} as the leader comes up`); else fail('Herd: ' + JSON.stringify(herd));

  const magic = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, Q = window.__forestPlay, c = s.cars[0];
    Q.magicStart(c); const cv = document.querySelector('canvas'); const on = (cv.style.filter || '').includes('invert');
    window.__h.place(c, 'Bouncy Mushrooms', 20, 0, 28); let air = 0, tp = s.raceT; await window.__h.wait(5, () => { const dt = s.raceT - tp; tp = s.raceT; if (c.air && c.y > 0.6) air += dt; });
    Q.magic.t = 0.1; await window.__h.wait(1); const shrooms = window.__weapons.crateObjs().filter(c => c.base === 'magic');
    return { on, air: +air.toFixed(2), off: !(cv.style.filter || '').includes('invert'), rest: +Q.magic.rest.toFixed(1), hidden: shrooms.length > 0 && shrooms.every(c => !c.m.visible) }; });
  if (magic.on && magic.off && magic.rest > 20 && magic.hidden) pass(`Magic mushroom: colours flip, low gravity (${magic.air} s in the air off a mushroom), then it wears off and no new one grows for ${magic.rest} s`); else fail('Magic: ' + JSON.stringify(magic));

  await page.evaluate(() => { const s = window.__shunt; for (const c of s.cars) c.human = false; });
  const season0 = await page.evaluate(() => window.__forestPlay.season());
  const race = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt; const p0 = s.cars.map(c => c.prog);
    await window.__h.wait(30); return { moved: s.cars.filter(c => c.active).map((c, i) => Math.round((c.prog - p0[i]) * s.spacing)) }; });
  if (race.moved.every(m => m > 400)) pass(`Computer cars race on (${race.moved.join(', ')} m in 30 s)`); else fail('AI race: ' + JSON.stringify(race));
  const season = await page.evaluate(async () => { const s = window.__shunt; window.__forestPlay.clock.lap += 1; await window.__h.wait(5); return window.__forestPlay.season(); });
  if (season !== season0) pass(`Seasons change as the leader laps (${season0} -> ${season})`); else fail(`Season stuck at ${season}`);
  const tod = await page.evaluate(async () => { const s = window.__shunt, Q = window.__forestPlay, F = window.__forest; const sunI = () => s.scene.children.find(o => o.isDirectionalLight).intensity;
    Q.day.day = 1; await window.__h.wait(1); const noon = sunI(); Q.day.day = 3; await window.__h.wait(1);
    return { noon: +noon.toFixed(2), night: +sunI().toFixed(2), name: Q.tod(), lights: F.nightLights.visible, d0: Q.day.day }; });
  if (tod.name === 'night' && tod.night < tod.noon * 0.4 && tod.lights) pass(`Time of day: night falls (sun ${tod.noon} -> ${tod.night}) and the fairy lights come on`); else fail('Time of day: ' + JSON.stringify(tod));
  const shroom = await page.evaluate(() => { const F = window.__forest, Q = window.__forestPlay, s = window.__shunt; const m = window.__weapons.crateObjs().filter(c => c.base === 'magic');
    return m.map(c => { const k = c.k, u = Q.oakU(k); return { u: +u.toFixed(2), lat: +Q.lat(c.x, c.z, k).toFixed(1) }; }); });
  if (shroom.some(q => q.u > 0.4 && q.u < 0.6 && q.lat > 40)) pass(`A Magic Mushroom waits in the secret short cut through the Great Oak (${JSON.stringify(shroom)})`); else fail('Magic spot: ' + JSON.stringify(shroom));
  if (errors.length) fail('Errors: ' + errors.slice(0, 5).join(' | ')); else pass('No errors in the page');
} catch (e) { fail(String(e && e.message || e)); }
await browser.close(); site.close();
done('Magical Forest');
