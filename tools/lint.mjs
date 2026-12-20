// npm run lint: checks the game code (all of src/, joined the way build.mjs joins it) for
// names that are used but never defined (crashes waiting to happen) and leftovers that are never used.
// Errors fail the run; unused leftovers are only listed. Hooks another file may add later are
// written `typeof name === 'function'` and are fine.
import { readFileSync, readdirSync } from 'node:fs';
import { ESLint } from 'eslint';
import globals from 'globals';

const files = readdirSync('src').filter(f => f.endsWith('.js')).sort();
const head = "(() => {\n'use strict';\nconst T = THREE;\nconst BUILD = {};\n";
let code = head, line = head.split('\n').length; const starts = [];
for (const f of files) { const t = readFileSync(`src/${f}`, 'utf8'); starts.push([line, f]); code += t + '\n'; line += t.split('\n').length; }
code += '})();\n';
const where = l => { let s = starts[0]; for (const x of starts) if (x[0] <= l) s = x; return `src/${s[1]}:${l - s[0] + 1}`; };

const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: [{
  languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser, THREE: 'readonly', qrcode: 'readonly', Peer: 'readonly' } },
  rules: {
    'no-undef': ['error', { typeof: false }], 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-duplicate-case': 'error',
    'no-unreachable': 'error', 'no-const-assign': 'error', 'no-self-assign': 'error', 'no-dupe-else-if': 'error',
    'use-isnan': 'error', 'valid-typeof': 'error', 'no-self-compare': 'error',
    'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
  },
}] });
const [res] = await eslint.lintText(code);
let errors = 0, warns = 0;
for (const m of res.messages) {
  const bad = m.severity === 2; if (bad) errors++; else warns++;
  console.log(`${bad ? 'ERROR' : 'unused'}  ${where(m.line)}  ${m.message}`);
}
console.log(`\nLint: ${errors} error${errors === 1 ? '' : 's'}, ${warns} unused leftover${warns === 1 ? '' : 's'} in ${files.length} files`);
process.exit(errors ? 1 : 0);
