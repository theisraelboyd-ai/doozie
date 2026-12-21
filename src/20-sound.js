// ---------- Sound (Sound lane): mixer, engines, tyres, crowd, and the Tsunami Beach wave roar ----------
// Music lives in 20-t-music.js; the named effects kit (sfx) and the mixer graph in 06-audio.js.
function applySoundSetting() {
  if (!actx) return;
  const t = actx.currentTime, S = TUNING.sound;
  sfxBus.gain.setTargetAtTime(settings.sound === 'off' ? 0 : 1, t, 0.05);
  if (dryBus) dryBus.gain.setTargetAtTime(settings.sound === 'off' ? 0 : 1, t, 0.05);
  musicBus.gain.setTargetAtTime(settings.sound === 'all' ? musicLevel() * S.music : 0, t, 0.3);
  // paused: the music goes muffled, as if through a wall
  if (typeof musicMuffle === 'function') musicMuffle();
}
function musicLevel() { return (state === 'paused' ? 0.3 : state === 'menu' ? 0.42 : 0.3) * musicSwell; }
// the music swells when the race goes quiet: down to the last two cars, or a stretch with no weapons or chatter (Quentin 12-18)
let musicSwell = 1;
function musicSwellTick() {
  const S = TUNING.sound, now = actx.currentTime, alive = state === 'race' ? cars.filter(c => c.active && c.alive).length : 0;
  const quiet = now - sfxBusyT > S.swellQuiet, want = state === 'race' && (alive === 2 || quiet) ? S.swell : 1;
  musicSwell += (want - musicSwell) * Math.min(1, 0.02 * (want > musicSwell ? 0.6 : 3)); // slow to rise, quicker to fall back
}
let sndMixKey = '';
function sndMixTick() { // keeps the mixer in step with the sliders (Feel Lab / dev menu)
  musicSwellTick();
  const S = TUNING.sound, key = [S.master, S.music, S.reverb, S.sfx, musicSwell.toFixed(2)].join();
  if (key === sndMixKey) return; sndMixKey = key;
  const t = actx.currentTime; masterBus.gain.setTargetAtTime(S.master, t, 0.05); verbSend.gain.setTargetAtTime(S.reverb, t, 0.05); applySoundSetting();
}

