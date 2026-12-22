// ---------- Music (Sound lane): a small band the game plays itself ----------
// Every tune here is original and written as note patterns in this file; every instrument is synthesised.
// One song per track (curTrack.theme), one for the lobby. Songs get busier with musicIntensity():
// 0 = menu/paused, 1 = racing, 2 = tense (final lap, last two cars, flag nearly won).
// Tsunami Beach: the ice-cream-van chime warps as the wave clues start (mus.warp, set by 27-tsunami.js),
// the music holds its breath just before the wave lands, then plays the "storm" version once the beach is wrecked.
// Volcano Run: tribal drums inside the mountain, busier each lap; the eruption (window.__volcano.phase / mus.event = 'erupt') switches to the eruption section.
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const mus = { event: null, next: 0, step: 0, bar: 0, song: null, warp: 0, eruptT: 0, lastInten: 0, fill: false };
function songRand(bar, step, salt) { // repeats every 8 bars so tunes are catchy
  let h = ((bar % 8) * 131 + step * 17 + salt * 7919) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function musicIntensity() {
  if (state === 'menu' || state === 'paused') return 0;
  if (state !== 'race') return 1;
  const alive = activeCars().filter(c => c.alive && !c.falling).length;
  if (settings.mode === 'laps' && typeof finalLapSaid !== 'undefined' && finalLapSaid) return 2;
  if (settings.mode === 'flag' && flag.holder && flag.holder.flagT > FLAG_WIN - 6) return 2;
  if (settings.mode === 'knockout' && alive === 2 && activeCars().length > 2) return 2;
  if (typeof volcanoErupting === 'function' && volcanoErupting()) return 2;
  return 1;
}

// ----- the band -----
let mDelay = null;
function musicDelay() { // a tempo echo for chimes, arps and leads
  if (!mDelay || mDelay.ctx !== actx) {
    const inG = actx.createGain(), d = actx.createDelay(1.5), fb = actx.createGain(), lp = aF('lowpass', 2600, 0.6, null), out = actx.createGain();
    fb.gain.value = 0.32; out.gain.value = 0.5; inG.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out); out.connect(musicFilt);
    mDelay = { ctx: actx, inG, d };
  }
  return mDelay.inG;
}
const wf = (f, t) => mus.warp ? f * (1 - mus.warp * 0.09 * (1 + 0.5 * Math.sin(t * 2.3))) : f; // the warp sags and wobbles every note
function mOut(v, t, a, d, hold = 0, echo = 0) { const g = aEnv(aG(musicBus), t, a, v, d, hold); if (echo) g.connect(aG(musicDelay(), echo)); return g; }
function warble(o, f, t, dur) { if (mus.warp > 0.15) aLfo(4 + mus.warp * 3, t, dur, o.frequency, f * 0.025 * mus.warp); }
const I = {
  bell(n, t, dur, v, echo = 0.4) { const f = wf(midi(n), t), g = mOut(1, t, 0.001, dur + 0.1, 0, echo); const o = aBell(f, t, dur, v, g, 3.5, 2.4); warble(o, f, t, dur); const o2 = aBell(f * 1.003 + mus.warp * 4, t, dur, v * 0.5, g, 5.4, 1.2); warble(o2, f, t, dur); },
  steel(n, t, v) { const f = wf(midi(n), t), g = mOut(1, t, 0.001, 0.8, 0, 0.25); const o = aBell(f, t, 0.7, v, g, 2.0, 1.3); o.frequency.setValueAtTime(f * 1.03, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); aBell(f * 2, t, 0.25, v * 0.3, g, 1, 0.5); },
  ep(n, t, dur, v) { const f = wf(midi(n), t), g = mOut(1, t, 0.001, dur + 0.2); aBell(f, t, dur, v, g, 1, 1.6); aBell(f * 4, t, 0.12, v * 0.15, g, 3.5, 0.8); },
  pluck(n, t, v, dur = 0.35, echo = 0) {
    const f = wf(midi(n), t), g = mOut(v, t, 0.002, dur, 0, echo), lp = aF('lowpass', 4500, 1.5, g);
    lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(500, t + dur * 0.6); aO('sawtooth', f, t, dur + 0.05, lp); aO('triangle', f * 2.005, t, dur, aG(lp, 0.4));
  },
  bass(n, t, dur, v, kind = 'round') {
    const f = wf(midi(n), t), g = mOut(v, t, 0.004, dur, dur * 0.3);
    if (kind === 'round') { const lp = aF('lowpass', 900, 1, g); aO('triangle', f, t, dur * 1.4, lp); aO('sine', f, t, dur * 1.4, aG(lp, 0.8)); return; }
    if (kind === 'synth') { const lp = aF('lowpass', 2000, 6, g); lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(260, t + dur * 0.9); aO('sawtooth', f, t, dur * 1.4, lp); aO('sawtooth', f * 1.006, t, dur * 1.4, lp); aO('sine', f / 2, t, dur * 1.4, aG(g, 0.6)); return; }
    // dist: a growling saw through a fuzz
    const lp = aF('lowpass', 1500, 1.5, g), sh = aShape(5, lp); aO('sawtooth', f, t, dur * 1.4, sh); aO('square', f / 2, t, dur * 1.4, aG(sh, 0.5));
  },
  pad(ns, t, dur, v, bright = 1200) {
    const g = mOut(v, t, dur * 0.3, dur * 0.6, dur * 0.2), lp = aF('lowpass', bright, 0.8, g);
    for (const n of ns) { const f = wf(midi(n), t); aO('sawtooth', f, t, dur * 1.2, aG(lp, 0.3)); aO('sawtooth', f * 1.005, t, dur * 1.2, aG(lp, 0.3)); }
  },
  lead(n, t, dur, v, type = 'square', echo = 0.35) {
    const f = wf(midi(n), t), g = mOut(v, t, 0.01, dur * 0.7, dur * 0.3, echo), lp = aF('lowpass', 3400, 1, g);
    const a = aO(type, f, t, dur * 1.1, lp), b = aO(type, f * 1.004, t, dur * 1.1, aG(lp, 0.6));
    if (dur > 0.2) { const vg = actx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + 0.25); vg.connect(a.frequency); vg.connect(b.frequency); aO('sine', 5.5, t, dur * 1.1, vg); }
  },
  brass(ns, t, dur, v) {
    const g = mOut(v, t, 0.02, dur * 0.7, dur * 0.2), lp = aF('lowpass', 700, 2, g);
    lp.frequency.setValueAtTime(600, t); lp.frequency.exponentialRampToValueAtTime(3000, t + 0.06); lp.frequency.exponentialRampToValueAtTime(1100, t + dur);
    for (const n of ns) { const f = wf(midi(n), t); aO('sawtooth', f, t, dur * 1.1, aG(lp, 0.4)); aO('sawtooth', f * 1.006, t, dur * 1.1, aG(lp, 0.4)); }
  },
  choir(ns, t, dur, v) { // "aah": buzzy voices through vowel formants
    const g = mOut(v, t, dur * 0.35, dur * 0.5, dur * 0.2), f1 = aF('bandpass', 730, 4, g), f2 = aF('bandpass', 1090, 5, aG(g, 0.6)), f3 = aF('bandpass', 2440, 6, aG(g, 0.3));
    for (const n of ns) for (const d of [0.996, 1.004]) { const o = aO('sawtooth', wf(midi(n), t) * d, t, dur * 1.1, f1); o.connect(f2); o.connect(f3); aLfo(5 + Math.random(), t, dur * 1.1, o.frequency, midi(n) * 0.006); }
  },
};
const D = {
  kick(t, v = 1) { const g = mOut(0.6 * v, t, 0.002, 0.22); const o = aO('sine', 150, t, 0.25, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.13); aN(t, 0.01, aF('highpass', 3000, 0.7, mOut(0.12 * v, t, 0.001, 0.01))); },
  snare(t, v = 1) { aN(t, 0.18, aF('bandpass', 2000, 0.8, mOut(0.28 * v, t, 0.001, 0.15))); aO('triangle', 185, t, 0.1, mOut(0.15 * v, t, 0.001, 0.08)); musicVerbSend && aN(t, 0.2, aF('highpass', 1500, 0.7, aEnv(aG(musicVerbSend), t, 0.001, 0.25 * v, 0.18))); },
  clap(t, v = 1) { for (const d of [0, 0.011, 0.022]) aN(t + d, 0.02, aF('bandpass', 1300, 1.5, mOut(0.25 * v, t + d, 0.001, 0.015))); aN(t + 0.03, 0.2, aF('bandpass', 1300, 1.2, mOut(0.12 * v, t + 0.03, 0.001, 0.16))); },
  hat(t, v = 1, open = false) { const len = open ? 0.22 : 0.035; aN(t, len + 0.01, aF('highpass', 7500, 0.8, mOut(0.08 * v, t, 0.001, len)), 1.2); },
  shaker(t, v = 1) { aN(t, 0.07, aF('highpass', 5200, 0.8, mOut(0.05 * v, t, 0.012, 0.05))); },
  rim(t, v = 1) { aO('triangle', 1700, t, 0.03, mOut(0.12 * v, t, 0.001, 0.025)); aN(t, 0.02, aF('bandpass', 3000, 2, mOut(0.1 * v, t, 0.001, 0.02))); },
  cowbell(t, v = 1) { const g = mOut(0.06 * v, t, 0.001, 0.25), bp = aF('bandpass', 800, 3, g); aO('square', 540, t, 0.3, bp); aO('square', 800, t, 0.3, bp); },
  tom(t, n, v = 1) { const f = midi(n), g = mOut(0.35 * v, t, 0.002, 0.35); const o = aO('sine', f * 1.6, t, 0.4, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.08); aN(t, 0.05, aF('lowpass', 1200, 1, mOut(0.1 * v, t, 0.001, 0.04))); },
  crash(t, v = 1) { aN(t, 1.8, aF('highpass', 4500, 0.5, mOut(0.13 * v, t, 0.002, 1.6)), 1); },
};
// chord helpers: a chord is semitones from the song key
const chordAt = (s, bar) => s.prog[bar % s.prog.length];

