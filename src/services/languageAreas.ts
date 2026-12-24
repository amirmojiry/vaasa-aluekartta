/** Mother tongue by neighbourhood, published for Helsinki, Espoo and Vantaa. */
import { compareAmong, MIN_MINOR_AREA_POPULATION, type Comparison } from './addressInsights'
import { pointInRings } from './addressSearch'

export const LANGUAGE_AREA_MUNICIPALITIES = ['091', '049', '092']
const LANGUAGES = ['language-finnish', 'language-swedish', 'language-other'] as const

export interface LanguageArea {
  code: string
  name: string
  /** Boundary level, 0 the finest. Areas are only compared within their level. */
  level: number
  population: number
  /** Percent: Finnish and Sami, Swedish, other. */
  shares: [number, number, number]
  /** Outer rings as [longitude, latitude]. */
  rings: Array<Array<[number, number]>>
}

export interface LanguageSnapshot {
  year: number
  sourceUrl: string
  city: [number, number, number]
  areas: LanguageArea[]
}

export interface AreaLanguages {
  name: string
  year: number
  sourceUrl: string
  indicators: Array<{
    metric: (typeof LANGUAGES)[number]
    comparison: Comparison
    city: number
    values: number[]
  }>
}

/** The smallest area around the point that has enough residents to describe. */
export function areaLanguages(
  snapshot: LanguageSnapshot,
  lat: number,
  lon: number,
): AreaLanguages | null {
  const big = snapshot.areas.filter((area) => area.population >= MIN_MINOR_AREA_POPULATION)
  const own = [...big]
    .sort((left, right) => left.level - right.level)
    .find((area) =>
      pointInRings(
        lat,
        lon,
        area.rings.map((ring) => ring.map(([x, y]) => [y, x] as [number, number])),
      ),
    )
  if (!own) return null
  const peers = big.filter((area) => area.level === own.level)
  return {
    name: own.name,
    year: snapshot.year,
    sourceUrl: snapshot.sourceUrl,
    indicators: LANGUAGES.flatMap((metric, index) => {
      const values = peers.map((area) => ({ id: area.code, value: area.shares[index]! }))
      const comparison = compareAmong(values, own.code)
      return comparison
        ? [
            {
              metric,
              comparison,
              city: snapshot.city[index]!,
              values: values.map((item) => item.value),
            },
          ]
        : []
    }),
  }
}

export async function fetchAreaLanguages(
  municipality: string,
  lat: number,
  lon: number,
): Promise<AreaLanguages | null> {
  if (!LANGUAGE_AREA_MUNICIPALITIES.includes(municipality)) return null
  const response = await fetch(
    `${import.meta.env.BASE_URL}data/language-areas/${municipality}.json`,
    { cache: 'no-cache' },
  )
  if (!response.ok) throw new Error(`Neighbourhood languages returned HTTP ${response.status}`)
  return areaLanguages((await response.json()) as LanguageSnapshot, lat, lon)
}
