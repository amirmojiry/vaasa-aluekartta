<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import PopulationTrendChart from '@/components/areas/PopulationTrendChart.vue'
import { VAASA } from '@/config/municipalities'

import { ADDRESS_MESSAGES } from '@/addressI18n'
import Pictogram from '@/components/ui/Pictogram.vue'
import RankChart from '@/components/ui/RankChart.vue'
import { FIGURE_ICONS } from '@/config/icons'
import { localeForLanguage, useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { useAddressFormat } from '@/services/addressFormat'
import { rankIn } from '@/services/addressInsights'
import { fetchMunicipalityData, type MunicipalLanguage } from '@/services/finlandData'
import { fetchFigures, fetchPopulationHistory, type Figures } from '@/services/nationData'
import { postalMetricValue } from '@/services/postalData'

const props = defineProps<{ city: string; name: string }>()
const { language, buildUrl } = useI18n()
const { metric } = useAddressFormat()
const text = computed(() => NATION_MESSAGES[language.value])
const figures = ref<Figures | null>(null)
const tongue = ref<MunicipalLanguage | null>(null)
const failed = ref(false)
const history = ref<Array<{ year: number; population: number }>>([])
const derived = ref<Array<{ key: 'income' | 'students'; value: number }>>([])
/** Vaasa has pages that set its districts side by side. */
const comparisons = ['population', 'income', 'students', 'employed', 'unemployed'] as const

const number = (value: number, digits = 1) =>
  new Intl.NumberFormat(localeForLanguage(language.value), {
    maximumFractionDigits: digits,
  }).format(value)
const show = (key: string, value: number) => {
  if (key === 'population') return number(value, 0)
  const percent = new Intl.NumberFormat(localeForLanguage(language.value), {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: key === 'population_change' ? 'exceptZero' : 'auto',
  })
  return percent.format(value / 100)
}

const items = computed(() => {
  const data = figures.value
  const own = data?.municipalities[props.city]
  if (!data || !own) return []
  return Object.keys(text.value.figures).flatMap((key) => {
    const value = own[key]
    if (value === null || value === undefined) return []
    const values = Object.values(data.municipalities).flatMap((town) => town[key] ?? [])
    const sorted = [...values].sort((a, b) => a - b)
    return [
      {
        key,
        value,
        values,
        ...rankIn(sorted, value),
        country: data.country[key],
        figure: FIGURE_ICONS[key],
      },
    ]
  })
})

const tongues = computed(() => {
  const data = tongue.value
  if (!data) return []
  const names = ADDRESS_MESSAGES[language.value].metrics
  return [
    { label: names['language-finnish'], share: data.finnish },
    { label: names['language-swedish'], share: data.swedish },
    { label: names['language-other'], share: data.other },
  ]
})

onMounted(async () => {
  try {
    const [all, own] = await Promise.all([fetchFigures(), fetchMunicipalityData(props.city)])
    figures.value = all
    tongue.value = own.language
    derived.value = (['income', 'students'] as const).flatMap((key) => {
      let total = 0
      let residents = 0
      for (const area of own.postal.areas) {
        const value = postalMetricValue(area, key)
        if (value === null || !area.population) continue
        total += value * area.population
        residents += area.population
      }
      return residents ? [{ key, value: total / residents }] : []
    })
    // The chart is an extra; the figures stand without it.
    const past = await fetchPopulationHistory().catch(() => null)
    history.value = (past?.municipalities[props.city] ?? []).map(([year, population]) => ({
      year,
      population,
    }))
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <div class="nation-block">
    <h1>{{ text.statisticsTitle(name) }}</h1>
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <p v-else-if="!figures" class="address-card" role="status">{{ text.loading }}</p>
    <template v-else>
      <dl class="address-stats">
        <div v-for="item in items" :key="item.key">
          <dt>{{ text.figures[item.key] }}</dt>
          <dd>
            <strong>{{ show(item.key, item.value) }}</strong>
            <Pictogram v-if="item.figure" :percent="item.value" :icon="item.figure" />
            <RankChart :values="item.values" :value="item.value" />
            <span>{{ text.rankAmong(number(item.rank, 0), number(item.total, 0)) }}</span>
            <span v-if="item.country !== null && item.country !== undefined">
              {{ text.wholeCountry }}: {{ show(item.key, item.country) }}
            </span>
          </dd>
        </div>
      </dl>
      <template v-if="derived.length">
        <dl class="address-stats">
          <div v-for="item in derived" :key="item.key">
            <dt>{{ ADDRESS_MESSAGES[language].metrics[item.key] }}</dt>
            <dd>
              <strong>{{ metric(item.key, item.value) }}</strong>
            </dd>
          </div>
        </dl>
        <p class="address-card__note">{{ text.derived }}</p>
      </template>
      <section v-if="history.length" class="address-card">
        <PopulationTrendChart :observations="history" />
      </section>
      <nav v-if="city === VAASA.code" class="address-card">
        <h2>{{ text.compareDistricts }}</h2>
        <ul class="district-links">
          <li v-for="item in comparisons" :key="item">
            <a :href="buildUrl({ metric: item })">
              {{ ADDRESS_MESSAGES[language].metrics[item] }}
            </a>
          </li>
        </ul>
      </nav>
      <section v-if="tongue" class="address-card">
        <h2>{{ text.languages }}</h2>
        <ul class="share-bars">
          <li v-for="item in tongues" :key="item.label">
            <span class="share-bars__label">
              <span>{{ item.label }}</span>
              <strong>{{
                item.share === null
                  ? ADDRESS_MESSAGES[language].notPublished
                  : show('swedish_share', item.share)
              }}</strong>
            </span>
            <span class="share-bars__track" aria-hidden="true">
              <span :style="{ width: `${item.share ?? 0}%` }" />
            </span>
          </li>
        </ul>
      </section>
      <p class="address-card__note">
        <a :href="figures.sourceUrl" target="_blank" rel="noreferrer">
          {{ text.source }}: Statistics Finland
        </a>
      </p>
    </template>
  </div>
</template>
