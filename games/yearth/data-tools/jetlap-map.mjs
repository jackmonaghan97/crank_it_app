// Builds game/jetlap-map.js, the map and flight distances for Jet Lap, from Natural Earth borders (public domain,
// packaged by the world-atlas npm module). Runs once; nothing is fetched while people play.
//
//   npm i --no-save world-atlas@2 topojson-client@3 topojson-simplify@3 d3-geo@3 i18n-iso-countries@7
//   node games/yearth/data-tools/jetlap-map.mjs
//
// The file holds, for each of the 196 countries in the game (the 195 in data.js plus Vatican City): an SVG path in one
// world projection, its continent, a dot position for countries too small to see (under 12 square units on the 1000-wide map), and the border-to-border distance
// to every other country (countries that share a land border are 0 km apart).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);
const topo = require('world-atlas/countries-50m.json');
const { feature, merge, neighbors } = require('topojson-client');
const { presimplify, simplify, quantile } = require('topojson-simplify');
const d3 = require('d3-geo');
const iso = require('i18n-iso-countries');

const GAME = new URL('../game/', import.meta.url);
const ctx = { window: {} }; ctx.SC = ctx.window.SC = {};
runInNewContext(readFileSync(new URL('data.js', GAME), 'utf8'), ctx);
runInNewContext(readFileSync(new URL('continents.js', GAME), 'utf8'), ctx);
const NAMES = Object.fromEntries(ctx.SC.SNAP.map(c => [c.i, c.c]));
NAMES.VAT = 'Vatican City';
const CONT = ctx.SC.CONTINENT;

// Natural Earth shapes with no ISO number, folded into the UN member they belong to (or given their own code)
const NO_ID = { Kosovo: 'XKX', Somaliland: 'SOM', 'N. Cyprus': 'CYP' };
const DROP = new Set(['Antarctica', 'Fr. S. Antarctic Lands', 'Siachen Glacier', 'Heard I. and McDonald Is.']);

const t = presimplify(JSON.parse(JSON.stringify(topo)));
const st = simplify(t, quantile(t, 0.2));
const geoms = st.objects.countries.geometries.filter(g => !DROP.has(g.properties.name));
const code = g => NO_ID[g.properties.name] || iso.numericToAlpha3(g.id);
const groups = {}, other = [];
for (const g of geoms) { const c = code(g); if (NAMES[c]) (groups[c] = groups[c] || []).push(g); else other.push(g); }
// countries too small for the 1:50m borders: a point (longitude, latitude) of their main island
const POINT = { TUV: [179.2, -8.52] };
const missing = Object.keys(NAMES).filter(c => !groups[c] && !POINT[c]);
if (missing.length) throw new Error('No shape for ' + missing.join(', '));

const shape = {};
for (const [c, gs] of Object.entries(groups)) shape[c] = gs.length === 1 ? feature(st, gs[0]) : { type: 'Feature', geometry: merge(st, gs) };
for (const [c, p] of Object.entries(POINT)) if (!shape[c]) shape[c] = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[p, [p[0], p[1] + 0.01], [p[0] + 0.01, p[1]], p]] } };
const land = feature(st, { type: 'GeometryCollection', geometries: geoms });

const W = 1000;
const proj = d3.geoNaturalEarth1().fitWidth(W, land);
const path = d3.geoPath(proj).digits(1);
const [[, y0], [, y1]] = path.bounds(land);
proj.translate([proj.translate()[0], proj.translate()[1] - y0 + 4]);
const H = Math.ceil(y1 - y0 + 8);

// view boxes: the world, and each continent cropped to where its countries are
const BOX = { Africa: [-26, -36, 58, 38], Asia: [25, -12, 150, 56], Europe: [-25, 34, 45, 71],
  'North America': [-170, 5, -50, 75], 'South America': [-83, -56, -33, 14], Oceania: [110, -50, 180, 10] };
const r1 = v => Math.round(v * 10) / 10;
const VIEW = { World: [0, 0, W, H] };
for (const [k, [a, b, c, d]] of Object.entries(BOX)) {
  const pts = [];
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) pts.push(proj([a + (c - a) * i / 10, b + (d - b) * j / 10]));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const [x0, x1, yy0, yy1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  VIEW[k] = [x0, yy0, x1 - x0, yy1 - yy0].map(r1);
}

// one record per country: name, continent, path, and a dot (x, y) where the country is too small to see
const largest = f => {
  const g = f.geometry; if (g.type !== 'MultiPolygon') return f;
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: g.coordinates.reduce((m, p) => d3.geoArea({ type: 'Polygon', coordinates: p }) > d3.geoArea({ type: 'Polygon', coordinates: m }) ? p : m) } };
};
const ORDER = Object.keys(NAMES).sort();
const C = {};
for (const c of ORDER) {
  const f = shape[c], [x, y] = path.centroid(largest(f));
  C[c] = { n: NAMES[c], ct: CONT[c] || (c === 'VAT' ? 'Europe' : null), d: path(f) };
  C[c].p = [r1(x), r1(y)];
  if (path.area(f) < 12) C[c].dot = 1;
  if (!C[c].ct) throw new Error('No continent for ' + c);
}
const OTHER = path(feature(st, { type: 'GeometryCollection', geometries: other }));

// border-to-border distances in km (0 for neighbours), from every vertex of each country, thinned to 300 per country
const nb = neighbors(st.objects.countries.geometries);
const touch = new Set();
st.objects.countries.geometries.forEach((g, i) => nb[i].forEach(j => {
  const a = code(g), b = code(st.objects.countries.geometries[j]); if (a && b && a !== b) touch.add(a + b);
}));
const R = 6371, rad = Math.PI / 180;
const verts = c => {
  const out = [], g = shape[c].geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const p of polys) for (const ring of p) for (const v of ring) out.push([v[0] * rad, v[1] * rad, Math.cos(v[1] * rad)]);
  const step = Math.max(1, Math.ceil(out.length / 300));
  return out.filter((_, i) => i % step === 0);
};
const V = Object.fromEntries(ORDER.map(c => [c, verts(c)]));
const hav = (a, b) => { const s1 = Math.sin((b[1] - a[1]) / 2), s2 = Math.sin((b[0] - a[0]) / 2); return 2 * R * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + a[2] * b[2] * s2 * s2))); };
const MAXK = 12950;
let D = '';
for (let i = 0; i < ORDER.length; i++) for (let j = i + 1; j < ORDER.length; j++) {
  const a = ORDER[i], b = ORDER[j];
  let km = 0;
  if (!touch.has(a + b)) { km = Infinity; for (const p of V[a]) for (const q of V[b]) { const k = hav(p, q); if (k < km) km = k; } }
  D += Math.min(MAXK / 10, Math.round(km / 10)).toString(36).padStart(2, '0');
}

const out = `/* Jet Lap map: generated by data-tools/jetlap-map.mjs from Natural Earth borders (public domain), via the world-atlas
   npm module (ISC). Do not edit by hand. C: countries by ISO code (n name, ct continent, d SVG path, p centre of its largest piece, dot: drawn as a dot too).
   O: other land, not in the game. V: view boxes. D: border-to-border km / 10, base 36, two characters per pair. */
window.SC = window.SC || {};
SC.JL = ${JSON.stringify({ W, H, ORDER, C, O: OTHER, V: VIEW, D })};
`;
writeFileSync(new URL('jetlap-map.js', GAME), out);
console.log(`jetlap-map.js: ${ORDER.length} countries, ${(out.length / 1024).toFixed(0)} KB, ${touch.size / 2} land borders`);
