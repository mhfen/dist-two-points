# dist-two-points
[![npm](https://img.shields.io/npm/v/dist-two-points.svg)](https://www.npmjs.com/package/dist-two-points)
[![test](https://github.com/mhfen/dist-two-points/actions/workflows/test.yml/badge.svg)](https://github.com/mhfen/dist-two-points/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A JavaScript utility for finding the distance between two points given latitude and longitude.

## Install

```bash
$ npm install --save dist-two-points
```
or
```bash
$ yarn add dist-two-points
```

## Usage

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
