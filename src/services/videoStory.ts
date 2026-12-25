/** What the video of an address says, scene by scene. Scenes without data are left out. */
import { ADDRESS_MESSAGES, type InsightMetric } from '@/addressI18n'
import type { AppLanguage } from '@/i18n'
import { VIDEO_MESSAGES } from '@/videoI18n'
import type { PlaceKind } from './addressInsights'
import type { AddressProfile, Indicator } from './addressProfile'
import { partyColor, topParties } from './electionStatistics'
import { localizedPoiName } from './poiData'
import { postalRingsForLeaflet } from './postalGeometry'

export interface StoryRow {
  label: string
  value: string
  detail?: string
  emoji?: string
  /** 0–1, drawn as a bar. */
  share?: number
  color?: string
}

export type Ring = Array<[number, number]>

export type StoryBody =
  | {
      type: 'intro'
      place: string
      areas: string[]
      /** Outer rings as [latitude, longitude]: every municipality, this one, this postal code. */
      country: Ring[]
      city: Ring[]
      rings: Ring[]
      point: [number, number] | null
      names: { country: string; city: string; area: string }
    }
  | { type: 'rows'; rows: StoryRow[] }
  | { type: 'bars'; rows: StoryRow[] }
  | { type: 'claims'; rows: StoryRow[] }
  | { type: 'outro'; link: string; sources: string }

export interface StoryScene {
  /** Seconds. */
  duration: number
  title: string
  note: string
  body: StoryBody
}

export interface Story {
  rtl: boolean
  brand: string
  scenes: StoryScene[]
}

export interface StoryInput {
  language: AppLanguage
  brand: string
  profile: AddressProfile
  address: { displayName: string; lat: number; lon: number }
  hideNumber: boolean
  claims: Array<{ title: string; detail: string }>
  /** Outlines of all municipalities, as [longitude, latitude]. */
  outlines: Array<{ code: string; rings: Ring[] }>
  site: string
  format: {
    number: (value: number) => string
    percent: (value: number) => string
    year: (value: number) => string
    distance: (metres: number) => string
    metric: (metric: InsightMetric, value: number) => string
  }
}

const EMOJI: Record<PlaceKind, string> = {
  grocery: '🛒',
  bus: '🚌',
  daycare: '🧸',
  school: '🏫',
  pharmacy: '💊',
  health: '🏥',
  park: '🌳',
  sports: '⚽',
  library: '📚',
  cafe: '☕',
  train: '🚆',
  airport: '✈️',
}

const HOUSE_NUMBER = /\d+\s*(?:[a-zA-ZåäöÅÄÖ](?![\p{L}]))?(?:\s*[-–/]\s*\d*[a-zA-Z]?)?/gu

/** Keeps a Latin phrase in its own order inside right-to-left text. */
const isolate = (value: string) => `\u2068${value}\u2069`

/** The street or place name alone, without house numbers or postal codes. */
export function streetOnly(label: string): string {
  for (const part of label.split(',')) {
    const bare = part.replace(HOUSE_NUMBER, '').replace(/\s+/g, ' ').trim()
    if (/\p{L}{2}/u.test(bare)) return bare
  }
  return ''
}

