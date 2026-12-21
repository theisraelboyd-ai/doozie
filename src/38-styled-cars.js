// ---------- Stylised car bodies and missile launcher (Quentin 12-19, "view 3 is perfect") ----------
// Quentin compared Tripo models with ones built in code and picked the code-built stylised look: real proportions,
// clean bevelled shapes, bold paint (think Rocket League). Realistic, time-consuming detail goes into the tracks
// and backgrounds instead. Every car type gets a body built here from smooth side outlines (extruded, bevelled)
// and rounded parts, merged into one mesh per material (about 6 draws a car). The modelled wheels from
// 37-car-models.js move into the new wheel arches. TUNING.models.styled = 0 brings the old block cars back.
// The missile launcher (roof mount and road pickup) is rebuilt in the same style.
// Must load after 37-car-models.js (wheel slots) and before any race starts.
TUNING.models.styled = 1;
TUNING_RANGES.models.styled = [0, 1, 1, 'Stylised cars (0 = old blocks)'];

// ----- shape helpers -----
// a box with rounded edges: a segmented box whose corners are pulled in round an inner box
function sbBox(w, h, d, r, seg = 3) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new T.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, v = new T.Vector3(), c = new T.Vector3();
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-ix, Math.min(ix, v.x)), Math.max(-iy, Math.min(iy, v.y)), Math.max(-iz, Math.min(iz, v.z)));
    v.sub(c); if (v.lengthSq() > 1e-9) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
// a side outline (points along the car: z forward, y up) pushed out across the car's width, bevelled
function sideBody(draw, width, bevel, curves = 16) {
  const s = new T.Shape(); draw(s);
  const g = new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: curves });
  g.rotateY(-Math.PI / 2); g.translate((width - bevel * 2) / 2, 0, 0); g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
// a straight bar between two points (roll cages, struts, wing posts)
function sbBar(a, b, r, n = 10) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B);
  const g = new T.CylinderGeometry(r, r, L, n); g.translate(0, L / 2, 0);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate(A.x, A.y, A.z);
  return g;
}
// wheel arch cut in the bottom edge of an outline: from the front of the arch over the top to the back
function sbArch(s, cz, cy, r, floor) {
  const a = Math.asin((floor - cy) / r); // where the circle meets the floor line (a negative angle)
  s.lineTo(cz + r * Math.cos(a), floor); s.absarc(cz, cy, r, a, Math.PI - a, false);
}
const _sbM = new T.Matrix4(), _sbE = new T.Euler(), _sbQ = new T.Quaternion(), _sbV = new T.Vector3(), _sbS = new T.Vector3();
// parts: [geometry, materialKey, [x,y,z], [rx,ry,rz], [sx,sy,sz]] -> one merged geometry per material
function sbMerge(parts) {
  const by = {};
  for (const [geo, key, p = [0, 0, 0], r = [0, 0, 0], sc = [1, 1, 1]] of parts) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    if (!g.attributes.normal) g.computeVertexNormals();
    _sbE.set(r[0], r[1], r[2]); _sbQ.setFromEuler(_sbE); _sbM.compose(_sbV.set(p[0], p[1], p[2]), _sbQ, _sbS.set(sc[0], sc[1], sc[2]));
    g.applyMatrix4(_sbM); (by[key] = by[key] || []).push(g);
  }
  const out = {};
  for (const key in by) {
    const list = by[key], n = list.reduce((a, g) => a + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.computeBoundingSphere();
    out[key] = g;
  }
  return out;
}
const SB_MAT = {
  trim: new T.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.55, metalness: 0.2 }),
  glass: new T.MeshPhysicalMaterial({ color: 0x0d141c, metalness: 0.1, roughness: 0.04, clearcoat: 1 }),
  chrome: new T.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 0.75, roughness: 0.22 }),
  white: new T.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4 }),
  head: new T.MeshStandardMaterial({ color: 0xfff9e0, emissive: 0xfff3c4, emissiveIntensity: 3 }),
  tail: new T.MeshStandardMaterial({ color: 0xff5252, emissive: 0xff1744, emissiveIntensity: 2.5 }),
};
// low metalness: on tracks with no sky reflections (Beach, Dunes, night) metallic paint went near-black; a faint glow of the
// car's own colour keeps it readable at night
// The sun's glint on the paint stays a glint: any brighter and Fancy's bloom turns it into a white blob.
function sbPaint(color) {
  const m = new T.MeshPhysicalMaterial({ color, metalness: 0.15, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, emissive: color, emissiveIntensity: 0.08 });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ float pk = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= min(1.0, 1.3 / max(pk, 1e-3)); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'sbpaint';
  return m;
}
const PI = Math.PI;

