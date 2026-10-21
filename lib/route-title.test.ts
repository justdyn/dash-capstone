import { test } from 'node:test';
import assert from 'node:assert';
import { routeTitle } from './route-title.ts';

test('routeTitle cases', () => {
  assert.strictEqual(routeTitle('/'), 'Dasbor');
  assert.strictEqual(routeTitle('/import'), 'Impor');
  assert.strictEqual(routeTitle('/mapping'), 'Pemetaan');
  assert.strictEqual(routeTitle('/export'), 'Ekspor');
  assert.strictEqual(routeTitle('/students/123456'), 'Mahasiswa · 123456');
  assert.strictEqual(routeTitle('/students'), 'Mahasiswa');
  assert.strictEqual(routeTitle('/students/'), 'Mahasiswa');
  assert.strictEqual(routeTitle('/unknown'), 'Dasbor');
});
