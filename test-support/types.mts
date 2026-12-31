import { bng, distance, mgrs, type MgrsPoint, type CartesianOptions, type DistanceOptions, type GeographicPoint } from '../index.js';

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
