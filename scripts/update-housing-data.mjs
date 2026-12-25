/**
 * Writes public/data/housing.json: sale prices of old flats and terraced houses and rents,
 * from Statistics Finland (CC BY 4.0). Usage: npm run housing:update
 */
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const PXWEB = 'https://pxdata.stat.fi/PxWeb/api/v1/fi/StatFin'
const POSTAL = `${PXWEB}/ashi/13mu.px`
const MUNICIPAL = `${PXWEB}/ashi/13mx.px`
const RENTS = `${PXWEB}/asvu/15fa.px`
const REGIONS =
  'https://geo.stat.fi/geoserver/tilastointialueet/wfs?service=WFS&version=2.0.0&request=GetFeature' +
  '&typeNames=tilastointialueet%3Amaakunta4500k_2026&outputFormat=application%2Fjson&srsName=EPSG%3A4326'

async function request(url, body) {
  const response = await fetch(url, body && { method: 'POST', body: JSON.stringify(body) })
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`)
  return response.json()
}

/** Rows of a table as { variable code: value code, ..., value }; suppressed cells are left out. */
async function table(url, selection) {
  const payload = await request(url, {
    query: Object.entries(selection).map(([code, values]) => ({
      code,
      selection: { filter: 'item', values },
    })),
    response: { format: 'json' },
  })
  const keys = payload.columns.filter((column) => column.type !== 'c')
  const contents = payload.columns.filter((column) => column.type === 'c')
  return payload.data.map((row) => ({
    ...Object.fromEntries(keys.map((column, index) => [column.code, row.key[index]])),
    ...Object.fromEntries(
      contents.map((column, index) => {
        const value = Number(row.values[index])
        return [column.code, Number.isFinite(value) && row.values[index] !== '' ? value : null]
      }),
    ),
  }))
}

async function variables(url) {
  const meta = await request(url)
  return Object.fromEntries(meta.variables.map((item) => [item.code, item.values]))
}

async function prices(url, areaVariable, typeVariable) {
  const meta = await variables(url)
  const year = meta.timeperiod_y.at(-1)
  const rows = await table(url, {
    timeperiod_y: [year],
    [areaVariable]: meta[areaVariable],
    [typeVariable]: meta[typeVariable],
    contentscode: ['keskihinta_aritm_nw', 'lkm_julk20'],
  })
  const areas = {}
  for (const row of rows) {
    if (row.keskihinta_aritm_nw === null) continue
    ;(areas[row[areaVariable]] ??= {})[row[typeVariable]] = [
      row.keskihinta_aritm_nw,
      row.lkm_julk20,
    ]
  }
  return { year: Number(year), areas }
}

/** Latest quarter's average rent per square metre of new, non-subsidised contracts. */
async function rents() {
  const meta = await variables(RENTS)
  const quarter = meta.timeperiod_q.at(-1)
  const rows = await table(RENTS, {
    alue_44_20260101: meta.alue_44_20260101,
    rahoitus_2_20260101: ['1'],
    huoneluku_5_20260101: meta.huoneluku_5_20260101,
    timeperiod_q: [quarter],
    contentscode: ['asvu_keskineliovuokra_u'],
  })
  const areas = {}
  for (const row of rows) {
    if (row.asvu_keskineliovuokra_u === null) continue
    ;(areas[row.alue_44_20260101] ??= {})[row.huoneluku_5_20260101] = row.asvu_keskineliovuokra_u
  }
  return { quarter, areas }
}

function inside([x, y], ring) {
  let found = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) found = !found
  }
  return found
}

function nearest([x, y], outlines) {
  const distance = (item) =>
    item.rings.reduce(
      (least, ring) =>
        ring.reduce((low, [px, py]) => Math.min(low, Math.hypot((px - x) / 2, py - y)), least),
      Infinity,
    )
  return outlines.map((item) => [distance(item), item.code]).sort((a, b) => a[0] - b[0])[0][1]
}

/** The region of each municipality, asked of the middle vertices of its postal code areas. */
async function regions() {
  const { features } = await request(REGIONS)
  const outlines = features.map((feature) => ({
    code: `MK${feature.properties.maakunta}`,
    rings: (feature.geometry.type === 'Polygon'
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates
    ).map((polygon) => polygon[0]),
  }))
  const directory = resolve('public/data/municipalities')
  const found = {}
  for (const name of (await readdir(directory)).filter((item) => /^\d{3}\.json$/.test(item))) {
    const { postal } = JSON.parse(await readFile(resolve(directory, name), 'utf8'))
    const votes = new Map()
    let first = null
    for (const { geometry } of postal.features) {
      const polygon = geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates[0]
      const ring = polygon[0]
      const centre = [0, 1].map((axis) => ring.reduce((sum, p) => sum + p[axis], 0) / ring.length)
      first ??= centre
      // The middle of a shore area can lie in the sea, so points of its edge are asked too.
      for (const point of [centre, ...ring.filter((_, index) => index % 10 === 0)]) {
        const region = outlines.find((item) => item.rings.some((r) => inside(point, r)))
        if (region) votes.set(region.code, (votes.get(region.code) ?? 0) + 1)
      }
    }
    const [best] = [...votes].sort((a, b) => b[1] - a[1])
    // Small islands fall outside the coarse outlines altogether.
    found[name.slice(0, 3)] = best ? best[0] : nearest(first, outlines)
  }
  return found
}

const postal = await prices(POSTAL, 'postinumeroalue_4_20220101', 'talotyyppi_6_20131021')
const municipal = await prices(MUNICIPAL, 'kunta_1_20150101', 'talotyyppi_5_20111209')
const data = {
  generatedAt: new Date().toISOString(),
  licence: 'CC BY 4.0',
  price: {
    year: postal.year,
    municipalYear: municipal.year,
    sourceUrl: POSTAL,
    postal: postal.areas,
    municipality: municipal.areas,
  },
  rent: { ...(await rents()), sourceUrl: RENTS, regionOf: await regions() },
}
await writeFile(resolve('public/data/housing.json'), `${JSON.stringify(data)}\n`)
console.log(
  `${Object.keys(postal.areas).length} postal codes and ${Object.keys(municipal.areas).length} municipalities with prices; ` +
    `${Object.keys(data.rent.areas).length} rent areas (${data.rent.quarter}); ${Object.keys(data.rent.regionOf).length} municipalities placed in a region`,
)
