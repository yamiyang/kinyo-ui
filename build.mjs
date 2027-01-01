import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = dirname(require.resolve('motmot/package.json'));
// The workspace bootstraps classic controls before the app runtime exists.
// The app build then requires the full native entry, including from a clean checkout.
const native = process.argv.includes('--native') || existsSync(join(root, 'dist/app/runtime.d.ts'));
const compiler = require.resolve('typescript/bin/tsc');
const args = [compiler, '-p', native ? 'tsconfig.native.json' : 'tsconfig.build.json'];
execFileSync(process.execPath, args, { stdio: 'inherit' });
execFileSync(
  process.execPath,
  [...args, '--module', 'ESNext', '--outDir', 'dist/esm', '--declaration', 'false'],
  { stdio: 'inherit' }
);
