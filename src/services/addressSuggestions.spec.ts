import { describe, expect, it } from 'vitest'

import {
  editDistance,
  matchesHouseNumber,
  parseStreetQuery,
  similarStreets,
} from '@/services/addressSuggestions'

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
})
