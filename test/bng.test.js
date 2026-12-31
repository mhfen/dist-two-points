import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bng, distance } from '../index.js';

test('matches the OS worked example and independent WGS84 transformation fixtures', () => {
  // PROJ inverse EPSG:27700 to EPSG:4277, followed explicitly by EPSG:1314.
  for (const [easting, northing, lat, lon] of [
    [651409.903, 313177.270, 52.65797859857984, 1.7160519903750358],
    [530000, 180000, 51.50399082763378, -0.12835394047946935],
    [325000, 675000, 55.962132576224846, -3.2029433032337185],
    [148550, 317000, 52.69214600258419, -5.722425267969096],
    [445000, 1140000, 60.1420424794808, -1.1915650839442904],
    [0, 0, 49.76680723514262, -7.55715980690519],
    [699999.999, 1299999.999, 61.46459021755071, 3.632020571893548],
  ]) {
    const point = bng({ easting, northing, datum: 'OSGB36' });
    const errorM = 112000 * Math.hypot(point.lat - lat, point.lon - lon);
    assert.ok(errorM <= 0.001, `BNG ${easting}, ${northing} error ${errorM} m`);
  }
});

test('resolves all reference precisions to the projected cell center', () => {
  for (const [reference, easting, northing] of [
    ['TG', 650000, 350000],
    ['TG51', 655000, 315000],
    ['tg 51 13', 651500, 313500],
    ['TG514131', 651450, 313150],
    ['TG 5140 1317', 651405, 313175],
    [' TG5140913177 ', 651409.5, 313177.5],
    ['SV 00000 00001', 0.5, 1.5],
    ['TQ 30000 80000', 530000.5, 180000.5],
    ['NT 25000 75000', 325000.5, 675000.5],
    ['HU 45000 40000', 445000.5, 1140000.5],
    ['JM 99999 99999', 699999.5, 1299999.5],
  ]) {
    assert.deepEqual(bng(reference), bng({ easting, northing }), reference);
  }
  const point = bng('TG 51409 13177');
  assert.ok(distance(point, { lat: 52.657980848518136, lng: 1.7160462202238305 }) < 0.001);
});

test('rejects malformed references, unsupported datums and out-of-grid coordinates', () => {
  for (const value of [
    null, [], 1, '', 'IY', 'TI', 'TG123', 'TG 1 234', 'TG 123456 123456', 'TG 12 34 extra',
    { easting: 1 }, { easting: '1', northing: 0 }, { easting: 0, northing: 0, datum: 'WGS84' },
    { easting: 1, northing: 2, zone: 31 },
  ]) {
    assert.throws(() => bng(value), TypeError);
  }
  for (const reference of ['AA', 'ZZ', 'TS', 'JA']) assert.throws(() => bng(reference), RangeError);
  for (const [easting, northing] of [[-1, 0], [0, -1], [700000, 0], [0, 1300000], [NaN, 0], [0, Infinity]]) {
    assert.throws(() => bng({ easting, northing }), RangeError);
  }
});
