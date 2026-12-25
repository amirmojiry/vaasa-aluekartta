/** Everything the address page and the comparison know about one point. */
import { AREAS } from '@/config/areas'
import { withPartyCodes } from '@/config/parties'
import { VAASA, type Municipality } from '@/config/municipalities'
import { VAASA_CENTER } from '@/config/map'
import type { AreaBoundary, PienalueBoundary } from '@/domain/areas'
import type {
  ElectionEvent,
  ElectionStatisticsDatabase,
  ResolvedElectionDataset,
} from '@/domain/elections'
import { LIVING_METRICS, type PostalCodeArea, type PostalCodeCollection } from '@/domain/postal'
import type { InsightMetric } from '@/addressI18n'
import {
  compareAmong,
  distanceMetres,
  MIN_MINOR_AREA_POPULATION,
  MIN_POSTAL_POPULATION,
  nearestPlaces,
  rankIn,
  walkingMinutes,
  type Comparison,
  type NearbyPlace,
} from './addressInsights'
import { findPienalueForPoint, pointInRings } from './addressSearch'
import { fetchStatisticsDatabase } from './areaStatistics'
import { fetchAreaRecords, fetchPienalueBoundaries } from './boundaryData'
import { districtOfLabel, fetchDistrictSnapshot, type DistrictResult } from './districtData'
import { fetchAreaLanguages } from './languageAreas'
import {
  fetchMunicipalityData,
  fetchNationalValues,
  locate,
  type MunicipalElection,
  type MunicipalLanguage,
} from './finlandData'
import { buildCityStatisticsSnapshot } from './cityStatistics'
import {
  featuredElection,
  fetchAreaElectionStatistics,
  fetchElectionStatisticsDatabase,
  topParties,
} from './electionStatistics'
import { fetchMunicipalityPoiFeatureCollection, fetchPoiFeatureCollection } from './poiData'
import { fetchMajorAreaPopulationHistoryDatabase } from './populationHistory'
import { fetchPostalCodeCollection, postalMetricValue } from './postalData'
import { findPostalCodeForPoint } from './postalGeometry'

export interface Indicator {
  metric: InsightMetric
  comparison: Comparison
  /** The values ranked among, for drawing the ranking. */
  values: number[]
  /** City-wide value, for the language shares only. */
  city?: number
  /** Among every postal code area in Finland, for postal code figures. */
  national?: { rank: number; total: number }
}

export interface ElectionSummary {
  dataset: ResolvedElectionDataset
  event: ElectionEvent
  database: ElectionStatisticsDatabase
  strongest: boolean
}

export interface AddressProfile {
  outside: boolean
  municipality: Municipality
  /** Municipality-wide figures, where there are no finer areas. */
  municipal: {
    language: MunicipalLanguage | null
    election: MunicipalElection | null
    parties: ElectionStatisticsDatabase['parties']
  } | null
  /** The address's own voting district, where it is known. */
  district: DistrictResult | null
  partialFailure: boolean
  minor: PienalueBoundary | null
  major: AreaBoundary | null
  postal: PostalCodeArea | null
  postalCollection: PostalCodeCollection | null
  postalIndicators: Indicator[]
  livingIndicators: Indicator[]
  languageIndicators: Indicator[]
  /** Where and when the neighbourhood language figures are from, outside Vaasa. */
  languageArea: { name: string; year: number; sourceUrl: string } | null
  places: NearbyPlace[]
  placesDate: string
  /** Distance to Vaasa Market Square; null elsewhere. */
  centre: { metres: number; minutes: number | null } | null
  election: ElectionSummary | null
}

function postalComparisons(profile: AddressProfile): void {
  const own = profile.postal
  if (!own || !profile.postalCollection) return
  const peers = profile.postalCollection.areas.filter(
    (area) =>
      area.municipality === profile.municipality.code &&
      (area.population ?? 0) >= MIN_POSTAL_POPULATION,
  )
  const compare = (metric: InsightMetric, pick: (area: PostalCodeArea) => number | null) => {
    const values = peers.flatMap((area) => {
      const value = pick(area)
      return value === null ? [] : [{ id: area.code, value }]
    })
    const comparison = compareAmong(values, own.code)
    return comparison ? [{ metric, comparison, values: values.map((item) => item.value) }] : []
  }
  profile.postalIndicators = (
    ['income', 'students', 'unemployed', 'employed', 'population'] as const
  ).flatMap((metric) => compare(metric, (area) => postalMetricValue(area, metric)))
  profile.livingIndicators = LIVING_METRICS.flatMap((metric) =>
    compare(metric, (area) => area.living[metric]),
  )
}

