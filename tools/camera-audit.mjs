// Camera audit: races every track on a stepped clock and checks the race camera several times a second.
// For each check it draws the scene small without the cars, reads the real depth buffer (so bent worlds,
// cut-out leaves and wreckage all count) and asks: can we see each car, and the road ahead of the leader?
//   node build.mjs && node tools/camera-audit.mjs [outDir] [--tracks beach,volcano] [--mode laps|knockout]
//     [--between 0.82-0.9] [--time 200] [--skill 1] [--every 0.4] [--gfx fancy] [--shots 12]
// Writes <outDir>/<track>-<mode>.json (every check), a summary by section, and a picture of each kind of
// flagged moment. Use it after a track or camera change. Not part of npm test (minutes a track in the cloud).
import { launch, startSite, watchErrors } from '../tests/lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const outDir = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'camera-audit-out';
mkdirSync(outDir, { recursive: true });
const TRACKS = opt('tracks', 'beach,starport,dunes,thistle,forest,volcano').split(',');
const mode = opt('mode', 'laps'), raceTime = +opt('time', 200), skill = +opt('skill', 1), every = +opt('every', 0.4);
const gfx = opt('gfx', 'fancy'), maxShots = +opt('shots', 12), between = opt('between', '').split('-').map(Number); // --between 0.82-0.9: pictures all the way through that bit of the lap instead

// runs before the game: a clock we can take over (real time while it loads, then stepped)
function clockHook() {
  const realRaf = window.requestAnimationFrame.bind(window), realNow = performance.now.bind(performance);
  const K = window.__clock = { manual: false, t: 0, q: [], real: realNow };
  performance.now = () => (K.manual ? K.t : realNow());
  window.requestAnimationFrame = fn => {
    if (K.manual) { K.q.push(fn); return 0; }
    return realRaf(t => { if (K.manual) K.q.push(fn); else fn(t); });
  };
  K.take = () => { K.t = realNow(); K.manual = true; };
  K.step = ms => { K.t += ms; const q = K.q; K.q = []; for (const f of q) f(K.t); };
}

