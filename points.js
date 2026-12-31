import { assertFields, assertObject, finiteNumber } from './validation.js';

export function geographicPoint(point, name) {
  assertObject(point, name);
  assertFields(point, name, ['lat', 'lon']);
  const lat = finiteNumber(point.lat, `${name}.lat`);
  const lon = finiteNumber(point.lon, `${name}.lon`);
  if (Math.abs(lat) > 90) throw new RangeError(`${name}.lat must be between -90 and 90`);
  if (Math.abs(lon) > 180) throw new RangeError(`${name}.lon must be between -180 and 180`);
  return { lat, lon };
}

export function cartesianPoint(point, name) {
  assertObject(point, name);
  assertFields(point, name, ['x', 'y', 'z']);
  const x = finiteNumber(point.x, `${name}.x`);
  const y = finiteNumber(point.y, `${name}.y`);
  if (!('z' in point)) return { x, y };
  return { x, y, z: finiteNumber(point.z, `${name}.z`) };
}
