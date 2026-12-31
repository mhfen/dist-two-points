import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import * as api from '../index.js';
import { inverseDistance } from '../geodesic.js';
import { count, workloads } from './workloads.js';

function sample(name, run, milliseconds) {
  let calls = 0;
  let total = 0;
  const start = performance.now();
  let elapsed;
  do {
    for (let i = 0; i < count; i++) total += run(i);
    calls += count;
    elapsed = performance.now() - start;
  } while (elapsed < milliseconds);
  if (!Number.isFinite(total)) throw new Error(`Invalid result in ${name}`);
  return elapsed * 1e6 / calls;
}

function measure(name, implementations) {
  const timings = implementations.map(() => []);
  for (const run of implementations) sample(name, run, 80);
  for (let round = 0; round < 9; round++) {
    // Alternate which checkout goes first to reduce order bias.
    for (let j = 0; j < implementations.length; j++) {
      const k = (round + j) % implementations.length;
      timings[k].push(sample(name, implementations[k], 30));
    }
  }
  return timings.map((times) => times.sort((a, b) => a - b)[4]);
}

const { values, positionals } = parseArgs({
  options: { baseline: { type: 'string' } },
  allowPositionals: true,
});
const current = workloads(api, inverseDistance);
const names = positionals.length ? positionals : Object.keys(current);
for (const name of names) {
  if (!Object.hasOwn(current, name)) {
    throw new Error(`Unknown workload "${name}". Choose from ${Object.keys(current).join(', ')}`);
  }
}

const suites = [current];
if (values.baseline !== undefined) {
  const load = (file) => import(pathToFileURL(resolve(values.baseline, file)));
  const baseline = workloads(await load('index.js'), (await load('geodesic.js')).inverseDistance);
  suites.unshift(baseline);
  console.log('Baseline', resolve(values.baseline));
}

console.log(process.version, 'median ns/call');
console.log(suites.length === 2 ? 'workload\tbaseline\tcurrent\tspeedup' : 'workload\tcurrent');
for (const name of names) {
  const times = measure(name, suites.map((suite) => suite[name]));
  const row = [name.padEnd(12), ...times.map(Math.round)];
  if (times.length === 2) row.push((times[0] / times[1]).toFixed(2) + 'x');
  console.log(row.join('\t'));
}
