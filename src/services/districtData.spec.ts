import { describe, expect, it } from 'vitest'

import { districtOfLabel, type DistrictSnapshot } from './districtData'

const snapshot: DistrictSnapshot = {
  year: 2023,
  sourceUrl: 'https://example.test',
  districts: {
    '001': { name: 'North', parties: [] },
    '002': { name: 'South', parties: [] },
  },
  streets: {
    hämeenkatu: { '33100': { '5': '001', '20': '002' } },
    koulukatu: { '33100': '002' },
  },
}
const find = (label: string, postal = '33100') =>
  districtOfLabel(snapshot, label, postal)?.name ?? null

describe('districtOfLabel', () => {
  it('reads both geocoders’ labels', () => {
    expect(find('5, Hämeenkatu, Keskusta, Tampere')).toBe('North')
    expect(find('Cafe, 20, Hämeenkatu, Tampere')).toBe('South')
    expect(find('Cafe, Hämeenkatu 5b, 33100, Tampere')).toBe('North')
    expect(find('Koulukatu, Tampere')).toBe('South')
  })

  it('does not guess', () => {
    // A split street needs a known number, and the postal code must agree.
    expect(find('Hämeenkatu, Tampere')).toBeNull()
    expect(find('7, Hämeenkatu, Tampere')).toBeNull()
    expect(find('5, Hämeenkatu, Tampere', '00100')).toBeNull()
    // A neighbourhood that shares a street's name is not the street.
    expect(find('Somewhere, Koulukatu, Tampere')).toBeNull()
  })
})
