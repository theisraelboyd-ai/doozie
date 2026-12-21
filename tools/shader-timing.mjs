// Shader timing on a real machine (12-21: Volcano Run took over a minute to load on the K16).
// Opens the game in the machine's own Chrome (real graphics card), starts a race and times every shader
// program: how long the graphics driver takes from link to ready, and what it belongs to. Then it plays
// 15 s of the race and counts programs built mid-race (each one is a stutter).
//   npm i playwright            (once, in any folder; it uses the installed Chrome, no browser download)
//   node shader-timing.mjs [track] [gfx] [angle] [url]
//     track: volcano (default) | beach | starport | dunes | thistle | forest
//     gfx:   fancy (default) | normal | low
//     angle: default | d3d11 | gl | vulkan | d3d9   (Chrome's graphics back-end, --use-angle)
//     url:   default the live game
// Prints a plain report; nothing is saved.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [track = 'volcano', gfx = 'fancy', angle = 'default', url = 'https://theisraelboyd-ai.github.io/doozie/'] = process.argv.slice(2);
const args = ['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--ignore-gpu-blocklist'];
if (angle !== 'default') args.push('--use-angle=' + angle);
const ch = process.env.PW_CHANNEL || 'chrome', browser = await chromium.launch({ channel: ch === 'none' ? undefined : ch, executablePath: process.env.PW_CHROMIUM || undefined, headless: !!process.env.HEADLESS, args: process.env.HEADLESS ? args.concat(['--use-gl=swiftshader', '--enable-unsafe-swiftshader']) : args });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, now = () => performance.now();
  const T = window.__st = { progs: [], shaders: new Map(), syncMs: 0, longest: 0, frames: [] };
  const oSrc = P.shaderSource; P.shaderSource = function (s, src) { T.shaders.set(s, src); return oSrc.call(this, s, src); };
  const oAtt = P.attachShader; P.attachShader = function (p, s) { (p.__sh || (p.__sh = [])).push(s); return oAtt.call(this, p, s); };
  const oLink = P.linkProgram; P.linkProgram = function (p) {
    const src = (p.__sh || []).map(s => T.shaders.get(s) || '').join('\n'), m = src.match(/#define SHADER_NAME (.*)/);
    const e = { name: m ? m[1].trim() : '?', len: src.length, t0: now(), ready: null, p, gl: this };
    p.__e = e; T.progs.push(e);
    const t = now(); oLink.call(this, p); T.syncMs += now() - t; return;
  };
  // any call that has to wait for the driver: time it (this is what freezes the page)
  const oGP = P.getProgramParameter; P.getProgramParameter = function (p, k) {
    const t = now(), r = oGP.call(this, p, k), d = now() - t; T.syncMs += d; T.longest = Math.max(T.longest, d);
    if (p && p.__e && p.__e.ready == null && (k === 0x91B1 ? r : k === this.LINK_STATUS)) p.__e.ready = now();
    if (p && p.__e) p.__e.wait = (p.__e.wait || 0) + d;
    return r;
  };
  for (const f of ['getShaderInfoLog', 'getProgramInfoLog', 'getShaderParameter', 'getActiveUniform', 'getUniformLocation']) {
    const o = P[f]; P[f] = function () { const t = now(), r = o.apply(this, arguments); const d = now() - t; T.syncMs += d; T.longest = Math.max(T.longest, d); return r; };
  }
  let last = 0; const fr = t => { if (last) T.frames.push(t - last); last = t; requestAnimationFrame(fr); }; requestAnimationFrame(fr);
});
const t0 = Date.now();
await page.goto(url + '?noMusicFiles');
await page.waitForFunction(() => window.__shunt && window.__warm, null, { timeout: 120000 });
const info = await page.evaluate(() => { const gl = window.__shunt.renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
  return { gpu: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?', parallel: !!gl.getExtension('KHR_parallel_shader_compile'), build: document.title, booted: window.__st.progs.length }; });
console.log(`Chrome graphics: ${info.gpu}\nparallel shader compile: ${info.parallel ? 'yes' : 'NO'}\npage up in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${info.booted} programs at boot`);
await page.evaluate(([t, g]) => { const s = window.__shunt; window.__st.mark = window.__st.progs.length; window.__st.tStart = performance.now(); s.settings.gfx = g; s.settings.track = t; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.target = 99; s.settings.slots = ['keys', 'ai', 'ai', 'ai']; s.startMatch(); }, [track, gfx]);
await page.waitForFunction(() => window.__warm.last, null, { timeout: 600000, polling: 500 });
await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 600000, polling: 500 });
const a = await page.evaluate(() => { const T = window.__st; return { warm: window.__warm.last, startToRace: Math.round(performance.now() - T.tStart), n: T.progs.length - T.mark, frameMax: Math.round(Math.max(0, ...T.frames.slice(-400))) }; });
console.log(`\n${track} on ${gfx}: start -> race ${(a.startToRace / 1000).toFixed(1)} s; warm-up ${JSON.stringify(a.warm)}; ${a.n} programs built; longest frame ${a.frameMax} ms`);
await page.evaluate(() => { window.__st.mark2 = window.__st.progs.length; window.__st.frames.length = 0; });
await page.waitForTimeout(15000);
const r = await page.evaluate(() => {
  const T = window.__st, list = T.progs.slice(T.mark).map((e, i) => ({ name: e.name, len: e.len, ms: e.ready != null ? Math.round(e.ready - e.t0) : -1, wait: Math.round(e.wait || 0), mid: i >= T.mark2 - T.mark }));
  return { list, sync: Math.round(T.syncMs), longest: Math.round(T.longest), frameMax: Math.round(Math.max(0, ...T.frames)), mid: list.filter(x => x.mid).length };
});
console.log(`15 s of racing: ${r.mid} programs built mid-race, longest frame ${r.frameMax} ms; total time the page waited on the driver ${(r.sync / 1000).toFixed(1)} s (longest single wait ${r.longest} ms)`);
console.log('\nSlowest programs (link -> ready ms, page wait ms, source size, name):');
for (const e of r.list.sort((x, y) => y.ms - x.ms).slice(0, 25)) console.log(`  ${String(e.ms).padStart(7)} ${String(e.wait).padStart(7)} ${String(e.len).padStart(7)}  ${e.name}${e.mid ? '  (mid-race)' : ''}`);
const byName = {}; for (const e of r.list) { const k = e.name; byName[k] = byName[k] || { n: 0, ms: 0 }; byName[k].n++; byName[k].ms += Math.max(0, e.ms); }
console.log('\nBy name (count, summed ms):'); for (const [k, v] of Object.entries(byName).sort((x, y) => y[1].ms - x[1].ms).slice(0, 15)) console.log(`  ${String(v.n).padStart(3)} ${String(v.ms).padStart(8)}  ${k}`);
await browser.close();
