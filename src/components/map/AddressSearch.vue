<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { CITIES, cityByCode, cityInQuery } from '@/config/cities'
import type { GeocodedAddress } from '@/domain/addressSearch'
import { localeForLanguage, useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { shortAddress } from '@/services/addressFormat'
import { lookupAddress } from '@/services/addressSuggestions'
import { savedCount } from '@/services/savedAddresses'

const { buildUrl, language } = useI18n()
const query = ref('')
// The city of the page being read; otherwise the last one chosen.
const props = defineProps<{ city?: string }>()
const CITY_KEY = 'vaasa-aluekartta:city'
// Storage can be blocked; the choice then lasts for this page only.
function storedCity(): string | null {
  try {
    return window.localStorage.getItem(CITY_KEY)
  } catch {
    return null
  }
}
const cityCode = ref(cityByCode(storedCity()).code)
watch(
  () => props.city,
  (code) => {
    if (code) cityCode.value = code
  },
)
function rememberCity(): void {
  try {
    window.localStorage.setItem(CITY_KEY, cityCode.value)
  } catch {
    // Not being able to remember the choice is harmless.
  }
}
const places = ref<GeocodedAddress[]>([])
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
      outside: 'این آدرس در شهر انتخاب‌شده نیست.',
      city: 'شهر',
      unavailable: 'جستجوی آدرس موقتاً در دسترس نیست.',
      source: 'جستجوی آدرس با OpenStreetMap Nominatim / Photon',
    }
  }
  if (language.value === 'fi') {
    return {
      label: 'Hae osoitetta',
      placeholder: 'esim. Kauppapuistikko 10',
      button: 'Hae',
      searching: 'Haetaan…',
      notFound: 'Osoitetta ei löytynyt tällä haulla.',
      outside: 'Osoite ei sijaitse valitussa kaupungissa.',
      city: 'Kaupunki',
      unavailable: 'Osoitehaku ei ole juuri nyt käytettävissä.',
      source: 'Osoitehaku: OpenStreetMap Nominatim / Photon',
    }
  }
  return {
    label: 'Search address',
    placeholder: 'e.g. Kauppapuistikko 10',
    button: 'Search',
    searching: 'Searching…',
    notFound: 'No address was found for that search.',
    outside: 'This address is not in the selected city.',
    city: 'City',
    unavailable: 'Address search is temporarily unavailable.',
    source: 'Address search: OpenStreetMap Nominatim / Photon',
  }
})

async function submitSearch(): Promise<void> {
  const normalized = query.value.trim()
  if (!normalized || searching.value) return

  searching.value = true
  status.value = messages.value.searching
  places.value = []

  try {
    // Keep the selector honest when the address names another city.
    cityCode.value = cityInQuery(normalized).city?.code ?? cityCode.value
    rememberCity()
    const result = await lookupAddress(normalized, language.value, cityByCode(cityCode.value))
    if (result.kind === 'found') {
      window.location.assign(addressHref(result.address))
    } else if (result.kind === 'suggestions') {
      places.value = result.places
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
        <select
          v-model="cityCode"
          class="address-search__city"
          :aria-label="messages.city"
          @change="rememberCity"
        >
          <option v-for="item in CITIES" :key="item.code" :value="item.code">
            {{ item.names[language] }}
          </option>
        </select>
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
      <ul v-if="places.length" class="address-search__suggestions">
        <li v-for="place in places" :key="`${place.lat},${place.lon}`">
          <a :href="addressHref(place)" dir="auto">{{ shortAddress(place.displayName) }}</a>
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
