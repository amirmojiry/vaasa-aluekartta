<script setup lang="ts">
import { computed, ref } from 'vue'

import { useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { shortAddress } from '@/services/addressFormat'
import {
  addressId,
  loadSavedAddresses,
  MAX_NAME_LENGTH,
  removeAddress,
  saveAddress,
} from '@/services/savedAddresses'

const props = defineProps<{ label: string; lat: number; lon: number }>()
const { buildUrl, language } = useI18n()
const text = computed(() => SAVED_MESSAGES[language.value])

const id = addressId(props.lat, props.lon)
const all = ref(loadSavedAddresses())
const existing = computed(() => all.value.find((item) => item.id === id))
const name = ref(existing.value?.name ?? '')
const status = ref<'saved' | 'removed' | 'storageFailed' | ''>('')

function save(): void {
  const ok = saveAddress({
    name: name.value || shortAddress(props.label),
    label: props.label,
    lat: props.lat,
    lon: props.lon,
  })
  all.value = loadSavedAddresses()
  name.value = existing.value?.name ?? name.value
  status.value = ok ? 'saved' : 'storageFailed'
}

function remove(): void {
  const ok = removeAddress(id)
  all.value = loadSavedAddresses()
  status.value = ok ? 'removed' : 'storageFailed'
}
</script>

<template>
  <form class="address-card address-save" @submit.prevent="save">
    <label for="address-save-name">{{ text.name }}</label>
    <div class="address-save__controls">
      <!-- prettier-ignore -->
      <input id="address-save-name" v-model="name" :maxlength="MAX_NAME_LENGTH" :placeholder="text.namePlaceholder" dir="auto">
      <button type="submit">{{ existing ? text.update : text.save }}</button>
      <button v-if="existing" type="button" class="address-button--quiet" @click="remove">
        {{ text.remove }}
      </button>
    </div>
    <p v-if="status" class="address-card__note" role="status">{{ text[status] }}</p>
    <a :href="buildUrl({ view: 'saved' })">{{ text.savedLink(String(all.length)) }}</a>
  </form>
</template>
