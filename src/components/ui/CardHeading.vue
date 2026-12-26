<script setup lang="ts">
/**
 * A box's title, with a small round button that opens what there is to explain about it.
 * With `foldId`, pressing the title folds the box away.
 */
import { computed, ref, useId, useSlots } from 'vue'

import { ChevronDown } from '@lucide/vue'

import { useI18n } from '@/i18n'
import { folded, setFolded } from '@/services/collapsedSections'

const props = defineProps<{ titleId?: string; foldId?: string }>()
const isFolded = computed(() => Boolean(props.foldId) && folded.value.includes(props.foldId!))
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
  <div class="card-heading" :class="{ 'is-folded': isFolded }">
    <h2 :id="props.titleId">
      <button
        v-if="foldId"
        type="button"
        class="card-heading__fold"
        :aria-expanded="!isFolded"
        @click="setFolded(foldId, !isFolded)"
      >
        <span><slot name="title" /></span>
        <ChevronDown class="ui-icon" aria-hidden="true" />
      </button>
      <slot v-else name="title" />
    </h2>
    <button
      v-if="slots.default && !isFolded"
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
  <div v-if="slots.default" v-show="open && !isFolded" :id="panel" class="card-info">
    <slot />
  </div>
</template>
