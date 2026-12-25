<script setup lang="ts">
/** Map, statistics or elections for any municipality; Vaasa keeps its finer area data. */
import { computed, onMounted, ref } from 'vue'

import CityStatistics from '@/components/areas/CityStatistics.vue'
import CityStatisticsSummary from '@/components/areas/CityStatisticsSummary.vue'
import ElectionHistory from '@/components/areas/ElectionHistory.vue'
import VaasaMap from '@/components/map/VaasaMap.vue'
import CityElections from '@/components/nation/CityElections.vue'
import CityFigures from '@/components/nation/CityFigures.vue'
import CityMap from '@/components/nation/CityMap.vue'
import CountryElections from '@/components/nation/CountryElections.vue'
import CountryFigures from '@/components/nation/CountryFigures.vue'
import CountryMap from '@/components/nation/CountryMap.vue'
import MunicipalityPicker from '@/components/nation/MunicipalityPicker.vue'
import { VAASA, type Municipality } from '@/config/municipalities'
import { useI18n } from '@/i18n'
import { fetchMunicipalities } from '@/services/finlandData'
import { cityFromUrl, COUNTRY, rememberCity, rememberedCity } from '@/services/pageCity'

const props = defineProps<{ view: 'map' | 'statistics' | 'elections' }>()
const { language, t } = useI18n()
// Links shared before the site covered the whole country name only a Vaasa boundary level.
const legacy = new URLSearchParams(window.location.search).has('level')
const city = cityFromUrl() ?? (legacy ? VAASA.code : rememberedCity())
const inVaasa = city === VAASA.code
const towns = ref<Municipality[]>([])
const name = computed(
  () => towns.value.find((town) => town.code === city)?.names[language.value] ?? '',
)

onMounted(async () => {
  if (cityFromUrl()) rememberCity(city)
  if (!inVaasa) towns.value = await fetchMunicipalities().catch(() => [])
})
</script>

<template>
  <main
    class="home-map-section"
    :aria-label="
      t(view === 'map' ? 'navMap' : view === 'statistics' ? 'navStatistics' : 'navElections')
    "
  >
    <div class="nation-page nation-page--picker">
      <MunicipalityPicker :city="city" :page="{ view: props.view }" />
    </div>

    <div v-if="city === COUNTRY" class="nation-page">
      <CountryMap v-if="view === 'map'" />
      <CountryFigures v-else-if="view === 'statistics'" />
      <CountryElections v-else />
    </div>

    <template v-else-if="inVaasa">
      <VaasaMap v-if="view === 'map'" />
      <template v-else-if="view === 'statistics'">
        <h1 class="visually-hidden">{{ t('navStatistics') }}</h1>
        <CityStatisticsSummary />
        <CityStatistics />
      </template>
      <template v-else>
        <h1 class="visually-hidden">{{ t('navElections') }}</h1>
        <ElectionHistory city />
      </template>
    </template>

    <div v-else class="nation-page">
      <CityMap v-if="view === 'map'" :city="city" :name="name" />
      <CityFigures v-else-if="view === 'statistics'" :city="city" :name="name" />
      <CityElections v-else :city="city" :name="name" />
    </div>
  </main>
</template>
