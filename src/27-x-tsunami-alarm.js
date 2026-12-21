// ---------- Tsunami Beach: the tsunami warning ----------
// (Quentin 12-21 19:42) "when the tsunami comes on Tsunami Beach, we need to have like some sirens going, tsunami
// warning, and then something coming on the screen like tsunami warning... right at the moment it's the dip of the
// music isn't as good." A few seconds before the wave hits, coastal warning sirens wail (rising and falling, made
// in code), and a flashing TSUNAMI WARNING banner, emergency-broadcast style, comes up on every screen that's
// showing the race (joined laptops follow the host's wave clock, so they get it too; phones get a message).
// The music stays under the sirens: its sag is capped instead of sinking to near silence.
// Hooks (wraps): tsunamiLook (host and viewers), tsunamiReset.
TUNING.tsuAlarm = {
  on: 1,
  lead: 11,       // the sirens start and the banner comes up this long before the wave hits (s)
  big: 2.5,       // ... full size for this long, then it shrinks to a strip at the top, clear of the road (s)
  after: 1.5,     // ... and the banner stays this long after it hits
  siren: 0.9,     // siren loudness
  music: 0.3,     // how far the music may sag under the sirens (0 = not at all, 1 = the old dip to near silence)
};
TUNING_RANGES.tsuAlarm = {
  on: [0, 1, 1, 'Wave warning: on'], lead: [3, 20, 0.5, 'Wave warning: before the hit (s)'],
  big: [0.5, 12, 0.5, 'Wave warning: full size for (s)'], siren: [0, 2, 0.05, 'Wave warning: siren loudness'], music: [0, 1, 0.05, 'Wave warning: music sag'],
};
const tsuAlarm = { el: null, shown: false, wailed: false, nodes: null, phoned: false };

// ----- the banner -----
function tsuAlarmEl() {
  if (tsuAlarm.el) return tsuAlarm.el;
  const st = document.createElement('style');
  st.textContent = `
#tsuWarn{position:fixed;left:0;right:0;top:16%;z-index:60;pointer-events:none;display:none;text-align:center;font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif}
#tsuWarn{transform-origin:50% 0;transition:transform .6s ease,top .6s ease}
#tsuWarn.slim{top:1%;transform:translateX(-6vw) scale(.36)}
#tsuWarn .bar{margin:0 auto;width:min(92vw,1100px);background:#c40d0d;color:#fff;border:0.45vmin solid #ffd23f;box-shadow:0 0 4vmin rgba(255,40,20,.75);animation:tsuPulse .5s steps(1,end) infinite}
#tsuWarn .stripe{height:2.2vmin;background:repeating-linear-gradient(-45deg,#ffd23f 0 2.2vmin,#111 2.2vmin 4.4vmin);animation:tsuSlide .6s linear infinite}
#tsuWarn .big{font-size:9vmin;font-weight:900;letter-spacing:.06em;line-height:1.05;padding:1.2vmin 2vmin .2vmin;text-shadow:0 .5vmin 0 #5a0000}
#tsuWarn .small{font-size:3.4vmin;font-weight:700;letter-spacing:.18em;padding:0 2vmin 1.3vmin;color:#ffe9a8}
@keyframes tsuPulse{0%{background:#c40d0d}50%{background:#ff2a1a}}
@keyframes tsuSlide{from{background-position:0 0}to{background-position:6.2vmin 0}}`;
  document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'tsuWarn';
  el.innerHTML = '<div class="bar"><div class="stripe"></div><div class="big">⚠ TSUNAMI WARNING ⚠</div><div class="small">GET OFF THE BEACH · HEAD FOR HIGH GROUND</div><div class="stripe"></div></div>';
  document.body.appendChild(el);
  return (tsuAlarm.el = el);
}
function tsuAlarmShow(on) {
  if (tsuAlarm.shown === on) return;
  tsuAlarm.shown = on; tsuAlarmEl().style.display = on ? 'block' : 'none';
}

