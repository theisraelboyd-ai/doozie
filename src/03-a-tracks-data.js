// ---------- Track definitions ----------
// Each track is just data: a closed route (x, z points the road passes through), tagged zones,
// and a theme kit that dresses it. New layouts only need a new entry here.
//   zones: { type, from, to } with from/to as a fraction of a lap (0 = start line)
//     narrow – verge shrinks to almost nothing (piers, log bridges): easy to fall off
//     mud    – sticky patch on the road that slows cars
//   points: [x, z] or [x, z, height]; or instead of points, a path (see expandPath below)
//   test: true – a testing track (driving feel / camera), not meant for real matches
const TRACKS = [
  {
    id: 'harbour', name: 'Harbour Dash', theme: 'harbour',
    points: [[0, 0], [120, -30], [210, 10], [240, 100], [190, 170], [115, 150], [60, 210],
      [-40, 235], [-125, 190], [-145, 110], [-90, 62], [-155, 0], [-100, -55]],
    zones: [{ type: 'narrow', from: 0.30, to: 0.38 }, { type: 'narrow', from: 0.68, to: 0.74 }],
  },
  {
    id: 'forest', name: 'Bigfoot Woods', theme: 'forest',
    points: [[0, 0], [90, -40], [170, -20], [200, 50], [160, 110], [200, 170], [150, 240], [60, 220],
      [20, 150], [-50, 190], [-130, 160], [-150, 80], [-90, 40], [-140, -20], [-80, -60]],
    zones: [
      { type: 'narrow', from: 0.17, to: 0.23 }, // rope-and-log bridge over the ravine
      { type: 'mud', from: 0.44, to: 0.51 },
      { type: 'narrow', from: 0.77, to: 0.82 },
      { type: 'mud', from: 0.90, to: 0.95 },
    ],
  },
];
TRACKS.push({
  id: 'haunted', name: 'Haunted Hollow', theme: 'haunted',
  points: [[0, 0], [80, -50], [170, -40], [230, 20], [210, 100], [140, 120], [110, 190], [30, 230],
    [-60, 200], [-90, 130], [-160, 110], [-190, 30], [-130, -30], [-60, -60]],
  zones: [
    { type: 'narrow', from: 0.30, to: 0.35 }, // squeeze between the crypts
    { type: 'mud', from: 0.52, to: 0.58 },    // graveyard bog
    { type: 'narrow', from: 0.80, to: 0.85 },
  ],
});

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
