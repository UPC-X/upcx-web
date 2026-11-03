import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { brotliCompressSync } from 'node:zlib';

const root = resolve('dist/assets');
const files = readdirSync(root);
const entry = files.find((file) => /^index-.+\.js$/.test(file));
const access = files.find((file) => /^AccessView-.+\.js$/.test(file));
if (!entry || !access) throw new Error('Build the production bundle before checking its budget.');
const loaded = new Set();
function visit(file) {
  if (loaded.has(file)) return;
  loaded.add(file);
  const source = readFileSync(file, 'utf8');
  for (const [, relative] of source.matchAll(
    /\b(?:import|export)\b[^;]*?\bfrom\s*["'](\.[^"']+\.js)["']/g,
  )) {
    visit(resolve(dirname(file), relative));
  }
}
visit(join(root, entry));
visit(join(root, access));
const total = [...loaded].reduce(
  (bytes, file) => bytes + brotliCompressSync(readFileSync(file)).length,
  0,
);
console.log(
  `Access route: ${loaded.size} JS files, ${(total / 1024).toFixed(1)} KiB Brotli (budget: 90 KiB).`,
);
if (total > 90 * 1024) throw new Error('The access route exceeds its compressed JS budget.');
