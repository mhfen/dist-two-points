export default function distTwoPoints(lat1: number, lon1: number, lat2: number, lon2: number): number;

export type GeographicPoint = { lat: number; lon: number };
export type Unit = 'm' | 'km' | 'ft' | 'mi' | 'nmi';
export type DistanceOptions = { unit?: Unit } & (
  | { model?: 'ellipsoid'; radiusM?: never }
  | { model: 'sphere'; radiusM: number }
);

/** Unrounded surface distance. Defaults to WGS84 and meters. */
export function distance(a: GeographicPoint, b: GeographicPoint, options?: DistanceOptions): number;