export function buildStory(input: StoryInput): Story {
  const { language, profile, format } = input
  const text = ADDRESS_MESSAGES[language]
  const video = VIDEO_MESSAGES[language]
  const scenes: StoryScene[] = []
  const town = profile.municipality.names[language]
  const postal = profile.postal

  const short = input.address.displayName.split(', ').slice(0, 2).join(', ')
  const flipped = (rings: Ring[]): Ring[] =>
    rings.map((ring) => ring.map(([lon, lat]) => [lat, lon] as [number, number]))
  scenes.push({
    // The last zoom, to the address itself, happens only when it may be shown.
    duration: input.hideNumber ? 7 : 9,
    title: video.kicker,
    note: '',
    body: {
      type: 'intro',
      place: input.hideNumber ? streetOnly(input.address.displayName) || town : short,
      areas: [postal ? isolate(`${postal.code} ${postal.nameFi}`) : '', town].filter(Boolean),
      country: input.outlines.flatMap((area) => flipped(area.rings)),
      city: input.outlines
        .filter((area) => area.code === profile.municipality.code)
        .flatMap((area) => flipped(area.rings)),
      rings: postal ? postalRingsForLeaflet(postal) : [],
      point: input.hideNumber ? null : [input.address.lat, input.address.lon],
      names: {
        country: video.finland,
        city: town,
        area: postal ? isolate(`${postal.code} ${postal.nameFi}`) : town,
      },
    },
  })

  const places = profile.places.slice(0, 6)
  if (places.length)
    scenes.push({
      duration: 7,
      title: video.nearby,
      note: isolate(
        `© OpenStreetMap contributors${profile.placesDate ? ` · ${profile.placesDate}` : ''}`,
      ),
      body: {
        type: 'rows',
        rows: places.map((place) => ({
          emoji: EMOJI[place.kind],
          label: text.places[place.kind],
          detail: localizedPoiName(place.feature, language),
          value:
            place.minutes === null
              ? format.distance(place.metres)
              : video.minutes(format.number(place.minutes)),
        })),
      },
    })

  const figures = (items: Indicator[], wanted: InsightMetric[]): StoryRow[] =>
    wanted.flatMap((metric) => {
      const item = items.find((entry) => entry.metric === metric)
      if (!item) return []
      const { value, rank, total } = item.comparison
      return [
        {
          label: text.metrics[metric],
          value: format.metric(metric, value),
          detail: text.rankOf(rank, total),
          // Position among the areas ranked, so the first fills the bar.
          share: total > 1 ? 1 - (rank - 1) / total : 1,
        },
      ]
    })

  const residents = figures(profile.postalIndicators, [
    'population',
    'income',
    'students',
    'employed',
    'unemployed',
  ])
  if (residents.length && postal)
    scenes.push({
      duration: 7,
      title: text.residents,
      note: `Statistics Finland · Paavo ${format.year(postal.statisticsYear)}`,
      body: { type: 'bars', rows: residents },
    })

  const homes = figures(profile.livingIndicators, [
    'mean_age',
    'children_share',
    'dwelling_size',
    'rented_share',
    'flat_share',
  ])
  if (homes.length && postal)
    scenes.push({
      duration: 6,
      title: text.homes,
      note: `Statistics Finland · Paavo ${format.year(postal.releaseYear ?? postal.statisticsYear)}`,
      body: { type: 'bars', rows: homes },
    })

  const city = profile.municipal?.language
  const local = profile.languageIndicators.map((item) => ({
    metric: item.metric,
    share: item.comparison.value as number | null,
  }))
  const languages = (
    local.length
      ? local
      : city
        ? [
            { metric: 'language-finnish' as const, share: city.finnish },
            { metric: 'language-swedish' as const, share: city.swedish },
            { metric: 'language-other' as const, share: city.other },
          ]
        : []
  ).flatMap(({ metric, share }) =>
    share === null
      ? []
      : [{ label: text.metrics[metric], value: format.percent(share), share: share / 100 }],
  )
  if (languages.length) {
    const year = local.length ? (profile.languageArea?.year ?? 2015) : city!.year
    scenes.push({
      duration: 5,
      title: local.length
        ? profile.languageArea
          ? text.areaLanguages(profile.languageArea.name)
          : text.languages
        : text.cityLanguages(town),
      note: `${profile.languageArea ? text.regionSource : 'Statistics Finland'} · ${format.year(year)}`,
      body: { type: 'bars', rows: languages },
    })
  }

  const votes = voteScene(input, town)
  if (votes) scenes.push(votes)

  if (input.claims.length)
    scenes.push({
      duration: 6,
      title: video.highlights,
      note: '',
      body: {
        type: 'claims',
        rows: input.claims
          .slice(0, 3)
          .map((claim) => ({ label: claim.title, value: claim.detail })),
      },
    })

  scenes.push({
    duration: 4,
    title: video.outro,
    note: '',
    body: {
      type: 'outro',
      link: input.site,
      sources: `${video.sources}: Statistics Finland (CC BY 4.0) · © OpenStreetMap contributors${
        profile.district ? ' · DVV (CC BY 4.0)' : ''
      }`,
    },
  })

  return { rtl: language === 'fa', brand: input.brand, scenes }
}

/** The most local result there is: voting district, then municipality, then Vaasa's area. */
function voteScene(input: StoryInput, town: string): StoryScene | null {
  const { language, profile, format } = input
  const text = ADDRESS_MESSAGES[language]
  const rows = (results: Array<{ code: string; percent: number }>, names: PartyNames) =>
    results.slice(0, 5).map((result) => ({
      label: names[result.code]?.[language] ?? result.code,
      value: format.percent(result.percent),
      share: result.percent / 100,
      color: partyColor(result.code),
    }))
  type PartyNames = Record<string, Record<AppLanguage, string>>
  const scene = (title: string, note: string, bars: StoryRow[]): StoryScene => ({
    duration: 6,
    title,
    note,
    body: { type: 'bars', rows: bars },
  })
  const { district, municipal, election } = profile
  if (district && municipal)
    return scene(
      text.districtElections,
      `${text.district(district.name)} · Statistics Finland · ${format.year(district.year)}`,
      rows(district.parties, municipal.parties),
    )
  if (municipal?.election)
    return scene(
      text.cityElections(town),
      `Statistics Finland · ${format.year(municipal.election.year)}`,
      rows(municipal.election.parties, municipal.parties),
    )
  if (election)
    return scene(
      text.elections,
      `${election.dataset.scope[language]} · ${format.year(election.event.year)}`,
      rows(
        topParties(election.event, 5).map((r) => ({ code: r.party, percent: r.percent })),
        election.database.parties,
      ),
    )
  return null
}