// ----- engines: one voice per car -----
// Each car type has its own character: how deep it idles, how far it revs, how lumpy the firing is,
// how much grit, and where its exhaust "body" resonates.
const ENGINE_KIT = {
  // softened 12-17 (Quentin: flat out with 3-4 cars it buzzed "like a fly"): less grit, fewer high harmonics, lower revs
  classic: { base: 40, span: 1.9, am: 0.36, drive: 1.6, body: 360, harm: [0, 1, 0.9, 0.3, 0.45, 0.1, 0.15, 0.04], whine: 0, vol: 1 },       // V8 burble
  racer:   { base: 58, span: 2.2, am: 0.14, drive: 1.9, body: 700, harm: [0, 1, 0.6, 0.4, 0.25, 0.18, 0.1, 0.06], whine: 0.012, vol: 0.9 },  // revvy
  buggy:   { base: 66, span: 2.0, am: 0.28, drive: 2.4, body: 900, harm: [0, 1, 0.35, 0.55, 0.15, 0.3, 0.06, 0.12], whine: 0, vol: 0.85 },  // rasp
  monster: { base: 28, span: 1.7, am: 0.5, drive: 1.5, body: 240, harm: [0, 1, 1, 0.5, 0.5, 0.2, 0.15], whine: 0.02, vol: 1.15 },           // big lumpy blower
  van:     { base: 35, span: 1.6, am: 0.34, drive: 2.0, body: 460, harm: [0, 1, 0.7, 0.5, 0.35, 0.2, 0.12, 0.06], whine: 0, vol: 0.95 },   // diesel
};
const GEAR_EDGES = [0, 0.2, 0.4, 0.62, 0.86, 9];
const engineWaves = new Map();
function engineWave(type) {
  const kit = ENGINE_KIT[type] || ENGINE_KIT.classic; let w = engineWaves.get(type);
  if (!w || w.ctx !== actx) { const h = kit.harm, re = new Float32Array(h.length), im = Float32Array.from(h); w = { ctx: actx, wave: actx.createPeriodicWave(re, im) }; engineWaves.set(type, w); }
  return w.wave;
}
const engines = new Map();
// every engine goes through one shared bus: a gentle top cut (TUNING.sound.engineTone) and a compressor,
// so four cars flat out blend into one growl instead of stacking up into a buzz
let engBus = null;
function engineBus() {
  if (!engBus || engBus.ctx !== actx) {
    const comp = actx.createDynamicsCompressor(); comp.threshold.value = -30; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.02; comp.release.value = 0.3; comp.connect(sfxBus);
    const dip = aF('peaking', 2800, 0.8, comp); dip.gain.value = -7; // the "fly" band
    const bass = aF('lowshelf', 160, null, dip); bass.gain.value = TUNING.sound.engineBass; // weight (Quentin 12-17: "a little more bass")
    const lp = aF('lowpass', TUNING.sound.engineTone, 0.5, bass);
    engBus = { ctx: actx, in: lp, lp, bass };
  }
  return engBus;
}
function makeEngine(c) {
  const kit = ENGINE_KIT[c.type] || ENGINE_KIT.classic;
  const out = panNode(engineBus().in), vol = aG(out, 0);
  const body = aF('peaking', kit.body, 1.2, vol); body.gain.value = 5;
  const lp = aF('lowpass', 600, 0.7, body);
  const shaper = aShape(kit.drive, lp);
  const am = aG(shaper, 1 - kit.am);
  const o1 = actx.createOscillator(); o1.setPeriodicWave(engineWave(c.type)); o1.connect(am);
  const o2 = actx.createOscillator(); o2.type = 'triangle'; o2.detune.value = 6; o2.connect(aG(am, 0.8)); // a sub growl an octave down
  // uneven firing: the loudness wobbles at a quarter of the firing rate
  const lfo = actx.createOscillator(), lfoD = aG(am.gain, kit.am); lfo.connect(lfoD);
  // intake / exhaust breath
  const nz = actx.createBufferSource(); nz.buffer = getNoise(); nz.loop = true;
  const inBp = aF('bandpass', 500, 0.9, null), inG = aG(vol, 0); nz.connect(inBp); inBp.connect(inG);
  // supercharger / gearbox whine
  const wh = actx.createOscillator(); wh.type = 'sine'; const whG = aG(vol, 0); wh.connect(whG);
  // tyres: squeal (two ringing bands) and rolling/gravel noise, both after the engine's volume
  const tyres = panNode(sfxBus); // tyres skip the engine bus
  const sq1 = aF('bandpass', 1700, 7, null), sq2 = aF('bandpass', 2900, 9, null), sqG = aG(tyres, 0);
  nz.connect(sq1); nz.connect(sq2); sq1.connect(sqG); sq2.connect(aG(sqG, 0.7));
  const rl = aF('lowpass', 500, 0.7, null), rlG = aG(tyres, 0); nz.connect(rl); rl.connect(rlG);
  const t = actx.currentTime; for (const o of [o1, o2, lfo, wh, nz]) o.start(t);
  // each car sits at a slightly different pitch, so a pack never drones in unison
  const spread = 1 + (((c.i * 0.618) % 1) - 0.5) * 0.16;
  return { out, tyres, spread, wander: 0, cruise: 0, vol, lp, o1, o2, lfo, wh, whG, nz, inBp, inG, sq1, sq2, sqG, rl, rlG, kit, type: c.type, gear: 0, rpm: 0.1, shiftT: 0, lastSp: 0, thr: 0, popT: 0, blipT: 2 + Math.random() * 4, rev: 0 };
}
function stopEngines() {
  for (const e of engines.values()) { try { for (const o of [e.o1, e.o2, e.lfo, e.wh, e.nz]) o.stop(); e.out.disconnect(); e.tyres.disconnect(); } catch (err) {} }
  engines.clear();
}
// remember what the driver is asking for, so the engine can bark on the gas and burble off it
const sndBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) { car.sndThr = inp ? inp.thr || 0 : 0; return sndBaseDriveCar.apply(this, arguments); };
function engineTick(dt) {
  const racing = state === 'countdown' || state === 'race' || state === 'roundEnd' || state === 'matchEnd' || state === 'paused';
  if (!racing) { if (engines.size) stopEngines(); return; }
  const t = actx.currentTime, S = TUNING.sound, paused = state === 'paused';
  for (const c of cars) {
    let e = engines.get(c);
    if (!c.active) { if (e) { try { for (const o of [e.o1, e.o2, e.lfo, e.wh, e.nz]) o.stop(); e.out.disconnect(); e.tyres.disconnect(); } catch (err) {} engines.delete(c); } continue; }
    if (!e || e.type !== c.type) { if (e) { try { for (const o of [e.o1, e.o2, e.lfo, e.wh, e.nz]) o.stop(); e.out.disconnect(); e.tyres.disconnect(); } catch (err) {} } e = makeEngine(c); engines.set(c, e); }
    const kit = e.kit, on = !paused && (c.alive || c === lastWinner) && !c.falling && c.mesh.group.visible;
    const sp = c.vel.length(), k = Math.min(1.4, sp / (MAXV || 34));
    // throttle: the host knows the input; a joined screen guesses from the speed change
    let thr = c.sndThr;
    if (thr == null || netClient) { const acc = (sp - e.lastSp) / Math.max(0.001, dt); thr = acc > 1.5 ? 1 : acc < -6 ? -1 : sp > 3 ? 0.4 : 0; }
    e.lastSp = sp;
    // gears: rpm climbs through each band, then drops back with a short dip on the shift
    let g = 0; while (k >= GEAR_EDGES[g + 1]) g++;
    const lo = GEAR_EDGES[g], hi = GEAR_EDGES[g + 1] > 5 ? 1.5 : GEAR_EDGES[g + 1];
    if (g > e.gear && state === 'race') e.shiftT = 0.11;
    e.gear = g; e.shiftT = Math.max(0, e.shiftT - dt);
    let rpm = 0.1 + 0.9 * Math.min(1.15, (k - lo) / (hi - lo)) * (g === 0 ? 1 : 0.75) + (g ? 0.25 : 0);
    if (state === 'countdown') rpm = 0.1 + (c.human ? 0.12 * Math.abs(Math.sin(performance.now() / 260 + c.i)) : 0); // impatient revs on the grid
    if (c.air || (c.y || 0) > 0.4) rpm = Math.min(1.2, rpm + 0.35); // wheels spin free in the air
    if (c.spin > 0) rpm = Math.min(1.2, rpm + 0.25);
    // every few seconds a driver blips the throttle: a quick rev, then pops off the exhaust (TUNING.sound.blipEvery)
    e.blipT -= dt; e.rev = Math.max(0, e.rev - dt);
    if (e.blipT <= 0) {
      const every = S.blipEvery * (c.human ? 1 : 1.8);
      e.blipT = every * (0.7 + Math.random() * 0.6);
      if (every > 0 && on && !netClient && state === 'race' && !c.air && sp > 8) {
        e.rev = 0.28;
        const n = 2 + Math.floor(Math.random() * 3), k0 = c.human ? 0.8 : 0.5;
        for (let i = 0; i < n; i++) setTimeout(() => sfx('backfire', c, k0 * (0.6 + Math.random() * 0.4)), 260 + i * (55 + Math.random() * 80));
      }
    }
    if (e.rev > 0) rpm = Math.min(1.25, rpm + 0.4 * Math.sin(Math.PI * e.rev / 0.28));
    e.rpm += (rpm - e.rpm) * Math.min(1, dt * 14);
    const load = thr > 0 ? 1 : thr < 0 ? 0.25 : 0.4;
    e.thr += (load - e.thr) * Math.min(1, dt * 10);
    // lift off at high revs: a couple of exhaust pops (your own car only, so the room isn't a firework show)
    e.popT -= dt;
    if (c.human && on && !netClient && thr <= 0 && e.prevThr > 0 && e.rpm > 0.75 && e.popT <= 0) {
      e.popT = 1.2; const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) setTimeout(() => sfx('backfire', c, 0.5 + Math.random() * 0.5), 40 + i * (60 + Math.random() * 70));
    }
    e.prevThr = thr;
    // flat out for a while: the engine settles (softer, darker) instead of screaming the whole straight
    e.cruise = thr > 0 && g >= 3 ? Math.min(1, e.cruise + dt / 1.5) : Math.max(0, e.cruise - dt * 3);
    e.wander += ((Math.random() - 0.5) * 0.04 - e.wander) * Math.min(1, dt * 3); // small natural drift in the revs
    const f = kit.base * e.spread * (1 + kit.span * e.rpm) * (1 + e.wander) * (e.shiftT > 0 ? 0.93 : 1);
    e.o1.frequency.setTargetAtTime(f, t, 0.03); e.o2.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    e.lfo.frequency.setTargetAtTime(f * 0.25, t, 0.03); e.wh.frequency.setTargetAtTime(f * 7.3, t, 0.05);
    e.lp.frequency.setTargetAtTime((300 + 1500 * e.rpm * (0.35 + 0.65 * e.thr)) * (1 - 0.35 * e.cruise) * (e.shiftT > 0 ? 0.55 : 1), t, 0.06);
    e.inBp.frequency.setTargetAtTime(f * 4, t, 0.05);
    // computer cars sit further back, and the more of them there are, the quieter each one
    const pl = sndPlace(c), others = Math.max(1, engines.size - 1), mine = c.human ? 1 : 0.38 / Math.sqrt(others);
    const v = on ? 0.085 * kit.vol * mine * pl.gain * S.engines * (0.45 + 0.3 * e.thr + 0.2 * e.rpm) * (1 - 0.3 * e.cruise) * (e.shiftT > 0 ? 0.55 : 1) : 0;
    e.vol.gain.setTargetAtTime(v, t, 0.05);
    e.inG.gain.setTargetAtTime(on ? 0.25 * e.thr * e.rpm * mine * (1 - 0.5 * e.cruise) : 0, t, 0.06);
    e.whG.gain.setTargetAtTime(on ? kit.whine * e.rpm * e.rpm * 6 * mine : 0, t, 0.08);
    e.out.pan.setTargetAtTime(pl.pan, t, 0.08);
    // tyres: squeal when sliding on tarmac, gravel/sand spray off it, a soft roll always
    const rx = -Math.cos(c.h), rz = Math.sin(c.h), slide = Math.abs(c.vel.x * rx + c.vel.y * rz);
    const ground = on && !c.air && (c.y || 0) <= 0.08;
    let offroad = false;
    if (ground && P[c.idx] && NRM[c.idx]) { const lat = (c.pos.x - P[c.idx].x) * NRM[c.idx].x + (c.pos.z - P[c.idx].z) * NRM[c.idx].z; offroad = Math.abs(lat) > ROAD_W + 0.3 || MUD[c.idx] > 0.5; }
    const braking = thr < 0 && sp > 14 && !c.reversing;
    let sq = 0;
    if (ground && !offroad) sq = Math.min(0.11, Math.max(slide > 6 ? (slide - 6) * 0.012 : 0, braking ? 0.025 : 0, c.spin > 0 ? 0.09 : 0));
    e.sqG.gain.setTargetAtTime(sq * pl.gain * S.skids * (c.human ? 1 : 0.65), t, 0.04);
    if (sq) { const wob = 1 + 0.06 * Math.sin(performance.now() / 70 + c.i * 2); e.sq1.frequency.setTargetAtTime(1500 * wob + slide * 12, t, 0.05); e.sq2.frequency.setTargetAtTime(2700 * wob + slide * 18, t, 0.05); }
    const roll = ground ? (offroad ? 0.06 + 0.012 * slide : 0.012) * Math.min(1, k) : 0;
    e.rlG.gain.setTargetAtTime(roll * pl.gain * mine * S.skids, t, 0.06);
    e.rl.frequency.setTargetAtTime(offroad ? 900 : 380, t, 0.1);
  }
}
// preview: a pack of engines held flat out, rendered off the speakers (tests and sound previews)
function engineRender(types, secs = 5, cruise = 1) {
  return soundRender(secs, () => types.forEach((type, i) => {
    const kit = ENGINE_KIT[type], e = makeEngine({ i, type }), rpm = 0.95 + 0.04 * i, f = kit.base * e.spread * (1 + kit.span * rpm);
    e.o1.frequency.value = f; e.o2.frequency.value = f * 0.5; e.lfo.frequency.value = f * 0.25; e.wh.frequency.value = f * 7.3; e.inBp.frequency.value = f * 4;
    e.lp.frequency.value = (300 + 1500 * rpm) * (1 - 0.35 * cruise); e.out.pan.value = (i / Math.max(1, types.length - 1) - 0.5) * 1.2;
    const mine = i === 0 ? 1 : 0.38 / Math.sqrt(types.length - 1);
    e.vol.gain.value = 0.085 * kit.vol * mine * TUNING.sound.engines * (0.45 + 0.3 + 0.2 * rpm) * (1 - 0.3 * cruise); e.inG.gain.value = 0.25 * rpm * mine * (1 - 0.5 * cruise);
    e.whG.gain.value = kit.whine * rpm * rpm * 6 * mine;
    for (const o of [e.o1, e.o2, e.lfo, e.wh, e.nz]) o.stop(secs);
  }));
}
// computer cars boost every few seconds too: theirs are quieter and never pile on top of another boost
let boostHeardT = -9;
function boostSound(car) {
  if (!actx) return;
  const now = actx.currentTime; if (!car.human && now - boostHeardT < 1.5) return;
  boostHeardT = now; sfx('boost', car, car.human ? 0.6 : 0.22);
}

