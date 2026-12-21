// ---------- Character voices (Sound lane) ----------
// Quentin (12-17): "Mashed had some great overdubbed voices for each character... we have the AI voices now
// for some comedy action", then "we need more characters... comedy above all". The cast is in
// docs/voices-cast.json (recorded in docs/voices.html on ElevenLabs); every match each car gets a different
// random character that has recordings (car.voiceId). Clips are named sounds voice.<character>.<event> in
// docs/sfx/manifest.json and play through sfx(). With no recordings the cars stay quiet.
// Events: start, pickup, fire, hurt, ko, win. Kept sparse: one voice at a time, a gap between lines, and the
// everyday ones (pickup, fire, hurt) only some of the time. Your own car talks more than the computer's.
TUNING.sound.voices = 1.2;     // voice level
TUNING.sound.voiceGap = 1.5;   // least seconds between any two lines (lines are one-second barks)
TUNING.sound.voiceChat = 0.5;  // how chatty: chance an everyday moment gets a line (knock-outs and wins always do)
TUNING_RANGES.sound.voices = [0, 3, 0.05, 'Sound: character voices level'];
TUNING_RANGES.sound.voiceGap = [0.5, 10, 0.5, 'Sound: least gap between voice lines (s)'];
TUNING_RANGES.sound.voiceChat = [0, 1, 0.05, 'Sound: how chatty the cars are'];
const VOICE_MUST = { ko: 1, win: 1, start: 1 };
const voice_ = { last: -99, carLast: new Map(), busyTill: 0, bags: new Map(), lastIdx: new Map(), evLast: new Map() };
function voiceCast() { // characters that have any recordings
  const ids = new Set(); if (typeof sfxFiles !== 'undefined') for (const k of sfxFiles.bufs.keys()) if (k.startsWith('voice.')) ids.add(k.split('.')[1]);
  return [...ids];
}
function voiceAssign(car) { // a character nobody else in this match has, if there is one left
  const taken = new Set(cars.filter(c => c !== car && c.active).map(c => c.voiceId)), all = voiceCast(), free = all.filter(id => !taken.has(id));
  const pool = free.length ? free : all; car.voiceId = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}
