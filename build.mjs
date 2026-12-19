// Builds docs/index.html: one self-contained file (three.js + game) for GitHub Pages.
// Usage: node build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

const src = readdirSync('src').filter(f => f.endsWith('.js')).sort();
// Build number and name come from the top line of CHANGELOG.md ("- B12 · 2026-12-16 · Grip curve").
// The game shows them in the corner on dev builds only (see src/23-dev.js).
const top = (readFileSync('CHANGELOG.md', 'utf8').match(/^- B(\d+) · ([^·\n]+?) · (.+)$/m) || []);
const BUILD = { n: Number(top[1] || 0), date: (top[2] || '').trim(), name: (top[3] || '').trim() };
if (!BUILD.n) console.warn('CHANGELOG.md has no "- B<n> · date · change" line at the top: build number is 0');
const game = "(() => {\n'use strict';\nconst T = THREE;\nconst BUILD = " + JSON.stringify(BUILD) + ";\n" +
  src.map(f => `// ===== src/${f} =====\n` + readFileSync(`src/${f}`, 'utf8')).join('\n') +
  '\n})();\n';
const three = readFileSync('vendor/three-bundle.min.js', 'utf8');
const net = readFileSync('vendor/net-bundle.min.js', 'utf8');
const badge = readFileSync('assets/badge.svg', 'utf8');
const font = readFileSync('assets/bungee-doozie.woff2').toString('base64');
// menu / HUD type: Barlow + Barlow Condensed (SIL Open Font License), latin subset, embedded
const UI_FONTS = [['Barlow', 500, 'normal', 'barlow-500'], ['Barlow', 700, 'normal', 'barlow-700'], ['Barlow Condensed', 600, 'normal', 'barlowc-600'], ['Barlow Condensed', 700, 'normal', 'barlowc-700'], ['Barlow Condensed', 800, 'italic', 'barlowc-800i']]
  .map(([fam, w, st, f]) => `@font-face{font-family:'${fam}';font-weight:${w};font-style:${st};font-display:block;src:url(data:font/woff2;base64,${readFileSync(`assets/ui-fonts/${f}.woff2`).toString('base64')}) format('woff2')}`).join('');
const html = readFileSync('index.template.html', 'utf8')
  .replace('<!--BADGE-->', () => badge)
  .replace('/*BADGEFONT*/', () => `@font-face{font-family:DoozieBungee;src:url(data:font/woff2;base64,${font}) format('woff2')}` + UI_FONTS)
  .replace('<script>/*THREE*/</script>', () => `<script>${three}</script>`)
  .replace('<script>/*NET*/</script>', () => `<script>${net}</script>`)
  .replace('<script>/*GAME*/</script>', () => `<script>${game}</script>`);
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html);
// the dev copy asks for this to see when a newer build is out
writeFileSync('docs/build.json', JSON.stringify(BUILD) + '\n');
console.log(`Built docs/index.html (${(html.length / 1024).toFixed(0)} KB) from ${src.length} source files · build B${BUILD.n}: ${BUILD.name}`);
