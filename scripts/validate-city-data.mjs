import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const DIRECTORY = resolve('public/data/cities')

function assert(condition, message) {
  if (!condition) throw new Error(`City snapshot validation failed: ${message}`)
}

const files = (await readdir(DIRECTORY)).filter((name) => name.endsWith('.json'))
const KINDS = ['supermarkets', 'bus-stops', 'schools', 'daycare', 'healthcare', 'parks-playgrounds']
assert(files.length, 'no city files')

for (const name of files) {
  const city = JSON.parse(await readFile(resolve(DIRECTORY, name), 'utf8'))
  assert(name === `${city.code}.json`, `${name} has code ${city.code}`)
  assert(city.bbox?.length === 4 && city.bbox.every(Number.isFinite), `${name} bbox`)
  assert(city.postal.features.length, `${name} has no postal code areas`)
  for (const { properties, geometry } of city.postal.features) {
    assert(/^\d{5}$/.test(properties.code), `${name} postal code ${properties.code}`)
    assert(properties.municipality === city.code, `${properties.code} municipality`)
    assert(['Polygon', 'MultiPolygon'].includes(geometry?.type), `${properties.code} geometry`)
  }
  const { finnish, swedish, other } = city.language
  assert(Math.abs(finnish + swedish + other - 100) < 0.01, `${name} language shares`)
  const total = city.election.parties.reduce((sum, party) => sum + party.percent, 0)
  assert(total > 98 && total < 102, `${name} party shares add up to ${total}`)

  const places = JSON.parse(await readFile(resolve(DIRECTORY, `${city.code}-pois.geojson`), 'utf8'))
  assert(places.source?.licence === 'ODbL 1.0', `${city.code} places licence`)
  for (const kind of KINDS)
    assert(
      places.features.some((feature) => feature.properties.category === kind),
      `${city.code} has no ${kind}`,
    )
}

console.log(`City snapshots validated: ${files.length}`)
