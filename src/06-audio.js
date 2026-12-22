// ---------- Audio (Sound lane) ----------
// Everything is synthesised here in code: no samples, no borrowed music.
// Graph: sfxBus ─┬─────────────► masterBus → TV shelf → glue compressor → limiter → speakers
//                └─ reverb send ─► reverb ┘
//        musicBus → musicFilt (muffle: pause, tsunami) → musicDuck (dips under big hits) ┘ (+ reverb send)
// Other files play sounds by name: sfx('bump', car, 0.6). `at` is a car or {x, z} (panned and faded by
// where it is on screen) or nothing (plays in the middle). k = 0..1 strength. Unknown names play a blip.
TUNING.sound = {
  master: 1.6,   // overall level
  music: 0.65,   // music level (12-18: down twice, too much fighting)
  swell: 1.35,   // music lift when the race goes quiet (last two cars, or no action)
  swellQuiet: 8, // seconds with no weapons or chatter before the music lifts (x the mood's own level)
  sfx: 1,        // effects level
  engines: 1,    // engine level
  engineTone: 1600, // how bright the engines are (lower = softer, less buzzy)
  engineBass: 7,     // dB of extra low end on the engines
  blipEvery: 5,      // seconds between a driver's throttle blips and exhaust pops (computer cars about twice as long; 0 = never)
  skids: 1,      // tyre squeal level
  reverb: 0.16,  // how much room the effects sit in
  duck: 0.55,    // how far the music dips under knock-outs and explosions (0 = never)
  boost: 0.7,    // level of the code-built boost whumf (only heard with boostRec 0)
  boostRec: 1,   // 1 = Quentin's recorded boost (12-21 remake: motorbike growl); 0 = the code-built whumf
};
TUNING_RANGES.sound = {
  master: [0.2, 3, 0.05, 'Sound: overall level'], music: [0, 2, 0.05, 'Sound: music level'], sfx: [0, 2, 0.05, 'Sound: effects level'],
  engines: [0, 2.5, 0.05, 'Sound: engines'], engineTone: [400, 5000, 50, 'Sound: engine brightness'], engineBass: [0, 15, 0.5, 'Sound: engine bass (dB)'], blipEvery: [0, 20, 0.5, 'Sound: revs and pops every (s)'], skids: [0, 2.5, 0.05, 'Sound: tyre squeal'], reverb: [0, 0.6, 0.01, 'Sound: room echo'], swell: [1, 2, 0.05, 'Sound: music lift when quiet'], swellQuiet: [2, 30, 1, 'Sound: quiet seconds before music lifts'],
  duck: [0, 1, 0.05, 'Sound: music dips under big hits'],
  boost: [0, 2, 0.05, 'Sound: boost whoosh level'], boostRec: [0, 1, 1, 'Sound: recorded boost (1) or code-built whumf (0)'],
};
let actx = null, sfxBus = null, musicBus = null, masterBus = null, musicFilt = null, musicDuck = null, verbSend = null, musicVerbSend = null, dryBus = null;
function audioGraph(ctx) {
  // master → speakers: a little low-end lift for TV speakers, a glue compressor, then a hard limiter so pile-ups never clip
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; lim.connect(ctx.destination);
  const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.knee.value = 8; glue.ratio.value = 3.5; glue.attack.value = 0.006; glue.release.value = 0.25; glue.connect(lim);
  const shelf = ctx.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 140; shelf.gain.value = 3; shelf.connect(glue);
  masterBus = ctx.createGain(); masterBus.gain.value = TUNING.sound.master; masterBus.connect(shelf);
  // a small room, made from decaying noise
  const verb = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { const x = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.4 * x); d[i] = lp * Math.pow(1 - x, 2.6) * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1); }
  }
  verb.buffer = ir; const verbOut = ctx.createGain(); verbOut.gain.value = 0.9; verb.connect(verbOut); verbOut.connect(masterBus);
  verbSend = ctx.createGain(); verbSend.gain.value = TUNING.sound.reverb; verbSend.connect(verb);
  musicVerbSend = ctx.createGain(); musicVerbSend.gain.value = 0.2; musicVerbSend.connect(verb);
  sfxBus = ctx.createGain(); sfxBus.connect(masterBus); sfxBus.connect(verbSend);
  dryBus = ctx.createGain(); dryBus.connect(masterBus); // recorded sounds and voices: no added room (Quentin 12-18: they have their own)
  musicDuck = ctx.createGain(); musicDuck.connect(masterBus);
  musicFilt = ctx.createBiquadFilter(); musicFilt.type = 'lowpass'; musicFilt.frequency.value = 20000; musicFilt.Q.value = 0.9; musicFilt.connect(musicDuck);
  musicBus = ctx.createGain(); musicBus.connect(musicFilt); musicBus.connect(musicVerbSend);
}
function audio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' }); /* a little more buffer: fewer audio drop-outs on a busy TV box */ audioGraph(actx); applySoundSetting(); } catch (e) { actx = null; }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

// ----- building blocks -----
let noiseBuf = null, noiseBufCtx = null;
function getNoise() {
  if (!noiseBuf || noiseBufCtx !== actx) {
    noiseBufCtx = actx; const len = actx.sampleRate * 2; noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
const aG = (out, v = 1) => { const g = actx.createGain(); g.gain.value = v; if (out) g.connect(out); return g; };
const aF = (type, f, q, out) => { const n = actx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q != null) n.Q.value = q; if (out) n.connect(out); return n; };
function aO(type, f, t, dur, out) { const o = actx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(out); o.start(t); o.stop(t + dur + 0.02); return o; }
function aN(t, dur, out, rate = 1) { const s = actx.createBufferSource(); s.buffer = getNoise(); s.loop = true; s.playbackRate.value = rate; s.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); return s; }
// attack-decay envelope on a gain (exponential, so it sounds natural; never touches zero)
function aEnv(g, t, a, peak, d, hold = 0) {
  const p = g.gain; p.cancelScheduledValues(t); p.setValueAtTime(0.0001, t);
  p.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.max(0.001, a));
  if (hold) p.setValueAtTime(Math.max(0.0002, peak), t + a + hold);
  p.exponentialRampToValueAtTime(0.0001, t + a + hold + d); return g;
}
function aLfo(f, t, dur, param, depth, type = 'sine') { const d = actx.createGain(); d.gain.value = depth; d.connect(param); return aO(type, f, t, dur, d); }
const aSlide = (param, from, to, t, dur) => { param.setValueAtTime(from, t); param.exponentialRampToValueAtTime(Math.max(1, to), t + dur); };
// soft-clip curve for grit (engines, distorted bass)
const shapeCurves = new Map();
function aShape(drive, out) {
  let c = shapeCurves.get(drive);
  if (!c) { c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * drive) / Math.tanh(drive); } shapeCurves.set(drive, c); }
  const w = actx.createWaveShaper(); w.curve = c; w.oversample = '2x'; if (out) w.connect(out); return w;
}
// FM bell / chime: carrier + one modulator whose depth dies away (music box, ice-cream van, glass)
function aBell(f, t, dur, vol, out, ratio = 3.5, index = 2.2) {
  const g = aEnv(aG(out), t, 0.003, vol, dur);
  const c = aO('sine', f, t, dur, g);
  const depth = actx.createGain(); depth.gain.setValueAtTime(f * index, t); depth.gain.exponentialRampToValueAtTime(Math.max(1, f * index * 0.05), t + dur * 0.5);
  depth.connect(c.frequency); aO('sine', f * ratio, t, dur, depth); return c;
}