// ----- the songs -----
const SONGS = {
  // the lobby: laid-back electric piano, walking bass, brushes
  lobby: { bpm: 108, swing: 0.12, key: 48, ignoreInten: true,
    prog: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]],
    tune: [[16, , , , 14, , 12, , , , 11, , 12, , , ,], [9, , , , , , 12, , 16, , , , , , , ,], [17, , , , 16, , 14, , , , 12, , 14, , , ,], [11, , , , , , 7, , , , , , , , , ,]],
    play(s, t, step, bar, inten, sd) {
      const ch = chordAt(s, bar), nx = chordAt(s, bar + 1);
      if (step === 0 || step === 6) for (const n of ch) I.ep(s.key + 12 + n, t + Math.random() * 0.01, sd * (step ? 9 : 5), 0.05);
      if (step % 4 === 0) { const walk = [ch[0], ch[1], ch[2], nx[0] - 1][step / 4]; I.bass(s.key - 12 + walk, t, sd * 3.2, 0.2); }
      if (bar % 8 >= 4) { const n = s.tune[bar % 4][step]; if (n != null) I.bell(s.key + 12 + n, t, sd * 6, 0.07, 0.3); }
      if (step % 4 === 0) D.kick(t, step === 0 ? 0.6 : 0.3); if (step === 4 || step === 12) D.rim(t, 0.8); D.shaker(t, step % 2 ? 0.6 : 1);
    } },
  // Tsunami Beach: a bouncy seaside calypso with the ice-cream van's chime on top
  seaside: { bpm: 124, swing: 0.15, key: 53,
    prog: [[0, 4, 7], [0, 4, 7], [5, 9, 12], [7, 11, 14], [2, 5, 9], [5, 9, 12], [2, 6, 9], [7, 10, 16]],
    // the van's chime: two bars, semitones above the key (played on a warped music box)
    jingle: [0, , 4, , 7, , 4, , 9, , 7, , 4, , 2, , 0, , 4, , 7, , 12, , 11, , 9, , 7, , , ,],
    // steel-pan tune for the second half of each 16 bars
    tune: [[12, , , , 9, , 7, , 9, , , , 12, , , ,], [14, , 12, , 9, , , , 7, , , , , , , ,], [10, , , , 14, , , , 17, , , , 14, , 12, ,], [12, , , , , , 10, , 7, , , , , , , ,],
      [9, , , , 14, , , , 12, , 9, , 5, , , ,], [10, , , , 9, , 10, , 14, , , , , , , ,], [11, , , , 14, , , , 19, , , , 17, , 14, ,], [16, , , , , , 14, , 12, , , , 10, , 7, ,]],
    play(s, t, step, bar, inten, sd) {
      const ch = chordAt(s, bar), B = bar % 16 >= 8, root = s.key + ch[0];
      if (step === 0) I.pad(ch.map(n => s.key + 12 + n), t, sd * 16, inten ? 0.04 : 0.07, 1000);
      const j = s.jingle[(bar % 2) * 16 + step]; // the chime: always in the verse, every other bar in the chorus
      if (j != null && (!B || bar % 2 === 1 || inten === 0)) I.bell(s.key + 24 + j, t, sd * 4, 0.09);
      if (!inten) return;
      if (step === 0 || step === 6) I.bass(root - 12, t, sd * 1.8, 0.22); if (step === 8) I.bass(root - 5, t, sd * 1.8, 0.2); if (step === 14) I.bass(root - 12 + 12, t, sd, 0.14);
      if (step === 4 || step === 12 || (B && step === 14)) ch.forEach((n, i) => I.pluck(s.key + 12 + n, t + i * 0.012, 0.06, sd * 1.6));
      if (B) { const n = s.tune[bar % 8][step]; if (n != null) I.steel(s.key + 24 + n, t, inten >= 2 ? 0.13 : 0.1); }
      if (step === 0 || step === 8 || (B && step === 10)) D.kick(t, 0.8); if (step === 4 || step === 12) D.clap(t, 0.6);
      D.shaker(t, step % 4 === 2 ? 1 : 0.5); if (B && (step === 6 || step === 14)) D.cowbell(t, 0.7);
      if (inten >= 2 && step % 2 === 0) D.hat(t, 0.8);
    } },
  // Tsunami Beach after the wave: the same tune, minor and stormy
  storm: { bpm: 134, swing: 0.05, key: 53,
    prog: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 3, 7], [-4, 0, 3], [5, 8, 12], [7, 11, 14]],
    play(s, t, step, bar, inten, sd) {
      const ch = chordAt(s, bar), root = s.key + ch[0], minor = n => (n % 12 === 4 || n % 12 === 9 || n % 12 === 11 ? n - 1 : n);
      if (step === 0) { I.pad(ch.map(n => s.key + 12 + n), t, sd * 16, 0.05, 700); if (bar % 4 === 0) D.crash(t, 0.7); }
      const j = SONGS.seaside.jingle[(bar % 2) * 16 + step]; if (j != null) I.bell(s.key + 24 + minor(j), t, sd * 3, 0.07, 0.5);
      if (!inten) return;
      if (step % 2 === 0) I.bass(root - 12 + (step % 8 === 6 ? 7 : 0), t, sd * 1.5, 0.2, 'dist');
      if (bar % 16 >= 8) { const n = SONGS.seaside.tune[bar % 8][step]; if (n != null) I.lead(s.key + 12 + minor(n), t, sd * 2.5, 0.06, 'sawtooth'); }
      if (step % 4 === 0) D.kick(t); if (step === 4 || step === 12) D.snare(t, 0.9); if (step % 2 === 0) D.hat(t, step % 4 ? 1 : 0.5);
      if (step >= 12 && bar % 4 === 3) D.tom(t, 45 - (step - 12) * 2, 0.8);
    } },
  // Volcano Run: tribal toms and a growling bass inside the mountain; it all doubles up when it blows
  volcano: { bpm: 140, swing: 0, key: 40,
    prog: [[0, 7, 12], [0, 7, 12], [1, 8, 13], [0, 7, 12], [-4, 3, 8], [-2, 5, 10], [0, 7, 12], [1, 8, 13]],
    riff: [0, 0, 12, 0, 1, 0, 3, 0],
    play(s, t, step, bar, inten, sd) {
      const ch = chordAt(s, bar), root = s.key + ch[0], erupt = volcanoErupting(), lap = volcanoLap();
      if (step === 0 && (bar % 2 === 0 || erupt)) I.choir([s.key + 24 + ch[0], s.key + 24 + ch[1], s.key + 36 + (erupt ? ch[0] : -5)], t, sd * (erupt ? 16 : 32), erupt ? 0.06 : 0.045);
      if (erupt && step === 0 && bar % 4 === 0) D.crash(t, 0.9);
      if (!inten) { if (step === 0 || step === 10) D.tom(t, 38, 0.6); return; }
      if (step % 2 === 0) I.bass(root + s.riff[(step / 2) % 8], t, sd * 1.6, 0.17, 'dist');
      // the drums: a tribal pattern that gets busier lap by lap
      if ([0, 3, 6, 10, 12].includes(step)) D.tom(t, step === 12 ? 43 : 38, 0.8);
      if (lap >= 2 || erupt) { if (step === 7 || step === 14) D.tom(t, 47, 0.6); }
      if (step === 0 || step === 8 || (erupt && step % 4 === 2)) D.kick(t);
      if (step === 12 || ((lap >= 2 || erupt) && step === 4)) D.snare(t, 0.9);
      if (erupt || inten >= 2) { if (step % 2 === 0) D.hat(t, 0.8); }
      if ((bar % 4 === 0 || erupt) && (step === 0 || step === 6)) I.brass([root + 12, root + 19, root + 24], t, sd * (step ? 2 : 3), 0.1);
      if (erupt || inten >= 2) { // the alarm-call lead
        if (songRand(bar, step, 7) < 0.4 && step % 2 === 0) { const sc = [0, 1, 3, 5, 7, 8, 10, 12]; I.lead(s.key + 36 + sc[Math.floor(songRand(bar, step, 2) * sc.length)], t, sd * 2, 0.045, 'sawtooth', 0.2); }
      }
    } },
  // Starport Loop: synthwave in space: arpeggios with echo, pumping bass, a big lead
  starport: { bpm: 118, swing: 0, key: 45,
    prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5], [0, 3, 7], [-4, 0, 3], [5, 8, 12], [7, 11, 14]],
    tune: [[12, , , , , , , , 15, , , , 14, , 12, ,], [8, , , , , , , , , , , , 7, , 8, ,], [10, , , , , , 12, , , , 15, , , , , ,], [14, , , , , , , , 10, , , , , , , ,],
      [12, , , , , , , , 19, , , , 17, , 15, ,], [17, , , , , , 15, , , , 12, , , , , ,], [14, , , , 12, , , , 17, , , , 15, , 14, ,], [11, , , , , , , , 14, , , , , , , ,]],
    play(s, t, step, bar, inten, sd) {
      const ch = chordAt(s, bar), root = s.key + ch[0], B = bar % 16 >= 8;
      if (step === 0) I.pad(ch.map(n => s.key + 12 + n), t, sd * 16, inten ? 0.035 : 0.06, 1500 + 700 * Math.sin(bar * 0.7));
      // the arp: 16ths over the chord, the filter opening and closing over 8 bars
      const arp = [0, 1, 2, 1, 2, 0, 1, 2], oct = step >= 8 ? 24 : 12;
      if (inten || step % 2 === 0) I.pluck(s.key + oct + ch[arp[step % 8]], t, inten ? 0.035 : 0.03, sd * 1.2, 0.5);
      if (!inten) return;
      if (step % 2 === 0) I.bass(root - 12 + (step % 4 === 2 ? 12 : 0), t, sd * 1.6, 0.18, 'synth');
      if (B || inten >= 2) { const n = s.tune[bar % 8][step]; if (n != null) I.lead(s.key + 24 + n, t, sd * 3.5, 0.05, 'sawtooth', 0.45); }
      if (step % 4 === 0) D.kick(t, 0.9); if (step === 4 || step === 12) { D.snare(t, 0.7); D.clap(t, 0.5); }
      if (step % 4 === 2) D.hat(t, 0.9, true); else if (inten >= 2) D.hat(t, 0.5);
      if (step === 0 && bar % 8 === 0) D.crash(t, 0.6);
    } },
  // Test Hill and anything else: bright pop-rock
  bright: { bpm: 128, swing: 0, key: 55,
    prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
    play(s, t, step, bar, inten, sd) {
      const ch = chordAt(s, bar), root = s.key + ch[0];
      if (step === 0) I.pad(ch.map(n => s.key + 12 + n), t, sd * 16, inten ? 0.035 : 0.06, 1400);
      if (step % 2 === 0) I.pluck(s.key + 24 + ch[(step / 2) % 3] + (step >= 8 ? 12 : 0), t, 0.03, sd * 1.2, 0.3);
      if (!inten) return;
      if (step % 2 === 0) I.bass(root - 12 + (step % 8 === 6 ? 7 : 0), t, sd * 1.7, 0.18);
      if (inten >= 2 && songRand(bar, step, 3) < 0.4) { const sc = [0, 2, 4, 7, 9, 12]; I.lead(s.key + 24 + sc[Math.floor(songRand(bar, step, 9) * sc.length)], t, sd * 1.8, 0.045); }
      if (step % 8 === 0 || (inten >= 2 && step % 8 === 6)) D.kick(t); if (step % 8 === 4) D.snare(t); if (step % 2 === 0 || inten >= 2) D.hat(t, step % 4 === 2 ? 1 : 0.6);
    } },
};
const THEME_SONG = { beach: 'seaside', volcano: 'volcano', starport: 'starport', space: 'starport', thistle: 'thistle', dunes: 'dunes', forest: 'forest' };
// Thistlebridge and Sunfall Dunes only have recorded music (Quentin's Mureka tracks); the synth band stands in with its nearest tunes
SONGS.thistle = SONGS.thistle || SONGS.lobby; SONGS.dunes = SONGS.dunes || SONGS.bright;
// Volcano Run (src/28-volcano.js): window.__volcano = { phase: 'calm' | 'building' | 'erupting', build 0..1, lap 1..3 in the cycle }
function volcanoErupting() { const V = window.__volcano; return !!((V && (V.phase === 'erupting' || V.erupting)) || mus.event === 'erupt' || (mus.eruptT && performance.now() - mus.eruptT < 40000 && !V)); }
function volcanoLap() { const V = window.__volcano; if (V && V.lap) return V.phase === 'building' ? 3 : V.lap; let l = 1; for (const c of cars) if (c.active && c.lapShown > l) l = c.lapShown; return l; }
function pickSong() {
  if (state === 'menu') return 'lobby';
  const th = curTrack && curTrack.theme;
  if (th === 'beach') { const T_ = window.__tsu && window.__tsu.tsu; if (T_ && T_.on && (T_.wrecked || T_.rel > 1)) return 'storm'; }
  return THEME_SONG[th] || 'bright';
}
// muffle: paused = through a wall; Tsunami Beach = the music sinks with the warp and holds its breath before the wave
function musicMuffle() {
  if (!actx || !musicFilt) return;
  const t = actx.currentTime, T_ = window.__tsu && window.__tsu.tsu;
  const rel = curTrack && curTrack.theme === 'beach' && T_ && T_.on ? T_.rel : -1e9, inhale = rel > -2.5 && rel < 0.3;
  let cut = 20000 * Math.pow(0.08, mus.warp || 0);
  if (state === 'paused') cut = Math.min(cut, 650);
  if (inhale) cut = 220;
  musicFilt.frequency.setTargetAtTime(cut, t, inhale ? 0.4 : 0.15);
  musicBus.gain.setTargetAtTime(settings.sound === 'all' ? musicLevel() * TUNING.sound.music * (inhale ? 0.4 : 1) : 0, t, 0.3);
}
function musicTick() {
  if (settings.sound !== 'all') { mus.next = 0; return; }
  const name = pickSong(), song = SONGS[name], t = actx.currentTime;
  if (mus.song !== name || !mus.next || mus.next < t - 0.5) {
    if (mus.song && mus.song !== name && name !== 'lobby' && mus.song !== 'lobby' && mus.next) D.crash(t + 0.05, 0.8); // a cymbal across the change (storm, eruption)
    mus.song = name; mus.next = t + 0.1; mus.step = 0; mus.bar = 0;
  }
  musicMuffle();
  let inten = song.ignoreInten ? 1 : musicIntensity();
  // going tense: a drum fill into the next bar, then a crash
  if (inten === 2 && mus.lastInten < 2 && state === 'race') mus.fill = true;
  mus.lastInten = inten;
  const fast = inten >= 2 ? 1.06 : 1, erupt = name === 'volcano' && volcanoErupting() ? 1.1 : 1;
  const sd = 60 / (song.bpm * fast * erupt) / 4 * (1 + (mus.warp || 0) * 0.35);
  while (mus.next < t + 0.3) {
    const swing = mus.step % 2 ? song.swing * sd : 0, at = mus.next + swing;
    song.play(song, at, mus.step, mus.bar, inten, sd);
    if (mus.fill && mus.step >= 8) { D.snare(at, 0.4 + (mus.step - 8) * 0.08); if (mus.step >= 12) D.tom(at, 50 - (mus.step - 12) * 3, 0.6); if (mus.step === 15) { mus.fill = false; mus.crashNext = true; } }
    if (mus.crashNext && mus.step === 0) { mus.crashNext = false; D.crash(at, 1); }
    mus.next += sd; mus.step++;
    if (mus.step >= 16) { mus.step = 0; mus.bar++; }
  }
}
// music runs on its own timer so a slow frame never makes it stutter
setInterval(() => { if (actx && actx.state === 'running') musicTick(); }, 60);

