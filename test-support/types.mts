import { bng, distance, distancesFrom, mgrs, type MgrsPoint, type CartesianOptions, type DistanceOptions, type GeographicPoint } from '../index.js';

const geographicDistance = (a: GeographicPoint, b: GeographicPoint, options: DistanceOptions) =>
  distance(a, b, options);

const a = { lat: 0, lon: 0 };
const b = { lat: 0, lon: 1 };
geographicDistance(a, b, { model: 'sphere', radiusM: 6371000 });

const chord: DistanceOptions = { model: 'chord' };
geographicDistance(a, b, chord);
geographicDistance(a, b, { model: 'chord', ellipsoid: 'GRS80' });

const cartesian: CartesianOptions = { model: 'cartesian', inputUnit: 'ft' };
distance({ x: 0, y: 0 }, { x: 3, y: 4 }, cartesian);
// @ts-expect-error Geographic points cannot use Cartesian options.
geographicDistance(a, b, cartesian);
// @ts-expect-error Cartesian distance requires matching dimensions.
distance({ x: 0, y: 0 }, { x: 3, y: 4, z: 12 }, cartesian);

const cell: MgrsPoint = { ...mgrs('15SWC8081751205'), heightM: 10 };
distance(cell, { ...cell, heightM: 20 }, chord);
// @ts-expect-error MGRS points use lon only.
const ambiguousCell: MgrsPoint = { ...cell, lng: 20 };

distance(bng('TG 514 131'), bng({ easting: 651409.903, northing: 313177.270 }));
// @ts-expect-error British National Grid coordinates use OSGB36.
bng({ easting: 530000, northing: 180000, datum: 'WGS84' });

const targets = new Float32Array([10, 20, 30, 40]);
const distances: Float64Array = distancesFrom(cell, targets, { order: 'lonLat', model: 'sphere', radiusM: 1 });
distancesFrom(a, new Float64Array(), { order: 'latLon', ellipsoid: 'GRS80' });
// @ts-expect-error A packed list needs an explicit order.
distancesFrom(a, targets, {});
// @ts-expect-error Packed coordinates must be floating-point typed arrays.
distancesFrom(a, [10, 20], { order: 'latLon' });
// @ts-expect-error Chords are not a surface model.
distancesFrom(a, targets, { order: 'latLon', model: 'chord' });
// @ts-expect-error A sphere requires its radius.
distancesFrom(a, targets, { order: 'latLon', model: 'sphere' });
