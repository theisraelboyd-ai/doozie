// ---------- Track definitions ----------
// Each track is just data: a closed route (x, z points the road passes through), tagged zones,
// and a theme kit that dresses it. New layouts only need a new entry here.
//   zones: { type, from, to } with from/to as a fraction of a lap (0 = start line)
//     narrow – verge shrinks to almost nothing (piers, log bridges): easy to fall off
//     mud    – sticky patch on the road that slows cars
//   points: [x, z] or [x, z, height]; or instead of points, a path (see expandPath below)
//   test: true – a testing track (driving feel / camera), not meant for real matches
// The tracks themselves are pushed onto TRACKS by their own kit files (03-x-kit-*.js); the old Harbour,
// Bigfoot Woods and Haunted layouts are in git history. KITS.harbour (03-track.js) stays: the Feel Lab
// and driving test straights are dressed with it.
const TRACKS = [];

// ---------- Paths: tracks drawn like a turtle, with hills ----------
// A path is a list of pieces driven in order from the start line (heading +x):
//   ['S', length, opts]               straight, metres
//   ['L' | 'R', degrees, radius, opts]  arc turning left / right
//   opts: { y: road height at the end of the piece (eased in and out, so the steepest
//           grade is 1.5x the average, mid-piece), name: 'Section name', narrow: true, mud: true }
// The pieces must close the loop (back to 0,0 heading +x at height 0); small gaps are spread out.
function expandPath(path, step = 2) {
  let x = 0, z = 0, h = 0, y = 0, d = 0;
  const pts = [[0, 0, 0, 0]], segs = [];
  for (const s of path) {
    const o = (s[0] === 'S' ? s[2] : s[3]) || {};
    const len = s[0] === 'S' ? s[1] : Math.abs(s[1]) * Math.PI / 180 * s[2];
    const turn = s[0] === 'S' ? 0 : (s[0] === 'L' ? 1 : -1) * s[1] * Math.PI / 180 / len;
    const y0 = y, y1 = o.y === undefined ? y : o.y, n = Math.max(1, Math.ceil(len / step));
    for (let k = 1; k <= n; k++) {
      const ds = len / n, hm = h + turn * ds / 2;
      x += Math.cos(hm) * ds; z += Math.sin(hm) * ds; h += turn * ds; d += ds;
      const u = k / n, e = u * u * (3 - 2 * u);
      pts.push([x, z, y0 + (y1 - y0) * e, d]);
    }
    y = y1;
    segs.push({ from: d - len, to: d, o });
  }
  // spread any closing gap along the lap so the loop meets itself
  const gx = x, gz = z;
  for (const p of pts) { p[0] -= gx * p[3] / d; p[1] -= gz * p[3] / d; }
  pts.pop(); // the last point is the start line again
  const zones = [], sections = [];
  for (const s of segs) {
    const from = s.from / d, to = s.to / d;
    if (s.o.narrow) zones.push({ type: 'narrow', from, to });
    if (s.o.mud) zones.push({ type: 'mud', from, to });
  }
  // a named piece starts a section that runs until the next named piece
  const named = segs.filter(s => s.o.name);
  named.forEach((s, k) => sections.push({ name: s.o.name, from: s.from / d, to: (k + 1 < named.length ? named[k + 1].from : d) / d }));
  return { pts, length: d, zones, sections };
}

// Test Hill: built for testing driving and the camera, not for racing.
// Long flat straight, fast sweeper, S-bend, a steep climb to a hilltop hairpin and a steep descent
// side by side, a flat hairpin, switchback hairpins up the slope, a narrow ridge, a descent with
// a crest and a dip, then a long back straight. Steepest grade is about 30%; the top is 32 m up.
TRACKS.push({
  id: 'test', name: 'Test Hill', theme: 'test', test: true,
  path: [
    ['S', 240, { name: 'Long straight' }],
    ['R', 90, 110, { name: 'Fast sweeper' }],
    ['S', 50],
    ['L', 70, 45, { name: 'S-bend' }], ['R', 70, 45],
    ['S', 40],
    ['S', 170, { y: 32, name: 'Steep climb' }],
    ['R', 180, 24, { name: 'Hilltop hairpin' }],
    ['S', 170, { y: 0, name: 'Steep descent' }],
    ['L', 180, 24, { name: 'Flat hairpin' }],
    ['S', 120, { y: 14, name: 'Switchback climb' }],
    ['R', 180, 24, { name: 'Switchback 1' }],
    ['S', 120, { y: 28, name: 'Switchback climb 2' }],
    ['L', 180, 24, { name: 'Switchback 2' }],
    ['S', 140, { name: 'Narrow ridge', narrow: true }],
    ['R', 90, 40, { name: 'Ridge corner' }],
    ['S', 140, { y: 6, name: 'Long descent' }],
    ['S', 60, { y: 14, name: 'Crest' }],
    ['S', 70, { y: 0, name: 'Dip' }],
    ['S', 50],
    ['R', 90, 40, { name: 'Last corner' }],
    ['S', 385, { name: 'Back straight' }],
    ['R', 90, 40, { name: 'Final corner' }],
    ['S', 143],
  ],
});