// crowd: bands of noise swelling and falling, whistles, and clapping
function cheer(size = 1) {
  if (!actx || settings.sound === 'off') return;
  if (typeof sfxFiles !== 'undefined' && sfxFiles.bufs.has('cheer')) { sfx('cheer', null, Math.min(1, 0.6 + 0.3 * size)); return; } // a recorded crowd, if there is one
  const t = actx.currentTime, dur = 2.4 * size, o = aG(sfxBus, TUNING.sound.sfx);
  for (const [f, q, v] of [[600, 0.8, 0.08], [1300, 1.2, 0.065], [2600, 1.5, 0.035]]) {
    const g = aG(o, 0.0001); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v * size, t + 0.25); g.gain.setValueAtTime(v * size, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    aLfo(4 + Math.random() * 4, t, dur, g.gain, v * 0.35);
    aN(t, dur, aF('bandpass', f, q, g));
  }
  for (let k = 0; k < 3 * size; k++) { // whistles
    const st = t + 0.2 + Math.random() * dur * 0.5, g = aEnv(aG(o), st, 0.04, 0.025, 0.3), w = aO('sine', 1800 + Math.random() * 600, st, 0.4, g);
    w.frequency.linearRampToValueAtTime(2600 + Math.random() * 500, st + 0.25);
  }
  for (let k = 0; k < 40 * size; k++) { // applause
    const st = t + Math.random() * dur * 0.8; aN(st, 0.02, aF('bandpass', 1000 + Math.random() * 1500, 1.5, aEnv(aG(o), st, 0.001, 0.05 + Math.random() * 0.04, 0.018)));
  }
}

