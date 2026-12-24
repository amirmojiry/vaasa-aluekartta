import { describe, expect, it } from 'vitest'

import { partyCode, partyLogo } from './parties'
import { shopLogo } from './shops'

describe('logos', () => {
  it('recognises a chain at the start of a shop name only', () => {
    expect(shopLogo('K-Supermarket Kamppi')).toMatch(/k-supermarket\.png$/)
    expect(shopLogo('S-market')).toMatch(/s-market\.png$/)
    expect(shopLogo('Lidlin Kulma')).toBeNull()
    expect(shopLogo('Sale Kirkonkylä')).toBeNull()
  })

  it('maps Statistics Finland codes onto the party pages’', () => {
    expect(partyCode('LIIKE')).toBe('LIIK')
    expect(partyLogo(partyCode('LIBE'))).toMatch(/lib\.png$/)
    expect(partyLogo('EOP')).toBeNull()
  })
})
