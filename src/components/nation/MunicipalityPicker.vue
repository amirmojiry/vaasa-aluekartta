<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue'

import type { Municipality } from '@/config/municipalities'
import { useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { fetchMunicipalities } from '@/services/finlandData'
import { COUNTRY, rememberCity } from '@/services/pageCity'
import { searchTowns } from '@/services/townSearch'

const props = defineProps<{
  /** Current municipality; empty for the whole country. */
  city: string | null
  /** Query parameters of the page to open for the chosen municipality. */
  page: Record<string, string>
}>()
const { language, buildUrl } = useI18n()
const text = computed(() => NATION_MESSAGES[language.value])
const listId = useId()
/** The whole country can be searched for like a town. */
const WHOLE: Municipality = {
  code: COUNTRY,
  bbox: [0, 0, 0, 0],
  names: { fi: 'Koko Suomi', sv: 'Hela Finland', en: 'All of Finland', fa: 'کل فنلاند' },
}
const towns = ref<Municipality[]>([])
const typed = ref('')
const open = ref(false)
const active = ref(-1)
const submitted = ref(false)
const matches = computed(() => searchTowns(towns.value, typed.value))
const listed = computed(() => open.value && matches.value.length > 0)
// After a submit that matched nothing exactly, say what was meant or that nothing was found.
const message = computed(() => {
  if (!submitted.value || !typed.value.trim()) return ''
  return matches.value.length ? text.value.didYouMean : text.value.unknownCity
})

function show(): void {
  typed.value = towns.value.find((town) => town.code === props.city)?.names[language.value] ?? ''
}
watch(() => props.city, show)
onMounted(async () => {
  towns.value = [WHOLE, ...(await fetchMunicipalities().catch(() => []))]
  show()
})

function type(): void {
  open.value = true
  active.value = -1
  submitted.value = false
}

function focus(): void {
  typed.value = ''
  type()
}

function leave(): void {
  open.value = false
  if (!typed.value) show()
}

function move(step: number): void {
  if (!matches.value.length) return
  open.value = true
  const count = matches.value.length
  active.value = active.value < 0 && step < 0 ? count - 1 : (active.value + step + count) % count
}

function choose(town: Municipality): void {
  typed.value = town.names[language.value]
  open.value = false
  rememberCity(town.code)
  window.location.assign(buildUrl({ ...props.page, city: town.code }))
}

function submit(): void {
  const picked = matches.value[active.value]
  if (picked) return choose(picked.town)
  const [best] = matches.value
  if (best?.exact) return choose(best.town)
  // A merely similar name is offered, not assumed.
  submitted.value = true
  open.value = true
}
</script>

<template>
  <form class="city-picker" @submit.prevent="submit">
    <div class="city-picker__field">
      <label>
        {{ text.city }}
        <!-- prettier-ignore -->
        <input
          v-model="typed"
          type="search"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          :aria-expanded="listed"
          :aria-controls="listId"
          :aria-activedescendant="listed && active >= 0 ? `${listId}-${active}` : undefined"
          :placeholder="text.choose"
          @input="type"
          @focus="focus"
          @blur="leave"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.esc="open = false"
        >
      </label>
      <ul v-show="listed" :id="listId" class="city-picker__list" role="listbox">
        <li
          v-for="(match, index) in matches"
          :id="`${listId}-${index}`"
          :key="match.town.code"
          role="option"
          :aria-selected="index === active"
          @mousedown.prevent="choose(match.town)"
        >
          <span>{{ match.town.names[language] }}</span>
          <small v-if="match.town.names[language] !== match.town.names.fi" dir="ltr">
            {{ match.town.names.fi }}
          </small>
        </li>
      </ul>
    </div>
    <button type="submit">{{ text.show }}</button>
    <a
      v-if="city !== COUNTRY"
      class="city-picker__country"
      :href="buildUrl({ ...page, city: COUNTRY })"
      @click="rememberCity(COUNTRY)"
    >
      {{ text.wholeCountry }}
    </a>
    <p v-if="message" role="alert">{{ message }}</p>
  </form>
</template>
