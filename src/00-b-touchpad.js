// ---------- Touch pad: thumbs + tilt ----------
// makeTouchPad(root, onChange, opts) draws the driving pad and reports {st, thr, boost, fire, drift}.
// It is used two ways:
//   1. on the big screen's own touchscreen, and on a phone that joined by link (16-phones.js)
//   2. on a phone that scanned the QR code (runController in 00-controller.js)
//
// Players look at the TV, not at the phone, so it works by feel:
//   right thumb  hold GO. Slide on to FIRE, BOOST or DRIFT without lifting: the car keeps accelerating.
//                A quick double tap on GO fires too. BRAKE is the far corner.
//   left thumb   THUMB steering: press left or right of the middle, or slide. Further = sharper.
//                TILT steering: tilt the phone like a steering wheel, and the whole left side is FIRE.
//
// The QR page stops before 01b-tuning.js runs, so this pad's numbers live here instead of in TUNING.
const PAD = {
  steerSlide: 60,    // px of thumb slide from straight to full lock
  steerDead: 0.08,   // middle of the steering bar that counts as straight
  tiltFull: 26,      // degrees of tilt for full lock
  tiltDead: 2.5,     // degrees either side of level that count as straight
  tiltCurve: 1.25,   // above 1 = gentler near the middle
  tiltSmooth: 18,    // ms of smoothing on the tilt readings (0 = raw)
  gasGrace: 180,     // ms GO stays on after lifting, so a double tap never lifts off the gas
  tapMax: 230,       // ms: longest press that counts as a tap
  tapGap: 300,       // ms: longest gap between the two taps
  fireMin: 90,       // ms: shortest shot sent, so a quick tap is never missed (keep under TUNING.throw.tap)
  sticky: 12,        // px a thumb must pass a button's edge before it changes button
};

