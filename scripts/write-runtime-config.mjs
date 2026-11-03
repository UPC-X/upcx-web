import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const origin = process.env.UPCX_API_ORIGIN?.replace(/\/$/, '');
if (!origin || !/^https:\/\/[a-zA-Z0-9.-]+$/.test(origin)) {
  throw new Error('UPCX_API_ORIGIN must be an explicit HTTPS origin without a path.');
}
const media = process.env.UPCX_MEDIA_ORIGIN?.replace(/\/$/, '');
if (media && !/^https:\/\/[a-zA-Z0-9.-]+$/.test(media)) {
  throw new Error('UPCX_MEDIA_ORIGIN must be an explicit HTTPS origin without a path.');
}
const output = process.argv[2] || 'dist/config.json';
await mkdir(dirname(output), { recursive: true });
await writeFile(
  output,
  JSON.stringify({ apiBase: origin, ...(media ? { mediaBase: media } : {}) }) + '\n',
  'utf8',
);
console.log('Public API origin written to runtime config.');
