import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import * as api from '../index.js';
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
  for (const run of implementations) {
    if (run) sample(name, run, 80);
  }
  for (let round = 0; round < 9; round++) {
    // Alternate which checkout goes first to reduce order bias.
    for (let j = 0; j < implementations.length; j++) {
      const k = (round + j) % implementations.length;
      if (!implementations[k]) continue;
      timings[k].push(sample(name, implementations[k], 30));
    }
  }
  return timings.map((times) => times.sort((a, b) => a - b)[4]);
}

const { values, positionals } = parseArgs({
  options: { baseline: { type: 'string' } },
  allowPositionals: true,
});

async function loadSolver(url) {
  if (positionals.length && !positionals.includes('solver')) return;
  try {
    return (await import(url)).inverseDistance;
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return;
    throw error;
  }
}

const current = workloads(api, await loadSolver(new URL('../geodesic.js', import.meta.url)));
const names = positionals.length ? positionals : Object.keys(current);
for (const name of names) {
  if (!Object.hasOwn(current, name)) {
    throw new Error(`Unknown workload "${name}". Choose from ${Object.keys(current).join(', ')}`);
  }
}

const suites = [current];
if (values.baseline !== undefined) {
  const file = (name) => pathToFileURL(resolve(values.baseline, name));
  const baseline = workloads(await import(file('index.js')), await loadSolver(file('geodesic.js')));
  suites.unshift(baseline);
  console.log('Baseline', resolve(values.baseline));
}

console.log(process.version, 'median ns/call');
console.log(suites.length === 2 ? 'workload\tbaseline\tcurrent\tspeedup' : 'workload\tcurrent');
for (const name of names) {
  const times = measure(name, suites.map((suite) => suite[name]));
  const row = [name.padEnd(12), ...times.map((time) => time === undefined ? 'n/a' : Math.round(time))];
  if (times.length === 2) {
    row.push(times.includes(undefined) ? 'n/a' : (times[0] / times[1]).toFixed(2) + 'x');
  }
  console.log(row.join('\t'));
}
