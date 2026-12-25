<script setup lang="ts">
/** A dialog over the page. The browser keeps the focus inside it and closes it with Escape. */
import { onMounted, ref, useId } from 'vue'
import { X } from '@lucide/vue'

defineProps<{ title: string; closeLabel: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const heading = useId()

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <!-- A press on the backdrop reaches the dialog element itself. -->
  <dialog
    ref="dialog"
    class="app-modal"
    :aria-labelledby="heading"
    @close="emit('close')"
    @click.self="dialog?.close()"
  >
    <div class="app-modal__body">
      <header class="app-modal__header">
        <h2 :id="heading">{{ title }}</h2>
        <button type="button" :aria-label="closeLabel" @click="dialog?.close()">
          <X aria-hidden="true" />
        </button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
