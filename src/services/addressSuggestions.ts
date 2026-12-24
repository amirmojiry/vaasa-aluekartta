import { cityInQuery, VAASA, type City } from '@/config/cities'
import type { GeocodedAddress } from '@/domain/addressSearch'
import type { AppLanguage } from '@/i18n'
import {
  findPienalueForPoint,
  pointInRings,
  searchAddressCandidates,
  vaasaViewbox,
} from './addressSearch'
import { fetchAreaRecords, fetchPienalueBoundaries } from './boundaryData'
import { fetchCityData } from './cityData'
import { findPostalCodeForPoint } from './postalGeometry'
import { searchPhoton, uniqueAddresses } from './photonSearch'
import { AREAS } from '@/config/areas'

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

export type AddressLookup =
  | { kind: 'found'; address: GeocodedAddress }
  | { kind: 'suggestions'; places: GeocodedAddress[] }
  | { kind: 'outside' }
  | { kind: 'notFound' }

/** Where to search, and whether a result is really in that city. */
interface SearchArea {
  viewbox: string | null
  contains: (place: GeocodedAddress) => boolean
}

async function searchArea(city: City): Promise<SearchArea> {
  if (city !== VAASA) {
    const data = await fetchCityData(city.code)
    return {
      viewbox: data.bbox.join(','),
      contains: (place) => Boolean(findPostalCodeForPoint(place.lat, place.lon, data.postal.areas)),
    }
  }
  // Some minor areas are unmapped, so a major area alone still counts as Vaasa.
  const [boundaries, majorAreas] = await Promise.all([
    fetchPienalueBoundaries(AREAS),
    fetchAreaRecords(AREAS),
  ])
  const rings = [...majorAreas.values()].flatMap((area) => area.rings)
  return {
    viewbox: vaasaViewbox(boundaries),
    contains: (place) =>
      Boolean(findPienalueForPoint(place.lat, place.lon, boundaries)) ||
      pointInRings(place.lat, place.lon, rings),
  }
}

export async function lookupAddress(
  input: string,
  language: AppLanguage,
  selected: City = VAASA,
): Promise<AddressLookup> {
  // A city written in the address wins over the selected one.
  const named = cityInQuery(input)
  const city = named.city ?? selected
  const query = named.rest
  const area = await searchArea(city)
  const search = (text: string) => searchAddressCandidates(text, language, area.viewbox)
  const inCity = area.contains
  const { street, number } = parseStreetQuery(query)
  const cityName = city.names.fi

  // The same street name exists in many towns, so always say which one.
  const direct = await search(query.includes(',') ? query : `${query}, ${cityName}`)
  const local = direct.filter(inCity)
  const exact = local.find((place) => matchesHouseNumber(number, place.houseNumber))
  if (exact) return { kind: 'found', address: exact }

  let places: GeocodedAddress[] = []
  if (number) places = (await search(`${street} ${number}, ${cityName}`)).filter(inCity)
  if (!places.length) places = local
  if (!places.length) places = (await search(`${street}, ${cityName}`)).filter(inCity)
  if (!places.length) {
    // Both spellings may be wrong, so ask the typo-tolerant service last.
    const wanted = number ? `${street} ${number}` : street
    const fuzzy = (await searchPhoton(wanted, area.viewbox))
      .filter(inCity)
      .filter((place) => similarStreets(street, place.names).length)
    // Prefer the asked building over the rest of its street.
    const building = fuzzy.filter((place) => matchesHouseNumber(number, place.houseNumber))
    places = uniqueAddresses(building.length ? building : fuzzy)
  }
  if (places.length) {
    const unique = new Map(places.map((place) => [place.displayName, place]))
    return { kind: 'suggestions', places: [...unique.values()].slice(0, MAX_SUGGESTIONS) }
  }
  return { kind: direct.length ? 'outside' : 'notFound' }
}
