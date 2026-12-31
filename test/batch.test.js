import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, distancesFrom } from '../index.js';
import { assertWgs84Distance } from '../test-support/wgs84.js';

const origin = { lat: 0, lon: 0 };
const options = { order: 'latLon' };

test('matches WGS84 reference routes with longitude first', () => {
  assertWgs84Distance((a, b) => distancesFrom(a, new Float64Array([b.lon, b.lat]), { order: 'lonLat' })[0]);
});

test('matches scalar surface calls in input order without changing the origin or the view', () => {
  const point = Object.freeze({ type: 'Point', coordinates: Object.freeze([179.99, 12, 5]) });
  const pairs = [[12, 179.99], [12, -179.999], [-12, -0.01], [-12.000001, -0.01], [90, -180], [-90, 180]];
  for (const ArrayType of [Float32Array, Float64Array]) {
    const buffer = new ArrayType([999, ...pairs.flat(), 999]);
    const original = buffer.slice();
    const targets = buffer.subarray(1, -1);
    for (const surface of [
      {}, { ellipsoid: 'GRS80', unit: 'km' },
      { ellipsoid: { semiMajorAxisM: 20, flattening: 0.01 }, unit: 'ft' },
      { ellipsoid: { semiMajorAxisM: 20, flattening: 0 }, unit: 'mi' },
      { model: 'sphere', radiusM: 6371000, unit: 'nmi' },
    ]) {
      const expected = Float64Array.from(pairs, (_, i) =>
        distance(point, { lat: targets[2 * i], lon: targets[2 * i + 1] }, surface));
      const actual = distancesFrom(point, targets, { ...surface, ...options });
      assert.deepEqual(actual, expected);
      assert.notEqual(actual.buffer, targets.buffer);
      assert.deepEqual(buffer, original);
    }
  }
});

test('reads shared coordinates and custom model parameters once per batch', () => {
  let latReads = 0;
  let axisReads = 0;
  const a = { get latitude() { latReads++; return 0; }, longitude: 0 };
  const ellipsoid = { get semiMajorAxisM() { axisReads++; return 1; }, flattening: 0 };
  const results = distancesFrom(a, new Float64Array([0, 0, 0, 90, 0, 180]), { ...options, ellipsoid });
  assert.deepEqual(results, new Float64Array([0, Math.PI / 2, Math.PI]));
  assert.equal(latReads, 1);
  assert.equal(axisReads, 1);
});

test('rejects malformed targets and validates options and origin even for empty buffers', () => {
  const empty = new Float64Array();
  assert.deepEqual(distancesFrom(origin, empty, options), new Float64Array());
  const detached = new Float32Array(2);
  structuredClone(detached.buffer, { transfer: [detached.buffer] });
  for (const value of [null, [1, 2], new Int32Array(2), new DataView(empty.buffer), new Float64Array(3), detached]) {
    assert.throws(() => distancesFrom(origin, value, options), TypeError);
  }
  for (const invalid of [
    null, undefined, {}, { order: 'xy' }, { ...options, unit: 'yd' }, { ...options, units: 'km' },
    { ...options, model: 'cartesian' }, { ...options, model: 'chord' }, { ...options, radiusM: 1 },
    { ...options, model: 'sphere' }, { ...options, model: 'sphere', radiusM: 1, ellipsoid: 'WGS84' },
  ]) {
    assert.throws(() => distancesFrom(origin, empty, invalid), TypeError);
  }
  assert.throws(() => distancesFrom({ lat: 91, lon: 0 }, empty, options), /origin.lat/);
  assert.throws(() => distancesFrom(origin, empty, { ...options, model: 'sphere', radiusM: 0 }), RangeError);
});

test('reports the failing pair index and axis or output overflow', () => {
  for (const [lon, lat, axis] of [[0, -91, 'lat'], [181, 0, 'lon'], [NaN, 0, 'lon'], [0, Infinity, 'lat']]) {
    const targets = new Float64Array([0, 0, lon, lat, 1, 2]);
    assert.throws(() => distancesFrom(origin, targets, { order: 'lonLat' }), {
      name: 'RangeError', message: new RegExp('targets\\[1\\]\\.' + axis),
    });
  }
  const huge = { ...options, model: 'sphere', radiusM: Number.MAX_VALUE };
  assert.throws(() => distancesFrom(origin, new Float64Array([0, 0, 0, 180]), huge), /targets\[1\]/);
});
