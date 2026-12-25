import { describe, expect, it } from 'vitest'

import { homesForSale, purchaseCosts, rentAverage, saleAverage } from './housingEstimate'

const local = {
  scope: 'postal' as const,
  year: 2025,
  rows: [{ kind: 'two' as const, perMetre: 2000, sales: 10 }],
}

describe('home estimate', () => {
  it('offers only the kinds sold here and never borrows another size', () => {
    expect(homesForSale(local)).toEqual(['flat'])
    expect(saleAverage(local, { home: 'flat', bedrooms: 1, size: 50 })?.perMetre).toBe(2000)
    expect(saleAverage(local, { home: 'flat', bedrooms: 0, size: 30 })).toBeNull()
  })

  it('answers with all flats where the figures are for the whole town', () => {
    const town = {
      ...local,
      scope: 'municipality' as const,
      rows: [{ kind: 'blocks' as const, perMetre: 1800, sales: 100 }],
    }
    expect(saleAverage(town, { home: 'flat', bedrooms: 2, size: 80 })?.perMetre).toBe(1800)
  })

  it('has no rent for an unpublished size', () => {
    expect(rentAverage({ scope: 'country', quarter: '2026Q3', rows: [] }, 1)).toBeNull()
  })

  it('adds the smallest down payment and the transfer tax', () => {
    expect(purchaseCosts(100_000).cash).toBeCloseTo(6500)
  })
})
