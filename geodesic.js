// Adapted from GeographicLib Python 2.2.1, Copyright (c) 2012-2025 Charles Karney.
// MIT license in LICENSE-GeographicLib. Equation numbers follow Karney (2013),
// Algorithms for geodesics, https://doi.org/10.1007/s00190-012-0578-z.
export const WGS84 = Object.freeze({ semiMajorAxisM: 6378137, flattening: 1 / 298.257223563 });

const radians = Math.PI / 180;
const halfPi = Math.PI / 2;

function unit(s, c) {
  const length = Math.hypot(s, c);
  return { sin: s / length, cos: c / length };
}

function reducedLatitude(lat, ratio) {
  const angle = lat * radians;
  const complement = (90 - Math.abs(lat)) * radians;
  return unit(ratio * Math.sin(angle), Math.abs(lat) > 45 ? Math.sin(complement) : Math.cos(angle));
}

function arc(p, q) {
  return Math.atan2(Math.max(0, p.cos * q.sin - p.sin * q.cos), p.cos * q.cos + p.sin * q.sin);
}

// Clenshaw evaluation of sum C[l] sin(2 l sigma), with l starting at 1.
function series({ sin, cos }, coefficients) {
  const twiceCos2 = 2 * (cos - sin) * (cos + sin);
  let current = 0;
  let next = 0;
  for (let i = coefficients.length - 1; i >= 0; i--) {
    const value = coefficients[i] + twiceCos2 * current - next;
    next = current;
    current = value;
  }
  return 2 * sin * cos * current;
}

function correction(p, q, coefficients) {
  return series(q, coefficients) - series(p, coefficients);
}

// Sixth-order A1, C1 and A2, C2 coefficients for distance and reduced length.
function lengths(p, q, sigma, e, dn1, dn2) {
  const u = e * e;
  const a1 = (1 + u * (64 + u * (4 + u)) / 256) / (1 - e);
  const b1 = correction(p, q, [
    e * (-16 + u * (6 - u)) / 32,
    u * (-128 + u * (64 - 9 * u)) / 2048,
    e * u * (-16 + 9 * u) / 768,
    u * u * (-5 + 3 * u) / 512,
    -7 * e * u * u / 1280,
    -7 * u * u * u / 2048,
  ]);
  const a2 = (1 - u * (192 + u * (28 + 11 * u)) / 256) / (1 + e);
  const b2 = correction(p, q, [
    e * (16 + u * (2 + u)) / 32,
    u * (384 + u * (64 + 35 * u)) / 2048,
    e * u * (80 + 15 * u) / 768,
    u * u * (35 + 7 * u) / 512,
    63 * e * u * u / 1280,
    77 * u * u * u / 2048,
  ]);
  const j = (a1 - a2) * sigma + (a1 * b1 - a2 * b2);
  return {
    distance: a1 * (sigma + b1),
    reduced: dn2 * (p.cos * q.sin) - dn1 * (p.sin * q.cos) - p.cos * q.cos * j,
  };
}

// Sixth-order A3, C3 for the longitude integral, in epsilon and third flattening n.
function longitudeIntegral(p, q, sigma, e, n) {
  const e2 = e * e;
  const e4 = e2 * e2;
  const a3 = 1 + e * ((n - 1) / 2 + e * ((3 * n * n - n - 2) / 8 +
    e * ((-n * n - 3 * n - 1) / 16 + e * ((-2 * n - 3) / 64 - e * 3 / 128))));
  const b3 = correction(p, q, [
    e * ((1 - n) / 4 + e * ((1 - n * n) / 8 + e * ((3 + 3 * n - n * n) / 64 +
      e * ((5 + 2 * n) / 128 + e * 3 / 128)))),
    e2 * ((n * n - 3 * n + 2) / 32 + e * ((3 - 2 * n - 3 * n * n) / 64 +
      e * ((3 + n) / 128 + e * 5 / 256))),
    e2 * e * ((5 * n * n - 9 * n + 5) / 192 + e * ((9 - 10 * n) / 384 + e * 7 / 512)),
    e4 * ((7 - 14 * n) / 512 + e * 7 / 512),
    e4 * e * 21 / 2560,
  ]);
  return a3 * (sigma + b3);
}

