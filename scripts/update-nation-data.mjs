/**
 * Municipality-level figures for the nationwide statistics, elections and party pages.
 * Writes public/data/nation; the output is committed. Source: Statistics Finland (CC BY 4.0).
 *
 * Usage: npm run nation:update (behind a proxy set NODE_USE_ENV_PROXY=1)
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const PXWEB = 'https://pxdata.stat.fi/PXWeb/api/v1'
const FIGURES = 'Kuntien_avainluvut/2026/142h_al2026_ka_vi.px'
const HISTORY = 'StatFin/evaa/13sw.px'
const DISTRICTS = 'StatFin/evaa/13t2.px'
const YEARS = ['2003', '2007', '2011', '2015', '2019', '2023']
const MUNICIPAL = 'StatFin/kvaa/14z7.px'
const MUNICIPAL_YEARS = ['2004', '2008', '2012', '2017', '2021', '2025']
const POPULATION = 'StatFin/vaerak/11ra.px'
// Every fifth year keeps the chart readable; the last one is the newest published.
const POPULATION_YEARS = ['1990', '1995', '2000', '2005', '2010', '2015', '2020', '2025']
const FIGURE_CODES = {
  population: 'M411',
  population_change: 'M476',
  children_share: 'M391',
  working_age_share: 'M421',
  seniors_share: 'M478',
  swedish_share: 'M404',
  foreign_citizen_share: 'M410',
  detached_share: 'M62',
  rented_share: 'M70',
  secondary_education_share: 'M488',
  tertiary_education_share: 'M486',
  employment_rate: 'M536',
  unemployment_rate: 'M162',
  pensioner_share: 'M78',
}
const OUTPUT = resolve('public/data/nation')
const BOUNDARIES =
  'https://geo.stat.fi/geoserver/tilastointialueet/wfs?service=WFS&version=2.0.0&request=GetFeature' +
  '&typeNames=tilastointialueet%3Akunta4500k_2026&outputFormat=application%2Fjson&srsName=EPSG%3A4326'
// Order of the values of a postal code area in map-postal.json.
const POSTAL_FIELDS = [
  'population',
  'income',
  'students',
  'unemployed',
  'employed',
  'mean_age',
  'children_share',
  'seniors_share',
  'rented_share',
  'flat_share',
  'dwelling_size',
]
const PROPERTY = {
  income: 'average_income',
  students: 'student_share',
  unemployed: 'unemployed_share',
  employed: 'employed_share',
}

async function request(url, body) {
  const response = await fetch(url, body && { method: 'POST', body: JSON.stringify(body) })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
  return response.json()
}

async function query(table, selection) {
  const payload = await request(`${PXWEB}/en/${table}`, {
    query: Object.entries(selection).map(([code, values]) => ({
      code,
      selection: { filter: 'item', values },
    })),
    response: { format: 'json' },
  })
  const keys = payload.columns.filter((column) => column.type !== 'c').map((column) => column.code)
  const contents = payload.columns.filter((column) => column.type === 'c').map(({ code }) => code)
  return payload.data.map((row) => ({
    contents,
    ...Object.fromEntries(keys.map((key, index) => [key, row.key[index]])),
    // "-" means none; ".." and the like are missing and stay missing.
    values: row.values.map((text) =>
      text === '-' ? 0 : Number.isFinite(Number(text)) ? Number(text) : null,
    ),
  }))
}

const variables = async (table, language = 'en') =>
  new Map(
    (await request(`${PXWEB}/${language}/${table}`)).variables.map((variable) => [
      variable.code,
      new Map(variable.values.map((value, index) => [value, variable.valueTexts[index]])),
    ]),
  )
const codeOf = (meta, part) => [...meta.keys()].find((code) => code.includes(part))
const save = (name, value) => writeFile(resolve(OUTPUT, name), `${JSON.stringify(value)}\n`)

async function figures() {
  const meta = await variables(FIGURES)
  const area = codeOf(meta, 'alue')
  const areas = [...meta.get(area).keys()].filter((code) => /^(SSS|KU\d{3})$/.test(code))
  const rows = await query(FIGURES, {
    [area]: areas,
    contentscode: Object.values(FIGURE_CODES),
  })
  // Each content of the table comes back as its own column.
  const table = {}
  for (const row of rows) {
    const code = row[area].replace('KU', '')
    for (const [index, content] of row.contents.entries()) {
      const metric = Object.keys(FIGURE_CODES).find((key) => FIGURE_CODES[key] === content)
      ;(table[code] ??= {})[metric] = row.values[index]
    }
  }
  if (!table['091']?.population) throw new Error('Key figures are missing Helsinki')
  await save('figures.json', {
    generatedAt: new Date().toISOString(),
    sourceUrl: `${PXWEB}/en/${FIGURES}`,
    country: table.SSS,
    municipalities: Object.fromEntries(Object.entries(table).filter(([code]) => code !== 'SSS')),
  })
  // The table also lists merged municipalities, without figures.
  return new Set(
    Object.keys(table).filter((code) => code !== 'SSS' && table[code].population !== null),
  )
}

/** Rows of votes and shares as municipality → year → parties. */
function byMunicipality(rows, area, party, partyNames, codes) {
  const history = new Map()
  for (const row of rows) {
    const value = (content) => row.values[row.contents.findIndex((name) => name.endsWith(content))]
    const percent = value('osuus_aanista')
    if (!percent) continue
    const code = codes.get(row[area])
    const years = history.get(code) ?? history.set(code, {}).get(code)
    const votes = value('aanet') ?? value('aanet_yht')
    ;(years[row.timeperiod_y] ??= []).push({ code: partyNames.get(row[party]), percent, votes })
  }
  return history
}

