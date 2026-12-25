<script setup lang="ts">
/** National figures, then municipalities and postal code areas ranked across the country. */
import { computed, onMounted, ref, shallowRef } from 'vue'

import { ADDRESS_MESSAGES, type InsightMetric } from '@/addressI18n'
import RankList, { type RankRow } from '@/components/nation/RankList.vue'
import Pictogram from '@/components/ui/Pictogram.vue'
import { FIGURE_ICONS } from '@/config/icons'
import type { Municipality } from '@/config/municipalities'
import { useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { useAddressFormat } from '@/services/addressFormat'
import { ranked, rankedPostal } from '@/services/countryRanking'
import { fetchMunicipalities } from '@/services/finlandData'
import { fetchFigures, fetchPostalMap, type Figures, type PostalMap } from '@/services/nationData'
import { useNationFormat } from '@/services/nationFormat'

const SHOWN = 10
const { language, buildUrl } = useI18n()
const { metric: postalFormat } = useAddressFormat()
const { figure, number } = useNationFormat()
const text = computed(() => NATION_MESSAGES[language.value])
const metricNames = computed(() => ADDRESS_MESSAGES[language.value].metrics)

const figureKey = ref('population')
const postalKey = ref<InsightMetric>('income')
const towns = shallowRef<Municipality[]>([])
const figures = shallowRef<Figures | null>(null)
const postal = shallowRef<PostalMap | null>(null)
const failed = ref(false)

const townName = (code: string) =>
  towns.value.find((town) => town.code === code)?.names[language.value] ?? code
const cityHref = (city: string) => buildUrl({ view: 'statistics', city })

const cards = computed(() =>
  Object.keys(text.value.figures).flatMap((key) => {
    const value = figures.value?.country[key]
    return value === null || value === undefined ? [] : [{ key, value, icon: FIGURE_ICONS[key] }]
  }),
)

/** The first and last places of a ranking, each with its bar. */
function ends(
  all: Array<{ key: string; label: string; value: number; shown: string; city: string }>,
) {
  const row = (entry: (typeof all)[number], index: number): RankRow => ({
    key: entry.key,
    place: number(index + 1, 0),
    label: entry.label,
    value: entry.shown,
    amount: entry.value,
    href: cityHref(entry.city),
  })
  return {
    highest: all.slice(0, SHOWN).map(row),
    lowest: all.map(row).slice(-SHOWN).reverse(),
    largest: Math.max(0, ...all.map((entry) => Math.abs(entry.value))),
  }
}

const municipalities = computed(() =>
  ends(
    ranked(
      Object.entries(figures.value?.municipalities ?? {}),
      ([, values]) => values[figureKey.value],
    ).map(({ item: [code], value }) => ({
      key: code,
      label: townName(code),
      value,
      shown: figure(figureKey.value, value),
      city: code,
    })),
  ),
)

const postalAreas = computed(() =>
  ends(
    (postal.value ? rankedPostal(postal.value, postalKey.value) : []).map(({ item, value }) => ({
      key: item.code,
      label: `${item.code} ${item.name}, ${townName(item.municipality)}`,
      value,
      shown: postalFormat(postalKey.value, value),
      city: item.municipality,
    })),
  ),
)

onMounted(async () => {
  try {
    const [list, data] = await Promise.all([fetchMunicipalities(), fetchFigures()])
    towns.value = list
    figures.value = data
    postal.value = await fetchPostalMap()
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <div class="nation-block">
    <h1>{{ text.countryStatisticsTitle }}</h1>
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <p v-if="!figures && !failed" class="address-card" role="status">{{ text.loading }}</p>
    <template v-if="figures">
      <dl class="address-stats">
        <div v-for="card in cards" :key="card.key">
          <dt>{{ text.figures[card.key] }}</dt>
          <dd>
            <strong>{{ figure(card.key, card.value) }}</strong>
            <Pictogram v-if="card.icon" :percent="card.value" :icon="card.icon" />
          </dd>
        </div>
      </dl>

      <section class="address-card">
        <h2>{{ text.municipalRanking }}</h2>
        <div class="nation-controls">
          <label>
            {{ text.measure }}
            <select v-model="figureKey">
              <option v-for="(label, key) in text.figures" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </label>
        </div>
        <div class="rank-columns">
          <RankList
            :title="text.highest"
            :rows="municipalities.highest"
            :largest="municipalities.largest"
          />
          <RankList
            :title="text.lowest"
            :rows="municipalities.lowest"
            :largest="municipalities.largest"
          />
        </div>
        <p class="address-card__note">
          <a :href="figures.sourceUrl" target="_blank" rel="noreferrer">
            {{ text.source }}: Statistics Finland
          </a>
        </p>
      </section>

      <section v-if="postal" class="address-card">
        <h2>{{ text.postalRanking }}</h2>
        <div class="nation-controls">
          <label>
            {{ text.measure }}
            <select v-model="postalKey">
              <option v-for="key in postal.fields" :key="key" :value="key">
                {{ metricNames[key as InsightMetric] }}
              </option>
            </select>
          </label>
        </div>
        <div class="rank-columns">
          <RankList
            :title="text.highest"
            :rows="postalAreas.highest"
            :largest="postalAreas.largest"
          />
          <RankList
            :title="text.lowest"
            :rows="postalAreas.lowest"
            :largest="postalAreas.largest"
          />
        </div>
        <p class="address-card__note">{{ text.postalRankingNote }}</p>
      </section>
    </template>
  </div>
</template>
