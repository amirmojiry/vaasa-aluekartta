<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import L, { type Map } from 'leaflet'

import AddressActions from '@/components/address/AddressActions.vue'
import BuildingCard from '@/components/address/BuildingCard.vue'
import CompaniesCard from '@/components/address/CompaniesCard.vue'
import CopyButton from '@/components/ui/CopyButton.vue'
import { BUILDING_TEXT } from '@/buildingI18n'
import { folded, setFolded } from '@/services/collapsedSections'
import { fetchBuildings, streetAndNumber, type Building } from '@/services/buildingInfo'
import HousingCard from '@/components/address/HousingCard.vue'
import TravelPicker from '@/components/address/TravelPicker.vue'
import TravelTime from '@/components/address/TravelTime.vue'
import CardHeading from '@/components/ui/CardHeading.vue'
import PartyLogo from '@/components/ui/PartyLogo.vue'
import Pictogram from '@/components/ui/Pictogram.vue'
import PlaceLoader from '@/components/ui/PlaceLoader.vue'
import RankChart from '@/components/ui/RankChart.vue'
import { METRIC_ICONS, PLACE_ICONS, SECTION_ICONS } from '@/config/icons'
import { shopLogo } from '@/config/shops'
import { VAASA } from '@/config/municipalities'
import { TILE_LAYER } from '@/config/map'
import { localizeAreaName, useI18n } from '@/i18n'
import { shortAddress, useAddressFormat } from '@/services/addressFormat'
import { addAddressMarker, readAddressSearchParams } from '@/services/addressMap'
import { loadAddressProfile, type AddressProfile, type Indicator } from '@/services/addressProfile'
import { topParties } from '@/services/electionStatistics'
import { buildStory } from '@/services/videoStory'
import { fetchMunicipalityMap } from '@/services/nationData'
import { localizedPoiName } from '@/services/poiData'
import { travelMinutes, travelMode } from '@/services/travel'
import { TRAVEL_NAMES } from '@/travelI18n'
import { addPoiFeatureGroup } from '@/services/poiMap'
import type { NearbyPlace } from '@/services/addressInsights'

const { buildUrl, language, t } = useI18n()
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
const town = computed(() => profile.value?.municipality ?? VAASA)
// Only Vaasa has area, ranking and party pages to link to.
const inVaasa = computed(() => town.value.code === VAASA.code)
const cityName = computed(() => town.value.names[language.value])
const municipal = computed(() => profile.value?.municipal ?? null)
const district = computed(() => profile.value?.district ?? null)
const municipalLanguages = computed(() => {
  const data = municipal.value?.language
  if (!data) return []
  return [
    { metric: 'language-finnish' as const, share: data.finnish },
    { metric: 'language-swedish' as const, share: data.swedish },
    { metric: 'language-other' as const, share: data.other },
  ]
})
const languageArea = computed(() => profile.value?.languageArea ?? null)
// Vaasa's area figures date from 2015.
const languageYear = computed(() => languageArea.value?.year ?? 2015)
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
  // Swedish names are the ones used in bilingual Vaasa; elsewhere Finnish is the common one.
  const name =
    language.value !== 'fi' && inVaasa.value
      ? postal.value.nameSv || postal.value.nameFi
      : postal.value.nameFi
  return `${postal.value.code} · ${name}`
})

const houseNumber = address ? streetAndNumber(address.displayName) : null
/** Null while the register is being asked. */
const buildings = shallowRef<Building[] | null>(null)
const buildingText = computed(() => BUILDING_TEXT(language.value))
const builtYears = computed(() => [
  ...new Set((buildings.value ?? []).flatMap((building) => building.completed ?? [])),
])
/** The search, filled in with what is known, so that only the number is left to type. */
const searchHref = computed(() => {
  const street = houseNumber ? `${houseNumber.street} ${houseNumber.number}` : heading
  return buildUrl({ q: [street, town.value.names.fi].filter(Boolean).join(', ') })
})

