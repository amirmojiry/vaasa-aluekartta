<script setup lang="ts">
/** How the reader moves; the distances are told in that way, here and on later visits. */
import { computed } from 'vue'

import { TRAVEL_ICONS } from '@/config/travelIcons'
import { useI18n, type AppLanguage } from '@/i18n'
import { TRAVEL_NAMES } from '@/travelI18n'
import { chooseTravelMode, TRAVEL_MODES, travelMode } from '@/services/travel'

const { language } = useI18n()
const names = computed(() => TRAVEL_NAMES[language.value as AppLanguage])
const index = computed(() => TRAVEL_MODES.indexOf(travelMode.value))
</script>

<template>
  <fieldset class="travel-picker" :style="{ '--chosen': index }">
    <legend class="visually-hidden">{{ names.legend }}</legend>
    <span class="travel-picker__thumb" aria-hidden="true" />
    <label v-for="mode in TRAVEL_MODES" :key="mode" :title="names[mode]">
      <!-- prettier-ignore -->
      <input type="radio" name="travel-mode" :value="mode" :checked="travelMode === mode" :aria-label="names[mode]" @change="chooseTravelMode(mode)">
      <component :is="TRAVEL_ICONS[mode]" class="ui-icon" aria-hidden="true" />
    </label>
  </fieldset>
</template>
