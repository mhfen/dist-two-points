import { inverseDistance, WGS84 } from './geodesic.js';
import { cartesianPoint, geographicPoint } from './points.js';
import { assertFields, assertObject, finiteNumber } from './validation.js';

export { mgrs } from './mgrs.js';
export { utm } from './utm.js';
export { parseAngle } from './angle.js';
export { latLon, lonLat } from './points.js';

// Spherical Earth radius implied by the original 1.1515 statute miles per nautical mile.
const EARTH_RADIUS_M = (60 * 1.1515 * 1609.344 * 180) / Math.PI;
const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * Great-circle distance between two coordinates. Uses the atan2 form,
 * which stays precise for both tiny and near-antipodal distances.
 *
 * @param {number} lat1 Latitude of the first point in degrees
 * @param {number} lon1 Longitude of the first point in degrees
 * @param {number} lat2 Latitude of the second point in degrees
 * @param {number} lon2 Longitude of the second point in degrees
 * @returns {number} Distance in meters, rounded to 2 decimals
 */
export default function distTwoPoints(lat1, lon1, lat2, lon2) {
  return Number((EARTH_RADIUS_M * centralAngle(lat1, lon1, lat2, lon2)).toFixed(2));
}

function centralAngle(lat1, lon1, lat2, lon2) {
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dLon = toRad(lon2 - lon1);

  const y = Math.hypot(
    Math.cos(p2) * Math.sin(dLon),
    Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon),
  );
  const x = Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dLon);

  return Math.atan2(y, x);
}

const metersPerUnit = { m: 1, km: 1000, ft: 0.3048, mi: 1609.344, nmi: 1852 };

function unitScale(unit, name) {
  if (typeof unit !== 'string' || !Object.hasOwn(metersPerUnit, unit)) {
    throw new TypeError(`Invalid ${name}`);
  }
  return metersPerUnit[unit];
}

const GRS80 = Object.freeze({ semiMajorAxisM: 6378137, flattening: 1 / 298.257222101 });

function resolveEllipsoid(value = 'WGS84') {
  if (value === 'WGS84') return WGS84;
  if (value === 'GRS80') return GRS80;
  const name = 'options.ellipsoid';
  assertObject(value, name);
  assertFields(value, name, ['semiMajorAxisM', 'flattening']);
  const semiMajorAxisM = finiteNumber(value.semiMajorAxisM, name + '.semiMajorAxisM');
  const flattening = finiteNumber(value.flattening, name + '.flattening');
  if (semiMajorAxisM <= 0) throw new RangeError(name + '.semiMajorAxisM must be positive');
  // Computing 1 - polarRadius / equatorialRadius can round just above the limit.
  if (flattening < 0 || flattening > 0.01 + Number.EPSILON / 2) {
    throw new RangeError(name + '.flattening must be between 0 and 0.01');
  }
  return { semiMajorAxisM, flattening: Math.min(flattening, 0.01) };
}

function ecef({ lat, lon, heightM = 0 }, { semiMajorAxisM, flattening }) {
  const latitude = toRad(lat);
  const longitude = toRad(lon);
  const sinLat = Math.sin(latitude);
  const eccentricitySquared = flattening * (2 - flattening);
  const normalRadius = semiMajorAxisM / Math.sqrt(1 - eccentricitySquared * sinLat ** 2);
  const radial = Math.abs(lat) === 90 ? 0 : (normalRadius + heightM) * Math.cos(latitude);
  return {
    x: radial * Math.cos(longitude),
    y: Math.abs(lon) === 180 ? 0 : radial * Math.sin(longitude),
    z: (normalRadius * (1 - eccentricitySquared) + heightM) * sinLat,
  };
}

function chordDistance(a, b, ellipsoid) {
  if (('heightM' in a) !== ('heightM' in b)) throw new TypeError('Provide heightM for both a and b or neither');
  // Preserve small vertical offsets before adding the ellipsoid radius.
  if (a.lat === b.lat && (Math.abs(a.lat) === 90 || a.lon === b.lon || Math.abs(a.lon - b.lon) === 360)) {
    return Math.abs((a.heightM ?? 0) - (b.heightM ?? 0));
  }
  return cartesianDistance(ecef(a, ellipsoid), ecef(b, ellipsoid));
}

function geographicDistance(a, b, options) {
  const { model = 'ellipsoid' } = options;
  if (model === 'ellipsoid' || model === 'chord') {
    assertFields(options, 'options', ['model', 'unit', 'ellipsoid']);
    const ellipsoid = resolveEllipsoid(options.ellipsoid);
    if (model === 'chord') return chordDistance(a, b, ellipsoid);
    if (ellipsoid.flattening === 0) return sphereDistance(a, b, ellipsoid.semiMajorAxisM);
    return inverseDistance(a, b, ellipsoid);
  }
  if (model !== 'sphere') throw new TypeError('Invalid options.model');
  assertFields(options, 'options', ['model', 'unit', 'radiusM']);
  const radius = finiteNumber(options.radiusM, 'options.radiusM');
  if (radius <= 0) throw new RangeError('options.radiusM must be positive');

  return sphereDistance(a, b, radius);
}

function sphereDistance(a, b, radius) {
  // Longitude is immaterial at a pole. Both ends of the longitude range coincide.
  if (Math.abs(a.lat) === 90 || Math.abs(b.lat) === 90) return radius * toRad(Math.abs(a.lat - b.lat));
  const delta = Math.abs(a.lon - b.lon);
  return radius * centralAngle(a.lat, 0, b.lat, Math.min(delta, 360 - delta));
}

function cartesianDistance(a, b, scale = 1) {
  if (('z' in a) !== ('z' in b)) throw new TypeError('a and b must have the same dimensions');

  function norm(divisor) {
    const dx = a.x / divisor - b.x / divisor;
    const dy = a.y / divisor - b.y / divisor;
    if (!('z' in a)) return Math.hypot(dx, dy);
    return Math.hypot(dx, dy, a.z / divisor - b.z / divisor);
  }

  const length = norm(1);
  // Opposite extremes can overflow before conversion to a larger unit.
  if (!Number.isFinite(length)) return finiteNumber(norm(4) * (4 * scale), 'distance');
  const result = length * scale;
  if (result === 0 && length > 0) throw new RangeError('distance underflow');
  return finiteNumber(result, 'distance');
}

export function distance(a, b, options = {}) {
  assertObject(options, 'options');
  const { unit = 'm' } = options;
  const scale = unitScale(unit, 'options.unit');
  if (options.model === 'cartesian') {
    assertFields(options, 'options', ['model', 'unit', 'inputUnit']);
    const { inputUnit = 'm' } = options;
    const ratio = unitScale(inputUnit, 'options.inputUnit') / scale;
    return cartesianDistance(cartesianPoint(a, 'a'), cartesianPoint(b, 'b'), ratio);
  }
  const meters = geographicDistance(geographicPoint(a, 'a'), geographicPoint(b, 'b'), options);
  return finiteNumber(meters / scale, 'distance');
}