// the checker, in the page
function installAudit() {
  const T = window.THREE, s = window.__shunt, R = s.renderer, cam = s.camera, W = 320, H = 180;
  const real = R.render, rt = new T.WebGLRenderTarget(W, H, { depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) });
  const out = new T.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { d: { value: rt.depthTexture } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: '#include <packing>\nuniform sampler2D d; varying vec2 v; void main(){ gl_FragColor = packDepthToRGBA(texture2D(d, v).x); }' }));
  quad.frustumCulled = false; const qs = new T.Scene(); qs.add(quad); const qc = new T.Camera();
  const v = new T.Vector3(), prev = { p: new T.Vector3(), q: new T.Quaternion(), ok: false };
  const A = window.__audit = { rows: [], draw: false, jolts: [] };
  R.render = function () { if (A.draw) return real.apply(R, arguments); };
  const depthAt = (x, y) => { // metres in front of the camera at a screen point
    const i = (Math.min(H - 1, Math.max(0, Math.floor((y + 1) / 2 * H))) * W + Math.min(W - 1, Math.max(0, Math.floor((x + 1) / 2 * W)))) * 4;
    const d = (px[i + 3] + px[i + 2] / 256 + px[i + 1] / 65536 + px[i] / 16777216) / 256; // (alpha holds the big part)
    const n = cam.near, f = cam.far; return n * f / (f - d * (f - n));
  };
  const see = (x, y, z, slack) => { // 1 seen, 0 hidden, -1 off screen
    v.set(x, y, z);
    const B = s.trackId === 'starport' && window.__sp.bend; // Starport is drawn wrapped round the halo (28-starport.js)
    if (B && B.on.value > 0.5) { const a = (v.x - B.c.value.x) / B.r.value, r = B.r.value - (v.y - B.c.value.y); v.x = B.c.value.x + r * Math.sin(a); v.y = B.c.value.y + B.r.value - r * Math.cos(a); }
    v.applyMatrix4(cam.matrixWorldInverse); const dist = -v.z; if (dist < cam.near) return -1;
    v.applyMatrix4(cam.projectionMatrix); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return -1;
    return depthAt(v.x, v.y) < dist - slack ? 0 : 1;
  };
  A.sample = () => {
    const live = s.cars.filter(c => c.active && c.alive && !c.falling); if (!live.length) return null;
    const hid = []; for (const c of s.cars) for (const o of [c.mesh.group, c.mesh.shadow, c.mesh.ring]) if (o && o.visible) { o.visible = false; hid.push(o); }
    const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    const old = R.getRenderTarget();
    R.setRenderTarget(rt); R.clear(); real.call(R, s.scene, cam);
    R.setRenderTarget(out); real.call(R, qs, qc); R.readRenderTargetPixels(out, 0, 0, W, H, px);
    R.setRenderTarget(old); R.shadowMap.autoUpdate = au; for (const o of hid) o.visible = true;
    const N = s.N, sp = s.spacing, lead = live.reduce((a, b) => (b.prog > a.prog ? b : a));
    const cars = live.map(c => {
      const g = c.mesh.group.position, fx = Math.sin(c.h), fz = Math.cos(c.h);
      const pts = [[0, 1.6, 0], [1.6, 1, 0], [-1.6, 1, 0], [0, 1, 1], [0, 1, -1]].map(([a, h, b]) => see(g.x + fx * a + fz * b, g.y + h, g.z + fz * a - fx * b, 2.2));
      const on = pts.filter(q => q >= 0); return { i: c.i, k: c.idx, on: on.length >= 3, vis: on.length ? on.filter(q => q).length / on.length : 0, y: +(g.y).toFixed(1) };
    });
    const road = [10, 20, 30, 40, 55, 70].map(m => { const p = window.__tsuP(((Math.round(lead.idx + m / sp)) % N + N) % N);
      const q = [-3, 0, 3].map(l => see(p.x + p.nx * l, p.y + 0.8, p.z + p.nz * l, 3 + m * 0.03)); const on = q.filter(a => a >= 0); return on.length < 2 ? -1 : +(on.filter(a => a).length / on.length).toFixed(2); });
    // how much of the middle of the picture is something right in front of the lens
    let near = 0, n = 0; for (let y = -0.8; y <= 0.8; y += 0.1) for (let x = -0.8; x <= 0.8; x += 0.1) { n++; if (depthAt(x, y) < 7) near++; }
    const e = cam.position, dir = new T.Vector3(); cam.getWorldDirection(dir);
    const row = { t: +s.raceT.toFixed(2), k: lead.idx, f: +(lead.idx / N).toFixed(4), cars, road, near: +(near / n).toFixed(2), cam: [e.x, e.y, e.z].map(a => +a.toFixed(1)), pitch: +(Math.asin(-dir.y) * 57.3).toFixed(0), dist: +e.distanceTo(lead.mesh.group.position).toFixed(0), fov: +cam.fov.toFixed(0), jolt: A.jolt || 0, joltT: A.joltT, v: +lead.vel.length().toFixed(0), at: [lead.pos.x, lead.pos.z].map(Math.round), dbg: window.__camClear && window.__camClear.dbg() };
    A.jolt = 0; A.rows.push(row); return row;
  };
  // every frame: how sharply the picture turns (degrees in one 1/30 s frame)
  A.tick = () => { if (prev.ok) { const a = prev.q.angleTo(cam.quaternion) * 57.3; if (a > 5 && A.jolts) A.jolts.push([+s.raceT.toFixed(2), +a.toFixed(1), cam.position.toArray().map(Math.round), window.__camClear && +window.__camClear.cam.w.toFixed(2), s.cars.map(c => +(c.y || 0).toFixed(1))]); if (a > (A.jolt || 0)) { A.jolt = +a.toFixed(1); A.joltT = +s.raceT.toFixed(2); } } prev.q.copy(cam.quaternion); prev.ok = true; };
  A.run = (secs, every, between) => { // step until something is wrong or the time's up; returns a flagged row or null
    const end = window.__clock.real() + 20000, n = Math.round(every * 30);
    for (let t = 0; t < secs; t += every) {
      for (let i = 0; i < n; i++) { window.__clock.step(1000 / 30); A.tick(); }
      if (s.state !== 'race') return { state: s.state };
      const r = A.sample(); if (r) { r.bad = A.judge(r); if (between.length > 1 ? r.f > between[0] && r.f < between[1] : r.bad.length) return r; }
      if (window.__clock.real() > end) return { more: true };
    }
    return { more: true };
  };
  A.judge = r => {
    const b = [], lead = r.cars.find(c => c.k === r.k) || r.cars[0];
    if (lead.on && lead.vis < 0.5) b.push('leader hidden');
    if (!lead.on) b.push('leader off screen');
    if (r.cars.some(c => c !== lead && c.on && c.vis < 0.4)) b.push('car hidden');
    const near = r.road.slice(0, 4), hidden = near.filter(q => q >= 0 && q < 0.5).length, off = near.filter(q => q < 0).length;
    if (hidden >= 2) b.push('road hidden');
    if (off >= 2) b.push('road off screen');
    if (r.near > 0.3) b.push('close to lens');
    if (r.jolt > 6) b.push('jolt');
    return b;
  };
}