// ----- the five bodies. Each returns parts in the car's own frame (floor at 0, nose along +z) -----
// wheels: front and rear {x, z, r, w}; roof: where a weapon stands {y, z}
const STYLED = {
  classic: {
    wheels: { f: { x: 0.86, z: 1.35, r: 0.44, w: 0.34 }, r: { x: 0.86, z: -1.3, r: 0.44, w: 0.34 } }, roof: { y: 1.66, z: -0.15 },
    parts() {
      const P = [];
      P.push([sideBody(s => {
        s.moveTo(2.2, 0.62); s.lineTo(2.12, 0.3); sbArch(s, 1.35, 0.44, 0.58, 0.3); sbArch(s, -1.3, 0.44, 0.58, 0.3);
        s.lineTo(-2.15, 0.3); s.lineTo(-2.23, 0.6); s.lineTo(-2.18, 0.93); s.quadraticCurveTo(-1.9, 1.02, -1.2, 1.0); s.lineTo(0.95, 0.98);
        s.quadraticCurveTo(1.75, 0.93, 2.12, 0.8); s.quadraticCurveTo(2.25, 0.72, 2.2, 0.62);
      }, 1.96, 0.1), 'paint']);
      P.push([sideBody(s => { s.moveTo(-1.15, 0.94); s.lineTo(0.98, 0.94); s.quadraticCurveTo(0.62, 1.22, 0.26, 1.56); s.lineTo(-0.52, 1.58); s.quadraticCurveTo(-0.86, 1.42, -1.15, 0.94); }, 1.52, 0.08), 'glass']);
      P.push([sideBody(s => { s.moveTo(0.3, 1.54); s.lineTo(-0.56, 1.56); s.lineTo(-0.58, 1.66); s.lineTo(0.32, 1.64); s.lineTo(0.3, 1.54); }, 1.52, 0.05), 'paint']);
      for (const x of [-0.74, 0.74]) {
        P.push([sbBar([x, 0.97, 0.97], [x, 1.6, 0.28], 0.05, 6), 'paint'], [sbBar([x, 0.97, -1.14], [x, 1.6, -0.55], 0.05, 6), 'paint'], [sbBar([x, 0.97, -0.2], [x, 1.6, -0.2], 0.05, 6), 'paint']);
        P.push([new T.CylinderGeometry(0.12, 0.12, 0.06, 18), 'head', [x * 0.84, 0.66, 2.24], [PI / 2, 0, 0]]);
        P.push([sbBox(0.42, 0.13, 0.05, 0.02), 'tail', [x * 0.84, 0.8, -2.26]]);
        P.push([sbBox(0.16, 0.1, 0.06, 0.02), 'paint', [x * 1.36, 1.08, 0.75]]); // mirrors
        P.push([new T.BoxGeometry(0.02, 0.07, 2.4), 'white', [Math.sign(x) * 0.975, 0.78, 0.1]]); // side stripe
        P.push([new T.CylinderGeometry(0.06, 0.07, 0.3, 14), 'chrome', [x * 0.6, 0.34, -2.3], [PI / 2, 0, 0]]);
        P.push([new T.BoxGeometry(0.06, 0.24, 0.12), 'trim', [x * 0.8, 1.08, -1.98]]); // wing posts
      }
      P.push([sbBox(1.95, 0.2, 0.3, 0.08), 'trim', [0, 0.36, 2.13]], [sbBox(1.95, 0.2, 0.3, 0.08), 'trim', [0, 0.36, -2.14]], [sbBox(1.0, 0.2, 0.06, 0.03), 'trim', [0, 0.6, 2.27]]);
      P.push([sbBox(1.7, 0.06, 0.34, 0.025), 'trim', [0, 1.22, -2.0]]);
      return P;
    },
  },
  racer: {
    wheels: { f: { x: 0.95, z: 1.45, r: 0.4, w: 0.36 }, r: { x: 0.97, z: -1.35, r: 0.46, w: 0.46 } }, roof: { y: 1.42, z: -0.2 },
    parts() {
      const P = [];
      P.push([sideBody(s => {
        s.moveTo(2.34, 0.5); s.lineTo(2.28, 0.22); sbArch(s, 1.45, 0.4, 0.51, 0.22); sbArch(s, -1.35, 0.46, 0.57, 0.22);
        s.lineTo(-2.25, 0.24); s.lineTo(-2.32, 0.55); s.lineTo(-2.28, 1.08); s.lineTo(-1.0, 1.1); s.lineTo(0.95, 0.95);
        s.quadraticCurveTo(1.75, 1.08, 2.34, 0.5);
      }, 2.04, 0.06), 'paint']);
      P.push([sideBody(s => { s.moveTo(-1.05, 1.02); s.lineTo(0.92, 0.92); s.quadraticCurveTo(0.5, 1.2, 0.15, 1.34); s.lineTo(-0.45, 1.36); s.quadraticCurveTo(-0.8, 1.25, -1.05, 1.02); }, 1.36, 0.07), 'glass']);
      P.push([sideBody(s => { s.moveTo(0.15, 1.32); s.lineTo(-0.47, 1.34); s.lineTo(-0.48, 1.41); s.lineTo(0.17, 1.39); s.lineTo(0.15, 1.32); }, 1.36, 0.04), 'paint']);
      for (const x of [-1, 1]) {
        P.push([sbBox(0.08, 0.26, 0.8, 0.04), 'trim', [x * 1.0, 0.7, -0.45]]); // side intakes
        P.push([sbBox(0.42, 0.08, 0.06, 0.03), 'head', [x * 0.62, 0.46, 2.36], [-0.5, 0, 0]]);
        P.push([sbBar([x * 0.6, 1.1, -1.9], [x * 0.6, 1.48, -2.0], 0.045, 8), 'trim']); // wing posts
        P.push([sbBox(0.06, 0.32, 0.5, 0.02), 'trim', [x * 1.06, 1.48, -2.0]]); // wing end plates
        P.push([new T.CylinderGeometry(0.07, 0.08, 0.25, 14), 'chrome', [x * 0.22, 0.42, -2.33], [PI / 2, 0, 0]]);
        P.push([sbBox(0.15, 0.09, 0.05, 0.02), 'paint', [x * 0.78, 1.05, 0.65]]); // mirrors
      }
      P.push([sbBox(2.1, 0.06, 0.48, 0.03), 'paint', [0, 1.52, -2.0], [0.08, 0, 0]]); // big rear wing
      P.push([sbBox(1.82, 0.1, 0.06, 0.03), 'tail', [0, 0.98, -2.34]]);
      P.push([sbBox(2.0, 0.05, 0.32, 0.02), 'trim', [0, 0.2, 2.18]], [sbBox(1.7, 0.2, 0.3, 0.06), 'trim', [0, 0.32, -2.2]]); // splitter, diffuser
      return P;
    },
  },
  buggy: {
    wheels: { f: { x: 1.05, z: 1.25, r: 0.45, w: 0.4 }, r: { x: 1.15, z: -1.25, r: 0.62, w: 0.6 } }, roof: { y: 2.57, z: -0.15 },
    parts() {
      const P = [];
      P.push([sideBody(s => { s.moveTo(1.78, 0.58); s.lineTo(1.6, 0.36); s.lineTo(-1.6, 0.36); s.lineTo(-1.76, 0.62); s.lineTo(-1.7, 0.95); s.lineTo(-0.7, 0.98); s.lineTo(0.35, 0.86); s.quadraticCurveTo(1.3, 0.95, 1.78, 0.58); }, 1.5, 0.08), 'paint']);
      P.push([sbBox(1.3, 0.38, 0.9, 0.14), 'paint', [0, 1.0, 1.2], [-0.2, 0, 0]]); // nose panel
      const cage = [[0.7, 0.95, 0.45], [0.62, 2.3, 0.3], [0.62, 2.3, -0.7], [0.7, 0.98, -0.75]];
      for (const x of [-1, 1]) {
        const c = cage.map(([cx, cy, cz]) => [cx * x, cy, cz]);
        P.push([sbBar(c[0], c[1], 0.065), 'trim'], [sbBar(c[1], c[2], 0.065), 'trim'], [sbBar(c[2], c[3], 0.065), 'trim'], [sbBar(c[2], [x * 0.7, 1.0, -1.5], 0.05), 'trim']);
        P.push([sbBox(0.34, 0.5, 1.7, 0.12), 'paint', [x * 0.86, 0.88, -0.1]]); // side pods
        P.push([sbBox(0.5, 0.75, 0.5, 0.12), 'trim', [x * 0.32, 1.25, -0.5], [-0.15, 0, 0]]); // seats
        P.push([sbBar([x * 0.35, 1.0, -1.55], [x * 0.45, 1.75, -1.85], 0.07), 'chrome']); // exhausts
        P.push([sbBox(0.3, 0.12, 0.08, 0.03), 'tail', [x * 0.45, 0.85, -1.8]]);
      }
      P.push([sbBar([-0.62, 2.3, 0.3], [0.62, 2.3, 0.3], 0.065), 'trim'], [sbBar([-0.62, 2.3, -0.7], [0.62, 2.3, -0.7], 0.065), 'trim']);
      P.push([sbBox(1.2, 0.14, 0.14, 0.05), 'trim', [0, 2.38, 0.32]]);
      for (const x of [-0.42, -0.14, 0.14, 0.42]) P.push([new T.CylinderGeometry(0.09, 0.09, 0.07, 14), 'head', [x, 2.38, 0.42], [PI / 2, 0, 0]]); // light bar
      P.push([sbBox(1.1, 0.62, 0.85, 0.12), 'trim', [0, 1.05, -1.35]], [sbBox(0.8, 0.18, 0.5, 0.06), 'chrome', [0, 1.42, -1.35]]); // engine + intake
      P.push([sbBox(1.6, 0.16, 0.2, 0.06), 'trim', [0, 0.5, 1.78]]);
      return P;
    },
  },
  monster: {
    wheels: { f: { x: 1.4, z: 1.3, r: 1.0, w: 0.85 }, r: { x: 1.4, z: -1.3, r: 1.0, w: 0.85 } }, roof: { y: 2.98, z: 0.05 },
    parts() {
      const P = [], L = 1.15;
      P.push([sideBody(s => { s.moveTo(2.0, 0.75); s.lineTo(1.95, 0.32); s.lineTo(-1.98, 0.32); s.lineTo(-2.04, 1.0); s.lineTo(-0.5, 1.02); s.lineTo(0.72, 1.06); s.quadraticCurveTo(1.85, 1.02, 2.0, 0.75); }, 2.1, 0.1), 'paint', [0, L, 0]]);
      P.push([sideBody(s => { s.moveTo(-0.5, 1.0); s.lineTo(0.75, 1.0); s.quadraticCurveTo(0.55, 1.4, 0.38, 1.72); s.lineTo(-0.38, 1.74); s.lineTo(-0.5, 1.0); }, 1.86, 0.08), 'glass', [0, L, 0]]);
      P.push([sideBody(s => { s.moveTo(0.4, 1.68); s.lineTo(-0.42, 1.7); s.lineTo(-0.42, 1.8); s.lineTo(0.42, 1.78); s.lineTo(0.4, 1.68); }, 1.9, 0.05), 'paint', [0, L, 0]]);
      P.push([sbBox(1.8, 0.1, 1.38, 0.04), 'trim', [0, 0.99 + L, -1.25]]); // inside the bed
      P.push([sbBox(1.4, 0.35, 3.4, 0.08), 'trim', [0, 1.1, 0]]); // chassis
      for (const x of [-1, 1]) {
        for (const z of [-1.3, 1.3]) {
          P.push([sbBar([x * 0.6, 1.1, z], [x * 1.25, 1.0, z], 0.09), 'chrome']); // axle arm
          P.push([sbBar([x * 0.55, 1.7, z * 0.85], [x * 1.05, 1.15, z], 0.11), 'white']); // shock
          P.push([sbBox(1.05, 0.12, 2.15, 0.05), 'trim', [x * 1.42, 2.08, z], [0, 0, x * 0.05], [1, 1, 0.5]]); // fender flares
        }
        P.push([sbBar([x * 0.85, 1.02 + L, -0.55], [x * 0.85, 1.55 + L, -0.75], 0.06), 'trim']); // roll bar
        P.push([new T.CylinderGeometry(0.15, 0.15, 0.08, 18), 'head', [x * 0.7, 0.8 + L, 2.02], [PI / 2, 0, 0]]);
        P.push([sbBox(0.32, 0.16, 0.05, 0.03), 'tail', [x * 0.78, 0.82 + L, -2.09]]);
        P.push([new T.BoxGeometry(0.02, 0.1, 3.4), 'white', [x * 1.06, 0.62 + L, 0.05]]);
      }
      P.push([sbBar([-0.85, 1.55 + L, -0.75], [0.85, 1.55 + L, -0.75], 0.06), 'trim']);
      for (const x of [-0.5, -0.17, 0.17, 0.5]) P.push([new T.CylinderGeometry(0.08, 0.08, 0.06, 12), 'head', [x, 1.85 + L, 0.36], [PI / 2, 0, 0]]);
      P.push([sbBox(2.3, 0.28, 0.3, 0.1), 'chrome', [0, 0.42 + L, 2.02]], [sbBox(2.3, 0.28, 0.3, 0.1), 'chrome', [0, 0.42 + L, -2.02]], [sbBox(1.1, 0.3, 0.06, 0.04), 'trim', [0, 0.78 + L, 2.06]]);
      return P;
    },
  },
  van: {
    wheels: { f: { x: 1.0, z: 1.35, r: 0.5, w: 0.4 }, r: { x: 1.0, z: -1.45, r: 0.5, w: 0.4 } }, roof: { y: 2.46, z: -0.45 },
    parts() {
      const P = [];
      P.push([sideBody(s => {
        s.moveTo(2.24, 0.9); s.lineTo(2.18, 0.34); sbArch(s, 1.35, 0.5, 0.64, 0.34); sbArch(s, -1.45, 0.5, 0.64, 0.34);
        s.lineTo(-2.3, 0.34); s.lineTo(-2.36, 0.6); s.lineTo(-2.36, 2.12); s.quadraticCurveTo(-2.36, 2.3, -2.18, 2.3);
        s.lineTo(0.95, 2.3); s.quadraticCurveTo(1.15, 2.28, 1.25, 2.1); s.lineTo(1.65, 1.38); s.lineTo(2.12, 1.24); s.quadraticCurveTo(2.28, 1.16, 2.24, 0.9);
      }, 2.12, 0.1), 'paint']);
      P.push([new T.BoxGeometry(1.84, 0.82, 0.04), 'glass', [0, 1.79, 1.55], [-0.51, 0, 0]]); // windscreen
      for (const x of [-1, 1]) {
        P.push([sbBox(0.04, 0.55, 0.75, 0.03), 'glass', [x * 1.07, 1.8, 0.75]]); // cab windows
        P.push([sbBox(0.04, 0.5, 2.3, 0.03), 'glass', [x * 1.07, 1.82, -1.15]]); // side windows
        P.push([new T.BoxGeometry(0.02, 0.18, 4.0), 'white', [x * 1.065, 1.05, -0.05]]); // side stripe
        P.push([new T.CylinderGeometry(0.13, 0.13, 0.06, 18), 'head', [x * 0.72, 1.0, 2.25], [PI / 2, 0, 0]]);
        P.push([sbBox(0.2, 0.5, 0.05, 0.03), 'tail', [x * 0.9, 1.0, -2.41]]);
        P.push([sbBox(0.16, 0.12, 0.08, 0.03), 'trim', [x * 1.16, 1.55, 1.3]]); // mirrors
        P.push([sbBar([x * 0.8, 2.32, 0.6], [x * 0.8, 2.32, -1.9], 0.04), 'trim']); // roof rails
      }
      P.push([sbBox(1.5, 0.08, 1.9, 0.03), 'trim', [0, 2.4, -0.55]]); // roof rack
      P.push([sbBox(2.16, 0.26, 0.3, 0.1), 'trim', [0, 0.42, 2.18]], [sbBox(2.16, 0.26, 0.3, 0.1), 'trim', [0, 0.42, -2.36]], [sbBox(1.2, 0.28, 0.06, 0.04), 'trim', [0, 0.72, 2.25]]);
      P.push([sbBox(2.0, 0.3, 0.06, 0.04), 'glass', [0, 1.75, -2.38]]); // back windows
      return P;
    },
  },
};
const SB_GEO = {}; // built once per type, shared by every car of that type (only the paint differs)
function styledGeo(type) { return SB_GEO[type] || (SB_GEO[type] = sbMerge(STYLED[type].parts())); }

