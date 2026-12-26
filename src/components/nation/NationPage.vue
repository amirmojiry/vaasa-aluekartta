<script setup lang="ts">
/** Map, statistics or elections of a municipality or of the whole country. */
import { computed, onMounted, ref } from 'vue'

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
const towns = ref<Municipality[]>([])
const name = computed(
  () => towns.value.find((town) => town.code === city)?.names[language.value] ?? '',
)

onMounted(async () => {
  if (cityFromUrl()) rememberCity(city)
  if (city !== COUNTRY) towns.value = await fetchMunicipalities().catch(() => [])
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

    <div v-else class="nation-page">
      <CityMap v-if="view === 'map'" :city="city" :name="name" />
      <CityFigures v-else-if="view === 'statistics'" :city="city" :name="name" />
      <CityElections v-else :city="city" :name="name" />
    </div>
  </main>
</template>
