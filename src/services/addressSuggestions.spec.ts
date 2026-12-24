import { describe, expect, it } from 'vitest'

import {
  editDistance,
  matchesHouseNumber,
  parseStreetQuery,
  similarStreets,
} from '@/services/addressSuggestions'
import { municipalityFrom, municipalityInQuery } from '@/config/municipalities'
import { parsePhotonFeatures, uniqueAddresses } from '@/services/photonSearch'

describe('address suggestions', () => {
  it.each([
    ['Kytömaanpolku 3 B', 'Kytömaanpolku', '3'],
    ['Kytömaanpolku 3b, Vaasa', 'Kytömaanpolku', '3'],
    ['Kauppapuistikko 10 B 12', 'Kauppapuistikko', '10'],
    ['Vanhan Vaasan katu 1-3 as 4', 'Vanhan Vaasan katu', '1-3'],
    ['Wolffintie', 'Wolffintie', null],
  ])('parses %s', (query, street, number) => {
    expect(parseStreetQuery(query)).toEqual({ street, number })
  })

  it('does not treat another building number as a match', () => {
    expect(matchesHouseNumber('3', '3a')).toBe(true)
    expect(matchesHouseNumber('3', '1-3')).toBe(true)
    expect(matchesHouseNumber('3', '30')).toBe(false)
    expect(matchesHouseNumber('3', undefined)).toBe(false)
    expect(matchesHouseNumber(null, undefined)).toBe(true)
  })

  it('suggests streets despite typos and missing dots', () => {
    const names = ['Kytömaanpolku', 'Kytömaantie', 'Wolffintie', 'Kirkkopuistikko']
    expect(similarStreets('Kytomaanpolk', names)[0]).toBe('Kytömaanpolku')
    expect(similarStreets('Wolfintie', names)).toEqual(['Wolffintie'])
    expect(similarStreets('zzzz', names)).toEqual([])
    expect(editDistance('ab', 'ba')).toBe(1)
  })

  it('reads Photon houses and streets and skips unusable features', () => {
    const places = parsePhotonFeatures('q', [
      {
        geometry: { coordinates: [21.58, 63.12] },
        properties: { street: 'Kytömaanpolku', housenumber: '3', city: 'Vaasa' },
      },
      { geometry: { coordinates: [21.58, 63.12] }, properties: { city: 'Vaasa' } },
      { properties: { name: 'No position' } },
    ])
    expect(places).toEqual([
      expect.objectContaining({
        displayName: 'Kytömaanpolku 3, Vaasa',
        lat: 63.12,
        lon: 21.58,
        names: ['Kytömaanpolku'],
      }),
    ])
  })

  it('offers a building once even when it houses several businesses', () => {
    const geometry = { coordinates: [21.6, 63.09] as [number, number] }
    const address = { street: 'Kauppapuistikko', housenumber: '10', city: 'Vaasa' }
    const places = parsePhotonFeatures('q', [
      { geometry, properties: { ...address, name: 'CAP' } },
      { geometry, properties: address },
    ])
    expect(uniqueAddresses(places).map((place) => place.displayName)).toEqual([
      'Kauppapuistikko 10, Vaasa',
    ])
  })

  it('takes the town from the end of the address, but not from a street name', () => {
    const towns = [
      municipalityFrom({ code: '837', fi: 'Tampere', sv: 'Tammerfors', bbox: [0, 0, 1, 1] }),
      municipalityFrom({ code: '399', fi: 'Laihia', sv: 'Laihela', bbox: [0, 0, 1, 1] }),
      municipalityFrom({
        code: '475',
        fi: 'Pedersören kunta',
        sv: 'Pedersöre',
        bbox: [0, 0, 1, 1],
      }),
    ]
    const find = (query: string) => municipalityInQuery(query, towns)
    expect(find('Hämeenkatu 5, Tampere')).toMatchObject({
      municipality: { code: '837' },
      rest: 'Hämeenkatu 5',
    })
    expect(find('Kirkkotie 2 laihela').municipality?.code).toBe('399')
    // Names of several words count too.
    expect(find('Skolvägen 1, Pedersören kunta').municipality?.code).toBe('475')
    // "Tampereentie" is a street, and a lone word is what the person is looking for.
    expect(find('Tampereentie 3').municipality).toBeNull()
    expect(find('Tampere').municipality).toBeNull()
  })
})
