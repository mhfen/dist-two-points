import { WGS84 } from './geodesic.js';
import { geodeticLatitude, inverseUtm } from './utm.js';

// NGA Universal Grids, NGA.STND.0037, MGRS 100 km square lettering.
const bands = 'CDEFGHJKLMNPQRSTUVWX';
const columns = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'];
const rows = 'ABCDEFGHJKLMNPQRSTUV';
const polarColumns = { A: 'JKLPQRSTUXYZ', B: 'ABCFGHJKLPQR', Y: 'RSTUXYZ', Z: 'ABCFGHJ' };
const tile = 100000;
const rowCycle = rows.length * tile;
const northingLimit = 10000000;
// Allow rounded grid coordinates one projected meter beyond the boundary.
const padding = 1;

function longitudeLimits(zone, band) {
  const west = 6 * zone - 186;
  if (band === 'V' && zone === 31) return [0, 3];
  if (band === 'V' && zone === 32) return [3, 12];
  if (band !== 'X' || zone < 31 || zone > 37) return [west, west + 6];
  if (zone % 2 === 0) throw new RangeError('Invalid MGRS zone in Svalbard');
  return [Math.max(0, west - 3), Math.min(42, west + 9)];
}

function utmCell(zone, band, column, row, dx, dy, size) {
  const index = bands.indexOf(band);
  if (zone < 1 || zone > 60 || index < 0) throw new RangeError('Invalid MGRS grid zone');
  const x = columns[(zone - 1) % 3].indexOf(column);
  const y = rows.indexOf(row);
  if (x < 0 || y < 0) throw new RangeError('Invalid MGRS square');
  const south = 8 * index - 80;
  const north = band === 'X' ? 84 : south + 8;
  const [west, east] = longitudeLimits(zone, band);
  const hemisphere = south < 0 ? 'S' : 'N';
  const project = (easting, northing) => inverseUtm({ zone, hemisphere, easting, northing });
  const left = (x + 1) * tile + dx;
  const first = (y + (zone % 2 ? 0 : 15)) % rows.length * tile + dy;

  // Estimate the 2,000 km cycle nearest the band midpoint. Only projected coordinates decide validity.
  const midpoint = (south + north) / 2 * 111000 + (hemisphere === 'S' ? northingLimit : 0);
  const preferred = first + Math.round((midpoint - first - size / 2) / rowCycle) * rowCycle;
  const centerEasting = left + size / 2;
  for (let offset = 0; offset < northingLimit; offset += rowCycle) {
    const bottom = (preferred + offset + northingLimit) % northingLimit;
    let center;
    if (offset === 0) {
      center = project(centerEasting, bottom + size / 2);
      if (center.lat > south && center.lat < north && center.lon > west && center.lon < east) return center;
    }

    // A cell can straddle the band or zone even when its center lies outside.
    const corners = [left - padding, left + size + padding].flatMap((e) => [
      project(e, bottom - padding),
      project(e, bottom + size + padding),
    ]);
    if (corners.every((p) => p.lat <= south) || corners.every((p) => p.lat >= north)) continue;
    const lons = corners.map((p) => p.lon + 360 * Math.round((west - p.lon) / 360));
    if (Math.max(...lons) <= west || Math.min(...lons) >= east) continue;
    return center ?? project(centerEasting, bottom + size / 2);
  }
  throw new RangeError('MGRS cell outside grid zone');
}

const e = Math.sqrt(WGS84.flattening * (2 - WGS84.flattening));
// Polar stereographic variant A (EPSG 9810), with UPS scale at the pole.
const polarScale = 2 * WGS84.semiMajorAxisM * 0.994 /
  Math.sqrt((1 + e) ** (1 + e) * (1 - e) ** (1 - e));

function polarCell(band, column, row, dx, dy, size) {
  const north = band === 'Y' || band === 'Z';
  const letters = polarColumns[band];
  if (!letters) throw new RangeError('Invalid MGRS polar band');
  const x = letters.indexOf(column);
  const y = (north ? 'ABCDEFGHJKLMNP' : 'ABCDEFGHJKLMNPQRSTUVWXYZ').indexOf(row);
  if (x < 0 || y < 0) throw new RangeError('Invalid MGRS polar square');
  const west = band === 'A' || band === 'Y';
  const eastM = (x - (west ? letters.length : 0)) * tile + dx + size / 2;
  const northM = (y - (north ? 7 : 12)) * tile + dy + size / 2;
  const latitude = (r) => geodeticLatitude(Math.log(polarScale / r));
  const nearest = Math.hypot(Math.abs(eastM) - size / 2, Math.abs(northM) - size / 2);
  if (nearest > padding && latitude(nearest - padding) <= (north ? 84 : 80)) {
    throw new RangeError('MGRS cell outside polar region');
  }
  return {
    lat: (north ? 1 : -1) * latitude(Math.hypot(eastM, northM)),
    lon: Math.atan2(eastM, north ? -northM : northM) * 180 / Math.PI,
  };
}

export function mgrs(reference) {
  if (typeof reference !== 'string') throw new TypeError('MGRS reference must be a string');
  const pattern = /^(\d{1,2})?([A-HJ-NP-Z])\s*([A-HJ-NP-Z])([A-HJ-NP-Z])(?:\s*(\d{1,10})(?:\s+(\d{1,5}))?)?$/i;
  const match = pattern.exec(reference.trim());
  if (!match) throw new TypeError('Invalid MGRS reference');
  const [, zone, band, column, row, first = '', second] = match.map((value) => value?.toUpperCase());
  const digits = first + (second ?? '');
  if (digits.length % 2 || (second && first.length !== second.length)) {
    throw new TypeError('MGRS easting and northing must have equal precision');
  }
  const precision = digits.length / 2;
  const cellSizeM = 10 ** (5 - precision);
  const dx = Number(digits.slice(0, precision)) * cellSizeM;
  const dy = Number(digits.slice(precision)) * cellSizeM;
  const center = zone
    ? utmCell(Number(zone), band, column, row, dx, dy, cellSizeM)
    : polarCell(band, column, row, dx, dy, cellSizeM);
  return { ...center, cellSizeM };
}
