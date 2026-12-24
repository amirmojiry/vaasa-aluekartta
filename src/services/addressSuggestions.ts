import { municipalityInQuery, VAASA } from '@/config/municipalities'
import type { GeocodedAddress } from '@/domain/addressSearch'
import type { AppLanguage } from '@/i18n'
import { searchAddressCandidates } from './addressSearch'
import { fetchMunicipalities, locate } from './finlandData'
import { searchPhoton, uniqueAddresses, type PhotonPlace } from './photonSearch'

const MAX_SUGGESTIONS = 8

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

const FINLAND_BBOX = '19,59,32,71'

export async function lookupAddress(
  input: string,
  language: AppLanguage,
  /** Municipality of the last address found: searched first, never a limit. */
  preferred: string = VAASA.code,
): Promise<AddressLookup> {
  const municipalities = await fetchMunicipalities()
  const { municipality: named, rest: query } = municipalityInQuery(input, municipalities)
  // Nominatim all but limits itself to a viewbox, so send one only for a named town.
  const viewbox = named?.bbox.join(',') ?? null
  const search = (text: string) => searchAddressCandidates(text, language, viewbox)
  const suffix = named ? `, ${named.names.fi}` : ''

  /** Keeps the results that are in Finland, and in the named town, preferred town first. */
  async function place(candidates: GeocodedAddress[]): Promise<GeocodedAddress[]> {
    const placed: GeocodedAddress[] = []
    for (const candidate of candidates) {
      const found = (await locate(candidate.lat, candidate.lon))?.municipality
      if (!found || (named && found.code !== named.code)) continue
      placed.push({ ...candidate, municipality: found.code, town: found.names[language] })
    }
    return placed.sort(
      (a, b) => Number(b.municipality === preferred) - Number(a.municipality === preferred),
    )
  }

  const { street, number } = parseStreetQuery(query)
  const direct = await search(query.includes(',') ? query : `${query}${suffix}`)
  const local = await place(direct)
  const exact = local.filter((item) => matchesHouseNumber(number, item.houseNumber))
  // The same address in two towns is for the person to choose between.
  if (exact.length && new Set(exact.map((item) => item.municipality)).size === 1)
    return { kind: 'found', address: exact[0]! }

  // Several businesses can share an address; one choice per town is enough.
  // The plain address reads better than whichever business happens to be listed.
  const plain = (item: GeocodedAddress) => Number(/^\d/.test(item.displayName))
  let places = [
    ...new Map(
      [...exact].sort((a, b) => plain(a) - plain(b)).map((item) => [item.municipality, item]),
    ).values(),
  ].sort((a, b) => Number(b.municipality === preferred) - Number(a.municipality === preferred))
  if (!places.length && number) places = await place(await search(`${street} ${number}${suffix}`))
  if (!places.length) places = local
  if (!places.length) places = await place(await search(`${street}${suffix}`))
  if (!places.length) {
    // Both spellings may be wrong, so ask the typo-tolerant service last.
    const wanted = number ? `${street} ${number}` : street
    const fuzzy = (await place(await searchPhoton(wanted, named ? viewbox : FINLAND_BBOX))).filter(
      (item) => similarStreets(street, (item as PhotonPlace).names).length,
    )
    // Prefer the asked building over the rest of its street.
    const building = fuzzy.filter((item) => matchesHouseNumber(number, item.houseNumber))
    places = uniqueAddresses((building.length ? building : fuzzy) as PhotonPlace[])
  }
  if (places.length) {
    const unique = new Map(places.map((item) => [`${item.displayName} ${item.municipality}`, item]))
    return { kind: 'suggestions', places: [...unique.values()].slice(0, MAX_SUGGESTIONS) }
  }
  return { kind: named && direct.length ? 'outside' : 'notFound' }
}
