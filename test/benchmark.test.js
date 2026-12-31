import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as api from '../index.js';
import { inverseDistance } from '../geodesic.js';
import { count, workloads } from '../benchmark/workloads.js';

test('all seeded benchmark inputs return finite results', () => {
  const cases = workloads(api, inverseDistance);
  for (let i = 0; i < count; i++) {
    for (const [name, run] of Object.entries(cases)) {
      assert.ok(Number.isFinite(run(i)), `${name} at input ${i}`);
    }
    assert.equal(cases.global(i), cases.solver(i));
    assert.equal(cases.global(i), cases.geojson(i));
    assert.ok(cases.local(i) < 1600);
    assert.ok(cases.antipodal(i) > 20000000);
  }
});

test('rejects unknown workload names before timing any workloads', () => {
  const result = spawnSync(process.execPath, ['benchmark/run.js', 'global', 'invalid'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown workload "invalid"/);
  assert.equal(result.stdout, '');
});
