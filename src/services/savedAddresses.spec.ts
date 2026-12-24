import { beforeEach, describe, expect, it } from 'vitest'

import {
  loadSavedAddresses,
  removeAddress,
  saveAddress,
  savedCount,
} from '@/services/savedAddresses'

const home = { name: 'Home', label: 'Wolffintie 34', lat: 63.1055601, lon: 21.5937871 }

describe('saved addresses', () => {
  beforeEach(() => window.localStorage.clear())

  it('saves, renames and removes without duplicating', () => {
    expect(saveAddress(home)).toBe(true)
    saveAddress({ ...home, name: '  Office ' })
    const all = loadSavedAddresses()
    expect(all.map((item) => item.name)).toEqual(['Office'])
    expect(savedCount.value).toBe(1)
    removeAddress(all[0]!.id)
    expect(savedCount.value).toBe(0)
    expect(loadSavedAddresses()).toEqual([])
  })

  it('ignores damaged storage', () => {
    window.localStorage.setItem('vaasa-aluekartta:saved-addresses', '{oops')
    expect(loadSavedAddresses()).toEqual([])
    window.localStorage.setItem('vaasa-aluekartta:saved-addresses', '[{"id":1}]')
    expect(loadSavedAddresses()).toEqual([])
  })
})
