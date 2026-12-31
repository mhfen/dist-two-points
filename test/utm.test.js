import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, utm } from '../index.js';

const west = { zone: 30, hemisphere: 'N', easting: 709787.3600502218, northing: 5654080.655433829 };
const east = { zone: 31, hemisphere: 'N', easting: 290212.6399497782, northing: 5654080.655433829 };

test('converts WGS84 grids across hemispheres, latitude limits and the antimeridian', () => {
  // PROJ 9.3.0 forward projection from WGS84 into EPSG:326xx (N) and EPSG:327xx (S).
  const fixtures = [
    [1, 'N', 166021.44308054057, 0, 0, -180],
    [60, 'S', 817955.4276942052, 8893189.342878152, -10, 179.9],
    [33, 'N', 430104.52346398955, 9331736.903311426, 84, 9],
    [31, 'S', 558132.2151327992, 1116915.0440516975, -80, 6],
    [56, 'S', 333491.22992739105, 6251909.2060468495, -33.86, 151.2],
    [1, 'N', 162385.29871831398, 1328453.9385155106, 12, 179.9],
    [60, 'N', 837614.7012816861, 1328453.9385155106, 12, -179.9],
    [32, 'N', 166196.57657247328, 6666542.983410348, 60, 3.01],
  ];
  for (const [zone, hemisphere, easting, northing, lat, lon] of fixtures) {
    const point = utm({ zone, hemisphere, easting, northing, datum: 'WGS84' });
    assert.ok(Math.abs(point.lon) <= 180);
    const deltaLon = Math.abs(point.lon - lon);
    // 112 km per degree bounds both axis scales without using the distance solver.
    const errorM = 112000 * Math.hypot(point.lat - lat, Math.min(deltaLon, 360 - deltaLon));
    assert.ok(errorM <= 0.001, `Zone ${zone}${hemisphere} error ${errorM} m`);
  }
});

test('clamps outward rounding at the UTM limits for millimeter and meter grids', () => {
  // PROJ zone 31 projections of 84°N 3°E and 80°S 6°E, rounded at the source.
  for (const [hemisphere, easting, northing, lat, lon] of [
    ['N', 500000, 9328093.831, 84, 3],
    ['N', 500000, 9328094, 84, 3],
    ['S', 558132.215, 1116915.044, -80, 5.999999993296469],
    ['S', 558132, 1116915, -80, 5.9999890348450045],
  ]) {
    const point = utm({ zone: 31, hemisphere, easting, northing });
    assert.equal(point.lat, lat);
    assert.ok(Math.abs(point.lon - lon) < 1e-10);
  }
});

test('preserves in-range latitudes and rejects points beyond the rounding allowance', () => {
  const north = { zone: 31, hemisphere: 'N', easting: 500000 };
  const south = { zone: 31, hemisphere: 'S', easting: 500000 };
  assert.ok(utm({ ...north, northing: 9328093 }).lat < 84);
  assert.ok(utm({ ...south, northing: 1118415 }).lat > -80);
  assert.throws(() => utm({ ...north, northing: 9328095 }), RangeError);
  assert.throws(() => utm({ ...south, northing: 1118413 }), RangeError);
});

test('measures across the Greenwich zone boundary', () => {
  assert.ok(Math.abs(distance(utm(west), utm(east)) - 1403.9535490905819) < 0.001);
});

test('rejects missing metadata, invalid datums and out-of-domain coordinates', () => {
  for (const key of Object.keys(west)) {
    const input = { ...west };
    delete input[key];
    assert.throws(() => utm(input), TypeError);
  }
  for (const fields of [{ hemisphere: 'X' }, { datum: 'NAD83' }, { zone: '30' }, { units: 'ft' }]) {
    assert.throws(() => utm({ ...west, ...fields }), TypeError);
  }
  for (const fields of [
    { zone: 0 }, { zone: 61 }, { zone: 2.5 }, { northing: NaN }, { easting: Infinity },
    { northing: -1 }, { northing: 10000001 }, { easting: 99999 }, { easting: 900001 },
    { northing: 9500000 }, { hemisphere: 'S', northing: 1000000 },
  ]) {
    assert.throws(() => utm({ ...west, ...fields }), RangeError);
  }
});
