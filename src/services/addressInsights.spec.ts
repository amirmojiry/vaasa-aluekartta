import { describe, expect, it } from 'vitest'

import type { PoiCategory, PoiFeature } from '@/domain/pois'
import type { PostalCodeArea } from '@/domain/postal'
import {
  compareAmong,
  distanceMetres,
  isMostlyInside,
  nearestPlaces,
  walkingMinutes,
} from '@/services/addressInsights'

const values = [10, 20, 30, 40, 50, 60, 70].map((value) => ({ id: String(value), value }))

function poi(category: PoiCategory, name: string, lat: number): PoiFeature {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [21.6, lat] },
    properties: { id: `node/${name}`, category, name, osmType: 'node', osmId: 1 },
  }
}

describe('address insights', () => {
  it('names the extremes and the shortlist', () => {
    expect(compareAmong(values, '70')).toMatchObject({ rank: 1, standing: 'highest', median: 40 })
    expect(compareAmong(values, '10')).toMatchObject({ rank: 7, standing: 'lowest' })
    expect(compareAmong(values, '50')?.standing).toBe('near-highest')
    expect(compareAmong(values, '30')?.standing).toBe('near-lowest')
    expect(compareAmong(values, '40')?.standing).toBe('middle')
    expect(compareAmong(values, 'missing')).toBeNull()
  })

  it('claims no standing when the field is too small', () => {
    expect(compareAmong(values.slice(0, 3), '30')?.standing).toBe('middle')
  })

  it('measures distance and estimates walking time', () => {
    expect(distanceMetres(63.1, 21.6, 63.11, 21.6)).toBeCloseTo(1112, 0)
    expect(walkingMinutes(800)).toBe(13)
    expect(walkingMinutes(5)).toBe(1)
  })

  it('finds the nearest grocery and pharmacy', () => {
    const places = nearestPlaces(
      [
        poi('supermarkets', 'Prisma', 63.12),
        poi('shopping', 'Sale', 63.101),
        poi('shopping', 'Galleria', 63.1001),
        poi('healthcare', 'Palosaaren apteekki', 63.105),
      ],
      63.1,
      21.6,
    )
    expect(places.find((place) => place.kind === 'grocery')?.feature.properties.name).toBe('Sale')
    expect(places.find((place) => place.kind === 'pharmacy')?.withinKilometre).toBe(1)
    expect(places.find((place) => place.kind === 'health')).toBeUndefined()
  })

  it('keeps only postal areas that lie mostly inside the city', () => {
    const postal = {
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [21, 63],
            [22, 63],
            [22, 64],
            [21, 64],
            [21, 63],
          ],
        ],
      },
    } as PostalCodeArea
    const westOf = (lon: number): Array<[number, number]> => [
      [62, 20],
      [65, 20],
      [65, lon],
      [62, lon],
    ]
    expect(isMostlyInside(postal, [westOf(21.8)])).toBe(true)
    expect(isMostlyInside(postal, [westOf(21.2)])).toBe(false)
  })
})
