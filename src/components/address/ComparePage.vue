<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import L, { type Map } from 'leaflet'

import type { InsightMetric } from '@/addressI18n'
import { TILE_LAYER, VAASA_CENTER } from '@/config/map'
import { HOME_KIND_NAMES } from '@/housingI18n'
import { localeForLanguage, localizeAreaName, useI18n } from '@/i18n'
import { COMPARE_PRICES } from '@/comparePricesI18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import type { PlaceKind } from '@/services/addressInsights'
import { shortAddress, useAddressFormat } from '@/services/addressFormat'
import { loadAddressProfile, type AddressProfile } from '@/services/addressProfile'
import {
  fetchHousing,
  housingFigures,
  type HomeKind,
  type HousingFigures,
  type HousingSnapshot,
} from '@/services/housing'
import { loadChoice } from '@/services/housingEstimate'
import PartyLogo from '@/components/ui/PartyLogo.vue'
import { PLACE_ICONS, SECTION_ICONS } from '@/config/icons'
import { topParties } from '@/services/electionStatistics'
import {
  loadSavedAddresses,
  MAX_COMPARED,
  MIN_COMPARED,
  type SavedAddress,
} from '@/services/savedAddresses'

/** Categorical slots in fixed order; every bar also carries the address name. */
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac']

const { buildUrl, language, t } = useI18n()
const { text, number, percent, year, distance, metric } = useAddressFormat()
const words = computed(() => SAVED_MESSAGES[language.value])
const prices = computed(() => COMPARE_PRICES[language.value])

const ids = new URLSearchParams(window.location.search).get('ids')?.split(',') ?? []
const saved = loadSavedAddresses()
const chosen = [...new Set(ids)]
  .flatMap((id) => saved.find((item) => item.id === id) ?? [])
  .slice(0, MAX_COMPARED)

interface Entry {
  address: SavedAddress
  color: string
  badge: number
  profile: AddressProfile
  housing: HousingFigures | null
}

const entries = shallowRef<Entry[]>([])
const housing = shallowRef<HousingSnapshot | null>(null)
/** The size last given to a calculator, so that the amounts speak of the reader's home. */
const { size } = loadChoice()
const loading = ref(chosen.length >= MIN_COMPARED)
const mapElement = ref<HTMLElement | null>(null)
let map: Map | null = null

interface Bar {
  entry: Entry
  value: number | null
  shown: string
  /** A second, quieter line under the figure. */
  detail?: string
  width: number
  best: boolean
}
interface Row {
  key: string
  title: string
  icon?: (typeof PLACE_ICONS)[PlaceKind]
  tag: string
  bars: Bar[]
}

/** One row of bars on a shared zero-based scale, marking the smallest or largest. */
function row(
  key: string,
  title: string,
  prefer: 'smallest' | 'largest',
  pick: (profile: AddressProfile) => number | undefined,
  show: (value: number) => string,
): Row[] {
  const values = entries.value.map((entry) => pick(entry.profile) ?? null)
  const known = values.filter((value): value is number => value !== null)
  if (!known.length) return []
  const max = Math.max(...known)
  const target = prefer === 'smallest' ? Math.min(...known) : max
  // Nothing is "best" when every address has the same value.
  const differs = known.some((value) => value !== known[0])
  return [
    {
      key,
      title,
      icon: PLACE_ICONS[key as PlaceKind],
      tag: prefer === 'smallest' ? words.value.closest : words.value.highest,
      bars: entries.value.map((entry, index) => {
        const value = values[index] ?? null
        return {
          entry,
          value,
          shown: value === null ? words.value.noData : show(value),
          width: value === null || !max ? 0 : (value / max) * 100,
          best: differs && value === target,
        }
      }),
    },
  ]
}

const placeKinds = computed(() => [
  ...new Set(entries.value.flatMap((entry) => entry.profile.places.map((place) => place.kind))),
])

const distanceRows = computed(() => [
  ...placeKinds.value.flatMap((kind: PlaceKind) =>
    row(
      kind,
      text.value.places[kind],
      'smallest',
      (profile) => profile.places.find((place) => place.kind === kind)?.metres,
      distance,
    ),
  ),
  // Distance to Vaasa's square means nothing when another city is being compared.
  ...(entries.value.every((entry) => entry.profile.centre)
    ? row('centre', text.value.centre, 'smallest', (profile) => profile.centre?.metres, distance)
    : []),
])