// ----- fitting a body onto a car -----
const sbOn = type => !!(TUNING.models.styled && STYLED[type]);
function styledFit(g) {
  const info = g.userData.styled; if (!info || g.userData.mat) return; // (the ghost car keeps its own see-through look)
  const on = sbOn(info.type), d = STYLED[info.type], body = g.userData.body;
  if (on && !info.model) {
    const m = info.model = new T.Group(); m.position.y = -body.userData.pivot;
    const geos = styledGeo(info.type), paint = sbPaint(info.color);
    for (const key in geos) { const mesh = new T.Mesh(geos[key], key === 'paint' ? paint : SB_MAT[key]); mesh.castShadow = true; mesh.receiveShadow = key !== 'glass'; m.add(mesh); }
    body.add(m);
  }
  if (info.model) info.model.visible = on;
  for (const o of info.old) o.visible = !on;
  for (const s of g.userData.wheelSlots || []) {
    if (!s.home) s.home = { p: s.hold.position.clone(), r: s.r, w: s.w };
    const w = on ? (s.home.p.z > 0 ? d.wheels.f : d.wheels.r) : null;
    if (w) { s.hold.position.set(Math.sign(s.home.p.x) * w.x, w.r, w.z); s.r = w.r; s.w = w.w; } else { s.hold.position.copy(s.home.p); s.r = s.home.r; s.w = s.home.w; }
    if (s.model) s.model.scale.set(s.w, s.r, s.r);
    // the old cylinders (shown until the wheel model loads) follow too
    for (const o of [s.tyre, s.hub]) { o.position.copy(s.hold.position); const k = s.r / s.home.r; o.scale.set(s.w / s.home.w, k, k); }
  }
  g.userData.styledOn = on;
}
const _sbMountY = Object.assign({}, MOUNT_Y), _sbMountZ = Object.assign({}, MOUNT_Z);
function styledMounts() { for (const t in STYLED) { const on = sbOn(t); MOUNT_Y[t] = on ? STYLED[t].roof.y : _sbMountY[t]; MOUNT_Z[t] = on ? STYLED[t].roof.z : _sbMountZ[t]; } }
function styledTrack(g, type, color) { g.userData.styled = { type, color, old: g.userData.body.children.slice(), model: null }; styledFit(g); }
const _sbMake = makeCarMesh;
makeCarMesh = function (color, type = 'classic') { const m = _sbMake(color, type); styledTrack(m.group, type, color); return m; };
for (const c of cars) styledTrack(c.mesh.group, c.type, c.color.hex);
styledMounts();
const _sbPose = carBodyPose;
carBodyPose = function (c) {
  const g = c.mesh.group, info = g.userData.styled;
  if (info && g.userData.styledOn !== sbOn(info.type)) { styledFit(g); styledMounts(); swapLauncher(); }
  _sbPose(c);
};

