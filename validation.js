export function assertObject(value, name) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

const optionalModelKeys = ['radiusM', 'inputUnit', 'ellipsoid'];

export function assertFields(value, name, allowed) {
  for (const key of Reflect.ownKeys(value)) {
    if (allowed.includes(key)) continue;
    if (allowed.includes('model') && optionalModelKeys.includes(key) && value[key] === undefined) continue;
    throw new TypeError(`Unexpected ${name}.${String(key)}`);
  }
}

export function finiteNumber(value, name) {
  if (typeof value !== 'number') throw new TypeError(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
  return value;
}
