// ---------- Settings ----------
// the paints a player can pick, so the car can match the controller in their hand (Quentin 12-22).
// css is the text / stripe colour on the dark menus; ring (if set) is the circle on the road
const PAINTS = [
  { id: 'RED',    hex: 0xe53935, css: '#e53935' },
  { id: 'BLUE',   hex: 0x1e88e5, css: '#1e88e5' },
  { id: 'GREEN',  hex: 0x43a047, css: '#43a047' },
  { id: 'GOLD',   hex: 0xfbc02d, css: '#fbc02d' },
  { id: 'ORANGE', hex: 0xf4701c, css: '#fb8c3c' },
  { id: 'PINK',   hex: 0xf0569b, css: '#f778b0' },
  { id: 'PURPLE', hex: 0x7b3fc4, css: '#b388f0' },
  { id: 'TEAL',   hex: 0x14b8a6, css: '#2dd4bf' },
  { id: 'WHITE',  hex: 0xf2f2ee, css: '#f2f2ee' },
  { id: 'BLACK',  hex: 0x23262c, css: '#9aa3af', ring: 0x9aa3af },
];
// what each of the four cars looks like and is called right now. name is the player's name when they have one,
// else the paint's name; refreshLooks (10c-players.js) keeps these up to date, always in the same four objects
const COLORS = [0, 1, 2, 3].map(k => ({ name: PAINTS[k].id, paint: k, hex: PAINTS[k].hex, css: PAINTS[k].css, ring: PAINTS[k].hex }));
const KEYSETS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', boost: 'KeyQ', fire: 'KeyE', drift: 'Space', label: 'W A S D · boost Q · fire E · drift Space' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', boost: 'ShiftRight', fire: 'Slash', drift: 'Period', label: 'Arrows · boost R-Shift · fire / · drift .' },
  { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', boost: 'KeyU', fire: 'KeyO', drift: 'Comma', label: 'I J K L · boost U · fire O · drift ,' },
  { up: 'KeyT', down: 'KeyG', left: 'KeyF', right: 'KeyH', boost: 'KeyR', fire: 'KeyY', drift: 'KeyC', label: 'T F G H · boost R · fire Y · drift C' },
];
const settings = {
  slots: ['keys', 'keys', 'cpu', 'cpu'], // keys | pad | cpu | off
  carOf: ['classic', 'classic', 'classic', 'classic'], // body each colour drives
  voiceOf: ['random', 'random', 'random', 'random'], // character voice each colour has (an id from voices-cast.json, or 'random')
  padOf: [null, null, null, null], // gamepad index driving each slot
  nameOf: ['', '', '', ''], // each player's own name ('' = called by their colour)
  paintOf: [0, 1, 2, 3], // each car's paint, an index into PAINTS (never the same one twice)
  tags: true, // players' names over their cars
  ownCard: false, // may controllers other than the master change their own card in the lobby?
  autoGas: false, // kids assist: accelerate automatically
  target: 5,
  skill: 0, // 0 easy, 1 normal, 2 hard
  water: 'deadly', // deadly | bouncy
  gunner: true, // mouse rocket launcher player
  sound: 'all', // all | sfx | off
  liveQr: true, // QR code in the corner while playing
  mode: 'knockout', // knockout | teams | laps | flag
  gfx: 'fancy', // fancy | simple | low
  cam: 'director', // director | chase | sweep | high | classic (see 14-camera.js)
  weapons: true, // item crates and weapons
  creatures: 'own', // off | own (each creature roams its home track) | anywhere
  track: 'beach', // a TRACKS id, or 'random'
};
const SKILL_NAMES = ['Easy', 'Normal', 'Hard'];
const SKILL_SPEED = [0.84, 0.93, 1.0];
const CAM_STYLES = ['director', 'chase', 'sweep', 'high', 'classic'];
const CAM_NAMES = { director: 'Director', chase: 'Chase', sweep: 'Side sweep', high: 'High', classic: 'Classic', cinematic: 'High', calm: 'High' };
const IS_TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const CREATURE_NAMES_UI = { off: 'Off', own: 'Own track', anywhere: 'Anywhere' };

const GFX_ORDER = ['fancy', 'simple', 'low'], GFX_NAMES = { low: 'Low', simple: 'Simple', fancy: 'Fancy' };
function nextGfx() { settings.gfx = GFX_ORDER[(GFX_ORDER.indexOf(settings.gfx) + 1) % 3]; }
const MODE_ORDER = ['knockout', 'teams', 'laps', 'flag'];
const MODE_NAMES = { knockout: 'Knockout', teams: 'Teams', laps: 'Lap Race', flag: 'Hold the Flag' };
const MODE_TAGS = {
  knockout: 'Last car on screen wins',
  get teams() { return `${COLORS[0].name} &amp; ${COLORS[3].name} vs ${COLORS[1].name} &amp; ${COLORS[2].name} · last team on screen wins`; },
  laps: 'First to finish 3 laps · fall behind and you restart at the back',
  flag: 'Grab the flag and hold on · ram the holder to steal it',
};
const CAR_ORDER = ['classic', 'racer', 'buggy', 'monster', 'van', 'random'];
// top: top speed · acc: pick-up · grip: cornering · turn: steering · mass: how hard you shove and how little you're shoved
const CAR_TYPES = {
  classic: { name: 'Classic', icon: '🚗', blurb: 'all-rounder', top: 1, acc: 1, grip: 1, turn: 1, mass: 1 },
  racer: { name: 'Racer', icon: '🏎️', blurb: 'fast · slippy', top: 1.1, acc: 1.02, grip: 0.82, turn: 1, mass: 0.85 },
  buggy: { name: 'Buggy', icon: '🛻', blurb: 'quick · nimble · light', top: 0.95, acc: 1.2, grip: 1.12, turn: 1.12, mass: 0.75 },
  monster: { name: 'Monster', icon: '🚙', blurb: 'slow · heavy · bully', top: 0.9, acc: 0.88, grip: 0.95, turn: 0.88, mass: 1.75 },
  van: { name: 'Van', icon: '🚐', blurb: 'heavy · steady', top: 0.95, acc: 0.92, grip: 1.05, turn: 0.92, mass: 1.4 },
  random: { name: 'Random', icon: '🎲', blurb: 'surprise me' },
};
const SOUND_ORDER = ['all', 'sfx', 'off'], SOUND_NAMES = { all: 'Music + effects', sfx: 'Effects only', off: 'Off' };
try { const v = JSON.parse(localStorage.getItem('doozie-voices') || 'null'); if (Array.isArray(v) && v.length === 4) settings.voiceOf = v.map(x => typeof x === 'string' ? x : 'random'); } catch (e) {}
try { const s = localStorage.getItem('doozie-sound'); if (SOUND_ORDER.includes(s)) settings.sound = s; } catch (e) {}
try {
  const p = JSON.parse(localStorage.getItem('doozie-players') || 'null');
  if (p && Array.isArray(p.names) && p.names.length === 4) settings.nameOf = p.names.map(cleanName);
  if (p && Array.isArray(p.paints) && p.paints.length === 4 && new Set(p.paints).size === 4 && p.paints.every(k => PAINTS[k])) settings.paintOf = p.paints;
  if (p && p.tags === false) settings.tags = false;
  if (p && p.ownCard === true) settings.ownCard = true;
} catch (e) {}
settings.paintOf.forEach((k, i) => { const p = PAINTS[k]; Object.assign(COLORS[i], { name: p.id, paint: k, hex: p.hex, css: p.css, ring: p.ring || p.hex }); }); // before the cars are built
let netClient = null; // set when this screen has joined someone else's game (see 21-net.js)
