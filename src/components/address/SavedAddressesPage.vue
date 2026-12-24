<script setup lang="ts">
import { computed, ref } from 'vue'

import AddressSearch from '@/components/map/AddressSearch.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import { localeForLanguage, useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { shortAddress } from '@/services/addressFormat'
import {
  loadSavedAddresses,
  MAX_COMPARED,
  MAX_NAME_LENGTH,
  MIN_COMPARED,
  removeAddress,
  saveAddress,
  type SavedAddress,
} from '@/services/savedAddresses'
import { ADDRESS_MESSAGES } from '@/addressI18n'

const { buildUrl, language } = useI18n()
const text = computed(() => SAVED_MESSAGES[language.value])
const addresses = ref(loadSavedAddresses())
const selected = ref<string[]>([])
const editing = ref('')
const draft = ref('')
const failed = ref(false)

const count = computed(() =>
  new Intl.NumberFormat(localeForLanguage(language.value)).format(selected.value.length),
)
const canCompare = computed(() => selected.value.length >= MIN_COMPARED)
const compareHref = computed(() => buildUrl({ view: 'compare', ids: selected.value.join(',') }))

function addressHref(item: SavedAddress): string {
  return buildUrl({
    view: 'address',
    addressLat: item.lat,
    addressLon: item.lon,
    addressLabel: item.label,
  })
}

function startRename(item: SavedAddress): void {
  editing.value = item.id
  draft.value = item.name
}

function finishRename(item: SavedAddress): void {
  failed.value = !saveAddress({ ...item, name: draft.value })
  addresses.value = loadSavedAddresses()
  editing.value = ''
}

function remove(item: SavedAddress): void {
  failed.value = !removeAddress(item.id)
  addresses.value = loadSavedAddresses()
  selected.value = selected.value.filter((id) => id !== item.id)
}
</script>

<template>
  <main class="area-detail-page address-page">
    <header class="area-detail-hero">
      <div class="area-detail-hero__inner">
        <div class="area-detail-toolbar">
          <a class="area-back-link" :href="buildUrl()">← {{ ADDRESS_MESSAGES[language].back }}</a>
          <LanguageSwitcher />
        </div>
        <h1>{{ text.savedTitle }}</h1>
      </div>
    </header>

    <div class="address-page__body">
      <AddressSearch />
      <p v-if="failed" class="address-card" role="alert">{{ text.storageFailed }}</p>
      <section class="address-card">
        <p v-if="!addresses.length">{{ text.empty }}</p>
        <template v-else>
          <p>{{ text.select }}</p>
          <ul class="saved-list">
            <li v-for="item in addresses" :key="item.id">
              <!-- prettier-ignore -->
              <input :id="`compare-${item.id}`" v-model="selected" type="checkbox" :value="item.id" :aria-label="item.name" :disabled="selected.length >= MAX_COMPARED && !selected.includes(item.id)">
              <form
                v-if="editing === item.id"
                class="address-save__controls"
                @submit.prevent="finishRename(item)"
              >
                <!-- prettier-ignore -->
                <input v-model="draft" :maxlength="MAX_NAME_LENGTH" :aria-label="text.name">
                <button type="submit">{{ text.confirm }}</button>
              </form>
              <label v-else :for="`compare-${item.id}`" class="saved-list__name">
                <strong dir="auto">{{ item.name }}</strong>
                <small dir="auto">{{ shortAddress(item.label) }}</small>
              </label>
              <span class="saved-list__actions">
                <a :href="addressHref(item)">{{ text.open }}</a>
                <button type="button" class="address-button--quiet" @click="startRename(item)">
                  {{ text.rename }}
                </button>
                <button type="button" class="address-button--quiet" @click="remove(item)">
                  {{ text.remove }}
                </button>
              </span>
            </li>
          </ul>
          <a v-if="canCompare" class="address-button" :href="compareHref">
            {{ text.compare(count) }}
          </a>
          <span v-else class="address-button is-disabled">{{ text.pickMore }}</span>
        </template>
        <p class="address-card__note">{{ text.privacy }}</p>
      </section>
    </div>
  </main>
</template>