const areaLinks = computed(() => {
  const links: Array<{ label: string; name: string; href: string | undefined; copy?: string }> = []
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
  if (!inVaasa.value) links.push({ label: text.value.town, name: cityName.value, href: undefined })
  if (postal.value)
    links.push({
      label: text.value.postal,
      name: postalName.value,
      href: inVaasa.value ? buildUrl({ postal: postal.value.code, ...marker }) : undefined,
      copy: postal.value.code,
    })
  if (builtYears.value.length)
    links.push({
      label: buildingText.value.built,
      name: builtYears.value.slice(0, 3).map(year).join(' · '),
      href: undefined,
    })
  return links
})

/** Shares are also drawn as ten figures. */
const isShare = (metric: Indicator['metric']) =>
  !['income', 'population', 'mean_age', 'dwelling_size'].includes(metric)

type LinkedIndicator = Indicator & { href: string }

const linked = (items: Indicator[], level?: 'postal' | 'pienalue'): LinkedIndicator[] =>
  items.map((item) => ({
    ...item,
    href: level && inVaasa.value ? buildUrl({ metric: item.metric, level }) : '',
  }))
const postalIndicators = computed(() => linked(profile.value?.postalIndicators ?? [], 'postal'))
const livingIndicators = computed(() => linked(profile.value?.livingIndicators ?? []))
const languageIndicators = computed(() =>
  linked(profile.value?.languageIndicators ?? [], 'pienalue'),
)

const highlights = computed(() => {
  const items: Array<{
    key: string
    title: string
    detail: string
    href: string
    icon: typeof SECTION_ICONS.daily
  }> = []
  const add = (
    indicator: LinkedIndicator,
    scope: 'postal' | 'minor' | 'area',
    dataYear: number,
  ) => {
    const { standing, value, total } = indicator.comparison
    if (standing === 'middle') return
    items.push({
      key: indicator.metric,
      icon: METRIC_ICONS[indicator.metric],
      title: text.value.claims[indicator.metric][standing],
      detail: `${format(indicator.metric, value)} · ${text.value.scope[scope](number(total), cityName.value)} · ${year(dataYear)}`,
      href: indicator.href || '#residents',
    })
  }
  for (const indicator of postalIndicators.value)
    add(indicator, 'postal', postal.value?.statisticsYear ?? 0)
  for (const indicator of livingIndicators.value)
    add({ ...indicator, href: '#homes' }, 'postal', postal.value?.statisticsYear ?? 0)
  for (const indicator of languageIndicators.value)
    add(
      { ...indicator, href: indicator.href || '#languages' },
      languageArea.value ? 'area' : 'minor',
      languageYear.value,
    )

  const grocery = places.value.find((place) => place.kind === 'grocery')
  if (grocery) {
    const mode = travelMode.value
    const minutes = travelMinutes(grocery.metres, mode)
    const kind = text.value.places.grocery
    const far = distance(grocery.metres)
    items.push({
      key: 'grocery',
      icon: PLACE_ICONS.grocery,
      title:
        minutes === null
          ? text.value.distanceHighlight(kind, far)
          : mode === 'walk'
            ? text.value.walkHighlight(kind, far, number(minutes))
            : `${text.value.distanceHighlight(kind, far)} · ${TRAVEL_NAMES[language.value].minutes(number(minutes))} ${TRAVEL_NAMES[language.value][mode]}`,
      detail: localizedPoiName(grocery.feature, language.value),
      href: '#daily-life',
    })
  }

  // One vote highlight: the voting district's, where it is known.
  if (elections.value && !district.value) {
    const [first] = topParties(elections.value.event, 1)
    if (first) {
      const party = partyName(first.party)
      items.push({
        key: 'vote',
        icon: SECTION_ICONS.elections,
        title: text.value.voteLead(party, percent(first.percent)),
        detail: elections.value.strongest
          ? `${text.value.voteHighest(party)} · ${year(elections.value.event.year)}`
          : `${electionScope.value} · ${year(elections.value.event.year)}`,
        href: buildUrl({ party: first.party, city: town.value.code }),
      })
    }
  }
  const vote = district.value ?? municipal.value?.election
  const [leader] = vote?.parties ?? []
  if (vote && leader) {
    items.push({
      key: 'vote',
      icon: SECTION_ICONS.elections,
      title: text.value.voteLead(municipalParty(leader.code), percent(leader.percent)),
      detail: district.value
        ? `${text.value.district(district.value.name)} · ${year(vote.year)}`
        : `${text.value.wholeCity(cityName.value)} · ${year(vote.year)}`,
      href: '#votes',
    })
  }
  return items
})

