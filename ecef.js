const toRad = (deg) => (deg * Math.PI) / 180;

export function ecef({ lat, lon, heightM = 0 }, { semiMajorAxisM, flattening }) {
  const latitude = toRad(lat);
  const longitude = toRad(lon);
  const sinLat = Math.sin(latitude);
  const eccentricitySquared = flattening * (2 - flattening);
  const normalRadius = semiMajorAxisM / Math.sqrt(1 - eccentricitySquared * sinLat ** 2);
  const radial = Math.abs(lat) === 90 ? 0 : (normalRadius + heightM) * Math.cos(latitude);
  return {
    x: radial * Math.cos(longitude),
    y: Math.abs(lon) === 180 ? 0 : radial * Math.sin(longitude),
    z: (normalRadius * (1 - eccentricitySquared) + heightM) * sinLat,
  };
}
