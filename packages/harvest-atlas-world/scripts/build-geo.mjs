// Builds src/geo.json from Natural Earth (public domain). Run it only when the map or the
// list of regions changes; the result is committed.
//   node scripts/build-geo.mjs <folder with the Natural Earth .geojson files, named .json>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { geoArea, geoContains, geoCentroid } from 'd3-geo';

const dir = process.argv[2];
if (!dir) throw new Error('Pass the folder that holds the Natural Earth files.');
const load = (f) => JSON.parse(readFileSync(join(dir, f + '.json'), 'utf8')).features;
const regions = JSON.parse(
  readFileSync(new URL('../../../data/regions.json', import.meta.url), 'utf8'),
);
const codes = new Set(regions.map((r) => r.code));

/** Rounds, drops repeated points and rings too small to see, and winds rings for d3-geo. */
function tidy(geometry, digits, minArea) {
  const f = 10 ** digits;
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const sized = polys
    .map((poly) => {
      const rings = poly
        .map((ring) => {
          const pts = ring.map(([x, y]) => [Math.round(x * f) / f, Math.round(y * f) / f]);
          return pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
        })
        .filter((r) => r.length > 3);
      if (!rings.length) return null;
      let area = geoArea({ type: 'Polygon', coordinates: [rings[0]] });
      if (area > 2 * Math.PI) {
        rings.forEach((r) => r.reverse());
        area = 4 * Math.PI - area;
      }
      return { rings, area };
    })
    .filter(Boolean)
    .sort((a, b) => b.area - a.area);
  const kept = sized.filter((p, i) => i === 0 || p.area > minArea);
  return { type: 'MultiPolygon', coordinates: kept.map((p) => p.rings) };
}

// The whole world, coarse, for the far view.
const far = load('ne_110m_admin_0_countries').map((f) => ({
  id: f.properties.ISO_A2_EH,
  g: tidy(f.geometry, 1, 0),
}));
// Natural Earth counts French Guiana as part of France, but the atlas has no calendar for it.
const france = far.find((f) => f.id === 'FR').g;
france.coordinates = france.coordinates.filter((c) => c[0][0][0] > -10);

// Regions the atlas knows, in detail. These five countries are drawn from their regions.
const units = load('ne_50m_admin_0_map_units');
const NATIONS = {
  ENG: 'GB-ENG',
  SCT: 'GB-SCT',
  WLS: 'GB-WLS',
  NIR: 'GB-NIR',
  IRL: 'IE',
  FXX: 'FR',
};
const BY_REGION = new Set(['GB', 'IE', 'FR', 'US', 'AU']);
const near = [];
for (const f of units) {
  const code = NATIONS[f.properties.GU_A3];
  if (code) near.push({ id: code, g: tidy(f.geometry, 2, 1e-7) });
}
// Every other country, whole. Some come as several units: Belgium's regions, Portugal's islands.
const whole = new Map();
for (const f of units) {
  const code = f.properties.ISO_A2_EH;
  const id = /^[A-Z]{2}$/.test(code) ? code : f.properties.ADM0_A3;
  if (BY_REGION.has(id)) continue;
  const { type, coordinates } = f.geometry;
  whole.set(id, [...(whole.get(id) ?? []), ...(type === 'Polygon' ? [coordinates] : coordinates)]);
}
const around = [];
for (const [id, coordinates] of whole) {
  const g = { type: 'MultiPolygon', coordinates };
  if (codes.has(id)) {
    const all = tidy(g, 2, 0);
    const size = geoArea({ type: 'Polygon', coordinates: all.coordinates[0] });
    // Canada shows only as the ground around its provinces, so its coast can be coarser.
    near.push({ id, g: tidy(g, id === 'CA' ? 1 : 2, Math.min(3e-6, size * 2e-3)) });
  } else if (id !== 'AQ') around.push({ id, g: tidy(g, 1, 3e-6) });
}
for (const f of load('ne_50m_admin_1_states_provinces')) {
  const code = f.properties.iso_3166_2;
  if (codes.has(code)) near.push({ id: code, g: tidy(f.geometry, 2, 4e-7) });
}
const reunion = load('ne_10m_admin_0_map_subunits').find((f) => f.properties.SU_A3 === 'REU');
near.push({ id: 'FR-974', g: tidy(reunion.geometry, 3, 0) });

// Places for crops to grow: points spread evenly inside each region, best spread first.
function spread(polygons, count, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 2 ** 32);
  const inside = [];
  const areas = polygons.map((p) => geoArea(p));
  const total = areas.reduce((a, b) => a + b, 0);
  polygons.forEach((p, i) => {
    const want = Math.max(1, Math.round((900 * areas[i]) / total));
    const xs = p.coordinates[0].map((c) => c[0]);
    const ys = p.coordinates[0].map((c) => c[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (let n = 0, tries = 0; n < want && tries < want * 12; tries++) {
      const c = [x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0)];
      if (geoContains(p, c)) (inside.push(c), n++);
    }
  });
  const k = Math.cos((inside[0][1] * Math.PI) / 180);
  const d2 = (a, b) => ((a[0] - b[0]) * k) ** 2 + (a[1] - b[1]) ** 2;
  const mid = geoCentroid({ type: 'MultiPoint', coordinates: inside });
  const picked = [inside.reduce((a, b) => (d2(a, mid) < d2(b, mid) ? a : b))];
  const nearest = inside.map((c) => d2(c, picked[0]));
  while (picked.length < Math.min(count, inside.length)) {
    const i = nearest.indexOf(Math.max(...nearest));
    picked.push(inside[i]);
    inside.forEach((c, j) => (nearest[j] = Math.min(nearest[j], d2(c, inside[i]))));
  }
  return picked.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
}
const slots = {};
const polysOf = (test) =>
  near
    .filter((f) => test(f.id))
    .flatMap((f) => {
      const all = f.g.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }));
      const biggest = geoArea(all[0]);
      return all.filter((p) => geoArea(p) > biggest * 0.05);
    });
const FAR_OFF = ['US-AK', 'US-HI', 'FR-974'];
for (const cc of BY_REGION)
  slots[cc] = spread(
    polysOf((id) => (id === cc || id.startsWith(cc + '-')) && !FAR_OFF.includes(id)),
    40,
    7,
  );
for (const f of near)
  if (!slots[f.id])
    slots[f.id] = spread(
      polysOf((id) => id === f.id),
      32,
      11,
    );

const out = new URL('../src/geo.json', import.meta.url);
writeFileSync(out, JSON.stringify({ far, near, around, slots }));
console.log(
  near.map((f) => f.id).join(' '),
  '\nmissing:',
  regions
    .map((r) => r.code)
    .filter((c) => !slots[c])
    .join(' '),
);
