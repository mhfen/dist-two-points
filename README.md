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

### Reference ellipsoids

Select the surface that matches your coordinates. Changing the ellipsoid does
not transform coordinates between datums or epochs.

| Preset | Equatorial radius (m) | Inverse flattening |
| --- | ---: | ---: |
| [WGS84](https://earth-info.nga.mil/?action=wgs84&dir=wgs84) (default) | 6378137 | 298.257223563 |
| [GRS80](https://www.ngs.noaa.gov/CORS/Articles/SolerEisemannJSE.pdf#page=5) | 6378137 | 298.257222101 |

For a custom surface, supply a positive finite equatorial radius in meters and
`flattening` from 0 to 0.01 inclusive. Compute flattening as one minus the ratio
of polar to equatorial radius. Zero gives a sphere.

```javascript
const start = { lat: 40, lon: -73 };
const end = { lat: -34, lon: 151 };
distance(start, end, { model: 'ellipsoid', ellipsoid: 'GRS80' });

const mars = { semiMajorAxisM: 3396190, flattening: 1 - 3376200 / 3396190 };
distance(start, end, { ellipsoid: mars }); // ~8560906.99756008 m
```

The [Mars ellipsoid](https://astropedia.astrogeology.usgs.gov/alfresco/d/d/workspace/SpacesStore/cff0ec29-ce29-4c39-a361-1500af5b696b/Duxbury.pdf#page=2)
example uses geodetic latitude. Its result matched the PROJ reference to within
1 nanometer on Node 20. This comparison measures agreement between calculations,
not the physical accuracy of the surface model.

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

### British National Grid

Use `bng` for [OSGB36 / British National Grid](https://epsg.io/27700) coordinates
in Great Britain. It returns approximate WGS84 `{ lat, lon }` in degrees.

```javascript
import { bng, distance } from 'dist-two-points';

const point = bng({ easting: 651409.903, northing: 313177.270 });
const center = bng('TG 51409 13177'); // also TG5140913177
distance(point, center); // ~0.46 m within the same grid cell
```

Numeric coordinates keep their supplied precision. Eastings must be in
[0, 700000) m and northings in [0, 1300000) m. The optional `datum` must be
`'OSGB36'`. Text references use two square letters and zero to five digits
per axis. Each additional digit per axis reduces the cell width tenfold,
from 100 km to 1 m. A reference represents the cell center.

The inverse projection uses Airy 1830. The [EPSG:1314](https://epsg.io/1314)
datum transformation can introduce several meters of positional uncertainty
even for precise inputs. For survey work, use [Ordnance Survey’s OSTN15](https://www.ordnancesurvey.co.uk/geodesy-positioning/os-net/accuracy).

### WGS84 UTM coordinates

Convert each point with its own zone before measuring across a zone boundary.
These positions sit on opposite sides of the Greenwich meridian.

```javascript
import { distance, utm } from 'dist-two-points';

const west = utm({ zone: 30, hemisphere: 'N', easting: 709787.36, northing: 5654080.655 });
const east = utm({ zone: 31, hemisphere: 'N', easting: 290212.64, northing: 5654080.655 });
distance(west, east); // ~1403.95 m
```

`utm` returns `{ lat, lon }` in degrees. Supply an integer zone from 1 to 60,
hemisphere `N` or `S`, easting from 100000 to 900000 m and northing from 0 to
10000000 m. Only WGS84 is supported. You may specify `datum: 'WGS84'`.
To accommodate rounded grid coordinates, `utm` clamps latitudes up to 0.00001°
(about 1.1 m) beyond 80°S or 84°N to the nearest limit. It rejects points
farther outside that range. Adjacent zone projections are
allowed, so verify the zone against the source. For planar distances within
one grid, use Cartesian mode with easting as x and northing as y.

The inverse projection uses [Karney’s sixth-order Krüger series](https://arxiv.org/abs/1002.1417).
Tests check position error against PROJ fixtures within 1 mm, independently
of the geodesic solver. Source coordinate rounding can add further error.

### WGS84 MGRS references

Use `mgrs` for [Military Grid Reference System](https://earth-info.nga.mil/?action=coordsys&dir=coordsys)
references, including polar UPS grids. Supply the grid zone, the two square
letters and zero to five digits each for easting and northing. Keep leading
zeros. Letters are case-insensitive.

```js
import { distance, mgrs } from 'dist-two-points';

const cell = mgrs('15S WC 80817 51205');
cell.cellSizeM; // 1
distance(cell, mgrs('15swc8081751205')); // 0
distance(mgrs('ZHG4701803545'), { lat: 85, lon: 80 });
```

The result `{ lat, lon, cellSizeM }` represents the center of the projected
cell. Add `heightM` to both endpoints for a chord with height. To accept
rounded references, boundary checks allow one extra projected meter at UTM
zone and band edges and UPS polar limits. This allowance leaves the cell
center unchanged. The cell side length ranges from
100 km to 1 m and describes input precision, independently of numerical
error. Two positions in the same cell give zero distance between their
representative centers even when their actual positions differ.

### Angle text

Use `parseAngle(text, axis)` to convert one angle to decimal degrees.

```javascript
import { parseAngle } from 'dist-two-points';

parseAngle('-0.25', 'lat'); // -0.25
parseAngle('73° 30.6′ W', 'lon'); // -73.51
parseAngle('40° 30′ 45″ N', 'lat'); // 40.5125
parseAngle('90° 0′ 1″ N', 'lat'); // throws RangeError
```

Use a leading `+` or `-`, or a case-insensitive suffix (`N`/`S` for `lat`, `E`/`W`
for `lon`). Combining them throws `TypeError`. The degree symbol is optional
for decimal degrees. For multiple fields, use all the symbols shown above
or separate numbers with whitespace alone. ASCII quotes (`'`, `"`) work in
place of `′` and `″`. Whitespace around symbols and the suffix is optional.
Only the last field may have a fractional part. Minutes and seconds must be
below 60. Commas, colons, coordinate pairs and trailing text are unsupported.

### Straight-line distance with height

Use `model: 'chord'` to measure the straight line between two geographic
positions in Earth-centered, Earth-fixed (ECEF) space. The line may pass
through Earth. This calculation excludes terrain, geoid corrections and
line-of-sight obstruction.

Supply both heights in meters above the selected ellipsoid or omit both
for zero height. Negative values are valid. A GeoJSON Point’s third
ordinate maps to `heightM`.

```js
const p = { lat: 0, lon: 0 };
const q = { lat: 0, lon: 90 };
distance(p, q); // ~10018754.17 m along the equator
distance(p, q, { model: 'chord' }); // ~9020047.85 m through Earth
distance({ ...p, heightM: -5 }, { ...p, heightM: 10 }, { model: 'chord' }); // 15 m
```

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
