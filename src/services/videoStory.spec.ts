import { describe, expect, it } from 'vitest'

import { VAASA } from '@/config/municipalities'
import type { AddressProfile } from './addressProfile'
import { buildStory, streetOnly, type StoryInput } from './videoStory'

const empty: AddressProfile = {
  outside: false,
  municipality: VAASA,
  municipal: null,
  district: null,
  partialFailure: false,
  minor: null,
  major: null,
  postal: null,
  postalCollection: null,
  postalIndicators: [],
  livingIndicators: [],
  languageIndicators: [],
  languageArea: null,
  places: [],
  placesDate: '',
  centre: null,
  election: null,
}

const input = (hideNumber: boolean): StoryInput => ({
  language: 'en',
  brand: 'Test',
  profile: empty,
  address: { displayName: 'Kytömaanpolku 3 B, Vantaa', lat: 60.3, lon: 25 },
  hideNumber,
  claims: [],
  outlines: [],
  site: 'example.test',
  format: {
    number: String,
    percent: String,
    year: String,
    distance: String,
    metric: (_, value) => String(value),
  },
})

describe('video of an address', () => {
  it('drops house numbers and postal codes', () => {
    expect(streetOnly('Kytömaanpolku 3 B, Vantaa')).toBe('Kytömaanpolku')
    expect(streetOnly('3, Kauppapuistikko, Vaasa')).toBe('Kauppapuistikko')
    expect(streetOnly('10-12a Bulevardi, 00120 Helsinki')).toBe('Bulevardi')
    expect(streetOnly('Kauppapuistikko 10 as 4')).toBe('Kauppapuistikko as')
  })

  it('does not reveal the number or the exact spot when asked to hide it', () => {
    const [intro] = buildStory(input(true)).scenes
    expect(intro!.body).toMatchObject({ place: 'Kytömaanpolku', point: null })
    expect(JSON.stringify(buildStory(input(true)))).not.toContain('3 B')
  })

  it('leaves out scenes that have no data', () => {
    expect(buildStory(input(false)).scenes.map((scene) => scene.body.type)).toEqual([
      'intro',
      'outro',
    ])
  })
})