// Solve for the initial azimuth relative to due east to retain precision near the equator.
function solve(beta1, beta2, lambda, f) {
  const ratio = 1 - f;
  const n = f / (2 - f);
  const ep2 = f * (2 - f) / (ratio * ratio);
  const dn1 = Math.sqrt(1 + ep2 * beta1.sin ** 2);
  const dn2 = Math.sqrt(1 + ep2 * beta2.sin ** 2);
  // Evaluate cos²(beta2) - cos²(beta1) using the more sensitive component.
  const delta = beta1.cos < -beta1.sin
    ? (beta2.cos - beta1.cos) * (beta2.cos + beta1.cos)
    : (beta1.sin - beta2.sin) * (beta1.sin + beta2.sin);

  let lo = -halfPi;
  let hi = halfPi;
  let angle = beta1.sin === 0 ? halfPi / 2 : 0;

  // A first-order longitude estimate seeds the azimuth on the auxiliary sphere.
  // Keep the conservative start within 0.15 radians of opposite meridians, where azimuth is sensitive.
  if (lambda < Math.PI - 0.15 && beta1.sin !== 0) {
    const omega = lambda + f * beta1.cos * beta2.cos * Math.sin(lambda);
    const north = beta1.cos * beta2.sin - beta1.sin * beta2.cos * Math.cos(omega);
    angle = Math.atan2(-north, beta2.cos * Math.sin(omega));
  }

  for (let iteration = 0; iteration < 128; iteration++) {
    const sinAlpha0 = Math.cos(angle) * beta1.cos;
    const x1 = -Math.sin(angle) * beta1.cos;
    const x2 = Math.sqrt(x1 * x1 + Math.max(0, delta));
    const p = unit(beta1.sin, x1);
    const q = unit(beta2.sin, x2);
    const sigma = arc(p, q);
    const omega = arc({ sin: sinAlpha0 * beta1.sin, cos: x1 }, { sin: sinAlpha0 * beta2.sin, cos: x2 });
    const k2 = ep2 * (x1 * x1 + beta1.sin ** 2);
    const e = k2 / (2 * (1 + Math.sqrt(1 + k2)) + k2);
    const error = (omega - lambda) - f * sinAlpha0 * longitudeIntegral(p, q, sigma, e, n);
    const { distance, reduced } = lengths(p, q, sigma, e, dn1, dn2);
    if (Math.abs(error) <= 8 * Number.EPSILON) return distance;

    // Equation 46. Bisect when a Newton step leaves the bracket or progress stalls.
    if (error > 0) hi = angle;
    else lo = angle;
    const slope = x2 === 0 ? -2 * ratio * dn1 / beta1.sin : ratio * reduced / x2;
    const step = angle - error / slope;
    angle = iteration < 20 && slope > 0 && step > lo && step < hi ? step : (lo + hi) / 2;
  }
  throw new Error('Inverse geodesic did not converge');
}

/** Shortest surface distance in meters for normalized points on an oblate ellipsoid. */
export function inverseDistance(a, b, { semiMajorAxisM, flattening: f } = WGS84) {
  // Avoid underflow in the longitude equation within a fraction of a picometer of the equator.
  let lat1 = Math.abs(a.lat) < 1e-18 ? 0 : a.lat;
  let lat2 = Math.abs(b.lat) < 1e-18 ? 0 : b.lat;
  if (Math.abs(lat1) < Math.abs(lat2)) [lat1, lat2] = [lat2, lat1];
  if (lat1 > 0) {
    lat1 = -lat1;
    lat2 = -lat2;
  }
  const diff = Math.abs(a.lon - b.lon);
  const degrees = Math.min(diff, 360 - diff);
  if (lat1 === lat2 && (degrees === 0 || lat1 === -90)) return 0;
  if (lat1 === 0 && degrees <= 180 * (1 - f)) return semiMajorAxisM * (degrees * radians);

  const ratio = 1 - f;
  const beta1 = reducedLatitude(lat1, ratio);
  const beta2 = reducedLatitude(lat2, ratio);
  const polarAxis = semiMajorAxisM * ratio;
  if (lat1 === -90 || degrees === 0 || degrees === 180) {
    if (degrees === 180) beta1.cos = -beta1.cos;
    const sigma = arc(beta1, beta2);
    return polarAxis * lengths(beta1, beta2, sigma, f / (2 - f), 1, 1).distance;
  }
  return polarAxis * solve(beta1, beta2, degrees * radians, f);
}