// ----- missile launcher: a bevelled pod with four tubes on a turntable (roof mount and pickup) -----
const WM_STY = {
  pod: new T.MeshPhysicalMaterial({ color: 0x7a828c, metalness: 0.3, roughness: 0.38, clearcoat: 0.6 }),
  band: new T.MeshStandardMaterial({ color: 0xffb020, roughness: 0.35, metalness: 0.2 }),
  hole: new T.MeshStandardMaterial({ color: 0x08090a, roughness: 0.9 }),
  lamp: new T.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 2 }),
};
const _wmMissile = WEAPON_MODEL.missile;
function styledLauncher(g) {
  const k = 0.87; // the roof mount scales weapons by 1.15
  const parts = [
    [sbBox(0.62, 0.14, 0.7, 0.05), 'trim', [0, 0.07, 0]], [new T.CylinderGeometry(0.14, 0.18, 0.18, 20), 'trim', [0, 0.22, 0]],
    [sbBox(1.15, 0.6, 1.35, 0.12, 4), 'pod', [0, 0.6, 0]], [sbBox(1.18, 0.62, 0.22, 0.05), 'band', [0, 0.6, -0.35]],
  ];
  for (const [x, y] of [[-0.27, 0.13], [0.27, 0.13], [-0.27, -0.14], [0.27, -0.14]]) {
    parts.push([new T.CylinderGeometry(0.17, 0.17, 0.12, 20, 1, true), 'chrome', [x, 0.6 + y, 0.7], [PI / 2, 0, 0]]);
    parts.push([new T.CircleGeometry(0.16, 20), 'hole', [x, 0.6 + y, 0.66]]);
    parts.push([new T.ConeGeometry(0.11, 0.22, 16), 'white', [x, 0.6 + y, 0.62], [PI / 2, 0, 0]]);
  }
  // the back, which is what the driver looks at: hot exhaust nozzles in a dark plate, hazard bars, carry handles
  parts.push([sbBox(0.98, 0.46, 0.05, 0.03), 'trim', [0, 0.6, -0.68]]);
  for (const [x, y] of [[-0.27, 0.12], [0.27, 0.12], [-0.27, -0.12], [0.27, -0.12]]) parts.push([new T.CylinderGeometry(0.11, 0.085, 0.12, 16, 1, true), 'chrome', [x, 0.6 + y, -0.73], [PI / 2, 0, 0]], [new T.CircleGeometry(0.085, 16), 'lamp', [x, 0.6 + y, -0.71], [0, PI, 0]]);
  for (const y of [0.35, 0.85]) parts.push([sbBox(1.0, 0.05, 0.04, 0.015), 'band', [0, y, -0.68]]);
  for (const x of [-0.6, 0.6]) parts.push([sbBar([x, 0.75, -0.3], [x, 0.75, 0.3], 0.03, 6), 'chrome']);
  const geos = sbMerge(parts), mats = Object.assign({}, SB_MAT, WM_STY);
  const holder = new T.Group(); holder.scale.setScalar(k); g.add(holder);
  for (const key in geos) { const m = new T.Mesh(geos[key], mats[key]); m.castShadow = true; holder.add(m); }
  const lamp = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.06), WM_STY.lamp); lamp.position.set(0.45, 0.85, 0.66); holder.add(lamp);
  g.userData.blink = lamp;
  g.userData.kick = holder; g.userData.kickHome = holder.position.clone(); g.userData.muzzle = new T.Vector3(0, 0.6 * k, 0.75 * k); // (38c-styled-weapons.js animates)
}
WEAPON_MODEL.missile = g => (TUNING.models.styled ? styledLauncher : _wmMissile)(g);
let _sbLauncherWas = -1;
function swapLauncher() { // the pickups and roof mounts already on show change too
  if (_sbLauncherWas === TUNING.models.styled) return; _sbLauncherWas = TUNING.models.styled;
  delete weaponProto.missile;
  for (const c of crates) { const old = c.m && c.m.userData.model; if (!old || c.item !== 'missile') continue; const w = makeWeaponModel('missile'); w.scale.copy(old.scale); w.position.copy(old.position); w.rotation.copy(old.rotation); c.m.remove(old); c.m.add(w); c.m.userData.model = w; }
  for (const c of cars) if (c.mount && c.mount.userData.id === 'missile') { scene.remove(c.mount); c.mount = null; }
}
swapLauncher();

