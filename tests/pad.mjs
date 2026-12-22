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
  // these checks park or idle cars on purpose: no too-far-back knock-outs here (tests/ai-ko.mjs covers them)
  await page.evaluate(() => { window.__shunt.tuning.ko.maxGap = 0; });
  await page.evaluate(() => { window.__shunt.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; window.__shunt.settings.padOf = [null, null, null, null]; window.__shunt.settings.gfx = 'low'; });
  const tap = async i => { await page.evaluate(i => window.__padSet(i, 1), i); await page.waitForTimeout(250); await page.evaluate(i => window.__padSet(i, 0), i); await page.waitForTimeout(250); };

  // the menu stalls for seconds at a time while it gets the track and weapons ready (software graphics): a quarter-second
  // tap can fall inside a stall and never be seen, so wait for 6 s without one
  await page.evaluate(() => { let l = performance.now(); window.__calm = l; const f = () => { const t = performance.now(); if (t - l > 400) window.__calm = t; l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await waitFor(page, () => performance.now() - window.__calm > 6000, null, 90000, 'the menu never settled');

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

  // ----- lobby from the pad -----
  const focus = () => page.evaluate(() => { const el = document.querySelector('.padfocus'); if (!el) return null; const sl = [...document.querySelectorAll('#slots > .slot')].indexOf(el); return sl >= 0 ? 'slot:' + sl : el.id; });
  const S = () => page.evaluate(() => ({ slots: [...window.__shunt.settings.slots], carOf: [...window.__shunt.settings.carOf], track: window.__shunt.settings.track, mode: window.__shunt.settings.mode, drawer: document.getElementById('drawer').classList.contains('open') }));
  await tap(15); // d-pad right
  let f = await focus();
  f === 'slot:1' ? pass('D-pad right moves the highlight to BLUE') : fail('D-pad right highlight is on ' + f);
  // A opens the card on its Driver line; right points at the next driver, A takes it
  let before = await S(); await tap(0); await tap(15); await tap(0); let after = await S();
  after.slots[1] !== before.slots[1] ? pass(`A on BLUE changes who drives it (${before.slots[1]} -> ${after.slots[1]})`) : fail('A on BLUE did nothing');
  before = after; await tap(5); after = await S();
  after.carOf[1] !== before.carOf[1] || after.slots[1] === 'off' ? pass('RB changes BLUE\'s car') : fail('RB did not change BLUE\'s car');
  // stick down to the track picker
  await page.evaluate(() => { window.__padTest = true; }); 
  await page.evaluate(() => { const pad = navigator.getGamepads()[0]; pad.axes[1] = 1; }); await page.waitForTimeout(200);
  await page.evaluate(() => { const pad = navigator.getGamepads()[0]; pad.axes[1] = 0; }); await page.waitForTimeout(200);
  f = await focus();
  /pickTrack|pickMode/.test(f || '') ? pass('Stick down reaches the track / mode pickers (' + f + ')') : fail('Stick down went to ' + f);
  if (f === 'pickMode') { await tap(12); f = await focus(); }
  before = await S(); await tap(5); after = await S();
  after.track !== before.track ? pass(`RB on the track picker changes the track (${before.track} -> ${after.track})`) : fail('RB on track picker did nothing');
  before = after; await tap(15); after = await S();
  after.track !== before.track && (await focus()) === 'pickTrack' ? pass(`D-pad right on the track picker changes the track (${before.track} -> ${after.track})`) : fail('D-pad right on track picker did not change the track');
  before = after; await tap(14); after = await S();
  after.track !== before.track ? pass('D-pad left on the track picker goes back a track') : fail('D-pad left on track picker did nothing');
  // the backdrop only switches once the choice rests, so scrolling through tracks is quick
  { const r0 = await page.evaluate(() => ({ want: window.__shunt.settings.track, built: window.__shunt.trackId }));
    const ok = r0.want === 'random' || await page.waitForFunction(w => window.__shunt.trackId === w, r0.want, { timeout: 15000 }).then(() => true, () => false);
    ok ? pass(`The track behind the menu follows once the picker rests (${r0.built} -> ${r0.want})`) : fail('Menu backdrop never switched to ' + r0.want); }
  await tap(13); f = await focus();
  f === 'pickMode' ? pass('D-pad down from the track picker reaches the mode picker') : fail('Below the track picker is ' + f);
  before = await S(); await tap(15); after = await S();
  after.mode !== before.mode ? pass('D-pad right on the mode picker changes the mode') : fail('D-pad right on mode picker did nothing');
  before = after; await tap(0); after = await S();
  after.mode !== before.mode ? pass(`A on the mode picker changes the mode (${before.mode} -> ${after.mode})`) : fail('A on mode picker did nothing (focus ' + await focus() + ')');
  // down to START, down to Settings, open, then B closes it
  await tap(13); f = await focus();
  f === 'go' ? pass('D-pad down reaches START') : fail('Below the pickers is ' + f);
  await tap(13); f = await focus();
  if (f !== 'btnSettings') { for (let k = 0; k < 3 && f !== 'btnSettings'; k++) { await tap(14); f = await focus(); } }
  f === 'btnSettings' ? pass('Can reach the Settings button') : fail('Could not reach Settings, highlight on ' + f);
  await tap(0); after = await S(); f = await focus();
  after.drawer ? pass('A opens Settings (highlight on ' + f + ')') : fail('A did not open Settings');
  const sk0 = await page.evaluate(() => window.__shunt.settings.skill);
  for (let k = 0; k < 6 && (await focus()) !== 'btnSkill'; k++) await tap(13);
  await tap(0);
  const sk1 = await page.evaluate(() => window.__shunt.settings.skill);
  sk1 !== sk0 ? pass('A on a setting changes it (computer skill)') : fail('Could not change computer skill from the pad');
  await tap(1); after = await S();
  !after.drawer ? pass('B closes Settings') : fail('B did not close Settings');
  const stillIn = await page.evaluate(() => window.__shunt.settings.padOf.includes(0));
  stillIn ? pass('Closing Settings with B does not drop your car') : fail('B closing Settings also left the car');
  // A on your own card opens it (name, colour, car...): on the Car line left / right flips cars, A closes it, and you keep your seat
  for (let k = 0; k < 5 && !/^slot:/.test((await focus()) || ''); k++) await tap(12);
  for (let k = 0; k < 4 && (await focus()) !== 'slot:0'; k++) await tap(14);
  before = await S(); await tap(0);
  const picking = await page.evaluate(() => !!document.querySelector('#slots > .slot.picking'));
  picking && (await S()).slots[0] === 'pad' ? pass('A on your own card opens the car picker') : fail('A on your own card did not open the car picker (focus ' + await focus() + ')');
  for (let k = 0; k < 6 && (await page.evaluate(() => document.querySelector('.st-row.on').dataset.row)) !== 'car'; k++) await tap(13);
  await tap(15); after = await S();
  after.carOf[0] !== before.carOf[0] ? pass(`D-pad right in the car picker changes your car (${before.carOf[0]} -> ${after.carOf[0]})`) : fail('D-pad right in the car picker did nothing');
  await tap(0);
  const picked = await page.evaluate(() => !document.querySelector('#slots > .slot.picking') && window.__shunt.settings.slots[0] === 'pad');
  picked ? pass('A closes the car picker and you keep your car') : fail('A did not close the car picker');
  // straight down from the left-hand card: track picker, mode picker, then START (not the buttons in the corner)
  await tap(13); await tap(13); await tap(13); f = await focus();
  f === 'go' ? pass('Down x3 from the RED card reaches START') : fail('Down x3 from the RED card went to ' + f);
  await page.evaluate(() => { const s = window.__shunt.settings; s.slots = ['pad', 'cpu', 'cpu', 'cpu']; s.padOf = [0, null, null, null]; s.track = 'test'; });

  await page.evaluate(() => { window.__shunt.settings.mode = 'knockout'; window.__shunt.startMatch(); });
  await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 30000 }); await page.waitForTimeout(500); // the countdown, however slow the machine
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
  r = await hold([[4, 1]]);
  r && r.d === 1 && r.b === 0 && r.f === 0 ? pass('LB drifts (and no longer boosts)') : fail('LB wrong: ' + JSON.stringify(r));
  r = await hold([[3, 1]]);
  r && r.b === 0 && r.f === 0 ? pass('Y does nothing in a race') : fail('Y wrong: ' + JSON.stringify(r));
  await page.evaluate(() => window.__padClear());

  // pause screen: START pauses, D-pad + A picks Menu
  await tap(9);
  const paused = await page.evaluate(() => document.getElementById('pause').style.display === 'flex');
  if (paused) { await tap(15); await tap(0); }
  const backInMenu = await page.evaluate(() => document.getElementById('menu').style.display !== 'none' && document.getElementById('hud').style.display === 'none');
  paused && backInMenu ? pass('START pauses, then D-pad right + A on Menu goes back to the lobby') : fail(`Pause menu from the pad: paused ${paused}, back in lobby ${backInMenu}`);

  // end of the match: highlight on Play again, D-pad to Menu, A presses it; then A on Play again
  const toEnd = async () => {
    await page.evaluate(() => { const s = window.__shunt.settings; s.slots = ['pad', 'cpu', 'off', 'off']; s.padOf = [0, null, null, null]; s.target = 1; s.mode = 'knockout'; window.__shunt.startMatch(); });
    for (let k = 0; k < 60; k++) {
      await page.waitForTimeout(1000);
      const st = await page.evaluate(() => window.__shunt.state);
      if (st === 'race') await page.evaluate(() => window.__shunt.knock(1));
      if (st === 'matchEnd') return true;
    }
    return false;
  };
  const endFocus = () => page.evaluate(() => { const el = document.querySelector('#big .padfocus'); return el ? el.dataset.act : null; });
  if (await toEnd()) {
    await page.waitForTimeout(1600);
    let ef = await endFocus();
    ef === 'again' ? pass('End of match: the highlight sits on Play again') : fail('End of match highlight: ' + ef);
    await tap(15); ef = await endFocus();
    ef === 'menu' ? pass('D-pad right moves it to Menu') : fail('D-pad right on the end screen: ' + ef);
    await tap(0);
    const st = await page.evaluate(() => window.__shunt.state);
    st === 'menu' ? pass('A on Menu goes back to the lobby') : fail('A on Menu left the game in ' + st);
    if (await toEnd()) {
      await page.waitForTimeout(1600);
      await tap(0); await page.waitForTimeout(800);
      const st2 = await page.evaluate(() => window.__shunt.state);
      st2 !== 'matchEnd' && st2 !== 'menu' ? pass('A on Play again starts the next match (' + st2 + ')') : fail('A on Play again left the game in ' + st2);
    } else fail('Second match never ended');
  } else fail('Match never reached the end screen');

  if (errors.length) fail('Console errors:\n  ' + errors.slice(0, 5).join('\n  ')); else pass('No console errors');
} catch (e) { fail(e.message); }
finally { await browser.close(); site.close(); peers.close(); }
done('Pad layout test');
