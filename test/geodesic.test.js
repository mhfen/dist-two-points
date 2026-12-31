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

test('matches short routes and both sides of the azimuth initialization cutoff', () => {
  // PROJ Geod.inv with a = 6378137 m and the indicated flattening.
  const axis = 6378137;
  for (const [lat1, lat2, lon, flattening, expected] of [
    [40.7128, 40.7129345, 0.00004, 1 / 298.257223563, 15.313668124133104],
    [40.7128, 40.7128, 1e-8, 0.01, 0.0008473839122488555],
    [10, -10.001, 171.40563306303764, 0.01, 19092091.605419006],
    [10, -10.001, 171.40563308303766, 0.01, 19092091.607612107],
    [10, -10.001, 179.99999, 0.01, 19937337.46249697],
  ]) {
    const a = { lat: lat1, lon: 0 };
    const b = { lat: lat2, lon };
    const ellipsoid = { semiMajorAxisM: axis, flattening };
    for (const actual of [inverseDistance(a, b, ellipsoid), inverseDistance(b, a, ellipsoid)]) {
      assert.ok(Math.abs(actual - expected) <= 1e-6, `${actual} m vs ${expected} m at ${lon}°`);
    }
  }
});
