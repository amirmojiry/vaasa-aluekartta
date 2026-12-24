import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]
const OUTPUT = resolve('public/data/vaasa-streets.json')
// Area id of an OSM relation is 3600000000 + relation id; these are Vaasa's major areas.
const config = await readFile(resolve('src/config/areas.ts'), 'utf8')
const areaIds = [...config.matchAll(/^ {2}relationId: (\d+),$/gm)].map(
  ([, id]) => 3_600_000_000 + Number(id),
)
if (areaIds.length !== 12) throw new Error(`Expected 12 major areas, found ${areaIds.length}`)

const query = `[out:json][timeout:90];
area(id:${areaIds.join(',')})->.vaasa;
way(area.vaasa)["highway"]["name"];
out tags;`

async function fetchStreets() {
  for (const url of OVERPASS_URLS) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': 'vaasa-aluekartta-streets/1.0' },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(100_000),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const { elements } = await response.json()
      const names = elements.flatMap(({ tags }) =>
        [tags?.name, tags?.['name:fi'], tags?.['name:sv']].filter(Boolean),
      )
      if (names.length) return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'fi'))
      throw new Error('empty response')
    } catch (error) {
      console.warn(`Street names from ${url} failed: ${error.message}`)
    }
  }
  return null
}

const streets = await fetchStreets()
// Suggestions are optional, so an Overpass outage must not block a deployment.
if (streets) {
  const data = {
    generatedAt: new Date().toISOString(),
    source: 'OpenStreetMap contributors',
    licence: 'ODbL 1.0',
    streets,
  }
  await writeFile(OUTPUT, `${JSON.stringify(data)}\n`)
  console.log(`Street snapshot updated: ${streets.length} names.`)
} else {
  console.warn('Street snapshot not updated; misspelled addresses will get fewer suggestions.')
}
