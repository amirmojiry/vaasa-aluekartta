<script setup lang="ts">
/** One column per compared place, largest first, with this one picked out. */
import { computed } from 'vue'

const props = defineProps<{ values: number[]; value: number }>()
const sorted = computed(() => [...props.values].sort((a, b) => b - a))
const own = computed(() => sorted.value.indexOf(props.value))
const max = computed(() => Math.max(...sorted.value.map(Math.abs), 0) || 1)
const height = (value: number) => Math.max(3, (Math.abs(value) / max.value) * 100)
const marker = computed(() => Math.max(1, sorted.value.length / 90))
</script>

<template>
  <!-- Decorative: the value and the rank are written beside it. -->
  <svg
    v-if="sorted.length > 1"
    class="rank-chart"
    :viewBox="`0 0 ${sorted.length} 100`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <rect
      v-for="(item, index) in sorted"
      :key="index"
      :x="index"
      :y="100 - height(item)"
      :width="sorted.length > 60 ? 1 : 0.8"
      :height="height(item)"
    />
    <rect
      v-if="own >= 0"
      class="rank-chart__own"
      :x="own + 0.5 - marker / 2"
      :y="0"
      :width="marker"
      :height="100"
    />
  </svg>
</template>
