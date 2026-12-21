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
// ----- downloading: starts as the page opens (title music first), so the real music is ready by the first tap
// (Quentin 12-17: no old synth tune while the real one loads; a loading screen instead)
const stemBytes = new Map(); // url -> { got, total, ab: Promise<ArrayBuffer> }
function stemFetch(url) {
  let f = stemBytes.get(url); if (f) return f;
  f = { got: 0, total: 0, done: false, failed: false };
  f.ab = fetch(url).then(async r => {
    if (!r.ok) throw new Error(url);
    f.total = +r.headers.get('content-length') || 0;
    if (!r.body || !r.body.getReader) { const ab = await r.arrayBuffer(); f.got = f.total = ab.byteLength; return ab; }
    const rd = r.body.getReader(), parts = [];
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); f.got += value.length; }
    const out = new Uint8Array(f.got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    f.total = f.got; return out.buffer;
  }).then(ab => { f.done = true; return ab; }, e => { f.failed = true; throw e; });
  stemBytes.set(url, f); return f;
}
const stemUrl = src => /^(blob:|data:|https?:)/.test(src) ? src : stems.base + src;
function stemsLoadManifest() {
  if (stems.manifest || stems.manifestAsked) return stems.manifestP;
  stems.manifestAsked = true;
  return stems.manifestP = fetch(stems.base + 'manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : { songs: {} }).then(m => { stems.manifest = m && m.songs ? m : { songs: {} }; }).catch(() => { stems.manifest = { songs: {} }; });
}
function stemsPrefetch() { // the title music first, then the rest, one at a time
  stemsLoadManifest().then(async () => {
    const songs = stems.manifest.songs, order = ['lobby', ...Object.keys(songs).filter(n => n !== 'lobby')];
    for (const n of order) if (songs[n] && songs[n].stems) for (const src of Object.values(songs[n].stems)) { try { await stemFetch(stemUrl(src)).ab; } catch (e) {} }
  });
}
// a song is settled when its files are decoded (ready) or known to be missing (the synth band plays it)
function stemsSettled(name) { const d = stems.manifest && stems.manifest.songs[name]; return !!stems.manifest && (!d || stems.missing.has(name) || stems.bufs.has(name)); }
function stemsProgress(names) {
  let got = 0, total = 0;
  for (const n of names) { const d = stems.manifest && stems.manifest.songs[n]; if (!d || !d.stems) continue; for (const src of Object.values(d.stems)) { const f = stemBytes.get(stemUrl(src)); if (f) { got += f.got; total += Math.max(f.total, f.got, 1); } else total += 1; } }
  return total ? got / total : 1;
}
// all of a song's files decoded, or null while loading / if any is missing
function stemsFor(name) {
  const def = stems.manifest && stems.manifest.songs[name];
  if (!def || !def.stems || stems.missing.has(name)) return null;
  if (stems.bufs.has(name)) return stems.bufs.get(name);
  if (!stems.loading.has(name)) {
    const ctx = actx, roles = Object.keys(def.stems);
    stems.loading.set(name, Promise.all(roles.map(role => {
      return stemFetch(stemUrl(def.stems[role])).ab.then(ab => new Promise((ok, no) => ctx.decodeAudioData(ab.slice(0), ok, no))).then(buf => [role, buf]);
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
  // the opening film (44-opening.js) plays this tune itself: carry on from the moment it had got to
  const R = stems.resume; stems.resume = null;
  const from = R && R.name === name && performance.now() < R.until ? Math.max(0, R.at() + 0.05) : 0;
  if (from) { out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + 0.4); }
  for (const [role, buf] of set.list) {
    const g = aG(tone, 0), s = actx.createBufferSource(); s.buffer = buf; s.loop = true;
    if (def.loopEnd > 0) { s.loopStart = def.loopStart || 0; s.loopEnd = def.loopEnd; }
    s.connect(g); s.start(t, from); p.srcs.push(s); p.gains[role] = g; // starts from the top (the intro) unless resuming, then goes round the loop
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
  if (musicVerbSend) musicVerbSend.gain.value = stems.playing || want ? 0 : 0.2; // real recordings bring their own room
  if (!want) {
    if (stems.playing) stemsStop();
    // still loading the real music: stay quiet rather than play the old synth tune first
    const waitFor = name === 'storm' && !(stems.manifest && stems.manifest.songs.storm) ? 'seaside' : name;
    if (!stems.manifest || !stemsSettled(waitFor)) { stemsFor(waitFor); return true; }
    return false;
  }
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
  // Quentin 12-18 heard the music slow: only the Tsunami warp and the storm change speed now, and otherwise it's pinned at exactly 1
  const rate = (p.dark ? 0.9 : 1) * (1 - warp * 0.06) * wob;
  for (const s of p.srcs) { if (rate === 1) { s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(1, t); } else s.playbackRate.setTargetAtTime(rate, t, warp ? 0.25 : 0.6); }
  p.tone.frequency.setTargetAtTime(p.dark ? 1400 : 20000, t, 0.5);
  return true;
}
// ----- the loading screen: at boot until the title music is in, and before a race until its song is in
let loadEl = null;
function musicLoadingShow(text, frac) {
  if (!loadEl) {
    loadEl = document.createElement('div'); loadEl.id = 'musicLoad';
    loadEl.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:radial-gradient(#1b2340,#05070d);color:#fff;font:700 28px DoozieBungee,system-ui,sans-serif;text-align:center';
    loadEl.innerHTML = '<div style="font-size:64px;letter-spacing:2px">DOOZIE!</div><div data-t></div><div style="width:min(60vw,520px);height:14px;border-radius:7px;background:#ffffff22;overflow:hidden"><div data-b style="height:100%;width:0;background:linear-gradient(90deg,#ffb300,#ff5722);transition:width .2s"></div></div><button data-s style="font:600 16px system-ui;background:none;border:1px solid #ffffff55;color:#ffffffaa;border-radius:8px;padding:6px 14px">Skip</button>';
    loadEl.querySelector('[data-s]').onclick = () => { musicLoading.skip = true; };
    document.body.appendChild(loadEl);
  }
  loadEl.querySelector('[data-t]').textContent = text;
  loadEl.querySelector('[data-b]').style.width = Math.round(Math.max(0.03, frac) * 100) + '%';
  loadEl.style.display = 'flex';
}
function musicLoadingHide() { if (loadEl) loadEl.style.display = 'none'; }
const musicLoading = { skip: false };
// wait (with the loading screen) until these songs are downloaded and decoded, or the time runs out
function musicLoadingWait(names, text, maxS, then) {
  const t0 = performance.now(); musicLoading.skip = false;
  const step = () => {
    if (stems.manifest) names.forEach(n => stemsFor(n));
    const ready = !!stems.manifest && names.every(stemsSettled);
    if (ready || musicLoading.skip || performance.now() - t0 > maxS * 1000 || settings.sound !== 'all') { musicLoadingHide(); then(); return; }
    if (performance.now() - t0 > 250) musicLoadingShow(text, stemsProgress(names)); // a quick load never flashes the screen
    setTimeout(step, 100);
  };
  step();
}
const MUSIC_PRELOAD = !URLQ.has('chopper') && !URLQ.has('noMusicFiles');
if (MUSIC_PRELOAD) {
  stemsPrefetch();
  // boot: show the loading screen until the title music has downloaded (decoding waits for the first tap)
  const bootT0 = performance.now(), boot = () => {
    const lob = stems.manifest && stems.manifest.songs.lobby, f = lob && lob.stems && stemBytes.get(stemUrl(Object.values(lob.stems)[0]));
    const done = !!stems.manifest && (!lob || (f && (f.done || f.failed)));
    if (done || musicLoading.skip || performance.now() - bootT0 > 20000) { musicLoadingHide(); return; }
    if (performance.now() - bootT0 > 300) musicLoadingShow('Welcome to Doozie! Loading, please wait…', stemsProgress(['lobby']));
    setTimeout(boot, 100);
  };
  boot();
  // before a race: hold on the loading screen until the track's song is in
  const baseStart = startMatch;
  startMatch = function () {
    if (netClient || state !== 'menu' && state !== 'matchEnd' && state !== 'playing-local') return baseStart.apply(this, arguments);
    if (musicLoading.busy) return; // already waiting to start
    audio();
    const pick = settings.track === 'random' ? TRACKS.filter(t => !t.test) : [TRACKS.find(t => t.id === settings.track) || TRACKS[0]];
    const songs = [...new Set(pick.map(t => THEME_SONG[t.theme] || 'bright'))];
    const args = arguments, self = this;
    musicLoading.busy = true;
    musicLoadingWait(songs, 'Welcome to Doozie! Loading, please wait…', 15, () => { musicLoading.busy = false; baseStart.apply(self, args); });
  };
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
