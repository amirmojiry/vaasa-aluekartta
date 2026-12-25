<script setup lang="ts">
/** One party's support in a municipality, or across the country. */
import { computed, onMounted, ref } from 'vue'

import PartyMap from '@/components/nation/PartyMap.vue'
import RankChart from '@/components/ui/RankChart.vue'
import type { Municipality } from '@/config/municipalities'
import { localeForLanguage, useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { rankIn } from '@/services/addressInsights'
import { partyColor } from '@/services/electionStatistics'
import { fetchMunicipalities } from '@/services/finlandData'
import {
  fetchElectionOverview,
  fetchMunicipalElections,
  type ElectionOverview,
  type MunicipalElections,
} from '@/services/nationData'

const props = defineProps<{ party: string; city: string | null }>()
const { language, buildUrl } = useI18n()
const text = computed(() => NATION_MESSAGES[language.value])
const overview = ref<ElectionOverview | null>(null)
const own = ref<MunicipalElections | null>(null)
const towns = ref<Municipality[]>([])
const failed = ref(false)

const format = (value: number, options: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(localeForLanguage(language.value), options).format(value)
const percent = (value: number) =>
  format(value / 100, { style: 'percent', maximumFractionDigits: 1 })
const plain = (value: number | string) => format(Number(value), { useGrouping: false })
const townName = (code: string) =>
  towns.value.find((town) => town.code === code)?.names[language.value] ?? code

const history = computed(() => {
  const source = props.city ? own.value?.history : overview.value?.country
  return Object.entries(source ?? {})
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([year, parties]) => {
      const found = parties.find((item) => item.code === props.party)
      return found ? [{ key: year, label: plain(year), share: found.percent }] : []
    })
})
const share = computed(() => overview.value?.latest[props.city ?? '']?.[props.party])
const shares = computed(() =>
  Object.values(overview.value?.latest ?? {}).map((parties) => parties[props.party] ?? 0),
)
const rank = computed(() =>
  share.value === undefined
    ? null
    : rankIn(
        [...shares.value].sort((a, b) => a - b),
        share.value,
      ),
)
const ranked = computed(() => {
  if (props.city) {
    return (own.value?.districts ?? [])
      .map((district) => ({
        key: district.code,
        label: `${district.code} ${district.name}`,
        share: district.parties.find((item) => item.code === props.party)?.percent ?? 0,
        href: undefined as string | undefined,
      }))
      .sort((a, b) => b.share - a.share)
  }
  return Object.entries(overview.value?.latest ?? {})
    .flatMap(([code, parties]) => {
      const value = parties[props.party]
      return value
        ? [
            {
              key: code,
              label: townName(code),
              share: value,
              href: buildUrl({ party: props.party, city: code }),
            },
          ]
        : []
    })
    .sort((a, b) => b.share - a.share)
    .slice(0, 20)
})
const largest = computed(() => Math.max(1, ...ranked.value.map((item) => item.share)))

onMounted(async () => {
  try {
    towns.value = await fetchMunicipalities()
    overview.value = await fetchElectionOverview()
    if (props.city) own.value = await fetchMunicipalElections(props.city)
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <div class="nation-block">
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <p v-else-if="!overview || (city && !own)" class="address-card" role="status">
      {{ text.loading }}
    </p>
    <p v-else-if="!history.length" class="address-card">{{ text.noVotes }}</p>
    <template v-else>
      <section class="address-card">
        <h2>{{ city ? text.partyIn(townName(city)) : text.wholeCountry }}</h2>
        <template v-if="share !== undefined && rank">
          <p class="party-headline">
            <strong>{{ percent(share) }}</strong>
            {{ text.rankAmong(plain(rank.rank), plain(rank.total)) }}
          </p>
          <RankChart :values="shares" :value="share" />
        </template>
        <h3>{{ text.partyHistory }}</h3>
        <ul class="share-bars">
          <li v-for="item in history" :key="item.key">
            <span class="share-bars__label">
              <span>{{ item.label }}</span>
              <strong>{{ percent(item.share) }}</strong>
            </span>
            <span class="share-bars__track" aria-hidden="true">
              <span :style="{ width: `${item.share}%`, background: partyColor(party) }" />
            </span>
          </li>
        </ul>
        <p class="address-card__note">
          <a :href="overview.sourceUrl" target="_blank" rel="noreferrer">
            {{ text.source }}: Statistics Finland
          </a>
        </p>
      </section>
      <PartyMap :party="party" :city="city" :overview="overview" :own="own" />
      <section v-if="ranked.length" class="address-card">
        <h2>{{ city ? text.partyDistricts : text.partyByCity }}</h2>
        <div class="scroll-list" tabindex="0">
          <ol class="share-bars">
            <li v-for="item in ranked" :key="item.key">
              <span class="share-bars__label">
                <a v-if="item.href" :href="item.href">{{ item.label }}</a>
                <bdi v-else>{{ item.label }}</bdi>
                <strong>{{ percent(item.share) }}</strong>
              </span>
              <span class="share-bars__track" aria-hidden="true">
                <span
                  :style="{
                    width: `${(item.share / largest) * 100}%`,
                    background: partyColor(party),
                  }"
                />
              </span>
            </li>
          </ol>
        </div>
      </section>
    </template>
  </div>
</template>
