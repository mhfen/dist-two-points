# dist-two-points
[![npm](https://img.shields.io/npm/v/dist-two-points.svg)](https://www.npmjs.com/package/dist-two-points)
[![test](https://github.com/mhfen/dist-two-points/actions/workflows/test.yml/badge.svg)](https://github.com/mhfen/dist-two-points/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A JavaScript utility for finding the distance between two points in geographic or Cartesian coordinates.

## Install

```bash
$ npm install --save dist-two-points
```
or
```bash
$ yarn add dist-two-points
```

## Usage

Use `distance(a, b, options?)` for the shortest surface distance on the WGS84 ellipsoid.
The result is an unrounded number in meters by default. Round only for display.

```javascript
import { distance } from 'dist-two-points';

const a = { lat: 0, lon: 0 };
const b = { lat: 0, lon: 1 };
distance(a, b); // ~111319.490793 m
distance(a, b, { model: 'ellipsoid', unit: 'km' }).toFixed(2); // '111.32'
distance(a, b, { model: 'sphere', radiusM: 6371000 }); // ~111194.926645 m
```

Supply numeric degrees with `lat` in [−90, 90] and `lon` in [−180, 180].
The `sphere` model requires a positive `radiusM` in meters.
Choose an output `unit` of `m`, `km`, `ft`, `mi` or `nmi`.

Invalid shapes, numeric strings, unknown fields and conflicting options throw
`TypeError`. Nonfinite and out-of-range numbers throw `RangeError`.
For example, `distance(a, { lat: 91, lon: 0 })` reports an invalid `b.lat`.

### Geographic inputs

Mix `{ lat, lon }`, `{ lat, lng }`, `{ latitude, longitude }`, GeoJSON Points and
Features containing a Point. GeoJSON uses longitude first in decimal degrees.
Surface distance ignores the optional ellipsoidal height in meters supplied as
`heightM` on named coordinates or as a third GeoJSON ordinate.

```javascript
import { distance, latLon, lonLat } from 'dist-two-points';

distance({ lat: 40, lng: -73 }, { type: 'Point', coordinates: [-71, 42, 12] });
distance(lonLat([-73, 40]), { latitude: 42, longitude: -71 });
latLon(new Float64Array([0, Math.PI / 2]), { unit: 'radians' }); // { lat: 0, lon: 90 }
```

Use `latLon` or `lonLat` to specify the order of a two-element array,
`Float32Array` or `Float64Array`. These helpers default to degrees.
Passing a bare array to `distance` or mixing field names on a point throws `TypeError`.

### Cartesian distance

Use the same axes, origin and scale for both points. Projected coordinates give
grid distance. Earth-centered, Earth-fixed (ECEF) coordinates give straight-line
chord distance. The utility performs no implicit reprojection.

```javascript
distance({ x: 0, y: 0 }, { x: 3, y: 4 }, { model: 'cartesian' }); // 5 m
distance({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 12 }, {
  model: 'cartesian', inputUnit: 'ft', unit: 'm',
}); // 3.9624 m
```

Both `inputUnit` and `unit` default to meters and accept the same five linear units.
Supplying `z` on only one point throws `TypeError`. A result that overflows or
underflows to zero throws `RangeError`.

### Legacy spherical distance

```javascript
import distTwoPoints from 'dist-two-points';

distTwoPoints(37.4219752, -122.084076, 37.3348136, -122.0091032); // 11739.07
```

| Param | Type | Example |
| --- | --- | --- |
| `lat1` | `number` | `37.4219752` |
| `lon1` | `number` | `-122.084076` |
| `lat2` | `number` | `37.3348136` |
| `lon2` | `number` | `-122.0091032` |

Returns the great-circle distance in meters, rounded to 2 decimals.

Zero dependencies. Ships as an ES module with TypeScript types.

## Contributing

Create an Issue if there is not already one created. Open up a Pull Request against `master` with your fix branch.

### Run Tests (Node 20+)

```bash
$ npm test
```
