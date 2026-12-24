<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import L, { type Map } from 'leaflet'

import { ADDRESS_MESSAGES, type InsightMetric } from '@/addressI18n'
import AddressSearch from '@/components/map/AddressSearch.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import { AREAS } from '@/config/areas'
import { TILE_LAYER, VAASA_CENTER } from '@/config/map'
import type { AreaBoundary, PienalueBoundary } from '@/domain/areas'
import type {
  ElectionEvent,
  ElectionStatisticsDatabase,
  ResolvedElectionDataset,
} from '@/domain/elections'
import { LIVING_METRICS, type PostalCodeArea, type PostalCodeCollection } from '@/domain/postal'
import type { CompactAreaStatisticRecord } from '@/domain/statistics'
import { localeForLanguage, localizeAreaName, useI18n } from '@/i18n'
import {
  compareAmong,
  distanceMetres,
  isMostlyInside,
  MIN_MINOR_AREA_POPULATION,
  MIN_POSTAL_POPULATION,
  nearestPlaces,
  walkingMinutes,
  type Comparison,
  type NearbyPlace,
} from '@/services/addressInsights'
import { addAddressMarker, readAddressSearchParams } from '@/services/addressMap'
import { findPienalueForPoint, pointInRings } from '@/services/addressSearch'
import { fetchStatisticsDatabase } from '@/services/areaStatistics'
import { fetchAreaRecords, fetchPienalueBoundaries } from '@/services/boundaryData'
import { buildCityStatisticsSnapshot } from '@/services/cityStatistics'
import {
  featuredElection,
  fetchAreaElectionStatistics,
  fetchElectionStatisticsDatabase,
  topParties,
} from '@/services/electionStatistics'
import { fetchPoiFeatureCollection, localizedPoiName } from '@/services/poiData'
import { addPoiFeatureGroup } from '@/services/poiMap'
import { fetchMajorAreaPopulationHistoryDatabase } from '@/services/populationHistory'
import { fetchPostalCodeCollection, postalMetricValue } from '@/services/postalData'
import { findPostalCodeForPoint } from '@/services/postalGeometry'

const { buildUrl, language } = useI18n()
const address = readAddressSearchParams()
const text = computed(() => ADDRESS_MESSAGES[language.value])
// Nominatim appends region and country to every label; the first parts are enough for a heading.
const heading = address?.displayName.split(', ').slice(0, 4).join(', ')

const loading = ref(Boolean(address))
const partialFailure = ref(false)
const outside = ref(false)
const minor = shallowRef<PienalueBoundary | null>(null)
const major = shallowRef<AreaBoundary | null>(null)
const postal = shallowRef<PostalCodeArea | null>(null)
const postalCollection = shallowRef<PostalCodeCollection | null>(null)
const cityPostals = shallowRef<PostalCodeArea[]>([])
const places = shallowRef<NearbyPlace[]>([])
const placesDate = ref('')
const statistics = shallowRef<{
  own: CompactAreaStatisticRecord
  minorAreas: Array<[string, CompactAreaStatisticRecord]>
  city: Record<'language-finnish' | 'language-swedish' | 'language-other', number>
} | null>(null)
const elections = shallowRef<{
  dataset: ResolvedElectionDataset
  event: ElectionEvent
  database: ElectionStatisticsDatabase
  strongest: boolean
} | null>(null)
const mapElement = ref<HTMLElement | null>(null)
let map: Map | null = null

const locale = computed(() => localeForLanguage(language.value))
const number = (value: number, digits = 0) =>
  new Intl.NumberFormat(locale.value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
const percent = (value: number) =>
  new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 1 }).format(
    value / 100,
  )
const money = (value: number) =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value)
const year = (value: number) =>
  new Intl.NumberFormat(locale.value, { useGrouping: false }).format(value)
const distance = (metres: number) =>
  metres < 1000
    ? text.value.metres(number(Math.round(metres / 10) * 10))
    : text.value.kilometres(number(metres / 1000, 1))

const format = (metric: InsightMetric, value: number) => {
  if (metric === 'income') return money(value)
  if (metric === 'population') return number(value)
  if (metric === 'mean_age') return text.value.years(number(value))
  if (metric === 'dwelling_size') return text.value.squareMetres(number(value))
  return percent(value)
}

const majorName = computed(() =>
  major.value ? localizeAreaName(major.value.names, major.value.name, language.value) : '',
)
const minorName = computed(() =>
  minor.value ? localizeAreaName(minor.value.names, minor.value.name, language.value) : '',
)
const postalName = computed(() => {
  if (!postal.value) return ''
  const name =
    language.value === 'fi' ? postal.value.nameFi : postal.value.nameSv || postal.value.nameFi
  return `${postal.value.code} · ${name}`
})

