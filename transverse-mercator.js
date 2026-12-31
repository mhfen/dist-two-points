const degrees = 180 / Math.PI;

export function geodeticLatitude(psi, eccentricity) {
  // Invert isometric latitude (equation 3). The correction contracts by at least 99% per step.
  let phi = Math.atan(Math.sinh(psi));
  for (let i = 0; i < 10; i++) {
    const correction = eccentricity * Math.atanh(eccentricity * Math.sin(phi));
    const next = Math.atan(Math.sinh(psi + correction));
    if (Math.abs(next - phi) <= 2 * Number.EPSILON) return next * degrees;
    phi = next;
  }
  throw new Error('Inverse projection latitude did not converge');
}

export function createInverseProjection({ semiMajorAxisM, flattening }, scaleFactor) {
  const eccentricity = Math.sqrt(flattening * (2 - flattening));
  const n = flattening / (2 - flattening);

  // Sixth-order Krüger series, Karney (2011), equations 29 and 36, https://arxiv.org/abs/1002.1417
  const scale = scaleFactor * semiMajorAxisM / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64 + n ** 6 / 256);
  const beta = [
    n / 2 - 2 * n ** 2 / 3 + 37 * n ** 3 / 96 - n ** 4 / 360 - 81 * n ** 5 / 512 + 96199 * n ** 6 / 604800,
    n ** 2 / 48 + n ** 3 / 15 - 437 * n ** 4 / 1440 + 46 * n ** 5 / 105 - 1118711 * n ** 6 / 3870720,
    17 * n ** 3 / 480 - 37 * n ** 4 / 840 - 209 * n ** 5 / 4480 + 5569 * n ** 6 / 90720,
    4397 * n ** 4 / 161280 - 11 * n ** 5 / 504 - 830251 * n ** 6 / 7257600,
    4583 * n ** 5 / 161280 - 108847 * n ** 6 / 3991680,
    20648693 * n ** 6 / 638668800,
  ];

  return function inverseProjection(eastOfMeridian, northOfEquator, centralMeridian) {
    const xi = northOfEquator / scale;
    const eta = eastOfMeridian / scale;
    let x = xi;
    let y = eta;
    for (let i = 0; i < beta.length; i++) {
      const k = 2 * (i + 1);
      x -= beta[i] * Math.sin(k * xi) * Math.cosh(k * eta);
      y -= beta[i] * Math.cos(k * xi) * Math.sinh(k * eta);
    }
    const cosX = Math.cos(x);
    const sinhY = Math.sinh(y);
    const psi = Math.asinh(Math.sin(x) / Math.hypot(cosX, sinhY));
    let lon = centralMeridian + degrees * Math.atan2(sinhY, cosX);
    if (lon > 180) lon -= 360;
    if (lon < -180) lon += 360;
    return { lat: geodeticLatitude(psi, eccentricity), lon };
  };
}
