export const count = 1024;
let seed = 937;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

const inputs = (fn) => Array.from({ length: count }, fn);
const point = () => ({ lat: random() * 178 - 89, lon: random() * 358 - 179 });
const a = inputs(point);
const b = inputs(point);
const nearby = a.map(({ lat, lon }) => ({
  lat: lat + (random() - 0.5) * 0.02,
  lon: lon + (random() - 0.5) * 0.02,
}));
const opposite = a.map(({ lat, lon }) => ({
  lat: -lat + (random() - 0.5) * 0.01,
  lon: (lon + 360 + (random() - 0.5) * 0.01) % 360 - 180,
}));

const toCartesian = ({ lat, lon }) => ({ x: lon, y: lat });
const toGeoJSON = ({ lat, lon }) => ({ type: 'Point', coordinates: [lon, lat] });
const xyA = a.map(toCartesian);
const xyB = b.map(toCartesian);
const geoA = a.map(toGeoJSON);
const geoB = b.map(toGeoJSON);
const highA = a.map((p) => ({ ...p, heightM: 15 }));
const highB = b.map((p) => ({ ...p, heightM: 250 }));
const pairs = a.map(({ lat, lon }) => [lat, lon]);
const grids = inputs(() => ({
  zone: 31, hemisphere: 'N', easting: 350000 + random() * 300000, northing: random() * 8000000,
}));
const digits = inputs(() => String(Math.floor(random() * 1e10)).padStart(10, '0'));
const squares = ['15SWC', '31UDQ', '33XWG', '30UWC'];
const interior = digits.map((s, i) => squares[i % squares.length] + s);
const edges = ['32TQT2807009533', '31XEP0000028094', '14XME', 'ZAA0000033271'];
const british = digits.map((s) => 'TG' + s);
const angles = inputs(() => Math.floor(random() * 88) + '° 30′ 45″ N');

const sphere = { model: 'sphere', radiusM: 6371000 };
const chord = { model: 'chord' };
const cartesian = { model: 'cartesian' };
const sum = ({ lat, lon }) => lat + lon;

const available = (fn, run) => typeof fn === 'function' ? run : undefined;

export function workloads(api, inverseDistance) {
  const { default: legacy, distance, latLon, parseAngle, utm, bng, mgrs } = api;
  return {
    global: available(distance, (i) => distance(a[i], b[i])),
    local: available(distance, (i) => distance(a[i], nearby[i])),
    antipodal: available(distance, (i) => distance(a[i], opposite[i])),
    solver: available(inverseDistance, (i) => inverseDistance(a[i], b[i])),
    identical: available(distance, (i) => distance(a[i], a[i])),
    geojson: available(distance, (i) => distance(geoA[i], geoB[i])),
    sphere: available(distance, (i) => distance(a[i], b[i], sphere)),
    chord: available(distance, (i) => distance(a[i], b[i], chord)),
    height: available(distance, (i) => distance(highA[i], highB[i], chord)),
    cartesian: available(distance, (i) => distance(xyA[i], xyB[i], cartesian)),
    legacy: available(legacy, (i) => legacy(a[i].lat, a[i].lon, b[i].lat, b[i].lon)),
    latLon: available(latLon, (i) => sum(latLon(pairs[i]))),
    parseAngle: available(parseAngle, (i) => parseAngle(angles[i], 'lat')),
    utm: available(utm, (i) => sum(utm(grids[i]))),
    bng: available(bng, (i) => sum(bng(british[i]))),
    mgrs: available(mgrs, (i) => sum(mgrs(interior[i]))),
    boundaries: available(mgrs, (i) => sum(mgrs(edges[i % edges.length]))),
  };
}
