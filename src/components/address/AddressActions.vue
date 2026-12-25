<script setup lang="ts">
/** Saving an address and making its video, each in a dialog. */
import { computed, ref } from 'vue'
import { Bookmark, Clapperboard, GitCompareArrows } from '@lucide/vue'

import AddressVideo from '@/components/address/AddressVideo.vue'
import SaveAddress from '@/components/address/SaveAddress.vue'
import AppModal from '@/components/ui/AppModal.vue'
import { localeForLanguage, useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { shortAddress } from '@/services/addressFormat'
import {
  addressId,
  comparedIds,
  loadSavedAddresses,
  MAX_COMPARED,
  MIN_COMPARED,
  saveAddress,
  savedCount,
  setCompared,
} from '@/services/savedAddresses'
import type { Story } from '@/services/videoStory'
import { VIDEO_MESSAGES } from '@/videoI18n'

const props = defineProps<{
  label: string
  lat: number
  lon: number
  story: (hideNumber: boolean) => Promise<Story>
  site: string
  page: string
}>()
const { language, buildUrl } = useI18n()
const text = computed(() => SAVED_MESSAGES[language.value])
const open = ref<'save' | 'video' | null>(null)
const saved = computed(() => {
  // The count changes with every save and removal.
  void savedCount.value
  const id = addressId(props.lat, props.lon)
  return loadSavedAddresses().some((item) => item.id === id)
})

const id = computed(() => addressId(props.lat, props.lon))
const compared = computed(() => comparedIds.value.includes(id.value))
const message = ref('')
const compareHref = computed(() =>
  comparedIds.value.length >= MIN_COMPARED
    ? buildUrl({ view: 'compare', ids: comparedIds.value.join(',') })
    : buildUrl({ view: 'saved' }),
)

/** Comparing reads saved addresses, so an address put on the list is saved too. */
function toggleCompare(): void {
  if (compared.value) {
    setCompared(comparedIds.value.filter((item) => item !== id.value))
    message.value = text.value.compareRemoved
  } else if (comparedIds.value.length >= MAX_COMPARED) {
    message.value = text.value.compareFull
  } else {
    const ok =
      (saved.value ||
        saveAddress({
          name: shortAddress(props.label),
          label: props.label,
          lat: props.lat,
          lon: props.lon,
        })) &&
      setCompared([...comparedIds.value, id.value])
    message.value = ok
      ? text.value.compareAdded(
          new Intl.NumberFormat(localeForLanguage(language.value)).format(comparedIds.value.length),
        )
      : text.value.storageFailed
  }
}
</script>

<template>
  <div class="address-actions">
    <button
      type="button"
      :class="{ 'is-on': saved }"
      :aria-label="saved ? text.savedShort : text.saveShort"
      :title="saved ? text.savedShort : text.saveShort"
      @click="open = 'save'"
    >
      <Bookmark class="ui-icon" :fill="saved ? 'currentColor' : 'none'" aria-hidden="true" />
    </button>
    <button
      type="button"
      :class="{ 'is-on': compared }"
      :aria-label="text.compareShort"
      :title="text.compareShort"
      :aria-pressed="compared"
      @click="toggleCompare"
    >
      <GitCompareArrows class="ui-icon" aria-hidden="true" />
    </button>
    <button
      type="button"
      :aria-label="text.videoShort"
      :title="text.videoShort"
      @click="open = 'video'"
    >
      <Clapperboard class="ui-icon" aria-hidden="true" />
    </button>
    <p v-if="message" class="address-actions__message" role="status">
      {{ message }} <a :href="compareHref">{{ text.compareOpen }}</a>
    </p>
    <AppModal
      v-if="open === 'save'"
      :title="text.save"
      :close-label="text.close"
      @close="open = null"
    >
      <SaveAddress :label="label" :lat="lat" :lon="lon" />
    </AppModal>
    <AppModal
      v-if="open === 'video'"
      :title="VIDEO_MESSAGES[language].title"
      :close-label="text.close"
      @close="open = null"
    >
      <AddressVideo :story="story" :site="site" :page="page" />
    </AppModal>
  </div>
</template>
