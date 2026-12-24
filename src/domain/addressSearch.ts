import type { PienalueBoundary } from '@/domain/areas'

export interface GeocodedAddress {
  query: string
  displayName: string
  lat: number
  lon: number
  houseNumber?: string
  /** Municipality code, once the point has been placed. */
  municipality?: string
  /** Town name to show when the label may not include it. */
  town?: string
}

export interface LocatedAddress extends GeocodedAddress {
  area: PienalueBoundary | null
}
