import { describe, expect, it } from 'vitest'

import { mainBuildings, streetAndNumber } from './buildingInfo'

const list = 'http://uri.suomi.fi/codelist/rytj/x/code/'

describe('building of an address', () => {
  it('reads street and number from both geocoders', () => {
    expect(streetAndNumber('Hämeenkatu 5 B, 33100, Tampere')).toEqual({
      street: 'Hämeenkatu',
      number: 5,
    })
    expect(streetAndNumber('Cafe, 5, Hämeenkatu, Tampere')).toEqual({
      street: 'Hämeenkatu',
      number: 5,
    })
    expect(streetAndNumber('Hämeenkatu, 33100, Tampere')).toBeNull()
  })

  it('shows homes rather than sheds and leaves out demolished buildings', () => {
    const shown = mainBuildings([
      { main_purpose: `${list}03`, apartment_count: null },
      { main_purpose: `${list}06`, apartment_count: 12, demolition_date: '2020-01-01' },
      {
        main_purpose: `${list}05`,
        apartment_count: 1,
        heating_energy_source: `${list}07`,
        completion_date: '1961-01-01Z',
      },
    ])
    expect(shown).toEqual([
      {
        purpose: '05',
        heatingSource: '07',
        heatingMethod: null,
        completed: 1961,
        storeys: null,
        dwellings: 1,
      },
    ])
  })
})
