<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { LocateFixed, Map as MapIcon } from '@lucide/vue'

import MapPicker from '@/components/map/MapPicker.vue'
import AppModal from '@/components/ui/AppModal.vue'
import PlaceLoader from '@/components/ui/PlaceLoader.vue'
import { COORDINATE_TEXT } from '@/coordinateI18n'
import type { GeocodedAddress } from '@/domain/addressSearch'
import { localeForLanguage, useI18n } from '@/i18n'
import { SAVED_MESSAGES } from '@/savedI18n'
import { shortAddress } from '@/services/addressFormat'
import { lookupAddress } from '@/services/addressSuggestions'
import { parsePosition, positionAt, type Point, type Position } from '@/services/coordinates'
import { streetAndNumber } from '@/services/buildingInfo'
import {
  fetchNearbyAddresses,
  findRegisteredAddress,
  SEARCH_RADIUS,
  type NearbyAddress,
} from '@/services/nearbyAddresses'
import { savedCount } from '@/services/savedAddresses'

const { buildUrl, language } = useI18n()
/** A link from an address page brings the street along, to have its number added. */
const given = new URLSearchParams(window.location.search).get('q') ?? ''
const query = ref(given)
/** A link may ask for the search to be run at once, as from a company's address. */
const runGiven = Boolean(given) && new URLSearchParams(window.location.search).has('go')
/** Such a search leaves no step in the history, so Back returns to where the link was. */
let leave = (url: string) => window.location.assign(url)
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

const near = ref<NearbyAddress[]>([])
/** The point itself, offered when no address could be listed for it. */
const bare = ref<Point | null>(null)
const coordinate = computed(() => COORDINATE_TEXT[language.value])
const whole = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value)).format(Math.round(value))

const pointLabel = (point: Point) => `${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}`
const nearHref = (item: { lat: number; lon: number; label: string }) =>
  buildUrl({
    view: 'address',
    addressLat: item.lat,
    addressLon: item.lon,
    addressLabel: item.label,
  })

/** Returns true when the next page is on its way. */
async function searchPosition(position: Position): Promise<boolean> {
  if (position.kind !== 'point') {
    status.value = coordinate.value[position.kind]
    return false
  }
  const { point } = position
  const found = await fetchNearbyAddresses(point).catch(() => null)
  if (found?.length === 1) {
    leave(nearHref(found[0]!))
    return true
  }
  if (found?.length) {
    near.value = found
    status.value = coordinate.value.choose(whole(SEARCH_RADIUS))
  } else {
    bare.value = point
    status.value = found ? coordinate.value.none(whole(SEARCH_RADIUS)) : coordinate.value.failed
  }
  return false
}

const picking = ref(false)

function clearResults(): void {
  status.value = ''
  places.value = []
  near.value = []
  bare.value = null
}

/** A point from the device or from the map is searched like typed coordinates. */
async function searchPoint(position: Position): Promise<void> {
  clearResults()
  searching.value = true
  if (!(await searchPosition(position))) searching.value = false
}

function searchHere(point: Point): void {
  picking.value = false
  void searchPoint(positionAt(point.lat, point.lon))
}

/** The browser asks the reader before it says where they are. */
function searchNearMe(): void {
  if (searching.value) return
  clearResults()
  if (!navigator.geolocation) {
    status.value = coordinate.value.noLocation
    return
  }
  searching.value = true
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => void searchPoint(positionAt(coords.latitude, coords.longitude)),
    (error) => {
      searching.value = false
      status.value =
        error.code === error.PERMISSION_DENIED
          ? coordinate.value.locationDenied
          : coordinate.value.noLocation
    },
    { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
  )
}

/** A numbered address of a known town is asked of the register before the map search. */
async function searchGiven(): Promise<void> {
  const parsed = streetAndNumber(given)
  const town = new URLSearchParams(window.location.search).get('town')
  if (parsed && town) {
    searching.value = true
    const found = await findRegisteredAddress(parsed.street, parsed.number, town).catch(() => null)
    if (found) return leave(nearHref(found))
    searching.value = false
  }
  await submitSearch()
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
  if (runGiven) {
    leave = (url) => window.location.replace(url)
    void searchGiven()
    return
  }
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
  clearResults()

  const position = parsePosition(normalized)
  if (position) {
    if (!(await searchPosition(position))) searching.value = false
    return
  }

  try {
    const result = await lookupAddress(normalized, language.value, lastTown())
    if (result.kind === 'found') {
      rememberTown(result.address.municipality)
      // The loader stays until the next page has arrived.
      leave(addressHref(result.address))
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
          :dir="query ? 'auto' : undefined"
          type="search"
          autocomplete="street-address"
          :placeholder="messages.placeholder"
        >
        <button type="submit" :disabled="searching || !query.trim()">
          {{ messages.button }}
        </button>
      </div>
    </form>

    <div class="address-search__ways">
      <button type="button" :disabled="searching" @click="searchNearMe">
        <LocateFixed class="ui-icon" aria-hidden="true" />{{ coordinate.myLocation }}
      </button>
      <button type="button" :disabled="searching" @click="picking = true">
        <MapIcon class="ui-icon" aria-hidden="true" />{{ coordinate.onMap }}
      </button>
    </div>

    <AppModal
      v-if="picking"
      :title="coordinate.onMap"
      :close-label="coordinate.close"
      @close="picking = false"
    >
      <MapPicker
        :search-label="coordinate.searchHere"
        :zoom-hint="coordinate.zoomIn"
        :map-label="coordinate.onMap"
        @pick="searchHere"
      />
    </AppModal>

    <PlaceLoader v-if="searching" kind="search" />
    <div v-if="status" class="address-search__result" role="status">
      <span>{{ status }}</span>
      <ul v-if="places.length" class="address-search__suggestions">
        <li v-for="place in places" :key="`${place.lat},${place.lon}`">
          <a :href="addressHref(place)" dir="auto">{{ label(place) }}</a>
        </li>
      </ul>
      <ul v-if="near.length" class="address-search__suggestions">
        <li v-for="item in near" :key="item.label">
          <a :href="nearHref(item)" dir="auto">{{ item.label }}</a>
          <small>{{ coordinate.metres(whole(item.metres)) }}</small>
        </li>
      </ul>
      <a v-if="bare" :href="nearHref({ ...bare, label: pointLabel(bare) })">
        {{ coordinate.showPoint }}
      </a>
    </div>

    <p class="address-search__hint">{{ coordinate.hint }}</p>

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
