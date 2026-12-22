// Several controllers at once (Quentin 12-22, after the kids' first go): one master runs the lobby, the others
// get in line and are given cars; names and colours are changed from the pad; names show over the cars.
// Run node build.mjs first. SHOTS=folder saves pictures.
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer(), browser = await launch(), shots = process.env.SHOTS;
try {
  const page = await browser.newPage({ viewport: shots ? { width: 1920, height: 1080 } : { width: 1280, height: 720 } });
  const errors = watchErrors(page, 'game');
  await page.addInitScript(() => {
    const pads = [0, 1, 2, 3].map(index => ({ id: 'Test pad ' + index, index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 }));
    navigator.getGamepads = () => pads.map(p => p.connected ? p : null);
    window.__pads = pads; window.__press = (p, b, on) => { pads[p].buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
  });
  const open = async () => { await page.goto(`${site.url}?peerhost=127.0.0.1&peerport=${peers.port}`); await waitFor(page, () => window.__players && document.querySelectorAll('#slots > .slot').length === 4, null, 40000, 'menu did not appear'); await page.evaluate(() => { const s = window.__shunt.settings; s.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.gfx = 'low'; const R = window.__shunt.renderer; window.__draw = R.render; R.render = () => {}; }); }; // the lobby checks don't need the 3D picture, which is slow without a graphics card
  await open();
  // held for just two frames, however slow the machine, so nothing counts as holding the button down
  const tap = (p, b) => page.evaluate(async ([p, b]) => { const f = () => new Promise(r => requestAnimationFrame(r)); window.__press(p, b, true); await f(); await f(); window.__press(p, b, false); await f(); await f(); }, [p, b]);
  const S = () => page.evaluate(() => { const s = window.__shunt.settings, R = window.__players; return { slots: [...s.slots], padOf: [...s.padOf], track: s.track, mode: s.mode, car: [...s.carOf], voice: [...s.voiceOf], queue: [...R.rule.queue], master: R.rule.master, looks: R.looks, state: window.__shunt.state, focus: [...document.querySelectorAll('#slots > .slot')].findIndex(e => e.classList.contains('padfocus')), row: (document.querySelector('.st-row.on') || { dataset: {} }).dataset.row || '' }; });
  const check = (ok, good, bad) => ok ? pass(good) : fail(bad);
  const shot = async n => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
  const A = 0, B = 1, X = 2, LB = 4, RB = 5, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;

  // pad 3 (index 2) presses first: it's the master and gets a car; the others wait in line
  await tap(2, A); await tap(0, A); await tap(3, A); await tap(1, A);
  let s = await S();
  check(s.master === 2 && s.padOf[0] === 2 && s.slots[0] === 'pad', 'The first controller to press A runs the menu and drives car 1', 'After the first presses: ' + JSON.stringify([s.master, s.slots, s.padOf]));
  check(s.queue.join() === '0,3,1' && s.slots.filter(t => t === 'pad').length === 1, 'The other three wait in line, in the order they pressed', 'Line is ' + s.queue.join());
  await shot('1-line');

  // nobody but the master can change anything
  const before = JSON.stringify([s.slots, s.track, s.mode, s.car, s.voice, s.looks, s.focus]);
  for (const b of [LEFT, RIGHT, UP, DOWN, LB, RB, X, A, START]) await tap(0, b);
  s = await S();
  check(JSON.stringify([s.slots, s.track, s.mode, s.car, s.voice, s.looks, s.focus]) === before && s.state === 'menu', 'Another controller pressing everything changes nothing and does not start the race', 'A waiting controller changed something');

  // X on a card gives it to the next in line, and the highlight moves on
  for (let k = 0; k < 4 && (await S()).focus !== 1; k++) await tap(2, RIGHT);
  await tap(2, X); await tap(2, X); await tap(2, X);
  s = await S();
  check(s.padOf.join() === '2,0,3,1' && !s.queue.length, 'X, X, X gives cars 2, 3 and 4 to the line in order', 'Cars went to ' + s.padOf.join());

  // a seated driver still can't change things; B doesn't drop their car
  await tap(0, B); await tap(0, RB); await tap(0, START);
  const s2 = await S();
  check(s2.padOf.join() === s.padOf.join() && s2.car.join() === s.car.join() && s2.state === 'menu', "A seated player's B, RB and START do nothing in the lobby", 'A seated player changed something');

  // open card 2: type a name, pick a colour, swap the driver
  while ((await S()).focus !== 1) await tap(2, LEFT);
  await tap(2, A); s = await S();
  check(s.row === 'name', 'A on a card opens it on the name', 'Card opened on ' + s.row);
  await shot('2-card');
  await tap(2, A);
  // L = second row, second key; then I, L, Y
  const type = async word => { const rows = ['ABCDEFGHIJ', 'KLMNOPQRST', "UVWXYZ-' <"]; for (const ch of word) { const r = rows.findIndex(q => q.includes(ch)), c = rows[r].indexOf(ch); for (let k = 0; k < 14; k++) { const at = await page.evaluate(() => [window.__players.nameDlg.r, window.__players.nameDlg.c]); if (at[0] === r && at[1] === c) break; await tap(2, at[0] !== r ? DOWN : at[1] < c ? RIGHT : LEFT); } await tap(2, A); } };
  await type('LILY'); await shot('3-typing'); await tap(2, START);
  s = await S();
  check(s.looks[1].name === 'LILY' && s.row === 'paint', 'Typing LILY on the pad names car 2, then moves on to the colour', 'Name is ' + s.looks[1].name + ', line ' + s.row);
  await tap(2, RIGHT); s = await S();
  check(s.looks[1].paint === 4 && new Set(s.looks.map(l => l.paint)).size === 4, 'Right on the colour gives the next one nobody is using (orange)', 'Colours are ' + s.looks.map(l => l.paint));
  await shot('4-colour');
  await tap(2, UP); await tap(2, UP); await tap(2, RIGHT); // name, driver, next controller
  s = await S();
  const mid = s.padOf.join();
  await tap(2, A); s = await S();
  check(mid === '2,0,3,1' && s.padOf.join() !== mid && new Set(s.padOf).size === 4 && s.looks[1].name === 'LILY', 'Picking another controller on the Driver line swaps the two, only once A is pressed, and the name stays on the card', `Drivers ${mid} -> ${s.padOf.join()}`);

  // names and colours are remembered
  await open(); s = await S();
  await page.evaluate(() => { window.__shunt.settings.slots = ['cpu', 'pad', 'cpu', 'cpu']; window.__shunt.settings.padOf = [null, 0, null, null]; });
  await tap(0, A); s = await S();
  check(s.looks[1].name === 'LILY' && s.looks[1].paint === 4, 'The name and colour are still there after a restart', 'After a restart: ' + s.looks[1].name);
  check(s.looks[0].name === 'RED', 'Computer cars go by their colour', 'Computer car is called ' + s.looks[0].name);

  // START with somebody still waiting: told once, then it goes
  await page.evaluate(() => { const S = window.__shunt.settings; S.track = 'beach'; S.weapons = false; window.__shunt.tuning.ko.maxGap = 0; });
  await tap(3, A); await tap(0, START); const held = (await S()).state;
  await tap(0, START); await page.waitForFunction(() => window.__shunt.state !== 'menu', null, { timeout: 30000 }).catch(() => {}); s = await S(); // (the music may still be loading)
  check(held === 'menu' && s.state !== 'menu', 'START warns once that a controller has no car, then starts', `START: ${held}, then ${s.state}`);
  await page.evaluate(() => { window.__shunt.renderer.render = window.__draw; });
  await waitFor(page, () => window.__shunt.state === 'race', null, 90000, 'the race never began');
  await waitFor(page, () => [...document.querySelectorAll('#nameTags div')].some(e => e.style.display === 'block'), null, 15000, 'no name over any car');
  const tags = await page.evaluate(() => [...document.querySelectorAll('#nameTags div')].filter(e => e.style.display === 'block').map(e => e.textContent));
  check(tags.join() === 'LILY', 'LILY shows over her car, and nothing over the computer cars', 'Names over cars: ' + tags.join());
  const paint = await page.evaluate(() => ({ car: window.__shunt.cars[1].mesh.group.userData.styled.color, want: window.__players.looks[1].hex, hud: document.querySelector('#card1 .nm').textContent }));
  check(paint.car === paint.want && /LILY/.test(paint.hud), 'Her car is painted the new colour and her score card says LILY', JSON.stringify(paint));
  // pausing: any driver may, but only the master gets the menu
  await page.evaluate(() => { const S = window.__shunt.settings; S.slots = ['pad', 'pad', 'cpu', 'cpu']; S.padOf = [1, 0, null, null]; });
  await tap(1, START); const p1 = (await S()).state; await tap(1, B); await tap(1, RIGHT); await tap(1, A); const p2 = (await S()).state; await tap(1, START); const p3 = (await S()).state;
  check(p1 === 'paused' && p2 === 'paused' && p3 !== 'paused', 'Any driver can pause and carry on, but not quit to the menu', [p1, p2, p3].join());
  // master switched off: hands over
  await tap(0, START); await page.evaluate(() => { window.__pads[0].connected = false; });
  const moved = await page.waitForFunction(() => window.__players.rule.master === 1, null, { timeout: 25000 }).then(() => true, () => false);
  check(moved, 'If the master is switched off, the next driver takes over', 'Nobody took over from the master');

  if (errors.length) fail('Console errors:\n  ' + errors.slice(0, 5).join('\n  ')); else pass('No console errors');
} catch (e) { fail(e.message); }
finally { await browser.close(); site.close(); peers.close(); }
done('Controllers and names test');