function makeTouchPad(root, onChange, opts = {}) {
  root.innerHTML = `
    <div class="tp-zone tp-left">
      <div class="tp-bar"><i>◀&#xFE0E;</i><b class="tp-knob"></b><i>▶&#xFE0E;</i></div>
      <div class="tp-btn tp-fire tp-fireL" data-k="fireL"><b>FIRE</b><small></small></div>
    </div>
    <div class="tp-zone tp-right">
      <div class="tp-btn tp-brake" data-k="brake"><b>BRAKE</b></div>
      <div class="tp-btn tp-fire" data-k="fire"><b>FIRE</b><small></small></div>
      <div class="tp-btn tp-boost" data-k="boost"><b>BOOST</b></div>
      <div class="tp-btn tp-drift" data-k="drift"><b>DRIFT</b></div>
      <div class="tp-btn tp-gas" data-k="gas"><b>GO</b><small>double tap = fire</small></div>
    </div>
    <button class="tp-ui tp-mode"></button>`;
  const $ = s => root.querySelector(s);
  const btns = [...root.querySelectorAll('.tp-btn')], bar = $('.tp-bar'), knob = $('.tp-knob'), modeBtn = opts.modeBtn || $('.tp-mode');
  if (opts.modeBtn) $('.tp-mode').remove();
  const out = { st: 0, thr: 0, boost: false, fire: false, drift: false };
  const fingers = new Map(); // pointerId -> { side, k, at } or { side, st, x }
  let mode = 'thumb', tilt = 0, tiltAt = 0, tiltSeen = false, gasUntil = 0, fireUntil = 0, lastTapEnd = 0, timer = 0, ready = false;

  // The phone page draws itself sideways when the phone's rotation is locked (opts.turn = 90 or -90),
  // so positions are worked out in the pad's own upright directions.
  const turned = () => (opts.turn ? opts.turn() : 0);
  const local = (x, y) => { const t = turned(); return t === 90 ? [y, -x] : t === -90 ? [-y, x] : [x, y]; };
  function rectOf(el) {
    const r = el.getBoundingClientRect(), a = local(r.left, r.top), b = local(r.right, r.bottom);
    return { l: Math.min(a[0], b[0]), r: Math.max(a[0], b[0]), t: Math.min(a[1], b[1]), b: Math.max(a[1], b[1]) };
  }
  const gapTo = (r, x, y) => Math.hypot(Math.max(r.l - x, 0, x - r.r), Math.max(r.t - y, 0, y - r.b));
  // the button under the thumb, or the nearest one: there are no dead gaps to miss into
  function buttonAt(x, y, was) {
    let best = null, bd = 1e9;
    for (const b of btns) {
      if (!b.closest('.tp-right')) continue;
      const d = gapTo(rectOf(b), x, y) - (b.dataset.k === was ? PAD.sticky : 0);
      if (d < bd) { bd = d; best = b.dataset.k; }
    }
    return best;
  }

  function emit() {
    const now = performance.now(), on = {};
    let st = 0;
    for (const f of fingers.values()) { if (f.k) on[f.k] = true; else st = f.st; }
    // FIRE, BOOST and DRIFT sit under the GO thumb, so using them never takes the car off the gas
    const go = on.gas || on.fire || on.boost || on.drift;
    if (go) gasUntil = now + PAD.gasGrace;
    if (on.brake) gasUntil = 0;
    out.st = mode === 'tilt' ? tilt : st;
    out.thr = on.brake ? -1 : go || now < gasUntil ? 1 : 0;
    out.boost = !!on.boost; out.drift = !!on.drift;
    out.fire = !!(on.fire || on.fireL) || now < fireUntil;
    btns.forEach(b => b.classList.toggle('on', !!on[b.dataset.k] || (b.dataset.k === 'gas' && out.thr > 0) || (b.dataset.k === (mode === 'tilt' ? 'fireL' : 'fire') && out.fire)));
    knob.style.left = (50 + out.st * 38) + '%'; bar.classList.toggle('on', Math.abs(out.st) > 0.02);
    if (ready) onChange(out);
    // come back when the gas grace or the shortest shot runs out
    clearTimeout(timer);
    const next = Math.min(!go && gasUntil > now ? gasUntil : Infinity, fireUntil > now ? fireUntil : Infinity);
    if (next < Infinity) timer = setTimeout(emit, next - now + 1);
  }
  function shoot() { fireUntil = performance.now() + PAD.fireMin; try { navigator.vibrate && navigator.vibrate(15); } catch (e) {} }

  function down(e) {
    if (e.target.closest('.tp-ui')) return;
    e.preventDefault();
    try { root.setPointerCapture(e.pointerId); } catch (x) {}
    if (opts.tap) opts.tap();
    const [x, y] = local(e.clientX, e.clientY), now = performance.now();
    const left = rectOf($('.tp-left'));
    if (x < left.r) {
      if (mode === 'tilt') { fingers.set(e.pointerId, { side: 'l', k: 'fireL', at: now }); shoot(); }
      else {
        // where the thumb lands steers straight away (like a button), sliding from there adjusts it
        const p = (x - (left.l + left.r) / 2) / ((left.r - left.l) / 2), a = Math.abs(p);
        fingers.set(e.pointerId, { side: 'l', x, st: a < PAD.steerDead ? 0 : Math.sign(p) * Math.min(1, 0.45 + a) });
      }
    } else {
      const k = buttonAt(x, y);
      if (k === 'fire') shoot();
      const tapTap = k === 'gas' && now - lastTapEnd < PAD.tapGap;
      if (tapTap) shoot();
      lastTapEnd = 0;
      fingers.set(e.pointerId, { side: 'r', k, at: now, first: k, second: tapTap });
    }
    emit();
  }
  function move(e) {
    const f = fingers.get(e.pointerId); if (!f) return;
    const [x, y] = local(e.clientX, e.clientY);
    if (f.side === 'l') {
      if (f.k) return;
      // steering follows the slide, and turns back the moment the thumb does, wherever it has drifted to
      f.st = Math.max(-1, Math.min(1, f.st + (x - f.x) / PAD.steerSlide)); f.x = x;
    } else {
      const k = buttonAt(x, y, f.k);
      if (k === f.k) return;
      f.k = k; f.first = null; // a slide isn't a tap
      if (k === 'fire') shoot();
    }
    emit();
  }
  function up(e) {
    const f = fingers.get(e.pointerId); if (!f) return;
    fingers.delete(e.pointerId);
    const now = performance.now();
    if (f.first === 'gas' && !f.second && e.type === 'pointerup' && now - f.at < PAD.tapMax) lastTapEnd = now;
    emit();
  }
  function letGo() { if (fingers.size || out.thr || out.fire) { fingers.clear(); gasUntil = fireUntil = 0; emit(); } }
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('lostpointercapture', up);
  root.addEventListener('contextmenu', e => e.preventDefault());
  // stops iPhone's edge swipe, double-tap zoom and text loupe from stealing a thumb
  root.addEventListener('touchstart', e => { if (!e.target.closest('.tp-ui')) e.preventDefault(); }, { passive: false });
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

  // ----- tilt -----
  // Works from which way is up, not from raw angles, so it's the same whether the phone is held
  // flat or upright, on iPhone and Android, and in either landscape direction.
  function onTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    const R = Math.PI / 180, b = e.beta * R, g = e.gamma * R;
    const upX = -Math.cos(b) * Math.sin(g), upY = Math.sin(b); // "up" along the phone's own right and top edges
    tiltSeen = true;
    if (opts.lean) opts.lean(upX);
    if (mode !== 'tilt') return;
    const so = screen.orientation, ang = ((so && so.angle != null ? so.angle : window.orientation || 0) + turned()) * R;
    const deg = -Math.asin(Math.max(-1, Math.min(1, upX * Math.cos(ang) - upY * Math.sin(ang)))) / R;
    const a = Math.min(1, Math.max(0, Math.abs(deg) - PAD.tiltDead) / (PAD.tiltFull - PAD.tiltDead));
    const want = Math.sign(deg) * Math.pow(a, PAD.tiltCurve), was = tilt;
    const now = performance.now(); // by time, not per reading: phones send anything from 20 to 120 a second
    tilt += (want - tilt) * (PAD.tiltSmooth ? 1 - Math.exp(-(now - tiltAt) / PAD.tiltSmooth) : 1); tiltAt = now;
    if (Math.abs(tilt) < 0.01) tilt = 0;
    if (Math.abs(tilt - was) > 0.004 || (tilt === 0 && was)) emit();
  }
  let listening = false;
  function listen() { if (!listening) { listening = true; window.addEventListener('deviceorientation', onTilt); } }
  const needsAsk = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  if (!needsAsk) listen(); // Android just works; iPhone only answers inside a tap

  function apply(m) {
    mode = m; tilt = 0; fingers.clear();
    root.classList.toggle('tilt', m === 'tilt');
    modeBtn.textContent = m === 'tilt' ? 'Steer: tilt' : 'Steer: thumb';
    emit();
  }
  // call from inside a tap: iPhones show their "allow motion" question here
  async function setMode(m, quiet) {
    if (m === 'tilt') {
      let ok = true;
      if (needsAsk) { try { ok = (await DeviceOrientationEvent.requestPermission()) === 'granted'; } catch (e) { ok = false; } }
      if (ok) {
        listen();
        for (let i = 0; i < 12 && !tiltSeen; i++) await new Promise(r => setTimeout(r, 100));
        ok = tiltSeen;
      }
      if (!ok) {
        apply('thumb');
        if (opts.say) opts.say('This phone isn\'t sharing its tilt, so steer with your left thumb');
        return false;
      }
    }
    apply(m);
    if (!quiet) try { localStorage.setItem('doozie-steer', m); } catch (e) {}
    return true;
  }
  let saved = null;
  try { saved = localStorage.getItem('doozie-steer'); } catch (e) {}
  modeBtn.addEventListener('click', e => { e.stopPropagation(); setMode(mode === 'tilt' ? 'thumb' : 'tilt'); });
  apply('thumb'); ready = true;
  out.setMode = setMode;
  out.saved = saved === 'tilt' || saved === 'thumb' ? saved : null;
  // what FIRE will do: the weapon being held
  out.setItem = (icon, ammo, name, id) => {
    root.classList.toggle('armed', !!icon);
    root.querySelectorAll('.tp-fire').forEach(b => {
      const pic = icon && weaponPic(id); // a picture of the weapon itself (00-a-weapon-pics.js)
      if (pic) b.querySelector('b').innerHTML = pic + (ammo > 1 ? `<i>×${Number(ammo)}</i>` : '');
      else b.querySelector('b').textContent = icon ? icon + (ammo > 1 ? ' ×' + ammo : '') : 'FIRE';
      b.querySelector('small').textContent = icon ? name || '' : 'no weapon yet';
    });
  };
  return out;
}
