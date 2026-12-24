import type { BoundaryRing } from '@/domain/areas'
import type { PoiCategory, PoiFeature } from '@/domain/pois'
import type { PostalCodeArea } from '@/domain/postal'
import { pointInRings } from '@/services/addressSearch'
import { pointInPostalArea, postalRingsForLeaflet } from '@/services/postalGeometry'

/** Areas with fewer residents than this are not ranked: their shares swing too much. */
export const MIN_POSTAL_POPULATION = 150
export const MIN_MINOR_AREA_POPULATION = 100

/** Walking estimate: street distance is assumed 1.3 × the straight line, at 80 m per minute. */
const DETOUR_FACTOR = 1.3
const WALKING_METRES_PER_MINUTE = 80
const SHORTLIST = 3

export interface RankedValue {
  id: string
  value: number
}

export type Standing = 'highest' | 'lowest' | 'near-highest' | 'near-lowest' | 'middle'

export interface Comparison {
  value: number
  /** 1 = largest value; equal values share a rank. */
  rank: number
  total: number
  median: number
  standing: Standing
}

export function compareAmong(values: RankedValue[], id: string): Comparison | null {
  const own = values.find((entry) => entry.id === id)
  if (!own) return null
  const sorted = values.map((entry) => entry.value).sort((left, right) => left - right)
  const total = sorted.length
  const rank = sorted.filter((value) => value > own.value).length + 1
  const rankFromBottom = sorted.filter((value) => value < own.value).length + 1
  const middle = Math.floor(total / 2)
  const median = total % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2

  let standing: Standing = 'middle'
  // A shortlist only means something when it is a small part of the field.
  if (total > SHORTLIST * 2) {
    if (rank === 1) standing = 'highest'
    else if (rankFromBottom === 1) standing = 'lowest'
    else if (rank <= SHORTLIST) standing = 'near-highest'
    else if (rankFromBottom <= SHORTLIST) standing = 'near-lowest'
  }
  return { value: own.value, rank, total, median, standing }
}

export function distanceMetres(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number,
): number {
  const radians = Math.PI / 180
  const dLat = (toLat - fromLat) * radians
  const dLon = (toLon - fromLon) * radians
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(fromLat * radians) * Math.cos(toLat * radians) * Math.sin(dLon / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}

export function walkingMinutes(straightLineMetres: number): number {
  return Math.max(1, Math.round((straightLineMetres * DETOUR_FACTOR) / WALKING_METRES_PER_MINUTE))
}

export type PlaceKind =
  | 'grocery'
  | 'bus'
  | 'daycare'
  | 'school'
  | 'pharmacy'
  | 'health'
  | 'park'
  | 'sports'
  | 'library'
  | 'cafe'
  | 'train'
  | 'airport'

const GROCERY_SHOP_NAME = /^(k-market|sale)$|market$/i
const PHARMACY_NAME = /apteekki|apotek|pharmacy/i

function inCategory(...categories: PoiCategory[]) {
  return (feature: PoiFeature) => categories.includes(feature.properties.category)
}

export const PLACE_MATCHERS: Record<PlaceKind, (feature: PoiFeature) => boolean> = {
  // Small chains such as K-Market and Sale are tagged as shops, not supermarkets.
  grocery: (feature) =>
    feature.properties.category === 'supermarkets' ||
    (feature.properties.category === 'shopping' && GROCERY_SHOP_NAME.test(feature.properties.name)),
  bus: inCategory('bus-stops'),
  daycare: inCategory('daycare'),
  school: inCategory('schools'),
  pharmacy: (feature) =>
    feature.properties.category === 'healthcare' && PHARMACY_NAME.test(feature.properties.name),
  health: (feature) =>
    feature.properties.category === 'healthcare' && !PHARMACY_NAME.test(feature.properties.name),
  park: inCategory('parks-playgrounds'),
  sports: inCategory('sports'),
  library: inCategory('libraries'),
  cafe: inCategory('cafes', 'restaurants'),
  train: inCategory('train-stations'),
  airport: inCategory('airports'),
}

export interface NearbyPlace {
  kind: PlaceKind
  feature: PoiFeature
  metres: number
  minutes: number
  /** Matching places within one kilometre in a straight line. */
  withinKilometre: number
}

export function nearestPlaces(features: PoiFeature[], lat: number, lon: number): NearbyPlace[] {
  return (Object.keys(PLACE_MATCHERS) as PlaceKind[]).flatMap((kind) => {
    const matches = features
      .filter(PLACE_MATCHERS[kind])
      .map((feature) => {
        const [featureLon, featureLat] = feature.geometry.coordinates
        return { feature, metres: distanceMetres(lat, lon, featureLat, featureLon) }
      })
      .sort((left, right) => left.metres - right.metres)
    const nearest = matches[0]
    if (!nearest) return []
    return [
      {
        kind,
        ...nearest,
        minutes: walkingMinutes(nearest.metres),
        withinKilometre: matches.filter((match) => match.metres <= 1000).length,
      },
    ]
  })
}

/**
 * The Paavo snapshot also holds neighbouring municipalities. A postal area counts as Vaasa
 * when most of a sample grid over it falls inside the city's major areas.
 */
export function isMostlyInside(postal: PostalCodeArea, cityRings: BoundaryRing[]): boolean {
  const points = postalRingsForLeaflet(postal).flat()
  if (!points.length) return false
  const lats = points.map(([lat]) => lat)
  const lons = points.map(([, lon]) => lon)
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
  const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)]
  const steps = 24
  let sampled = 0
  let inside = 0
  for (let row = 0; row < steps; row += 1) {
    for (let column = 0; column < steps; column += 1) {
      const lat = minLat + ((row + 0.5) / steps) * (maxLat - minLat)
      const lon = minLon + ((column + 0.5) / steps) * (maxLon - minLon)
      if (!pointInPostalArea(lat, lon, postal)) continue
      sampled += 1
      if (pointInRings(lat, lon, cityRings)) inside += 1
    }
  }
  return sampled > 0 && inside / sampled > 0.5
}
