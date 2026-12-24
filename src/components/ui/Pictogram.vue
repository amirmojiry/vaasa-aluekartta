<script setup lang="ts">
/** A share as ten figures, filled as far as the share reaches. */
import type { Component } from 'vue'

defineProps<{ percent: number; icon: Component }>()
const fill = (percent: number, index: number) =>
  Math.max(0, Math.min(1, percent / 10 - index)) * 100
</script>

<template>
  <span class="pictogram" aria-hidden="true">
    <span v-for="index in 10" :key="index" class="pictogram__figure">
      <component :is="icon" class="pictogram__empty" />
      <span class="pictogram__full" :style="{ width: `${fill(percent, index - 1)}%` }">
        <component :is="icon" />
      </span>
    </span>
  </span>
</template>
