/**
 * Nearby places for the cities in public/data/cities, from a Finland OpenStreetMap extract.
 * Usage: npm run cities:pois -- path/to/finland-latest.osm.pbf
 * The output is committed. Needs Python with `pip install osmium`.
 */
import { execFileSync } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { featureFor, pointInGeometry, sortFeatures } from './lib/osm-pois.mjs'

const DIRECTORY = resolve('public/data/cities')
/** Shops just across the city limit still count; about two kilometres. */
const MARGIN = 0.02

const source = process.argv[2]
if (!source) throw new Error('Give the path of an .osm.pbf extract, e.g. finland-latest.osm.pbf')

const names = (await readdir(DIRECTORY)).filter((name) => /^\d+\.json$/.test(name))
const cities = await Promise.all(
  names.map(async (name) => JSON.parse(await readFile(join(DIRECTORY, name), 'utf8'))),
)
const boxes = Object.fromEntries(
  cities.map(({ code, bbox: [west, south, east, north] }) => [
    code,
    [west - MARGIN * 2, south - MARGIN, east + MARGIN * 2, north + MARGIN],
  ]),
)

const temporary = await mkdtemp(join(tmpdir(), 'city-pois-'))
let elements
try {
  await writeFile(join(temporary, 'boxes.json'), JSON.stringify(boxes))
  execFileSync(
    'python3',
    [
      resolve('scripts/extract-osm-pois.py'),
      resolve(source),
      join(temporary, 'boxes.json'),
      join(temporary, 'elements.json'),
    ],
    { stdio: 'inherit' },
  )
  elements = JSON.parse(await readFile(join(temporary, 'elements.json'), 'utf8'))
} finally {
  await rm(temporary, { recursive: true, force: true })
}

for (const city of cities) {
  const outlines = city.postal.features.map((feature) => feature.geometry)
  const corners = outlines.flatMap(({ type, coordinates }) =>
    coordinates.flat(type === 'Polygon' ? 1 : 2),
  )
  // Longitude degrees are about half as long as latitude degrees here.
  const near = ([lon, lat]) =>
    corners.some(([x, y]) => ((lon - x) / 2) ** 2 + (lat - y) ** 2 <= MARGIN ** 2)
  const isInside = (point) =>
    outlines.some((outline) => pointInGeometry(point, outline)) || near(point)

  const features = sortFeatures(
    elements[city.code].flatMap((element) => featureFor(element, isInside) ?? []),
  )
  const collection = {
    type: 'FeatureCollection',
    generatedAt: new Date().toISOString(),
    source: {
      label: 'OpenStreetMap contributors, Geofabrik extract',
      url: 'https://www.openstreetmap.org/copyright',
      licence: 'ODbL 1.0',
    },
    features,
  }
  await writeFile(
    join(DIRECTORY, `${city.code}-pois.geojson`),
    `${JSON.stringify(collection)}\n`,
    'utf8',
  )
  console.log(`City ${city.code}: ${features.length} places`)
}
