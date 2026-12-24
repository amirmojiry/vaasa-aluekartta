/**
 * One file per supported city besides Vaasa: its postal code areas (Paavo), and the
 * municipality-wide mother tongues and 2023 parliamentary election result.
 * The output is committed; run `npm run cities:update` when a new release is out.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { livingMetrics } from './lib/paavo-living.mjs'
import { normalizedMetrics, postalCode } from './lib/paavo-metrics.mjs'

const CITY_CODES = ['743', '837']
const WFS_URL = 'https://geo.stat.fi/geoserver/postialue/wfs'
const PXWEB_URL = 'https://pxdata.stat.fi/PXWeb/api/v1/en/StatFin'
const LANGUAGE_URL = `${PXWEB_URL}/vaerak/11rm.px`
const ELECTION_URL = `${PXWEB_URL}/evaa/13sw.px`
const ELECTION_YEAR = 2023
const OUTPUT = resolve('public/data/cities')
/** About ten metres: invisible when asking which area an address is in. */
const TOLERANCE = 0.0001

async function json(url, options) {
  const response = await fetch(url, options)
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
  return response.json()
}

const metadata = (url) => json(url)

function labels(meta, code) {
  const variable = meta.variables.find((item) => item.code === code)
  return new Map(variable.values.map((value, index) => [value, variable.valueTexts[index]]))
}

/** Returns a lookup from the chosen values of each variable to the single measured value. */
async function table(url, selection) {
  const payload = await json(url, {
    method: 'POST',
    body: JSON.stringify({
      query: Object.entries(selection).map(([code, values]) => ({
        code,
        selection: { filter: 'item', values },
      })),
      response: { format: 'json' },
    }),
  })
  const keys = payload.columns.filter((column) => column.type !== 'c').map((column) => column.code)
  return payload.data.map((row) => ({
    ...Object.fromEntries(keys.map((key, index) => [key, row.key[index]])),
    // Missing values stay missing.
    value: Number.isFinite(Number(row.values[0])) ? Number(row.values[0]) : null,
  }))
}

async function languages(city) {
  const meta = await metadata(LANGUAGE_URL)
  const year = [...labels(meta, 'timeperiod_y').keys()].at(-1)
  const rows = await table(LANGUAGE_URL, {
    alue_23_20260101: [`KU${city}`],
    kieli_15_20180102: ['SSS', 'fi', 'sv'],
    sukupuoli_9_20180101: ['SSS'],
    timeperiod_y: [year],
  })
  const count = (language) => rows.find((row) => row.kieli_15_20180102 === language)?.value
  const [total, fi, sv] = ['SSS', 'fi', 'sv'].map(count)
  if (!total || fi == null || sv == null) throw new Error(`No mother tongue data for ${city}`)
  return {
    year: Number(year),
    finnish: (fi / total) * 100,
    swedish: (sv / total) * 100,
    other: ((total - fi - sv) / total) * 100,
    sourceUrl: LANGUAGE_URL,
  }
}

async function election(city) {
  const meta = await metadata(ELECTION_URL)
  const municipality = [...labels(meta, 'kunta_109_20230101')].find(([, text]) =>
    text.startsWith(`KU${city} `),
  )?.[0]
  if (!municipality) throw new Error(`No election area for ${city}`)
  const parties = labels(meta, 'puolue_19_20230101')
  const rows = await table(ELECTION_URL, {
    timeperiod_y: [String(ELECTION_YEAR)],
    sukupuoli_9_20180101: ['SSS'],
    puolue_19_20230101: [...parties.keys()].filter((code) => code !== 'SSS'),
    kunta_109_20230101: [municipality],
    contentscode: ['evaa_osuus_aanista'],
  })
  return {
    year: ELECTION_YEAR,
    sourceUrl: ELECTION_URL,
    parties: rows
      .filter((row) => row.value)
      .map((row) => ({ code: parties.get(row.puolue_19_20230101), percent: row.value }))
      .sort((left, right) => right.percent - left.percent),
  }
}

function distanceToSegment([x, y], [x1, y1], [x2, y2]) {
  const dx = x2 - x1
  const dy = y2 - y1
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy)
}

/** Douglas–Peucker; a ring that would collapse is kept as it was. */
function simplify(ring) {
  const keep = new Set([0, ring.length - 1])
  const stack = [[0, ring.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    let worst = 0
    let index = -1
    for (let i = first + 1; i < last; i += 1) {
      const distance = distanceToSegment(ring[i], ring[first], ring[last])
      if (distance > worst) [worst, index] = [distance, i]
    }
    if (worst <= TOLERANCE) continue
    keep.add(index)
    stack.push([first, index], [index, last])
  }
  const round = ([x, y]) => [Number(x.toFixed(5)), Number(y.toFixed(5))]
  return (keep.size < 4 ? ring : ring.filter((_, index) => keep.has(index))).map(round)
}

function simplifyGeometry({ type, coordinates }) {
  const polygon = (rings) => rings.map(simplify)
  return { type, coordinates: type === 'Polygon' ? polygon(coordinates) : coordinates.map(polygon) }
}

async function latestRelease() {
  const response = await fetch(`${WFS_URL}?service=WFS&version=2.0.0&request=GetCapabilities`)
  if (!response.ok) throw new Error(`Paavo capabilities returned HTTP ${response.status}`)
  const xml = await response.text()
  return Math.max(...[...xml.matchAll(/pno_tilasto_(\d{4})/g)].map((match) => Number(match[1])))
}

async function postalAreas(city, releaseYear) {
  const url = new URL(WFS_URL)
  url.search = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'GetFeature',
    typeNames: `postialue:pno_tilasto_${releaseYear}`,
    outputFormat: 'application/json',
    srsName: 'EPSG:4326',
    cql_filter: `kunta='${city}'`,
  }).toString()
  const payload = await json(url)
  const features = payload.features.map((feature) => ({
    type: 'Feature',
    properties: {
      code: postalCode(feature.properties),
      name_fi: String(feature.properties.nimi),
      name_sv: String(feature.properties.namn ?? feature.properties.nimi),
      statistics_year: releaseYear - 2,
      municipality: city,
      ...normalizedMetrics(feature.properties),
      ...livingMetrics(feature.properties),
    },
    geometry: simplifyGeometry(feature.geometry),
  }))
  if (!features.length) throw new Error(`No postal code areas for ${city}`)
  return { releaseYear, statisticsYear: releaseYear - 2, sourceUrl: url.href, features }
}

function boundingBox(features) {
  const points = features.flatMap(({ geometry }) =>
    geometry.coordinates.flat(geometry.type === 'Polygon' ? 1 : 2),
  )
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

await mkdir(OUTPUT, { recursive: true })
const releaseYear = await latestRelease()
for (const city of CITY_CODES) {
  const postal = await postalAreas(city, releaseYear)
  const data = {
    generatedAt: new Date().toISOString(),
    licence: 'CC BY 4.0',
    code: city,
    bbox: boundingBox(postal.features),
    postal,
    language: await languages(city),
    election: await election(city),
  }
  await writeFile(resolve(OUTPUT, `${city}.json`), `${JSON.stringify(data)}\n`)
  console.log(`City ${city}: ${postal.features.length} postal code areas`)
}