const areaLinks = computed(() => {
  const links: Array<{ label: string; name: string; href: string }> = []
  const marker = address
    ? { addressLat: address.lat, addressLon: address.lon, addressLabel: address.displayName }
    : {}
  if (minor.value)
    links.push({
      label: text.value.minor,
      name: minorName.value,
      href: buildUrl({ pienalue: minor.value.relationId, ...marker }),
    })
  if (major.value)
    links.push({
      label: text.value.major,
      name: majorName.value,
      href: buildUrl({ area: major.value.slug, ...marker }),
    })
  if (postal.value)
    links.push({
      label: text.value.postal,
      name: postalName.value,
      href: buildUrl({ postal: postal.value.code, ...marker }),
    })
  return links
})

interface Indicator {
  metric: InsightMetric
  comparison: Comparison
  href: string
}

const postalIndicators = computed<Indicator[]>(() => {
  const own = postal.value
  if (!own) return []
  const peers = cityPostals.value.filter((area) => (area.population ?? 0) >= MIN_POSTAL_POPULATION)
  return (['income', 'students', 'unemployed', 'employed', 'population'] as const).flatMap(
    (metric) => {
      const values = peers.flatMap((area) => {
        const value = postalMetricValue(area, metric)
        return value === null ? [] : [{ id: area.code, value }]
      })
      const comparison = compareAmong(values, own.code)
      return comparison ? [{ metric, comparison, href: buildUrl({ metric, level: 'postal' }) }] : []
    },
  )
})

const livingIndicators = computed<Indicator[]>(() => {
  const own = postal.value
  if (!own) return []
  const peers = cityPostals.value.filter((area) => (area.population ?? 0) >= MIN_POSTAL_POPULATION)
  return LIVING_METRICS.flatMap((metric) => {
    const values = peers.flatMap((area) => {
      const value = area.living[metric]
      return value === null ? [] : [{ id: area.code, value }]
    })
    const comparison = compareAmong(values, own.code)
    return comparison ? [{ metric, comparison, href: '' }] : []
  })
})

const languageIndicators = computed<Array<Indicator & { city: number }>>(() => {
  const data = statistics.value
  const own = minor.value
  if (!data || !own) return []
  const peers = data.minorAreas.filter(([, record]) => record.p >= MIN_MINOR_AREA_POPULATION)
  return (
    [
      ['language-finnish', 0],
      ['language-swedish', 1],
      ['language-other', 2],
    ] as const
  ).flatMap(([metric, index]) => {
    const comparison = compareAmong(
      peers.map(([name, record]) => ({ id: name, value: record.l[index] })),
      own.name,
    )
    return comparison
      ? [
          {
            metric,
            comparison,
            city: data.city[metric],
            href: buildUrl({ metric, level: 'pienalue' }),
          },
        ]
      : []
  })
})

const highlights = computed(() => {
  const items: Array<{ key: string; title: string; detail: string; href: string }> = []
  const add = (indicator: Indicator, scope: 'postal' | 'minor', dataYear: number) => {
    const { standing, value, total } = indicator.comparison
    if (standing === 'middle') return
    items.push({
      key: indicator.metric,
      title: text.value.claims[indicator.metric][standing],
      detail: `${format(indicator.metric, value)} · ${text.value.scope[scope](number(total))} · ${year(dataYear)}`,
      href: indicator.href,
    })
  }
  for (const indicator of postalIndicators.value)
    add(indicator, 'postal', postal.value?.statisticsYear ?? 0)
  for (const indicator of livingIndicators.value)
    add({ ...indicator, href: '#homes' }, 'postal', postal.value?.statisticsYear ?? 0)
  for (const indicator of languageIndicators.value) add(indicator, 'minor', 2015)

  const grocery = places.value.find((place) => place.kind === 'grocery')
  if (grocery)
    items.push({
      key: 'grocery',
      title: text.value.walkHighlight(
        text.value.places.grocery,
        distance(grocery.metres),
        number(grocery.minutes),
      ),
      detail: localizedPoiName(grocery.feature, language.value),
      href: '#daily-life',
    })

  if (elections.value) {
    const [first] = topParties(elections.value.event, 1)
    if (first) {
      const party = partyName(first.party)
      items.push({
        key: 'vote',
        title: text.value.voteLead(party, percent(first.percent)),
        detail: elections.value.strongest
          ? text.value.voteHighest(party)
          : `${electionScope.value} · ${year(elections.value.event.year)}`,
        href: buildUrl({ party: first.party }),
      })
    }
  }
  return items
})

const centre = computed(() => {
  if (!address) return null
  const [lat, lon] = VAASA_CENTER
  const metres = distanceMetres(address.lat, address.lon, lat, lon)
  return { metres, minutes: walkingMinutes(metres) }
})

const electionScope = computed(() => elections.value?.dataset.scope[language.value] ?? '')

function partyName(code: string): string {
  return elections.value?.database.parties[code]?.[language.value] ?? code
}

