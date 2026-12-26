import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const read = async (name) => JSON.parse(await readFile(resolve('public/data/nation', name), 'utf8'))
function assert(condition, message) {
  if (!condition) throw new Error(`Nation snapshot validation failed: ${message}`)
}

const figures = await read('figures.json')
assert(Object.keys(figures.municipalities).length >= 300, 'too few municipalities in figures')
assert(figures.country.population > 5_000_000, 'country population')

const elections = await read('elections.json')
assert(Object.keys(elections.latest).length >= 290, 'too few municipalities in elections')
assert(
  Object.keys(elections.latest).every((code) => figures.municipalities[code]),
  'election results for a municipality that no longer exists',
)
for (const code of ['091', '905']) {
  const { history, municipal, districts } = await read(`elections/${code}.json`)
  const total = history['2023'].reduce((sum, party) => sum + party.percent, 0)
  assert(total > 98 && total < 102, `${code} shares add up to ${total}`)
  assert(districts.length > 10, `${code} voting districts`)
  assert(municipal['2025']?.length > 3, `${code} municipal elections`)
}

const population = await read('population.json')
assert(
  Object.keys(figures.municipalities).every((code) => population.municipalities[code]?.length),
  'a municipality has no population history',
)

const municipalityMap = await read('map-municipalities.json')
assert(
  municipalityMap.areas.length === Object.keys(figures.municipalities).length,
  'a municipality is missing from the map',
)
const postalMap = await read('map-postal.json')
assert(postalMap.areas.length > 2900, 'too few postal code areas on the map')

console.log('Nation snapshots validated')
