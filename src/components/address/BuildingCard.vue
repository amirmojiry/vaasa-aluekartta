<script setup lang="ts">
/** A few sentences about what stands at the house number, or how to ask for them. */
import { computed, ref } from 'vue'

import { BUILDING_TEXT } from '@/buildingI18n'
import CardHeading from '@/components/ui/CardHeading.vue'
import { SECTION_ICONS } from '@/config/icons'
import { localeForLanguage, useI18n } from '@/i18n'
import { BUILDING_SOURCE, type Building } from '@/services/buildingInfo'

const SHOWN = 3

/** `buildings` is null while they are being asked for. */
const props = defineProps<{
  buildings: Building[] | null
  asked: boolean
  searchHref: string
}>()
const { language } = useI18n()
const all = ref(false)
const text = computed(() => BUILDING_TEXT(language.value))
const number = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value), { useGrouping: false }).format(value)

/** Only what the register records is said. */
function sentences(building: Building): string {
  const t = text.value
  const purpose = building.purpose && t.purposes[building.purpose]
  const source = building.heatingSource && t.sources[building.heatingSource]
  const method = building.heatingMethod && t.methods[building.heatingMethod]
  const age = building.completed ? new Date().getFullYear() - building.completed : null
  return [
    purpose ? t.stands(purpose) : t.unnamed,
    age === null
      ? ''
      : age > 0
        ? t.age(number(age), number(building.completed!))
        : t.newThisYear(number(building.completed!)),
    source ? t.heating(source) : '',
    method ? t.system(method) : '',
    building.storeys ? t.storeys(number(building.storeys)) : '',
    building.dwellings ? t.dwellings(number(building.dwellings)) : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** In a list the opening sentence would repeat "a building stands here", so the kind leads. */
function entry(building: Building): string {
  const t = text.value
  const purpose = building.purpose && t.purposes[building.purpose]
  const rest = sentences({ ...building, purpose: null })
    .slice(t.unnamed.length)
    .trim()
  return purpose ? `${purpose}: ${rest}` : rest
}
</script>

<template>
  <section id="building" class="address-card building-summary">
    <CardHeading>
      <template #title>
        <component :is="SECTION_ICONS.building" class="ui-icon" />{{ text.title }}
      </template>
      <p v-if="asked" class="address-card__note">
        {{ text.note }}
        <a :href="BUILDING_SOURCE" target="_blank" rel="noreferrer">Syke · Ryhti (CC BY 4.0)</a>
      </p>
    </CardHeading>
    <p v-if="asked && !props.buildings" role="status">{{ text.loading }}</p>
    <p v-else-if="props.buildings?.length === 1">{{ sentences(props.buildings[0]!) }}</p>
    <template v-else-if="props.buildings?.length">
      <p>{{ text.several(number(props.buildings.length)) }}</p>
      <ul>
        <li
          v-for="(building, index) in props.buildings.slice(0, all ? undefined : SHOWN)"
          :key="index"
        >
          {{ entry(building) }}
        </li>
      </ul>
      <button
        v-if="props.buildings.length > SHOWN"
        type="button"
        class="building-summary__more"
        :aria-expanded="all"
        @click="all = !all"
      >
        {{ all ? text.fewer : text.more(number(props.buildings.length - SHOWN)) }}
      </button>
    </template>
    <p v-else>
      {{ asked ? `${text.noRecord} ${text.addNumber}` : text.addNumber }}
      <a :href="searchHref">{{ text.search }}</a>
    </p>
  </section>
</template>