// ----- previews: render a song or a sound into a buffer, off the speakers (sound board, tests) -----
async function soundRender(secs, play) {
  const saved = [actx, sfxBus, musicBus, masterBus, musicFilt, musicDuck, verbSend, musicVerbSend, dryBus];
  const off = new OfflineAudioContext(2, Math.ceil(secs * 44100), 44100);
  try {
    actx = off; audioGraph(off); musicBus.gain.value = 0.3; play(off);
  } finally { [actx, sfxBus, musicBus, masterBus, musicFilt, musicDuck, verbSend, musicVerbSend, dryBus] = saved; }
  return off.startRendering();
}
function songRender(name, bars = 8, inten = 1, opts = {}) {
  const song = SONGS[name], sd = 60 / song.bpm / 4, keep = { warp: mus.warp, eruptT: mus.eruptT };
  return soundRender(bars * 16 * sd + 2, () => {
    mus.warp = opts.warp || 0; mus.eruptT = opts.erupt ? performance.now() : 0;
    for (let b = 0; b < bars; b++) for (let s = 0; s < 16; s++) { const t = 0.1 + (b * 16 + s) * sd; song.play(song, t + (s % 2 ? song.swing * sd : 0), s, b, inten, sd); }
    Object.assign(mus, keep);
  });
}
function sfxRender(name, k = 1, secs = 3) { return soundRender(secs, () => { const s = SFX[name]; s.f(0.05, sndOut(null, s.v != null ? s.v : 1), k); }); }
Object.assign(window.__sound, { engineRender: (...a) => engineRender(...a), mus, songs: () => Object.keys(SONGS), songRender, sfxRender });
