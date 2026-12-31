import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from '../index.js';

const origin = { x: 0, y: 0 };
const point = { x: 3, y: 4 };
const options = { model: 'cartesian' };

test('measures 2D and 3D Euclidean distances in a shared frame', () => {
  assert.equal(distance(origin, point, options), 5);
  assert.equal(distance({ x: -3, y: -4, z: -2 }, { ...origin, z: 10 }, options), 13);
  assert.equal(distance({ ...point, z: 5 }, { ...point, z: -2 }, options), 7);
  assert.equal(distance(point, point, options), 0);
});

test('converts from each supported input unit', () => {
  for (const [inputUnit, factor] of [['m', 1], ['km', 1000], ['ft', 0.3048], ['mi', 1609.344], ['nmi', 1852]]) {
    assert.equal(distance(origin, point, { ...options, inputUnit }), 5 * factor);
    assert.equal(distance(origin, point, { ...options, inputUnit, unit: inputUnit }), 5);
  }
  assert.equal(distance(origin, point, { ...options, unit: 'km' }), 0.005);
});

test('handles large components and rejects unrepresentable distances', () => {
  const large = distance(origin, { x: 3e200, y: 4e200 }, options);
  assert.ok(Math.abs(large / 5e200 - 1) <= Number.EPSILON);
  const a = { x: -1e308, y: 0 };
  const b = { x: 1e308, y: 0 };
  assert.equal(distance(a, b, { ...options, unit: 'km' }), 2e305);
  assert.throws(() => distance(a, b, options), RangeError);
  assert.throws(() => distance(origin, { x: Number.MIN_VALUE, y: 0 }, { ...options, unit: 'km' }), RangeError);
});

test('requires matching finite Cartesian coordinates and explicit mode', () => {
  assert.throws(() => distance(origin, point), TypeError);
  for (const b of [{ ...point, z: 0 }, { ...point, z: undefined }, { lat: 0, lon: 0 }, { x: '0', y: 0 }]) {
    assert.throws(() => distance(origin, b, options), TypeError);
    assert.throws(() => distance(b, origin, options), TypeError);
  }
  for (const b of [{ ...point, x: NaN }, { ...point, y: Infinity }, { ...point, z: -Infinity }]) {
    assert.throws(() => distance(origin, b, options), RangeError);
  }
  for (const extra of [{ inputUnit: 'yd' }, { radiusM: 1 }, { ellipsoid: 'WGS84' }]) {
    assert.throws(() => distance(origin, point, { ...options, ...extra }), TypeError);
  }
});
