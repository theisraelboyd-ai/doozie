// The shots of the opening, in running order. Lengths are in beats of the lobby tune (105 beats a minute), so every cut
// lands on the music; the tune stops dead just before 16.75 s and comes back in on it, which is where the cars launch.
// src runs inside the game (film-hook.js): at = share of the lap; cars = [metres from there, metres to the side, speed];
// cam(t, F) gives the camera; F.road(metres, side, up) is a point by the road, F.car(i, fwd, right, up) one by a car.
export const BEAT = 0.5714, T0 = 0.75;
const S = (id, track, beats, pre, src) => ({ id, track, beats, len: beats * BEAT, pre, src: `{ ${src} }` });
const row = v => `cars: [[0, -3.4, ${v}], [-9, 3.2, ${v}], [-17, -2.6, ${v}], [-26, 3.4, ${v}]]`;
const go = `inp: (c, o) => { o.thr = 1; }`;
const fire = (id, at) => `init: F => { giveItem(cars[0], '${id}'); F.fired = 0; }, tick: (t, F) => { if (!F.fired && t > ${at}) { F.fired = 1; useItem(cars[0]); } }`;
const season = n => `init: () => { forestClock.lap = ${n}; forestClock.to = ${n}; forestClock.f = 0.99; }`;
export const SHOTS = [
  // --- six worlds, one bar each: slow, wide moves ---
  { ...S('a1-starport', 'starport', 4, 0.6, `at: 0.328, ${row(62)}, types: ['racer', 'classic', 'buggy', 'classic'], ${go}, dist: 90, cam: (t, F) => ({ pos: F.car(3, -13 + t * 1.2, -4, 5.4 - t * 0.5), look: F.car(0, 22, -3, 5), fov: 56 })`), len: 4 * BEAT + T0 },
  S('a2-forest', 'forest', 4, 0.9, `at: 0.015, ${row(24)}, types: ['classic', 'racer', 'buggy', 'van'], ${go}, ${season(0)}, before: () => { forestDayClock.day = 0.35; }, cam: (t, F) => ({ pos: F.road(12 + t * 7, 13, 2.4 + t * 1.2), look: F.road(38 + t * 9, -5, 3), fov: 46 })`),
  S('a3-thistle', 'thistle', 4, 0.4, `at: 0.012, ${row(24)}, types: ['classic', 'racer', 'buggy', 'van'], ${go}, init: () => { thStoryDo('dragon', true); }, before: () => { TH.story.dragon = 3; TH.story.flyU = 0.5; TH.story.at = 0; TH.story.army = 0; for (const k of ['legs', 'body', 'head', 'shield', 'spear']) THISTLE.army[k].visible = false; }, cam: (t, F) => { const g = THISTLE.dragon.g, a = F.road(130 - t * 34, -34 + t * 12, 34 - t * 4), b = F.road(120 - t * 34, -30 + t * 12, 33); g.visible = true; g.position.copy(a); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); return { pos: F.road(-20 + t * 9, 8, 2.4 + t * 1.2), look: F.road(70 + t * 6, -10, 14), fov: 54 }; }`),
  S('a4-dunes', 'dunes', 4, 0.4, `at: 0.378, ${row(28)}, types: ['classic', 'racer', 'buggy', 'van'], ${go}, before: () => { dunesClock.day = 1.55; }, cam: (t, F) => ({ pos: F.road(-22 + t * 9, 5 - t * 2, 3.5 + t * 4.5), look: F.road(70, -2, 13), fov: 52 })`),
  S('a5-volcano', 'volcano', 4, 0.4, `at: 0.225, ${row(28)}, types: ['classic', 'racer', 'buggy', 'van'], ${go}, cam: (t, F) => ({ pos: F.road(-14 + t * 15, 9, 6 + t * 1.5), look: F.road(52 + t * 14, -8, 6), fov: 52 })`),
  S('a6-beach', 'beach', 4, 0.4, `at: 0.44, ${row(28)}, types: ['classic', 'racer', 'buggy', 'van'], ${go}, cam: (t, F) => ({ pos: F.road(-30 + t * 12, 8, 6 + t * 2.4), look: F.road(34 + t * 4, -20 + t * 2, 9), fov: 52 })`),
  // --- the tune stops: the grid, noses in close ---
  S('b-grid', 'beach', 4, 0.5, `at: 0.996, cars: [[0, -5.6, 0], [0, -2, 0], [0, 1.4, 0], [0, 5.2, 0]], types: ['classic', 'racer', 'buggy', 'monster'], inp: (c, o) => { o.thr = 0; o.st = 0; }, dist: 25, cam: (t, F) => { const u = F.ez(t / 2.29); return { pos: F.road(8.5, -7.4 + u * 10.6, 0.95 + u * 0.35), look: F.road(0, -5 + u * 8.8, 0.95 + u * 0.35), fov: 36, focus: F.road(0, -5 + u * 8.8, 1) }; }`),
  // --- and back in: a new world every two beats ---
  S('c1-launch', 'beach', 2, 0, `at: 0.004, cars: [[0, -5, 14], [-2, -1.6, 16], [-3, 1.8, 15], [-1, 5.2, 13]], types: ['classic', 'racer', 'buggy', 'monster'], inp: (c, o, t) => { o.thr = 1; o.st = 0; o.boost = true; }, dist: 40, cam: (t, F) => ({ pos: F.road(15 + t * 4, 0.2, 0.7), look: F.road(-6 + t * 24, 0, 1.2), fov: 62 })`),
  S('c2-dunes', 'dunes', 2, 1.42, `at: 0.625, ${row(40)}, types: ['buggy', 'racer', 'monster', 'classic'], ${go}, before: () => { dunesClock.day = 1.55; }, cam: (t, F) => ({ pos: F.car(0, 9, 7, 0.6), look: F.car(0, -4, 0, 1), fov: 60 })`),
  S('c3-starport', 'starport', 2, 0.2, `at: 0.215, ${row(70)}, types: ['racer', 'ufo', 'classic', 'buggy'], ${go}, cam: (t, F) => ({ pos: F.car(3, -9, 0, 3.4), look: F.car(0, 6, 0, 1.4), fov: 68 })`),
  S('c4-forest', 'forest', 2, 0.95, `at: 0.092, cars: [[-9, -3, 30], [0, 0, 30], [-17, 3, 30], [-26, -2, 30]], types: ['classic', 'horse', 'buggy', 'van'], ${go}, ${season(1)}, before: () => { forestDayClock.day = 0.6; }, cam: (t, F) => ({ pos: F.car(1, 7.5, -6, 1.2), look: F.car(1, -2, 0, 1.8), fov: 60 })`),
  S('c5-volcano', 'volcano', 2, 0.3, `at: 0.25, ${row(34)}, types: ['monster', 'classic', 'racer', 'lorry'], ${go}, cam: (t, F) => ({ pos: F.car(0, 5, -9, 3), look: F.car(0, -3, 3, 1.2), fov: 62 })`),
  S('c6-thistle', 'thistle', 2, 0.2, `at: 0.09, ${row(34)}, types: ['horse', 'bike', 'tractor', 'classic'], ${go}, before: () => { for (const c of cars) c.turbo = c.thBoost = 0; }, cam: (t, F) => ({ pos: F.car(2, -8.5, 1.5, 3.4), look: F.car(2, 12, 0, 3), fov: 64 })`),
  // --- the silly stuff: a weapon each ---
  S('d1-missile', 'beach', 2, 0.7, `at: 0.878, cars: [[0, 1, 30], [19, 1, 26], [28, -4, 28], [-12, -3, 30]], types: ['classic', 'van', 'racer', 'buggy'], ${go}, ${fire('missile', -0.15)}, cam: (t, F) => ({ pos: F.car(0, -6, 3.6, 3), look: F.mix(F.car(1, 0, 0, 1.6), F.car(0, 16, 0, 1.6), 0.6), fov: 54 })`),
  S('d2-horse', 'thistle', 2, 0.6, `at: 0.62, cars: [[0, 0, 22], [-5, 1, 23], [-8, -2.5, 23], [-15, 2, 23]], types: ['horse', 'classic', 'racer', 'van'], ${go}, ${fire('kick', 0.25)}, cam: (t, F) => ({ pos: F.car(0, 3, 12, 2.6), look: F.car(0, -5, 0, 2), fov: 48 })`),
  S('d3-ufo', 'forest', 2, 0.9, `at: 0.63, cars: [[0, 0, 24], [16, 0, 22], [28, -4, 24], [-12, 3, 24]], types: ['ufo', 'monster', 'buggy', 'classic'], ${go}, ${fire('beam', -0.25).replace('init: F => {', 'init: F => { forestClock.lap = 0; forestClock.to = 0; forestClock.f = 0.99;')}, before: () => { forestDayClock.day = 0.8; }, cam: (t, F) => ({ pos: F.by(1, 9, 11, 2), look: F.mix(F.car(1), F.car(0), 0.35).add(F.V3(0, 2.6, 0)), fov: 58 })`),
  S('d4-nuke', 'dunes', 2, 2.2, `at: 0.06, cars: [[0, -2, 14], [50, 0, 10], [56, 4, 10], [-12, 3, 14]], types: ['tractor', 'classic', 'racer', 'bike'], inp: (c, o) => { o.thr = 0.4; }, ${fire('nuke', -2.1)}, before: () => { dunesClock.day = 1.0; }, dist: 80, cam: (t, F) => ({ pos: F.car(0, -12, -5, 4.5), look: F.car(0, 40, 0, 9), fov: 58 })`),
  // --- the wave ---
  S('e-wave', 'beach', 4, 0.3, `at: 0.125, ${row(28)}, types: ['classic', 'racer', 'monster', 'buggy'], inp: (c, o, t, F) => { o.thr = 1; F.lane(c, o, [-2, 2.5, -2.5, 2.5][c.i]); }, init: () => { tsu.go = true; tsu.told = true; tsu.at = 30; tsu.mt = 27.75; }, dist: 80, cam: (t, F) => ({ pos: F.car(0, 13, -6, 3.4), look: F.car(1, -3, 9, 6.5), fov: 64 })`),
];
