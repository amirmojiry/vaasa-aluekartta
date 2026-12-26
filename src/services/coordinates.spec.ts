import { describe, expect, it } from 'vitest'

import { parsePosition } from './coordinates'
import { nearest } from './nearbyAddresses'

const point = (text: string) => {
  const found = parsePosition(text)
  return found?.kind === 'point' ? found.point : found?.kind
}

describe('position in the search box', () => {
  it('reads degrees, decimals and full map links', () => {
    expect(point(`61°29'42.2"N 23°49'44.9"E`)).toEqual({
      lat: expect.closeTo(61.49506, 4),
      lon: expect.closeTo(23.82914, 4),
    })
    expect(point('61.495047, 23.829131')).toEqual({ lat: 61.495047, lon: 23.829131 })
    expect(
      point('https://www.google.com/maps/place/X/@61.5,23.8,17z/data=!3d61.495047!4d23.829131'),
    ).toEqual({ lat: 61.495047, lon: 23.829131 })
    expect(point('https://maps.google.com/?q=61.495047%2C23.829131')).toEqual({
      lat: 61.495047,
      lon: 23.829131,
    })
  })

  it('says why a link or point cannot be used and leaves addresses alone', () => {
    expect(point('https://goo.gl/maps/nEzurViKALm6NG8k6?g_st=ac')).toBe('short-link')
    expect(point('https://maps.app.goo.gl/abc')).toBe('short-link')
    expect(point('48.8566, 2.3522')).toBe('outside')
    expect(parsePosition('Kauppapuistikko 10, Vaasa')).toBeNull()
  })
})

describe('addresses around a point', () => {
  const at = (address_fin: string, lat: number) => ({
    geometry: { coordinates: [23.8, lat] },
    properties: { address_fin, postal_code: '33530', postal_office_fin: 'TAMPERE' },
  })

  it('lists each address once, nearest first, within the radius', () => {
    const found = nearest(
      [at('B 2', 61.5005), at('A 1', 61.5001), at('A 1', 61.5002), at('C 3', 61.502)],
      { lat: 61.5, lon: 23.8 },
    )
    expect(found.map((item) => item.label)).toEqual(['A 1, 33530, Tampere', 'B 2, 33530, Tampere'])
  })
})
