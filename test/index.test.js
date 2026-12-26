import { test } from 'node:test';
import assert from 'node:assert/strict';
import distTwoPoints from '../index.js';

test('returns distance in meters', () => {
  assert.equal(distTwoPoints(37.4219752, -122.084076, 37.3348136, -122.0091032), 11739.07);
});

test('is symmetric', () => {
  assert.equal(
    distTwoPoints(37.3348136, -122.0091032, 37.4219752, -122.084076),
    distTwoPoints(37.4219752, -122.084076, 37.3348136, -122.0091032),
  );
});

test('returns 0 for identical points, never NaN', () => {
  assert.equal(distTwoPoints(-76.8649179339996, 131.78991552074496, -76.8649179339996, 131.78991552074496), 0);
  for (let lat = -90; lat <= 90; lat += 7.3) {
    for (let lon = -180; lon <= 180; lon += 11.7) {
      assert.equal(distTwoPoints(lat, lon, lat, lon), 0, `${lat},${lon}`);
    }
  }
});

test('is accurate at small distances', () => {
  // 1e-7 degrees of latitude is ~1.1cm
  assert.equal(distTwoPoints(37.4219752, -122.084076, 37.4219753, -122.084076), 0.01);
});

// Exact spherical distance for an arc of `deg` degrees.
const arc = (deg) => Number((60 * 1.1515 * 1609.344 * deg).toFixed(2));

test('handles antipodal points', () => {
  assert.equal(distTwoPoints(0, 0, 0, 180), arc(180));
  assert.equal(distTwoPoints(45, 30, -45, -150), arc(180));
});

test('is accurate near antipodal points', () => {
  assert.equal(distTwoPoints(0, 0, 0, 179.999999), arc(179.999999));
  // Shortest path runs over the north pole: (90 - 10) + (90 + 9.999999)
  assert.equal(distTwoPoints(10, 0, -9.999999, 180), arc(179.999999));
});

test('crosses the antimeridian the short way', () => {
  assert.equal(distTwoPoints(0, 179.5, 0, -179.5), distTwoPoints(0, 0, 0, 1));
});
