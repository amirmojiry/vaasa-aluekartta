/** Photon (photon.komoot.io) tolerates typos, which Nominatim does not. */
import type { GeocodedAddress } from '@/domain/addressSearch'

const PHOTON_SEARCH_URL = 'https://photon.komoot.io/api/'
/** A slow extra service must not leave the search button waiting. */
const TIMEOUT_MS = 8000

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] }
  properties?: {
    name?: string
    street?: string
    housenumber?: string
    postcode?: string
    city?: string
  }
}

export interface PhotonPlace extends GeocodedAddress {
  /** Street and place names, for checking that a fuzzy hit resembles the query. */
  names: string[]
}

export function parsePhotonFeatures(query: string, features: PhotonFeature[]): PhotonPlace[] {
  return features.flatMap((feature) => {
    const [lon, lat] = feature.geometry?.coordinates ?? []
    const { name, street, housenumber, postcode, city } = feature.properties ?? {}
    const line = [name, [street, housenumber].filter(Boolean).join(' ')].filter(Boolean)
    if (!line.length || !Number.isFinite(lat) || !Number.isFinite(lon)) return []
    return [
      {
        query,
        displayName: [...line, postcode, city].filter(Boolean).join(', '),
        lat: lat!,
        lon: lon!,
        houseNumber: housenumber,
        names: [street, name].filter((value): value is string => Boolean(value)),
      },
    ]
  })
}

/** `bbox` is "minLon,minLat,maxLon,maxLat". Failures give no suggestions, never an error. */
export async function searchPhoton(query: string, bbox: string | null): Promise<PhotonPlace[]> {
  const params = new URLSearchParams({ q: query, limit: '10' })
  if (bbox) params.set('bbox', bbox)
  try {
    const response = await fetch(`${PHOTON_SEARCH_URL}?${params.toString()}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return []
    const payload = (await response.json()) as { features?: PhotonFeature[] }
    return parsePhotonFeatures(query, payload.features ?? [])
  } catch {
    return []
  }
}

/** Photon lists every business in a building; offer each address once, plain address first. */
export function uniqueAddresses(places: PhotonPlace[]): PhotonPlace[] {
  const unique = new Map<string, PhotonPlace>()
  for (const place of [...places].sort((a, b) => a.names.length - b.names.length)) {
    const key = place.houseNumber
      ? `${place.names[0]} ${place.houseNumber} ${place.municipality ?? ''}`
      : place.displayName
    if (!unique.has(key)) unique.set(key, place)
  }
  return [...unique.values()]
}