window.__styled = {
  STYLED, TUNING: TUNING.models,
  // the five cars side by side in one frame, for tools and tests: returns a PNG data URL
  lineup(o = {}) {
    const grp = new T.Group(), types = Object.keys(STYLED), cols = o.colors || [0xd3202b, 0x1f5fd1, 0xf2b705, 0x1f9e55, 0xf2f2ee];
    const cx = o.at ? new T.Vector3(...o.at) : camTarget.clone();
    (o.only != null ? [types[o.only]] : types).forEach((t, i) => {
      const m = makeCarMesh(cols[i % cols.length], t); m.group.position.set(cx.x + (i - (o.only != null ? i : 2)) * (o.gap || 5.6), cx.y, cx.z); m.group.rotation.y = o.ry ?? 0.6;
      if (o.launcher) { const w = makeWeaponModel('missile'); w.scale.setScalar(1.15); w.position.set(0, STYLED[t].roof.y - m.group.userData.body.userData.pivot, STYLED[t].roof.z); m.group.userData.body.add(w); }
      grp.add(m.group);
    });
    scene.add(grp);
    const hid = cars.filter(c => c.mesh.group.visible); for (const c of hid) c.mesh.group.visible = c.mesh.ring.visible = false;
    camera.position.set(cx.x + (o.cam ? o.cam[0] : 0), cx.y + (o.cam ? o.cam[1] : 6), cx.z + (o.cam ? o.cam[2] : 16)); camera.lookAt(cx.x, cx.y + 1, cx.z);
    draw(); const url = renderer.domElement.toDataURL('image/png');
    scene.remove(grp); for (const c of hid) c.mesh.group.visible = c.mesh.ring.visible = true; return url;
  },
};
