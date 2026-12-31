import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from '../index.js';

const chord = { model: 'chord' };
const origin = { lat: 0, lon: 0 };

test('measures equatorial chords and honors units and the selected ellipsoid', () => {
  assert.equal(distance(origin, { lat: 0, lon: 180 }, chord), 12756274);
  const quarter = distance(origin, { lat: 0, lon: 90 }, { ...chord, unit: 'km' });
  assert.ok(Math.abs(quarter - 6378.137 * Math.SQRT2) < 1e-10);
  const ellipsoid = { semiMajorAxisM: 100, flattening: 0.01 };
  const poles = distance({ lat: 90, lon: 45 }, { lat: -90, lon: 22 }, { ...chord, ellipsoid });
  assert.ok(Math.abs(poles - 198) < 1e-12);
});

test('measures vertical offsets at equivalent positions and preserves GeoJSON heights', () => {
  const point = { type: 'Point', coordinates: [-180, 32, -5] };
  const above = { lat: 32, lng: 180, heightM: 15 };
  assert.equal(distance(point, above, chord), 20);
  assert.equal(distance(point, above), 0);
  assert.equal(distance({ lat: 90, lon: 3 }, { lat: 90, lon: -124 }, chord), 0);
  assert.equal(distance({ ...origin, heightM: 0 }, { ...origin, heightM: 1e-10 }, chord), 1e-10);
});

test('matches PROJ ECEF distances for intercontinental and millimeter offsets', () => {
  // EPSG:4979 to EPSG:4978, then Euclidean distance in meters.
  const a = { lon: -122.4, lat: 37.8, heightM: -30 };
  const b = { lon: 151.2, lat: -33.8, heightM: 555 };
  const c = { lon: -122.40000001, lat: 37.80000001, heightM: -29.999 };
  assert.ok(Math.abs(distance(a, b, chord) - 10259412.038770895) < 1e-7);
  assert.ok(Math.abs(distance(a, c, chord) - 0.0017342309547276038) < 1e-8);
  assert.equal(distance(a, c, chord), distance(c, a, chord));
});

test('rejects incomplete or invalid heights and conflicting options', () => {
  const explicit = { ...origin, heightM: 0 };
  assert.throws(() => distance(explicit, origin, chord), /heightM/);
  assert.throws(() => distance(origin, explicit, chord), /heightM/);
  assert.throws(() => distance(explicit, { ...origin, heightM: Infinity }, chord), RangeError);
  assert.throws(() => distance(origin, origin, { ...chord, radiusM: 1 }), TypeError);
  assert.throws(() => distance(origin, origin, { ...chord, inputUnit: 'km' }), TypeError);
});