const site = `${window.location.host}${import.meta.env.BASE_URL}`
const pageUrl = window.location.href

async function story(hideNumber: boolean) {
  // The video can do without the country's outlines if they cannot be had.
  const outlines = await fetchMunicipalityMap().then(
    (data) => data.areas,
    () => [],
  )
  return buildStory({
    outlines,
    language: language.value,
    brand: t('appName'),
    profile: profile.value!,
    address: address!,
    hideNumber,
    claims: highlights.value,
    site,
    format: { number, percent, year, distance, metric: format },
  })
}

/** Only parties with a page of their own are linked. */
function partyPage(code: string): string | undefined {
  return municipal.value?.parties[code]
    ? buildUrl({ party: code, city: town.value.code })
    : undefined
}

function cityShare(code: string): string | null {
  const share = municipal.value?.election?.parties.find((result) => result.code === code)?.percent
  return share === undefined ? null : percent(share)
}

function municipalParty(code: string): string {
  return municipal.value?.parties[code]?.[language.value] ?? code
}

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
  profile.value = await loadAddressProfile(address.lat, address.lon, address.displayName)
  loading.value = false
  // The map needs its box on screen to measure it.
  await nextTick()
  if (outside.value) return
  drawMap()
  if (!houseNumber) return
  // A register that cannot be reached says no more than one with nothing to tell.
  buildings.value = await fetchBuildings(
    houseNumber.street,
    houseNumber.number,
    town.value.code,
  ).catch(() => [])
})

// A map drawn in a folded box has no size to measure until the box opens.
watch(
  () => folded.value.includes('map'),
  async (hidden) => {
    if (hidden || !map || !address) return
    await nextTick()
    map.invalidateSize()
    map.setView([address.lat, address.lon], map.getZoom())
  },
)

onBeforeUnmount(() => {
  map?.remove()
  map = null
})
</script>

