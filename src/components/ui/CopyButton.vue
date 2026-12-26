<script setup lang="ts">
/** A small button that puts a value on the clipboard and says so for a moment. */
import { computed, onBeforeUnmount, ref } from 'vue'
import { Check, Copy } from '@lucide/vue'

import { useI18n } from '@/i18n'

const props = defineProps<{ value: string; label: string }>()
const { language } = useI18n()
const state = ref<'idle' | 'copied' | 'failed'>('idle')
let timer = 0
const message = computed(() => {
  if (state.value === 'idle') return ''
  const words = {
    en: { copied: 'Copied', failed: 'Could not copy' },
    fi: { copied: 'Kopioitu', failed: 'Kopiointi ei onnistunut' },
    fa: { copied: 'کپی شد', failed: 'کپی نشد' },
  }
  return words[language.value][state.value]
})

async function copy(): Promise<void> {
  window.clearTimeout(timer)
  try {
    await navigator.clipboard.writeText(props.value)
    state.value = 'copied'
  } catch {
    state.value = 'failed'
  }
  timer = window.setTimeout(() => (state.value = 'idle'), 2000)
}
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <span class="copy-button">
    <button type="button" :aria-label="label" :title="label" @click="copy">
      <component :is="state === 'copied' ? Check : Copy" class="ui-icon" aria-hidden="true" />
    </button>
    <span class="copy-button__message" role="status">{{ message }}</span>
  </span>
</template>
