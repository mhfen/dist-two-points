import { createInverseProjection, geodeticLatitude as invertLatitude } from './transverse-mercator.js';
import { WGS84 } from './geodesic.js';
import { assertFields, assertObject, finiteNumber } from './validation.js';

const project = createInverseProjection(WGS84, 0.9996);
const eccentricity = Math.sqrt(WGS84.flattening * (2 - WGS84.flattening));

export function geodeticLatitude(psi) {
  return invertLatitude(psi, eccentricity);
}

// Grid cell centers may extend beyond the latitude limits enforced for individual UTM points.
export function inverseUtm({ zone, hemisphere, easting, northing }) {
  return project(easting - 500000, northing - (hemisphere === 'S' ? 10000000 : 0), 6 * zone - 183);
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
