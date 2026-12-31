# dist-two-points

[![npm version](https://badgen.net/npm/v/dist-two-points)](https://www.npmjs.com/package/dist-two-points)
[![test](https://github.com/mhfen/dist-two-points/actions/workflows/test.yml/badge.svg)](https://github.com/mhfen/dist-two-points/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Measure the shortest path along Earth’s surface or the straight line between two points. Supports geographic and Cartesian coordinates. Zero dependencies. Ships as an ES module with TypeScript types.

[**Try it live**](https://fender.me/dist-two-points/examples/) · [Example code](https://github.com/mhfen/dist-two-points/tree/master/examples) · [API reference](#api-reference)

## Install

```bash
npm install dist-two-points
```

## Quick start

The shortest surface route from New York to London is about 5,585 km. A straight line through Earth is about 176 km shorter.

```javascript
import { distance } from 'dist-two-points';

const nyc = { lat: 40.7128, lon: -74.006 };
const london = { lat: 51.5074, lon: -0.1278 };

const surface = distance(nyc, london, { unit: 'km' });
const chord = distance(nyc, london, { model: 'chord', unit: 'km' });

console.log(surface.toFixed(2)); // 5585.23
console.log(chord.toFixed(2));   // 5409.08
```

## API reference

`distance(a, b, options?)` returns an unrounded number in meters by default. Round only for display. Set `unit` to `m`, `km`, `ft`, `mi` or `nmi`.

| To measure | `model` | Options |
| --- | --- | --- |
| Shortest path along a surface | `'ellipsoid'` (default) | `ellipsoid` defaults to `'WGS84'` |
| Great-circle arc on a sphere | `'sphere'` | Supply a positive `radiusM` in meters |
| Straight line between geographic positions | `'chord'` | `ellipsoid` defaults to `'WGS84'`. Heights are optional. |
| Straight line in a plane or 3D grid | `'cartesian'` | `inputUnit` accepts the same units as `unit` and defaults to `'m'` |

TypeScript callers can use `DistanceOptions` for geographic calculations and `CartesianOptions` for grid coordinates. See the [type declarations](https://github.com/mhfen/dist-two-points/blob/master/index.d.ts).

### Geographic coordinates

Use decimal degrees with latitude from −90 to 90 and longitude from −180 to 180. Mix `{ lat, lon }`, `{ lat, lng }`, `{ latitude, longitude }` and GeoJSON Points or Features containing a Point. GeoJSON puts longitude first.

```javascript
import { distance, latLon, lonLat } from 'dist-two-points';

const a = { lat: 40, lng: -73 };
const b = { type: 'Point', coordinates: [-71, 42] };

distance(a, b);
distance(lonLat([-73, 40]), { latitude: 42, longitude: -71 }); // same result
latLon(new Float64Array([0, Math.PI / 2]), { unit: 'radians' }); // { lat: 0, lon: 90 }
```

For a two-element array, `Float32Array` or `Float64Array`, specify the order with `latLon` or `lonLat`. Both default to degrees. Passing a bare array to `distance` throws `TypeError`.

### Distances from one origin

`distancesFrom(origin, targets, options)` validates one geographic origin and one surface model for the entire batch. Pack decimal degrees into a `Float64Array` or `Float32Array`. Set `order` to `'latLon'` or `'lonLat'`.

```javascript
import { distancesFrom } from 'dist-two-points';

const nyc = { lat: 40.7128, lon: -74.006 };
const cities = new Float64Array([51.5074, -0.1278, 48.8566, 2.3522]);
const km = distancesFrom(nyc, cities, { order: 'latLon', unit: 'km' });
console.log(km[0].toFixed(2)); // 5585.23
```

Each call returns a new `Float64Array` with one distance per pair in input order. Use the same ellipsoid or sphere options and output units as `distance`. WGS84 and meters are the defaults. Invalid coordinates raise `RangeError` with the zero-based pair index and axis. For maximum input precision use `Float64Array`.

Run `node benchmark/batch.js` to compare the batch and scalar APIs.

### Heights

For a chord, supply both heights in meters above the selected ellipsoid or omit both for zero height. Use `heightM` or a third GeoJSON coordinate. Negative heights are valid. Surface calculations ignore height.

```javascript
import { distance } from 'dist-two-points';

const a = { lat: 0, lon: 0, heightM: -5 };
const b = { ...a, heightM: 10 };
distance(a, b, { model: 'chord' }); // 15 m
distance(a, b); // 0 m
```

Chords use Earth-centered, Earth-fixed (ECEF) coordinates. They can pass through terrain. The calculation omits geoid corrections and line-of-sight checks.

### Cartesian coordinates

Use the same origin, axes and scale for both points. Supply `z` on both points for 3D. Projected coordinates give grid distance. ECEF coordinates give chord distance.

```javascript
import { distance } from 'dist-two-points';

distance({ x: 0, y: 0 }, { x: 3, y: 4 }, { model: 'cartesian' }); // 5 m
distance({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 12 }, {
  model: 'cartesian', inputUnit: 'ft', unit: 'm',
}); // 3.9624 m
```

### Angle text

`parseAngle(text, axis)` converts one angle to decimal degrees.

```javascript
import { parseAngle } from 'dist-two-points';

parseAngle('-0.25', 'lat'); // -0.25
parseAngle('73° 30.6′ W', 'lon'); // -73.51
parseAngle('40° 30′ 45″ N', 'lat'); // 40.5125
```

Use a sign or a hemisphere suffix, never both. Use N/S for `lat` and E/W for `lon`, in either case. Decimal degrees allow an optional °. Separate multiple fields with the symbols above or whitespace alone. ASCII quotes work in place of ′ and ″. The parser rejects commas, colons and trailing text. Only the last field may contain a fraction. Minutes and seconds must be below 60.

### Reference ellipsoids

Choose the surface that matches your coordinates. If your inputs use different datums or epochs, transform them to a common frame first.

| Preset | Equatorial radius (m) | Inverse flattening |
| --- | ---: | ---: |
| [WGS84](https://epsg.io/7030-ellipsoid) | 6378137 | 298.257223563 |
| [GRS80](https://www.ngs.noaa.gov/CORS/Articles/SolerEisemannJSE.pdf#page=5) | 6378137 | 298.257222101 |

For a custom surface, supply a positive finite equatorial radius in meters. Compute `flattening` as `(equatorialRadius - polarRadius) / equatorialRadius`. Values from 0 to 0.01 are valid. Zero gives a sphere.

```javascript
import { distance } from 'dist-two-points';

const a = { lat: 40, lon: -73 };
const b = { lat: -34, lon: 151 };
distance(a, b, { ellipsoid: 'GRS80' });
distance(a, b, { model: 'sphere', radiusM: 6371000 });

const mars = { semiMajorAxisM: 3396190, flattening: (3396190 - 3376200) / 3396190 };
distance(a, b, { ellipsoid: mars }); // ~8560906.998 m
```

The [Mars example](https://astropedia.astrogeology.usgs.gov/alfresco/d/d/workspace/SpacesStore/cff0ec29-ce29-4c39-a361-1500af5b696b/Duxbury.pdf#page=2) uses geodetic latitude. Its result agreed with PROJ to within 1 nanometer on Node 20.

### WGS84 UTM coordinates

Convert each point with its own zone. The example crosses the Greenwich meridian from zone 30 to zone 31.

```javascript
import { distance, utm } from 'dist-two-points';

const west = utm({ zone: 30, hemisphere: 'N', easting: 709787.36, northing: 5654080.655 });
const east = utm({ zone: 31, hemisphere: 'N', easting: 290212.64, northing: 5654080.655 });
distance(west, east); // ~1403.95 m
```

`utm` returns `{ lat, lon }` in degrees. Use zones 1–60 and hemisphere `'N'` or `'S'`. Eastings span 100000–900000 m and northings 0–10000000 m. The optional `datum` must be `'WGS84'`. Verify the zone yourself because adjacent-zone projections are valid.

To allow for rounded inputs, `utm` clamps latitudes up to 0.00001° (about 1.1 m) beyond 80°S or 84°N to the nearest limit. It rejects points farther out.

### WGS84 MGRS references

`mgrs` decodes [Military Grid Reference System](https://github.com/ngageoint/mgrs-js) references, including polar UPS grids. Supply the grid zone, two square letters and zero to five digits per axis. Keep leading zeros. Letters are case-insensitive.

```javascript
import { distance, mgrs } from 'dist-two-points';

const cell = mgrs('15S WC 80817 51205');
cell.cellSizeM; // 1
distance(cell, mgrs('15swc8081751205')); // 0 m
distance(mgrs('ZHG4701803545'), { lat: 85, lon: 80 });
```

The result `{ lat, lon, cellSizeM }` represents the cell center. Side lengths range from 100 km to 1 m. Two positions in the same cell yield zero distance between centers. Add `heightM` to both points for a chord with height. Boundary checks allow one extra projected meter at UTM zone and band edges and UPS polar limits without moving the center.

### British National Grid

`bng` converts [OSGB36 / British National Grid](https://epsg.io/27700) coordinates in Great Britain to approximate WGS84 `{ lat, lon }` in degrees.

```javascript
import { bng, distance } from 'dist-two-points';

const point = bng({ easting: 651409.903, northing: 313177.270 });
const center = bng('TG 51409 13177'); // also TG5140913177
distance(point, center); // ~0.46 m
```

Supply eastings in `[0, 700000)` m and northings in `[0, 1300000)` m. The optional `datum` must be `'OSGB36'`. Numeric inputs retain their precision. Text references use two letters and zero to five digits per axis. They identify the center of a square from 100 km to 1 m wide.

The inverse projection uses Airy 1830. The [EPSG:1314](https://epsg.io/1314) datum transformation can introduce several meters of uncertainty. For survey work, use [Ordnance Survey’s OSTN15](https://www.ordnancesurvey.co.uk/geodesy-positioning/os-net/accuracy).

### Accuracy and errors

The shortest surface distance follows a geodesic. The solver uses [Karney’s algorithm](https://doi.org/10.1007/s00190-012-0578-z). Tests require agreement within 1 μm on the [WGS84 reference routes](https://github.com/mhfen/dist-two-points/tree/master/test-support).

UTM uses [Karney’s sixth-order Krüger series](https://arxiv.org/abs/1002.1417). Grid tests compare projected cell centers and coordinate conversions against PROJ within 1 mm. Input precision and the chosen datum can have a much larger effect on real-world distances.

- `TypeError` indicates malformed inputs or incompatible options, including numeric strings, unknown fields and mixed dimensions.
- `RangeError` indicates nonfinite or out-of-range numbers. For example, `distance(a, { lat: 91, lon: 0 })` reports `b.lat`. Cartesian overflow and underflow to zero also throw `RangeError`.

### Legacy default export

The default export takes latitude and longitude in degrees for each point. It returns the great-circle distance on the original sphere in meters, rounded to two decimal places.

```javascript
import distTwoPoints from 'dist-two-points';

distTwoPoints(37.4219752, -122.084076, 37.3348136, -122.0091032); // 11739.07
```

## Contributing

Check [open issues](https://github.com/mhfen/dist-two-points/issues) before starting work. Add tests for your change, run `npm test` on Node 20 or newer and open a pull request against `master`. Report vulnerabilities [privately](https://github.com/mhfen/dist-two-points/security/advisories/new).

Run `npm run benchmark` to measure the utilities. See [benchmark instructions](benchmark/README.md) for workload filters and comparisons between checkouts.
