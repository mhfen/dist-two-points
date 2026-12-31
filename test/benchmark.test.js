import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

function compare(t, index, solver, ...names) {
  const dir = mkdtempSync(join(tmpdir(), 'distance-baseline-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  writeFileSync(join(dir, 'index.js'), index);
  if (solver) writeFileSync(join(dir, 'geodesic.js'), solver);
  return spawnSync(process.execPath, ['benchmark/run.js', '--baseline', dir, ...names], { encoding: 'utf8' });
}

test('keeps current timings for missing legacy checkout features', (t) => {
  const result = compare(t, 'export default () => 42;', undefined, 'legacy', 'solver', 'global');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^legacy\s+\d+\s+\d+\s+[\d.]+x$/m);
  for (const name of ['solver', 'global']) {
    assert.match(result.stdout, new RegExp(`^${name}\\s+n/a\\s+\\d+\\s+n/a$`, 'm'));
  }
});

test('skips unavailable helpers mid-table and leaves an unrequested solver unloaded', (t) => {
  const result = compare(t, 'export const distance = () => 5, bng = null;', 'throw Error("unexpected");',
    'global', 'bng', 'local');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^bng\s+n\/a\s+\d+\s+n\/a$/m);
  assert.match(result.stdout, /^local\s+\d+\s+\d+\s+[\d.]+x$/m);
});

test('reports transitive import errors in a requested solver before timing', (t) => {
  const result = compare(t, 'export default () => 42;', "import './missing.js';", 'legacy', 'solver');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing\.js/);
  assert.equal(result.stdout, '');
});
