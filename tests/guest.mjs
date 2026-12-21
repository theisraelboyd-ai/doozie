// Guest experience test: the flag button lands a flag in the inbox and shows the agent's reply,
// and Jo's tap-vote screen opens on a phone and saves its taps on the computer.
//   node tests/guest.mjs   (run node build.mjs first). Needs no internet.
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, startPeerServer, watchErrors, waitFor, pass, fail, done } from './lib.mjs';
import { serveDocs } from '../tools/serve.mjs';

const dir = mkdtempSync(join(tmpdir(), 'doozie-feedback-'));
process.env.DOOZIE_FEEDBACK_DIR = dir;
const { handleInbox } = await import('../tools/feedback-inbox.mjs');
const server = await serveDocs({ port: 0, extra: (req, res, url) => handleInbox(req, res, url) });
const url = `http://127.0.0.1:${server.address().port}/`;
const peers = await startPeerServer();
const browser = await launch();
const q = `?peerhost=127.0.0.1&peerport=${peers.port}`;
const errors = [];
try {
  const host = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  errors.push(watchErrors(host, 'TV'));
  await host.goto(url + q);
  await waitFor(host, () => window.__shunt && window.__net && /^[A-Z]{4}$/.test(window.__net.room || '') && document.querySelector('.pj-code'), null, 30000, 'the game never opened its room');
  const code = await host.evaluate(() => window.__net.room);

  // ----- flag -----
  await host.evaluate(() => { const s = window.__shunt.settings; s.slots = ['keys', 'cpu', 'cpu', 'cpu']; s.gfx = 'low'; s.mode = 'knockout'; window.__shunt.startMatch(); });
  await waitFor(host, () => window.__shunt.state === 'race', null, 20000, 'the race never started');
  await host.keyboard.down('KeyW'); await host.waitForTimeout(1500);
  await host.evaluate(() => new Promise(r => { let n = 25; const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); f(); })); // slow test graphics: count frames, not seconds
  await host.keyboard.press('Backquote');
  await host.keyboard.up('KeyW');
  try {
    await waitFor(host, () => window.__flag.isOpen && window.__shunt.state === 'paused', null, 3000, 'the flag picker did not open');
    pass('Flag button freezes the game and opens the tag picker');
  } catch (e) { fail(e.message); }
  await host.keyboard.type('feels like ice');
  await host.keyboard.press('ArrowDown'); // second tag: too grippy
  await host.keyboard.press('Enter');
  try {
    await waitFor(host, () => !window.__flag.isOpen && window.__shunt.state === 'race', null, 3000, 'play did not carry on after the flag');
    pass('Play carries on after picking a tag');
    const t0 = Date.now(); let files = [];
    while (Date.now() - t0 < 8000 && !(files = readdirSync(join(dir, 'inbox')).filter(f => f.endsWith('.json'))).length) await host.waitForTimeout(250);
    if (!files.length) throw new Error('no flag arrived in feedback/inbox/');
    const f = JSON.parse(readFileSync(join(dir, 'inbox', files[0]), 'utf8'));
    const jpg = readdirSync(join(dir, 'inbox')).some(x => x.endsWith('.jpg'));
    const ok = f.tag === 'too-grippy' && f.note === 'feels like ice' && f.track && f.car && f.car.speed > 0 && f.replay.inputs.length >= 15 && /* ~10 s of inputs, one per frame; slow test graphics can run near 2 fps, so 20 frames sits right on the line */ f.replay.inputs.some(e => e.thr > 0) && jpg;
    if (ok) pass(`Flag lands in the inbox: tag ${f.tag}, note "${f.note}", ${f.track.id}, ${f.car.type} at speed ${f.car.speed}, ${f.replay.inputs.length} frames of inputs, screenshot`);
    else fail('Flag file is missing something: ' + JSON.stringify({ tag: f.tag, note: f.note, track: !!f.track, speed: f.car && f.car.speed, inputs: f.replay && f.replay.inputs.length, jpg }));
  } catch (e) { fail(e.message); }
  writeFileSync(join(dir, 'ack.txt'), 'Got it: trying grip 1.2\n');
  try {
    await waitFor(host, () => document.getElementById('toast').textContent.includes('trying grip 1.2'), null, 8000, "the agent's reply never showed on the TV");
    pass("The agent's reply shows on the TV");
  } catch (e) { fail(e.message); }

  // ----- Jo's vote -----
  await host.evaluate(() => { window.__shunt.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; });
  await host.keyboard.press('Escape'); await host.keyboard.press('KeyM'); // back to the menu
  const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  const phone = await ctx.newPage();
  errors.push(watchErrors(phone, 'phone'));
  await phone.goto(url + q + '&join=' + code);
  await waitFor(phone, () => document.querySelector('.pc-choice'), null, 20000, 'phone page did not load');
  await waitFor(phone, () => /choose|Connected/i.test(document.getElementById('pc-status').textContent), null, 30000, 'phone never connected');
  await phone.fill('#pc-name', 'Jo');
  await phone.click('.pc-choice[data-role="player"]');
  await waitFor(host, () => [...window.__phones.values()].some(p => p.conn && p.role === 'player'), null, 20000, 'the TV never saw the phone');
  pass('Phone joins by QR link (guest path still works)');
  const pname = await host.evaluate(() => [...window.__phones.values()].find(p => p.role === 'player').name);
  if (pname === 'Jo') pass('The TV knows the phone player\'s name'); else fail('Phone player name on the TV: ' + pname);

  await host.evaluate(() => { window.__dev.setQuestions(['feel', 'car', 'track']); window.__vote.start(); });
  try {
    await waitFor(host, () => document.getElementById('voteTv').style.display === 'block' && /Jo is voting/.test(document.getElementById('voteTv').textContent), null, 3000, 'TV did not show "Jo is voting"');
    pass('TV shows "Jo is voting…"');
    await waitFor(phone, () => document.getElementById('pv') && document.getElementById('pv').style.display === 'flex' && /Best car/.test(document.querySelector('.pv-q').textContent), null, 10000, 'vote screen did not open on the phone');
    pass('Vote screen opens on the phone');
    const nCars = await host.evaluate(() => 5 + (window.__vehicles ? Object.keys(window.__vehicles.VEH).length : 0)); // the five cars + the funny vehicles (43-vehicles.js)
    await waitFor(phone, n => document.querySelectorAll('.pv-opt img').length === n, nCars, 12000, 'car pictures never arrived');
    const pics = await phone.evaluate(() => [...document.querySelectorAll('.pv-opt img')].filter(i => i.src.startsWith('data:image/') && i.naturalWidth > 0).length);
    if (pics === nCars) pass(`Best car shows a picture of each of the ${nCars} cars`); else fail(`Only ${pics} car pictures showed`);
    await phone.click('.pv-opt[data-k="1"]'); // racer
    await waitFor(phone, () => /Best track/.test(document.querySelector('.pv-q').textContent) && document.querySelector('.pv-opt svg'), null, 3000, 'track question never came');
    pass('Best track shows a map of each track');
    await phone.click('.pv-opt[data-k="0"]'); // Test Hill (the only track)
    await waitFor(phone, () => /How did that feel/.test(document.querySelector('.pv-q').textContent) && document.querySelectorAll('.pv-opt').length === 5, null, 3000, 'faces question never came');
    await phone.click('.pv-opt[data-k="4"]'); // buzzing
    await waitFor(host, () => !window.__vote.run, null, 5000, 'the vote never finished on the TV');
    const text = await host.evaluate(() => window.__dev.votesText());
    if (/3 taps/.test(text) && /How did that feel\? → 5 buzzing/.test(text) && /Best car\? → racer/.test(text) && /Best track\? → test/.test(text)) pass('Three taps are saved on the TV for "Copy today\'s votes"');
    else fail('Votes text is wrong:\n' + text);
  } catch (e) { fail(e.message); }

  const all = errors.flat();
  if (all.length) fail('Console errors:\n      ' + all.join('\n      ')); else pass('No console errors');
} catch (e) { fail('stopped: ' + e.message); }
await browser.close(); server.close(); peers.close();
done('Guest experience test');