function carSays(car, ev, force) {
  if (!actx || actx.state !== 'running' || !car || settings.sound === 'off' || netClient) return;
  if (!car.voiceId || !sfxFiles.bufs.has(`voice.${car.voiceId}.ko`) && !voiceCast().includes(car.voiceId)) voiceAssign(car);
  const name = `voice.${car.voiceId}.${ev}`, list = typeof sfxFiles !== 'undefined' && sfxFiles.bufs.get(name);
  if (!list || !list.length) return;
  const now = actx.currentTime, S = TUNING.sound, must = VOICE_MUST[ev] || force;
  if (!must) {
    if (now < voice_.busyTill || now - voice_.last < S.voiceGap) return;
    if (now - (voice_.carLast.get(car) || -99) < S.voiceGap * 2.5) return;
    if (Math.random() > S.voiceChat * (car.human ? 1 : 0.45)) return;
    if (now - (voice_.evLast.get(car.i + ev) || -99) < 12) return; // the same car doesn't repeat the same kind of line within 12 s
  } else if (now < voice_.busyTill - 0.6) return; // let a knock-out line finish before the next
  voice_.last = now; sfxBusyT = now; voice_.carLast.set(car, now); voice_.evLast.set(car.i + ev, now);
  // never the same line twice running: a shuffled bag per character and event
  let bag = voice_.bags.get(name); if (!bag || !bag.length) { bag = list.map((_, i) => i).sort(() => Math.random() - 0.5); if (bag.length > 1 && bag[0] === voice_.lastIdx.get(name)) bag.push(bag.shift()); voice_.bags.set(name, bag); }
  const bi = bag.shift(); voice_.lastIdx.set(name, bi); const b = list[bi];
  voice_.busyTill = now + b.duration;
  sfxSay(name, b, car);
  return b.duration;
}
function sfxSay(name, buf, car) { // like sfx(), but a chosen clip so we know how long it runs
  const s = actx.createBufferSource(); s.buffer = buf;
  const g = sndOut(car, 1, true), o = aG(g, TUNING.sound.voices); s.connect(o); s.start(actx.currentTime + 0.005);
  duckMusic(0.35, buf.duration * 0.8, 0.6);
}
// one on one on a long straight (Quentin 12-18): the time for a few seconds of call and response.
// The car in front teases, the other answers. TUNING.sound.duelGap seconds between exchanges.
TUNING.sound.duelGap = 14; TUNING_RANGES.sound.duelGap = [4, 60, 1, 'Sound: seconds between one-on-one banter'];
const duel = { last: -99 };
function onStraight(c, metres = 45) {
  const k = c.idx, j = (k + Math.round(metres / SPACING)) % N;
  return TAN[k] && TAN[j] && TAN[k].x * TAN[j].x + TAN[k].z * TAN[j].z > 0.985 && !c.air && !(c.spin > 0); // under ~10 degrees of bend ahead
}
function duelTick() {
  if (state !== 'race' || netClient || !actx || actx.state !== 'running') return;
  const now = actx.currentTime;
  if (now - duel.last < TUNING.sound.duelGap || now < voice_.busyTill + 0.5) return;
  const alive = activeCars().filter(c => c.alive && !c.falling);
  if (alive.length !== 2 || activeCars().length < 2 || !alive.every(c => onStraight(c))) return;
  const [a, b] = alive[0].prog >= alive[1].prog ? alive : [alive[1], alive[0]]; // the leader teases
  const has = (c, ev) => { if (!c.voiceId) voiceAssign(c); return sfxFiles.bufs.has(`voice.${c.voiceId}.${ev}`); };
  if (!has(a, 'taunt') || !has(b, 'reply')) return;
  duel.last = now;
  const d = carSays(a, 'taunt', true);
  if (d) setTimeout(() => { if (state === 'race' && b.alive) carSays(b, 'reply', true); }, (d + 0.3) * 1000);
}
// the hooks: wrap the shared functions from here so the other lanes' files stay untouched
{
  const baseGive = giveItem; giveItem = function (car) { const r = baseGive.apply(this, arguments); if (state === 'race') carSays(car, 'pickup'); return r; };
  const baseUse = useItem; useItem = function (car) { const had = car && car.item; const r = baseUse.apply(this, arguments); if (had && state === 'race') carSays(car, 'fire'); return r; };
  const baseShove = shove; shove = function (car, nx, nz, power) { const was = car.shield > 0; const r = baseShove.apply(this, arguments); if (!was && power > 8 && car.alive) carSays(car, 'hurt'); return r; };
  const baseKo = knockOut; knockOut = function (car) { const was = car.alive; const r = baseKo.apply(this, arguments); if (was) carSays(car, 'ko'); return r; };
  const baseEnd = endRound; endRound = function () { const r = baseEnd.apply(this, arguments); if (state === 'roundEnd' && lastWinner) setTimeout(() => carSays(lastWinner, 'win'), 700); return r; };
}
// new match: shuffle the cast onto the cars, and say who's who (called as the first countdown starts)
function voiceNewMatch() {
  if (netClient || !voiceCast().length) return;
  for (const c of cars) c.voiceId = null;
  const cast = voiceCast(), act = activeCars();
  for (const c of act) { const want = settings.voiceOf && settings.voiceOf[c.i]; if (want && cast.includes(want)) c.voiceId = want; } // picked in the lobby
  for (const c of act) if (!c.voiceId) voiceAssign(c); // the rest get someone nobody picked
  const names = window.__voiceNames || {};
  toast(activeCars().map(c => `<b style="color:${c.color.css}">${c.color.name}</b> ${names[c.voiceId] || c.voiceId}`).join(' · '));
}
fetch('voices-cast.json').then(r => r.ok ? r.json() : null).then(j => {
  if (!j || !j.cast) return;
  window.__voiceNames = Object.fromEntries(Object.entries(j.cast).map(([id, c]) => [id, c.name]));
  settings.voiceOf = settings.voiceOf.map(v => v in window.__voiceNames ? v : 'random'); // a saved pick of someone who's left the cast
  if (state === 'menu') buildMenu(); // the lobby cards can show the names now
}).catch(() => {});
// picked a character on a lobby card: they say their start line so you know who it is
let voicePrevSrc = null;
function voicePreview(id) {
  if (!actx || settings.sound === 'off' || typeof sfxFiles === 'undefined') return;
  sfxFilesLoad();
  const list = sfxFiles.bufs.get(`voice.${id}.start`) || sfxFiles.bufs.get(`voice.${id}.win`); if (!list || !list.length) return;
  try { if (voicePrevSrc) voicePrevSrc.stop(); } catch (e) {}
  const s = voicePrevSrc = actx.createBufferSource(); s.buffer = list[Math.floor(Math.random() * list.length)];
  s.connect(aG(sndOut(null, 1, true), TUNING.sound.voices)); s.start(actx.currentTime + 0.005);
}
let voiceStateWas = '';
setInterval(() => { // GO!: one car (yours if you're playing) shouts as the race starts
  if (state === 'countdown' && voiceStateWas !== 'countdown' && roundNo <= 1) voiceNewMatch();
  if (state === 'race' && voiceStateWas === 'countdown') {
    const act = activeCars(), mine = act.filter(c => c.human), pool = mine.length ? mine : act;
    if (pool.length) carSays(pool[Math.floor(Math.random() * pool.length)], 'start');
  }
  voiceStateWas = state;
  duelTick();
}, 100);
window.__voices = { say: (i, ev) => carSays(cars[i], ev), state: voice_, duel, addClip(name, buf) { if (!sfxFiles.bufs.has(name)) sfxFiles.bufs.set(name, []); sfxFiles.bufs.get(name).push(buf); } }; // addClip: tests