function metricRows(group: 'postalIndicators' | 'livingIndicators' | 'languageIndicators'): Row[] {
  const kinds: InsightMetric[] = [
    ...new Set(entries.value.flatMap((entry) => entry.profile[group].map((item) => item.metric))),
  ]
  return kinds.flatMap((kind) =>
    row(
      kind,
      text.value.metrics[kind],
      'largest',
      (profile) => profile[group].find((item) => item.metric === kind)?.comparison.value,
      (value) => metric(kind, value),
    ),
  )
}

const KINDS: Record<'sales' | 'rents', HomeKind[]> = {
  sales: ['one', 'two', 'three', 'blocks', 'terraced', 'all'],
  rents: ['one', 'two', 'three', 'all'],
}

/** Prices or rents per square metre; a figure of a wider area than the others' says so. */
function priceRows(deal: 'sales' | 'rents'): Row[] {
  return KINDS[deal].flatMap((kind) => {
    const found = entries.value.map((entry) => {
      const figures = entry.housing?.[deal]
      const match = figures?.rows.find((item) => item.kind === kind)
      return match && figures ? { perMetre: match.perMetre, scope: figures.scope } : null
    })
    const values = found.flatMap((item) => item?.perMetre ?? [])
    if (!values.length) return []
    const cheapest = Math.min(...values)
    const max = Math.max(...values)
    return [
      {
        key: `${deal}-${kind}`,
        title: `${deal === 'sales' ? prices.value.buy : prices.value.rent} · ${HOME_KIND_NAMES[language.value][kind]}`,
        tag: prices.value.cheapest,
        bars: entries.value.map((entry, index) => {
          const item = found[index]
          return {
            entry,
            value: item?.perMetre ?? null,
            shown: item
              ? prices.value.perMetre(euros(item.perMetre, deal === 'rents' ? 2 : 0))
              : words.value.noData,
            detail: item ? amountText(deal, item.perMetre, item.scope) : '',
            width: item ? (item.perMetre / max) * 100 : 0,
            best: cheapest !== max && item?.perMetre === cheapest,
          }
        }),
      },
    ]
  })
}

function amountText(deal: 'sales' | 'rents', perMetre: number, scope: string): string {
  const total = perMetre * size
  const rounded = deal === 'sales' ? Math.round(total / 1000) * 1000 : Math.round(total / 10) * 10
  const amount = prices.value[deal === 'sales' ? 'forSale' : 'forRent'](
    euros(rounded),
    number(size),
  )
  const wider = { municipality: 'town', region: 'region', country: 'country' } as const
  // Rents are published by municipality at best; for sales that is already the wider area.
  const area =
    scope === 'postal' || (deal === 'rents' && scope === 'municipality')
      ? ''
      : ` (${prices.value[wider[scope as keyof typeof wider]]})`
  return amount + area
}

