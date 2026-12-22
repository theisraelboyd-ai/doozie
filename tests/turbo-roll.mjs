// Turbo roll (src/49-turbo-roll.js): the car turns into a ball, goes nearly twice top speed, stays on every track's
// road whatever the stick does, bowls cars aside, fades when well in front, and turns back into a car.
// Run node build.mjs first.
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';
const site = await startSite(), browser = await launch(), check = (ok, good, bad) => (ok ? pass(good) : fail(bad || good));
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = watchErrors(page, 'game', [/peerjs|WebSocket|relay\.metered|Failed to load resource/]);
  await page.goto(site.url);
  await waitFor(page, () => window.__ball && window.__shunt && window.__drift, null, 60000, 'game did not load');

  // 1) a stand-in car rolls from 32 places on every track: stick centred, hard left, hard right
  for (const id of ['test', 'beach', 'volcano', 'starport', 'dunes', 'thistle', 'forest']) {
    const r = await page.evaluate(id => {
      const D = window.__drift, B = window.__ball, C = B.tuning; window.__shunt.buildTrack(id);
      const { P, NRM, N, SPACING } = D.track(), off = [], tops = [];
      for (let i = 0; i < 32; i++) for (const st of [0, 1, -1]) {
        const k0 = Math.floor(i / 32 * N);
        const log = D.sim((t, car) => {
          if (t === 0) { car.blT = C.time + C.out; car.blK = 1; car.blLane = null; car.alive = true; }
          const k = car.idx, lat = Math.abs((car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z);
          if (car.falling || lat > B.edge(k) + 0.6) { off.push(`${Math.round(k0 * SPACING)} m, stick ${st}`); return null; }
          return car.blT > 0 ? { thr: 1, st } : null;
        }, 8, { k: k0, v: 30 });
        if (!st) tops.push(Math.max(...log.map(e => e.v)));
      }
      B.setup(); const s = B.spot; return { off, top: tops.sort((a, b) => a - b)[16], max: tops[31], limit: C.max, spot: s && s.item };
    }, id);
    check(!r.off.length, `${id}: never leaves the road (96 rolls, usually ${r.top.toFixed(0)} m/s)`, `${id}: left the road from ${r.off.join('; ')}`);
    check(r.top > 55 && r.max < r.limit + 6, `${id}: fast, never silly (most ${r.max.toFixed(0)} m/s)`);
    check(r.spot === 'ball', `${id}: one hideout holds it`);
  }

  // 2) in a real race
  await page.evaluate(() => { const s = window.__shunt; s.tuning.ko.maxGap = 0; Object.assign(s.settings, { gfx: 'low', track: 'test', mode: 'knockout', weapons: true, skill: 0 }); s.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race' && window.__shunt.raceT > 1, null, 60000, 'race never started');
  const a = await page.evaluate(async () => {
    const S = window.__shunt, B = window.__ball, W = window.__weapons, fr = () => new Promise(r => requestAnimationFrame(r)), al = S.cars.filter(c => c.active && c.alive && !c.falling).sort((x, y) => y.prog - x.prog);
    const [front, , , me] = al.length > 3 ? al : [al[0], 0, 0, al[al.length - 1]], P = window.__drift.track(), hold = () => { for (const c of S.cars) c.off = Math.min(c.off, -60); };
    // a car parked in its way, 30 m up the road
    const k = (me.idx + Math.round(30 / P.SPACING)) % P.N; front.pos.x = P.P[k].x; front.pos.z = P.P[k].z; front.idx = k; front.prog = me.prog + Math.round(30 / P.SPACING); front.vel.set(0, 0); front.shield = 0;
    me.item = null; W.giveItem(me, 'ball'); window.__sound.useItem(me); me.item = 'ball'; me.ammo = 1; const left0 = B.left(me.i); window.__sound.useItem(me);
    const out = { kept: me.item === 'ball' && B.left(me.i) === left0, top: 0, ball: false, knocked: 0, visible: true, back: null }; me.item = null; me.holdT = 99;
    const t0 = S.raceT; let mn = 99, past = false;
    while (S.state === 'race' && S.raceT - t0 < 6) {
      hold(); await fr(); const b = B.balls.find(q => q.car === me.i), v = me.vel.length();
      if (b && b.size > 1 && b.body < 0.1) out.ball = true;
      out.top = Math.max(out.top, v); out.visible = out.visible && me.mesh.group.visible;
      if (!past && me.prog > front.prog) { past = true; out.after = v; out.knocked = front.vel.length(); }
      if (!(B.left(me.i) > 0) && out.back == null) out.back = S.raceT - t0;
    }
    out.body = me.mesh.group.scale.x; out.balls = B.balls.length; out.normal = B.top(me.i); out.past = past; return out;
  });
  check(a.ball && a.visible, 'The car shrinks away inside the ball (and is never switched off)', 'No ball: ' + JSON.stringify(a));
  check(a.top > a.normal * 1.5, `It rolls at ${a.top.toFixed(0)} m/s (normal top speed ${a.normal.toFixed(0)})`, 'Too slow: ' + JSON.stringify(a));
  check(a.past && a.after > a.normal && a.knocked > 3, `It bowls a parked car aside and keeps going at ${(a.after || 0).toFixed(0)} m/s`, 'Hitting a car went wrong: ' + JSON.stringify(a));
  check(a.kept, 'A second one waits until the first has finished');
  check(a.back > 2 && a.back < 4.5 && a.balls === 0 && Math.abs(a.body - 1) < 0.01, `It turns back into a car after ${(a.back || 0).toFixed(1)} s`, 'Did not turn back: ' + JSON.stringify(a));
  // 3) already well in front: no extra speed, so nobody is left behind
  const f = await page.evaluate(async () => {
    const S = window.__shunt, B = window.__ball, SP = window.__drift.track().SPACING, al = S.cars.filter(c => c.active && c.alive && !c.falling).sort((x, y) => y.prog - x.prog), me = al[0];
    const t0 = S.raceT; B.go(me.i); let top = 0;
    while (S.state === 'race' && S.raceT - t0 < 1.5) { for (const o of al) if (o !== me) o.prog = me.prog - Math.round(60 / SP); for (const c of S.cars) c.off = Math.min(c.off, -60); await new Promise(r => requestAnimationFrame(r)); if (S.raceT - t0 > 0.4) top = Math.max(top, me.vel.length()); }
    return { top, normal: B.top(me.i) };
  });
  check(f.top < f.normal * 1.25, `60 m in front it adds nothing (${f.top.toFixed(0)} m/s)`, 'Ran away in front: ' + JSON.stringify(f));
  if (errors.length) fail(errors.slice(0, 5).join(' | ')); else pass('No errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close(); done('Turbo roll');
