import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function readJson(relativePath) {
  return JSON.parse(await readFile(resolve(scriptDir, relativePath), 'utf8'))
}

const sum = (votes) => Object.values(votes).reduce((total, value) => total + value, 0)

const [elections, statistics, official] = await Promise.all([
  readJson('../public/data/election-statistics.json'),
  readJson('../public/data/area-statistics.json'),
  readJson('data/parliamentary-2023-districts.json'),
])

const mappedAreas = new Set(Object.keys(statistics.areas))
const datasets = [...Object.entries(elections.areas), ['city', elections.city]]

for (const [key, dataset] of datasets) {
  assert(key === 'city' || mappedAreas.has(key), `Unknown election area ${key}`)
  assert(['exact', 'partial', 'associated'].includes(dataset.coverage), `${key}: bad coverage`)
  assert(dataset.coverage === 'exact' || dataset.note, `${key}: non-exact data needs a note`)
  assert(dataset.sourceUrl?.startsWith('https://'), `${key}: missing source URL`)
  const ids = dataset.events.map((event) => event.id)
  assert(new Set(ids).size === ids.length, `${key}: duplicate election`)
  assert(ids.includes(dataset.featuredLatestId), `${key}: featured election is missing`)
  for (const event of dataset.events) {
    const codes = event.parties.map(([code]) => code)
    assert(new Set(codes).size === codes.length, `${key} ${event.id}: duplicate party`)
    for (const [code, votes, percent] of event.parties) {
      assert(elections.parties[code], `${key} ${event.id}: unknown party ${code}`)
      assert(Number.isInteger(votes) && votes >= 0, `${key} ${event.id} ${code}: bad votes`)
      assert(percent >= 0 && percent <= 100, `${key} ${event.id} ${code}: bad percent`)
    }
  }
}

// The official district pages must add up before any area aggregate is trusted.
for (const [code, district] of Object.entries(official.districts)) {
  assert(sum(district.votes) === district.total, `District ${code} does not match its total`)
}
assert(sum(official.city.votes) === official.city.total, 'City votes do not match the city total')
for (const [party, votes] of Object.entries(official.city.votes)) {
  const listed = Object.values(official.districts).reduce((n, item) => n + item.votes[party], 0)
  assert(listed <= votes, `${party}: districts exceed the city result`)
}

function checkOfficial(key, dataset, expected) {
  const event = dataset?.events.find((item) => item.id === official.eventId)
  assert(event, `${key}: ${official.eventId} is missing`)
  assert(event.parties.length === Object.keys(expected).length, `${key}: incomplete party list`)
  const total = sum(expected)
  for (const [party, votes, percent] of event.parties) {
    assert(votes === expected[party], `${key} ${party}: votes differ from the official result`)
    assert(Math.abs(percent - (votes / total) * 100) < 0.0501, `${key} ${party}: wrong percent`)
  }
}

const majorAreas = [...mappedAreas].filter((key) => key.startsWith('suuralue:'))
for (const key of majorAreas) {
  const districts = official.areas[key]
  assert(districts?.length, `${key}: no voting districts are assigned`)
  const expected = {}
  for (const code of districts) {
    for (const [party, votes] of Object.entries(official.districts[code].votes)) {
      expected[party] = (expected[party] ?? 0) + votes
    }
  }
  checkOfficial(key, elections.areas[key], expected)
}
checkOfficial('city', elections.city, official.city.votes)

console.log(
  `Validated ${datasets.length} election datasets; ${official.eventId} covers ${majorAreas.length} major areas and the city`,
)
