<script setup lang="ts">
/** A distance's journey time in the chosen way: its icon and about how many minutes. */
import { computed } from 'vue'

import { TRAVEL_ICONS } from '@/config/travelIcons'
import { localeForLanguage, useI18n } from '@/i18n'
import { travelMinutes, travelMode } from '@/services/travel'
import { TRAVEL_NAMES } from '@/travelI18n'

const props = defineProps<{ metres: number }>()
const { language } = useI18n()
const names = computed(() => TRAVEL_NAMES[language.value])
const minutes = computed(() => travelMinutes(props.metres, travelMode.value))
const shown = computed(() =>
  minutes.value === null
    ? ''
    : new Intl.NumberFormat(localeForLanguage(language.value)).format(minutes.value),
)
</script>

<template>
  <span v-if="minutes !== null" class="travel-time">
    <component :is="TRAVEL_ICONS[travelMode]" class="ui-icon" aria-hidden="true" />
    <bdi dir="ltr" aria-hidden="true">~{{ shown }}′</bdi>
    <span class="visually-hidden">{{ names.minutes(shown) }} · {{ names[travelMode] }}</span>
  </span>
</template>
