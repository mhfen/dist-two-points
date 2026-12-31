import assert from 'node:assert/strict';
import routes from './routes.js';

const equatorialDegreeM = (6378137 * Math.PI) / 180;
const cases = [
  ...routes,
  [41, -72, 41, -72, 0],
  [-23, -180, -23, 180, 0],
  [90, 0, 90, 126, 0],
  [-90, -110, -90, 65, 0],
  [0, 179.5, 0, -179.5, equatorialDegreeM],
  [0, 0, 0, 1e-8, equatorialDegreeM * 1e-8],
];

function assertMeters(a, b, expected, actual) {
  const error = Math.abs(actual - expected);
  const detail = `${JSON.stringify(a)} to ${JSON.stringify(b)}: expected ${expected} m, got ${actual} m, absolute error ${error} m`;
  assert.ok(Number.isFinite(actual) && actual >= 0, detail);
  if (expected === 0) assert.equal(actual, 0, detail);
  else assert.ok(error <= 1e-6, detail);
}

export function assertWgs84Distance(distance) {
  for (const [lat1, lon1, lat2, lon2, expected] of cases) {
    const a = { lat: lat1, lon: lon1 };
    const b = { lat: lat2, lon: lon2 };
    const forward = distance(a, b);
    const reverse = distance(b, a);
    assertMeters(a, b, expected, forward);
    assertMeters(b, a, expected, reverse);
    assertMeters(b, a, forward, reverse);
  }
}