<template>
  <main class="area-detail-page address-page">
    <header class="area-detail-hero">
      <div class="area-detail-hero__inner">
        <div class="address-page__title">
          <h1 dir="auto">{{ heading ?? text.invalid }}</h1>
          <CopyButton v-if="heading" :value="heading" :label="text.copyAddress" />
        </div>
        <div class="address-page__bar">
          <nav v-if="areaLinks.length" class="address-page__areas" :aria-label="text.belongsTo">
            <template v-for="link in areaLinks" :key="link.label">
              <!-- The copy button sits by the title, so it cannot be inside the box's link. -->
              <div v-if="link.copy" class="address-chip">
                <span class="address-chip__title">
                  <small>{{ link.label }}</small>
                  <CopyButton :value="link.copy" :label="text.copyPostal" />
                </span>
                <component
                  :is="link.href ? 'a' : 'span'"
                  :href="link.href"
                  :aria-label="link.href ? `${link.label} ${link.name}` : undefined"
                >
                  <strong>{{ link.name }}</strong>
                </component>
              </div>
              <component
                :is="link.href ? 'a' : 'span'"
                v-else
                class="address-chip"
                :href="link.href"
              >
                <small>{{ link.label }}</small>
                <strong>{{ link.name }}</strong>
              </component>
            </template>
          </nav>
          <AddressActions
            v-if="address && !loading && !outside"
            :label="address.displayName"
            :lat="address.lat"
            :lon="address.lon"
            :story="story"
            :site="site"
            :page="pageUrl"
          />
        </div>
      </div>
    </header>

    <div class="address-page__body">
      <PlaceLoader v-if="loading" class="address-card" kind="profile" />
      <p v-else-if="outside && !partialFailure" class="address-card" role="status">
        {{ text.outside }}
      </p>
      <a v-if="!address || (outside && !loading)" class="address-card" :href="buildUrl()">
        {{ text.searchAnother }}
      </a>
      <p v-if="partialFailure" class="address-card" role="alert">{{ text.failed }}</p>

      <template v-if="address && !outside">
        <template v-if="!loading">
          <BuildingCard
            :buildings="houseNumber ? buildings : []"
            :asked="Boolean(houseNumber)"
            :search-href="searchHref"
          />

          <HousingCard
            v-if="postal"
            :postal-code="postal.code"
            :municipality="town.code"
            :city="cityName"
          />

          <section class="address-card" aria-labelledby="highlights-title">
            <CardHeading title-id="highlights-title" fold-id="highlights">
              <template #title>
                <component :is="SECTION_ICONS.highlights" class="ui-icon" />{{ text.highlights }}
              </template>
            </CardHeading>
            <p v-if="!highlights.length">{{ text.noHighlights(cityName) }}</p>
            <ul v-else class="address-highlights">
              <li v-for="item in highlights" :key="item.key">
                <a
                  class="has-watermark"
                  :href="item.href"
                  @click="setFolded(item.href.slice(1), false)"
                >
                  <component :is="item.icon" class="watermark" aria-hidden="true" />
                  <strong>{{ item.title }}</strong>
                  <span>{{ item.detail }}</span>
                </a>
              </li>
            </ul>
          </section>

          <section v-if="places.length" id="daily-life" class="address-card">
            <CardHeading fold-id="daily-life">
              <template #title>
                <component :is="SECTION_ICONS.daily" class="ui-icon" />{{ text.daily }}
              </template>
              <p class="address-card__note">{{ text.dailyNote }}</p>
            </CardHeading>
            <TravelPicker />
            <ul class="address-places">
              <li v-for="place in places" :key="place.kind" class="has-watermark">
                <component :is="PLACE_ICONS[place.kind]" class="watermark" aria-hidden="true" />
                <span class="address-places__kind">{{ text.places[place.kind] }}</span>
                <!-- prettier-ignore -->
                <img
                  v-if="place.kind === 'grocery' && shopLogo(place.feature.properties.name)"
                  class="shop-logo"
                  :src="shopLogo(place.feature.properties.name)!"
                  alt=""
                >
                <a :href="placeUrl(place)" target="_blank" rel="noreferrer" dir="auto">
                  {{ localizedPoiName(place.feature, language) }}
                </a>
                <strong>{{ distance(place.metres) }}</strong>
                <small>
                  <TravelTime :metres="place.metres" />
                  <template v-if="place.withinKilometre > 1">
                    {{ text.within(number(place.withinKilometre)) }}
                  </template>
                </small>
              </li>
              <li v-if="centre" class="has-watermark">
                <component :is="PLACE_ICONS.centre" class="watermark" aria-hidden="true" />
                <span class="address-places__kind">{{ text.centre }}</span>
                <strong>{{ distance(centre.metres) }}</strong>
                <small><TravelTime :metres="centre.metres" /></small>
              </li>
            </ul>
          </section>

          <section v-if="postalIndicators.length" id="residents" class="address-card">
            <CardHeading fold-id="residents">
              <template #title>
                <component :is="SECTION_ICONS.residents" class="ui-icon" />{{ text.residents }}
                <small>{{ year(postal!.statisticsYear) }}</small>
              </template>
              <p class="address-card__note">
                {{ text.residentsNote(postalIndicators[0]!.comparison.total, cityName) }}
                <a :href="postalCollection?.sourceUrl" target="_blank" rel="noreferrer">
                  Statistics Finland · Paavo
                </a>
              </p>
            </CardHeading>
            <dl class="address-stats">
              <div v-for="item in postalIndicators" :key="item.metric">
                <dt>
                  <a v-if="item.href" :href="item.href">{{ text.metrics[item.metric] }}</a>
                  <template v-else>{{ text.metrics[item.metric] }}</template>
                </dt>
                <dd>
                  <strong>{{ format(item.metric, item.comparison.value) }}</strong>
                  <Pictogram
                    v-if="isShare(item.metric)"
                    :percent="item.comparison.value"
                    :icon="METRIC_ICONS[item.metric]"
                  />
                  <RankChart :values="item.values" :value="item.comparison.value" />
                  <span>{{ text.rankOf(item.comparison.rank, item.comparison.total) }}</span>
                  <span v-if="item.national">
                    {{ text.nationalRankOf(item.national.rank, item.national.total) }}
                  </span>
                  <span>{{ text.median }}: {{ format(item.metric, item.comparison.median) }}</span>
                </dd>
              </div>
            </dl>
          </section>

          <section v-if="livingIndicators.length" id="homes" class="address-card">
            <CardHeading fold-id="homes">
              <template #title>
                <component :is="SECTION_ICONS.homes" class="ui-icon" />{{ text.homes }}
                <small>Paavo {{ year(postal!.releaseYear!) }}</small>
              </template>
            </CardHeading>
            <dl class="address-stats">
              <div v-for="item in livingIndicators" :key="item.metric">
                <dt>{{ text.metrics[item.metric] }}</dt>
                <dd>
                  <strong>{{ format(item.metric, item.comparison.value) }}</strong>
                  <Pictogram
                    v-if="isShare(item.metric)"
                    :percent="item.comparison.value"
                    :icon="METRIC_ICONS[item.metric]"
                  />
                  <RankChart :values="item.values" :value="item.comparison.value" />
                  <span>{{ text.rankOf(item.comparison.rank, item.comparison.total) }}</span>
                  <span v-if="item.national">
                    {{ text.nationalRankOf(item.national.rank, item.national.total) }}
                  </span>
                  <span>{{ text.median }}: {{ format(item.metric, item.comparison.median) }}</span>
                </dd>
              </div>
            </dl>
          </section>

          <section v-if="languageIndicators.length" id="languages" class="address-card">
            <CardHeading fold-id="languages">
              <template #title>
                <component :is="SECTION_ICONS.languages" class="ui-icon" />{{
                  languageArea ? text.areaLanguages(languageArea.name) : text.languages
                }}
                <small>{{ year(languageYear) }}</small>
              </template>
              <p v-if="languageArea" class="address-card__note">
                <a :href="languageArea.sourceUrl" target="_blank" rel="noreferrer">
                  {{ text.regionSource }} (CC BY 4.0)
                </a>
              </p>
            </CardHeading>
            <dl class="address-stats">
              <div v-for="item in languageIndicators" :key="item.metric">
                <dt>
                  <a v-if="item.href" :href="item.href">{{ text.metrics[item.metric] }}</a>
                  <template v-else>{{ text.metrics[item.metric] }}</template>
                </dt>
                <dd>
                  <strong>{{ percent(item.comparison.value) }}</strong>
                  <RankChart :values="item.values" :value="item.comparison.value" />
                  <span>{{ text.cityAverage(cityName) }}: {{ percent(item.city!) }}</span>
                </dd>
              </div>
            </dl>
          </section>

          <!-- The voting district's result, further down, is more precise where it is known. -->
          <section v-if="elections && !district" class="address-card">
            <CardHeading fold-id="votes">
              <template #title>
                <component :is="SECTION_ICONS.elections" class="ui-icon" />{{ text.elections }}
                <small>{{ year(elections.event.year) }}</small>
              </template>
              <p class="address-card__note">
                {{ electionScope }}
                <template v-if="elections.dataset.coverage !== 'exact'">
                  · {{ text.coverage[elections.dataset.coverage] }}
                </template>
                <a :href="elections.dataset.sourceUrl" target="_blank" rel="noreferrer">
                  {{ text.details }}
                </a>
              </p>
            </CardHeading>
            <ol class="address-votes">
              <li v-for="result in topParties(elections.event, 3)" :key="result.party">
                <a :href="buildUrl({ party: result.party, city: town.code })">
                  <PartyLogo :code="result.party" />{{ partyName(result.party) }}
                </a>
                <strong>{{ percent(result.percent) }}</strong>
              </li>
            </ol>
          </section>
        </template>

        <template v-if="municipal">
          <!-- Where neighbourhood figures exist, the city's are already shown beside them. -->
          <section v-if="municipal.language && !languageArea" class="address-card">
            <CardHeading fold-id="languages">
              <template #title>
                <component :is="SECTION_ICONS.languages" class="ui-icon" />{{
                  text.cityLanguages(cityName)
                }}
                <small>{{ year(municipal.language.year) }}</small>
              </template>
              <p class="address-card__note">
                {{ text.wholeCity(cityName) }}
                <a :href="municipal.language.sourceUrl" target="_blank" rel="noreferrer">
                  Statistics Finland
                </a>
              </p>
            </CardHeading>
            <dl class="address-stats">
              <div v-for="item in municipalLanguages" :key="item.metric">
                <dt>{{ text.metrics[item.metric] }}</dt>
                <dd>
                  <strong>{{
                    item.share === null ? text.notPublished : percent(item.share)
                  }}</strong>
                </dd>
              </div>
            </dl>
          </section>

          <section v-if="district" id="votes" class="address-card">
            <CardHeading fold-id="votes">
              <template #title>
                <component :is="SECTION_ICONS.elections" class="ui-icon" />{{
                  text.districtElections
                }}
                <small>{{ year(district.year) }}</small>
              </template>
              <p class="address-card__note">
                {{ text.districtNote }}
                <a :href="district.sourceUrl" target="_blank" rel="noreferrer">
                  Statistics Finland
                </a>
                ·
                <a href="https://dvv.fi/" target="_blank" rel="noreferrer">DVV (CC BY 4.0)</a>
              </p>
            </CardHeading>
            <p class="address-card__note">{{ text.district(district.name) }}</p>
            <ol class="address-votes">
              <li v-for="result in district.parties.slice(0, 5)" :key="result.code">
                <span>
                  <a :href="partyPage(result.code)">
                    <PartyLogo :code="result.code" />{{ municipalParty(result.code) }}
                  </a>
                  <small v-if="cityShare(result.code)">
                    {{ cityName }}: {{ cityShare(result.code) }}
                  </small>
                </span>
                <strong>{{ percent(result.percent) }}</strong>
              </li>
            </ol>
          </section>

          <section v-else-if="municipal.election" id="votes" class="address-card">
            <CardHeading fold-id="votes">
              <template #title>
                <component :is="SECTION_ICONS.elections" class="ui-icon" />{{
                  text.cityElections(cityName)
                }}
                <small>{{ year(municipal.election.year) }}</small>
              </template>
              <p class="address-card__note">
                {{ text.wholeCity(cityName) }}
                <a :href="municipal.election.sourceUrl" target="_blank" rel="noreferrer">
                  Statistics Finland
                </a>
              </p>
            </CardHeading>
            <ol class="address-votes">
              <li v-for="result in municipal.election.parties.slice(0, 3)" :key="result.code">
                <a :href="partyPage(result.code)">
                  <PartyLogo :code="result.code" />{{ municipalParty(result.code) }}
                </a>
                <strong>{{ percent(result.percent) }}</strong>
              </li>
            </ol>
          </section>
        </template>

        <CompaniesCard
          v-if="!loading && postal"
          :postal-code="postal.code"
          :town="town.names.fi"
          :town-code="town.code"
          :address="houseNumber"
        />

        <section v-show="!loading" class="address-card">
          <CardHeading fold-id="map">
            <template #title>
              <component :is="SECTION_ICONS.map" class="ui-icon" />{{ text.map }}
            </template>
          </CardHeading>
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
