import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mgrs, utm } from '../index.js';
import { geodeticLatitude } from '../utm.js';

test('inverts UTM on the equator, the central meridian and both easting limits', () => {
  // PROJ inverse using EPSG:32631 and EPSG:32731.
  for (const [hemisphere, easting, northing, lat, lon] of [
    ['N', 500000, 0, 0, 3],
    ['S', 500000, 10000000, 0, 3],
    ['N', 500000, 9000000, 81.06088097499796, 3],
    ['S', 500000, 9000000, -9.046562463768952, 3],
    ['N', 100000, 5000000, 45.04040546099443, -2.0787339293159186],
    ['S', 900000, 5000000, -45.04040546099443, 8.078733929315902],
  ]) {
    const point = utm({ zone: 31, hemisphere, easting, northing });
    assert.ok(Math.abs(point.lat - lat) < 1e-10);
    assert.ok(Math.abs(point.lon - lon) < 1e-10);
  }
});

test('preserves polar limits and the centers of one-meter UPS cells touching each pole', () => {
  assert.equal(geodeticLatitude(Infinity), 90);
  assert.equal(geodeticLatitude(-Infinity), -90);

  // PROJ inverse at offsets of ±0.5 m from the false origin in EPSG:32661 and EPSG:32761.
  for (const [reference, lat, lon] of [
    ['ZAH0000000000', 89.99999363103514, 135],
    ['YZG9999999999', 89.99999363103514, -45],
    ['BAN0000000000', -89.99999363103514, 45],
    ['AZM9999999999', -89.99999363103514, -135],
  ]) {
    const point = mgrs(reference);
    assert.ok(Math.abs(point.lat - lat) < 1e-10, reference);
    assert.equal(point.lon, lon, reference);
  }
});