// Tsunami Beach (Jo's idea, the one to perfect): a sunny seaside lap that lulls you in.
// Promenade start, the beach road bows inland round the bay (the bay is the seabed shortcut once
// the sea pulls out), beach-hut alley, a rocky ledge you drive off by the lifeguard tower (a cliff jump), then up the east cliff
// road to the lighthouse, along the cliff top in an S round the beach mansions, down the cliff bends and back to the beach.
// The outside of the loop is sea on the south, east and north; the town is to the west.
TRACKS.push({
  id: 'beach', name: 'Tsunami Beach', theme: 'beach',
  path: [
    ['S', 70, { name: 'Seafront promenade' }],
    ['L', 40, 110, { name: 'Beach-hut alley' }], ['S', 50], ['R', 80, 110, { name: 'Round the bay' }],
    ['S', 45, { y: 7, name: 'Lifeguard cliff jump' }], ['S', 3, { y: 0 }], ['S', 40], ['L', 40, 110],
    ['S', 30, { name: 'Harbour corner' }], ['L', 90, 45],
    ['S', 150, { y: 20, name: 'Cliff road' }], ['L', 90, 50, { name: 'Lighthouse' }],
    // (Quentin 12-18 16:33, his drawing: "the road following the red line") the cliff top swings inland
    // round the beach mansions in an S, then a second S drops down off the cliff; no more hairpins. The
    // old straight line is now the mansion roof-jump routes (src/29-d-beach-roofs.js).
    // (18:50: "make that S-bend slightly longer and slightly more fun... there's still a really tight hairpin
    // at the end") a longer, sweeping S round the mansions, and the last bend opened out (radius 18 -> 34 m)
    ['S', 100, { y: 24, name: 'Cliff top' }],
    ['L', 45.9, 90.5, { name: 'Mansion row' }], ['R', 91.8, 90.5, { y: 23 }], ['L', 45.9, 90.5, { y: 22 }],
    ['L', 60, 70, { y: 18, name: 'Cliff bends' }], ['R', 132, 45, { y: 13 }], ['L', 162, 34, { y: 9 }], ['S', 3.1, { y: 8 }],
    ['S', 160, { y: 0, name: 'Down to the beach' }], ['L', 90, 40], ['S', 40],
  ],
});

