export default function distTwoPoints(lat1: number, lon1: number, lat2: number, lon2: number): number;

export type LatLon = { lat: number; lon: number; heightM?: number };
export type GeoJSONPoint = {
  type: 'Point';
  coordinates: readonly number[];
  bbox?: readonly number[];
};
export type MgrsPoint = LatLon & { lng?: never; cellSizeM: 1 | 10 | 100 | 1000 | 10000 | 100000 };
export function mgrs(reference: string): MgrsPoint;

export type GeographicPoint =
  | MgrsPoint
  | (LatLon & { lng?: never })
  | { lat: number; lng: number; lon?: never; heightM?: number }
  | { latitude: number; longitude: number; heightM?: number }
  | GeoJSONPoint
  | {
      type: 'Feature';
      geometry: GeoJSONPoint;
      properties?: object | null;
      id?: string | number;
      bbox?: readonly number[];
    };

export type BngPoint = { easting: number; northing: number; datum?: 'OSGB36' };
/** Approximate WGS84 position via EPSG:1314. Text references use the cell center. */
export function bng(reference: string | BngPoint): LatLon;

export type UtmPoint = {
  zone: number;
  hemisphere: 'N' | 'S';
  easting: number;
  northing: number;
  datum?: 'WGS84';
};
export function utm(point: UtmPoint): LatLon;

export function parseAngle(text: string, axis: 'lat' | 'lon'): number;
export type AnglePair = readonly [number, number] | Float32Array | Float64Array;
export type AngleOptions = { unit?: 'degrees' | 'radians' };
export function latLon(pair: AnglePair, options?: AngleOptions): LatLon;
export function lonLat(pair: AnglePair, options?: AngleOptions): LatLon;

export type Unit = 'm' | 'km' | 'ft' | 'mi' | 'nmi';
export type Ellipsoid = 'WGS84' | 'GRS80' | { semiMajorAxisM: number; flattening: number };
export type SurfaceOptions = { unit?: Unit; inputUnit?: never } & (
  | { model?: 'ellipsoid'; ellipsoid?: Ellipsoid; radiusM?: never }
  | { model: 'sphere'; ellipsoid?: never; radiusM: number }
);

export type ChordOptions = { model: 'chord'; ellipsoid?: Ellipsoid; unit?: Unit; inputUnit?: never; radiusM?: never };
export type CartesianPoint2D = { x: number; y: number; z?: never };
export type CartesianPoint3D = { x: number; y: number; z: number };
export type CartesianOptions = { model: 'cartesian'; ellipsoid?: never; unit?: Unit; inputUnit?: Unit; radiusM?: never };
export type DistanceOptions = SurfaceOptions | ChordOptions;

/** Unrounded geographic distance. Chords require both heights or neither. Defaults to WGS84 surface meters. */
export function distance(a: GeographicPoint, b: GeographicPoint, options?: DistanceOptions): number;
/** Euclidean distance in a shared frame. Both units default to meters. */
export function distance(a: CartesianPoint2D, b: CartesianPoint2D, options: CartesianOptions): number;
export function distance(a: CartesianPoint3D, b: CartesianPoint3D, options: CartesianOptions): number;

export type BatchOptions = SurfaceOptions & { order: 'latLon' | 'lonLat' };
/** One unrounded surface distance per packed pair of degree coordinates. */
export function distancesFrom(
  origin: GeographicPoint,
  targets: Float64Array | Float32Array,
  options: BatchOptions,
): Float64Array;
