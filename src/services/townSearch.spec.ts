import { describe, expect, it } from 'vitest'

import { municipalityFrom } from '@/config/municipalities'
import { searchTowns } from './townSearch'

const towns = [
  ['853', 'Turku', 'Åbo'],
  ['858', 'Tuusula', 'Tusby'],
  ['854', 'Pello', 'Pello'],
  ['837', 'Tampere', 'Tammerfors'],
  ['179', 'Jyväskylä', 'Jyväskylä'],
  ['091', 'Helsinki', 'Helsingfors'],
].map(([code, fi, sv]) => municipalityFrom({ code: code!, fi: fi!, sv: sv!, bbox: [0, 0, 0, 0] }))
const first = (typed: string) => searchTowns(towns, typed)[0]?.town.names.fi

describe('town search', () => {
  it.each([
    ['tuku', 'Turku'],
    ['trku', 'Turku'],
    ['tur', 'Turku'],
    ['abo', 'Turku'],
    ['jyvaskyla', 'Jyväskylä'],
    ['helsnki', 'Helsinki'],
    ['تورکو', 'Turku'],
    ['تورك', 'Turku'],
    ['tamper', 'Tampere'],
  ])('suggests a town for "%s"', (typed, name) => {
    expect(first(typed)).toBe(name)
  })

  it('tells a similar name from a matching one', () => {
    expect(searchTowns(towns, 'tuku')[0]!.exact).toBe(false)
    expect(searchTowns(towns, 'turk')[0]!.exact).toBe(true)
  })

  it('suggests nothing for unrelated text', () => {
    expect(searchTowns(towns, 'xyzzy')).toEqual([])
    expect(searchTowns(towns, ' ')).toEqual([])
  })
})
