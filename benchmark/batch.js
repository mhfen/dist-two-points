import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { distance, distancesFrom } from '../index.js';

const origin = { lat: 40.7128, lon: -74.006 };
const size = 1024;
const points = Array.from({ length: size }, (_, i) => ({
  lat: (i * 37.13) % 178 - 89,
  lon: (i * 112.71) % 358 - 179,
}));
const targets = new Float64Array(points.flatMap(({ lat, lon }) => [lat, lon]));

function sample(run, duration) {
  let calls = 0;
  let total = 0;
  const start = performance.now();
  let elapsed;
  do {
    const values = run();
    for (let i = 0; i < values.length; i++) total += values[i];
    calls += values.length;
    elapsed = performance.now() - start;
  } while (elapsed < duration);
  assert.ok(Number.isFinite(total));
  return elapsed * 1e6 / calls;
}

console.log(process.version, 'median ns/target for', size, 'targets per call');
for (const surface of [undefined, { model: 'sphere', radiusM: 6371000 }]) {
  const options = { ...surface, order: 'latLon' };
  const scalar = () => {
    const values = new Float64Array(size);
    for (let i = 0; i < size; i++) values[i] = distance(origin, points[i], surface);
    return values;
  };
  const batch = () => distancesFrom(origin, targets, options);
  assert.deepEqual(batch(), scalar());
  const times = [[], []];
  const runs = [scalar, batch];
  for (const run of runs) sample(run, 80);
  for (let round = 0; round < 9; round++) {
    for (const i of round % 2 ? [1, 0] : [0, 1]) times[i].push(sample(runs[i], 30));
  }
  const [one, many] = times.map((values) => values.sort((a, b) => a - b)[4]);
  console.log(surface?.model ?? 'WGS84', 'scalar', Math.round(one), 'batch', Math.round(many), (one / many).toFixed(2) + 'x');
}
