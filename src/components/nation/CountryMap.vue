<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'

import { ADDRESS_MESSAGES, type InsightMetric } from '@/addressI18n'
import AreaMap, { type MapArea } from '@/components/nation/AreaMap.vue'
import RankList, { type RankRow } from '@/components/nation/RankList.vue'
import type { Municipality } from '@/config/municipalities'
import { useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { useAddressFormat } from '@/services/addressFormat'
import { postalValue, ranked, rankedPostal, strengths } from '@/services/countryRanking'
import { fetchMunicipalities } from '@/services/finlandData'
import {
  fetchFigures,
  fetchMunicipalityMap,
  fetchPostalMap,
  type Figures,
  type MapOutline,
  type PostalMap,
} from '@/services/nationData'
import { useNationFormat } from '@/services/nationFormat'

const { language, buildUrl } = useI18n()
const { metric: postalFormat } = useAddressFormat()
const { figure, number } = useNationFormat()
const text = computed(() => NATION_MESSAGES[language.value])
const metricNames = computed(() => ADDRESS_MESSAGES[language.value].metrics)

const level = ref<'municipality' | 'postal'>('municipality')
const figureKey = ref('population')
const postalKey = ref<InsightMetric>('population')
const towns = shallowRef<Municipality[]>([])
const figures = shallowRef<Figures | null>(null)
const outlines = shallowRef<MapOutline[]>([])
const postal = shallowRef<PostalMap | null>(null)
const failed = ref(false)

const townName = (code: string) =>
  towns.value.find((town) => town.code === code)?.names[language.value] ?? code
const cityHref = (city: string) => buildUrl({ view: 'map', city })

/** Every area with its figure, largest first. */
const entries = computed(() => {
  if (level.value === 'municipality') {
    const data = figures.value
    if (!data) return []
    return ranked(outlines.value, (area) => data.municipalities[area.code]?.[figureKey.value]).map(
      ({ item, value }) => ({
        outline: item,
        value,
        city: item.code,
        name: townName(item.code),
        shown: figure(figureKey.value, value),
      }),
    )
  }
  const data = postal.value
  if (!data) return []
  return rankedPostal(data, postalKey.value).map(({ item, value }) => ({
    outline: item,
    value,
    city: item.municipality,
    name: `${item.code} ${item.name}`,
    shown: postalFormat(postalKey.value, value),
  }))
})

const areas = computed<MapArea[]>(() => {
  const color = '#0b6b5f'
  const scale = strengths(entries.value.map((entry) => entry.value))
  const coloured: MapArea[] = entries.value.map((entry, index) => ({
    outline: entry.outline,
    strength: scale[index]!,
    color,
    label: `${entry.name}: ${entry.shown}`,
    link: { href: cityHref(entry.city), text: `${text.value.openCity}: ${townName(entry.city)}` },
  }))
  const data = postal.value
  if (level.value !== 'postal' || !data) return coloured
  // Areas too small to rank stay on the map without a colour.
  const listed = new Set(entries.value.map((entry) => entry.outline.code))
  return coloured.concat(
    data.areas
      .filter((area) => !listed.has(area.code))
      .map((area) => {
        const value = postalValue(data, area, postalKey.value)
        const shown =
          value === null
            ? ADDRESS_MESSAGES[language.value].notPublished
            : postalFormat(postalKey.value, value)
        return {
          outline: area,
          strength: null,
          color,
          label: `${area.code} ${area.name}: ${shown}`,
          link: {
            href: cityHref(area.municipality),
            text: `${text.value.openCity}: ${townName(area.municipality)}`,
          },
        }
      }),
  )
})

const rows = computed<RankRow[]>(() =>
  entries.value.slice(0, 20).map((entry, index) => ({
    key: entry.outline.code,
    place: number(index + 1, 0),
    label: level.value === 'postal' ? `${entry.name}, ${townName(entry.city)}` : String(entry.name),
    value: entry.shown,
    amount: entry.value,
    href: cityHref(entry.city),
  })),
)
const largest = computed(() => Math.abs(entries.value[0]?.value ?? 1))

async function loadPostal(): Promise<void> {
  if (level.value !== 'postal' || postal.value) return
  try {
    postal.value = await fetchPostalMap()
  } catch {
    failed.value = true
  }
}

onMounted(async () => {
  try {
    const [list, data, map] = await Promise.all([
      fetchMunicipalities(),
      fetchFigures(),
      fetchMunicipalityMap(),
    ])
    towns.value = list
    figures.value = data
    outlines.value = map.areas
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <div class="nation-block">
    <h1>{{ text.countryMapTitle }}</h1>
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <div class="nation-controls">
      <label>
        {{ text.mapBy }}
        <select v-model="level" @change="loadPostal">
          <option value="municipality">{{ text.byMunicipality }}</option>
          <option value="postal">{{ text.byPostalCode }}</option>
        </select>
      </label>
      <label>
        {{ text.measure }}
        <select v-if="level === 'municipality'" v-model="figureKey">
          <option v-for="(label, key) in text.figures" :key="key" :value="key">{{ label }}</option>
        </select>
        <select v-else v-model="postalKey">
          <option v-for="key in postal?.fields ?? []" :key="key" :value="key">
            {{ metricNames[key as InsightMetric] }}
          </option>
        </select>
      </label>
    </div>
    <AreaMap :areas="areas" :label="text.countryMapTitle" />
    <p class="address-card__note">{{ text.mapNote }} Statistics Finland</p>
    <RankList class="address-card" :title="text.highest" :rows="rows" :largest="largest" />
  </div>
</template>
