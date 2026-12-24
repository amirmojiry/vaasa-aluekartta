import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const DIRECTORY = resolve('public/data/municipalities')

function assert(condition, message) {
  if (!condition) throw new Error(`Municipality snapshot validation failed: ${message}`)
}
const read = async (name) => JSON.parse(await readFile(resolve(DIRECTORY, name), 'utf8'))

const { municipalities } = await read('index.json')
assert(municipalities.length >= 300, `only ${municipalities.length} municipalities`)
const national = await read('national.json')
assert(national.metrics.income.length > 2000, 'nationwide values are incomplete')

let places = 0
for (const { code, fi, bbox } of municipalities) {
  assert(fi, `${code} has no name`)
  assert(bbox?.length === 4 && bbox.every(Number.isFinite), `${code} bbox`)
  const data = await read(`${code}.json`)
  assert(data.postal.features.length, `${code} has no postal code areas`)
  for (const { properties, geometry } of data.postal.features) {
    assert(/^\d{5}$/.test(properties.code), `${code} postal code ${properties.code}`)
    assert(properties.municipality === code, `${properties.code} municipality`)
    assert(['Polygon', 'MultiPolygon'].includes(geometry?.type), `${properties.code} geometry`)
  }
  if (data.language?.swedish != null) {
    const { finnish, swedish, other } = data.language
    assert(Math.abs(finnish + swedish + other - 100) < 0.01, `${code} language shares`)
  }
  if (data.election) {
    const total = data.election.parties.reduce((sum, party) => sum + party.percent, 0)
    assert(total > 98 && total < 102, `${code} party shares add up to ${total}`)
  }
  const collection = await read(`${code}-pois.geojson`)
  assert(collection.source?.licence === 'ODbL 1.0', `${code} places licence`)
  places += collection.features.length
}
assert(places > 100_000, `only ${places} places in the whole country`)

console.log(`Municipality snapshots validated: ${municipalities.length}, ${places} places`)
