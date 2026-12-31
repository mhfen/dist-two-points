export default function distTwoPoints(lat1: number, lon1: number, lat2: number, lon2: number): number;

export type GeographicPoint = { lat: number; lon: number };
export type Unit = 'm' | 'km' | 'ft' | 'mi' | 'nmi';
export type SurfaceOptions = { unit?: Unit; inputUnit?: never } & (
  | { model?: 'ellipsoid'; radiusM?: never }
  | { model: 'sphere'; radiusM: number }
);

export type CartesianPoint2D = { x: number; y: number; z?: never };
export type CartesianPoint3D = { x: number; y: number; z: number };
export type CartesianOptions = { model: 'cartesian'; unit?: Unit; inputUnit?: Unit; radiusM?: never };
export type DistanceOptions = SurfaceOptions | CartesianOptions;

/** Unrounded surface distance. Defaults to WGS84 and meters. */
export function distance(a: GeographicPoint, b: GeographicPoint, options?: SurfaceOptions): number;
/** Euclidean distance in a shared frame. Both units default to meters. */
export function distance(a: CartesianPoint2D, b: CartesianPoint2D, options: CartesianOptions): number;
export function distance(a: CartesianPoint3D, b: CartesianPoint3D, options: CartesianOptions): number;
