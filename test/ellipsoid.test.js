import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from '../index.js';

const a = { lat: 40, lon: -73 };
const b = { lat: -34, lon: 151 };

// Independent fixtures from pyproj.Geod(a=semiMajorAxisM, f=flattening).inv(lon1, lat1, lon2, lat2)[2].
test('matches each preset to its reference distance and custom parameters', () => {
  for (const [name, inverseFlattening, expected] of [
    ['WGS84', 298.257223563, 16091294.760826917],
    ['GRS80', 298.257222101, 16091294.76073795],
  ]) {
    const ellipsoid = { semiMajorAxisM: 6378137, flattening: 1 / inverseFlattening };
    const actual = distance(a, b, { model: 'ellipsoid', ellipsoid: name });
    assert.ok(Math.abs(actual - expected) <= 1e-6);
    assert.equal(actual, distance(a, b, { ellipsoid }));
  }
});

test('matches Mars and near-antipodal references at the upper flattening limit', () => {
  const mars = { semiMajorAxisM: 3396190, flattening: 1 - 3376200 / 3396190 };
  assert.ok(Math.abs(distance(a, b, { ellipsoid: mars }) - 8560906.99756008) <= 1e-6);
  const ellipsoid = { semiMajorAxisM: 6378137, flattening: 0.01 };
  const meters = distance({ lat: 10, lon: 0 }, { lat: -10.01, lon: 179.99 }, { ellipsoid });
  assert.ok(Math.abs(meters - 19936351.55632467) <= 1e-6);
});

test('accepts roundoff when computing the upper flattening limit from radii', () => {
  const fromRadii = { semiMajorAxisM: 100, flattening: 1 - 99 / 100 };
  const limit = { semiMajorAxisM: 100, flattening: 0.01 };
  assert.equal(distance(a, b, { ellipsoid: fromRadii }), distance(a, b, { ellipsoid: limit }));
});

test('zero flattening uses the supplied radius as a sphere', () => {
  const ellipsoid = { semiMajorAxisM: 1234, flattening: 0 };
  assert.equal(distance(a, b, { ellipsoid }), distance(a, b, { model: 'sphere', radiusM: 1234 }));
});

test('rejects unknown presets, invalid parameters and conflicting models', () => {
  const valid = { semiMajorAxisM: 6378137, flattening: 0.005 };
  for (const ellipsoid of ['unknown', null, {}, { ...valid, extra: 1 }, { ...valid, flattening: '0' }]) {
    assert.throws(() => distance(a, b, { ellipsoid }), TypeError);
  }
  for (const flattening of [-Number.EPSILON, 0.01 + Number.EPSILON, Infinity, NaN]) {
    assert.throws(() => distance(a, b, { ellipsoid: { ...valid, flattening } }), RangeError);
  }
  for (const semiMajorAxisM of [-1, 0, Infinity, NaN]) {
    assert.throws(() => distance(a, b, { ellipsoid: { ...valid, semiMajorAxisM } }), RangeError);
  }
  const point = { x: 0, y: 0 };
  assert.throws(() => distance(point, point, { model: 'cartesian', ellipsoid: valid }), TypeError);
});
