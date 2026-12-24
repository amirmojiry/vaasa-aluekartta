<script setup lang="ts">
import { computed } from 'vue'

import { partyLogo } from '@/config/parties'
import { partyColor } from '@/services/electionStatistics'

const LETTERS = ['party-logo', 'party-logo--letters']
const props = defineProps<{ code: string }>()
const logo = computed(() => partyLogo(props.code))
</script>

<template>
  <!-- Decorative: the party's name is always written beside it. -->
  <!-- prettier-ignore -->
  <img v-if="logo" class="party-logo" :src="logo" alt="">
  <span v-else :class="LETTERS" :style="{ background: partyColor(code) }" aria-hidden="true">
    {{ code.slice(0, 2) }}
  </span>
</template>