const site = await startSite(), browser = await launch();
for (const track of TRACKS) {
  const T0 = Date.now(), name = `${track}-${mode}-${skill}${opt('tag', '')}`;
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = watchErrors(page, track, [/peerjs|WebSocket|relay\.metered|ERR_INTERNET|net::/]);
  await page.addInitScript(clockHook);
  await page.goto(site.url + '?live&noauto', { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__shunt && window.__weapons && document.getElementById('menu'), null, { timeout: 240000 });
  await page.evaluate(({ track, mode, skill, gfx }) => {
    const s = window.__shunt; Object.assign(s.settings, { gfx, track, mode, skill, weapons: true, sound: 'off', target: mode === 'laps' ? 3 : 9, slots: ['cpu', 'cpu', 'cpu', 'cpu'] }); s.startMatch();
  }, { track, mode, skill, gfx });
  await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 600000 });
  await page.evaluate(() => window.__clock.take()); await page.evaluate(installAudit);
  const loaded = Date.now();
  let shots = 0; const seen = {};
  for (;;) {
    const r = await page.evaluate(([e, b]) => window.__audit.run(20, e, b), [every, between]);
    const t = await page.evaluate(() => window.__shunt.raceT);
    if (r && r.bad) {
      const at = between.length > 1 ? r.t : Math.floor(r.f * 40), key = r.bad.join('+') + '@' + at;
      if (shots < maxShots && !seen[key]) {
        seen[key] = 1; shots++;
        await page.evaluate(() => { const A = window.__audit; A.draw = true; window.__clock.step(0.001); A.draw = false; });
        await page.screenshot({ path: join(outDir, `${name}-${r.t}s-f${r.f.toFixed(3)}-${r.bad.join('_').replace(/ /g, '-') || 'ok'}.jpg`), type: 'jpeg', quality: 75, timeout: 120000 });
      }
    }
    if (r && r.state) { // between rounds (or over): step on until the next race
      if (r.state === 'matchEnd' || r.state === 'menu') break;
      await page.evaluate(() => { for (let i = 0; i < 300 && window.__shunt.state !== 'race' && window.__shunt.state !== 'matchEnd'; i++) window.__clock.step(1000 / 30); });
    }
    const n = await page.evaluate(() => window.__audit.rows.length); if (n * every > raceTime || Date.now() - T0 > 25 * 60000) break;
  }
  const rows = await page.evaluate(() => window.__audit.rows);
  writeFileSync(join(outDir, name + '.json'), JSON.stringify(rows));
  const jolts = await page.evaluate(() => window.__audit.jolts); if (jolts.length) console.log('jolts (time, degrees in a frame, camera, gate duck, car heights): ' + jolts.slice(0, 12).map(j => JSON.stringify(j)).join(' '));
  const tally = {}; for (const r of rows) for (const b of r.bad || []) { const k = b + ' ' + (Math.floor(r.f * 50) / 50).toFixed(2); tally[k] = (tally[k] || 0) + 1; }
  console.log(`\n${name}: ${rows.length} checks, ${rows.filter(r => (r.bad || []).length).length} flagged, load ${Math.round((loaded - T0) / 1000)}s, total ${Math.round((Date.now() - T0) / 1000)}s, errors ${errors.length} ${errors.slice(0, 2).join(' | ')}`);
  for (const [k, n] of Object.entries(tally).sort((a, b) => a[0].localeCompare(b[0]))) if (n > 1) console.log('  ' + k + '  x' + n);
  await page.close();
}
await browser.close(); site.close();