async function nationalRanks(profile: AddressProfile): Promise<void> {
  const values = await fetchNationalValues()
  for (const indicator of [...profile.postalIndicators, ...profile.livingIndicators]) {
    const sorted = values[indicator.metric]
    if (sorted) indicator.national = rankIn(sorted, indicator.comparison.value)
  }
}

async function languageComparisons(name: string): Promise<Indicator[]> {
  const [database, history] = await Promise.all([
    fetchStatisticsDatabase(),
    fetchMajorAreaPopulationHistoryDatabase(),
  ])
  if (!database.areas[`pienalue:${name}`]) return []
  const city = buildCityStatisticsSnapshot(database, history).language2015
  const peers = Object.entries(database.areas).filter(
    ([key, record]) => key.startsWith('pienalue:') && record.p >= MIN_MINOR_AREA_POPULATION,
  )
  return (
    [
      ['language-finnish', 0, city.finnish],
      ['language-swedish', 1, city.swedish],
      ['language-other', 2, city.other],
    ] as const
  ).flatMap(([metric, index, cityValue]) => {
    const values = peers.map(([key, record]) => ({ id: key, value: record.l[index] }))
    const comparison = compareAmong(values, `pienalue:${name}`)
    return comparison
      ? [{ metric, comparison, city: cityValue, values: values.map((item) => item.value) }]
      : []
  })
}

async function electionSummary(majorName: string): Promise<ElectionSummary | null> {
  const [dataset, database] = await Promise.all([
    fetchAreaElectionStatistics('suuralue', majorName),
    fetchElectionStatisticsDatabase(),
  ])
  const event = dataset ? featuredElection(dataset) : null
  if (!dataset || !event) return null
  const [first] = topParties(event, 1)
  // "Strongest district" is only claimed between districts that match their area exactly.
  const rivals = Object.values(database.areas).flatMap((area) => {
    if (area.coverage !== 'exact') return []
    const match = area.events.find((item) => item.id === event.id)
    const result = match?.parties.find(([party]) => party === first?.party)
    return result ? [result[2]] : []
  })
  const strongest = Boolean(
    first &&
    dataset.coverage === 'exact' &&
    rivals.length > 3 &&
    first.percent >= Math.max(...rivals),
  )
  return { dataset, event, database, strongest }
}

type Attempt = (task: () => Promise<void>) => Promise<void>

async function findDistrict(
  municipality: string,
  postal: PostalCodeArea | null,
  label: string,
): Promise<DistrictResult | null> {
  if (!postal) return null
  const snapshot = await fetchDistrictSnapshot(municipality)
  const district = snapshot && districtOfLabel(snapshot, label, postal.code)
  return district && withPartyCodes(district)
}

/** Vaasa's address also has a voting district, compared with the city as a whole. */
async function vaasaDistrict(profile: AddressProfile, label: string): Promise<void> {
  const district = await findDistrict(VAASA.code, profile.postal, label)
  if (!district) return
  const [{ election }, database] = await Promise.all([
    fetchMunicipalityData(VAASA.code),
    fetchElectionStatisticsDatabase(),
  ])
  profile.district = district
  profile.municipal = {
    // Vaasa's languages are shown for its own areas instead.
    language: null,
    election: election && withPartyCodes(election),
    parties: database.parties,
  }
}

