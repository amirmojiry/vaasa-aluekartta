<script setup lang="ts">
import MunicipalityPicker from '@/components/nation/MunicipalityPicker.vue'
import PartyFigures from '@/components/nation/PartyFigures.vue'
import PartyLogo from '@/components/ui/PartyLogo.vue'
import { computed, onMounted, ref, watch } from 'vue'

import ThematicMap from '@/components/analysis/ThematicMap.vue'
import { AREAS } from '@/config/areas'
import type { AreaLevel, LocalizedAreaNames, LocalizedText } from '@/domain/areas'
import type { ElectionStatisticsDatabase, ElectionType } from '@/domain/elections'
import { localeForLanguage, localizeAreaName, localizeText, useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { fetchPienalueBoundaries } from '@/services/boundaryData'
import {
  fetchElectionStatisticsDatabase,
  partyColor,
  partyWikipediaLinks,
} from '@/services/electionStatistics'
import { cityFromUrl } from '@/services/pageCity'
import { fetchPartyProfile, type PartyProfile } from '@/services/partyProfiles'

const props = defineProps<{ partyCode: string }>()
const { buildUrl, language, t } = useI18n()
/** The municipality the reader came from; without one the whole country is shown. */
const city = cityFromUrl()
const inVaasa = city === '905'
const requestedLevel = new URLSearchParams(window.location.search).get('level')
const level = ref<AreaLevel>(requestedLevel === 'pienalue' ? 'pienalue' : 'suuralue')
const database = ref<ElectionStatisticsDatabase | null>(null)
const minorAreaRelationIds = ref(new Map<string, number>())
const minorAreaNames = ref(new Map<string, LocalizedAreaNames>())
const selectedEventId = ref('')
const loading = ref(true)
const failed = ref(false)
const profileLoading = ref(false)
const profile = ref<PartyProfile | null>(null)

const labels = {
  en: {
    title: 'Party support by area',
    intro:
      'Darker areas indicate a higher vote share for the selected party in the selected election.',
    election: 'Election',
    barChart: 'Party support across areas',
    table: 'Show detailed area table',
    rank: 'Rank',
    area: 'Area',
    votes: 'Votes',
    share: 'Vote share',
    coverage: 'Coverage',
    source: 'Source',
    noData:
      'No source-backed political data is available for this party at this area level and election.',
    comparisonNote:
      'Ranking and bars use only election datasets whose voting-district scope exactly matches the statistical area. Approximate observations are still shown on the map and in the detailed table.',
    excludedTitle:
      'These observations are not exact because the voting-district boundary differs from the statistical area. They are shown on the map and in the table, but excluded from ranking and the comparison bars:',
    dedicated: 'Dedicated page',
    wikipedia: 'Wikipedia',
  },
  fi: {
    title: 'Puolueen kannatus alueittain',
    intro:
      'Tummempi alue tarkoittaa suurempaa ääniosuutta valitulle puolueelle valituissa vaaleissa.',
    election: 'Vaalit',
    barChart: 'Puolueen kannatus alueittain',
    table: 'Näytä tarkka aluetaulukko',
    rank: 'Sija',
    area: 'Alue',
    votes: 'Äänet',
    share: 'Ääniosuus',
    coverage: 'Kattavuus',
    source: 'Lähde',
    noData:
      'Tälle puolueelle ei ole lähteeseen perustuvia poliittisia tietoja tällä aluetasolla ja vaalilla.',
    comparisonNote:
      'Sijoitus ja pylväät käyttävät vain vaaliaineistoja, joiden äänestysalue vastaa täsmälleen tilastoaluetta. Epätarkat havainnot näytetään silti kartalla ja tarkassa taulukossa.',
    excludedTitle:
      'Nämä havainnot eivät ole tarkkoja, koska äänestysalueen raja poikkeaa tilastoalueesta. Ne näytetään kartalla ja taulukossa, mutta jätetään sijoituksen ja vertailupylväiden ulkopuolelle:',
    dedicated: 'Oma sivu',
    wikipedia: 'Wikipedia',
  },
  fa: {
    title: 'آرای حزب در مناطق',
    intro: 'هرچه رنگ منطقه پررنگ‌تر باشد، سهم رأی این حزب در انتخابات انتخاب‌شده بیشتر بوده است.',
    election: 'انتخابات',
    barChart: 'مقایسه آرای حزب در مناطق',
    table: 'نمایش جدول جزئیات مناطق',
    rank: 'رتبه',
    area: 'منطقه',
    votes: 'تعداد رأی',
    share: 'سهم رأی',
    coverage: 'دامنه داده',
    source: 'منبع',
    noData: 'برای این حزب در این سطح منطقه و انتخابات، داده سیاسی مستند موجود نیست.',
    comparisonNote:
      'رتبه‌بندی و نمودار میله‌ای فقط از داده‌هایی استفاده می‌کنند که محدوده حوزه رأی‌گیری دقیقاً با منطقه آماری منطبق باشد. داده‌های تقریبی همچنان روی نقشه و در جدول جزئیات نمایش داده می‌شوند.',
    excludedTitle:
      'داده‌های این مناطق به دلیل تفاوت مرز حوزه رأی‌گیری با منطقه آماری دقیق نیستند. این ارقام روی نقشه و در جدول نمایش داده می‌شوند، اما در رتبه‌بندی و نمودار مقایسه‌ای لحاظ نمی‌شوند:',
    dedicated: 'صفحه اختصاصی',
    wikipedia: 'ویکی‌پدیا',
  },
} as const

interface EventOption {
  id: string
  year: number
  type: ElectionType
  count: number
}

interface AreaPartyResult {
  name: string
  votes: number
  percent: number
  coverage: string
  sourceUrl: string
}

interface ExcludedAreaPartyResult extends AreaPartyResult {
  scope: string
  note: string
}

const text = computed(() => labels[language.value])
const party = computed(() => database.value?.parties[props.partyCode] ?? null)
const partyName = computed(() => {
  const meta = party.value
  if (!meta) return props.partyCode
  if (language.value === 'fa') return meta.fa || meta.en || meta.fi
  if (language.value === 'fi') return meta.fi || meta.en || meta.fa
  return meta.en || meta.fi || meta.fa
})
const wikipedia = computed(() => partyWikipediaLinks(props.partyCode))
const wikipediaHref = computed(() => {
  const links = wikipedia.value
  if (language.value === 'fa') return links.fa ?? ''
  if (language.value === 'fi') return links.fi ?? ''
  return links.en ?? ''
})
const percentFormatter = computed(
  () =>
    new Intl.NumberFormat(localeForLanguage(language.value), {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
)
const numberFormatter = computed(() => new Intl.NumberFormat(localeForLanguage(language.value)))
const yearFormatter = computed(
  () => new Intl.NumberFormat(localeForLanguage(language.value), { useGrouping: false }),
)

function localized(value: LocalizedText | undefined): string {
  if (!value) return ''
  if (language.value === 'fa') return value.fa || value.en || value.fi || ''
  if (language.value === 'fi') return value.fi || value.en || value.fa || ''
  return value.en || value.fi || value.fa || ''
}

function eventPriority(type: ElectionType): number {
  if (type === 'municipal') return 4
  if (type === 'regional') return 3
  if (type === 'parliamentary') return 2
  return 1
}

const eventOptions = computed<EventOption[]>(() => {
  if (!database.value) return []
  const prefix = `${level.value}:`
  const options = new Map<string, EventOption>()
  for (const [key, dataset] of Object.entries(database.value.areas)) {
    if (!key.startsWith(prefix) || dataset.coverage !== 'exact') continue
    for (const event of dataset.events) {
      if (!event.parties.some(([code]) => code === props.partyCode)) continue
      const current = options.get(event.id)
      if (current) current.count += 1
      else options.set(event.id, { id: event.id, year: event.year, type: event.type, count: 1 })
    }
  }
  return [...options.values()].sort(
    (left, right) =>
      right.year - left.year ||
      eventPriority(right.type) - eventPriority(left.type) ||
      right.count - left.count,
  )
})

function eventTypeLabel(type: ElectionType): string {
  if (type === 'municipal') return t('electionTypeMunicipal')
  if (type === 'regional') return t('electionTypeRegional')
  if (type === 'european') return t('electionTypeEuropean')
  return t('electionTypeParliamentary')
}

function eventLabel(option: EventOption): string {
  return `${eventTypeLabel(option.type)} ${yearFormatter.value.format(option.year)} · ${numberFormatter.value.format(option.count)} ${t('areas')}`
}

const results = computed<AreaPartyResult[]>(() => {
  if (!database.value || !selectedEventId.value) return []
  const prefix = `${level.value}:`
  return Object.entries(database.value.areas)
    .filter(([key, dataset]) => key.startsWith(prefix) && dataset.coverage === 'exact')
    .flatMap(([key, dataset]) => {
      const event = dataset.events.find((item) => item.id === selectedEventId.value)
      const result = event?.parties.find(([code]) => code === props.partyCode)
      if (!result) return []
      return [
        {
          name: key.slice(prefix.length),
          votes: result[1],
          percent: result[2],
          coverage: dataset.coverage,
          sourceUrl: event?.sourceUrl ?? dataset.sourceUrl,
        },
      ]
    })
    .sort((left, right) => right.percent - left.percent || right.votes - left.votes)
})

const excludedResults = computed<ExcludedAreaPartyResult[]>(() => {
  if (!database.value || !selectedEventId.value) return []
  const prefix = `${level.value}:`
  return Object.entries(database.value.areas)
    .filter(([key, dataset]) => key.startsWith(prefix) && dataset.coverage !== 'exact')
    .flatMap(([key, dataset]) => {
      const event = dataset.events.find((item) => item.id === selectedEventId.value)
      const result = event?.parties.find(([code]) => code === props.partyCode)
      if (!result) return []
      return [
        {
          name: key.slice(prefix.length),
          votes: result[1],
          percent: result[2],
          coverage: dataset.coverage,
          sourceUrl: event?.sourceUrl ?? dataset.sourceUrl,
          scope: localized(dataset.scope),
          note: localized(dataset.note),
        },
      ]
    })
})

const maxPercent = computed(() => Math.max(1, ...results.value.map((item) => item.percent)))
const mapItems = computed(() =>
  [...results.value, ...excludedResults.value].map((item) => ({
    name: item.name,
    value: item.percent,
  })),
)
const tableResults = computed(() => [
  ...results.value.map((item, index) => ({
    ...item,
    rank: index + 1,
    approximate: false,
    note: '',
  })),
  ...excludedResults.value.map((item) => ({ ...item, rank: null, approximate: true })),
])

function formatPercent(value: number): string {
  return `${percentFormatter.value.format(value)}%`
}

function displayAreaName(name: string): string {
  const names = level.value === 'pienalue' ? minorAreaNames.value.get(name) : undefined
  return localizeAreaName(names, name, language.value)
}

function areaHref(name: string): string | null {
  if (level.value === 'suuralue') {
    const area = AREAS.find((candidate) => candidate.name === name)
    return area ? buildUrl({ area: area.slug }) : null
  }

  const relationId = minorAreaRelationIds.value.get(name)
  return relationId ? buildUrl({ pienalue: relationId }) : null
}

function setLevel(next: AreaLevel): void {
  level.value = next
  const search = new URLSearchParams(window.location.search)
  search.set('level', next)
  window.history.replaceState(null, '', `${window.location.pathname}?${search.toString()}`)
}

function ensureSelectedEvent(): void {
  if (eventOptions.value.some((option) => option.id === selectedEventId.value)) return
  selectedEventId.value = eventOptions.value[0]?.id ?? ''
}

onMounted(async () => {
  try {
    database.value = await fetchElectionStatisticsDatabase()
    ensureSelectedEvent()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
  if (!inVaasa) return
  // Area links and names; the figures are readable without them.
  const minorBoundaries = await fetchPienalueBoundaries(AREAS).catch(() => [])
  minorAreaRelationIds.value = new Map(
    minorBoundaries.map((boundary) => [boundary.name, boundary.relationId]),
  )
  minorAreaNames.value = new Map(minorBoundaries.map((boundary) => [boundary.name, boundary.names]))
})

async function loadProfile(): Promise<void> {
  profileLoading.value = true
  try {
    profile.value = await fetchPartyProfile(props.partyCode)
  } catch {
    profile.value = null
  } finally {
    profileLoading.value = false
  }
}

watch([level, () => props.partyCode, eventOptions], ensureSelectedEvent)
watch(
  () => props.partyCode,
  () => void loadProfile(),
)

void loadProfile()
</script>

<template>
  <main class="party-page">
    <header class="party-page__hero">
      <div class="party-page__intro">
        <p>{{ props.partyCode }}</p>
        <h1><PartyLogo :code="partyCode" />{{ partyName }}</h1>
      </div>
    </header>

    <section class="party-page__content">
      <section class="party-profile-box party-page__profile" :aria-label="t('partyInfo')">
        <div class="party-profile-box__header">
          <strong>{{ t('partyInfo') }}</strong>
          <span>{{ partyName }}</span>
        </div>
        <p class="party-profile-box__basis">{{ t('partyProfileBasis') }}</p>
        <div v-if="wikipediaHref" class="party-page__links">
          <a :href="wikipediaHref" target="_blank" rel="noreferrer">{{ text.wikipedia }}</a>
        </div>
        <p v-if="profileLoading" class="party-profile-box__status">{{ t('loading') }}</p>
        <ul v-else-if="profile">
          <li v-for="item in profile.items" :key="`${item.topic.fi}-${item.sourceUrl}`">
            <strong>{{ localizeText(item.topic, '', language) }}:</strong>
            {{ localizeText(item.text, '', language) }}
            <a :href="item.sourceUrl" target="_blank" rel="noreferrer">{{ t('source') }}</a>
          </li>
        </ul>
        <p v-else class="party-profile-box__status">{{ t('partyProfileUnavailable') }}</p>
      </section>

      <MunicipalityPicker :city="city" :page="{ party: partyCode }" />
      <a v-if="city" :href="buildUrl({ party: partyCode })">
        {{ NATION_MESSAGES[language].wholeCountry }}
      </a>
      <PartyFigures :party="partyCode" :city="city" />

      <div v-if="inVaasa" class="party-controls">
        <div class="analysis-level-toggle" :aria-label="t('boundaryLevel')">
          <button
            type="button"
            :class="{ 'is-active': level === 'suuralue' }"
            :aria-pressed="level === 'suuralue'"
            @click="setLevel('suuralue')"
          >
            {{ t('majorAreas') }}
          </button>
          <button
            type="button"
            :class="{ 'is-active': level === 'pienalue' }"
            :aria-pressed="level === 'pienalue'"
            @click="setLevel('pienalue')"
          >
            {{ t('minorAreas') }}
          </button>
        </div>
        <label v-if="eventOptions.length" class="party-event-select">
          <span>{{ text.election }}</span>
          <select v-model="selectedEventId">
            <option v-for="option in eventOptions" :key="option.id" :value="option.id">
              {{ eventLabel(option) }}
            </option>
          </select>
        </label>
      </div>

      <template v-if="inVaasa">
        <p>{{ text.title }}. {{ text.intro }}</p>
        <p v-if="loading" class="party-state">{{ t('loading') }}</p>
        <p v-else-if="failed || !party" class="party-state">
          {{ t('electionStatisticsUnavailable') }}
        </p>

        <template v-else>
          <p class="party-comparison-note">{{ text.comparisonNote }}</p>

          <div
            v-if="excludedResults.length"
            class="party-comparison-note party-comparison-note--excluded"
          >
            <strong>{{ text.excludedTitle }}</strong>
            <ul>
              <li v-for="item in excludedResults" :key="`excluded-${item.name}`">
                <a v-if="areaHref(item.name)" :href="areaHref(item.name) ?? undefined">{{
                  displayAreaName(item.name)
                }}</a>
                <span v-else>{{ displayAreaName(item.name) }}</span>
                <span> · {{ item.scope }}</span>
                <span v-if="item.note"> — {{ item.note }}</span>
                <a :href="item.sourceUrl" target="_blank" rel="noreferrer">{{ text.source }}</a>
              </li>
            </ul>
          </div>

          <ThematicMap
            :level="level"
            :items="mapItems"
            :color="partyColor(partyCode)"
            :format-value="formatPercent"
          />
          <p v-if="mapItems.length === 0" class="party-state">{{ text.noData }}</p>

          <section v-else class="party-card">
            <h2>{{ text.barChart }}</h2>
            <div class="party-bars-analysis">
              <div v-for="(item, index) in results" :key="item.name" class="party-analysis-row">
                <div class="party-analysis-row__label">
                  <span>
                    <strong>{{ numberFormatter.format(index + 1) }}.</strong>
                    <a
                      v-if="areaHref(item.name)"
                      class="party-area-link"
                      :href="areaHref(item.name) ?? undefined"
                    >
                      {{ displayAreaName(item.name) }}
                    </a>
                    <span v-else>{{ displayAreaName(item.name) }}</span>
                  </span>
                  <strong>
                    {{ formatPercent(item.percent) }} · {{ numberFormatter.format(item.votes) }}
                    {{ t('votes') }}
                  </strong>
                </div>
                <div class="party-analysis-row__track" aria-hidden="true">
                  <span
                    :style="{
                      width: `${(item.percent / maxPercent) * 100}%`,
                      backgroundColor: partyColor(partyCode),
                    }"
                  />
                </div>
              </div>
            </div>
          </section>

          <details v-if="tableResults.length" class="party-card party-details">
            <summary>{{ text.table }}</summary>
            <div class="party-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{{ text.rank }}</th>
                    <th>{{ text.area }}</th>
                    <th>{{ text.share }}</th>
                    <th>{{ text.votes }}</th>
                    <th>{{ text.coverage }}</th>
                    <th>{{ text.source }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="item in tableResults"
                    :key="`table-${item.name}`"
                    :class="{ 'party-table-row--approximate': item.approximate }"
                  >
                    <td>{{ item.rank === null ? '—' : numberFormatter.format(item.rank) }}</td>
                    <td>
                      <a
                        v-if="areaHref(item.name)"
                        class="party-area-link"
                        :href="areaHref(item.name) ?? undefined"
                      >
                        {{ displayAreaName(item.name) }}
                      </a>
                      <span v-else>{{ displayAreaName(item.name) }}</span>
                    </td>
                    <td>{{ formatPercent(item.percent) }}</td>
                    <td>{{ numberFormatter.format(item.votes) }}</td>
                    <td>
                      <span>{{ item.coverage }}</span>
                      <small v-if="item.approximate && item.note"> — {{ item.note }}</small>
                    </td>
                    <td>
                      <a :href="item.sourceUrl" target="_blank" rel="noreferrer">{{
                        text.source
                      }}</a>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </details>
        </template>
      </template>
    </section>
  </main>
</template>

<style scoped>
.party-page {
  min-height: 100vh;
  background: #f3f0e8;
  color: var(--ink);
}
.party-page__hero {
  padding: 1.75rem 0 2rem;
  background: var(--deep-green);
  color: #fff;
}
.party-page__intro {
  width: min(1100px, calc(100% - 2rem));
  margin: 0 auto;
}
.party-page__intro > p:first-of-type {
  margin: 0.5rem 0 0;
  color: #f2c66d;
  font-weight: 850;
  letter-spacing: 0.08em;
}
.party-page__intro h1 {
  margin: 0.15rem 0 0.55rem;
  font-size: clamp(2rem, 5vw, 3.6rem);
}
.party-page__intro > p:last-of-type {
  max-width: 50rem;
  color: rgba(255, 255, 255, 0.8);
}
.party-page__links a {
  color: rgba(255, 255, 255, 0.88);
  font-weight: 750;
}
.party-page__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
}
.party-page__content {
  display: grid;
  gap: 1.25rem;
  width: min(1100px, calc(100% - 2rem));
  min-width: 0;
  margin: 0 auto;
  padding: 1.5rem 0 3rem;
}
.party-page__content > * {
  min-width: 0;
}
.party-page__profile {
  font-size: 0.82rem;
}

.party-table-row--approximate {
  background: rgba(197, 139, 48, 0.08);
}

.party-table-row--approximate small {
  color: #6e746f;
}
.party-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}
.analysis-level-toggle {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.analysis-level-toggle button {
  padding: 0.55rem 0.9rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fffdf8;
  color: var(--ink);
  font-weight: 750;
  cursor: pointer;
}
.analysis-level-toggle button.is-active {
  border-color: var(--green);
  background: #dfeee9;
  color: #0c514b;
}
.party-event-select {
  display: grid;
  gap: 0.3rem;
  min-width: min(100%, 22rem);
  color: #586763;
  font-size: 0.78rem;
  font-weight: 750;
}
.party-event-select select {
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--line);
  border-radius: 0.5rem;
  background: #fffdf8;
  color: var(--ink);
}
.party-state,
.party-card,
.party-comparison-note {
  margin: 0;
  padding: 1rem 1.1rem;
  border: 1px solid var(--line);
  border-radius: 0.7rem;
  background: var(--paper);
  box-shadow: var(--shadow);
}
.party-comparison-note {
  color: #596964;
  font-size: 0.82rem;
  line-height: 1.6;
}
.party-comparison-note--excluded {
  border-color: #d8bd7d;
  background: #fff8e8;
}
.party-comparison-note ul {
  margin: 0.65rem 0 0;
  padding-inline-start: 1.25rem;
}
.party-comparison-note li + li {
  margin-top: 0.45rem;
}
.party-comparison-note a,
.party-area-link {
  color: var(--green);
  font-weight: 750;
  text-underline-offset: 0.15rem;
}
.party-card h2 {
  margin: 0 0 1rem;
  font-size: 1.15rem;
}
.party-bars-analysis {
  display: grid;
  gap: 0.7rem;
}
.party-analysis-row {
  display: grid;
  gap: 0.3rem;
}
.party-analysis-row__label {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.82rem;
}
.party-analysis-row__track {
  height: 0.55rem;
  overflow: hidden;
  border-radius: 999px;
  background: #e3e8e5;
}
.party-analysis-row__track span {
  display: block;
  min-width: 2px;
  height: 100%;
  border-radius: inherit;
}
.party-details {
  min-width: 0;
  overflow: hidden;
}
.party-details summary {
  color: var(--green);
  font-weight: 800;
  cursor: pointer;
}
.party-table-wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  margin-top: 1rem;
  overflow-x: auto;
  overscroll-behavior-inline: contain;
  -webkit-overflow-scrolling: touch;
}
table {
  width: max-content;
  min-width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
}
th,
td {
  padding: 0.55rem 0.65rem;
  border-bottom: 1px solid var(--line);
  text-align: start;
  white-space: nowrap;
}
td a {
  color: var(--green);
  font-weight: 750;
}
@media (max-width: 650px) {
  .party-analysis-row__label {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.15rem;
  }
}
</style>