async function municipalElections() {
  const meta = await variables(MUNICIPAL)
  const area = codeOf(meta, 'kunta')
  const party = codeOf(meta, 'puolue')
  const partyNames = meta.get(party)
  // "091 Helsinki" is a municipality; "SSS" is the mainland.
  const areas = [...meta.get(area)].flatMap(([value, text]) => {
    const match = text.match(/^(\d{3}) (?!.*-\d\d$)/)
    return match ? [[value, match[1]]] : value === 'SSS' ? [[value, 'SSS']] : []
  })
  const rows = await yearByYear(MUNICIPAL, MUNICIPAL_YEARS, {
    [party]: [...partyNames.keys()].filter((code) => code !== 'SSS'),
    [area]: areas.map(([value]) => value),
    contentscode: ['kvaa-aanet_yht', 'kvaa-osuus_aanista'],
  })
  return byMunicipality(rows, area, party, partyNames, new Map(areas))
}

async function population(current) {
  const meta = await variables(POPULATION)
  const area = codeOf(meta, 'alue')
  const areas = [...meta.get(area).keys()].filter((code) => /^KU\d{3}$/.test(code))
  const rows = await query(POPULATION, {
    [area]: areas,
    timeperiod_y: POPULATION_YEARS,
    contentscode: ['vaerak-vaesto'],
  })
  const municipalities = {}
  for (const row of rows) {
    const code = row[area].replace('KU', '')
    if (!current.has(code)) continue
    ;(municipalities[code] ??= []).push([Number(row.timeperiod_y), row.values[0]])
  }
  await save('population.json', {
    generatedAt: new Date().toISOString(),
    sourceUrl: `${PXWEB}/en/${POPULATION}`,
    municipalities,
  })
}

/** One year at a time: the service refuses answers that are too large. */
async function yearByYear(table, years, selection) {
  const rows = []
  for (const year of years) {
    rows.push(...(await query(table, { timeperiod_y: [year], ...selection })))
  }
  return rows
}

/** `current` lists today's municipalities; ones merged since an election are left out. */
async function elections(current) {
  const meta = await variables(HISTORY)
  const area = codeOf(meta, 'kunta')
  const party = codeOf(meta, 'puolue')
  const partyNames = meta.get(party)
  // "KU091 Helsinki" is a municipality, "SSS" the whole country.
  const areas = [...meta.get(area)].flatMap(([value, text]) => {
    const match = text.match(/^KU(\d{3}) (?!.*-\d\d$)/)
    return match ? [[value, match[1]]] : value === 'SSS' ? [[value, 'SSS']] : []
  })
  const rows = await yearByYear(HISTORY, YEARS, {
    [codeOf(meta, 'sukupuoli')]: ['SSS'],
    [party]: [...partyNames.keys()].filter((code) => code !== 'SSS'),
    [area]: areas.map(([value]) => value),
    contentscode: ['evaa_aanet', 'evaa_osuus_aanista'],
  })
  const history = byMunicipality(rows, area, party, partyNames, new Map(areas))
  const municipal = await municipalElections()

  const fi = await variables(DISTRICTS, 'fi')
  const en = await variables(DISTRICTS)
  const districtArea = codeOf(fi, 'nestys')
  const districtParty = codeOf(en, 'puolue')
  const districtValues = [...fi.get(districtArea).keys()].filter((v) => /^\d{5}\w+$/.test(v))
  const districts = new Map()
  for (let start = 0; start < districtValues.length; start += 300) {
    const rows = await query(DISTRICTS, {
      [districtArea]: districtValues.slice(start, start + 300),
      [codeOf(en, 'sukupuoli')]: ['SSS'],
      [districtParty]: [...en.get(districtParty).keys()].filter((code) => code !== 'SSS'),
      contentscode: ['evaa_osuus_aanista'],
    })
    for (const row of rows) {
      const [percent] = row.values
      if (!percent) continue
      const value = row[districtArea]
      const municipality = value.slice(2, 5)
      const list =
        districts.get(municipality) ?? districts.set(municipality, new Map()).get(municipality)
      const district = list.get(value) ?? {
        code: value.slice(5),
        name: fi
          .get(districtArea)
          .get(value)
          .replace(/^\S+\s+\S+\s+/, '')
          .trim(),
        parties: [],
      }
      district.parties.push({ code: en.get(districtParty).get(row[districtParty]), percent })
      list.set(value, district)
    }
  }

  const byShare = (left, right) => right.percent - left.percent
  const latest = {}
  for (const [code, years] of history) {
    if (code !== 'SSS' && !current.has(code)) continue
    for (const parties of Object.values(years)) parties.sort(byShare)
    const local = municipal.get(code) ?? {}
    for (const parties of Object.values(local)) parties.sort(byShare)
    const own = [...(districts.get(code)?.values() ?? [])]
    for (const district of own) district.parties.sort(byShare)
    own.sort((left, right) => left.code.localeCompare(right.code))
    await save(`elections/${code}.json`, { history: years, municipal: local, districts: own })
    if (code !== 'SSS' && years[YEARS.at(-1)]) {
      latest[code] = Object.fromEntries(years[YEARS.at(-1)].map((p) => [p.code, p.percent]))
    }
  }
  await save('elections.json', {
    generatedAt: new Date().toISOString(),
    year: Number(YEARS.at(-1)),
    sourceUrl: `${PXWEB}/en/${HISTORY}`,
    municipalSourceUrl: `${PXWEB}/en/${MUNICIPAL}`,
    districtSourceUrl: `${PXWEB}/en/${DISTRICTS}`,
    country: history.get('SSS'),
    municipalCountry: municipal.get('SSS'),
    latest,
  })
  console.log(`${Object.keys(latest).length} municipalities with election history`)
}

