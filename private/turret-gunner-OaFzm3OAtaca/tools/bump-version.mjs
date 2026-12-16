// Bump the build number everywhere so phones and browsers skip cached files.
// Usage (from the game folder):  node tools/bump-version.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cur = parseInt(readFileSync(join(root, 'version.txt'), 'utf8'), 10);
const next = cur + 1;
const files = ['index.html', ...readdirSync(join(root, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f)];
for (const f of files) {
  const p = join(root, f);
  let s = readFileSync(p, 'utf8');
  s = s.replace(/\?v=\d+/g, `?v=${next}`)
       .replace(/window\.TG_BUILD = \d+;/, `window.TG_BUILD = ${next};`)
       .replace(/proto v0\.\d+/, `proto v0.${next}`);
  writeFileSync(p, s);
}
writeFileSync(join(root, 'version.txt'), `${next}\n`);
console.log(`build ${cur} -> ${next}`);
