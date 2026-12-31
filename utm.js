import { WGS84 } from './geodesic.js';
import { assertFields, assertObject, finiteNumber } from './validation.js';

const { semiMajorAxisM, flattening } = WGS84;
const eccentricity = Math.sqrt(flattening * (2 - flattening));
const n = flattening / (2 - flattening);
const degrees = 180 / Math.PI;

// Sixth-order Krüger series, Karney (2011), equations 29 and 36, https://arxiv.org/abs/1002.1417
const scale = 0.9996 * semiMajorAxisM / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64 + n ** 6 / 256);
const beta = [
  n / 2 - 2 * n ** 2 / 3 + 37 * n ** 3 / 96 - n ** 4 / 360 - 81 * n ** 5 / 512 + 96199 * n ** 6 / 604800,
  n ** 2 / 48 + n ** 3 / 15 - 437 * n ** 4 / 1440 + 46 * n ** 5 / 105 - 1118711 * n ** 6 / 3870720,
  17 * n ** 3 / 480 - 37 * n ** 4 / 840 - 209 * n ** 5 / 4480 + 5569 * n ** 6 / 90720,
  4397 * n ** 4 / 161280 - 11 * n ** 5 / 504 - 830251 * n ** 6 / 7257600,
  4583 * n ** 5 / 161280 - 108847 * n ** 6 / 3991680,
  20648693 * n ** 6 / 638668800,
];

export function geodeticLatitude(psi) {
  // Invert isometric latitude (equation 3). The correction contracts by at least 99% per step.
  let phi = Math.atan(Math.sinh(psi));
  for (let i = 0; i < 10; i++) {
    const correction = eccentricity * Math.atanh(eccentricity * Math.sin(phi));
    const next = Math.atan(Math.sinh(psi + correction));
    if (Math.abs(next - phi) <= 2 * Number.EPSILON) return next * degrees;
    phi = next;
  }
  throw new Error('Inverse UTM latitude did not converge');
}

// Grid cell centers may extend beyond the latitude limits enforced for individual UTM points.
export function inverseUtm({ zone, hemisphere, easting, northing }) {
  const xi = (northing - (hemisphere === 'S' ? 10000000 : 0)) / scale;
  const eta = (easting - 500000) / scale;
  let x = xi;
  let y = eta;
  for (let i = 0; i < beta.length; i++) {
    const k = 2 * (i + 1);
    x -= beta[i] * Math.sin(k * xi) * Math.cosh(k * eta);
    y -= beta[i] * Math.cos(k * xi) * Math.sinh(k * eta);
  }
  const cosX = Math.cos(x);
  const sinhY = Math.sinh(y);
  const psi = Math.asinh(Math.sin(x) / Math.hypot(cosX, sinhY));
  let lon = 6 * zone - 183 + degrees * Math.atan2(sinhY, cosX);
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;
  return { lat: geodeticLatitude(psi), lon };
}

export function utm(point) {
  assertObject(point, 'utm');
  assertFields(point, 'utm', ['zone', 'hemisphere', 'easting', 'northing', 'datum']);
  const { zone, hemisphere, easting, northing, datum = 'WGS84' } = point;
  if (datum !== 'WGS84') throw new TypeError('utm.datum must be WGS84');
  if (hemisphere !== 'N' && hemisphere !== 'S') throw new TypeError('utm.hemisphere must be N or S');
  finiteNumber(zone, 'utm.zone');
  finiteNumber(easting, 'utm.easting');
  finiteNumber(northing, 'utm.northing');
  if (!Number.isInteger(zone) || zone < 1 || zone > 60) throw new RangeError('utm.zone must be an integer from 1 to 60');
  if (easting < 100000 || easting > 900000) throw new RangeError('utm.easting must be between 100000 and 900000');
  if (northing < 0 || northing > 10000000) throw new RangeError('utm.northing must be between 0 and 10000000');

  const result = inverseUtm({ zone, hemisphere, easting, northing });
  // Grid coordinates rounded to whole meters can project just beyond a latitude limit.
  const toleranceDeg = 1e-5;
  if (result.lat < -80 - toleranceDeg || result.lat > 84 + toleranceDeg) {
    throw new RangeError('Outside UTM latitude range');
  }
  result.lat = Math.max(-80, Math.min(84, result.lat));
  return result;
}
