import type { PienalueBoundary } from '@/domain/areas'
import type { GeocodedAddress } from '@/domain/addressSearch'
import type { AppLanguage } from '@/i18n'
import { findPienalueForPoint, pointInRings, searchAddressCandidates } from './addressSearch'
import { fetchAreaRecords, fetchPienalueBoundaries } from './boundaryData'
import { AREAS } from '@/config/areas'

const STREETS_URL = `${import.meta.env.BASE_URL}data/vaasa-streets.json`
const MAX_SUGGESTIONS = 5

export interface StreetQuery {
  street: string
  /** House number without the stair letter or flat number. */
  number: string | null
}

/** "Kytömaanpolku 3 B 12, Vaasa" → street "Kytömaanpolku", number "3". */
export function parseStreetQuery(query: string): StreetQuery {
  const line = query.split(',')[0]!.trim().replace(/\s+/g, ' ')
  const match = line.match(/^(.*?\D)\s+(\d+(?:-\d+)?)(?!\d).*$/)
  return match ? { street: match[1]!.trim(), number: match[2]! } : { street: line, number: null }
}

export function matchesHouseNumber(wanted: string | null, found: string | undefined): boolean {
  if (!wanted) return true
  // "3" also accepts "3a" and "1-3" style numbers that contain it, but never "30".
  return Boolean(found?.split(/[-,;/]/).some((part) => parseInt(part, 10) === parseInt(wanted, 10)))
}

function fold(value: string): string {
  return value
    .toLocaleLowerCase('fi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s-]/g, '')
}

/** Edit distance counting a swap of neighbouring letters as one mistake. */
export function editDistance(left: string, right: string): number {
  const rows = Array.from({ length: left.length + 1 }, (_, i) =>
    Array.from({ length: right.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1
      rows[i]![j] = Math.min(
        rows[i - 1]![j]! + 1,
        rows[i]![j - 1]! + 1,
        rows[i - 1]![j - 1]! + cost,
      )
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1])
        rows[i]![j] = Math.min(rows[i]![j]!, rows[i - 2]![j - 2]! + 1)
    }
  }
  return rows[left.length]![right.length]!
}

export function similarStreets(street: string, names: string[]): string[] {
  const wanted = fold(street)
  if (wanted.length < 3) return []
  const allowed = Math.max(1, Math.floor(wanted.length / 4))
  return names
    .flatMap((name) => {
      // Swedish and Finnish spellings of one street are listed separately.
      const candidate = fold(name)
      const distance = candidate.startsWith(wanted) ? 0.5 : editDistance(wanted, candidate)
      return distance <= allowed ? [{ name, distance }] : []
    })
    .sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name, 'fi'))
    .slice(0, MAX_SUGGESTIONS)
    .map((entry) => entry.name)
}

async function fetchStreetNames(): Promise<string[]> {
  try {
    const response = await fetch(STREETS_URL, { cache: 'no-cache' })
    if (!response.ok) return []
    const data = (await response.json()) as { streets?: unknown }
    return Array.isArray(data.streets)
      ? data.streets.filter((name): name is string => typeof name === 'string')
      : []
  } catch {
    return []
  }
}

export type AddressLookup =
  | { kind: 'found'; address: GeocodedAddress }
  /** `places` can be opened directly; `queries` are street names to search again. */
  | { kind: 'suggestions'; places: GeocodedAddress[]; queries: string[] }
  | { kind: 'outside' }
  | { kind: 'notFound' }

async function vaasaTest(boundaries: PienalueBoundary[]) {
  // Some minor areas are unmapped, so a major area alone still counts as Vaasa.
  const majorAreas = await fetchAreaRecords(AREAS)
  const rings = [...majorAreas.values()].flatMap((area) => area.rings)
  return (place: GeocodedAddress) =>
    Boolean(findPienalueForPoint(place.lat, place.lon, boundaries)) ||
    pointInRings(place.lat, place.lon, rings)
}

export async function lookupAddress(query: string, language: AppLanguage): Promise<AddressLookup> {
  const boundaries = await fetchPienalueBoundaries(AREAS)
  const inVaasa = await vaasaTest(boundaries)
  const search = (text: string) => searchAddressCandidates(text, language, boundaries)
  const { street, number } = parseStreetQuery(query)

  const direct = await search(query)
  const local = direct.filter(inVaasa)
  const exact = local.find((place) => matchesHouseNumber(number, place.houseNumber))
  if (exact) return { kind: 'found', address: exact }

  let places: GeocodedAddress[] = []
  if (number) places = (await search(`${street} ${number}, Vaasa`)).filter(inVaasa)
  if (!places.length) places = local
  if (!places.length) places = (await search(`${street}, Vaasa`)).filter(inVaasa)
  if (places.length)
    return { kind: 'suggestions', places: places.slice(0, MAX_SUGGESTIONS), queries: [] }

  const queries = similarStreets(street, await fetchStreetNames())
    .map((name) => (number ? `${name} ${number}` : name))
    // Offering the very text that just failed would send the visitor in circles.
    .filter((suggestion) => suggestion.toLocaleLowerCase('fi') !== query.toLocaleLowerCase('fi'))
  if (queries.length) return { kind: 'suggestions', places: [], queries }
  return { kind: direct.length ? 'outside' : 'notFound' }
}