// ----- Tsunami Beach: the sea roar that builds as the wave comes in (reads the wave's clock, src/27-tsunami.js) -----
let waveRoar = null;
function waveRoarTick() {
  const T_ = window.__tsu && window.__tsu.tsu, beach = curTrack && curTrack.theme === 'beach';
  const rel = beach && T_ && T_.on && (state === 'race' || state === 'roundEnd') ? T_.rel : -1e9;
  const live = rel > -16 && rel < 6;
  if (!live) { if (waveRoar) { const w = waveRoar; waveRoar = null; w.g.gain.setTargetAtTime(0, actx.currentTime, 0.4); setTimeout(() => { try { w.src.forEach(s => s.stop()); } catch (e) {} }, 2500); } return; }
  const t = actx.currentTime;
  if (!waveRoar) {
    const g = aG(sfxBus, 0), lo = aF('lowpass', 150, 0.9, g), hiG = aG(g, 0), hi = aF('bandpass', 900, 0.6, hiG);
    const n1 = actx.createBufferSource(); n1.buffer = getNoise(); n1.loop = true; n1.playbackRate.value = 0.5; n1.connect(lo);
    const n2 = actx.createBufferSource(); n2.buffer = getNoise(); n2.loop = true; n2.connect(hi);
    const sub = actx.createOscillator(); sub.frequency.value = 34; const subG = aG(g, 0); sub.connect(subG);
    for (const s of [n1, n2, sub]) s.start(t);
    waveRoar = { g, lo, hiG, hi, subG, src: [n1, n2, sub] };
  }
  // k: 0 far out → 1 on top of you, then it fades as the water runs through
  const k = rel < 0 ? Math.pow(Math.max(0, (rel + 16) / 16), 2.2) : Math.max(0, 1 - rel / 6);
  const w = waveRoar;
  w.g.gain.setTargetAtTime(0.75 * k * TUNING.sound.sfx, t, 0.15);
  w.lo.frequency.setTargetAtTime(110 + 420 * k, t, 0.2);
  w.hiG.gain.setTargetAtTime(k > 0.45 ? (k - 0.45) * 0.55 : 0, t, 0.2); // foam hiss as the lip curls
  w.hi.frequency.setTargetAtTime(700 + 1400 * k, t, 0.2);
  w.subG.gain.setTargetAtTime(0.35 * k, t, 0.2);
}