// ----- where a sound is: pan + loudness from the shared camera -----
const sndAt = new T.Vector3();
function sndPlace(at) {
  if (!at || typeof camera === 'undefined') return { pan: 0, gain: 1 };
  const x = at.pos ? at.pos.x : at.x, z = at.pos ? at.pos.z : at.z;
  if (!isFinite(x) || !isFinite(z)) return { pan: 0, gain: 1 };
  sndAt.set(x, (at.pos && at.pos.y) || 1, z).project(camera);
  const off = Math.max(Math.abs(sndAt.x), Math.abs(sndAt.y), sndAt.z > 1 ? 3 : 0);
  let gain = off <= 1 ? 1 : 1 / (1 + (off - 1) * 1.6);
  const dc = camera.position.distanceTo(sndAt.set(x, 1, z)), ref = typeof camTarget !== 'undefined' ? Math.max(8, camera.position.distanceTo(camTarget)) : 40;
  gain *= Math.max(0.3, Math.min(1.35, ref / Math.max(1, dc)));
  return { pan: Math.max(-0.85, Math.min(0.85, sndAt.x * 0.75)), gain };
}
function panNode(dest) {
  if (actx.createStereoPanner) { const p = actx.createStereoPanner(); p.connect(dest); return p; }
  const g = actx.createGain(); g.connect(dest); g.pan = { value: 0, setTargetAtTime() {}, setValueAtTime() {} }; return g;
}
function sndOut(at, vol, dry) { // a fresh output for one sound: gain → pan → sfx bus (dry: no reverb)
  const pl = sndPlace(at), p = panNode(dry && dryBus ? dryBus : sfxBus); p.pan.value = pl.pan;
  return aG(p, vol * pl.gain * TUNING.sound.sfx);
}
// dip the music under a big moment
function duckMusic(depth = 1, hold = 0.25, back = 0.9) {
  if (!actx || !musicDuck || !TUNING.sound.duck) return;
  const t = actx.currentTime, p = musicDuck.gain, d = Math.max(0.05, 1 - TUNING.sound.duck * depth);
  p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(d, t + 0.03); p.setValueAtTime(d, t + 0.03 + hold); p.linearRampToValueAtTime(1, t + 0.03 + hold + back);
}

// ----- the old simple calls, still used around the game (now click-free and cheaper) -----
let legacyQuiet = false; // true while a recorded weapon sound stands in for the old beeps
function tone(freq, dur, type = 'square', vol = 0.12, slide = 0) {
  if (!actx || legacyQuiet) return;
  const t = actx.currentTime, g = aEnv(aG(sfxBus), t, 0.004, vol * TUNING.sound.sfx, dur), o = aO(type, freq, t, dur, aF('lowpass', 5200, 0.5, g));
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
}
function noise(dur, vol = 0.2, freq = 800) {
  if (!actx || legacyQuiet) return;
  const t = actx.currentTime, g = aG(sfxBus, vol * TUNING.sound.sfx);
  g.gain.setValueAtTime(vol * TUNING.sound.sfx, t); g.gain.linearRampToValueAtTime(0, t + dur);
  aN(t, dur, aF('lowpass', freq, 0.7, g));
}

