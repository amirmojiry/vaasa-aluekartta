export type PostalMetric = 'population' | 'employed' | 'unemployed' | 'students' | 'income'

export const LIVING_METRICS = [
  'mean_age',
  'children_share',
  'seniors_share',
  'family_household_share',
  'single_household_share',
  'rented_share',
  'dwelling_size',
  'flat_share',
] as const

export type LivingMetric = (typeof LIVING_METRICS)[number]

export type PostalPosition = [number, number]
export type PostalPolygonCoordinates = PostalPosition[][]
export type PostalMultiPolygonCoordinates = PostalPosition[][][]

export type PostalGeometry =
  | {
      type: 'Polygon'
      coordinates: PostalPolygonCoordinates
    }
  | {
      type: 'MultiPolygon'
      coordinates: PostalMultiPolygonCoordinates
    }

export interface PostalCodeArea {
  code: string
  nameFi: string
  nameSv: string
  /** Official municipality code; Vaasa is 905. */
  municipality: string
  releaseYear: number | null
  statisticsYear: number
  population: number | null
  employed: number | null
  unemployed: number | null
  students: number | null
  averageIncome: number | null
  employedShare: number | null
  unemployedShare: number | null
  studentShare: number | null
  living: Record<LivingMetric, number | null>
  geometry: PostalGeometry
}

export interface PostalCodeCollection {
  areas: PostalCodeArea[]
  sourceUrl: string
  statisticsYear: number
  releaseYear: number | null
}

export interface PostalHistoryObservation {
  year: number
  population: number | null
  employed: number | null
  unemployed: number | null
  students: number | null
  averageIncome: number | null
  employedShare: number | null
  unemployedShare: number | null
  studentShare: number | null
}

export interface PostalHistoryDatabase {
  generatedAt: string
  source: string
  sourceUrl: string
  licence: string
  latestReleaseYear: number
  latestStatisticsYear: number
  years: number[]
  areas: Record<string, PostalHistoryObservation[]>
}
