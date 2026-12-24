import { describe, expect, it } from 'vitest'

import espoo from '../../public/data/language-areas/049.json?raw'
import helsinki from '../../public/data/language-areas/091.json?raw'
import vantaa from '../../public/data/language-areas/092.json?raw'
import { areaLanguages, type LanguageSnapshot } from './languageAreas'

const SNAPSHOTS: Record<string, string> = { '049': espoo, '091': helsinki, '092': vantaa }
const snapshot = (code: string) => JSON.parse(SNAPSHOTS[code]!) as LanguageSnapshot

describe('neighbourhood languages', () => {
  it.each([
    ['091', 60.1841, 24.95],
    ['049', 60.219, 24.812],
    ['092', 60.261, 24.854],
  ])('finds the area around an address in %s', (code, lat, lon) => {
    const found = areaLanguages(snapshot(code), lat, lon)!
    expect(found.name).toBeTruthy()
    expect(found.indicators).toHaveLength(3)
    const total = found.indicators.reduce((sum, item) => sum + item.comparison.value, 0)
    expect(total).toBeGreaterThan(99)
    expect(total).toBeLessThan(101)
  })

  it('has nothing for a point outside the municipality', () => {
    expect(areaLanguages(snapshot('091'), 63.096, 21.616)).toBeNull()
  })
})
