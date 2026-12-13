// Browser code must parse on every phone the app supports: one unsupported regex feature in any module
// stops the whole app from loading, not just that feature.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []));

test('no regex lookbehind in browser code (Safari before 16.4 cannot parse it)', () => {
  const found = [...files('shared'), ...files('public/js'), ...files('artifact')]
    .flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((line, i) => [f, i + 1, line]))
    .filter(([, , line]) => /\(\?<[=!]/.test(line)).map(([f, n]) => `${f}:${n}`);
  assert.deepEqual(found, []);
});