// ----- the named sound kit -----
// Each entry: (t, out, k, at) → schedules nodes into `out`. gap = least seconds between two of the same name.
const sfxLast = new Map();
let sfxVoices = 0;
const SFX = {
  // --- menus ---
  'ui.move': { gap: 0.03, v: 1.1, f(t, o) { const g = aEnv(aG(o), t, 0.002, 0.22, 0.07); aO('triangle', 1320, t, 0.08, g).frequency.exponentialRampToValueAtTime(880, t + 0.05); } },
  'ui.select': { v: 0.5, f(t, o) { aBell(784, t, 0.35, 0.25, o, 2, 1.2); aBell(1175, t + 0.07, 0.45, 0.22, o, 2, 1.2); } },
  'ui.back': { v: 0.5, f(t, o) { aBell(880, t, 0.25, 0.2, o, 2, 1); aBell(587, t + 0.07, 0.35, 0.2, o, 2, 1); } },
  'ui.join': { v: 0.6, f(t, o) { [659, 880, 1319].forEach((f, i) => aBell(f, t + i * 0.075, 0.6, 0.2, o, 2, 1.4)); const g = aEnv(aG(o), t, 0.01, 0.06, 0.4); aN(t, 0.45, aF('highpass', 6000, 0.7, g)); } },
  'ui.leave': { v: 0.5, f(t, o) { [784, 587, 392].forEach((f, i) => aBell(f, t + i * 0.08, 0.4, 0.18, o, 2, 1)); } },
  'ui.toggle': { v: 0.45, f(t, o) { const g = aEnv(aG(o), t, 0.002, 0.25, 0.05); aO('square', 2000, t, 0.06, aF('bandpass', 2400, 3, g)); aBell(1046, t + 0.02, 0.2, 0.12, o, 3, 1); } },
  // --- race start ---
  'count.tick': { v: 0.7, f(t, o) { const g = aEnv(aG(o), t, 0.004, 0.3, 0.32, 0.1); const lp = aF('lowpass', 2600, 1, g); aO('square', 440, t, 0.45, lp); aO('sine', 880, t, 0.45, aG(g, 0.4)); } },
  'count.go': { v: 0.8, f(t, o) {
    const g = aEnv(aG(o), t, 0.004, 0.32, 0.9, 0.15); const lp = aF('lowpass', 3200, 1, g); for (const f of [880, 1109, 1319]) aO('sawtooth', f, t, 1.1, aG(lp, 0.33));
    const w = aEnv(aG(o), t, 0.05, 0.18, 0.7); const bp = aF('bandpass', 600, 1.2, w); aSlide(bp.frequency, 500, 4000, t, 0.6); aN(t, 0.8, bp);
  } },
  // --- cars knocking about ---
  bump: { gap: 0.06, v: 1, f(t, o, k) {
    // toy-car crunch: a dull body thud, a plastic clack, and a tinny ring on the hard ones
    const th = aEnv(aG(o), t, 0.003, 0.5 * (0.4 + k), 0.16); const s = aO('sine', 120 + 40 * Math.random(), t, 0.2, th); s.frequency.exponentialRampToValueAtTime(48, t + 0.15);
    const cl = aEnv(aG(o), t, 0.001, 0.45 * (0.3 + k), 0.06 + 0.05 * k); aN(t, 0.14, aF('bandpass', 1200 + 900 * Math.random(), 1.6, cl), 0.8 + 0.4 * Math.random());
    if (k > 0.45) { const r = aEnv(aG(o), t, 0.001, 0.07 * k, 0.25); aO('square', 1800 + 900 * Math.random(), t, 0.3, aF('bandpass', 3000, 8, r)); aO('square', 2650 + 700 * Math.random(), t, 0.3, aF('bandpass', 3000, 8, r)); }
  } },
  land: { gap: 0.08, v: 0.9, f(t, o, k) {
    const th = aEnv(aG(o), t, 0.003, 0.55 * (0.3 + k), 0.22); const s = aO('sine', 90, t, 0.25, th); s.frequency.exponentialRampToValueAtTime(38, t + 0.2);
    aN(t, 0.12, aF('lowpass', 900, 0.8, aEnv(aG(o), t, 0.002, 0.3 * k, 0.1)));
    if (k > 0.5) { const sp = aEnv(aG(o), t + 0.03, 0.01, 0.08 * k, 0.35); const b = aO('sine', 260, t + 0.03, 0.4, sp); aLfo(16, t + 0.03, 0.4, b.frequency, 60); } // suspension boing
  } },
  scrape: { gap: 0.12, v: 0.6, f(t, o, k) { const g = aEnv(aG(o), t, 0.01, 0.2 * (0.3 + k), 0.22); aN(t, 0.25, aF('bandpass', 2200, 2.5, g), 0.7); aN(t, 0.25, aF('bandpass', 4300, 4, aG(g, 0.5))); } },
  // --- knock-outs: the big moment of the game ---
  'ko.smash': { v: 1, f(t, o, k) {
    duckMusic(1, 0.35, 1.2);
    // a punchy crunch: sharp crack, a falling-filter body, a sub thump, then bits of plastic raining down
    aN(t, 0.05, aF('highpass', 2500, 0.7, aEnv(aG(o), t, 0.001, 0.55, 0.04)));
    const body = aEnv(aG(o), t, 0.004, 0.7, 0.55); const lp = aF('lowpass', 3000, 1.2, body); aSlide(lp.frequency, 3500, 250, t, 0.5); aN(t, 0.6, lp, 0.7);
    const sub = aEnv(aG(o), t, 0.003, 0.9, 0.5); const s = aO('sine', 110, t, 0.55, sub); s.frequency.exponentialRampToValueAtTime(32, t + 0.45);
    for (let i = 0; i < 9; i++) { const st = t + 0.08 + Math.random() * 0.55, g = aEnv(aG(o), st, 0.001, 0.05 + Math.random() * 0.06, 0.05); aO('square', 1500 + Math.random() * 3500, st, 0.06, aF('bandpass', 3000, 5, g)); }
    crowdOoh(t + 0.15, o, 0.6);
  } },
  'ko.fall': { v: 0.9, f(t, o) {
    // the cartoon fall: a slide whistle down, then a far-off crump
    const g = aEnv(aG(o), t, 0.02, 0.16, 0.2, 0.75); const w = aO('sine', 1700, t, 1.0, g); w.frequency.exponentialRampToValueAtTime(260, t + 0.95);
    aLfo(6, t, 1, w.frequency, 25);
    const c = aEnv(aG(o), t + 1.0, 0.01, 0.35, 0.6); aN(t + 1.0, 0.7, aF('lowpass', 500, 1, c)); duckMusic(0.6, 0.2, 1.2); crowdOoh(t + 0.4, o, 0.5);
  } },
  'ko.splash': { v: 0.9, f(t, o) { splash(t, o, 1); duckMusic(0.6, 0.2, 1); crowdOoh(t + 0.2, o, 0.5); } },
  'ko.lost': { v: 0.8, f(t, o) { // left behind off screen: a whoosh away and a pop
    const g = aEnv(aG(o), t, 0.08, 0.3, 0.4); const bp = aF('bandpass', 1800, 1.5, g); aSlide(bp.frequency, 2500, 300, t, 0.45); aN(t, 0.5, bp);
    const p = aEnv(aG(o), t + 0.42, 0.002, 0.4, 0.12); aO('sine', 700, t + 0.42, 0.15, p).frequency.exponentialRampToValueAtTime(140, t + 0.55); duckMusic(0.5, 0.15, 0.8); crowdOoh(t + 0.3, o, 0.4);
  } },
  respawn: { v: 0.6, f(t, o) { const g = aEnv(aG(o), t, 0.15, 0.2, 0.3); const bp = aF('bandpass', 600, 2, g); aSlide(bp.frequency, 400, 5000, t, 0.45); aN(t, 0.5, bp); [523, 784, 1046].forEach((f, i) => aBell(f, t + 0.1 + i * 0.06, 0.4, 0.1, o, 2, 0.8)); } },
  boost: { gap: 0.1, v: 0.9, f(t, o, k) {
    // turbo (12-21 remake): a short, dark "whumf" of air and exhaust. No whistle or whine, nothing above ~1.5 kHz
    // to cut through, under half a second, so it still reads when every car boosts every few seconds
    k *= TUNING.sound.boost;
    const th = aEnv(aG(o), t, 0.004, 0.35 * k, 0.16); aO('sine', 85, t, 0.2, th).frequency.exponentialRampToValueAtTime(42, t + 0.18); // the kick in the back
    const w = aEnv(aG(o), t, 0.03, 1.0 * k, 0.38); const lp = aF('lowpass', 260, 1, w);
    lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(1500, t + 0.12); lp.frequency.exponentialRampToValueAtTime(220, t + 0.45); aN(t, 0.48, lp); // a rush of air
    const r = aEnv(aG(o), t + 0.02, 0.04, 0.07 * k, 0.32); aO('sawtooth', 52, t + 0.02, 0.38, aF('lowpass', 320, 1, r)).frequency.exponentialRampToValueAtTime(70, t + 0.3); // exhaust rumble
    const p = aEnv(aG(o), t, 0.001, 0.22 * k, 0.05); aN(t, 0.06, aF('lowpass', 700, 1, p)); // a little pop
  } },
  'halo.sling': { gap: 0.2, v: 0.9, f(t, o, k, at) { // Starport halo jump: a big slingshot whoomp, then a hum that rises through the flight and peaks as you land
    const T = haloFlight(at); if (at && at.pos) at.sndHalo = { pred: T / haloCal, t0: typeof raceT !== 'undefined' ? raceT : 0 };
    const th = aEnv(aG(o), t, 0.003, 0.8 * k, 0.45); aO('sine', 110, t, 0.5, th).frequency.exponentialRampToValueAtTime(36, t + 0.4);
    const tw = aEnv(aG(o), t, 0.002, 0.18 * k, 0.5); const s = aO('triangle', 180, t, 0.55, aF('lowpass', 2000, 4, tw)); s.frequency.exponentialRampToValueAtTime(70, t + 0.45); aLfo(28, t, 0.55, s.frequency, 25);
    const w = aEnv(aG(o), t, 0.04, 0.45 * k, 1.1); const bp = aF('bandpass', 300, 1.1, w); aSlide(bp.frequency, 250, 3200, t, 0.5); aN(t, 1.3, bp);
    // the long rising hum: for each person's car and for the first car into the jump only (12-22: four cars' hums,
    // each with a swept, wobbling filter, on top of the big swell, made the sound stutter round the U-turns on the K16)
    if (at && !at.human && actx.currentTime - haloHumT < 3) return;
    if (!(at && at.human)) haloHumT = actx.currentTime;
    const hum = aG(o, 0.0001); hum.gain.setValueAtTime(0.0001, t + 0.1); hum.gain.exponentialRampToValueAtTime(0.06 * k, t + Math.min(1.5, T * 0.3)); hum.gain.exponentialRampToValueAtTime(0.14 * k, t + T); hum.gain.exponentialRampToValueAtTime(0.0001, t + T + 0.6);
    const lp = aF('lowpass', 900, 2, hum); for (const [f, d] of [[110, 1], [165, 1.004], [220, 0.997]]) { const h = aO('sawtooth', f * d, t + 0.1, T + 0.7, aG(lp, 0.35)); h.frequency.setValueAtTime(f * d, t + 0.1); h.frequency.exponentialRampToValueAtTime(f * d * 2, t + T); }
    lp.frequency.setValueAtTime(500, t + 0.1); lp.frequency.exponentialRampToValueAtTime(2600, t + T); aLfo(5, t + 0.1, T + 0.7, lp.frequency, 250);
    if (actx.currentTime - haloSwellT > 12) { haloSwellT = actx.currentTime; haloSwell(t, o, T); } // the big swell, once per jump, peaking on the first car's landing
  } },
  'boost.pad': { gap: 0.15, v: 0.8, f(t, o, k) { // Starport chevron pads: an electric zap rising into a whoosh
    const z = aEnv(aG(o), t, 0.005, 0.22 * k, 0.3); const s = aO('sawtooth', 300, t, 0.35, aF('lowpass', 3500, 3, z)); s.frequency.exponentialRampToValueAtTime(1800, t + 0.28); aLfo(45, t, 0.35, s.frequency, 90, 'square');
    const w = aEnv(aG(o), t + 0.04, 0.06, 0.35 * k, 0.45); const bp = aF('bandpass', 800, 1.4, w); aSlide(bp.frequency, 700, 4200, t + 0.04, 0.4); aN(t + 0.04, 0.55, bp);
    aBell(1568, t + 0.02, 0.25, 0.06 * k, o, 2, 0.8); aBell(2349, t + 0.1, 0.3, 0.05 * k, o, 2, 0.8);
  } },
  backfire: { gap: 0.04, v: 0.8, f(t, o, k) { // a crackle and a low thump from the exhaust
    const p = aEnv(aG(o), t, 0.001, 0.35 * (0.4 + k), 0.07); aN(t, 0.08, aF('lowpass', 700 + 900 * Math.random(), 2, p));
    const s = aEnv(aG(o), t, 0.001, 0.45 * k, 0.09); aO('sine', 90 + Math.random() * 30, t, 0.1, s).frequency.exponentialRampToValueAtTime(45, t + 0.08);
    if (Math.random() < 0.5) aN(t + 0.02, 0.03, aF('bandpass', 2500, 2, aEnv(aG(o), t + 0.02, 0.001, 0.12 * k, 0.025)));
  } },
  // --- items and weapons (names agreed with the weapons lane) ---
  pickup: { gap: 0.05, v: 1.1, f(t, o) { // crate cracks open + a sparkle
    const w = aEnv(aG(o), t, 0.001, 0.4, 0.09); aN(t, 0.1, aF('bandpass', 700, 2.5, w)); aO('triangle', 240, t, 0.08, aEnv(aG(o), t, 0.001, 0.2, 0.06));
    for (let i = 0; i < 5; i++) aBell(1200 * Math.pow(1.26, i), t + 0.05 + i * 0.035, 0.3, 0.07, o, 2.4, 1.2);
  } },
  'pickup.reveal': { v: 0.6, f(t, o) { [988, 1319, 1976].forEach((f, i) => aBell(f, t + i * 0.05, 0.5, 0.12, o, 3, 1.5)); } },
  'item.ready': { v: 0.5, f(t, o) { aBell(1568, t, 0.3, 0.14, o, 2, 1); aBell(2093, t + 0.06, 0.4, 0.12, o, 2, 1); } },
  'fire.missile': { v: 0.8, f(t, o) { launch(t, o, 1); rocketHiss(t + 0.02, o, 0.9, 1); } },
  'fire.homing': { v: 0.8, f(t, o) { launch(t, o, 0.8); rocketHiss(t + 0.02, o, 1.3, 0.8); for (let i = 0; i < 3; i++) aBell(1760, t + 0.15 + i * 0.12, 0.08, 0.08, o, 1, 0.3); } },
  'homing.lock': { gap: 0.2, v: 0.5, f(t, o) { for (let i = 0; i < 2; i++) { const g = aEnv(aG(o), t + i * 0.09, 0.002, 0.15, 0.06); aO('square', 1760, t + i * 0.09, 0.07, aF('lowpass', 3000, 1, g)); } } },
  'fire.gun': { gap: 0.035, v: 0.6, f(t, o) { // a cheap, punchy toy blaster (fires fast, so kept light)
    const g = aEnv(aG(o), t, 0.001, 0.22, 0.06); const sq = aO('square', 1500 + Math.random() * 200, t, 0.07, aF('lowpass', 3500, 1, g)); sq.frequency.exponentialRampToValueAtTime(420, t + 0.06);
    aN(t, 0.03, aF('highpass', 3000, 0.7, aEnv(aG(o), t, 0.001, 0.15, 0.025)));
  } },
  'fire.shell': { v: 0.8, f(t, o) { // mortar thoomp, then the shell whistles up
    const th = aEnv(aG(o), t, 0.002, 0.7, 0.25); aO('sine', 140, t, 0.3, th).frequency.exponentialRampToValueAtTime(45, t + 0.22); aN(t, 0.1, aF('lowpass', 600, 1, aEnv(aG(o), t, 0.001, 0.4, 0.1)));
    const w = aEnv(aG(o), t + 0.05, 0.05, 0.07, 0.25, 0.6); aO('sine', 600, t + 0.05, 1, w).frequency.exponentialRampToValueAtTime(2200, t + 0.9);
  } },
  'fire.mine': { v: 0.6, f(t, o) { const c = aEnv(aG(o), t, 0.001, 0.4, 0.1); aN(t, 0.1, aF('bandpass', 500, 3, c)); aO('triangle', 180, t, 0.1, aEnv(aG(o), t, 0.001, 0.3, 0.08)); sfxNow('mine.arm', t + 0.25, o); } },
  'mine.arm': { v: 0.5, f(t, o) { for (let i = 0; i < 2; i++) { const g = aEnv(aG(o), t + i * 0.14, 0.002, 0.13, 0.08); aO('square', 1200, t + i * 0.14, 0.09, aF('lowpass', 2500, 1, g)); } } },
  'fire.oil': { v: 0.7, f(t, o) { // glug glug splat
    for (let i = 0; i < 3; i++) { const st = t + i * 0.09, g = aEnv(aG(o), st, 0.005, 0.3, 0.08); aO('sine', 180 + i * 40, st, 0.1, g).frequency.exponentialRampToValueAtTime(420 + i * 60, st + 0.07); }
    const s = aEnv(aG(o), t + 0.28, 0.003, 0.35, 0.2); aN(t + 0.28, 0.25, aF('lowpass', 1200, 1.5, s));
  } },
  'oil.slip': { gap: 0.4, v: 0.7, f(t, o) { const g = aEnv(aG(o), t, 0.02, 0.22, 0.5); const w = aO('sine', 900, t, 0.55, aF('lowpass', 2000, 1, g)); w.frequency.setValueAtTime(900, t); w.frequency.linearRampToValueAtTime(500, t + 0.15); w.frequency.linearRampToValueAtTime(1000, t + 0.3); w.frequency.linearRampToValueAtTime(400, t + 0.5); } },
  'fire.drum': { v: 0.7, f(t, o) { for (let i = 0; i < 4; i++) { const st = t + i * 0.11, g = aEnv(aG(o), st, 0.002, 0.25 - i * 0.04, 0.1); aO('square', 160 + Math.random() * 40, st, 0.12, aF('bandpass', 900, 4, g)); aN(st, 0.06, aF('bandpass', 2500, 3, aEnv(aG(o), st, 0.001, 0.1, 0.05))); } } },
  'fire.shock': { v: 0.9, f(t, o) { // an electric zap that cracks into a thump
    const g = aEnv(aG(o), t, 0.005, 0.3, 0.45); const z = aO('sawtooth', 220, t, 0.5, aF('bandpass', 1800, 1.5, g)); aLfo(37, t, 0.5, z.frequency, 160, 'square');
    aN(t, 0.5, aF('highpass', 3500, 0.7, aEnv(aG(o), t, 0.002, 0.18, 0.45)), 1.6);
    const th = aEnv(aG(o), t + 0.05, 0.003, 0.6, 0.4); aO('sine', 100, t + 0.05, 0.45, th).frequency.exponentialRampToValueAtTime(35, t + 0.4); duckMusic(0.5, 0.15, 0.7);
  } },
  'fire.shield': { v: 0.6, f(t, o) { const g = aEnv(aG(o), t, 0.08, 0.12, 0.6); for (const f of [523, 659, 784, 1046]) { const s = aO('sine', f, t, 0.7, g); s.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.5); aO('sine', f * 1.007, t, 0.7, g).frequency.exponentialRampToValueAtTime(f * 1.507, t + 0.5); } } },
  'shield.pop': { v: 0.7, f(t, o) { [2637, 1976, 1568, 1175].forEach((f, i) => aBell(f, t + i * 0.035, 0.35, 0.14, o, 1.41, 2.5)); aN(t, 0.15, aF('highpass', 5000, 0.7, aEnv(aG(o), t, 0.001, 0.2, 0.12))); } },
  'fire.ram': { v: 0.8, f(t, o) { // revving charge with a horn blast
    const g = aEnv(aG(o), t, 0.03, 0.3, 0.3, 0.3); const r = aO('sawtooth', 110, t, 0.7, aF('lowpass', 1200, 2, g)); r.frequency.exponentialRampToValueAtTime(260, t + 0.55);
    const h = aEnv(aG(o), t, 0.02, 0.16, 0.15, 0.3); for (const f of [370, 466]) aO('square', f, t, 0.5, aF('lowpass', 2200, 1, h));
  } },
  explode: { gap: 0.04, v: 1, f(t, o, k) { boom(t, o, 0.7 + 0.3 * k, 1); duckMusic(0.7, 0.2, 0.9); } },
  'explode.big': { gap: 0.05, v: 1, f(t, o, k) { boom(t, o, 1, 1.6); duckMusic(1, 0.35, 1.3); } },
  'sky.rocket': { v: 0.6, f(t, o) { const g = aEnv(aG(o), t, 0.05, 0.12, 0.15, 0.45); aO('sine', 2400, t, 0.7, g).frequency.exponentialRampToValueAtTime(700, t + 0.65); aN(t, 0.65, aF('bandpass', 3000, 2, aEnv(aG(o), t, 0.2, 0.08, 0.45))); } },
  // --- modes ---
  'flag.grab': { v: 0.6, f(t, o) { [784, 988, 1175, 1568].forEach((f, i) => aBell(f, t + i * 0.05, 0.4, 0.13, o, 2, 1.2)); } },
  'flag.steal': { v: 0.7, f(t, o) { const g = aEnv(aG(o), t, 0.002, 0.2, 0.25); aO('sawtooth', 520, t, 0.3, aF('lowpass', 2500, 2, g)).frequency.exponentialRampToValueAtTime(900, t + 0.2); sfxNow('flag.grab', t + 0.12, o); } },
  'final.lap': { v: 0.8, f(t, o) { fanfare(t, o, [[0, 659, 0.12], [0.14, 659, 0.12], [0.28, 988, 0.5]], 0.22); const b = aEnv(aG(o), t + 0.28, 0.002, 0.25, 1.2); bellCluster(t + 0.28, b); } },
  'round.win': { v: 0.8, f(t, o) { duckMusic(1, 1.4, 1.2); fanfare(t, o, [[0, 523, 0.11], [0.12, 659, 0.11], [0.24, 784, 0.11], [0.36, 1046, 0.7]], 0.2); fanfare(t + 0.36, o, [[0, 659, 0.7], [0, 784, 0.7]], 0.12); crash(t + 0.36, o, 0.2); } },
  'match.win': { v: 0.9, f(t, o) {
    duckMusic(1, 2.6, 1.5);
    fanfare(t, o, [[0, 523, 0.14], [0.16, 523, 0.14], [0.32, 523, 0.14], [0.48, 659, 0.42], [0.96, 587, 0.14], [1.12, 659, 0.14], [1.28, 784, 1.1]], 0.2);
    fanfare(t + 1.28, o, [[0, 523, 1.1], [0, 659, 1.1], [0, 1046, 1.1]], 0.1); crash(t + 1.28, o, 0.28); [0, 0.48].forEach(d => drumHit(t + d, o, 0.4));
  } },
  'team.win': { v: 0.8, f(t, o) { SFX['round.win'].f(t, o); } },
  // --- set pieces (track lanes) ---
  splash: { gap: 0.1, v: 0.8, f(t, o, k) { splash(t, o, k); } },
  'tsunami.hit': { v: 1, f(t, o) { // the wave lands: a huge low crash of water
    duckMusic(1, 1.5, 2.5); boom(t, o, 1, 2.2); splash(t + 0.05, o, 1.6);
    const roar = aEnv(aG(o), t, 0.05, 0.5, 2.6); aN(t, 2.8, aF('lowpass', 420, 0.8, roar), 0.6);
  } },
  'volcano.erupt': { v: 1, f(t, o) { if (typeof mus !== 'undefined') mus.eruptT = performance.now(); duckMusic(1, 1, 2); boom(t, o, 1, 2.6); const r = aEnv(aG(o), t, 0.3, 0.5, 3.5, 1); aN(t, 5, aF('lowpass', 160, 1, r), 0.5); } },
  'volcano.rumble': { gap: 0.5, v: 0.8, f(t, o, k) { const r = aEnv(aG(o), t, 0.4, 0.35 * (0.3 + k), 1.4, 0.4); aN(t, 2.3, aF('lowpass', 120 + 80 * k, 1.5, r), 0.5); } },
  'lava.hiss': { gap: 0.2, v: 0.5, f(t, o, k) { const g = aEnv(aG(o), t, 0.05, 0.18, 0.7); aN(t, 0.8, aF('highpass', 3500, 0.7, g)); for (let i = 0; i < 4; i++) { const st = t + Math.random() * 0.6; aN(st, 0.02, aF('bandpass', 1800, 2, aEnv(aG(o), st, 0.001, 0.15, 0.02))); } } },
  'rock.impact': { gap: 0.06, v: 0.9, f(t, o, k) { boom(t, o, 0.5 + 0.5 * k, 0.6); } },
  'ship.flyby': { gap: 0.3, v: 0.8, f(t, o, k) { // rising and falling whoosh with a low engine drone that bends past you
    const d = 2.2, g = aG(o, 0.0001); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45 * (0.4 + k), t + d * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    const bp = aF('bandpass', 500, 0.9, g); bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(2200, t + d * 0.5); bp.frequency.exponentialRampToValueAtTime(300, t + d); aN(t, d, bp, 0.8);
    const dr = aF('lowpass', 600, 2, g); for (const f of [55, 82.5, 110.6]) { const s = aO('sawtooth', f * 1.12, t, d, aG(dr, 0.3)); s.frequency.setValueAtTime(f * 1.12, t + d * 0.42); s.frequency.exponentialRampToValueAtTime(f * 0.9, t + d * 0.6); }
  } },
  'space.hum': { gap: 0.5, v: 0.7, f(t, o) { // the hauler's warning: a deep pulsing horn
    for (let i = 0; i < 3; i++) { const st = t + i * 0.8, g = aEnv(aG(o), st, 0.1, 0.25, 0.35, 0.25); const lp = aF('lowpass', 700, 3, g); for (const f of [73.4, 110, 146.8]) aO('sawtooth', f, st, 0.75, aG(lp, 0.4)); }
  } },
  'jump.launch': { gap: 0.1, v: 0.7, f(t, o, k) { const g = aEnv(aG(o), t, 0.02, 0.25, 0.35); const bp = aF('bandpass', 700, 1.5, g); aSlide(bp.frequency, 600, 3000, t, 0.3); aN(t, 0.4, bp); aO('sine', 300, t, 0.35, aEnv(aG(o), t, 0.01, 0.08, 0.3)).frequency.exponentialRampToValueAtTime(900, t + 0.3); } },
  'jump.land': { gap: 0.08, v: 0.9, f(t, o, k) { SFX.land.f(t, o, Math.max(0.6, k)); } },
  'shuttle.nudge': { gap: 0.15, v: 0.7, f(t, o, k) { SFX.bump.f(t, o, 0.5); const g = aEnv(aG(o), t, 0.01, 0.12, 0.3); aO('sine', 440, t, 0.35, g).frequency.exponentialRampToValueAtTime(220, t + 0.3); } },
  'crate.drop': { gap: 0.1, v: 0.6, f(t, o) { const g = aEnv(aG(o), t, 0.03, 0.1, 0.1, 0.4); aO('sine', 1400, t, 0.6, g).frequency.exponentialRampToValueAtTime(500, t + 0.55); const th = aEnv(aG(o), t + 0.6, 0.002, 0.35, 0.15); aN(t + 0.6, 0.18, aF('bandpass', 600, 2, th)); } },
  'space.fall': { v: 0.8, f(t, o) { const g = aEnv(aG(o), t, 0.05, 0.18, 1.6, 0.3); const s = aO('sine', 900, t, 2, aF('lowpass', 2000, 1, g)); s.frequency.exponentialRampToValueAtTime(110, t + 1.9); aLfo(5, t, 2, s.frequency, 30); duckMusic(0.6, 0.3, 1.5); crowdOoh(t + 0.5, o, 0.5); } },
  'laser.zap': { gap: 0.05, v: 0.6, f(t, o) { const g = aEnv(aG(o), t, 0.002, 0.2, 0.2); aO('sawtooth', 2400, t, 0.22, aF('lowpass', 4000, 2, g)).frequency.exponentialRampToValueAtTime(180, t + 0.2); } },
};
// Starport halo jump: the whole room swells for the flight. A low drone and a choir of saws climb from a dark
// cluster into one huge open chord, timpani roll underneath, and it lands on a sub drop, a cymbal and a final bell.
let haloSwellT = -99, haloHumT = -99;
// seconds from launch to touchdown for a car starting the halo jump: the tractor line holds slingSpeed for the
// first 70% of the jump, then eases to slingLand (src/28-starport.js), so the peak lands with the car (Quentin 12-17: "slight delay")
function haloFlight(car) {
  try {
    const h = car && car.idx != null && typeof spJumpAt === 'function' ? spJumpAt(car.idx) : null, C = TUNING.starport;
    if (h && C) { const L = h.j.len * SPACING * (1 - h.u), a = C.slingSpeed, b = C.slingLand, v = Math.max(20, car.vel ? car.vel.length() : a);
      const ramp = Math.max(0, (a - v) / 60), rampD = ramp * (a + v) / 2; // speeding up to sling speed on the line
      const t = ramp + Math.max(0, L * 0.7 - rampD) / a + L * 0.3 / ((a + b) / 2);
      if (isFinite(t) && t > 1 && t < 30) return t * haloCal; }
  } catch (e) {}
  return 7.6 * haloCal;
}
// the cars don't hold full sling speed (measured 12-17: 12.3 s real against 9.25 s on paper), so the guess is
// scaled, and the scale keeps learning from every real flight (haloLearn in 20-sound.js)
let haloCal = 1.33;
function haloSwell(t, o0, D = 7.6) {
  const o = aG(sfxBus, TUNING.sound.sfx * 0.9); // plays in the middle of the room, not panned to one car
  duckMusic(0.95, D, 2.5);
  const g = aG(o, 0.0001); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + Math.min(2, D * 0.3)); g.gain.exponentialRampToValueAtTime(0.26, t + D); g.gain.setValueAtTime(0.26, t + D + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + D + 4.5);
  const lp = aF('lowpass', 300, 0.7, g); lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(5500, t + D);
  if (verbSend) lp.connect(aG(verbSend, 1.2));
  // voices start bunched in a murky cluster and glide out to a wide major chord (A: 55 → 1760 Hz)
  const target = [33, 45, 52, 57, 61, 64, 69, 73, 76, 81, 85, 88];
  target.forEach((n, i) => {
    const end = midi(n), start = midi(50 + (i * 7) % 12 - 6);
    // one voice per note, alternately a hair sharp and flat, no vibrato (12-22: 24 voices + 24 vibratos stuttered on the K16)
    { const d = i % 2 ? 1.005 : 0.995;
      const v = aO('sawtooth', start * d, t, D + 4.6, aG(lp, n < 50 ? 0.3 : 0.17)), f = v.frequency;
      f.setValueAtTime(start * d, t); f.setValueAtTime(start * d, t + Math.min(1.2, D * 0.15)); f.exponentialRampToValueAtTime(end * d, t + D - 0.4);
    }
  });
  // timpani roll swelling under it
  for (let x = D - 0.06; x > 0.5; x -= 0.04 + 0.05 * x / D) { const v = 0.04 + 0.3 * Math.pow(x / D, 2); drumHit(t + x, o, v * (0.8 + Math.random() * 0.4)); } // counted back from the landing, so the roll ends right on it
  // the landing: sub drop, crash, bell
  const L = t + D;
  const sub = aEnv(aG(o), L, 0.004, 1.1, 1.6); aO('sine', 70, L, 1.8, sub).frequency.exponentialRampToValueAtTime(26, L + 1.5);
  crash(L, o, 0.3); boom(L, o, 0.8, 1.4); bellCluster(L + 0.05, aG(o, 1.5));
}
// shared pieces the kit is built from
function sfxNow(name, t, o, k = 1) { const s = SFX[name]; if (s) s.f(t, o, k); }
function launch(t, o, k) { const th = aEnv(aG(o), t, 0.002, 0.5 * k, 0.18); aO('sine', 160, t, 0.2, th).frequency.exponentialRampToValueAtTime(50, t + 0.16); aN(t, 0.08, aF('lowpass', 1500, 1, aEnv(aG(o), t, 0.001, 0.4 * k, 0.07))); }
function rocketHiss(t, o, dur, k) { const g = aEnv(aG(o), t, 0.03, 0.25 * k, dur); const bp = aF('bandpass', 2500, 0.9, g); aSlide(bp.frequency, 3500, 900, t, dur); aN(t, dur + 0.05, bp, 1.3); const w = aEnv(aG(o), t, 0.05, 0.05 * k, dur); aO('sawtooth', 600, t, dur, aF('lowpass', 1800, 1, w)).frequency.exponentialRampToValueAtTime(250, t + dur); }
function boom(t, o, k, size) {
  aN(t, 0.04, aF('highpass', 2000, 0.7, aEnv(aG(o), t, 0.001, 0.5 * k, 0.035)));
  const body = aEnv(aG(o), t, 0.004, 0.75 * k, 0.5 * size + 0.3); const lp = aF('lowpass', 2500, 0.9, body); aSlide(lp.frequency, 2800, 160, t, 0.45 * size + 0.3); aN(t, 0.6 * size + 0.4, lp, 0.55);
  const sub = aEnv(aG(o), t, 0.004, 1.0 * k, 0.35 * size + 0.25); aO('sine', 85, t, 0.45 * size + 0.4, sub).frequency.exponentialRampToValueAtTime(28, t + 0.4 * size + 0.3);
  for (let i = 0; i < 5 * size; i++) { const st = t + 0.05 + Math.random() * 0.5 * size; aN(st, 0.03, aF('bandpass', 900 + Math.random() * 2500, 2, aEnv(aG(o), st, 0.001, 0.12 * k, 0.03))); }
}
function splash(t, o, k) {
  const g = aEnv(aG(o), t, 0.01, 0.45 * k, 0.6 * k + 0.2); const bp = aF('bandpass', 900, 0.8, g); aSlide(bp.frequency, 2500, 500, t, 0.6); aN(t, 0.9 * k + 0.2, bp);
  for (let i = 0; i < 8 * k; i++) { const st = t + 0.08 + Math.random() * 0.5 * k, b = aEnv(aG(o), st, 0.002, 0.06, 0.06); aO('sine', 500 + Math.random() * 900, st, 0.07, b).frequency.exponentialRampToValueAtTime(1500 + Math.random() * 1500, st + 0.06); }
}
// a crowd's "ooooh": a bank of buzzy voices through vowel formants, sliding down
function crowdOoh(t, o, k) {
  const g = aG(o, 0.0001); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * k, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  const f1 = aF('bandpass', 420, 5, g), f2 = aF('bandpass', 820, 6, aG(g, 0.6));
  for (let i = 0; i < 6; i++) { const f = 170 + Math.random() * 110, s = aO('sawtooth', f, t, 1.35, f1); s.connect(f2); s.frequency.setValueAtTime(f * 1.06, t + 0.25); s.frequency.exponentialRampToValueAtTime(f * 0.8, t + 1.3); }
}
function fanfare(t, o, notes, vol) {
  for (const [d, f, len] of notes) {
    const g = aEnv(aG(o), t + d, 0.02, vol, len * 0.8, len * 0.25), lp = aF('lowpass', 800, 2, g);
    lp.frequency.setValueAtTime(700, t + d); lp.frequency.exponentialRampToValueAtTime(3200, t + d + 0.05); lp.frequency.exponentialRampToValueAtTime(1500, t + d + len);
    aO('sawtooth', f, t + d, len * 1.1, lp); aO('sawtooth', f * 1.005, t + d, len * 1.1, lp); aO('square', f / 2, t + d, len * 1.1, aG(lp, 0.4));
  }
}
function crash(t, o, vol) { const g = aEnv(aG(o), t, 0.002, vol, 1.8); aN(t, 2, aF('highpass', 5000, 0.5, g), 1); for (const f of [3150, 4470, 5520]) aO('square', f, t, 1.2, aF('highpass', 6000, 1, aEnv(aG(o), t, 0.002, vol * 0.08, 1.0))); }
function drumHit(t, o, vol) { const g = aEnv(aG(o), t, 0.002, vol, 0.25); aO('sine', 130, t, 0.3, g).frequency.exponentialRampToValueAtTime(50, t + 0.2); }
function bellCluster(t, o) { for (const f of [1319, 1661, 1976, 2637]) aBell(f, t + Math.random() * 0.03, 1.2, 0.08, o, 1.41, 2); }

