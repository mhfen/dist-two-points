import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAngle } from '../index.js';

test('parses signed decimal degrees and hemisphere suffixes', () => {
  assert.equal(parseAngle('-0.25', 'lat'), -0.25);
  assert.equal(parseAngle('+.5°', 'lon'), 0.5);
  assert.equal(parseAngle(' 40.25 ° n ', 'lat'), 40.25);
  assert.equal(parseAngle('073.125w', 'lon'), -73.125);
});

test('accepts marked and whitespace-separated angles with fractional minutes or seconds', () => {
  assert.equal(parseAngle('73° 30.6′ W', 'lon'), -73.51);
  assert.equal(parseAngle("0°7.5's", 'lat'), -0.125);
  assert.equal(parseAngle('-0  7.5', 'lat'), -0.125);
  assert.equal(parseAngle('40° 30′ 45″ N', 'lat'), 40.5125);
  const expected = 10 + 20 / 60 + 30.75 / 3600;
  for (const text of [`10°20'30.75"E`, '10° 20 ′ 30.75 ″ E', '10\t20 30.75 E']) {
    assert.ok(Math.abs(parseAngle(text, 'lon') - expected) < 2e-15);
  }
});

test('enforces component and axis limits including near-boundary seconds', () => {
  assert.equal(parseAngle('90° 0′ 0″ S', 'lat'), -90);
  assert.equal(parseAngle('180 0 E', 'lon'), 180);
  assert.equal(parseAngle('-180', 'lon'), -180);
  for (const text of ['90° 0′ 1″ N', '90 0 0.000000000001', '-91', '1 60', '1 0 60']) {
    assert.throws(() => parseAngle(text, 'lat'), RangeError);
  }
  assert.throws(() => parseAngle('180 0.01 W', 'lon'), RangeError);
});

test('rejects invalid signs, axes, mixed formats and unconsumed input', () => {
  for (const text of ['', 90, 'E', '1 W', '+1 N', '-1S', '1N S', '1,2', '1:2', '3.4 5', '3 4.5 6',
    '1° 2', '1°2″', '10 -1', '1e1', '10 N trailing', '1 2 3 4']) {
    assert.throws(() => parseAngle(text, 'lat'), TypeError, String(text));
  }
  assert.throws(() => parseAngle('1 N', 'lon'), TypeError);
  assert.throws(() => parseAngle('1', 'latitude'), TypeError);
});
