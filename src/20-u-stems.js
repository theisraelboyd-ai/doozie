// ---------- Music from files (Sound lane): Quentin's tracks, played as stems ----------
// Quentin picked (12-17) AI-made tracks with stems over the synth band. Each song is a few looping audio files
// (drums, bass, melody, other, or one full mix) listed in docs/music/manifest.json:
//   { "songs": { "seaside": { "stems": { "drums": "seaside/drums.mp3", "bass": "seaside/bass.mp3", ... },
//                             "gain": 1, "loopStart": 0, "loopEnd": 0 } } }      (loopEnd 0 = whole file)
// Song names are the synth band's (lobby, seaside, storm, volcano, starport, bright: see pickSong in 20-t-music.js).
// A song with files plays them; a song without falls back to the synth band, so nothing is ever silent.
// The game still steers the music: stems fade in and out with musicIntensity(), the Tsunami warp bends the
// pitch down and wobbles it, the music muffles before the wave (musicFilt), and with no storm files the beach
// tune turns dark and slow after the wave; on Volcano Run the eruption brings everything in harder.
TUNING.sound.files = 2;    // loudness of music files against the synth band
TUNING_RANGES.sound.files = [0, 5, 0.1, 'Sound: music files level'];
const STEM_LEVELS = { // how loud each stem is at each intensity (0 = menu/paused, 1 = racing, 2 = tense)
  drums: [0, 1, 1.1], bass: [0.45, 1, 1.1], melody: [0.8, 0.85, 1.1], other: [1, 1, 1], mix: [0.7, 1, 1.1],
};
const stems = { manifest: null, base: 'music/', loading: new Map(), bufs: new Map(), missing: new Set(), playing: null };
function stemsLoadManifest() {
  if (stems.manifest || stems.manifestAsked) return;
  stems.manifestAsked = true;
  fetch(stems.base + 'manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : { songs: {} }).then(m => { stems.manifest = m && m.songs ? m : { songs: {} }; }).catch(() => { stems.manifest = { songs: {} }; });
}
// all of a song's files decoded, or null while loading / if any is missing
function stemsFor(name) {
  const def = stems.manifest && stems.manifest.songs[name];
  if (!def || !def.stems || stems.missing.has(name)) return null;
  if (stems.bufs.has(name)) return stems.bufs.get(name);
  if (!stems.loading.has(name)) {
    const ctx = actx, roles = Object.keys(def.stems);
    stems.loading.set(name, Promise.all(roles.map(role => {
      const src = def.stems[role], url = /^(blob:|data:|https?:)/.test(src) ? src : stems.base + src;
      return fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then(ab => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no))).then(buf => [role, buf]);
    })).then(list => { if (ctx === actx) stems.bufs.set(name, { def, list }); }).catch(() => stems.missing.add(name)));
  }
  return null;
}
function stemsStop(fade = 1.2) {
  const p = stems.playing; if (!p) return; stems.playing = null;
  const t = actx.currentTime; p.out.gain.cancelScheduledValues(t); p.out.gain.setValueAtTime(p.out.gain.value, t); p.out.gain.linearRampToValueAtTime(0, t + fade);
  setTimeout(() => { try { p.srcs.forEach(s => s.stop()); p.out.disconnect(); } catch (e) {} }, fade * 1000 + 100);
}
function stemsStart(name, set, opts = {}) {
  const t = actx.currentTime + 0.05, def = set.def, out = aG(musicBus, 0);
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + (opts.fadeIn || 1.5));
  const tone = aF('lowpass', 20000, 0.7, out); // used to darken a song (the storm made from the beach tune)
  const p = { name, out, tone, srcs: [], gains: {}, dark: !!opts.dark, def };
  for (const [role, buf] of set.list) {
    const g = aG(tone, 0), s = actx.createBufferSource(); s.buffer = buf; s.loop = true;
    if (def.loopEnd > 0) { s.loopStart = def.loopStart || 0; s.loopEnd = def.loopEnd; }
    s.connect(g); s.start(t, 0); p.srcs.push(s); p.gains[role] = g; // starts from the top (the intro), then goes round the loop
  }
  stems.playing = p;
}
// called by musicTick; true = the files have the music, so the synth band rests
function stemsTick() {
  stemsLoadManifest();
  let name = pickSong(), dark = false;
  let set = stemsFor(name);
  if (!set && name === 'storm' && !(stems.manifest && stems.manifest.songs.storm)) { set = stemsFor('seaside'); dark = !!set; } // no storm files: the beach tune, broken
  const want = set ? name : null;
  if (!want) { if (stems.playing) stemsStop(); return false; }
  if (!stems.playing || stems.playing.name !== want) {
    if (stems.playing) { stemsStop(0.8); if (typeof D !== 'undefined') D.crash(actx.currentTime + 0.05, 0.8); } // a cymbal across the change (into the storm)
    stemsStart(want, set, { dark });
  }
  const p = stems.playing, t = actx.currentTime, S = TUNING.sound;
  musicMuffle();
  const inten = name === 'lobby' ? 1 : musicIntensity(), erupt = name === 'volcano' && volcanoErupting();
  const lvl = (p.def.gain || 1) * S.files;
  for (const role in p.gains) {
    const L = STEM_LEVELS[role] || STEM_LEVELS.other;
    let v = L[Math.min(2, erupt ? 2 : inten)] * lvl;
    if (p.dark && role === 'melody') v *= 0.55;
    if (erupt && (role === 'drums' || role === 'bass')) v *= 1.25;
    p.gains[role].gain.setTargetAtTime(v, t, 0.4);
  }
  // pitch: the Tsunami warp sags and wobbles it; the storm runs slow and low; tense moments push it a touch
  const warp = mus.warp || 0, wob = warp ? 1 + 0.025 * warp * Math.sin(t * 2.3) : 1;
  const rate = (p.dark ? 0.9 : 1) * (1 - warp * 0.06) * wob * (inten >= 2 && !p.dark ? 1.02 : 1);
  for (const s of p.srcs) s.playbackRate.setTargetAtTime(rate, t, warp ? 0.25 : 0.6);
  p.tone.frequency.setTargetAtTime(p.dark ? 1400 : 20000, t, 0.5);
  return true;
}
const stemsBaseMusicTick = musicTick;
musicTick = function () {
  if (settings.sound !== 'all') { if (stems.playing) stemsStop(0.3); return stemsBaseMusicTick(); }
  if (stemsTick()) { mus.next = 0; return; }
  return stemsBaseMusicTick();
};
// for tests: use a manifest of your own (e.g. made of blob: URLs)
Object.assign(window.__sound, {
  stems: { use(manifest, base) { stemsStop(0.05); stems.manifest = manifest; stems.manifestAsked = true; if (base != null) stems.base = base; stems.bufs.clear(); stems.loading.clear(); stems.missing.clear(); },
    get playing() { return stems.playing && { name: stems.playing.name, dark: stems.playing.dark, roles: Object.keys(stems.playing.gains), rate: stems.playing.srcs[0] && stems.playing.srcs[0].playbackRate.value }; },
    get manifest() { return stems.manifest; } },
});
