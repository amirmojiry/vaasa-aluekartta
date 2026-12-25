<script setup lang="ts">
/** A box's title, with a small round button that opens what there is to explain about it. */
import { computed, ref, useId, useSlots } from 'vue'

import { useI18n } from '@/i18n'

const props = defineProps<{ titleId?: string }>()
const slots = useSlots()
const { language } = useI18n()
const open = ref(false)
const panel = useId()
const label = computed(
  () =>
    ({ en: 'About this section', fi: 'Tietoa tästä osiosta', fa: 'توضیح این بخش' })[language.value],
)
</script>

<template>
  <div class="card-heading">
    <h2 :id="props.titleId"><slot name="title" /></h2>
    <button
      v-if="slots.default"
      type="button"
      :class="{ 'is-open': open }"
      :aria-label="label"
      :title="label"
      :aria-expanded="open"
      :aria-controls="panel"
      @click="open = !open"
    >
      <span aria-hidden="true">!</span>
    </button>
  </div>
  <div v-if="slots.default" v-show="open" :id="panel" class="card-info">
    <slot />
  </div>
</template>
