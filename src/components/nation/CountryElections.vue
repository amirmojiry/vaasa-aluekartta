<script setup lang="ts">
/** National results, and municipality by municipality on a map. */
import { computed, onMounted, ref, shallowRef } from 'vue'

import AreaMap, { type MapArea } from '@/components/nation/AreaMap.vue'
import PartyShares from '@/components/nation/PartyShares.vue'
import RankList, { type RankRow } from '@/components/nation/RankList.vue'
import type { Municipality } from '@/config/municipalities'
import { useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { ranked, strengths } from '@/services/countryRanking'
import { partyColor } from '@/services/electionStatistics'
import { fetchMunicipalities } from '@/services/finlandData'
import {
  fetchElectionOverview,
  fetchMunicipalityMap,
  type ElectionOverview,
  type MapOutline,
} from '@/services/nationData'
import { useNationFormat } from '@/services/nationFormat'
import { usePartyNames } from '@/services/partyNames'

const { language, buildUrl } = useI18n()
const { figure, number, year: plain } = useNationFormat()
const { name } = usePartyNames()
const text = computed(() => NATION_MESSAGES[language.value])
const overview = shallowRef<ElectionOverview | null>(null)
const towns = shallowRef<Municipality[]>([])
const outlines = shallowRef<MapOutline[]>([])
const year = ref('')
/** A party code, or empty for the largest party of each municipality. */
const chosen = ref('')
const failed = ref(false)

const townName = (code: string) =>
  towns.value.find((town) => town.code === code)?.names[language.value] ?? code
const years = computed(() =>
  Object.keys(overview.value?.country ?? {})
    .sort()
    .reverse(),
)
const parties = computed(
  () => overview.value?.country[String(overview.value.year)]?.slice(0, 10) ?? [],
)
const share = (code: string, party: string) => overview.value?.latest[code]?.[party] ?? 0

const leaders = computed(() =>
  Object.fromEntries(
    Object.entries(overview.value?.latest ?? {}).map(([code, results]) => [
      code,
      Object.entries(results).sort((a, b) => b[1] - a[1])[0]![0],
    ]),
  ),
)
const won = computed(() => {
  const counts = new Map<string, number>()
  for (const party of Object.values(leaders.value)) counts.set(party, (counts.get(party) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])
})

const areas = computed<MapArea[]>(() => {
  const results = overview.value?.latest
  if (!results) return []
  const known = outlines.value.filter((area) => results[area.code])
  const scale = chosen.value
    ? strengths(known.map((area) => share(area.code, chosen.value)))
    : known.map(() => 0.75)
  return known.map((outline, index) => {
    const party = chosen.value || leaders.value[outline.code]!
    return {
      outline,
      strength: scale[index]!,
      color: partyColor(party),
      label: `${townName(outline.code)}: ${name(party)} ${figure('share', share(outline.code, party))}`,
      link: {
        href: buildUrl({ view: 'elections', city: outline.code }),
        text: `${text.value.openCity}: ${townName(outline.code)}`,
      },
    }
  })
})

const strongest = computed(() =>
  ranked(
    Object.keys(overview.value?.latest ?? {}),
    (code) => share(code, chosen.value) || null,
  ).slice(0, 20),
)
const rows = computed<RankRow[]>(() =>
  strongest.value.map(({ item, value }, index) => ({
    key: item,
    place: number(index + 1, 0),
    label: townName(item),
    value: figure('share', value),
    amount: value,
    href: buildUrl({ party: chosen.value, city: item }),
  })),
)

onMounted(async () => {
  try {
    const [list, results, map] = await Promise.all([
      fetchMunicipalities(),
      fetchElectionOverview(),
      fetchMunicipalityMap(),
    ])
    towns.value = list
    outlines.value = map.areas
    overview.value = results
    year.value = String(results.year)
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <div class="nation-block">
    <h1>{{ text.countryElectionsTitle }}</h1>
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <p v-else-if="!overview" class="address-card" role="status">{{ text.loading }}</p>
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
        <PartyShares :parties="(overview.country[year] ?? []).slice(0, 10)" :city="null" />
        <p class="address-card__note">
          <a :href="overview.sourceUrl" target="_blank" rel="noreferrer">
            {{ text.source }}: Statistics Finland
          </a>
        </p>
      </section>

      <div class="nation-controls">
        <label>
          {{ text.shown }}
          <select v-model="chosen">
            <option value="">{{ text.leadingParty }}</option>
            <option v-for="party in parties" :key="party.code" :value="party.code">
              {{ name(party.code) }}
            </option>
          </select>
        </label>
      </div>
      <AreaMap :areas="areas" :label="text.countryElectionsTitle" />
      <ul v-if="!chosen" class="map-legend">
        <li v-for="[party, count] in won" :key="party">
          <span class="map-legend__swatch" :style="{ background: partyColor(party) }" />
          {{ name(party) }}: {{ text.municipalitiesWon(number(count, 0)) }}
        </li>
      </ul>
      <RankList
        v-else
        class="address-card"
        :title="`${text.highest} · ${plain(overview.year)}`"
        :rows="rows"
        :largest="strongest[0]?.value ?? 1"
        :color="partyColor(chosen)"
      />
      <p class="address-card__note">{{ plain(overview.year) }} · {{ text.noPostalElections }}</p>
    </template>
  </div>
</template>