// Starport Loop (Quentin's space track, third take, 2026-12-16 15:32): "we'd be travelling along the
// halo itself... a long straight track... really fast... a continuous falling straight line with great
// side visuals inside this giant halo ring... it just needs to be straight, and it just gives the
// appearance that we're going round. That's the trick." High-tech, not grass.
// So: two long, straight, always-falling runs, each on its own halo (two bands of one giant ring, 440 m
// apart). 12-17: the first run ends in the halo jump (slung out over space onto the other halo, stragglers
// are lost); a long banked bridge, the home warp, climbs back across. The trick is in
// src/28-starport.js: the giant ring (and the sky) turns under and around the camera as the race moves,
// so the straight reads as riding round the ring. Gaps to jump on both runs; ships cross them.
//   gaps: [section name, metres into it, gap length]: each gap has a kicker ramp just before it
const HALO = { R: 1600, floor: -75, run: 1400, turnR: 220, drop: 45, width: 260, rimH: 38, jumpH: 50 }; // ... width of the ring's floor band (the rims run 50-60 m outside the track), rim wall height // ring radius, ring floor height, run length, turn radius (the two halos' bands sit 2 x turnR apart), height each run falls, how high the halo jump arcs
TRACKS.push({
  id: 'starport', name: 'Starport Loop', theme: 'starport',
  path: [
    ['S', 50, { name: 'Launch' }], ['S', 250, { name: 'Hauler drop' }], ['S', 350, { name: 'Shuttle run' }], ['S', 650, { name: 'Mothership dive' }],
    ['L', 180, HALO.turnR, { name: 'Halo jump' }], // no road: the cars are slung off this halo and land on the other (28-starport.js)
    ['S', 300, { name: 'Second run' }], ['S', 350, { name: 'Deck jumps' }], ['S', 400, { name: 'Planetfall' }], ['S', 350, { name: 'Last dive' }],
    ['L', 180, HALO.turnR, { name: 'Home jump' }], // and slung back again (12-17: Quentin liked the space jump more than the concrete bridge)
    ['S', 100, { name: 'Grid' }], // the start grid sits on the first run's top 100 m, before the line
  ],
  // road heights: each straight run falls HALO.drop metres; each warp turn climbs back up (smoothed at the joins)
  height(P, L) {
    const run = HALO.run, turn = Math.PI * HALO.turnR, g = 100, top = -HALO.drop * g / run; // the lap starts 100 m down the first run
    const knots = [[0, top], [run - g, -HALO.drop], [run - g + turn, 0], [2 * run - g + turn, -HALO.drop], [2 * run - g + 2 * turn, 0], [L, top]];
    const raw = P.map((p, i) => {
      const d = i / P.length * L;
      // the halo jump arcs high out over the gap between the halos (a parabola on top of the climb)
      for (const j0 of [run - g, 2 * run - g + turn]) if (d > j0 && d < j0 + turn) { const s = (d - j0) / turn; return -HALO.drop * (1 - s) + 4 * HALO.jumpH * s * (1 - s); }
      for (let k = 1; k < knots.length; k++) if (d <= knots[k][0]) { const [d0, y0] = knots[k - 1], [d1, y1] = knots[k]; return y0 + (y1 - y0) * (d - d0) / (d1 - d0); }
      return 0;
    });
    // round off the joins: three passes of a 50 m moving average (wrapping round the lap), so the crest at
    // the top of the home turn doesn't throw fast cars into the air mid-bend
    let y = raw; const w = Math.round(25 / (L / P.length));
    for (let pass = 0; pass < 3; pass++) { const o = []; for (let i = 0; i < y.length; i++) { let s = 0; for (let j = -w; j <= w; j++) s += y[(i + j + y.length) % y.length]; o.push(s / (2 * w + 1)); } y = o; }
    P.forEach((p, i) => { p.y = y[i]; });
  },
  // crate rows (weapons lane reads this), clear of every ramp, gap and landing. (12-21, Quentin OK'd: the first row
  // used to sit at 0.060, ~120 m before the Shuttle run jump; the first drops and mines shoved cars into the gap,
  // ending 2 of 3 automated Knockout rounds after ~12 s. It now sits just after that jump's landing.)
  crates: [0.104, 0.1435, 0.50, 0.5744, 0.6466, 0.7422, 0.796],
  gaps: [['Hauler drop', 20, 15], ['Shuttle run', 70, 14], ['Mothership dive', 150, 14], ['Mothership dive', 450, 14],
         ['Second run', 160, 14], ['Planetfall', 160, 14]],
  // docked starships to drive over (Quentin, 12-17: "rising up and then going over onto a spaceship and then off
  // a spaceship"): a ramp up its nose, its hull bridging open space, and off its tail back onto the road.
  // [section, metres in (foot of the ramp), length of hull over space, deck height above the road]
  ships: [['Deck jumps', 130, 60, 8], ['Last dive', 120, 70, 9]],
  // wing crossings (Quentin, 12-17: "narrow section (aircraft wings)"): no road, just a parked starship's wing,
  // narrowing to 6.8 m and swinging across: [section, metres in, length, how far its middle swings (+ = left)]
  wings: [['Shuttle run', 200, 60, 2], ['Planetfall', 300, 70, -2]],
  // the anti-gravity corkscrew (Quentin, 12-17): [section, metres in, length]; the road twists one full turn
  tube: ['Mothership dive', 270, 140],
});

// path tracks also get plain points (every ~20 m) for anything that draws a track map, e.g. the vote screen
for (const t of TRACKS) if (t.path && !t.points) t.points = expandPath(t.path).pts.filter((p, i) => i % 10 === 0).map(p => [p[0], p[1], p[2]]);
