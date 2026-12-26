// Spherical Earth radius implied by the original 1.1515 statute miles per nautical mile.
const EARTH_RADIUS_M = (60 * 1.1515 * 1609.344 * 180) / Math.PI;
const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * Great-circle distance between two coordinates. Uses the atan2 form,
 * which stays precise for both tiny and near-antipodal distances.
 *
 * @param {number} lat1 Latitude of the first point in degrees
 * @param {number} lon1 Longitude of the first point in degrees
 * @param {number} lat2 Latitude of the second point in degrees
 * @param {number} lon2 Longitude of the second point in degrees
 * @returns {number} Distance in meters, rounded to 2 decimals
 */
export default function distTwoPoints(lat1, lon1, lat2, lon2) {
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dLon = toRad(lon2 - lon1);

  const y = Math.hypot(
    Math.cos(p2) * Math.sin(dLon),
    Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon),
  );
  const x = Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dLon);

  return Number((EARTH_RADIUS_M * Math.atan2(y, x)).toFixed(2));
}
