/** Municipality-level figures from `npm run nation:update`. */
import { partyCode } from '@/config/parties'

export interface PartyShare {
  code: string
  percent: number
  votes?: number
}

export interface Figures {
  sourceUrl: string
  country: Record<string, number | null>
  municipalities: Record<string, Record<string, number | null>>
}

export interface ElectionOverview {
  year: number
  sourceUrl: string
  districtSourceUrl: string
  municipalSourceUrl: string
  municipalCountry: Record<string, PartyShare[]>
  country: Record<string, PartyShare[]>
  /** municipality → party → share in the latest election. */
  latest: Record<string, Record<string, number>>
}

export interface MunicipalElections {
  history: Record<string, PartyShare[]>
  municipal: Record<string, PartyShare[]>
  districts: Array<{ code: string; name: string; parties: PartyShare[] }>
}

const DIRECTORY = `${import.meta.env.BASE_URL}data/nation/`
const cache = new Map<string, Promise<unknown>>()

function load<T>(name: string, prepare: (data: T) => T): Promise<T> {
  let data = cache.get(name)
  if (!data) {
    data = fetch(`${DIRECTORY}${name}`, { cache: 'no-cache' }).then(async (response) => {
      if (!response.ok) throw new Error(`${name} returned HTTP ${response.status}`)
      return prepare((await response.json()) as T)
    })
    cache.set(name, data)
    data.catch(() => cache.delete(name))
  }
  return data as Promise<T>
}

const shares = (parties: PartyShare[]) =>
  parties.map((party) => ({ ...party, code: partyCode(party.code) }))
const byYear = (history: Record<string, PartyShare[]>) =>
  Object.fromEntries(Object.entries(history).map(([year, list]) => [year, shares(list)]))

export const fetchFigures = () => load<Figures>('figures.json', (data) => data)

export interface PopulationHistory {
  sourceUrl: string
  /** municipality → [year, residents] */
  municipalities: Record<string, Array<[number, number]>>
}

export const fetchPopulationHistory = () =>
  load<PopulationHistory>('population.json', (data) => data)

export const fetchElectionOverview = () =>
  load<ElectionOverview>('elections.json', (data) => ({
    ...data,
    country: byYear(data.country),
    municipalCountry: byYear(data.municipalCountry),
    latest: Object.fromEntries(
      Object.entries(data.latest).map(([code, parties]) => [
        code,
        Object.fromEntries(
          Object.entries(parties).map(([party, share]) => [partyCode(party), share]),
        ),
      ]),
    ),
  }))

export const fetchMunicipalElections = (code: string) =>
  load<MunicipalElections>(`elections/${code}.json`, (data) => ({
    history: byYear(data.history),
    municipal: byYear(data.municipal),
    districts: data.districts.map((district) => ({
      ...district,
      parties: shares(district.parties),
    })),
  }))

export interface MapOutline {
  code: string
  /** Outer rings as [longitude, latitude]. */
  rings: Array<Array<[number, number]>>
}

export interface PostalOutline extends MapOutline {
  name: string
  municipality: string
  /** In the order of `PostalMap.fields`. */
  values: Array<number | null>
}

export interface PostalMap {
  fields: string[]
  areas: PostalOutline[]
}

export const fetchMunicipalityMap = () =>
  load<{ areas: MapOutline[] }>('map-municipalities.json', (data) => data)

export const fetchPostalMap = () => load<PostalMap>('map-postal.json', (data) => data)
