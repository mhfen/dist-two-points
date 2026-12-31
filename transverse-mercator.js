const degrees = 180 / Math.PI;

export function geodeticLatitude(psi, eccentricity) {
  // Newton iteration in tan(latitude) for psi = asinh(tan(phi)) - e atanh(e sin(phi)).
  if (Math.abs(psi) === Infinity) return Math.sign(psi) * 90;
  const ratio = 1 - eccentricity * eccentricity;
  let t = Math.sinh(psi) / ratio;
  for (let i = 0; i < 10; i++) {
    const radius = Math.sqrt(1 + t * t);
    const residual = (Math.asinh(t) - psi) - eccentricity * Math.atanh(eccentricity * t / radius);
    const step = residual * (1 + ratio * t * t) / (ratio * radius);
    t -= step;
    // Scale the angular tolerance by dt/dphi, especially near the poles.
    if (Math.abs(step) <= 4 * Number.EPSILON * (1 + t * t)) return Math.atan(t) * degrees;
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
    // Complex Clenshaw recurrence for the six sine terms in equation 16.
    // Each step multiplies by 2 cos(2 (xi + i eta)), computed once here.
    const sin = Math.sin(2 * xi);
    const cos = Math.cos(2 * xi);
    const sinh = Math.sinh(2 * eta);
    const cosh = Math.cosh(2 * eta);
    const factorReal = 2 * cos * cosh;
    const factorImag = -2 * sin * sinh;
    let real = 0;
    let imag = 0;
    let prevReal = 0;
    let prevImag = 0;
    for (let j = beta.length - 1; j >= 0; j--) {
      const nextReal = beta[j] + factorReal * real - factorImag * imag - prevReal;
      const nextImag = factorReal * imag + factorImag * real - prevImag;
      prevReal = real;
      prevImag = imag;
      real = nextReal;
      imag = nextImag;
    }
    const x = xi - (sin * cosh * real - cos * sinh * imag);
    const y = eta - (cos * sinh * real + sin * cosh * imag);
    const cosX = Math.cos(x);
    const sinhY = Math.sinh(y);
    const psi = Math.asinh(Math.sin(x) / Math.hypot(cosX, sinhY));
    let lon = centralMeridian + degrees * Math.atan2(sinhY, cosX);
    if (lon > 180) lon -= 360;
    if (lon < -180) lon += 360;
    return { lat: geodeticLatitude(psi, eccentricity), lon };
  };
}
