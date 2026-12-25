/** Orderings behind the whole-country map and rankings. */
import type { InsightMetric } from '@/addressI18n'
import { MIN_POSTAL_POPULATION } from './addressInsights'
import type { PostalMap, PostalOutline } from './nationData'

export interface Ranked<T> {
  item: T
  value: number
}

/** Largest first; entries without a value are left out, not treated as zero. */
export function ranked<T>(items: T[], value: (item: T) => number | null | undefined): Ranked<T>[] {
  return items
    .flatMap((item) => {
      const found = value(item)
      return found === null || found === undefined ? [] : [{ item, value: found }]
    })
    .sort((a, b) => b.value - a.value)
}

export function postalValue(
  map: PostalMap,
  area: PostalOutline,
  metric: InsightMetric,
): number | null {
  return area.values[map.fields.indexOf(metric)] ?? null
}

/** Shares of a handful of residents say little, so small areas are not ranked. */
export function rankedPostal(map: PostalMap, metric: InsightMetric): Ranked<PostalOutline>[] {
  return ranked(
    map.areas.filter(
      (area) => (postalValue(map, area, 'population') ?? 0) >= MIN_POSTAL_POPULATION,
    ),
    (area) => postalValue(map, area, metric),
  )
}

/** 0–1 by position, so that a few very large values do not leave the rest pale. */
export function strengths(values: Array<number | null>): Array<number | null> {
  const sorted = values.filter((value): value is number => value !== null).sort((a, b) => a - b)
  const last = Math.max(1, sorted.length - 1)
  return values.map((value) => (value === null ? null : sorted.indexOf(value) / last))
}