function euros(value: number, digits = 0): string {
  return new Intl.NumberFormat(localeForLanguage(language.value), {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

const priceSectionRows = computed(() => [...priceRows('sales'), ...priceRows('rents')])

/** Which years and quarters the figures are of. */
const priceNote = computed(() => {
  const data = housing.value
  if (!data) return ''
  const [full = '', part = ''] = data.rent.quarter.split('Q')
  return prices.value.note(
    year(data.price.year),
    prices.value.quarter(Number(part), year(Number(full))),
  )
})

const sections = computed(() =>
  [
    { key: 'daily' as const, title: text.value.daily, rows: distanceRows.value },
    {
      key: 'residents' as const,
      title: text.value.residents,
      rows: metricRows('postalIndicators'),
    },
    { key: 'prices' as const, title: prices.value.title, rows: priceSectionRows.value },
    { key: 'homes' as const, title: text.value.homes, rows: metricRows('livingIndicators') },
    {
      key: 'languages' as const,
      title: text.value.languages,
      rows: metricRows('languageIndicators'),
    },
  ].filter((section) => section.rows.length),
)

/** Vaasa's neighbourhood figures are older than the capital region's, so each year is told. */
const languageYears = computed(() =>
  entries.value
    .filter((entry) => entry.profile.languageIndicators.length)
    .map((entry) => `${entry.address.name}: ${year(entry.profile.languageArea?.year ?? 2015)}`)
    .join(' · '),
)

const wins = computed(() =>
  entries.value.map((entry) => ({
    entry,
    count: distanceRows.value.filter((item) =>
      item.bars.some((bar) => bar.entry === entry && bar.best),
    ).length,
  })),
)

const samePostal = computed(() => {
  const codes = entries.value.flatMap((entry) => entry.profile.postal?.code ?? [])
  return new Set(codes).size < codes.length
})

function areaName(profile: AddressProfile): string {
  const area = profile.minor ?? profile.major
  const name = area ? localizeAreaName(area.names, area.name, language.value) : ''
  return [name, profile.postal?.code].filter(Boolean).join(' · ')
}

function addressHref(address: SavedAddress): string {
  return buildUrl({
    view: 'address',
    addressLat: address.lat,
    addressLon: address.lon,
    addressLabel: address.label,
  })
}

const votes = computed(() =>
  entries.value.map((entry) => {
    const election = entry.profile.election
    const municipal = entry.profile.municipal?.election
    if (municipal) {
      const city = entry.profile.municipality.names[language.value]
      const district = entry.profile.district
      const vote = district ?? municipal
      return {
        entry,
        year: vote.year,
        note: district ? text.value.district(district.name) : text.value.wholeCity(city),
        parties: vote.parties.slice(0, 3).map((result) => ({
          code: result.code,
          linked: Boolean(entry.profile.municipal?.parties[result.code]),
          name: entry.profile.municipal?.parties[result.code]?.[language.value] ?? result.code,
          share: percent(result.percent),
        })),
      }
    }
    return {
      entry,
      note: '',
      year: election?.event.year,
      parties: election
        ? topParties(election.event, 3).map((result) => ({
            code: result.party,
            linked: Boolean(election.database.parties[result.party]),
            name: election.database.parties[result.party]?.[language.value] ?? result.party,
            share: percent(result.percent),
          }))
        : [],
    }
  }),
)

function partyHref(
  entry: (typeof entries.value)[number],
  party: { code: string; linked: boolean },
): string | undefined {
  if (!party.linked) return undefined
  return buildUrl({ party: party.code, city: entry.profile.municipality.code })
}

function drawMap(): void {
  if (!mapElement.value) return
  map = L.map(mapElement.value).setView(VAASA_CENTER, 12)
  L.tileLayer(TILE_LAYER.url, TILE_LAYER.options).addTo(map)
  for (const { address, color, badge } of entries.value) {
    const label = document.createElement('strong')
    label.textContent = address.name
    L.marker([address.lat, address.lon], {
      title: address.name,
      icon: L.divIcon({
        className: 'compare-marker',
        html: `<span style="background:${color}">${badge}</span>`,
        iconSize: [28, 28],
      }),
    })
      .bindPopup(label)
      .addTo(map)
  }
  map.fitBounds(
    entries.value.map(({ address }) => [address.lat, address.lon] as [number, number]),
    { padding: [40, 40], maxZoom: 15 },
  )
}

onMounted(async () => {
  if (chosen.length < MIN_COMPARED) return
  // Without the price snapshot the rest of the comparison still stands.
  housing.value = await fetchHousing().catch(() => null)
  entries.value = await Promise.all(
    chosen.map(async (address, index) => {
      const profile = await loadAddressProfile(address.lat, address.lon, address.label)
      return {
        address,
        color: COLORS[index]!,
        badge: index + 1,
        profile,
        housing:
          housing.value && profile.postal
            ? housingFigures(housing.value, profile.postal.code, profile.municipality.code)
            : null,
      }
    }),
  )
  loading.value = false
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
          <a class="area-back-link" :href="buildUrl({ view: 'saved' })">
            ← {{ words.savedTitle }}
          </a>
        </div>
        <h1>{{ words.compareTitle }}</h1>
      </div>
    </header>

    <div class="address-page__body">
      <p v-if="chosen.length < MIN_COMPARED" class="address-card">{{ words.needTwo }}</p>
      <p v-else-if="loading" class="address-card" role="status">{{ text.loading }}</p>
      <template v-else>
        <p
          v-if="entries.some((entry) => entry.profile.partialFailure)"
          class="address-card"
          role="alert"
        >
          {{ text.failed }}
        </p>

        <ul class="compare-heads">
          <li v-for="{ entry, count } in wins" :key="entry.address.id">
            <a :href="addressHref(entry.address)" :style="{ borderTopColor: entry.color }">
              <span class="compare-badge" :style="{ background: entry.color }">
                {{ number(entry.badge) }}
              </span>
              <strong dir="auto">{{ entry.address.name }}</strong>
              <small dir="auto">{{ shortAddress(entry.address.label) }}</small>
              <small>{{ areaName(entry.profile) }}</small>
              <b v-if="distanceRows.length && entry.profile.places.length">
                {{ words.closestTo(number(count), number(distanceRows.length)) }}
              </b>
            </a>
          </li>
        </ul>

        <section v-for="section in sections" :key="section.key" class="address-card">
          <h2>
            <span v-if="section.key === 'prices'" aria-hidden="true">🏷️ </span>
            <component :is="SECTION_ICONS[section.key]" v-else class="ui-icon" />{{ section.title }}
          </h2>
          <p v-if="section.key === 'prices'" class="address-card__note">
            {{ priceNote }}
            <a :href="housing!.price.sourceUrl" target="_blank" rel="noreferrer">
              Statistics Finland
            </a>
          </p>
          <p v-if="section.key === 'languages'" class="address-card__note" dir="auto">
            {{ languageYears }}
          </p>
          <p v-if="samePostal && section.key === 'residents'" class="address-card__note">
            {{ words.samePostal }}
          </p>
          <div class="compare-rows">
            <div v-for="item in section.rows" :key="item.key" class="compare-row">
              <h3>
                <component :is="item.icon" v-if="item.icon" class="ui-icon" />{{ item.title }}
              </h3>
              <ul>
                <li
                  v-for="bar in item.bars"
                  :key="bar.entry.address.id"
                  :class="{ 'has-detail': bar.detail }"
                >
                  <span class="compare-row__name">
                    <span class="compare-badge" :style="{ background: bar.entry.color }">
                      {{ number(bar.entry.badge) }}
                    </span>
                    <span dir="auto">{{ bar.entry.address.name }}</span>
                  </span>
                  <span class="compare-row__track" aria-hidden="true">
                    <span :style="{ width: `${bar.width}%`, background: bar.entry.color }" />
                  </span>
                  <span class="compare-row__value">
                    <strong>{{ bar.shown }}</strong>
                    <small v-if="bar.detail">{{ bar.detail }}</small>
                    <em v-if="bar.best">{{ item.tag }}</em>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section class="address-card">
          <h2>
            <component :is="SECTION_ICONS.elections" class="ui-icon" />{{ t('navElections') }}
          </h2>
          <div class="compare-rows">
            <div v-for="vote in votes" :key="vote.entry.address.id" class="compare-row">
              <h3>
                <span class="compare-badge" :style="{ background: vote.entry.color }">
                  {{ number(vote.entry.badge) }}
                </span>
                <span dir="auto">{{ vote.entry.address.name }}</span>
                <small v-if="vote.year">{{ year(vote.year) }}</small>
              </h3>
              <p v-if="vote.note" class="address-card__note">{{ vote.note }}</p>
              <p v-if="!vote.parties.length">{{ words.noData }}</p>
              <ol v-else class="address-votes">
                <li v-for="party in vote.parties" :key="party.name">
                  <a :href="partyHref(vote.entry, party)">
                    <PartyLogo :code="party.code" />{{ party.name }}
                  </a>
                  <strong>{{ party.share }}</strong>
                </li>
              </ol>
            </div>
          </div>
        </section>
      </template>

      <section v-if="chosen.length >= MIN_COMPARED" class="address-card">
        <h2><component :is="SECTION_ICONS.map" class="ui-icon" />{{ text.map }}</h2>
        <div ref="mapElement" class="map-canvas address-map" role="region" :aria-label="text.map" />
      </section>
      <p v-if="!loading" class="address-card__note">{{ text.aboutText }} {{ text.dailyNote }}</p>
    </div>
  </main>
</template>
