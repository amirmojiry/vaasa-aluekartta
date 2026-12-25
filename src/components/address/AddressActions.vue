<script setup lang="ts">
/** Saving an address and making its video, each in a dialog. */
import { computed, ref } from 'vue'
import { Bookmark, Clapperboard } from '@lucide/vue'

import AddressVideo from '@/components/address/AddressVideo.vue'
import SaveAddress from '@/components/address/SaveAddress.vue'
import AppModal from '@/components/ui/AppModal.vue'
import { useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { addressId, loadSavedAddresses, savedCount } from '@/services/savedAddresses'
import type { Story } from '@/services/videoStory'
import { VIDEO_MESSAGES } from '@/videoI18n'

const props = defineProps<{
  label: string
  lat: number
  lon: number
  story: (hideNumber: boolean) => Story
  site: string
  page: string
}>()
const { language } = useI18n()
const text = computed(() => SAVED_MESSAGES[language.value])
const open = ref<'save' | 'video' | null>(null)
const saved = computed(() => {
  // The count changes with every save and removal.
  void savedCount.value
  const id = addressId(props.lat, props.lon)
  return loadSavedAddresses().some((item) => item.id === id)
})
</script>

<template>
  <div class="address-actions">
    <button type="button" :class="{ 'is-on': saved }" @click="open = 'save'">
      <Bookmark class="ui-icon" :fill="saved ? 'currentColor' : 'none'" aria-hidden="true" />
      {{ saved ? text.savedShort : text.saveShort }}
    </button>
    <button type="button" @click="open = 'video'">
      <Clapperboard class="ui-icon" aria-hidden="true" />
      {{ text.videoShort }}
    </button>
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
