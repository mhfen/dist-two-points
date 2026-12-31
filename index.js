import { ecef } from './ecef.js';
import { inverseDistance, WGS84 } from './geodesic.js';
import { cartesianPoint, geographicPoint } from './points.js';
import { assertFields, assertObject, finiteNumber } from './validation.js';

export { mgrs } from './mgrs.js';
export { utm } from './utm.js';
export { parseAngle } from './angle.js';
export { latLon, lonLat } from './points.js';
export { bng } from './bng.js';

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

function chordDistance(a, b, ellipsoid) {
  if (('heightM' in a) !== ('heightM' in b)) throw new TypeError('Provide heightM for both a and b or neither');
  // Preserve small vertical offsets before adding the ellipsoid radius.
  if (a.lat === b.lat && (Math.abs(a.lat) === 90 || a.lon === b.lon || Math.abs(a.lon - b.lon) === 360)) {
    return Math.abs((a.heightM ?? 0) - (b.heightM ?? 0));
  }
  return cartesianDistance(ecef(a, ellipsoid), ecef(b, ellipsoid));
}

const ellipsoidFields = ['model', 'unit', 'ellipsoid'];
const sphereFields = ['model', 'unit', 'radiusM'];

function resolveSurface(options, model, batch = false) {
  if (model === 'ellipsoid') {
    assertFields(options, 'options', batch ? [...ellipsoidFields, 'order'] : ellipsoidFields);
    return resolveEllipsoid(options.ellipsoid);
  }
  if (model !== 'sphere') throw new TypeError('Invalid options.model');
  assertFields(options, 'options', batch ? [...sphereFields, 'order'] : sphereFields);
  const radius = finiteNumber(options.radiusM, 'options.radiusM');
  if (radius <= 0) throw new RangeError('options.radiusM must be positive');
  return { semiMajorAxisM: radius, flattening: 0 };
}

function geographicDistance(a, b, options) {
  const { model = 'ellipsoid' } = options;
  if (model === 'chord') {
    assertFields(options, 'options', ellipsoidFields);
    return chordDistance(a, b, resolveEllipsoid(options.ellipsoid));
  }
  return surfaceDistance(a, b, resolveSurface(options, model));
}

function surfaceDistance(a, b, ellipsoid) {
  if (ellipsoid.flattening !== 0) return inverseDistance(a, b, ellipsoid);
  const radius = ellipsoid.semiMajorAxisM;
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

export function distance(a, b, options = undefined) {
  if (options === undefined) {
    return finiteNumber(inverseDistance(geographicPoint(a, 'a'), geographicPoint(b, 'b')), 'distance');
  }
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

export function distancesFrom(origin, targets, options) {
  assertObject(options, 'options');
  const { order, model = 'ellipsoid', unit = 'm' } = options;
  if (order !== 'latLon' && order !== 'lonLat') throw new TypeError('options.order must be latLon or lonLat');
  const scale = unitScale(unit, 'options.unit');
  const ellipsoid = resolveSurface(options, model, true);
  const a = geographicPoint(origin, 'origin');
  if (!(targets instanceof Float64Array || targets instanceof Float32Array)) {
    throw new TypeError('targets must be a Float64Array or Float32Array');
  }
  // Detached and out-of-bounds views also report zero length.
  Float64Array.prototype.values.call(targets);
  if (targets.length % 2 !== 0) throw new TypeError('targets must contain complete coordinate pairs');

  const latIndex = order === 'latLon' ? 0 : 1;
  const result = new Float64Array(targets.length / 2);
  const b = { lat: 0, lon: 0 };
  for (let i = 0; i < result.length; i++) {
    b.lat = targets[2 * i + latIndex];
    b.lon = targets[2 * i + 1 - latIndex];
    if (!(Math.abs(b.lat) <= 90)) throw new RangeError(`targets[${i}].lat must be between -90 and 90`);
    if (!(Math.abs(b.lon) <= 180)) throw new RangeError(`targets[${i}].lon must be between -180 and 180`);
    const value = surfaceDistance(a, b, ellipsoid) / scale;
    if (!Number.isFinite(value)) throw new RangeError(`Distance to targets[${i}] must be finite`);
    result[i] = value;
  }
  return result;
}
