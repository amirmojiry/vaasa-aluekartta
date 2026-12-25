/** The buildings at a street address, asked live from Finland's Ryhti register (Syke, CC BY 4.0). */

const COLLECTIONS =
  'https://paikkatiedot.ymparisto.fi/geoserver/ryhti_building/ogc/features/v1/collections'
export const BUILDING_SOURCE = 'https://ryhti.syke.fi/'
const MOST_BUILDINGS = 3

export interface Building {
  /** Codes of the register's own lists; null where nothing is recorded. */
  purpose: string | null
  heatingSource: string | null
  heatingMethod: string | null
  completed: number | null
  storeys: number | null
  dwellings: number | null
}

/**
 * Street and house number in a geocoder's label, such as "Cafe, 5, Hämeenkatu, …"
 * (Nominatim) or "Hämeenkatu 5 B, 33100, Tampere" (Photon). Null without a number.
 */
export function streetAndNumber(label: string): { street: string; number: number } | null {
  const parts = label.split(',').map((part) => part.trim())
  for (const [index, part] of parts.slice(0, 3).entries()) {
    const joined = /^(\D{2,}?)\s+(\d{1,4})(?!\d)/u.exec(part)
    if (joined) return { street: joined[1]!, number: Number(joined[2]) }
    const alone = /^(\d{1,4})(?:\s*[a-zA-ZåäöÅÄÖ])?$/u.exec(part)
    const next = parts[index + 1]
    if (alone && next) return { street: next, number: Number(alone[1]) }
  }
  return null
}

type Properties = Record<string, string | number | null>

async function items(collection: string, filter: string): Promise<Properties[]> {
  const query = new URLSearchParams({
    f: 'application/json',
    limit: '50',
    filter,
    'filter-lang': 'cql-text',
  })
  const response = await fetch(`${COLLECTIONS}/${collection}/items?${query}`)
  if (!response.ok) throw new Error(`Ryhti returned HTTP ${response.status}`)
  const body = (await response.json()) as { features: Array<{ properties: Properties }> }
  return body.features.map((feature) => feature.properties)
}

const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`
const code = (uri: string | number | null | undefined) =>
  typeof uri === 'string' ? (uri.split('/').at(-1) ?? null) : null
const count = (value: string | number | null | undefined) =>
  typeof value === 'number' && value > 0 ? value : null

/** Homes come first; sheds and saunas are not what an address is asked about. */
export function mainBuildings(records: Properties[]): Building[] {
  const standing = records
    .filter((record) => !record.demolition_date)
    .map((record) => ({
      purpose: code(record.main_purpose),
      heatingSource: code(record.heating_energy_source),
      heatingMethod: code(record.heating_method),
      completed:
        typeof record.completion_date === 'string'
          ? Number(record.completion_date.slice(0, 4))
          : null,
      storeys: count(record.number_of_storeys),
      dwellings: count(record.apartment_count),
    }))
  const homes = standing.filter((building) => building.dwellings)
  const chosen = homes.length
    ? homes
    : standing.filter((building) => building.purpose !== '03' && building.purpose !== '04')
  return chosen.sort((a, b) => (b.dwellings ?? 0) - (a.dwellings ?? 0)).slice(0, MOST_BUILDINGS)
}

export async function fetchBuildings(
  street: string,
  number: number,
  municipality: string,
): Promise<Building[]> {
  const name = quoted(street)
  const addresses = await items(
    'open_address',
    `(address_name_fin=${name} OR address_name_swe=${name}) AND number_part_of_address_number=${number} AND municipality_number=${quoted(municipality)}`,
  )
  const keys = [...new Set(addresses.flatMap((item) => item.building_key ?? []))]
  if (!keys.length) return []
  return mainBuildings(
    await items(
      'open_building',
      `building_key IN (${keys.map((key) => quoted(String(key))).join(',')})`,
    ),
  )
}
