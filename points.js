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

export function geographicPoint(point, name) {
  assertObject(point, name);
  if ('type' in point) return geoJSONPoint(point, name);
  const longForm = 'latitude' in point || 'longitude' in point;
  const lat = longForm ? 'latitude' : 'lat';
  const lon = longForm ? 'longitude' : 'lng' in point ? 'lng' : 'lon';
  assertFields(point, name, [lat, lon, 'heightM']);
  const result = coordinates(point[lat], point[lon], `${name}.${lat}`, `${name}.${lon}`);
  if ('heightM' in point) result.heightM = finiteNumber(point.heightM, `${name}.heightM`);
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
  const factor = unit === 'degrees' ? 1 : 180 / Math.PI;
  const latName = `pair[${latIndex}]`;
  const lonName = `pair[${1 - latIndex}]`;
  const lat = finiteNumber(pair[latIndex], latName) * factor;
  const lon = finiteNumber(pair[1 - latIndex], lonName) * factor;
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
