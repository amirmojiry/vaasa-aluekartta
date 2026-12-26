<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import PlaceLoader from '@/components/ui/PlaceLoader.vue'
import type { GeocodedAddress } from '@/domain/addressSearch'
import { localeForLanguage, useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { shortAddress } from '@/services/addressFormat'
import { lookupAddress } from '@/services/addressSuggestions'
import { savedCount } from '@/services/savedAddresses'

const { buildUrl, language } = useI18n()
/** A link from an address page brings the street along, to have its number added. */
const given = new URLSearchParams(window.location.search).get('q') ?? ''
const query = ref(given)
const input = ref<HTMLInputElement | null>(null)
const TOWN_KEY = 'vaasa-aluekartta:city'
// Storage can be blocked; searches then simply start from Vaasa.
function lastTown(): string | undefined {
  try {
    return window.localStorage.getItem(TOWN_KEY) ?? undefined
  } catch {
    return undefined
  }
}
function rememberTown(code: string | undefined): void {
  try {
    if (code) window.localStorage.setItem(TOWN_KEY, code)
  } catch {
    // Not being able to remember the town is harmless.
  }
}
const places = ref<GeocodedAddress[]>([])
const saved = computed(() => SAVED_MESSAGES[language.value])
const savedLabel = computed(() =>
  saved.value.savedLink(new Intl.NumberFormat(localeForLanguage()).format(savedCount.value)),
)

/** Nominatim's first parts can stop before the town, which tells the results apart. */
function label(address: GeocodedAddress): string {
  const short = shortAddress(address.displayName)
  return address.town && !short.includes(address.town) ? `${short} · ${address.town}` : short
}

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
      label: 'جستجوی نشانی',
      placeholder: 'مثلاً Kauppapuistikko 10, Vaasa',
      button: 'جستجو',
      notFound: 'نشانی‌ای با این عبارت پیدا نشد.',
      outside: 'این نشانی در شهری که نوشتید نیست.',
      addTown: 'اگر نشانی شما این‌جا نیست، نام شهر را بعد از آن بنویسید.',
      unavailable: 'جستجوی نشانی موقتاً در دسترس نیست.',
      source: 'جستجوی نشانی با OpenStreetMap Nominatim / Photon',
    }
  }
  if (language.value === 'fi') {
    return {
      label: 'Hae osoitetta',
      placeholder: 'esim. Kauppapuistikko 10, Vaasa',
      button: 'Hae',
      notFound: 'Osoitetta ei löytynyt tällä haulla.',
      outside: 'Osoite ei sijaitse kirjoittamassasi kunnassa.',
      addTown: 'Jos osoitteesi puuttuu, lisää kunnan nimi sen perään.',
      unavailable: 'Osoitehaku ei ole juuri nyt käytettävissä.',
      source: 'Osoitehaku: OpenStreetMap Nominatim / Photon',
    }
  }
  return {
    label: 'Search address',
    placeholder: 'e.g. Kauppapuistikko 10, Vaasa',
    button: 'Search',
    searching: 'Searching…',
    notFound: 'No address was found for that search.',
    outside: 'This address is not in the town you wrote.',
    addTown: 'If yours is missing, add the town after the address.',
    unavailable: 'Address search is temporarily unavailable.',
    source: 'Address search: OpenStreetMap Nominatim / Photon',
  }
})

// Coming back with the browser's Back button must not find the loader still turning.
function reset(event: PageTransitionEvent): void {
  if (event.persisted) {
    searching.value = false
    status.value = ''
  }
}
onMounted(() => window.addEventListener('pageshow', reset))
onMounted(() => {
  if (!given) return
  input.value?.focus()
  // The cursor waits where the house number goes: after the street, before the town.
  const comma = given.indexOf(',')
  if (comma > 0) input.value?.setSelectionRange(comma, comma)
})
onBeforeUnmount(() => window.removeEventListener('pageshow', reset))

async function submitSearch(): Promise<void> {
  const normalized = query.value.trim()
  if (!normalized || searching.value) return

  searching.value = true
  status.value = ''
  places.value = []

  try {
    const result = await lookupAddress(normalized, language.value, lastTown())
    if (result.kind === 'found') {
      rememberTown(result.address.municipality)
      // The loader stays until the next page has arrived.
      window.location.assign(addressHref(result.address))
      return
    } else if (result.kind === 'suggestions') {
      places.value = result.places
      status.value = `${saved.value.didYouMean} ${messages.value.addTown}`
    } else {
      status.value = messages.value[result.kind]
    }
  } catch {
    status.value = messages.value.unavailable
  }
  searching.value = false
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
          ref="input"
          v-model="query"
          type="search"
          autocomplete="street-address"
          :placeholder="messages.placeholder"
        >
        <button type="submit" :disabled="searching || !query.trim()">
          {{ messages.button }}
        </button>
      </div>
    </form>

    <PlaceLoader v-if="searching" kind="search" />
    <div v-if="status" class="address-search__result" role="status">
      <span>{{ status }}</span>
      <ul v-if="places.length" class="address-search__suggestions">
        <li v-for="place in places" :key="`${place.lat},${place.lon}`">
          <a :href="addressHref(place)" dir="auto">{{ label(place) }}</a>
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
