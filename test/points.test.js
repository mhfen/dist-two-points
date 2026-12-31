import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, latLon, lonLat } from '../index.js';
import { geographicPoint } from '../points.js';

const a = { lat: 40, lon: -73 };
const b = { lat: 42, lon: -71 };
const geometry = Object.freeze({ type: 'Point', coordinates: Object.freeze([-71, 42, 12]) });
const feature = Object.freeze({ type: 'Feature', properties: { name: 'B' }, id: 1, geometry });

test('accepts mixed coordinate formats without guessing order or mutating inputs', () => {
  const expected = distance(a, b);
  for (const start of [Object.freeze({ lat: 40, lng: -73 }), latLon(Object.freeze([40, -73])), lonLat([-73, 40])]) {
    for (const end of [geometry, feature, { latitude: 42, longitude: -71 }]) {
      assert.equal(distance(start, end), expected);
    }
  }
  assert.notEqual(distance(lonLat([40, -73]), b), expected);
});

test('preserves ellipsoidal height but ignores it for surface distance', () => {
  assert.deepEqual(geographicPoint(feature, 'a'), { ...b, heightM: 12 });
  const below = { ...b, heightM: -30 };
  assert.deepEqual(geographicPoint(below, 'b'), below);
  assert.equal(distance(feature, below), 0);
  assert.equal(distance(feature, below, { model: 'sphere', radiusM: 10 }), 0);
});

test('converts explicit radians for pairs only', () => {
  assert.deepEqual(latLon(new Float32Array([40, -73])), a);
  const options = { unit: 'radians' };
  assert.deepEqual(lonLat(new Float64Array([Math.PI, -Math.PI / 2]), options), { lat: -90, lon: 180 });
  assert.deepEqual(latLon([Math.PI / 4, 0], options), { lat: 45, lon: 0 });
  assert.equal(distance({ type: 'Point', coordinates: [Math.PI, 0] }, { lat: 0, lon: Math.PI }), 0);
});

test('rejects ambiguous coordinates and invalid GeoJSON', () => {
  for (const point of [
    [40, -73], new Float64Array([40, -73]), { ...a, lng: -73 }, { ...a, latitude: 40 },
    { ...feature, geometry: null }, { ...feature, geometry: { type: 'LineString', coordinates: [] } },
    { ...geometry, coordinates: [1, 2, 3, 4] }, { ...geometry, coordinates: [1] }, { ...geometry, lat: 42 },
  ]) assert.throws(() => distance(point, b), TypeError);
  assert.throws(() => distance(a, { ...geometry, coordinates: [0, 91] }), /b\.coordinates\[1\]/);
  assert.throws(() => distance(a, { ...geometry, coordinates: [0, 0, NaN] }), RangeError);
  assert.throws(() => distance({ ...a, heightM: '0' }, b), TypeError);
});

test('validates pair shape, units and ranges before returning a point', () => {
  for (const pair of [[0], [0, 1, 2], ['1', 0], new Int32Array(2), null]) {
    assert.throws(() => latLon(pair), TypeError);
  }
  assert.throws(() => lonLat([0, 0], { unit: 'm' }), TypeError);
  assert.throws(() => latLon([0, 0], { radians: true }), TypeError);
  assert.throws(() => lonLat([0, 2], { unit: 'radians' }), RangeError);
  assert.throws(() => latLon([0, 181]), RangeError);
});

test('accepts only the rounded Float32 radian boundaries for both orders', () => {
  const options = { unit: 'radians' };
  for (const sign of [-1, 1]) {
    for (const helper of [latLon, lonLat]) {
      const pair = new Float32Array([sign * Math.PI / 2, sign * Math.PI]);
      if (helper === lonLat) pair.reverse();
      assert.deepEqual(helper(pair, options), { lat: sign * 90, lon: sign * 180 });
      assert.throws(() => helper(new Float64Array(pair), options), RangeError);
      assert.throws(() => helper([...pair], options), RangeError);
      for (const index of [0, 1]) {
        const outside = pair.slice();
        new Uint32Array(outside.buffer)[index]++;
        assert.throws(() => helper(outside, options), RangeError);
      }
    }
  }
});

test('treats undefined height and unused longitude aliases as omitted', () => {
  assert.deepEqual(geographicPoint({ ...a, lng: undefined, heightM: undefined }, 'a'), a);
  assert.deepEqual(geographicPoint({ lat: 40, lng: -73, lon: undefined }, 'a'), a);
  assert.throws(() => distance({ ...a, lng: null }, b), TypeError);
  assert.throws(() => distance({ ...a, unknown: undefined }, b), TypeError);
});

test('uses own coordinates before inherited aliases and supports getter-only points', () => {
  class Point {
    lat = 40;
    lon = -73;
    get type() { throw new Error('unexpected type'); }
    get lng() { throw new Error('unexpected lng'); }
    get latitude() { throw new Error('unexpected latitude'); }
    get longitude() { throw new Error('unexpected longitude'); }
  }
  class GetterPoint {
    get lat() { return 40; }
    get lng() { return -73; }
  }
  assert.equal(distance(new Point(), new GetterPoint()), 0);
  for (const prototype of [{ lon: -73 }, { lng: -73 }]) {
    const mixed = Object.assign(Object.create(prototype), { lat: 40 });
    assert.equal(distance(mixed, a), 0);
  }
});

test('validates plain points alongside other formats with or without options', () => {
  const hidden = Object.defineProperty({ ...a }, 'extra', { value: undefined });
  const symbol = { ...a, [Symbol('extra')]: 1 };
  for (const options of [undefined, { model: 'ellipsoid' }]) {
    assert.equal(distance(a, feature, options), distance(a, b));
    for (const point of [hidden, symbol, { ...a, longitude: -73 }, { ...a, lng: -73 }]) {
      assert.throws(() => distance(feature, point, options), TypeError);
    }
    assert.throws(() => distance(feature, { ...a, heightM: NaN }, options), /b\.heightM/);
  }
});

test('reads inherited heights once and ignores inherited format markers on own points', () => {
  let reads = 0;
  const point = Object.assign(Object.create({
    get heightM() { return ++reads; },
    get lng() { throw new Error('unexpected lng'); },
    get type() { throw new Error('unexpected type'); },
  }), a);
  assert.equal(distance(point, { ...a, heightM: 10 }, { model: 'chord' }), 9);
  assert.equal(reads, 1);
});
