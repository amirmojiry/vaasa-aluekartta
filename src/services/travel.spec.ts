import { describe, expect, it } from 'vitest'

import { travelMinutes } from './travel'

describe('journey times', () => {
  it('is quicker by bike and by car than on foot over a longer way', () => {
    expect(travelMinutes(1500, 'walk')!).toBeGreaterThan(travelMinutes(1500, 'bike')!)
    expect(travelMinutes(1500, 'bike')!).toBeGreaterThan(travelMinutes(1500, 'car')!)
  })

  it('does not send anyone by bus where walking is quicker', () => {
    expect(travelMinutes(200, 'transit')).toBe(travelMinutes(200, 'walk'))
  })

  it('gives no figure for journeys too long to estimate', () => {
    expect(travelMinutes(20_000, 'walk')).toBeNull()
    expect(travelMinutes(100_000, 'car')).toBeNull()
  })
})
