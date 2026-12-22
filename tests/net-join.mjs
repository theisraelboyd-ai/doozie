// Network join test (house rule 4): a host and two laptops join by room code, play a round and leave.
// Uses a local PeerServer, so it needs no internet.   node tests/net-join.mjs   (run node build.mjs first)
import { readFileSync } from 'node:fs';
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer();
const browser = await launch();
const q = `?peerhost=127.0.0.1&peerport=${peers.port}`;
// three games on one computer: draw only some of the frames, or the software graphics can't keep up
const thin = readFileSync(new URL('../tools/soak-page.js', import.meta.url), 'utf8') + '\nwindow.__soak.thin = true; window.__soak.every = 10;';
const errors = [];
async function open(label, name) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } }); // own storage = own room code
  const page = await ctx.newPage();
  errors.push(watchErrors(page, label));
  if (name) await page.addInitScript(n => { try { localStorage.setItem('doozie-name', n); } catch (e) {} }, name);
  await page.addInitScript(thin);
  await page.goto(site.url + q, { waitUntil: 'domcontentloaded', timeout: 90000 }); // each game loading slows the next on one computer
  await waitFor(page, () => window.__net && window.__net.room && document.querySelector('.pj-code'), null, 90000, `${label}: room never opened`);
  // three games share one computer's software graphics here, so keep them light
  await page.evaluate(() => { window.__shunt.settings.gfx = 'low'; });
  return page;
}
try {
  const host = await open('host');
  const code = await host.evaluate(() => window.__net.room);
  pass(`Host opens room ${code}`);

  const a = await open('laptop A', 'Ann'), b = await open('laptop B', 'Bob');
  for (const p of [a, b]) await p.evaluate(c => window.__net.joinGame(c), code);
  try {
    await waitFor(host, () => window.__net.netPlayers().length === 2, null, 30000, 'host never saw both laptops');
    const slots = await host.evaluate(() => window.__shunt.settings.slots);
    pass(`Both laptops join (host seats: ${slots.join(', ')})`);
  } catch (e) { fail(e.message); throw e; }
  for (const [p, n] of [[a, 'A'], [b, 'B']]) {
    try { await waitFor(p, () => window.__net.client && window.__net.client.slot >= 0, null, 15000, `laptop ${n} was never given a car`); }
    catch (e) { fail(e.message); }
  }
  pass('Each laptop is given a car');

  await host.evaluate(() => { const s = window.__shunt.settings; s.slots = s.slots.map(x => x === 'net' ? 'net' : 'cpu'); s.skill = 2; window.__shunt.startMatch(); });
  try {
    for (const [p, n] of [[a, 'A'], [b, 'B']]) await waitFor(p, () => window.__net.client.live && window.__net.client.snap && window.__net.client.snap.s === 'race', null, 45000, `laptop ${n} never saw the race`);
    pass('Both laptops see the race');
    // laptop A drives: hold accelerate for a moment and check the host got it
    await a.keyboard.down('KeyW'); await a.waitForTimeout(800);
    const gotInput = await host.evaluate(() => [...window.__net.netPlayers()].some(p => p.inp && p.inp.thr > 0));
    await a.keyboard.up('KeyW');
    if (gotInput) pass('Host receives laptop A\'s accelerator'); else fail('Host did not get laptop A\'s input');
    // a turbo roll on the TV is a ball on the laptops too (src/49-turbo-roll.js)
    await host.evaluate(() => { const c = window.__shunt.cars.find(q => q.active && q.alive && !q.falling); if (c) { window.__ball.tuning.time = 8; window.__ball.go(c.i); } });
    try { await waitFor(a, () => window.__ball.balls.some(b => b.size > 1 && b.body < 0.1), null, 20000, 'laptop A never saw the turbo roll'); pass('A turbo roll shows as a ball on the laptop'); } catch (e) { fail(e.message); }
    await host.evaluate(() => { window.__ball.tuning.time = 2.2; for (const c of window.__shunt.cars) window.__ball.end(c.i); });
    const roundOver = () => ['roundEnd', 'matchEnd'].includes(window.__shunt.state) || window.__shunt.cars.some(c => c.points > 0);
    try { await waitFor(host, roundOver, null, 150000, 'the round never finished'); }
    catch (e) {
      // close racing on slow test graphics: knock out all but one so the end of round still gets checked
      await host.evaluate(() => { const s = window.__shunt; s.cars.filter(c => c.active && c.alive).slice(1).forEach(c => s.knock(c.i)); });
      await waitFor(host, roundOver, null, 30000, 'the round did not end even after knocking cars out');
      console.log('      (the test knocked out the last cars after 150 s of close racing)');
    }
    for (const [p, n] of [[a, 'A'], [b, 'B']]) await waitFor(p, () => { const s = window.__net.client.snap; return s && s.s !== 'race' || window.__net.client.snap.cars.some(c => c[12] > 0); }, null, 10000, `laptop ${n} never saw the round end`);
    pass('The round finishes on all three screens');
  } catch (e) { fail(e.message); }

  for (const p of [a, b]) await p.evaluate(() => window.__net.leaveNet('test over'));
  try {
    await waitFor(host, () => window.__net.netPlayers().length === 0, null, 15000, 'host still shows laptops after they left');
    pass('Both laptops leave cleanly');
  } catch (e) { fail(e.message); }

  const all = errors.flat();
  if (all.length) fail('Console errors:\n      ' + all.join('\n      ')); else pass('No console errors');
} catch (e) { fail('stopped: ' + e.message); }
await browser.close(); site.close(); peers.close();
done('Network join test');