// Starport halo jump: when a car lands, compare the real flight with the guess and nudge haloCal (06-audio.js)
function haloLearn() {
  for (const c of cars) {
    const h = c.sndHalo; if (!h || c.spSling) continue;
    c.sndHalo = null;
    const real = (typeof raceT !== 'undefined' ? raceT : 0) - h.t0, k = real / h.pred;
    if (c.alive && !c.falling && k > 0.6 && k < 2.5) haloCal += (k - haloCal) * 0.3;
  }
}
let lastSoundState = '', soundLastT = 0;
function soundTick() {
  if (!actx || actx.state !== 'running') return;
  const now = performance.now(), dt = Math.min(0.1, soundLastT ? (now - soundLastT) / 1000 : 0.016); soundLastT = now;
  if (state !== lastSoundState) { lastSoundState = state; applySoundSetting(); }
  sndMixTick();
  if (engBus && engBus.ctx === actx) { engBus.lp.frequency.setTargetAtTime(TUNING.sound.engineTone, actx.currentTime, 0.1); engBus.bass.gain.setTargetAtTime(TUNING.sound.engineBass, actx.currentTime, 0.1); }
  engineTick(dt);
  waveRoarTick();
  haloLearn();
}
// weapons that still beep the old way get their recorded sound (docs/sfx fire.<weapon>) when there is one
const WEAPON_FIRE = { oil: 'fire.oil', mine: 'fire.mine', missile: 'fire.missile', drum: 'fire.drum', flame: 'fire.flame', shock: 'fire.shock', shield: 'fire.shield', ram: 'fire.ram' };
if (typeof useItem === 'function') {
  const baseUseSnd = useItem;
  useItem = function (car) {
    const name = car && WEAPON_FIRE[car.item], rec = name && typeof sfxFiles !== 'undefined' && sfxFiles.bufs.has(name);
    if (!rec) return baseUseSnd.apply(this, arguments);
    legacyQuiet = true; let r;
    try { r = baseUseSnd.apply(this, arguments); } finally { legacyQuiet = false; }
    sfx(name, car, 1); return r;
  };
}
window.__sound = { start: () => audio(), useItem: c => useItem(c), get heard() { return sfxHeard; }, haloFlight: c => haloFlight(c), get haloCal() { return haloCal; }, engines, sfx: (n, at, k) => sfx(n, at, k), names: () => Object.keys(SFX), cheer, get ctx() { return actx; }, get master() { return masterBus; } };
// phones: stop all sound the moment the page is hidden or closed, carry on when it comes back
function pauseAudioForHidden() { if (actx && actx.state === 'running') actx.suspend().catch(() => {}); }
document.addEventListener('visibilitychange', () => {
  if (!actx) return;
  if (document.hidden) pauseAudioForHidden();
  else actx.resume().catch(() => {});
});
window.addEventListener('pagehide', pauseAudioForHidden);
window.addEventListener('blur', () => { if (IS_TOUCH) pauseAudioForHidden(); });
window.addEventListener('focus', () => { if (actx && !document.hidden) actx.resume().catch(() => {}); });