// ----- the sirens: two coastal sirens a little out of step, wailing up and down, with a far echo -----
function tsuSirenStart(len) {
  tsuSirenStop();
  if (typeof actx === 'undefined' || !actx || actx.state !== 'running' || settings.sound === 'off' || typeof sndOut !== 'function') return;
  const t = actx.currentTime + 0.02, C = TUNING.tsuAlarm, out = sndOut(null, 1, true), nodes = [];
  const master = aG(out, 0.0001);
  master.gain.setValueAtTime(0.0001, t); master.gain.exponentialRampToValueAtTime(0.16 * C.siren, t + 1.2);
  master.gain.setValueAtTime(0.16 * C.siren, t + len - 1.5); master.gain.exponentialRampToValueAtTime(0.0001, t + len);
  const tone = aF('lowpass', 2600, 0.7, master), body = aF('peaking', 900, 1.2, tone); body.gain.value = 5;
  const echo = actx.createDelay(1); echo.delayTime.value = 0.38; const fb = aG(echo, 0.35); echo.connect(fb); echo.connect(aG(tone, 0.5)); // the far siren's echo off the hills
  [[0, 1, -0.4], [1.3, 0.94, 0.45]].forEach(([d, det, pan]) => {
    const p = actx.createStereoPanner ? actx.createStereoPanner() : aG(null); if (p.pan) p.pan.value = pan; p.connect(body); p.connect(echo);
    const g = aG(p, d ? 0.7 : 1);
    for (const [type, mul, v] of [['sawtooth', 1, 0.5], ['square', 2.01, 0.12], ['triangle', 0.5, 0.6]]) {
      const o = actx.createOscillator(); o.type = type; o.connect(aG(g, v));
      // the wail: slowly up from a growl to the top, hold, down; about every 4.5 s
      const f = o.frequency, lo = 210 * det * mul, hi = 640 * det * mul, cyc = 4.6;
      f.setValueAtTime(lo, t + d);
      for (let s = t + d; s < t + len; s += cyc) { f.exponentialRampToValueAtTime(hi, s + cyc * 0.45); f.setValueAtTime(hi, s + cyc * 0.6); f.exponentialRampToValueAtTime(lo, s + cyc); }
      o.start(t + d); o.stop(t + len + 0.1); nodes.push(o);
    }
  });
  tsuAlarm.nodes = { nodes, master };
}
function tsuSirenStop() {
  const n = tsuAlarm.nodes; if (!n) return; tsuAlarm.nodes = null;
  try { const t = actx.currentTime; n.master.gain.cancelScheduledValues(t); n.master.gain.setTargetAtTime(0.0001, t, 0.15); for (const o of n.nodes) o.stop(t + 0.6); } catch (e) {}
}

// ----- hooks -----
const taBaseLook = tsunamiLook;
tsunamiLook = function (rel, dt) {
  taBaseLook(rel, dt);
  const C = TUNING.tsuAlarm;
  if (!C.on || !curTrack || curTrack.theme !== 'beach') { tsuAlarmShow(false); return; }
  const live = rel >= -C.lead && rel < C.after && (state === 'race' || netClient);
  tsuAlarmShow(live);
  if (live) tsuAlarmEl().classList.toggle('slim', rel > -C.lead + C.big);
  if (live && !tsuAlarm.wailed) {
    tsuAlarm.wailed = true; tsuSirenStart(C.lead + 4);
    if (!netClient && typeof chopperRiders === 'function' && typeof phoneSend === 'function') for (const p of chopperRiders()) phoneSend(p, { t: 'msg', text: '🚨 TSUNAMI WARNING! The wave is coming in!' });
  }
  // the music sags a little under the sirens, never to near silence
  if (typeof mus !== 'undefined' && mus.warp > C.music) mus.warp = C.music;
};
const taBaseReset = tsunamiReset;
tsunamiReset = function (...a) { tsuAlarm.wailed = false; tsuAlarmShow(false); tsuSirenStop(); return taBaseReset(...a); };
// leaving the beach (or the race ending) takes the banner down
{ const taBaseBuildTrack = buildTrack; buildTrack = function () { tsuAlarm.wailed = false; tsuAlarmShow(false); tsuSirenStop(); return taBaseBuildTrack.apply(this, arguments); }; }

// (the race ending, or a pause, with the banner up: it comes down)
{ const taBaseBeachTick = beachTick; beachTick = function (...a) { if (tsuAlarm.shown && state !== 'race' && !netClient) { tsuAlarmShow(false); tsuSirenStop(); } return taBaseBeachTick(...a); }; }

window.__tsuAlarm = { tsuAlarm, shown: () => tsuAlarm.shown, wailing: () => !!tsuAlarm.nodes, warp: () => (typeof mus !== 'undefined' ? mus.warp : 0) };
