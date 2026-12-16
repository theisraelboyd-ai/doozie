// ---------- Track definitions ----------
// Each track is just data: a closed route (x, z points the road passes through), tagged zones,
// and a theme kit that dresses it. New layouts only need a new entry here.
//   zones: { type, from, to } with from/to as a fraction of a lap (0 = start line)
//     narrow – verge shrinks to almost nothing (piers, log bridges): easy to fall off
//     mud    – sticky patch on the road that slows cars
//   points: [x, z] or [x, z, height]; or instead of points, a path (see expandPath below)
//   test: true – a testing track (driving feel / camera), not meant for real matches
// Quentin (2026-12-15): every track except Test Hill is dropped for now. The old layouts are in git
// history (and their theme kits are still in 03-track.js / 03-u-kit-haunted.js) if they come back.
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
// road to the lighthouse, along the cliff top, down two hairpins and back to the beach.
// The outside of the loop is sea on the south, east and north; the town is to the west.
TRACKS.push({
  id: 'beach', name: 'Tsunami Beach', theme: 'beach',
  path: [
    ['S', 70, { name: 'Seafront promenade' }],
    ['L', 40, 110, { name: 'Beach-hut alley' }], ['S', 50], ['R', 80, 110, { name: 'Round the bay' }],
    ['S', 45, { y: 7, name: 'Lifeguard cliff jump' }], ['S', 3, { y: 0 }], ['S', 40], ['L', 40, 110],
    ['S', 30, { name: 'Harbour corner' }], ['L', 90, 45],
    ['S', 150, { y: 20, name: 'Cliff road' }], ['L', 90, 50, { name: 'Lighthouse' }],
    ['S', 200, { y: 24, name: 'Cliff top' }], ['S', 242, { y: 22 }], ['L', 90, 40],
    ['S', 60, { y: 16, name: 'Cliff hairpins' }], ['R', 180, 22], ['S', 60, { y: 8 }], ['L', 180, 22],
    ['S', 160, { y: 0, name: 'Down to the beach' }], ['L', 90, 40], ['S', 40],
  ],
});

// Starport Loop (Quentin's space track): a plain oval of floating road platforms in space, with a
// jump at every gap. Ships cross the track all the time (src/28-starport.js): a cargo hauler sails
// through the Hauler crossing gap (land on its deck and ride it), a shuttle swarm zips across the
// Shuttle lane, and a mothership hangs over the middle dropping weapon crates. Low gravity.
//   gaps: [section name, metres into it, gap length] — each gap has a kicker ramp just before it
TRACKS.push({
  id: 'starport', name: 'Starport Loop', theme: 'starport',
  path: [
    ['S', 80, { name: 'Launch pad' }],
    ['S', 120, { name: 'First jump' }],
    ['S', 100, { name: 'Hauler crossing' }],
    ['L', 90, 60, { name: 'Ring bend' }],
    ['S', 70, { name: 'Shuttle lane' }],
    ['L', 90, 60, { name: 'Dock bend' }],
    ['S', 80, { name: 'Back straight' }],
    ['S', 140, { name: 'Mothership run' }],
    ['S', 80, { name: 'Beacon straight' }],
    ['L', 90, 60, { name: 'Far bend' }],
    ['S', 70, { name: 'Tug corner' }],
    ['L', 90, 60, { name: 'Home bend' }],
  ],
  crates: [0.08, 0.25, 0.42, 0.58, 0.75, 0.92], // crate rows (weapons lane reads this), clear of every ramp and gap
  gaps: [['First jump', 60, 13], ['Hauler crossing', 50, 14], ['Shuttle lane', 22, 12], ['Back straight', 45, 13], ['Mothership run', 95, 15], ['Tug corner', 30, 12]],
});

// path tracks also get plain points (every ~20 m) for anything that draws a track map, e.g. the vote screen
for (const t of TRACKS) if (t.path && !t.points) t.points = expandPath(t.path).pts.filter((p, i) => i % 10 === 0).map(p => [p[0], p[1], p[2]]);
