# WGS84 reference distances

`routes.js` contains a subset of Charles F. F. Karney’s
[Test set for geodesics](https://doi.org/10.5281/zenodo.32156)
([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)).
From GeodTest.dat, retain the first three records from each of the nine
groups in source order. Keep columns 1, 2, 4, 5 and 7 (latitude and longitude
in degrees for each endpoint, then the reference distance in meters).
The fixtures require no download at test time.

Call `assertWgs84Distance((a, b) => solver(a, b))` with a solver accepting
`{ lat, lon }` points and returning unrounded meters. It checks both directions
and supplements the published cases with equivalent positions and equatorial
arcs. The 1 μm tolerance measures numerical error on the WGS84 ellipsoid.
It does not account for input uncertainty or terrain. The legacy spherical
API has separate compatibility tests in `test/index.test.js`.
