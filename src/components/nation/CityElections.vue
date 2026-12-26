<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import ElectionLineChart from '@/components/areas/ElectionLineChart.vue'

import PartyShares from '@/components/nation/PartyShares.vue'
import type { ElectionEvent } from '@/domain/elections'
import { localeForLanguage, useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import {
  fetchElectionOverview,
  fetchMunicipalElections,
  type ElectionOverview,
  type MunicipalElections,
} from '@/services/nationData'
import { partyColor } from '@/services/electionStatistics'
import { usePartyNames } from '@/services/partyNames'

const props = defineProps<{ city: string; name: string }>()
const { language } = useI18n()
const text = computed(() => NATION_MESSAGES[language.value])
const overview = ref<ElectionOverview | null>(null)
const own = ref<MunicipalElections | null>(null)
const year = ref('')
const kind = ref<'parliamentary' | 'municipal'>('parliamentary')
const failed = ref(false)
const selected = ref<string | null>(null)
const { name: partyName } = usePartyNames()
const plain = (value: number | string) =>
  new Intl.NumberFormat(localeForLanguage(language.value), { useGrouping: false }).format(
    Number(value),
  )
const percent = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value), {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(value / 100)
const results = computed(
  () => (kind.value === 'municipal' ? own.value?.municipal : own.value?.history) ?? {},
)
const country = computed(() =>
  kind.value === 'municipal' ? overview.value?.municipalCountry : overview.value?.country,
)
const sourceUrl = computed(() =>
  kind.value === 'municipal' ? overview.value?.municipalSourceUrl : overview.value?.sourceUrl,
)
const years = computed(() => Object.keys(results.value).sort().reverse())
/** The six largest parties of the newest election are followed back in time. */
const followed = computed(() =>
  (results.value[years.value[0] ?? ''] ?? []).slice(0, 6).map((party) => party.code),
)
const labels = computed(() =>
  Object.fromEntries(followed.value.map((code) => [code, partyName(code)])),
)
const events = computed<ElectionEvent[]>(() =>
  [...years.value].reverse().map((item) => ({
    id: `${kind.value}-${item}`,
    year: Number(item),
    type: kind.value,
    parties: (results.value[item] ?? []).map((party) => ({
      party: party.code,
      votes: party.votes ?? 0,
      percent: party.percent,
    })),
  })),
)
const share = (item: string, code: string) => {
  const found = results.value[item]?.find((party) => party.code === code)
  return found ? percent(found.percent) : '–'
}
const toggle = (party: string) => (selected.value = selected.value === party ? null : party)

watch(years, () => {
  year.value = years.value[0] ?? ''
  selected.value = null
})

onMounted(async () => {
  try {
    const [all, town] = await Promise.all([
      fetchElectionOverview(),
      fetchMunicipalElections(props.city),
    ])
    overview.value = all
    own.value = town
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
            {{ text.electionType }}
            <select v-model="kind">
              <option value="parliamentary">{{ text.parliamentary }}</option>
              <option value="municipal">{{ text.municipal }}</option>
            </select>
          </label>
          <label>
            {{ text.year }}
            <select v-model="year">
              <option v-for="item in years" :key="item" :value="item">{{ plain(item) }}</option>
            </select>
          </label>
        </div>
        <PartyShares
          :parties="(results[year] ?? []).slice(0, 10)"
          :country="country?.[year]"
          :city="city"
        />
        <p class="address-card__note">
          <a :href="sourceUrl" target="_blank" rel="noreferrer">
            {{ text.source }}: Statistics Finland
          </a>
        </p>
      </section>
      <section v-if="events.length > 1" class="address-card">
        <h2>{{ text.trend }}</h2>
        <div class="election-legend">
          <button
            v-for="party in followed"
            :key="party"
            type="button"
            :class="['election-legend__party', { 'is-selected': selected === party }]"
            :aria-pressed="selected === party"
            @click="toggle(party)"
          >
            <i :style="{ backgroundColor: partyColor(party) }" />
            <strong>{{ party }}</strong> · {{ partyName(party) }}
          </button>
        </div>
        <ElectionLineChart
          v-for="measure in ['percent', 'votes'] as const"
          :key="measure"
          :events="events"
          :parties="followed"
          :party-labels="labels"
          :selected-party="selected"
          :metric="measure"
          @toggle-party="toggle"
        />
        <details class="election-table-details">
          <summary>{{ text.table }}</summary>
          <div class="election-table-wrap" tabindex="0">
            <table>
              <thead>
                <tr>
                  <th>{{ text.party }}</th>
                  <th v-for="item in years" :key="item">{{ plain(item) }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="code in followed" :key="code">
                  <th scope="row">{{ partyName(code) }}</th>
                  <td v-for="item in years" :key="item">{{ share(item, code) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section v-if="own.districts.length" class="address-card">
        <h2>{{ text.districts(plain(own.districts.length)) }} · {{ text.parliamentary }}</h2>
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
