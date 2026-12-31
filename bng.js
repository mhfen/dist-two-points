import { ecef } from './ecef.js';
import { WGS84 } from './geodesic.js';
import { createInverseProjection } from './transverse-mercator.js';
import { assertFields, assertObject, finiteNumber } from './validation.js';

const letters = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
const airy = { semiMajorAxisM: 6377563.396, flattening: 1 / 299.3249646 };
const project = createInverseProjection(airy, 0.9996012717);
// EPSG:27700. Scaled equator-to-origin arc from PROJ at 49°N on the 2°W meridian.
const originArc = 5427063.81482874;

function cellCenter(reference) {
  const match = /^([A-HJ-Z])([A-HJ-Z])(?:\s*(\d{1,10})(?:\s+(\d{1,5}))?)?$/i.exec(reference.trim());
  if (!match) throw new TypeError('Invalid British National Grid reference');
  const [, first, second, east = '', north] = match;
  const digits = east + (north ?? '');
  if (digits.length % 2 || (north && east.length !== north.length)) {
    throw new TypeError('BNG easting and northing must have equal precision');
  }

  // Each letter selects a square in a 5×5 block, starting in the northwest.
  const block = letters.indexOf(first.toUpperCase());
  const square = letters.indexOf(second.toUpperCase());
  const column = (block % 5 - 2) * 5 + square % 5;
  const row = (3 - Math.floor(block / 5)) * 5 + 4 - Math.floor(square / 5);
  const precision = digits.length / 2;
  const size = 10 ** (5 - precision);
  return {
    easting: column * 100000 + (Number(digits.slice(0, precision)) + 0.5) * size,
    northing: row * 100000 + (Number(digits.slice(precision)) + 0.5) * size,
  };
}

const arcsecond = Math.PI / (180 * 3600);
const rx = 0.15 * arcsecond;
const ry = 0.247 * arcsecond;
const rz = 0.842 * arcsecond;
const scale = 1 - 20.489e-6;
const e2 = WGS84.flattening * (2 - WGS84.flattening);

function toWgs84(point) {
  // EPSG:1314 position-vector transform, with zero OSGB36 ellipsoidal height.
  const { x, y, z } = ecef(point, airy);
  const X = 446.448 + scale * (x - rz * y + ry * z);
  const Y = -125.157 + scale * (rz * x + y - rx * z);
  const Z = 542.06 + scale * (-ry * x + rx * y + z);
  const horizontal = Math.hypot(X, Y);
  let lat = Math.atan2(Z, horizontal * (1 - e2));
  for (let i = 0; i < 10; i++) {
    const sin = Math.sin(lat);
    const radius = WGS84.semiMajorAxisM / Math.sqrt(1 - e2 * sin ** 2);
    const next = Math.atan2(Z + e2 * radius * sin, horizontal);
    if (Math.abs(next - lat) <= 2 * Number.EPSILON) {
      return { lat: next * 180 / Math.PI, lon: Math.atan2(Y, X) * 180 / Math.PI };
    }
    lat = next;
  }
  throw new Error('BNG latitude did not converge');
}

export function bng(reference) {
  const point = typeof reference === 'string' ? cellCenter(reference) : reference;
  assertObject(point, 'bng');
  assertFields(point, 'bng', ['easting', 'northing', 'datum']);
  const { easting, northing, datum = 'OSGB36' } = point;
  if (datum !== 'OSGB36') throw new TypeError('bng.datum must be OSGB36');
  finiteNumber(easting, 'bng.easting');
  finiteNumber(northing, 'bng.northing');
  if (easting < 0 || easting >= 700000) throw new RangeError('bng.easting outside [0, 700000)');
  if (northing < 0 || northing >= 1300000) throw new RangeError('bng.northing outside [0, 1300000)');
  return toWgs84(project(easting - 400000, northing + 100000 + originArc, -2));
}
