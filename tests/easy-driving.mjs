// Driving help for kids (Quentin, 12-22): autopilot drives itself, reloads and fires on any button; easy steers round
// the bends with no input; both are harder to shove, spin and knock out; normal is untouched; relaxed pace is slower.
//   node build.mjs && node tests/easy-driving.mjs               everything, on Tsunami Beach
//   node tests/easy-driving.mjs volcano dunes        only the hands-off drive, on these tracks
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';
const only = process.argv.slice(2), tracks = only.length ? only : ['beach'];
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'game', [/peerjs|WebSocket|relay\.metered|ERR_|net::/]);
const check = (ok, t, d) => ok ? pass(t) : fail(t + ' ' + JSON.stringify(d));
await page.addInitScript(() => {
  const pad = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  navigator.getGamepads = () => [pad, null, null, null]; window.__pad = pad;
  window.__set = (i, v) => { pad.buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v }; };
});
const start = o => page.evaluate(async o => {
  const s = window.__shunt, S = s.settings; S.gfx = 'low'; S.sound = 'off'; S.track = o.track; S.mode = o.mode || 'laps'; S.weapons = !!o.weapons; S.skill = 0; S.target = 5; S.pace = o.pace || 'normal'; S.gunner = false;
  S.slots = o.slots || ['pad', 'cpu', 'cpu', 'off']; S.padOf = [0, null, null, null]; S.helpOf = [o.help, 'normal', 'normal', 'normal']; s.startMatch();
}, o).then(() => waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race never started'));
// drive for some seconds of game time and report car 0
const drive = secs => page.evaluate(async secs => {
  const s = window.__shunt, c = s.cars[0], t0 = s.raceT, p0 = c.prog; let outs = 0, was = true, top = 0; const v = [];
  while (s.raceT - t0 < secs && s.state === 'race') { await new Promise(r => requestAnimationFrame(r)); if (!c.alive && was) outs++; was = c.alive; const sp = c.vel.length(); v.push(sp); top = Math.max(top, sp); }
  v.sort((a, b) => a - b); return { m: Math.round((c.prog - p0) * s.spacing), outs, secs: +(s.raceT - t0).toFixed(1), median: +(v[v.length >> 1] || 0).toFixed(1), top: +top.toFixed(1), state: s.state };
}, secs);
try {
  await page.goto(site.url + '?live');
  await waitFor(page, () => window.__shunt && window.__easy && document.querySelectorAll('#slots > *').length >= 4, null, 60000, 'game never loaded');

  // lobby
  const lobby = await page.evaluate(() => {
    const S = window.__shunt.settings; S.slots = ['pad', 'keys', 'cpu', 'cpu']; S.padOf = [0, null, null, null]; window.__easy.cycleHelp(0, 1);
    const rows = [...document.querySelectorAll('#slots > .slot')].map(e => (e.querySelector('.st-help') || {}).textContent || '');
    const one = S.helpOf[0]; const nx = document.querySelector('.help-next'); if (nx) nx.click();
    const two = S.helpOf[0], slot = S.slots[0]; document.getElementById('btnPace').click();
    const pace = document.getElementById('optPace').textContent; document.getElementById('btnPace').click();
    S.slots[0] = 'cpu'; window.__easy.cycleHelp(1, 1); return { rows, one, two, slot, pace, freed: S.helpOf[0], other: S.helpOf[1] };
  });
  check(/Easy/.test(lobby.rows[0]) && /Normal/.test(lobby.rows[1]) && !lobby.rows[2] && lobby.one === 'easy' && lobby.other === 'easy', 'Each player card has its own driving help, computer cards have none', lobby);
  check(lobby.pace === 'Relaxed', 'Race pace switches to Relaxed in Settings', lobby);
  check(lobby.freed === 'normal', 'A card handed back to the computer goes back to Normal', lobby);

  for (const track of tracks) for (const help of ['auto', 'easy']) {
    await start({ track, help, weapons: false });
    const r = await drive(40);
    check(r.m > 450 && r.outs <= (track === 'beach' ? 0 : 2), `${track}, ${help}: with nobody touching the pad the car gets round (${r.m} m in ${r.secs} s, out ${r.outs} times)`, r);
  }

  if (!only.length) {
  // normal is untouched: hands off means it stays put
  await start({ track: tracks[0], help: 'normal', weapons: false });
  const still = await page.evaluate(async () => { const s = window.__shunt, c = s.cars[0], t0 = s.raceT; let best = 0; while (s.raceT - t0 < 2) { await new Promise(r => requestAnimationFrame(r)); best = Math.max(best, Math.abs(c.sndThr || 0), Math.abs(c.steer || 0)); } return best; });
  check(still === 0, 'Normal: hands off the pad, the car does not drive itself', still);

  // autopilot: reload, then any button fires, also with the trigger already held
  await start({ track: tracks[0], help: 'auto', weapons: true });
  const fire = await page.evaluate(async () => {
    const s = window.__shunt, W = window.__weapons, c = s.cars[0], out = {}, frame = () => new Promise(r => requestAnimationFrame(r));
    const until = async (f, secs) => { const t0 = s.raceT; while (!f() && s.raceT - t0 < secs && s.state === 'race') await frame(); return f(); };
    c.item = null; const t0 = s.raceT; out.reloaded = await until(() => !!c.item, 9); out.after = +(s.raceT - t0).toFixed(1);
    for (const b of [0, 7, 5]) { W.giveItem(c, 'missile'); await frame(); window.__set(b, 1); out['b' + b] = await until(() => !c.item, 0.4); window.__set(b, 0); await until(() => false, 0.2); c.item = null; }
    window.__set(7, 1); await until(() => false, 0.3); W.giveItem(c, 'missile'); c.helpHeld = 0; window.__set(0, 1); out.both = await until(() => !c.item, 0.4); window.__set(0, 0);
    W.giveItem(c, 'missile'); out.held = await until(() => !c.item, 1.5); window.__set(7, 0); await until(() => false, 0.2);
    W.giveItem(c, 'mine'); await frame(); window.__set(0, 1); out.mine = await until(() => c.ammo < 2, 0.4); window.__set(0, 0);
    return out;
  });
  check(fire.reloaded, `Autopilot gets a new weapon by itself (${fire.after} s)`, fire);
  check(fire.b0 && fire.b7 && fire.b5 && fire.both && fire.held && fire.mine, 'Autopilot: A, RB or the trigger fires, pressed fresh, together or held', fire);

  // tougher, against the same thing done to a normal car
  const hit = async help => { await start({ track: tracks[0], help, weapons: true, mode: 'knockout' }); return page.evaluate(async () => {
    const s = window.__shunt, c = s.cars[0], frame = () => new Promise(r => requestAnimationFrame(r)); while (s.raceT < 1) await frame();
    c.shield = 0; const x = c.vel.x; window.__easy.shove(0, 1, 0, 20, 0, 0.6); const shove = c.vel.x - x; await frame(); const spin = c.spin; c.spin = 0;
    let n = 0; const seen = []; for (; n < 6 && c.alive && s.state === 'race'; n++) { window.__easy.knockOut(0, 'test'); seen.push([c.alive, c.falling, c.mesh.group.visible]); await frame(); }
    return { shove: +shove.toFixed(1), spin: +spin.toFixed(2), outAfter: n, alive: c.alive, seen }; }); };
  const soft = await hit('easy'), hard = await hit('normal');
  check(soft.shove < hard.shove * 0.5 && soft.spin <= 0.1 && hard.spin > 0.4, `Helped cars are shoved less (${soft.shove} against ${hard.shove}) and barely spin`, { soft, hard });
  check(soft.outAfter === 3 && !soft.alive && hard.outAfter === 1, 'Helped cars are rescued twice before a knock-out counts; normal cars go out first time', { soft, hard });

  // relaxed pace: computer cars run slower
  const speed = async pace => { await start({ track: tracks[0], help: 'auto', weapons: false, pace }); return drive(15); };
  const n = await speed('normal'), q = await speed('relaxed');
  check(q.median < n.median * 0.93, `Relaxed pace is slower (${q.median} against ${n.median} m/s)`, { n, q });

  // pause screen
  const y = await page.evaluate(async () => { const S = window.__shunt.settings, w = ms => new Promise(r => setTimeout(r, ms)), tap = async b => { window.__set(b, 1); await w(300); window.__set(b, 0); await w(300); }; await tap(9); const st = window.__shunt.state, a = S.helpOf[0]; await tap(3); const b = S.helpOf[0]; await tap(9); return { st, a, b, end: window.__shunt.state }; });
  check(y.st === 'paused' && y.a !== y.b && y.end === 'race', 'Y on the pause screen changes your own driving help mid-race', y);
  }
} catch (e) { fail(e.message); }
if (errors.length) fail('Errors: ' + errors.slice(0, 5).join(' | ')); else pass('No errors in the browser console');
await browser.close(); site.close();
done('Driving help test');
