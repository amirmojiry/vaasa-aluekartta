<script setup lang="ts">
/** One party's share on a map: by municipality, or by voting district inside one. */
import { computed, onMounted, shallowRef } from 'vue'

import AreaMap, { type MapArea, type MapPoint } from '@/components/nation/AreaMap.vue'
import type { Municipality } from '@/config/municipalities'
import { localeForLanguage, useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { strengths } from '@/services/countryRanking'
import { fetchDistrictSnapshot, type DistrictSnapshot } from '@/services/districtData'
import { partyColor } from '@/services/electionStatistics'
import { fetchMunicipalities } from '@/services/finlandData'
import {
  fetchMunicipalityMap,
  type ElectionOverview,
  type MapOutline,
  type MunicipalElections,
} from '@/services/nationData'

const props = defineProps<{
  party: string
  city: string | null
  overview: ElectionOverview
  own: MunicipalElections | null
}>()
const { language, buildUrl } = useI18n()
const text = computed(() => NATION_MESSAGES[language.value])
const outlines = shallowRef<MapOutline[]>([])
const towns = shallowRef<Municipality[]>([])
const snapshot = shallowRef<DistrictSnapshot | null>(null)
const loaded = shallowRef(false)
const failed = shallowRef(false)

const percent = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value), {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(value / 100)
const townName = (code: string) =>
  towns.value.find((town) => town.code === code)?.names[language.value] ?? code

const areas = computed<MapArea[]>(() => {
  const color = partyColor(props.party)
  if (props.city) {
    return outlines.value
      .filter((outline) => outline.code === props.city)
      .map((outline) => ({ outline, strength: null, color, label: townName(outline.code) }))
  }
  const known = outlines.value.filter((outline) => props.overview.latest[outline.code])
  const shares = known.map((outline) => props.overview.latest[outline.code]![props.party] ?? 0)
  const scale = strengths(shares)
  return known.map((outline, index) => ({
    outline,
    strength: scale[index]!,
    color,
    label: `${townName(outline.code)}: ${percent(shares[index]!)}`,
    link: {
      href: buildUrl({ party: props.party, city: outline.code }),
      text: `${text.value.openCity}: ${townName(outline.code)}`,
    },
  }))
})

const points = computed<MapPoint[]>(() => {
  const found = (props.own?.districts ?? []).flatMap((district) => {
    const at = snapshot.value?.points?.[district.code]
    const share = district.parties.find((item) => item.code === props.party)?.percent ?? 0
    return at ? [{ district, at, share }] : []
  })
  const scale = strengths(found.map((item) => item.share))
  return found.map(({ district, at, share }, index) => ({
    code: district.code,
    at,
    strength: scale[index]!,
    color: partyColor(props.party),
    label: `${district.code} ${district.name}: ${percent(share)}`,
  }))
})

onMounted(async () => {
  try {
    const [list, map, districts] = await Promise.all([
      fetchMunicipalities(),
      fetchMunicipalityMap(),
      props.city ? fetchDistrictSnapshot(props.city) : null,
    ])
    towns.value = list
    outlines.value = map.areas
    snapshot.value = districts
    loaded.value = true
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <section class="address-card">
    <h2>{{ city ? text.partyMapCity : text.partyMapCountry }}</h2>
    <p v-if="failed" role="alert">{{ text.failed }}</p>
    <p v-else-if="!loaded" role="status">{{ text.loading }}</p>
    <template v-else>
      <AreaMap
        :areas="areas"
        :points="points"
        :fit="Boolean(city)"
        :label="city ? text.partyMapCity : text.partyMapCountry"
      />
      <p class="address-card__note">
        {{
          !city
            ? text.partyMapCountryNote
            : points.length
              ? text.partyMapCityNote
              : text.noDistrictMap
        }}
      </p>
    </template>
  </section>
</template>
