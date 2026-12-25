import { describe, expect, it } from 'vitest'

import { housingFigures, type HousingSnapshot } from './housing'

const data: HousingSnapshot = {
  price: {
    year: 2025,
    municipalYear: 2025,
    sourceUrl: '',
    postal: { '65100': { '2': [2463, 198] } },
    municipality: { '905': { '3': [2078, 924] } },
  },
  rent: {
    quarter: '2026Q3',
    sourceUrl: '',
    areas: { SSS: { SSS: 15 }, MK15: { SSS: 12 }, '905': { '1': 19.29 } },
    regionOf: { '905': 'MK15', '499': 'MK15' },
  },
}

describe('housing figures', () => {
  it('uses the postal code and the municipality where published', () => {
    const found = housingFigures(data, '65100', '905')
    expect(found.sales).toMatchObject({ scope: 'postal', rows: [{ kind: 'two', perMetre: 2463 }] })
    expect(found.rents).toMatchObject({ scope: 'municipality', rows: [{ kind: 'one' }] })
  })

  it('falls back to a wider area and says which', () => {
    expect(housingFigures(data, '65999', '905').sales?.scope).toBe('municipality')
    expect(housingFigures(data, '66000', '499').rents?.scope).toBe('region')
    expect(housingFigures(data, '00000', '000').rents?.scope).toBe('country')
    expect(housingFigures(data, '00000', '000').sales).toBeNull()
  })
})
