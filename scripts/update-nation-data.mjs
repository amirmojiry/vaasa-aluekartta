/**
 * Municipality-level figures for the nationwide statistics, elections and party pages.
 * Writes public/data/nation; the output is committed. Source: Statistics Finland (CC BY 4.0).
 *
 * Usage: npm run nation:update (behind a proxy set NODE_USE_ENV_PROXY=1)
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const PXWEB = 'https://pxdata.stat.fi/PXWeb/api/v1'
const FIGURES = 'Kuntien_avainluvut/2026/142h_al2026_ka_vi.px'
const HISTORY = 'StatFin/evaa/13sw.px'
const DISTRICTS = 'StatFin/evaa/13t2.px'
const YEARS = ['2003', '2007', '2011', '2015', '2019', '2023']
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
  return new Set(Object.keys(table).filter((code) => table[code].population !== null))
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
  const rows = await query(HISTORY, {
    timeperiod_y: YEARS,
    [codeOf(meta, 'sukupuoli')]: ['SSS'],
    [party]: [...partyNames.keys()].filter((code) => code !== 'SSS'),
    [area]: areas.map(([value]) => value),
    contentscode: ['evaa_osuus_aanista'],
  })
  const codes = new Map(areas)
  const history = new Map()
  for (const row of rows) {
    const [percent] = row.values
    if (!percent) continue
    const code = codes.get(row[area])
    const years = history.get(code) ?? history.set(code, {}).get(code)
    ;(years[row.timeperiod_y] ??= []).push({ code: partyNames.get(row[party]), percent })
  }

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
    const own = [...(districts.get(code)?.values() ?? [])]
    for (const district of own) district.parties.sort(byShare)
    own.sort((left, right) => left.code.localeCompare(right.code))
    await save(`elections/${code}.json`, { history: years, districts: own })
    if (code !== 'SSS' && years[YEARS.at(-1)]) {
      latest[code] = Object.fromEntries(years[YEARS.at(-1)].map((p) => [p.code, p.percent]))
    }
  }
  await save('elections.json', {
    generatedAt: new Date().toISOString(),
    year: Number(YEARS.at(-1)),
    sourceUrl: `${PXWEB}/en/${HISTORY}`,
    districtSourceUrl: `${PXWEB}/en/${DISTRICTS}`,
    country: history.get('SSS'),
    latest,
  })
  console.log(`${Object.keys(latest).length} municipalities with election history`)
}

await mkdir(resolve(OUTPUT, 'elections'), { recursive: true })
await elections(await figures())
