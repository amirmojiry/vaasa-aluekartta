import { describe, expect, it } from 'vitest'

import { ranked, rankedPostal, strengths } from './countryRanking'
import type { PostalMap } from './nationData'

const area = (code: string, population: number, students: number | null) => ({
  code,
  name: code,
  municipality: '091',
  rings: [],
  values: [population, students],
})

describe('country rankings', () => {
  it('leaves missing values out instead of counting them as zero', () => {
    expect(ranked([1, null, 3, 0], (value) => value).map((entry) => entry.value)).toEqual([3, 1, 0])
  })

  it('does not rank areas with very few residents', () => {
    const map: PostalMap = {
      fields: ['population', 'students'],
      areas: [area('1', 20, 90), area('2', 500, 10), area('3', 900, null)],
    }
    expect(rankedPostal(map, 'students').map((entry) => entry.item.code)).toEqual(['2'])
  })

  it('spreads colour strength by position', () => {
    expect(strengths([1, 1000, null, 2])).toEqual([0, 1, null, 0.5])
  })
})
