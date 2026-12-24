/** Committed snapshots of the cities that have no data of their own beyond Paavo. */
import { CITIES, VAASA, type City } from '@/config/cities'
import type { PostalCodeCollection } from '@/domain/postal'
import { findPostalCodeForPoint } from './postalGeometry'
import { postalCollectionFrom, type PostalSnapshot } from './postalData'

interface CitySnapshot {
  code: string
  bbox: [number, number, number, number]
  postal: PostalSnapshot
  language: {
    year: number
    finnish: number
    swedish: number
    other: number
    sourceUrl: string
  }
  election: {
    year: number
    sourceUrl: string
    parties: Array<{ code: string; percent: number }>
  }
}

export interface CityData {
  bbox: CitySnapshot['bbox']
  postal: PostalCodeCollection
  language: CitySnapshot['language']
  election: CitySnapshot['election']
}

const cache = new Map<string, Promise<CityData>>()

async function load(code: string): Promise<CityData> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/cities/${code}.json`, {
    cache: 'no-cache',
  })
  if (!response.ok) throw new Error(`City snapshot returned HTTP ${response.status}`)
  const snapshot = (await response.json()) as CitySnapshot
  return {
    bbox: snapshot.bbox,
    postal: postalCollectionFrom(snapshot.postal),
    language: snapshot.language,
    election: snapshot.election,
  }
}

export function fetchCityData(code: string): Promise<CityData> {
  let data = cache.get(code)
  if (!data) {
    data = load(code)
    cache.set(code, data)
    // A failed download must not be remembered.
    data.catch(() => cache.delete(code))
  }
  return data
}

/** Which supported city, other than Vaasa, the point is in. */
export async function findCity(
  lat: number,
  lon: number,
): Promise<{ city: City; data: CityData } | null> {
  for (const city of CITIES) {
    if (city === VAASA) continue
    const data = await fetchCityData(city.code)
    const [minLon, minLat, maxLon, maxLat] = data.bbox
    if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) continue
    if (findPostalCodeForPoint(lat, lon, data.postal.areas)) return { city, data }
  }
  return null
}