/** Outside Vaasa there are postal code figures, municipality-wide ones and nearby places. */
async function describeElsewhere(
  profile: AddressProfile,
  { municipality, data }: NonNullable<Awaited<ReturnType<typeof locate>>>,
  lat: number,
  lon: number,
  label: string,
  attempt: Attempt,
): Promise<void> {
  const { postal, language, election } = data
  profile.outside = false
  // Nothing about Vaasa is missing from this page.
  profile.partialFailure = false
  profile.municipality = municipality
  profile.centre = null
  profile.municipal = { language, election: election && withPartyCodes(election), parties: {} }
  profile.postalCollection = postal
  profile.postal = findPostalCodeForPoint(lat, lon, postal.areas)
  postalComparisons(profile)
  await Promise.all([
    attempt(() => nationalRanks(profile)),
    attempt(async () => {
      const found = await fetchAreaLanguages(municipality.code, lat, lon)
      if (!found) return
      const { indicators, ...area } = found
      profile.languageIndicators = indicators
      profile.languageArea = area
    }),
    attempt(async () => {
      profile.district = await findDistrict(municipality.code, profile.postal, label)
    }),
    attempt(async () => {
      profile.municipal!.parties = (await fetchElectionStatisticsDatabase()).parties
    }),
    attempt(async () => {
      const collection = await fetchMunicipalityPoiFeatureCollection(municipality.code)
      profile.places = nearestPlaces(collection.features, lat, lon)
      profile.placesDate = collection.generatedAt?.slice(0, 10) ?? ''
    }),
  ])
}

export async function loadAddressProfile(
  lat: number,
  lon: number,
  /** The geocoder's name for the point, which tells the street address. */
  label: string,
): Promise<AddressProfile> {
  const [centreLat, centreLon] = VAASA_CENTER
  const metres = distanceMetres(lat, lon, centreLat, centreLon)
  const profile: AddressProfile = {
    outside: false,
    municipality: VAASA,
    municipal: null,
    district: null,
    partialFailure: false,
    minor: null,
    major: null,
    postal: null,
    postalCollection: null,
    postalIndicators: [],
    livingIndicators: [],
    languageIndicators: [],
    languageArea: null,
    places: [],
    placesDate: '',
    centre: { metres, minutes: walkingMinutes(metres) },
    election: null,
  }
  const attempt = async (task: () => Promise<void>) => {
    try {
      await task()
    } catch {
      profile.partialFailure = true
    }
  }

  await attempt(async () => {
    const [minorAreas, majorAreas] = await Promise.all([
      fetchPienalueBoundaries(AREAS),
      fetchAreaRecords(AREAS),
    ])
    profile.minor = findPienalueForPoint(lat, lon, minorAreas)
    profile.major =
      (profile.minor
        ? majorAreas.get(profile.minor.parentSlug)
        : [...majorAreas.values()].find((area) => pointInRings(lat, lon, area.rings))) ?? null
    profile.outside = !profile.major && !profile.minor
  })
  // Asked even when the Vaasa boundaries failed to load, so that an address elsewhere
  // is never described with Vaasa's places and figures.
  if (!profile.major && !profile.minor) {
    let found: Awaited<ReturnType<typeof locate>> = null
    await attempt(async () => {
      found = await locate(lat, lon)
    })
    const elsewhere = found as Awaited<ReturnType<typeof locate>>
    if (elsewhere && elsewhere.municipality.code !== VAASA.code) {
      await describeElsewhere(profile, elsewhere, lat, lon, label, attempt)
      return profile
    }
    if (elsewhere) profile.outside = false
    else if (profile.outside) return profile
  }

  await Promise.all([
    attempt(async () => {
      profile.postalCollection = await fetchPostalCodeCollection()
      profile.postal = findPostalCodeForPoint(lat, lon, profile.postalCollection.areas)
      postalComparisons(profile)
      await attempt(() => nationalRanks(profile))
      await attempt(() => vaasaDistrict(profile, label))
    }),
    attempt(async () => {
      const collection = await fetchPoiFeatureCollection()
      profile.places = nearestPlaces(collection.features, lat, lon)
      profile.placesDate = collection.generatedAt?.slice(0, 10) ?? ''
    }),
    attempt(async () => {
      if (profile.minor) profile.languageIndicators = await languageComparisons(profile.minor.name)
    }),
    attempt(async () => {
      if (profile.major) profile.election = await electionSummary(profile.major.name)
    }),
  ])
  return profile
}
