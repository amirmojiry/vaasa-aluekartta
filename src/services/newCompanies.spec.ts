import { describe, expect, it } from 'vitest'

import { companies, industryGroup, sameNumber } from './newCompanies'

const record = (id: string, registrationDate: string, form = '16') => ({
  businessId: { value: id },
  registrationDate,
  names: [{ name: `Name ${id}`, type: '1' }],
  companyForms: [{ type: form }],
  mainBusinessLine: { type: '62100' },
  addresses: [{ type: 1, street: 'Mikonkatu', buildingNumber: '9', postCode: '00100' }],
})

describe('new companies of a postal code', () => {
  it('puts the newest first and leaves housing companies out', () => {
    const found = companies(
      [record('a', '2026-01-02'), record('b', '2026-03-04'), record('c', '2026-05-06', '2')],
      '00100',
    )
    expect(found.map((item) => item.id)).toEqual(['b', 'a'])
    expect(sameNumber(found[0]!, 'mikonkatu', 9)).toBe(true)
  })

  it('names the industry group, or says nothing', () => {
    expect(industryGroup('62100')).toBe('tech')
    expect(industryGroup('00000')).toBe('unknown')
  })
})
