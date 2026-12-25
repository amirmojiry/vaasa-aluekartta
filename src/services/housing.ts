/** Sale prices and rents around an address, from `npm run housing:update`. */

/** Price per square metre and the number of sales behind it. */
type Sale = [number, number | null]

export interface HousingSnapshot {
  price: {
    year: number
    municipalYear: number
    sourceUrl: string
    postal: Record<string, Record<string, Sale>>
    municipality: Record<string, Record<string, Sale>>
  }
  rent: {
    quarter: string
    sourceUrl: string
    areas: Record<string, Record<string, number>>
    regionOf: Record<string, string>
  }
}

export type HomeKind = 'one' | 'two' | 'three' | 'terraced' | 'blocks' | 'all'

/** A typical size, only to turn a price per square metre into an amount one can picture. */
export const EXAMPLE_SIZE: Record<HomeKind, number> = {
  one: 30,
  two: 50,
  three: 75,
  terraced: 90,
  blocks: 50,
  all: 50,
}

const POSTAL_KINDS = { '1': 'one', '2': 'two', '3': 'three', '5': 'terraced' } as const
const MUNICIPAL_KINDS = { '3': 'blocks', '1': 'terraced', '0': 'all' } as const
const RENT_KINDS = { '1': 'one', '2': 'two', '3': 'three', SSS: 'all' } as const

export interface HousingFigures {
  sales: {
    scope: 'postal' | 'municipality'
    year: number
    rows: Array<{ kind: HomeKind; perMetre: number; sales: number | null }>
  } | null
  rents: {
    scope: 'municipality' | 'region' | 'country'
    quarter: string
    rows: Array<{ kind: HomeKind; perMetre: number }>
  } | null
}

function saleRows(types: Record<string, Sale> | undefined, kinds: Record<string, HomeKind>) {
  return Object.entries(kinds).flatMap(([code, kind]) => {
    const found = types?.[code]
    return found ? [{ kind, perMetre: found[0], sales: found[1] }] : []
  })
}

/** The most local figures published: each falls back to a wider area, which is named. */
export function housingFigures(
  data: HousingSnapshot,
  postalCode: string,
  municipality: string,
): HousingFigures {
  const local = saleRows(data.price.postal[postalCode], POSTAL_KINDS)
  const town = saleRows(data.price.municipality[municipality], MUNICIPAL_KINDS)
  const sales: HousingFigures['sales'] = local.length
    ? { scope: 'postal', year: data.price.year, rows: local }
    : town.length
      ? { scope: 'municipality', year: data.price.municipalYear, rows: town }
      : null

  const areas = [
    ['municipality', municipality],
    ['region', data.rent.regionOf[municipality] ?? ''],
    ['country', 'SSS'],
  ] as const
  let rents: HousingFigures['rents'] = null
  for (const [scope, code] of areas) {
    const found = data.rent.areas[code]
    if (!found) continue
    const rows = Object.entries(RENT_KINDS).flatMap(([key, kind]) => {
      const perMetre = found[key]
      return perMetre === undefined ? [] : [{ kind, perMetre }]
    })
    rents = { scope, quarter: data.rent.quarter, rows }
    break
  }
  return { sales, rents }
}

let snapshot: Promise<HousingSnapshot> | null = null

export function fetchHousing(): Promise<HousingSnapshot> {
  if (!snapshot) {
    snapshot = fetch(`${import.meta.env.BASE_URL}data/housing.json`, { cache: 'no-cache' }).then(
      (response) => {
        if (!response.ok) throw new Error(`Housing snapshot returned HTTP ${response.status}`)
        return response.json() as Promise<HousingSnapshot>
      },
    )
    // A failed download must not be remembered.
    snapshot.catch(() => (snapshot = null))
  }
  return snapshot
}
