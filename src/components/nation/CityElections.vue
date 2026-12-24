<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import PartyShares from '@/components/nation/PartyShares.vue'
import { localeForLanguage, useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import {
  fetchElectionOverview,
  fetchMunicipalElections,
  type ElectionOverview,
  type MunicipalElections,
} from '@/services/nationData'

const props = defineProps<{ city: string; name: string }>()
const { language } = useI18n()
const text = computed(() => NATION_MESSAGES[language.value])
const overview = ref<ElectionOverview | null>(null)
const own = ref<MunicipalElections | null>(null)
const year = ref('')
const failed = ref(false)
const plain = (value: number | string) =>
  new Intl.NumberFormat(localeForLanguage(language.value), { useGrouping: false }).format(
    Number(value),
  )
const years = computed(() =>
  Object.keys(own.value?.history ?? {})
    .sort()
    .reverse(),
)

onMounted(async () => {
  try {
    const [all, town] = await Promise.all([
      fetchElectionOverview(),
      fetchMunicipalElections(props.city),
    ])
    overview.value = all
    own.value = town
    year.value = years.value[0] ?? ''
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <div class="nation-block">
    <h1>{{ text.electionsTitle(name) }}</h1>
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <p v-else-if="!own || !overview" class="address-card" role="status">{{ text.loading }}</p>
    <template v-else>
      <section class="address-card">
        <div class="nation-controls">
          <label>
            {{ text.election }}
            <select v-model="year">
              <option v-for="item in years" :key="item" :value="item">{{ plain(item) }}</option>
            </select>
          </label>
        </div>
        <PartyShares
          :parties="(own.history[year] ?? []).slice(0, 10)"
          :country="overview.country[year]"
          :city="city"
        />
        <p class="address-card__note">
          <a :href="overview.sourceUrl" target="_blank" rel="noreferrer">
            {{ text.source }}: Statistics Finland
          </a>
        </p>
      </section>
      <section v-if="own.districts.length" class="address-card">
        <h2>{{ text.districts(plain(own.districts.length)) }}</h2>
        <details v-for="district in own.districts" :key="district.code">
          <summary>
            <bdi>{{ district.code }} {{ district.name }}</bdi>
          </summary>
          <PartyShares :parties="district.parties.slice(0, 6)" :city="city" />
        </details>
        <p class="address-card__note">
          <a :href="overview.districtSourceUrl" target="_blank" rel="noreferrer">
            {{ text.source }}: Statistics Finland
          </a>
        </p>
      </section>
    </template>
  </div>
</template>
