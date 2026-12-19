// Pictures of a game model from four sides, to check an import.
//   node tools/models/look.mjs docs/models/cars/classic.glb out.png [paint colour, e.g. e53935]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [file, out, paint, hide = 'far'] = process.argv.slice(2); // a 4th word 'near' shows the far-away version instead
const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await b.newPage({ viewport: { width: 1400, height: 900 } });
page.on('pageerror', e => console.error(e.message));
await page.setContent('<body style="margin:0"><canvas id=c width=1400 height=900></canvas>');
await page.addScriptTag({ content: readFileSync(new URL('../../vendor/three-bundle.min.js', import.meta.url), 'utf8') });
const tris = await page.evaluate(async ({ data, paint, hide }) => {
  const T = THREE, bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  const g = await new T.GLTFLoader().parseAsync(bytes.buffer, ''), r = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = T.ACESFilmicToneMapping; r.setScissorTest(true);
  const s = new T.Scene(); s.background = new T.Color(0x8f9aa5); s.add(new T.HemisphereLight(0xffffff, 0x777066, 2.2)); const d = new T.DirectionalLight(0xffffff, 3); d.position.set(4, 8, 5); s.add(d); s.add(g.scene);
  const room = new T.Scene(); room.add(new T.Mesh(new T.SphereGeometry(20), new T.MeshBasicMaterial({ color: 0x99a5b0, side: T.BackSide }))); s.environment = new T.PMREMGenerator(r).fromScene(room).texture;
  let n = 0;
  g.scene.traverse(o => { if (!o.isMesh) return; if (o.material.name === 'shadow' || o.name === hide) { o.visible = false; return; } n += (o.geometry.index || o.geometry.attributes.position).count / 3;
    if (paint && o.material.name === 'paint') { const u = { value: new T.Color('#' + paint).multiplyScalar(1 / o.material.userData.white) }; o.material.onBeforeCompile = sh => { sh.uniforms.uPaint = u; sh.fragmentShader = 'uniform vec3 uPaint;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(vec3(1.0), uPaint, texture2D(metalnessMap, vMetalnessMapUv).r);'); }; } });
  const box = new T.Box3().setFromObject(g.scene), c = box.getCenter(new T.Vector3()), R = box.getSize(new T.Vector3()).length() / 2;
  [[1, 0.5, 1], [-1, 0.6, -1], [1, 0.15, 0.05], [0.01, 1.6, -0.6]].forEach((v, i) => {
    const cam = new T.PerspectiveCamera(30, 700 / 450, 0.1, 100); cam.position.copy(c).addScaledVector(new T.Vector3(...v).normalize(), R / Math.sin(0.262) * 0.82); cam.lookAt(c);
    const x = i % 2 * 700, y = i < 2 ? 450 : 0; r.setViewport(x, y, 700, 450); r.setScissor(x, y, 700, 450); r.render(s, cam);
  });
  return { n: Math.round(n), size: box.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2)) };
}, { data: readFileSync(file).toString('base64'), paint, hide });
writeFileSync(out, await page.screenshot());
console.log(file, tris.n, 'triangles, size', tris.size.join(' x '), 'm');
await b.close();
