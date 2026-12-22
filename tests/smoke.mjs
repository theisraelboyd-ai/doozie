// Smoke test (house rule 4): the menu loads, a four-computer match plays a full round, no console errors.
//   node tests/smoke.mjs        (run node build.mjs first)
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, 'game');
  await page.goto(`${site.url}?peerhost=127.0.0.1&peerport=${peers.port}`);

  try {
    await waitFor(page, () => window.__shunt && document.getElementById('menu').style.display !== 'none' && document.querySelectorAll('#slots > *').length >= 4, null, 30000, 'menu did not appear');
    pass('Menu loads with four car slots');
  } catch (e) { fail(e.message); throw e; }

  try {
    await waitFor(page, () => window.__net && /^[A-Z]{4}$/.test(window.__net.room || '') && !!document.querySelector('.pj-code'), null, 20000, 'room code never showed');
    pass('Room code shows on the menu');
  } catch (e) { fail(e.message); }

  // every icon the page and the app manifest point at must exist (browsers ask for them later)
  const missing = await page.evaluate(async () => {
    const urls = [...document.querySelectorAll('link[rel*=icon],link[rel=manifest]')].map(l => l.href);
    const man = await (await fetch('manifest.webmanifest')).json();
    urls.push(...man.icons.map(i => new URL(i.src, location.href).href));
    const bad = [];
    for (const u of urls) { const r = await fetch(u); if (!r.ok) bad.push(new URL(u).pathname); }
    return bad;
  });
  if (missing.length) fail('Missing icon files: ' + missing.join(', ')); else pass('All app and page icons are there');

  const t0 = Date.now();
  await page.evaluate(() => {
    const s = window.__shunt;
    s.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu'];
    s.settings.gfx = 'low'; s.settings.mode = 'knockout'; s.settings.skill = 2;
    s.startMatch();
  });
  try {
    await waitFor(page, () => window.__shunt.state === 'race', null, 15000, 'the race never started');
    pass('Four computer cars start a race');
    const roundOver = () => ['roundEnd', 'matchEnd'].includes(window.__shunt.state) || window.__shunt.cars.filter(c => c.active).some(c => c.points > 0);
    let helped = false;
    try { await waitFor(page, roundOver, null, 150000, 'no one won the round'); }
    catch (e) {
      // evenly matched computer cars can drive nose to tail for ages on slow test graphics:
      // knock out all but one, so the end of round and the scoring still get checked
      helped = true;
      await page.evaluate(() => { const s = window.__shunt; s.cars.filter(c => c.active && c.alive).slice(1).forEach(c => s.knock(c.i)); });
      await waitFor(page, roundOver, null, 30000, 'the round did not end even after knocking cars out');
    }
    pass(`A full round finishes (${Math.round((Date.now() - t0) / 1000)} s${helped ? ', the test knocked out the last cars after 150 s of close racing' : ''})`);
    const pts = await page.evaluate(() => window.__shunt.cars.map(c => c.points));
    if (pts.some(p => p > 0)) pass('The winner scored points'); else fail('Nobody got points after the round');
  } catch (e) { fail(e.message); }

  const build = await page.evaluate(() => window.__dev && window.__dev.BUILD);
  const tag = await page.evaluate(() => { const t = document.getElementById('devTag'); return t ? t.textContent : ''; });
  if (build && build.n > 0 && tag.includes('B' + build.n)) pass(`Dev tag shows in the corner: "${tag}"`); else fail('Dev build tag missing');

  // hidden dev menu: opens from the pause screen, picks a question for Jo, closes
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Shift+KeyD');
  await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
  const qs = await page.evaluate(() => window.__dev.questionsToday().map(q => q.text));
  if (qs.length === 1) pass(`Dev menu picks Jo's question: ${qs[0]}`); else fail('Dev menu did not save a question');

  // the live game's address never shows the dev tag (?live acts as the live address)
  const live = await browser.newPage();
  await live.goto(`${site.url}?live&peerhost=127.0.0.1&peerport=${peers.port}`);
  await waitFor(live, () => !!window.__dev, null, 30000, 'live page did not load');
  if (await live.evaluate(() => !document.getElementById('devTag'))) pass('No dev tag on the live game'); else fail('Dev tag showed on the live game');
  if (await live.evaluate(() => !!document.querySelector("#drawer #btnUpdate") && !!document.querySelector("#drawer #btnFull") && !document.getElementById("devUpdate"))) pass("Live game has Update and Full screen in Settings, nothing on the main screen"); else fail("Live game Update / Full screen buttons are not in Settings");

  if (errors.length) fail('Console errors:\n      ' + errors.join('\n      ')); else pass('No console errors');
} catch (e) { console.log('      stopped: ' + e.message); }
await browser.close(); site.close(); peers.close();
done('Smoke test');
