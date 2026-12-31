# Benchmark the distance utilities

Run `npm run benchmark` from the checkout you want to measure. To compare with 2.1.0, create a local worktree and supply its path. No package installation or network access is required when the tag is available locally.

```sh
git worktree add --detach ../dist-baseline v2.1.0
npm run benchmark -- --baseline ../dist-baseline
npm run benchmark -- --baseline ../dist-baseline local global antipodal
npm run benchmark -- mgrs boundaries
```

The first column of times belongs to the baseline when supplied. Each time is the median in nanoseconds per call. A speedup of 2x means the current code takes half as long. A ratio below 1 indicates a slowdown.

When a checkout lacks a required function, its time and the speedup read `n/a`. The other checkout still runs. For example, version 2.0.0 only supports `legacy`. The runner loads the internal solver directly only for the `solver` workload. A missing solver file is optional. Broken imports or execution errors still fail the run.

## Workloads

- `global` samples random geographic pairs. `local` offsets each axis by up to 0.01°. `antipodal` offsets the opposite point by up to 0.005° per axis.
- `solver` times the internal inverse solver with the global pairs. Compare with `global` to estimate public API overhead.
- `identical` measures coincident points. `geojson` uses the global pairs as GeoJSON Points.
- `sphere`, `chord`, `height` and `cartesian` measure a spherical arc, a chord at zero height, a chord with heights and a 2D grid distance. `legacy` calls the four-number default export.
- `latLon`, `parseAngle`, `utm` and `bng` measure tuple conversion, angle parsing, UTM coordinates and British National Grid references.
- `mgrs` uses one-meter cells inside four UTM squares. `boundaries` cycles through four zone, band and polar edge cases. Measure both because boundary checks can cost more.

## Method

Each timed loop uses 1,024 inputs generated once from a fixed seed. Each implementation warms up for at least 80 ms per workload. The runner then alternates checkout order over nine samples of at least 30 ms each. It sums the results and fails on a nonfinite total.

Run each comparison on an idle machine, with the same Node version for both checkouts. Repeat under Node 20, 22 and 24. Record the Node version and CPU. Repeat small differences before drawing conclusions. Run `npm test` separately to verify accuracy. CI checks workload validity without timing thresholds.
