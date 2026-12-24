/**
 * Snapshots for every Finnish municipality in public/data/municipalities:
 * postal code areas (Paavo), mother tongues and the 2023 parliamentary election, the
 * nationwide values that addresses are ranked against, and nearby places.
 *
 * Usage: npm run finland:update -- [finland-latest.osm.pbf]
 * Places need an OpenStreetMap extract and Python with `pip install osmium`; without
 * a file the committed place snapshots are left as they are. The output is committed.
 */
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { boundingBox, simplifyGeometry } from './lib/geometry.mjs'
import { featureFor, sortFeatures } from './lib/osm-pois.mjs'
import { livingMetrics } from './lib/paavo-living.mjs'
import { normalizedMetrics, postalCode } from './lib/paavo-metrics.mjs'
import { placeAssigner } from './lib/place-index.mjs'

const WFS_URL = 'https://geo.stat.fi/geoserver/postialue/wfs'
const PXWEB = 'https://pxdata.stat.fi/PXWeb/api/v1'
const LANGUAGE_TABLE = 'StatFin/vaerak/11rm.px'
const ELECTION_TABLE = 'StatFin/evaa/13sw.px'
const ELECTION_YEAR = 2023
const OUTPUT = resolve('public/data/municipalities')
/** About ten metres. */
const TOLERANCE = 0.0001
/** Areas with fewer residents are not ranked, as on the address page. */
const MIN_POPULATION = 150
const NATIONAL_METRICS = {
  population: 'population',
  income: 'average_income',
  students: 'student_share',
  unemployed: 'unemployed_share',
  employed: 'employed_share',
  mean_age: 'mean_age',
  children_share: 'children_share',
  seniors_share: 'seniors_share',
  family_household_share: 'family_household_share',
  single_household_share: 'single_household_share',
  rented_share: 'rented_share',
  dwelling_size: 'dwelling_size',
  flat_share: 'flat_share',
}

async function request(url, options) {
  const response = await fetch(url, options)
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
  return response
}
const json = async (url, options) => (await request(url, options)).json()
const save = (name, value) => writeFile(join(OUTPUT, name), `${JSON.stringify(value)}\n`, 'utf8')

async function labels(language, table) {
  const meta = await json(`${PXWEB}/${language}/${table}`)
  return new Map(
    meta.variables.map((variable) => [
      variable.code,
      new Map(variable.values.map((value, index) => [value, variable.valueTexts[index]])),
    ]),
  )
}

async function query(table, selection) {
  const payload = await json(`${PXWEB}/en/${table}`, {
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
    value: statValue(row.values[0]),
  }))
}

/** Statistics Finland writes "-" for none; ".." and the like are missing and stay missing. */
function statValue(text) {
  if (text === '-') return 0
  return Number.isFinite(Number(text)) ? Number(text) : null
}

async function postalAreas() {
  const xml = await (
    await request(`${WFS_URL}?service=WFS&version=2.0.0&request=GetCapabilities`)
  ).text()
  const releaseYear = Math.max(
    ...[...xml.matchAll(/pno_tilasto_(\d{4})/g)].map((match) => Number(match[1])),
  )
  const url = new URL(WFS_URL)
  url.search = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'GetFeature',
    typeNames: `postialue:pno_tilasto_${releaseYear}`,
    outputFormat: 'application/json',
    srsName: 'EPSG:4326',
  }).toString()
  const { features } = await json(url)
  const areas = features.map((feature) => {
    const municipality = String(feature.properties.kunta)
    return {
      municipality,
      geometry: simplifyGeometry(feature.geometry, TOLERANCE),
      properties: {
        code: postalCode(feature.properties),
        name_fi: String(feature.properties.nimi),
        name_sv: String(feature.properties.namn ?? feature.properties.nimi),
        statistics_year: releaseYear - 2,
        municipality,
        ...normalizedMetrics(feature.properties),
        ...livingMetrics(feature.properties),
      },
    }
  })
  return { areas, releaseYear, statisticsYear: releaseYear - 2, sourceUrl: url.href }
}

async function languages(meta) {
  const year = [...meta.get('timeperiod_y').keys()].at(-1)
  const rows = await query(LANGUAGE_TABLE, {
    alue_23_20260101: [...meta.get('alue_23_20260101').keys()],
    kieli_15_20180102: ['SSS', 'fi', 'sv'],
    sukupuoli_9_20180101: ['SSS'],
    timeperiod_y: [year],
  })
  const counts = new Map()
  for (const row of rows) {
    const code = row.alue_23_20260101.replace('KU', '')
    counts.set(code, { ...counts.get(code), [row.kieli_15_20180102]: row.value })
  }
  return (code) => {
    const { SSS: total, fi, sv } = counts.get(code) ?? {}
    if (!total || fi == null) return null
    // Small counts are confidential; what cannot be known stays missing.
    const share = (value) => (value == null ? null : (value / total) * 100)
    return {
      year: Number(year),
      finnish: share(fi),
      swedish: share(sv),
      other: share(sv == null ? null : total - fi - sv),
      sourceUrl: `${PXWEB}/en/${LANGUAGE_TABLE}`,
    }
  }
}

