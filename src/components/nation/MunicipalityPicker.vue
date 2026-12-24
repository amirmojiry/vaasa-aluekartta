<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

import type { Municipality } from '@/config/municipalities'
import { useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { fetchMunicipalities } from '@/services/finlandData'
import { rememberCity } from '@/services/pageCity'

const props = defineProps<{
  /** Current municipality; empty for the whole country. */
  city: string | null
  /** Query parameters of the page to open for the chosen municipality. */
  page: Record<string, string>
}>()
const { language, buildUrl } = useI18n()
const towns = ref<Municipality[]>([])
const typed = ref('')
const unknown = ref(false)

function show(): void {
  typed.value = towns.value.find((town) => town.code === props.city)?.names[language.value] ?? ''
}
watch(() => props.city, show)
onMounted(async () => {
  towns.value = await fetchMunicipalities().catch(() => [])
  show()
})

function submit(): void {
  const wanted = typed.value.trim().toLocaleLowerCase('fi')
  if (!wanted) return
  const names = (town: Municipality) =>
    Object.values(town.names).map((name) => name.toLocaleLowerCase('fi'))
  const found =
    towns.value.find((town) => names(town).includes(wanted)) ??
    towns.value.find((town) => names(town).some((name) => name.startsWith(wanted)))
  unknown.value = !found
  if (!found) return
  rememberCity(found.code)
  window.location.assign(buildUrl({ ...props.page, city: found.code }))
}
</script>

<template>
  <form class="city-picker" @submit.prevent="submit">
    <label>
      {{ NATION_MESSAGES[language].city }}
      <!-- prettier-ignore -->
      <input
        v-model="typed"
        type="search"
        list="municipality-names"
        :placeholder="NATION_MESSAGES[language].choose"
        @focus="typed = ''"
        @blur="typed || show()"
      >
    </label>
    <datalist id="municipality-names">
      <option v-for="town in towns" :key="town.code" :value="town.names[language]" />
    </datalist>
    <button type="submit">{{ NATION_MESSAGES[language].show }}</button>
    <p v-if="unknown" role="alert">{{ NATION_MESSAGES[language].unknownCity }}</p>
  </form>
</template>
