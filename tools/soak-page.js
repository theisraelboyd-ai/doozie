// In-page half of tools/soak.mjs, injected before the game loads (never shipped).
// A pretend clock lets the game run as fast as the computer can work it out, most frames skip the actual
// drawing (that is what's slow in software graphics), and everything put on the graphics card is counted.
(() => {
  const K = window.__soak = { fast: false, step: 1 / 40, every: 150, frames: 0, vt: 0, errs: {}, tex: 0, texN: 0, buf: 0, bufN: 0, progN: 0, made: 0, inRace: 0 };
  // ----- clock -----
  const realNow = performance.now.bind(performance), RD = Date.now.bind(Date), realSet = window.setTimeout.bind(window), realClear = window.clearTimeout.bind(window);
  const t0 = realNow(), d0 = RD();
  let lastReal = t0, vt = t0;
  const loading = () => { const w = window.__warm; return !window.__shunt || (w && w.WARM && w.WARM.busy); };
  K.loading = loading;
  performance.now = () => (K.fast ? vt : (vt = Math.max(vt, vt + (realNow() - lastReal)), lastReal = realNow(), vt));
  Date.now = () => d0 + (performance.now() - t0);
  const q = new Map(); let qid = 1, posted = false; const ch = new MessageChannel();
  const timers = new Map(); let tid = 1e6;
  window.requestAnimationFrame = f => { const id = qid++; q.set(id, f); kick(); return id; };
  window.cancelAnimationFrame = id => q.delete(id);
  window.setTimeout = (f, ms = 0, ...a) => { if (!K.fast) return realSet(f, ms, ...a); const id = tid++; timers.set(id, { at: vt + (+ms || 0), f, a }); return id; };
  window.clearTimeout = id => { if (!timers.delete(id)) realClear(id); };
  function kick() { if (posted) return; posted = true; if (K.fast && !loading()) ch.port2.postMessage(0); else realSet(run, 16); }
  function run() {
    posted = false;
    if (K.fast) { const r = realNow(); vt += loading() ? Math.max(1, r - lastReal) : K.step * 1000; lastReal = r; } else performance.now();
    if (timers.size) for (const [id, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= vt && timers.delete(id)) { try { t.f(...t.a); } catch (e) { reportError(e); } }
    K.frames++; const fs = [...q.values()]; q.clear();
    for (const f of fs) { try { f(vt); } catch (e) { reportError(e); } }
    if (K.onFrame) { try { K.onFrame(); } catch (e) { reportError(e); } }
    if (q.size) kick();
  }
  ch.port1.onmessage = run;
  addEventListener('error', e => { const k = String(e.message) + ' @ ' + String(e.error && e.error.stack || '').split('\n').slice(1, 4).map(x => x.trim().replace(/https?:\S*\//, '')).join(' < '); K.errs[k] = (K.errs[k] || 0) + 1; });
  addEventListener('unhandledrejection', e => { const k = 'promise: ' + String(e.reason && e.reason.message || e.reason); K.errs[k] = (K.errs[k] || 0) + 1; });
  // ----- graphics card -----
  // K.thin: normal clock, but only one frame in K.every is drawn (several games sharing one computer)
  const G = WebGL2RenderingContext.prototype, show = () => !(K.fast || K.thin) || (loading() && !K.thin) || K.frames % K.every === 0;
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const b = G[n]; G[n] = function () { if (show()) return b.apply(this, arguments); }; }
  const sz = new Map(), bz = new Map(), bound = new Map(), bb = new Map(); let unit = 0;
  const wrap = (n, after) => { const b = G[n]; G[n] = function () { const r = b.apply(this, arguments); after.call(this, arguments, r); return r; }; };
  const setT = (t, n) => { if (!t) return; K.tex += n - (sz.get(t) || 0); sz.set(t, n); };
  wrap('activeTexture', a => { unit = a[0]; });
  wrap('bindTexture', a => { bound.set(unit + ':' + a[0], a[1]); });
  wrap('createTexture', (a, r) => { sz.set(r, 0); K.texN++; });
  wrap('deleteTexture', a => { if (a[0] && sz.has(a[0])) { K.tex -= sz.get(a[0]); sz.delete(a[0]); K.texN--; } });
  const bpp = f => ({ 0x881A: 8, 0x8814: 16, 0x8C43: 4, 0x8058: 4, 0x8229: 1, 0x822B: 2, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x822D: 2, 0x822F: 4 }[f] || 4);
  const cur = tg => bound.get(unit + ':' + (tg >= 0x8515 && tg <= 0x851A ? 0x8513 : tg));
  wrap('texStorage2D', a => { let n = 0, w = a[3], h = a[4]; for (let i = 0; i < a[1]; i++) { n += w * h * bpp(a[2]); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } setT(cur(a[0]), n * (a[0] === 0x8513 ? 6 : 1)); });
  wrap('texImage2D', a => { if (a[1] !== 0) return; let w = a[3], h = a[4]; const s = a[a.length - 1]; if (a.length < 9) { w = (s && (s.videoWidth || s.naturalWidth || s.width)) || 0; h = (s && (s.videoHeight || s.naturalHeight || s.height)) || 0; } setT(cur(a[0]), w * h * bpp(a[2]) * 1.33); });
  wrap('createBuffer', (a, r) => { bz.set(r, 0); K.bufN++; });
  wrap('bindBuffer', a => { bb.set(a[0], a[1]); });
  wrap('bufferData', a => { const b = bb.get(a[0]); if (!b) return; const n = typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0; K.buf += n - (bz.get(b) || 0); bz.set(b, n); });
  wrap('deleteBuffer', a => { if (a[0] && bz.has(a[0])) { K.buf -= bz.get(a[0]); bz.delete(a[0]); K.bufN--; } });
  wrap('linkProgram', () => { K.progN++; if (window.__shunt && window.__shunt.state === 'race') K.inRace++; });
  // ----- four pretend controllers -----
  const pads = [0, 1, 2, 3].map(i => ({ id: 'Soak pad ' + i, index: i, connected: false, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), timestamp: 0 }));
  K.pads = pads; navigator.getGamepads = () => pads.map(p => (p.connected ? p : null));
  K.set = (p, i, v) => { p.buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v }; };
  // a small child on a pad: gas mostly held, wild steering, mashing fire and boost, sometimes reversing,
  // sometimes putting the pad down; with 'all' it also hits every other button, in menus and races alike
  K.kids = (mode) => {
    const st = pads.map(() => ({ t: 0, k: 'go', s: 0 }));
    K.kidTick = () => pads.forEach((p, i) => {
      if (!p.connected) return; const s = st[i], S = window.__shunt; if (!S) return;
      s.t -= K.step; if (s.t <= 0) { s.t = 0.2 + Math.random() * 1.5; const r = Math.random(); s.k = r < 0.72 ? 'go' : r < 0.84 ? 'back' : r < 0.9 ? 'idle' : r < 0.95 ? 'both' : 'spin'; s.s = Math.random() * 2 - 1; }
      // steer roughly down the road most of the time, or races never leave the grid
      const c = S.cars[S.settings.padOf.indexOf(i)]; let steer = s.s;
      if (c && c.active && s.k === 'go' && S.N) { const a = S.trackPoint(c.idx + 14, 0), want = Math.atan2(a.x - c.pos.x, a.z - c.pos.z); let d = want - c.h; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; if (i !== 3) steer = Math.max(-1, Math.min(1, -d * 2)) + s.s * 0.35; }
      p.axes[0] = Math.max(-1, Math.min(1, s.k === 'spin' ? 1 : steer)); p.axes[1] = mode === 'all' ? Math.random() * 2 - 1 : 0;
      K.set(p, 7, s.k === 'go' || s.k === 'both' || s.k === 'spin' ? 1 : 0); K.set(p, 6, s.k === 'back' || s.k === 'both' ? 1 : 0);
      K.set(p, 0, Math.random() < 0.25 ? 1 : 0); K.set(p, 2, Math.random() < 0.15 ? 1 : 0); K.set(p, 4, s.k === 'go' && (s.d = Math.random() < 0.03 ? !s.d : s.d) ? 1 : 0); // LB: drifts held for a second or so
      if (mode === 'all') { for (const b of [1, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15]) K.set(p, b, Math.random() < 0.02 ? 1 : 0); if (Math.random() < 0.0004) { p.connected = false; realSet(() => { p.connected = true; }, 300); } }
    });
  };
})();
