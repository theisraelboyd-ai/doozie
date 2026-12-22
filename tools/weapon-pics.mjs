// Takes a picture of every weapon model and writes src/00-a-weapon-pics.js, the pictures shown wherever a player
// sees which weapon they hold (over the car, on the score cards, on phones). Run it after changing a weapon's look:
//   node build.mjs && node tools/weapon-pics.mjs && node build.mjs
import { writeFileSync } from 'node:fs';
import { serveDocs } from './serve.mjs';
import { launch } from '../tests/lib.mjs';
const srv = await serveDocs({ port: 0, transformHtml: s => { const i = s.lastIndexOf('})();'); return s.slice(0, i) + 'window.__pics = f => eval(f)();\n' + s.slice(i); } });
const browser = await launch(), page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', e => console.log('page error:', e.message));
await page.goto(`http://127.0.0.1:${srv.address().port}/`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__pics, null, { timeout: 90000 });
const pics = await page.evaluate(f => window.__pics(f), `(${shoot})`);
function shoot() { // runs inside the game
  const S = 160, BIG = S * 3, TURN = { missile: 1.0, homing: 1.0, gun: 1.0, swarm: 1.0, flame: 1.0, punch: 1.0 };
  carPicSetup();
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(BIG, BIG, false); r.setClearColor(0, 0);
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;
  const sc = new T.Scene(), studio = new T.Scene();
  studio.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({ color: 0x5a6068, side: T.BackSide })));
  const box = new T.Mesh(new T.PlaneGeometry(16, 8), new T.MeshBasicMaterial({ color: new T.Color(3, 3, 3), side: T.DoubleSide })); box.position.set(0, 14, 3); box.lookAt(0, 0, 0); studio.add(box);
  const pm = new T.PMREMGenerator(r); sc.environment = pm.fromScene(studio, 0.03).texture;
  const add = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); sc.add(l); };
  add(0xfff4e6, 3, 5, 9, 7); add(0xc8d8ff, 1.5, -6, 4, -7); sc.add(new T.HemisphereLight(0xffffff, 0x777d88, 1.6));
  const cam = new T.PerspectiveCamera(24, 1, 0.1, 200), out = {}, v = new T.Vector3();
  for (const id of Object.keys(ITEMS)) {
    const g = new T.Group(), w = makeWeaponModel(id); g.add(w); w.rotation.y = TURN[id] ?? 0.7; sc.add(g); g.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()), dir = new T.Vector3(0, 0.5, 1).normalize();
    // move back until every corner of the model fits, so each weapon fills its picture
    let d = 1; for (; d < 60; d += 0.1) {
      cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(true); let m = 0;
      g.traverse(o => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i += 1 + (p.count >> 9)) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(cam); m = Math.max(m, Math.abs(v.x), Math.abs(v.y)); } });
      if (m < 0.94) break;
    }
    r.render(sc, cam); sc.remove(g);
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, S, S);
    out[id] = cv.toDataURL('image/webp', 0.86);
  }
  return out;
}
writeFileSync(new URL('../src/00-a-weapon-pics.js', import.meta.url), `// ---------- Pictures of the weapons ----------
// Made by tools/weapon-pics.mjs from the real models: don't edit by hand. Kept in the page, so phones and joined
// laptops have them at once without drawing anything.
const WEAPON_PICS = {
${Object.entries(pics).map(([k, u]) => `  ${k}: '${u}',`).join('\n')}
};
// the picture as a tag for the score cards, messages and phone buttons ('' for something with no picture)
function weaponPic(id, cls = 'wpic') { return Object.hasOwn(WEAPON_PICS, id) ? \`<img class="\${cls}" src="\${WEAPON_PICS[id]}" alt="">\` : ''; }
`);
console.log(Object.entries(pics).map(([k, u]) => `${k} ${(u.length / 1024).toFixed(1)} KB`).join(', '));
await browser.close(); srv.close(); process.exit(0);
