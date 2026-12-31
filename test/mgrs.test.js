import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, mgrs } from '../index.js';

test('resolves WGS84 grid cell centers across all precisions and both polar regions', () => {
  // MGRS labels from Python mgrs. PROJ inverse at the cell center in UTM or UPS (EPSG:32661/32761).
  const fixtures = [
    ['14XME', 100000, 71.6456704769862, -100.4227624679458], // Crosses the X band boundary.
    ['34HBH64', 10000, -33.9092236122965, 18.4582913509784],
    ['32VKM7658', 1000, 60.0028099223143, 4.9910446697893], // Norway
    ['33XWG232585', 100, 77.9998351066990, 16.0017644659502], // Svalbard
    ['59GNM80172764', 10, -43.9999649420437, 172.0000086429317],
    ['30UYB0347353828', 1, 51.0000024809286, -0.1000045182500],
    ['31UBS9652653828', 1, 51.0000024809286, 0.1000045182500],
    ['ZHG4701803545', 1, 85.0000016487797, 79.9999614486961],
    ['YZC0765', 1000, 86.0002828789917, -12.0181885940401],
    ['BBP427701', 100, -87.9997197363562, 39.9954938579865],
    ['AZY', 100000, -80.5524517091081, -2.7263109939063],
    ['01NEA0000000000', 1, 0.0000045236568, -176.9999955066262],
  ];
  for (const [reference, size, lat, lon] of fixtures) {
    const point = mgrs(reference);
    assert.equal(point.cellSizeM, size);
    const errorM = 112000 * Math.hypot(point.lat - lat, point.lon - lon);
    assert.ok(errorM <= 0.001, reference + ' error ' + errorM + ' m');
    assert.ok(distance(point, { lat, lon }) <= 0.001);
  }
});

test('accepts spaced and compact MGRS references and measures across zones', () => {
  const compact = mgrs('15SWC8081751205');
  const spaced = mgrs('  15s wc 80817 51205 ');
  assert.deepEqual(spaced, compact);
  assert.equal(distance(compact, spaced), 0);
  assert.deepEqual(mgrs('1N EA 00000 00000'), mgrs('01NEA0000000000'));
  const meters = distance(mgrs('30U YB 03473 53828'), mgrs('31U BS 96526 53828'));
  assert.ok(meters > 14039 && meters < 14041);
});

test('rejects malformed references, invalid zone and band combinations and out-of-zone cells', () => {
  for (const value of [null, 15, '', '15S', '15SWI', '15SOC', '15SWC123', '15S WC 1 234', '15SWC000000000000']) {
    assert.throws(() => mgrs(value), TypeError);
  }
  for (const value of ['00NEA', '61NEA', '31ZEA', '32XNA', '31VFA', '15SAC', '31NEW', '31NEQ', 'NAA', 'ZJA', 'YAH']) {
    assert.throws(() => mgrs(value), RangeError, value);
  }
});

test('accepts optional MGRS heights under the geographic height rules', () => {
  const cell = mgrs('15SWC8081751205');
  const chord = { model: 'chord' };
  const high = { ...cell, heightM: 20 };
  assert.equal(distance(high, { ...cell, heightM: -10 }, chord), 30);
  assert.equal(distance(high, cell), 0);
  assert.equal(distance(high, { ...cell, lng: undefined }), 0);
  assert.throws(() => distance(high, { ...cell, lng: cell.lon }), TypeError);
  assert.equal(distance(cell, { ...cell, heightM: undefined }, chord), 0);
  assert.throws(() => distance(high, cell, chord), TypeError);
  assert.throws(() => distance(high, { ...cell, heightM: undefined }, chord), TypeError);
  assert.throws(() => distance(high, { ...cell, heightM: '10' }, chord), TypeError);
  assert.throws(() => distance(high, { ...cell, heightM: NaN }, chord), RangeError);
});

test('allows one meter of rounding at zone, band and polar boundaries without moving centers', () => {
  // PROJ inverse at the unadjusted centers in EPSG:32632, 32631 and 32661.
  const fixtures = [
    ['32TQT2807009533', 47.000005535925595, 12.00001260896218],
    ['31XEP0000028094', 84.00000599657352, 3.000042844575905],
    ['ZAA0000033271', 83.999992846374, 0.000042967849366775],
  ];
  for (const [reference, lat, lon] of fixtures) {
    assert.ok(distance(mgrs(reference), { lat, lon }) <= 0.001, reference);
  }
  for (const outside of ['32TQT2807109533', '31XEP0000028095', 'ZAA0000033270']) {
    assert.throws(() => mgrs(outside), RangeError, outside);
  }
});

test('disambiguates repeated 100 km squares by band across both hemispheres', () => {
  // PROJ inverse at the centers of square EA in EPSG:32631 and EPSG:32731.
  for (const [band, lat, lon] of [
    ['N', 0.45235158570836725, 3.4493466507491877],
    ['Q', 18.540032053029517, 3.473768970787649],
    ['S', 36.59417653753378, 3.558989575281782],
    ['U', 54.59499850372915, 3.773866816031282],
    ['X', 72.54189825866828, 4.493319434586738],
    ['D', -71.64567047698624, 4.42276246794583],
    ['F', -53.69630889935463, 3.7572873479072846],
    ['H', -35.692646332349995, 3.5526297201254144],
    ['K', -17.636207367600818, 3.471348811723091],
  ]) {
    assert.ok(distance(mgrs('31' + band + 'EA'), { lat, lon }) <= 0.001, band);
  }
  assert.throws(() => mgrs('31PEA'), RangeError);
});