function placeUrl(place: NearbyPlace): string {
  return `https://www.openstreetmap.org/${place.feature.properties.osmType}/${place.feature.properties.osmId}`
}

async function loadElections(slugName: string): Promise<void> {
  const [dataset, database] = await Promise.all([
    fetchAreaElectionStatistics('suuralue', slugName),
    fetchElectionStatisticsDatabase(),
  ])
  const event = dataset ? featuredElection(dataset) : null
  if (!dataset || !event) return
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
  elections.value = { dataset, event, database, strongest }
}

async function load(): Promise<void> {
  if (!address) return
  const { lat, lon } = address

  const attempt = async (task: () => Promise<void>) => {
    try {
      await task()
    } catch {
      partialFailure.value = true
    }
  }

  let cityRings: AreaBoundary['rings'] = []
  await attempt(async () => {
    const [minorAreas, majorAreas] = await Promise.all([
      fetchPienalueBoundaries(AREAS),
      fetchAreaRecords(AREAS),
    ])
    cityRings = [...majorAreas.values()].flatMap((area) => area.rings)
    minor.value = findPienalueForPoint(lat, lon, minorAreas)
    major.value =
      (minor.value
        ? majorAreas.get(minor.value.parentSlug)
        : [...majorAreas.values()].find((area) => pointInRings(lat, lon, area.rings))) ?? null
    outside.value = !major.value && !minor.value
  })
  if (outside.value) {
    loading.value = false
    return
  }

  await Promise.all([
    attempt(async () => {
      const collection = await fetchPostalCodeCollection()
      postalCollection.value = collection
      postal.value = findPostalCodeForPoint(lat, lon, collection.areas)
      cityPostals.value = collection.areas.filter((area) => isMostlyInside(area, cityRings))
    }),
    attempt(async () => {
      const collection = await fetchPoiFeatureCollection()
      places.value = nearestPlaces(collection.features, lat, lon)
      placesDate.value = collection.generatedAt?.slice(0, 10) ?? ''
    }),
    attempt(async () => {
      const name = minor.value?.name
      if (!name) return
      const [database, history] = await Promise.all([
        fetchStatisticsDatabase(),
        fetchMajorAreaPopulationHistoryDatabase(),
      ])
      const own = database.areas[`pienalue:${name}`]
      if (!own) return
      const city = buildCityStatisticsSnapshot(database, history).language2015
      statistics.value = {
        own,
        minorAreas: Object.entries(database.areas)
          .filter(([key]) => key.startsWith('pienalue:'))
          .map(([key, record]) => [key.slice('pienalue:'.length), record]),
        city: {
          'language-finnish': city.finnish,
          'language-swedish': city.swedish,
          'language-other': city.other,
        },
      }
    }),
    attempt(async () => {
      if (major.value) await loadElections(major.value.name)
    }),
  ])
  loading.value = false
}

function drawMap(): void {
  if (!address || !mapElement.value) return
  map = L.map(mapElement.value).setView([address.lat, address.lon], 15)
  L.tileLayer(TILE_LAYER.url, TILE_LAYER.options).addTo(map)
  // Far-away stations and airports would zoom the map out to the whole city.
  const near = places.value.filter((place) => place.metres <= 2000).map((place) => place.feature)
  addPoiFeatureGroup(map, near, language.value)
  addAddressMarker(map, address)
}

onMounted(async () => {
  await load()
  drawMap()
})

onBeforeUnmount(() => {
  map?.remove()
  map = null
})
</script>

