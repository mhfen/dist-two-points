import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from '../index.js';
import { assertWgs84Distance } from '../test-support/wgs84.js';

const a = { lat: 0, lon: 0 };
const b = { lat: 0, lon: 90 };
const sphere = { model: 'sphere', radiusM: 6371000 };

test('defaults to unrounded WGS84 meters', () => {
  assertWgs84Distance(distance);
  const tiny = distance(a, { lat: 0, lon: 1e-8 });
  assert.ok(Math.abs(tiny - 0.0011131949079327358) < 1e-15);
  assert.equal(distance(a, b), distance(a, b, { model: 'ellipsoid', unit: 'm' }));
});

test('uses a supplied radius and preserves equivalent spherical positions', () => {
  assert.ok(Math.abs(distance(a, b, sphere) - Math.PI * sphere.radiusM / 2) < 1e-8);
  for (const lat of [-90, 90]) {
    assert.equal(distance({ lat, lon: 15 }, { lat, lon: -47 }, sphere), 0);
  }
  assert.equal(distance({ lat: 12, lon: -180 }, { lat: 12, lon: 180 }, sphere), 0);
});

test('converts unrounded results for both models', () => {
  for (const options of [{}, sphere]) {
    const meters = distance(a, b, options);
    for (const [unit, scale] of [['km', 1000], ['ft', 0.3048], ['mi', 1609.344], ['nmi', 1852]]) {
      assert.equal(distance(a, b, { ...options, unit }), meters / scale);
    }
  }
});

test('identifies invalid endpoints and fields', () => {
  for (const value of [null, [], '0,0', undefined]) {
    assert.throws(() => distance(value, b), { name: 'TypeError', message: /^a / });
  }
  for (const [lat, lon, field] of [[-91, 0, 'lat'], [NaN, 0, 'lat'], [0, 181, 'lon'], [0, -Infinity, 'lon']]) {
    assert.throws(() => distance(a, { lat, lon }), { name: 'RangeError', message: new RegExp('b\\.' + field) });
  }
  for (const point of [{ lat: 1 }, { lat: 0, lon: '1' }, { ...a, extra: 1 }]) {
    assert.throws(() => distance(point, b), { name: 'TypeError', message: /a\.(lon|extra)/ });
  }
});

test('rejects invalid, conflicting and unknown options', () => {
  for (const options of [
    null, [], { unit: 'toString' }, { unit: null }, { units: 'm' }, { model: 'flat' },
    { model: 'sphere' }, { ...sphere, radiusM: '1' }, { radiusM: 12 }, { ...sphere, ellipsoid: 'WGS84' },
  ]) {
    assert.throws(() => distance(a, b, options), TypeError);
  }
  for (const radiusM of [0, -1, Infinity, NaN]) {
    assert.throws(() => distance(a, b, { ...sphere, radiusM }), RangeError);
  }
});

test('treats undefined optional model settings as omitted', () => {
  assert.equal(distance(a, b, { radiusM: undefined }), distance(a, b));
  assert.equal(distance(a, b, { model: 'ellipsoid', radiusM: undefined }), distance(a, b));
  assert.throws(() => distance(a, b, { model: 'sphere', radiusM: undefined }), TypeError);
  assert.throws(() => distance(a, b, { radius: undefined }), TypeError);
  assert.throws(() => distance({ ...a, radiusM: undefined }, b), TypeError);
});

test('allows forwarded undefined fields across Cartesian and surface options', () => {
  assert.equal(distance(a, b, { inputUnit: undefined }), distance(a, b));
  const origin = { x: 0, y: 0 };
  assert.equal(distance(origin, origin, { model: 'cartesian', radiusM: undefined }), 0);
});

test('ignores undefined ellipsoid settings on other models', () => {
  assert.equal(distance(a, b, { ...sphere, ellipsoid: undefined }), distance(a, b, sphere));
  const origin = { x: 0, y: 0 };
  assert.equal(distance(origin, origin, { model: 'cartesian', ellipsoid: undefined }), 0);
});
