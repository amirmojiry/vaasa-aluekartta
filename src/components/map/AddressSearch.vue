<script setup lang="ts">
import { computed, ref } from 'vue'

import { AREAS } from '@/config/areas'
import { useI18n } from '@/i18n'
import { fetchAreaRecords, fetchPienalueBoundaries } from '@/services/boundaryData'
import { pointInRings, searchAndLocateAddress } from '@/services/addressSearch'

const { buildUrl, language } = useI18n()
const query = ref('')
const searching = ref(false)
const status = ref('')

const messages = computed(() => {
  if (language.value === 'fa') {
    return {
      label: 'جستجوی آدرس',
      placeholder: 'مثلاً Kauppapuistikko 10',
      button: 'جستجو',
      searching: 'در حال جستجو…',
      notFound: 'آدرسی با این عبارت پیدا نشد.',
      outside: 'این آدرس در محدوده مناطق نقشه‌شده واسا نیست.',
      unavailable: 'جستجوی آدرس موقتاً در دسترس نیست.',
      source: 'جستجوی آدرس با OpenStreetMap Nominatim',
    }
  }
  if (language.value === 'fi') {
    return {
      label: 'Hae osoitetta',
      placeholder: 'esim. Kauppapuistikko 10',
      button: 'Hae',
      searching: 'Haetaan…',
      notFound: 'Osoitetta ei löytynyt tällä haulla.',
      outside: 'Osoite ei sijaitse Vaasan kartoitetuilla alueilla.',
      unavailable: 'Osoitehaku ei ole juuri nyt käytettävissä.',
      source: 'Osoitehaku: OpenStreetMap Nominatim',
    }
  }
  return {
    label: 'Search address',
    placeholder: 'e.g. Kauppapuistikko 10',
    button: 'Search',
    searching: 'Searching…',
    notFound: 'No address was found for that search.',
    outside: 'This address is outside the mapped Vaasa areas.',
    foundHere: 'The address is in this area and is now shown on the map.',
    foundElsewhere: 'This address is in another Vaasa area:',
    matches: 'This address belongs to these areas:',
    openArea: 'Open',
    unavailable: 'Address search is temporarily unavailable.',
    source: 'Address search: OpenStreetMap Nominatim',
    major: 'Major area',
    minor: 'Minor area',
    postal: 'Postal code area',
  }
})

async function submitSearch(): Promise<void> {
  const normalized = query.value.trim()
  if (!normalized || searching.value) return

  searching.value = true
  status.value = messages.value.searching

  try {
    const boundaries = await fetchPienalueBoundaries(AREAS)
    const result = await searchAndLocateAddress(normalized, language.value, boundaries)
    if (!result) {
      status.value = messages.value.notFound
      return
    }
    // Some minor areas are unmapped, so a major area alone still counts as Vaasa.
    if (!result.area) {
      const majorAreas = await fetchAreaRecords(AREAS)
      const rings = [...majorAreas.values()].flatMap((area) => area.rings)
      if (!pointInRings(result.lat, result.lon, rings)) {
        status.value = messages.value.outside
        return
      }
    }
    window.location.assign(
      buildUrl({
        view: 'address',
        addressLat: result.lat,
        addressLon: result.lon,
        addressLabel: result.displayName,
      }),
    )
  } catch {
    status.value = messages.value.unavailable
  } finally {
    searching.value = false
  }
}
</script>

<template>
  <section class="address-search" :aria-label="messages.label">
    <form class="address-search__form" @submit.prevent="submitSearch">
      <label class="address-search__label" for="vaasa-address-search">{{ messages.label }}</label>
      <div class="address-search__controls">
        <!-- prettier-ignore -->
        <input
          id="vaasa-address-search"
          v-model="query"
          type="search"
          autocomplete="street-address"
          :placeholder="messages.placeholder"
        >
        <button type="submit" :disabled="searching || !query.trim()">
          {{ searching ? messages.searching : messages.button }}
        </button>
      </div>
    </form>

    <div v-if="status" class="address-search__result" role="status">
      <span>{{ status }}</span>
    </div>

    <a
      class="address-search__source"
      href="https://www.openstreetmap.org/copyright"
      target="_blank"
      rel="noreferrer"
    >
      {{ messages.source }}
    </a>
  </section>
</template>
