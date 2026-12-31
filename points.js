import { assertFields, assertObject, finiteNumber } from './validation.js';

function coordinates(lat, lon, latName, lonName) {
  finiteNumber(lat, latName);
  finiteNumber(lon, lonName);
  if (Math.abs(lat) > 90) throw new RangeError(`${latName} must be between -90 and 90`);
  if (Math.abs(lon) > 180) throw new RangeError(`${lonName} must be between -180 and 180`);
  return { lat, lon };
}

function geoJSONPoint(point, name) {
  if (point.type === 'Feature') {
    assertFields(point, name, ['type', 'geometry', 'properties', 'id', 'bbox']);
    point = point.geometry;
    name += '.geometry';
    assertObject(point, name);
  }
  if (point.type !== 'Point') throw new TypeError(`${name}.type must be Point`);
  assertFields(point, name, ['type', 'coordinates', 'bbox']);
  const values = point.coordinates;
  const path = `${name}.coordinates`;
  if (!Array.isArray(values) || (values.length !== 2 && values.length !== 3)) {
    throw new TypeError(`${path} must contain two or three ordinates`);
  }
  const result = coordinates(values[1], values[0], `${path}[1]`, `${path}[0]`);
  if (values.length === 3) result.heightM = finiteNumber(values[2], `${path}[2]`);
  return result;
}

const shortFields = ['lat', 'lon', 'lng', 'heightM'];

export function geographicPoint(point, name) {
  assertObject(point, name);
  // Own coordinate fields take precedence over inherited format markers.
  const ownLon = Object.hasOwn(point, 'lon');
  const ownLng = Object.hasOwn(point, 'lng');
  const longForm = Object.hasOwn(point, 'latitude') || Object.hasOwn(point, 'longitude');
  const inherited = !ownLon && !ownLng && !longForm && !Object.hasOwn(point, 'lat');
  if (Object.hasOwn(point, 'type') || (inherited && 'type' in point)) return geoJSONPoint(point, name);
  let result;
  if (Object.hasOwn(point, 'cellSizeM')) {
    assertFields(point, name, ['lat', 'lon', 'cellSizeM', 'heightM', 'lng']);
    if (ownLng && point.lng !== undefined) throw new TypeError('Unexpected ' + name + '.lng');
    const size = finiteNumber(point.cellSizeM, name + '.cellSizeM');
    if (![1, 10, 100, 1000, 10000, 100000].includes(size)) throw new RangeError('Invalid ' + name + '.cellSizeM');
    result = coordinates(point.lat, point.lon, name + '.lat', name + '.lon');
  } else if (longForm || (inherited && ('latitude' in point || 'longitude' in point))) {
    assertFields(point, name, ['latitude', 'longitude', 'heightM']);
    result = coordinates(point.latitude, point.longitude, `${name}.latitude`, `${name}.longitude`);
  } else {
    assertFields(point, name, shortFields);
    const lon = ownLon || !ownLng ? point.lon : undefined;
    const lng = ownLng || !ownLon ? point.lng : undefined;
    if (lon !== undefined && lng !== undefined) throw new TypeError(`Conflicting ${name}.lon and ${name}.lng`);
    const key = lng === undefined ? 'lon' : 'lng';
    result = coordinates(point.lat, lng === undefined ? lon : lng, `${name}.lat`, `${name}.${key}`);
  }
  const height = point.heightM;
  if (height !== undefined) result.heightM = finiteNumber(height, `${name}.heightM`);
  return result;
}

function orderedPair(pair, options, latIndex) {
  if (!(Array.isArray(pair) || pair instanceof Float32Array || pair instanceof Float64Array) || pair.length !== 2) {
    throw new TypeError('pair must contain two angles in an array or floating-point typed array');
  }
  assertObject(options, 'options');
  assertFields(options, 'options', ['unit']);
  const { unit = 'degrees' } = options;
  if (unit !== 'degrees' && unit !== 'radians') throw new TypeError('Invalid options.unit');
  function degrees(value, limit, name) {
    finiteNumber(value, name);
    if (unit === 'degrees') return value;
    // Float32 rounds both radian limits slightly outward.
    if (pair instanceof Float32Array && Math.abs(value) === Math.fround(limit * Math.PI / 180)) {
      return Math.sign(value) * limit;
    }
    return value * (180 / Math.PI);
  }

  const latName = `pair[${latIndex}]`;
  const lonName = `pair[${1 - latIndex}]`;
  const lat = degrees(pair[latIndex], 90, latName);
  const lon = degrees(pair[1 - latIndex], 180, lonName);
  return coordinates(lat, lon, latName, lonName);
}

export function latLon(pair, options = {}) {
  return orderedPair(pair, options, 0);
}

export function lonLat(pair, options = {}) {
  return orderedPair(pair, options, 1);
}

export function cartesianPoint(point, name) {
  assertObject(point, name);
  assertFields(point, name, ['x', 'y', 'z']);
  const x = finiteNumber(point.x, `${name}.x`);
  const y = finiteNumber(point.y, `${name}.y`);
  if (!('z' in point)) return { x, y };
  return { x, y, z: finiteNumber(point.z, `${name}.z`) };
}
