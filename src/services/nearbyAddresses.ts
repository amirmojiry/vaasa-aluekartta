/** Addresses around a point, asked live from Finland's Ryhti register (Syke, CC BY 4.0). */
import type { Point } from './coordinates'

const ADDRESSES =
  'https://paikkatiedot.ymparisto.fi/geoserver/ryhti_building/ogc/features/v1/collections/open_address/items'
export const SEARCH_RADIUS = 100
const MOST_SHOWN = 8
const METRES_PER_DEGREE = 111_320

export interface NearbyAddress extends Point {
  label: string
  metres: number
}

export interface AddressFeature {
  geometry: { coordinates: number[] } | null
  properties: Record<string, string | number | null>
}

const titled = (name: string) =>
  name.toLocaleLowerCase('fi').replace(/(^|[\s-])\p{L}/gu, (first) => first.toLocaleUpperCase('fi'))

function labelOf(properties: AddressFeature['properties']): string | null {
  const street = properties.address_fin || properties.address_swe
  const town = properties.postal_office_fin || properties.postal_office_swe
  return street
    ? [street, properties.postal_code, town && titled(String(town))].filter(Boolean).join(', ')
    : null
}

/** One entry per address, nearest first, within the radius. */
export function nearest(features: AddressFeature[], point: Point): NearbyAddress[] {
  const found = new Map<string, NearbyAddress>()
  const east = METRES_PER_DEGREE * Math.cos((point.lat * Math.PI) / 180)
  for (const { geometry, properties } of features) {
    const label = labelOf(properties)
    const [lon, lat] = geometry?.coordinates ?? []
    if (!label || lat === undefined || lon === undefined) continue
    const metres = Math.hypot((lat - point.lat) * METRES_PER_DEGREE, (lon - point.lon) * east)
    const known = found.get(label)
    if (metres <= SEARCH_RADIUS && (!known || metres < known.metres))
      found.set(label, { label, lat, lon, metres })
  }
  return [...found.values()].sort((a, b) => a.metres - b.metres).slice(0, MOST_SHOWN)
}

export async function fetchNearbyAddresses(point: Point): Promise<NearbyAddress[]> {
  const north = SEARCH_RADIUS / METRES_PER_DEGREE
  const east = north / Math.cos((point.lat * Math.PI) / 180)
  const query = new URLSearchParams({
    f: 'application/json',
    limit: '1000',
    bbox: [point.lon - east, point.lat - north, point.lon + east, point.lat + north].join(','),
  })
  const response = await fetch(`${ADDRESSES}?${query}`)
  if (!response.ok) throw new Error(`Ryhti returned HTTP ${response.status}`)
  return nearest(((await response.json()) as { features: AddressFeature[] }).features, point)
}

/**
 * A numbered street of a municipality, by either of its names. The register knows house
 * numbers that the map search lacks. Null when it has no such address.
 */
export async function findRegisteredAddress(
  street: string,
  number: number,
  municipality: string,
): Promise<{ label: string; lat: number; lon: number } | null> {
  const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`
  const name = quoted(street)
  const query = new URLSearchParams({
    f: 'application/json',
    limit: '1',
    filter: `(address_name_fin=${name} OR address_name_swe=${name}) AND number_part_of_address_number=${number} AND municipality_number=${quoted(municipality)}`,
    'filter-lang': 'cql-text',
  })
  const response = await fetch(`${ADDRESSES}?${query}`)
  if (!response.ok) throw new Error(`Ryhti returned HTTP ${response.status}`)
  const [found] = ((await response.json()) as { features: AddressFeature[] }).features
  const label = found && labelOf(found.properties)
  const [lon, lat] = found?.geometry?.coordinates ?? []
  return label && lat !== undefined && lon !== undefined ? { label, lat, lon } : null
}
