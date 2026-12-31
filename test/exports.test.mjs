import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import * as ui from '../dist/index.js';

const require = createRequire(import.meta.url);

test('ESM and CommonJS expose the original layout and typography implementations', () => {
  const cjs = require('../dist/index.js');
  for (const name of ['motmot-layout', 'motmot-text']) {
    for (const [key, value] of Object.entries(require(name))) {
      assert.equal(ui[key], value, name + ' ESM ' + key);
      assert.equal(cjs[key], value, name + ' CJS ' + key);
    }
  }
});

test('metrics have a shared cache across public entry points', () => {
  const text = require('motmot-text');
  let calls = 0;
  const ctx = { font: '14px sans-serif', measureText: () => ({ width: ++calls }) };
  const original = text.metrics(ctx, 'Motmot');
  assert.equal(ui.metrics(ctx, 'Motmot'), original);
  ui.clearMetrics(ctx);
  assert.notEqual(text.metrics(ctx, 'Motmot'), original);
  assert.equal(calls, 2);
});