async function elections() {
  const meta = await labels('en', ELECTION_TABLE)
  const parties = meta.get('puolue_19_20230101')
  // The table lists the municipalities of 2023, as "KU905 Vaasa".
  const areas = [...meta.get('kunta_109_20230101')].flatMap(([value, text]) => {
    const match = text.match(/^KU(\d{3}) (?!.*-\d\d$)/)
    return match ? [[value, match[1]]] : []
  })
  const rows = await query(ELECTION_TABLE, {
    timeperiod_y: [String(ELECTION_YEAR)],
    sukupuoli_9_20180101: ['SSS'],
    puolue_19_20230101: [...parties.keys()].filter((code) => code !== 'SSS'),
    kunta_109_20230101: areas.map(([value]) => value),
    contentscode: ['evaa_osuus_aanista'],
  })
  const byArea = Map.groupBy(rows, (row) => row.kunta_109_20230101)
  const results = new Map(
    areas.map(([value, code]) => [
      code,
      (byArea.get(value) ?? [])
        .filter((row) => row.value)
        .map((row) => ({ code: parties.get(row.puolue_19_20230101), percent: row.value }))
        .sort((left, right) => right.percent - left.percent),
    ]),
  )
  return (code) => {
    const list = results.get(code)
    return list?.length
      ? { year: ELECTION_YEAR, sourceUrl: `${PXWEB}/en/${ELECTION_TABLE}`, parties: list }
      : null
  }
}

/** Only what the address page reads, to keep the files small. */
function slim({ geometry, properties }) {
  const { id, category, name, names, osmType, osmId } = properties
  return {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: geometry.coordinates.map((value) => Number(value.toFixed(5))),
    },
    properties: { id, category, name, ...(names ? { names } : {}), osmType, osmId },
  }
}

async function writePlaces(source, areas, codes) {
  const temporary = await mkdtemp(join(tmpdir(), 'finland-places-'))
  let elements
  try {
    await writeFile(join(temporary, 'boxes.json'), JSON.stringify({ fi: [19, 59, 32, 71] }))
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
    elements = JSON.parse(await readFile(join(temporary, 'elements.json'), 'utf8')).fi
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }

  const municipalitiesFor = placeAssigner(areas)
  const places = new Map(codes.map((code) => [code, []]))
  for (const element of elements) {
    const feature = featureFor(element, () => true)
    if (!feature) continue
    for (const code of municipalitiesFor(feature.geometry.coordinates))
      places.get(code).push(slim(feature))
  }
  for (const [code, features] of places) {
    await save(`${code}-pois.geojson`, {
      type: 'FeatureCollection',
      generatedAt: new Date().toISOString(),
      source: {
        label: 'OpenStreetMap contributors, Geofabrik extract',
        url: 'https://www.openstreetmap.org/copyright',
        licence: 'ODbL 1.0',
      },
      features: sortFeatures(features),
    })
  }
  console.log(`Places written for ${places.size} municipalities`)
}

await mkdir(OUTPUT, { recursive: true })
const postal = await postalAreas()
const fi = await labels('fi', LANGUAGE_TABLE)
const sv = await labels('sv', LANGUAGE_TABLE)
const [language, election] = await Promise.all([languages(fi), elections()])
const byMunicipality = Map.groupBy(postal.areas, (area) => area.municipality)
const generatedAt = new Date().toISOString()
const index = []

for (const [code, areas] of byMunicipality) {
  const name = (meta) => meta.get('alue_23_20260101').get(`KU${code}`)
  if (!name(fi)) throw new Error(`No name for municipality ${code}`)
  const bbox = boundingBox(areas.map((area) => area.geometry))
  index.push({ code, fi: name(fi), sv: name(sv) ?? name(fi), bbox })
  await save(`${code}.json`, {
    generatedAt,
    licence: 'CC BY 4.0',
    code,
    bbox,
    postal: {
      releaseYear: postal.releaseYear,
      statisticsYear: postal.statisticsYear,
      sourceUrl: postal.sourceUrl,
      features: areas.map(({ properties, geometry }) => ({
        type: 'Feature',
        properties,
        geometry,
      })),
    },
    language: language(code),
    election: election(code),
  })
}
index.sort((left, right) => left.code.localeCompare(right.code))
await save('index.json', { generatedAt, municipalities: index })

const ranked = postal.areas.filter(({ properties }) => properties.population >= MIN_POPULATION)
await save('national.json', {
  generatedAt,
  releaseYear: postal.releaseYear,
  metrics: Object.fromEntries(
    Object.entries(NATIONAL_METRICS).map(([metric, field]) => [
      metric,
      ranked
        .map(({ properties }) => properties[field])
        .filter((value) => typeof value === 'number')
        .sort((left, right) => left - right),
    ]),
  ),
})
console.log(`${index.length} municipalities, ${postal.areas.length} postal code areas`)

if (process.argv[2]) await writePlaces(process.argv[2], postal.areas, [...byMunicipality.keys()])
