<script setup lang="ts">
import { computed, ref } from 'vue'

import type { GeocodedAddress } from '@/domain/addressSearch'
import { localeForLanguage, useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { shortAddress } from '@/services/addressFormat'
import { lookupAddress } from '@/services/addressSuggestions'
import { savedCount } from '@/services/savedAddresses'

const { buildUrl, language } = useI18n()
const query = ref('')
const places = ref<GeocodedAddress[]>([])
const queries = ref<string[]>([])
const saved = computed(() => SAVED_MESSAGES[language.value])
const savedLabel = computed(() =>
  saved.value.savedLink(new Intl.NumberFormat(localeForLanguage()).format(savedCount.value)),
)

function addressHref(address: GeocodedAddress): string {
  return buildUrl({
    view: 'address',
    addressLat: address.lat,
    addressLon: address.lon,
    addressLabel: address.displayName,
  })
}

function searchFor(suggestion: string): void {
  query.value = suggestion
  void submitSearch()
}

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
  places.value = []
  queries.value = []

  try {
    const result = await lookupAddress(normalized, language.value)
    if (result.kind === 'found') {
      window.location.assign(addressHref(result.address))
    } else if (result.kind === 'suggestions') {
      places.value = result.places
      queries.value = result.queries
      status.value = saved.value.didYouMean
    } else {
      status.value = messages.value[result.kind]
    }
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
      <ul v-if="places.length || queries.length" class="address-search__suggestions">
        <li v-for="place in places" :key="`${place.lat},${place.lon}`">
          <a :href="addressHref(place)" dir="auto">{{ shortAddress(place.displayName) }}</a>
        </li>
        <li v-for="suggestion in queries" :key="suggestion">
          <button type="button" :disabled="searching" dir="auto" @click="searchFor(suggestion)">
            {{ suggestion }}
          </button>
        </li>
      </ul>
    </div>

    <a class="address-search__source" :href="buildUrl({ view: 'saved' })">
      {{ savedLabel }}
    </a>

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