// the right knock-out for how the car went out (and where)
function koSound(car, k = 1) {
  const th = curTrack && curTrack.theme;
  if (car.falling) sfx(th === 'beach' ? 'ko.splash' : th === 'starport' || th === 'space' ? 'space.fall' : 'ko.fall', car, k);
  else if (car.lost) sfx('ko.lost', car, k);
  else sfx('ko.smash', car, k);
}
// ----- recorded / AI-made effects (Quentin 12-17): a named sound with files in docs/sfx/manifest.json
// { "sounds": { "explode": ["explode-1.m4a", "explode-2.m4a"], ... } } plays one of its files (a random one, at a
// slightly random pitch) instead of the synth version. Names without files keep their synth sound.
TUNING.sound.samples = 1; TUNING_RANGES.sound.samples = [0, 3, 0.05, 'Sound: recorded effects level'];
const sfxFiles = { asked: false, bufs: new Map(), ctx: null };
function sfxFilesLoad() {
  if (sfxFiles.asked && sfxFiles.ctx === actx) return; sfxFiles.asked = true; sfxFiles.ctx = actx; sfxFiles.bufs.clear();
  const ctx = actx;
  fetch('sfx/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(m => {
    for (const [name, list] of Object.entries((m && m.sounds) || {})) for (const f of [].concat(list)) {
      fetch('sfx/' + f).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(ab => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no)))
        .then(b => { if (ctx !== actx) return; if (!sfxFiles.bufs.has(name)) sfxFiles.bufs.set(name, []); sfxFiles.bufs.get(name).push(b); }).catch(() => {});
    }
  }).catch(() => {});
}
const SFX_BIG = /^(ko\.|explode|tsunami|volcano\.erupt|round\.win|match\.win|team\.win|space\.fall|cheer)/;
// recorded files that come out too hot next to the rest (Quentin 12-18: the boost 'scream' is way too loud; the 12-21 growl is louder still, so 0.1)
const SAMPLE_GAIN = { boost: 0.1, 'fire.ram': 0.5, 'fire.missile': 0.7, 'fire.homing': 0.7, pickup: 0.7, explode: 0.55, 'explode.big': 0.6, 'ko.smash': 0.55, 'ko.fall': 0.45, 'ko.splash': 0.55, 'fire.nuke': 0.7 }; // Quentin 12-18: explosions and falls too loud
function sfxSample(name, t, out, k) {
  const list = sfxFiles.bufs.get(name); if (!list || !list.length) return false;
  const s = actx.createBufferSource(); s.buffer = list[Math.floor(Math.random() * list.length)];
  const said = name.startsWith('voice.'); // character voices keep their own pitch and level, and the music dips a little under them
  s.playbackRate.value = said ? 1 : 0.95 + Math.random() * 0.1;
  const g = aG(out, Math.pow(k, 0.7) * (said ? TUNING.sound.voices : TUNING.sound.samples)); s.connect(g); s.start(t);
  if (said) duckMusic(0.35, s.buffer.duration * 0.8, 0.6);
  if (SFX_BIG.test(name)) duckMusic(name.startsWith('ko.') || name === 'explode' ? 0.7 : 1, 0.3, 1.2);
  return true;
}
// play a named sound. at = car | {x,z} | null, k = strength 0..1
let sfxHeard = '', sfxBusyT = 0; // last sound asked for (tests); when the last loud moment was (music swell)
function sfx(name, at, k = 1) {
  if (!actx || actx.state !== 'running' || settings.sound === 'off') return;
  sfxHeard = name; if (!/^(ui\.|count\.|bump|scrape|land|backfire|boost)/.test(name)) sfxBusyT = actx.currentTime;
  const s = SFX[name] || SFX['ui.toggle'], now = actx.currentTime;
  const gap = s.gap || 0, last = sfxLast.get(name) || -1;
  if (gap && now - last < gap) return;
  if (sfxVoices > 24 && !/ko\.|win|tsunami|volcano\.erupt|final/.test(name)) return; // pile-up: drop the small stuff
  sfxLast.set(name, now); sfxVoices++; setTimeout(() => sfxVoices--, 700);
  k = Math.max(0, Math.min(1, isFinite(k) ? k : 1));
  sfxFilesLoad();
  try { const rec = sfxFiles.bufs.has(name) && !(name === 'boost' && !TUNING.sound.boostRec), o = sndOut(at, rec ? (SAMPLE_GAIN[name] || 1) : s.v != null ? s.v : 1, rec); if (!rec || !sfxSample(name, now + 0.005, o, k)) s.f(now + 0.005, o, k, at); } catch (e) {}
}
