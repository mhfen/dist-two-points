const decimal = /^(\d+(?:\.\d+)?|\.\d+)(?: ?°)?$/;
const ddm = /^(\d+) ?° ?(\d+(?:\.\d+)?) ?['′]$/;
const dms = /^(\d+) ?° ?(\d+) ?['′] ?(\d+(?:\.\d+)?) ?["″]$/;
const spaced = /^(\d+) (\d+(?:\.\d+)?)$/;
const spacedDms = /^(\d+) (\d+) (\d+(?:\.\d+)?)$/;

export function parseAngle(text, axis) {
  if (axis !== 'lat' && axis !== 'lon') throw new TypeError('axis must be lat or lon');
  if (typeof text !== 'string') throw new TypeError('text must be a string');

  let value = text.trim().replace(/\s+/g, ' ');
  const sign = /^[+-]/.exec(value)?.[0];
  const hemisphere = /[NSEW]$/i.exec(value)?.[0].toUpperCase();
  if (sign && hemisphere) throw new TypeError('Use either a sign or a hemisphere');
  if (hemisphere) {
    const allowed = axis === 'lat' ? 'NS' : 'EW';
    if (!allowed.includes(hemisphere)) throw new TypeError('Invalid hemisphere for ' + axis);
    value = value.slice(0, -1).trimEnd();
  }
  if (sign) value = value.slice(1);

  const match = decimal.exec(value) || ddm.exec(value) || dms.exec(value) || spaced.exec(value) || spacedDms.exec(value);
  if (!match) throw new TypeError('Invalid angle format');
  const degrees = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  if (minutes >= 60 || seconds >= 60) throw new RangeError('Minutes and seconds must be below 60');
  const limit = axis === 'lat' ? 90 : 180;
  if (degrees > limit || (degrees === limit && (minutes || seconds))) {
    throw new RangeError(axis + ' exceeds ' + limit + ' degrees');
  }

  const magnitude = degrees + (minutes + seconds / 60) / 60;
  return sign === '-' || hemisphere === 'S' || hemisphere === 'W' ? -magnitude : magnitude;
}
