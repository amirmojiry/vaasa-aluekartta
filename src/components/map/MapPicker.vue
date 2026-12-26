<script setup lang="ts">
/** A map to point at a place: whatever is under the pin in the middle is searched. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import L, { type Map } from 'leaflet'
import { MapPin } from '@lucide/vue'

import { TILE_LAYER } from '@/config/map'
import type { Point } from '@/services/coordinates'

const props = defineProps<{ searchLabel: string; zoomHint: string; mapLabel: string }>()
const emit = defineEmits<{ pick: [point: Point] }>()

const FINLAND: [number, number] = [64.5, 26]
/** Further out than this a finger cannot mean a single building. */
const PRECISE_ZOOM = 14
const STORAGE_KEY = 'vaasa-aluekartta:map-view'

const element = ref<HTMLElement | null>(null)
const zoom = ref(5)
const precise = computed(() => zoom.value >= PRECISE_ZOOM)
let map: Map | null = null
let observer: ResizeObserver | null = null

function lastView(): { lat: number; lon: number; zoom: number } | null {
  try {
    const view = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null')
    return view && [view.lat, view.lon, view.zoom].every(Number.isFinite) ? view : null
  } catch {
    return null
  }
}

function search(): void {
  if (!map || !precise.value) return
  const { lat, lng } = map.getCenter()
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lat, lon: lng, zoom: map.getZoom() }))
  } catch {
    // The map then starts from the whole country next time.
  }
  emit('pick', { lat, lon: lng })
}

onMounted(() => {
  if (!element.value) return
  const view = lastView()
  map = L.map(element.value).setView(
    view ? [view.lat, view.lon] : FINLAND,
    view?.zoom ?? zoom.value,
  )
  zoom.value = map.getZoom()
  L.tileLayer(TILE_LAYER.url, TILE_LAYER.options).addTo(map)
  map.on('zoomend', () => (zoom.value = map!.getZoom()))
  map.on('click', (event) =>
    map!.setView(event.latlng, Math.max(map!.getZoom() + (precise.value ? 0 : 3), 5)),
  )
  // The dialog opens after this box is made, so it has no size to measure yet.
  observer = new ResizeObserver(() => map?.invalidateSize())
  observer.observe(element.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  map?.remove()
  map = null
})
</script>

<template>
  <div class="map-picker">
    <div class="map-picker__frame">
      <div ref="element" class="map-picker__map" role="region" :aria-label="props.mapLabel" />
      <MapPin class="map-picker__pin" aria-hidden="true" />
    </div>
    <p v-if="!precise">{{ zoomHint }}</p>
    <button type="button" :disabled="!precise" @click="search">{{ searchLabel }}</button>
  </div>
</template>
