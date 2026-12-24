import { describe, expect, it } from 'vitest'

import { livingMetrics } from './paavo-living.mjs'

describe('livingMetrics', () => {
  it('derives shares from Paavo counts', () => {
    const result = livingMetrics({
      he_vakiy: 200,
      he_0_2: 10,
      he_3_6: 10,
      he_7_12: 20,
      te_taly: 100,
      te_vuok_as: 60,
      ra_as_kpa: 55.8,
    })
    expect(result).toMatchObject({ children_share: 20, rented_share: 60, dwelling_size: 55.8 })
  })

  it('leaves suppressed or absent values missing', () => {
    const result = livingMetrics({ te_taly: 100, te_vuok_as: -1, he_kika: -1 })
    expect(result.rented_share).toBeNull()
    expect(result.mean_age).toBeNull()
    expect(result.seniors_share).toBeNull()
  })
})
