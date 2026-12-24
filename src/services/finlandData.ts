/** Committed snapshots of every municipality, from `npm run finland:update`. */
import {
  municipalityFrom,
  type Municipality,
  type MunicipalityEntry,
} from '@/config/municipalities'
import type { InsightMetric } from '@/addressI18n'
import type { PostalCodeCollection } from '@/domain/postal'
import { findPostalCodeForPoint } from './postalGeometry'
import { postalCollectionFrom, type PostalSnapshot } from './postalData'

export interface MunicipalLanguage {
  year: number
  /** Percentages; null when Statistics Finland keeps a small count confidential. */
  finnish: number | null
  swedish: number | null
  other: number | null
  sourceUrl: string
}

export interface MunicipalElection {
  year: number
  sourceUrl: string
  parties: Array<{ code: string; percent: number }>
}

export interface MunicipalityData {
  postal: PostalCodeCollection
  language: MunicipalLanguage | null
  election: MunicipalElection | null
}

/** Sorted values of every ranked postal code area in the country. */
export type NationalValues = Partial<Record<InsightMetric, number[]>>

interface Snapshot {
  postal: PostalSnapshot
  language: MunicipalLanguage | null
  election: MunicipalElection | null
}

const DIRECTORY = `${import.meta.env.BASE_URL}data/municipalities/`
const cache = new Map<string, Promise<unknown>>()

function load<T>(name: string): Promise<T> {
  let data = cache.get(name)
  if (!data) {
    data = fetch(`${DIRECTORY}${name}`, { cache: 'no-cache' }).then((response) => {
      if (!response.ok) throw new Error(`${name} returned HTTP ${response.status}`)
      return response.json()
    })
    cache.set(name, data)
    // A failed download must not be remembered.
    data.catch(() => cache.delete(name))
  }
  return data as Promise<T>
}

export async function fetchMunicipalities(): Promise<Municipality[]> {
  const index = await load<{ municipalities: MunicipalityEntry[] }>('index.json')
  return index.municipalities.map(municipalityFrom)
}

export async function fetchMunicipalityData(code: string): Promise<MunicipalityData> {
  const snapshot = await load<Snapshot>(`${code}.json`)
  return { ...snapshot, postal: postalCollectionFrom(snapshot.postal) }
}

export async function fetchNationalValues(): Promise<NationalValues> {
  return (await load<{ metrics: NationalValues }>('national.json')).metrics
}

/** The municipality a point is in, with its data; null outside every postal code area. */
export async function locate(
  lat: number,
  lon: number,
): Promise<{ municipality: Municipality; data: MunicipalityData } | null> {
  for (const municipality of await fetchMunicipalities()) {
    const [minLon, minLat, maxLon, maxLat] = municipality.bbox
    if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) continue
    const data = await fetchMunicipalityData(municipality.code)
    if (findPostalCodeForPoint(lat, lon, data.postal.areas)) return { municipality, data }
  }
  return null
}