/** Douglas-Peucker; country-wide maps need only a rough outline. */
function simplify(points, tolerance) {
  const keep = new Set([0, points.length - 1, Math.floor(points.length / 2)])
  const sorted = [...keep].sort((a, b) => a - b)
  const stack = sorted.slice(1).map((last, index) => [sorted[index], last])
  while (stack.length) {
    const [first, last] = stack.pop()
    const [ax, ay] = points[first]
    const [bx, by] = points[last]
    const length = Math.hypot(bx - ax, by - ay)
    let worst = 0
    let at = -1
    for (let i = first + 1; i < last; i++) {
      const [px, py] = points[i]
      const distance = length
        ? Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / length
        : Math.hypot(px - ax, py - ay)
      if (distance > worst) [worst, at] = [distance, i]
    }
    if (worst > tolerance) {
      keep.add(at)
      stack.push([first, at], [at, last])
    }
  }
  const round = (value) => Math.round(value * 1000) / 1000
  return [...keep].sort((a, b) => a - b).map((i) => points[i].map(round))
}

/** Outer rings, without the islets too small to see on a map of the whole country. */
function outline(geometry, tolerance) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  const size = (ring) => {
    const xs = ring.map((point) => point[0])
    const ys = ring.map((point) => point[1])
    return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
  }
  const rings = polygons.map((polygon) => polygon[0]).sort((a, b) => size(b) - size(a))
  return rings
    .filter((ring, index) => index === 0 || size(ring) > tolerance * tolerance * 20)
    .map((ring) => simplify(ring, tolerance))
}

async function maps(current) {
  const { features } = await request(BOUNDARIES)
  const municipalities = features
    .map((feature) => ({
      code: feature.properties.kunta,
      rings: outline(feature.geometry, 0.008),
    }))
    .filter((area) => current.has(area.code))
  if (municipalities.length !== current.size) {
    throw new Error(`Boundaries for ${municipalities.length} of ${current.size} municipalities`)
  }
  await save('map-municipalities.json', { sourceUrl: BOUNDARIES, areas: municipalities })

  // Postal code areas come from the committed municipality snapshots (`finland:update`).
  const directory = resolve('public/data/municipalities')
  const areas = []
  for (const name of (await readdir(directory)).filter((n) => /^\d{3}\.json$/.test(n)).sort()) {
    const { postal } = JSON.parse(await readFile(resolve(directory, name), 'utf8'))
    for (const { properties, geometry } of postal.features) {
      areas.push({
        code: properties.code,
        name: properties.name_fi,
        municipality: properties.municipality,
        values: POSTAL_FIELDS.map((field) => {
          const value = properties[PROPERTY[field] ?? field]
          return typeof value === 'number' ? Math.round(value * 10) / 10 : null
        }),
        rings: outline(geometry, 0.004),
      })
    }
  }
  await save('map-postal.json', { fields: POSTAL_FIELDS, areas })
  console.log(`${municipalities.length} municipality and ${areas.length} postal code outlines`)
}

await mkdir(resolve(OUTPUT, 'elections'), { recursive: true })
const current = await figures()
await elections(current)
await population(current)
await maps(current)
