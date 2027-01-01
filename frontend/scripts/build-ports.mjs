// Rebuild src/data/ports.json. See src/data/README.md for the downloads needed.
//
//   node scripts/build-ports.mjs <folder holding the three GeoJSON files>

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MAJOR_POPULATION = 1_000_000;
const MAX_KM = 40;

// Corrections from checking the automatic matches by hand. Keys are
// "<port name>|<matched city>".

// Not the port of the matched city, so not selected.
const REJECT = new Set([
  'Alexandria|Washington, D.C.',
  'Europoort|The Hague', // part of Rotterdam's port, which has its own pin
  'Fiumicino|Rome',
  'Ischia|Naples', // an island; Bagnoli, in Naples, is picked instead
  'Jiangyin|Changzhou',
  'Mongla|Khulna',
  'Newport|Providence',
  'Otaru|Sapporo',
  'Puerto Plata|Santiago',
  'Bombay|Mumbai', // offshore; Jawaharlal Nehru Port is picked instead
]);

// The port is in, or better known under, another city than the nearest one.
const CITY = {
  'Alger|Algiers': 'Algiers',
  'Belawan|Medan': 'Medan',
  'Calcutta|Haora': 'Kolkata',
  'Callao|Lima': 'Callao',
  'Jawaharlal Nehru Port|Mumbai': 'Navi Mumbai',
  'Keelung|Taipei': 'Keelung',
  'La Guaira|Caracas': 'La Guaira',
  'Los Angeles|Long Beach': 'Los Angeles',
  'Piraeus|Athens': 'Piraeus',
  'Puerto Cabello|Valencia': 'Puerto Cabello',
  'Tema|Accra': 'Tema',
  'Tri-City Port|St. Louis': 'Granite City',
};

// Countries to correct or shorten.
const COUNTRY = {
  Detroit: 'United States of America', // the point is on the river border with Canada
};
const COUNTRY_NAME = {
  'Hong Kong S.A.R.': 'Hong Kong',
  'United Republic of Tanzania': 'Tanzania',
};

const folder = process.argv[2];
if (!folder) throw new Error('usage: node scripts/build-ports.mjs <folder>');
const load = (name) => JSON.parse(readFileSync(join(folder, `${name}.geojson`), 'utf8')).features;

const RADIANS = Math.PI / 180;
function km([lon1, lat1], [lon2, lat2]) {
  const cos =
    Math.sin(lat1 * RADIANS) * Math.sin(lat2 * RADIANS) +
    Math.cos(lat1 * RADIANS) * Math.cos(lat2 * RADIANS) * Math.cos((lon2 - lon1) * RADIANS);
  return 6371 * Math.acos(Math.min(1, cos));
}

const clean = (name) => name.replace(/\s+/g, ' ').trim();

const cities = load('ne_10m_populated_places_simple')
  .filter((city) => city.properties.pop_max >= MAJOR_POPULATION)
  .map((city) => ({ name: clean(city.properties.name), at: city.geometry.coordinates }));

const countries = load('ne_10m_admin_0_countries').map(({ properties, geometry }) => ({
  name: properties.ADMIN,
  rings: (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates).flat(),
}));

function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The country containing a point, or else the one with the closest coastline or border. */
function countryOf(at) {
  const inside = countries.find(
    ({ rings }) => rings.filter((ring) => inRing(at, ring)).length % 2 === 1,
  );
  if (inside) return inside.name;
  let best = { distance: Infinity };
  for (const { name, rings } of countries) {
    for (const point of rings.flat()) {
      const distance = km(at, point);
      if (distance < best.distance) best = { name, distance };
    }
  }
  return best.name;
}

// One port per major city: the highest display priority (lowest scalerank),
// then the closest. scalerank says nothing about traffic.
const perCity = new Map();
for (const { properties, geometry } of load('ne_10m_ports')) {
  const at = geometry.coordinates;
  let city;
  let distance = MAX_KM;
  for (const each of cities) {
    const d = km(at, each.at);
    if (d <= distance) [city, distance] = [each, d];
  }
  if (!city) continue;
  const name = clean(properties.name);
  const match = `${name}|${city.name}`;
  if (REJECT.has(match)) continue;
  const candidate = { name, match, at, distance, rank: properties.scalerank };
  const best = perCity.get(city);
  if (!best || (candidate.rank - best.rank || candidate.distance - best.distance) < 0) {
    perCity.set(city, candidate);
  }
}

const ports = [...perCity.entries()]
  .map(([city, { name, match, at }]) => ({
    name,
    city: CITY[match] ?? city.name,
    country: COUNTRY[name] ?? COUNTRY_NAME[countryOf(at)] ?? countryOf(at),
    lat: Number(at[1].toFixed(4)),
    lon: Number(at[0].toFixed(4)),
  }))
  .sort((a, b) => a.country.localeCompare(b.country, 'en') || a.name.localeCompare(b.name, 'en'));

const out = new URL('../src/data/ports.json', import.meta.url);
writeFileSync(out, `[\n${ports.map((port) => JSON.stringify(port)).join(',\n')}\n]\n`);
console.log(`${ports.length} ports written`);
