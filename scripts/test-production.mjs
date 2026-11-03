import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const result = spawnSync(
  process.execPath,
  [
    fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)),
    'test',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit', env: { ...process.env, UPCX_E2E_PRODUCTION: '1' } },
);
if (result.error) throw result.error;
process.exit(result.status ?? 1);