<template>
  <main class="area-detail-page address-page">
    <header class="area-detail-hero">
      <div class="area-detail-hero__inner">
        <div class="area-detail-toolbar">
          <a class="area-back-link" :href="buildUrl()">← {{ text.back }}</a>
          <LanguageSwitcher />
        </div>
        <p class="eyebrow">{{ text.eyebrow }}</p>
        <h1 dir="auto">{{ heading ?? text.invalid }}</h1>
        <nav v-if="areaLinks.length" class="address-page__areas" :aria-label="text.belongsTo">
          <a v-for="link in areaLinks" :key="link.label" :href="link.href">
            <small>{{ link.label }}</small>
            <strong>{{ link.name }}</strong>
          </a>
        </nav>
      </div>
    </header>

    <div class="address-page__body">
      <AddressSearch />

      <p v-if="loading" class="address-card" role="status">{{ text.loading }}</p>
      <p v-else-if="outside" class="address-card" role="status">{{ text.outside }}</p>
      <p v-if="partialFailure" class="address-card" role="alert">{{ text.failed }}</p>

      <template v-if="address && !outside">
        <template v-if="!loading">
          <section class="address-card" aria-labelledby="highlights-title">
            <h2 id="highlights-title">{{ text.highlights }}</h2>
            <p v-if="!highlights.length">{{ text.noHighlights }}</p>
            <ul v-else class="address-highlights">
              <li v-for="item in highlights" :key="item.key">
                <a :href="item.href">
                  <strong>{{ item.title }}</strong>
                  <span>{{ item.detail }}</span>
                </a>
              </li>
            </ul>
          </section>

          <section v-if="places.length" id="daily-life" class="address-card">
            <h2>{{ text.daily }}</h2>
            <ul class="address-places">
              <li v-for="place in places" :key="place.kind">
                <span class="address-places__kind">{{ text.places[place.kind] }}</span>
                <a :href="placeUrl(place)" target="_blank" rel="noreferrer" dir="auto">
                  {{ localizedPoiName(place.feature, language) }}
                </a>
                <strong>{{ distance(place.metres) }}</strong>
                <small>
                  {{ text.walk(number(place.minutes)) }}
                  <template v-if="place.withinKilometre > 1">
                    · {{ text.within(number(place.withinKilometre)) }}
                  </template>
                </small>
              </li>
              <li v-if="centre">
                <span class="address-places__kind">{{ text.centre }}</span>
                <strong>{{ distance(centre.metres) }}</strong>
                <small>{{ text.walk(number(centre.minutes)) }}</small>
              </li>
            </ul>
            <p class="address-card__note">{{ text.dailyNote }}</p>
          </section>

          <section v-if="postalIndicators.length" class="address-card">
            <h2>
              {{ text.residents }} <small>{{ year(postal!.statisticsYear) }}</small>
            </h2>
            <dl class="address-stats">
              <div v-for="item in postalIndicators" :key="item.metric">
                <dt>
                  <a :href="item.href">{{ text.metrics[item.metric] }}</a>
                </dt>
                <dd>
                  <strong>{{ format(item.metric, item.comparison.value) }}</strong>
                  <span>{{ text.rankOf(item.comparison.rank, item.comparison.total) }}</span>
                  <span>{{ text.median }}: {{ format(item.metric, item.comparison.median) }}</span>
                </dd>
              </div>
            </dl>
            <p class="address-card__note">
              {{ text.residentsNote(postalIndicators[0]!.comparison.total) }}
              <a :href="postalCollection?.sourceUrl" target="_blank" rel="noreferrer">
                Statistics Finland · Paavo
              </a>
            </p>
          </section>

          <section v-if="livingIndicators.length" id="homes" class="address-card">
            <h2>
              {{ text.homes }} <small>Paavo {{ year(postal!.releaseYear!) }}</small>
            </h2>
            <dl class="address-stats">
              <div v-for="item in livingIndicators" :key="item.metric">
                <dt>{{ text.metrics[item.metric] }}</dt>
                <dd>
                  <strong>{{ format(item.metric, item.comparison.value) }}</strong>
                  <span>{{ text.rankOf(item.comparison.rank, item.comparison.total) }}</span>
                  <span>{{ text.median }}: {{ format(item.metric, item.comparison.median) }}</span>
                </dd>
              </div>
            </dl>
          </section>

          <section v-if="languageIndicators.length" class="address-card">
            <h2>
              {{ text.languages }} <small>{{ year(2015) }}</small>
            </h2>
            <dl class="address-stats">
              <div v-for="item in languageIndicators" :key="item.metric">
                <dt>
                  <a :href="item.href">{{ text.metrics[item.metric] }}</a>
                </dt>
                <dd>
                  <strong>{{ percent(item.comparison.value) }}</strong>
                  <span>{{ text.cityAverage }}: {{ percent(item.city) }}</span>
                </dd>
              </div>
            </dl>
          </section>

          <section v-if="elections" class="address-card">
            <h2>
              {{ text.elections }} <small>{{ year(elections.event.year) }}</small>
            </h2>
            <ol class="address-votes">
              <li v-for="result in topParties(elections.event, 3)" :key="result.party">
                <a :href="buildUrl({ party: result.party })">{{ partyName(result.party) }}</a>
                <strong>{{ percent(result.percent) }}</strong>
              </li>
            </ol>
            <p class="address-card__note">
              {{ electionScope }}
              <template v-if="elections.dataset.coverage !== 'exact'">
                · {{ text.coverage[elections.dataset.coverage] }}
              </template>
              <a :href="elections.dataset.sourceUrl" target="_blank" rel="noreferrer">
                {{ text.details }}
              </a>
            </p>
          </section>
        </template>

        <section class="address-card">
          <h2>{{ text.map }}</h2>
          <div
            ref="mapElement"
            class="map-canvas address-map"
            role="region"
            :aria-label="text.map"
          />
        </section>

        <p class="address-card__note">
          {{ text.aboutText }}
          <template v-if="placesDate">{{ text.placesDate }}: {{ placesDate }}</template>
        </p>
      </template>
    </div>
  </main>
</template>
