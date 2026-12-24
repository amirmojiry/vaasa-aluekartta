<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import L, { type Map } from 'leaflet'

import SaveAddress from '@/components/address/SaveAddress.vue'
import AddressSearch from '@/components/map/AddressSearch.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import { TILE_LAYER } from '@/config/map'
import { localizeAreaName, useI18n } from '@/i18n'
import { shortAddress, useAddressFormat } from '@/services/addressFormat'
import { addAddressMarker, readAddressSearchParams } from '@/services/addressMap'
import { loadAddressProfile, type AddressProfile, type Indicator } from '@/services/addressProfile'
import { topParties } from '@/services/electionStatistics'
import { localizedPoiName } from '@/services/poiData'
import { addPoiFeatureGroup } from '@/services/poiMap'
import type { NearbyPlace } from '@/services/addressInsights'

const { buildUrl, language } = useI18n()
const { text, number, percent, year, distance, metric: format } = useAddressFormat()
const address = readAddressSearchParams()
const heading = address ? shortAddress(address.displayName) : null

const loading = ref(Boolean(address))
const profile = shallowRef<AddressProfile | null>(null)
const partialFailure = computed(() => profile.value?.partialFailure ?? false)
const outside = computed(() => profile.value?.outside ?? false)
const minor = computed(() => profile.value?.minor ?? null)
const major = computed(() => profile.value?.major ?? null)
const postal = computed(() => profile.value?.postal ?? null)
const postalCollection = computed(() => profile.value?.postalCollection ?? null)
const places = computed(() => profile.value?.places ?? [])
const placesDate = computed(() => profile.value?.placesDate ?? '')
const centre = computed(() => profile.value?.centre ?? null)
const elections = computed(() => profile.value?.election ?? null)
const mapElement = ref<HTMLElement | null>(null)
let map: Map | null = null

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

type LinkedIndicator = Indicator & { href: string }

const linked = (items: Indicator[], level?: 'postal' | 'pienalue'): LinkedIndicator[] =>
  items.map((item) => ({
    ...item,
    href: level ? buildUrl({ metric: item.metric, level }) : '',
  }))
const postalIndicators = computed(() => linked(profile.value?.postalIndicators ?? [], 'postal'))
const livingIndicators = computed(() => linked(profile.value?.livingIndicators ?? []))
const languageIndicators = computed(() =>
  linked(profile.value?.languageIndicators ?? [], 'pienalue'),
)

const highlights = computed(() => {
  const items: Array<{ key: string; title: string; detail: string; href: string }> = []
  const add = (indicator: LinkedIndicator, scope: 'postal' | 'minor', dataYear: number) => {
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
          ? `${text.value.voteHighest(party)} · ${year(elections.value.event.year)}`
          : `${electionScope.value} · ${year(elections.value.event.year)}`,
        href: buildUrl({ party: first.party }),
      })
    }
  }
  return items
})

const electionScope = computed(() => elections.value?.dataset.scope[language.value] ?? '')

function partyName(code: string): string {
  return elections.value?.database.parties[code]?.[language.value] ?? code
}

function placeUrl(place: NearbyPlace): string {
  return `https://www.openstreetmap.org/${place.feature.properties.osmType}/${place.feature.properties.osmId}`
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
  if (!address) return
  profile.value = await loadAddressProfile(address.lat, address.lon)
  loading.value = false
  if (!outside.value) drawMap()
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
      <SaveAddress
        v-if="address && !loading && !outside"
        :label="address.displayName"
        :lat="address.lat"
        :lon="address.lon"
      />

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
                  <span>{{ text.cityAverage }}: {{ percent(item.city!) }}</span>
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
