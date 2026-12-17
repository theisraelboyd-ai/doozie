// ---------- Character voices (Sound lane) ----------
// Quentin (12-17): "Mashed had some great overdubbed voices for each character... we have the AI voices now
// for some comedy action". Each car type is a character (cast and lines: docs/voices-cast.json, recorded in
// docs/voices.html on ElevenLabs). Clips are named sounds voice.<car>.<event> in docs/sfx/manifest.json and
// play through sfx(). Until a car has recordings it simply stays quiet.
// Events: start, pickup, fire, hurt, ko, win. Kept sparse: one voice at a time, a gap between lines, and the
// everyday ones (pickup, fire, hurt) only some of the time. Your own car talks more than the computer's.
TUNING.sound.voices = 1.2;     // voice level
TUNING.sound.voiceGap = 2.5;   // least seconds between any two lines
TUNING.sound.voiceChat = 0.5;  // how chatty: chance an everyday moment gets a line (knock-outs and wins always do)
TUNING_RANGES.sound.voices = [0, 3, 0.05, 'Sound: character voices level'];
TUNING_RANGES.sound.voiceGap = [0.5, 10, 0.5, 'Sound: least gap between voice lines (s)'];
TUNING_RANGES.sound.voiceChat = [0, 1, 0.05, 'Sound: how chatty the cars are'];
const VOICE_MUST = { ko: 1, win: 1, start: 1 };
const voice_ = { last: -99, carLast: new Map(), busyTill: 0 };
function carSays(car, ev) {
  if (!actx || actx.state !== 'running' || !car || settings.sound === 'off' || netClient) return;
  const name = `voice.${car.type}.${ev}`, list = typeof sfxFiles !== 'undefined' && sfxFiles.bufs.get(name);
  if (!list || !list.length) return;
  const now = actx.currentTime, S = TUNING.sound, must = VOICE_MUST[ev];
  if (!must) {
    if (now < voice_.busyTill || now - voice_.last < S.voiceGap) return;
    if (now - (voice_.carLast.get(car) || -99) < S.voiceGap * 2.5) return;
    if (Math.random() > S.voiceChat * (car.human ? 1 : 0.45)) return;
  } else if (now < voice_.busyTill - 0.6) return; // let a knock-out line finish before the next
  voice_.last = now; voice_.carLast.set(car, now);
  voice_.busyTill = now + Math.max(...list.map(b => b.duration));
  sfx(name, car, 1);
}
// the hooks: wrap the shared functions from here so the other lanes' files stay untouched
{
  const baseGive = giveItem; giveItem = function (car) { const r = baseGive.apply(this, arguments); if (state === 'race') carSays(car, 'pickup'); return r; };
  const baseUse = useItem; useItem = function (car) { const had = car && car.item; const r = baseUse.apply(this, arguments); if (had && state === 'race') carSays(car, 'fire'); return r; };
  const baseShove = shove; shove = function (car, nx, nz, power) { const was = car.shield > 0; const r = baseShove.apply(this, arguments); if (!was && power > 8 && car.alive) carSays(car, 'hurt'); return r; };
  const baseKo = knockOut; knockOut = function (car) { const was = car.alive; const r = baseKo.apply(this, arguments); if (was) carSays(car, 'ko'); return r; };
  const baseEnd = endRound; endRound = function () { const r = baseEnd.apply(this, arguments); if (state === 'roundEnd' && lastWinner) setTimeout(() => carSays(lastWinner, 'win'), 700); return r; };
}
let voiceStateWas = '';
setInterval(() => { // GO!: one car (yours if you're playing) shouts as the race starts
  if (state === 'race' && voiceStateWas === 'countdown') {
    const act = activeCars(), mine = act.filter(c => c.human), pool = mine.length ? mine : act;
    if (pool.length) carSays(pool[Math.floor(Math.random() * pool.length)], 'start');
  }
  voiceStateWas = state;
}, 100);
window.__voices = { say: (i, ev) => carSays(cars[i], ev), state: voice_, addClip(name, buf) { if (!sfxFiles.bufs.has(name)) sfxFiles.bufs.set(name, []); sfxFiles.bufs.get(name).push(buf); } }; // addClip: tests
