import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('packed module supports both legacy and unrounded calls', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'dist-two-points-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const archive = execFileSync('npm', ['pack', '--silent', '--pack-destination', cwd], { encoding: 'utf8' }).trim();
  execFileSync('tar', ['-xzf', archive], { cwd });
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import distTwoPoints, { distance, distancesFrom, mgrs, parseAngle, utm } from 'dist-two-points';
    const result = distancesFrom({ lat: 0, lon: 0 }, new Float64Array([0, 1]), { order: 'latLon' });
    assert.deepEqual(result, new Float64Array([distance({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })]));
    assert.equal(mgrs('15SWC8081751205').cellSizeM, 1);
    assert.deepEqual(utm({ zone: 31, hemisphere: 'N', easting: 500000, northing: 0 }), { lat: 0, lon: 3 });
    assert.equal(parseAngle('73° 30′ W', 'lon'), -73.5);
    assert.equal(distTwoPoints(37.4219752, -122.084076, 37.3348136, -122.0091032), 11739.07);
    assert.equal(distance({ lat: 0, lon: 0 }, { lat: 0, lon: 180 }, { model: 'chord' }), 12756274);
    const { bng } = await import('dist-two-points');
    assert.deepEqual(bng('TG 514 131'), bng({ easting: 651450, northing: 313150 }));
    assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }, { model: 'cartesian' }), 5);
    assert.ok(Math.abs(distance({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) - 111319.490793) < 1e-6);
  `], { cwd: join(cwd, 'package') });
});
