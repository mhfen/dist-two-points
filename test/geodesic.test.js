import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inverseDistance } from '../geodesic.js';
import { assertWgs84Distance } from '../test-support/wgs84.js';

test('matches WGS84 reference distances in both directions', () => {
  assertWgs84Distance(inverseDistance);
});

test('takes the shorter polar route at exact antipodes', () => {
  const halfMeridian = 20003931.458625447;
  for (const lat of [0, 30, 90]) {
    const meters = inverseDistance({ lat, lon: 0 }, { lat: -lat, lon: 180 });
    assert.ok(Math.abs(meters - halfMeridian) <= 1e-6);
  }
});

test('resolves near-antipodal equatorial points beyond the equatorial cut', () => {
  const meters = inverseDistance({ lat: 0, lon: 0 }, { lat: 0, lon: 179.999999 });
  assert.ok(Math.abs(meters - 20003931.458625354) <= 1e-6);
});

test('avoids underflow at negligible latitudes and normalizes signed zero', () => {
  const a = { lat: 1e-200, lon: -0 };
  const b = { lat: 1e-200, lon: 1 };
  assert.ok(Math.abs(inverseDistance(a, b) - 111319.49079327358) <= 1e-6);
  assert.equal(inverseDistance(a, { lat: -0, lon: 0 }), 0);
});

test('uses the supplied axes for a sphere and a scaled ellipsoid', () => {
  const a = { lat: 45, lon: 0 };
  const b = { lat: -45, lon: 0 };
  const sphere = { semiMajorAxisM: 10, flattening: 0 };
  assert.ok(Math.abs(inverseDistance(a, b, sphere) - 5 * Math.PI) < 1e-12);
  const scaled = { semiMajorAxisM: 6378137 / 2, flattening: 1 / 298.257223563 };
  assert.equal(inverseDistance(a, b, scaled), inverseDistance(a, b) / 2);
});
