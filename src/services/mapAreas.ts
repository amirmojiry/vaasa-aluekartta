/** Areas a city map can be divided into. Every town has postal codes; Vaasa also its districts. */
import type { LatLngTuple } from 'leaflet'

import type { InsightMetric } from '@/addressI18n'
import { AREAS } from '@/config/areas'
import { VAASA } from '@/config/municipalities'
import { localizeAreaName, type AppLanguage } from '@/i18n'
import { fetchAreaIncomeDatabase } from './areaIncome'
import { fetchStatisticsDatabase, statisticsKey } from './areaStatistics'
import { fetchAreaRecords, fetchPienalueBoundaries } from './boundaryData'
import { fetchMunicipalityData } from './finlandData'
import { fetchMajorAreaPopulationHistoryDatabase } from './populationHistory'
import { postalMetricValue } from './postalData'
import { postalRingsForLeaflet } from './postalGeometry'

export const DIVISIONS = ['postal', 'suuralue', 'pienalue'] as const
export type Division = (typeof DIVISIONS)[number]

export interface MapArea {
  id: string
  name: (language: AppLanguage) => string
  rings: LatLngTuple[] | LatLngTuple[][] | LatLngTuple[][][]
  /** The query of the area's own page, where it has one. */
  page: Record<string, string | number> | null
  values: Partial<Record<InsightMetric, number | null>>
}

const POSTAL_METRICS = ['population', 'income', 'students', 'unemployed', 'employed'] as const
const LIVING_METRICS = [
  'mean_age',
  'children_share',
  'seniors_share',
  'rented_share',
  'flat_share',
  'dwelling_size',
] as const
const LOCAL_METRICS = [
  'population',
  'income',
  'students',
  'unemployed',
  'employed',
  'language-finnish',
  'language-swedish',
  'language-other',
] as const

export function divisionMetrics(division: Division): readonly InsightMetric[] {
  return division === 'postal' ? [...POSTAL_METRICS, ...LIVING_METRICS] : LOCAL_METRICS
}

/** The years of Vaasa's own district statistics, which are older than the postal code ones. */
export function divisionYear(division: Division, metric: InsightMetric): number | null {
  if (division === 'postal') return null
  if (metric === 'income') return 2014
  if (metric.startsWith('language-')) return 2015
  if (metric === 'population') return division === 'suuralue' ? 2024 : 2015
  return 2013
}

async function postalAreas(city: string): Promise<MapArea[]> {
  const { postal } = await fetchMunicipalityData(city)
  return postal.areas.map((area) => ({
    id: area.code,
    name: () => `${area.code} · ${area.nameFi}`,
    rings: postalRingsForLeaflet(area),
    page: city === VAASA.code ? { postal: area.code } : null,
    values: Object.fromEntries([
      ...POSTAL_METRICS.map((metric) => [metric, postalMetricValue(area, metric)]),
      ...LIVING_METRICS.map((metric) => [metric, area.living[metric]]),
    ]),
  }))
}

async function districtAreas(division: 'suuralue' | 'pienalue'): Promise<MapArea[]> {
  const [statistics, income, history] = await Promise.all([
    fetchStatisticsDatabase(),
    fetchAreaIncomeDatabase(),
    fetchMajorAreaPopulationHistoryDatabase(),
  ])
  const values = (name: string): MapArea['values'] => {
    const record = statistics.areas[statisticsKey(division, name)]
    const latest = division === 'suuralue' ? history.areas[name]?.at(-1)?.[1] : undefined
    return {
      population: latest ?? record?.p ?? null,
      income: income.areas[`${division}:${name}`] ?? null,
      students: record?.s ?? null,
      unemployed: record?.u ?? null,
      employed: record?.e ?? null,
      'language-finnish': record?.l[0] ?? null,
      'language-swedish': record?.l[1] ?? null,
      'language-other': record?.l[2] ?? null,
    }
  }
  if (division === 'suuralue') {
    const boundaries = await fetchAreaRecords(AREAS)
    return AREAS.flatMap((area) => {
      const boundary = boundaries.get(area.slug)
      if (!boundary) return []
      return [
        {
          id: area.slug,
          name: (language: AppLanguage) =>
            `${area.ref} · ${localizeAreaName(boundary.names, area.name, language)}`,
          rings: boundary.rings,
          page: { area: area.slug },
          values: values(area.name),
        },
      ]
    })
  }
  return (await fetchPienalueBoundaries(AREAS)).map((area) => ({
    id: String(area.relationId),
    name: (language: AppLanguage) =>
      [
        area.ref,
        localizeAreaName(area.names, area.name, language),
        localizeAreaName(area.parentNames, area.parentName, language),
      ]
        .filter(Boolean)
        .join(' · '),
    rings: area.rings,
    page: { pienalue: area.relationId },
    values: values(area.name),
  }))
}

export function fetchMapAreas(city: string, division: Division): Promise<MapArea[]> {
  return division === 'postal' ? postalAreas(city) : districtAreas(division)
}
