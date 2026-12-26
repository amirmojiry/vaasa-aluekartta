<script setup lang="ts">
/** A municipality's areas coloured by one figure, with places on top. */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import L, {
  type CircleMarker,
  type LayerGroup,
  type Map as LeafletMap,
  type Polygon,
} from 'leaflet'

import { ADDRESS_MESSAGES, type InsightMetric } from '@/addressI18n'
import CityPlaces from '@/components/nation/CityPlaces.vue'
import { TILE_LAYER } from '@/config/map'
import { VAASA } from '@/config/municipalities'
import { poiCategoryDefinition } from '@/config/pois'
import type { PoiCategory, PoiFeature } from '@/domain/pois'
import { useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { useAddressFormat } from '@/services/addressFormat'
import {
  DIVISIONS,
  divisionMetrics,
  divisionYear,
  fetchMapAreas,
  type Division,
  type MapArea,
} from '@/services/mapAreas'
import { fetchMunicipalityPoiFeatureCollection, localizedPoiName } from '@/services/poiData'
import { poiPopup } from '@/services/poiMap'

const props = defineProps<{ city: string; name: string }>()
const { language, buildUrl } = useI18n()
const { metric: format } = useAddressFormat()
const text = computed(() => NATION_MESSAGES[language.value])
const names = computed(() => ADDRESS_MESSAGES[language.value].metrics)

/** Only Vaasa publishes figures for districts of its own. */
const divisions = props.city === VAASA.code ? DIVISIONS : null
const divisionFromUrl = (): Division => {
  const asked = new URLSearchParams(window.location.search).get('level')
  return divisions?.find((item) => item === asked) ?? 'postal'
}
const division = ref<Division>(divisionFromUrl())
const metrics = computed(() => divisionMetrics(division.value))
const chosen = ref<InsightMetric>('population')
const categories = shallowRef<PoiCategory[]>([])
const selected = ref('')
const areas = shallowRef<MapArea[]>([])
const places = shallowRef<PoiFeature[]>([])
const failed = ref(false)
const element = ref<HTMLElement | null>(null)
let map: LeafletMap | null = null
let outlines: LayerGroup | null = null
let markers: LayerGroup | null = null
let drawing = 0
const shapes = new Map<string, Polygon>()
const pins = new Map<string, CircleMarker>()

const metricName = (metric: InsightMetric) => {
  const year = divisionYear(division.value, metric)
  if (!year) return names.value[metric]
  const plain = new Intl.NumberFormat(language.value === 'fa' ? 'fa-IR' : language.value, {
    useGrouping: false,
  })
  return `${names.value[metric]} (${plain.format(year)})`
}
const valueOf = (area: MapArea) => area.values[chosen.value] ?? null
const rows = computed(() =>
  areas.value
    .map((area) => ({ area, value: valueOf(area) }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1)),
)
const largest = computed(() => Math.max(1, ...rows.value.map((row) => row.value ?? 0)))
const smallest = computed(() =>
  Math.min(largest.value, ...rows.value.flatMap((row) => row.value ?? [])),
)
const show = (value: number | null) =>
  value === null ? ADDRESS_MESSAGES[language.value].notPublished : format(chosen.value, value)

function popup(area: MapArea, value: number | null): HTMLElement {
  const content = document.createElement('div')
  content.className = 'poi-popup'
  const label = document.createElement('span')
  label.dir = 'auto'
  label.textContent = `${area.name(language.value)}: ${show(value)}`
  content.append(label)
  if (area.page) {
    const link = document.createElement('a')
    link.href = buildUrl(area.page)
    link.textContent = text.value.areaDetails
    content.append(link)
  }
  return content
}

function paint(): void {
  for (const { area, value } of rows.value) {
    const span = largest.value - smallest.value || 1
    const strength = value === null ? 0 : 0.15 + 0.65 * ((value - smallest.value) / span)
    const shape = shapes.get(area.id)
    shape?.setStyle({
      color: area.id === selected.value ? '#de6d45' : '#0b3d3a',
      weight: area.id === selected.value ? 3 : 1,
      fillColor: '#0b6b5f',
      fillOpacity: strength,
    })
    shape?.bindPopup(popup(area, value))
  }
}

function select(id: string): void {
  selected.value = id
  paint()
  const shape = shapes.get(id)
  if (shape && map) {
    map.fitBounds(shape.getBounds(), { maxZoom: 13 })
    shape.openPopup()
  }
}

async function drawAreas(): Promise<void> {
  const token = ++drawing
  try {
    const found = await fetchMapAreas(props.city, division.value)
    // Another division may have been chosen, or the page left, while this one loaded.
    if (token !== drawing || !map || !outlines) return
    areas.value = found
    outlines.clearLayers()
    shapes.clear()
    const all = L.featureGroup()
    for (const area of found) {
      const shape = L.polygon(area.rings)
      shape.on('click', () => {
        selected.value = area.id
        paint()
      })
      shapes.set(area.id, shape)
      all.addLayer(shape)
    }
    all.addTo(outlines)
    if (found.length) map.fitBounds(all.getBounds())
    paint()
    for (const pin of pins.values()) pin.bringToFront()
  } catch {
    if (token === drawing) failed.value = true
  }
}

function drawPlaces(): void {
  markers?.clearLayers()
  pins.clear()
  for (const place of places.value) {
    const { category, id } = place.properties
    if (!markers || !categories.value.includes(category)) continue
    const [lon, lat] = place.geometry.coordinates
    const pin = L.circleMarker([lat, lon], {
      radius: 6,
      color: '#fffdf8',
      weight: 2,
      fillColor: poiCategoryDefinition(category).color,
      fillOpacity: 0.95,
    }).addTo(markers)
    pin.bindTooltip(localizedPoiName(place, language.value), { sticky: true })
    pin.bindPopup(poiPopup(place, language.value))
    pins.set(id, pin)
  }
}

function openPlace(id: string): void {
  const pin = pins.get(id)
  if (!map || !pin) return
  map.panTo(pin.getLatLng())
  pin.openPopup()
}

function chooseDivision(next: Division): void {
  if (division.value === next) return
  const search = new URLSearchParams(window.location.search)
  search.set('level', next)
  window.history.pushState(null, '', `${window.location.pathname}?${search.toString()}`)
  division.value = next
}

const followHistory = () => (division.value = divisionFromUrl())

watch(division, () => {
  selected.value = ''
  if (!metrics.value.includes(chosen.value)) chosen.value = 'population'
  void drawAreas()
})
watch([chosen, language], paint)
watch([categories, places, language], drawPlaces)

onMounted(() => {
  window.addEventListener('popstate', followHistory)
  if (!element.value) return
  map = L.map(element.value).setView([64.5, 26], 5)
  L.tileLayer(TILE_LAYER.url, TILE_LAYER.options).addTo(map)
  outlines = L.layerGroup().addTo(map)
  markers = L.layerGroup().addTo(map)
  void drawAreas()
  fetchMunicipalityPoiFeatureCollection(props.city)
    .then((collection) => (places.value = collection.features))
    .catch(() => (failed.value = true))
})
onBeforeUnmount(() => {
  window.removeEventListener('popstate', followHistory)
  drawing += 1
  map?.remove()
  map = null
})
</script>

<template>
  <div class="nation-block">
    <h1>{{ text.mapTitle(name) }}</h1>
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <div v-if="divisions" class="nation-toggle" role="group" :aria-label="text.division">
      <button
        v-for="item in divisions"
        :key="item"
        type="button"
        :aria-pressed="division === item"
        @click="chooseDivision(item)"
      >
        {{ text.divisions[item] }}
      </button>
    </div>
    <div class="nation-controls">
      <label>
        {{ text.mapMetric }}
        <select v-model="chosen">
          <option v-for="item in metrics" :key="item" :value="item">{{ metricName(item) }}</option>
        </select>
      </label>
    </div>
    <div
      ref="element"
      class="map-canvas address-map"
      role="region"
      :aria-label="text.mapTitle(name)"
    />
    <p class="address-card__note">
      {{ text.mapNote }}
      {{ division === 'postal' ? 'Paavo · Statistics Finland' : text.districtNote }}
    </p>
    <CityPlaces
      :places="places"
      :chosen="categories"
      @choose="categories = $event"
      @open="openPlace"
    />
    <div class="address-card scroll-list" tabindex="0">
      <ol class="share-bars">
        <li v-for="row in rows" :key="row.area.id">
          <span class="share-bars__label">
            <button type="button" class="link-button" @click="select(row.area.id)">
              <bdi>{{ row.area.name(language) }}</bdi>
            </button>
            <strong>{{ show(row.value) }}</strong>
          </span>
          <a v-if="row.area.page" :href="buildUrl(row.area.page)">{{ text.areaDetails }}</a>
          <span class="share-bars__track" aria-hidden="true">
            <span :style="{ width: `${((row.value ?? 0) / largest) * 100}%` }" />
          </span>
        </li>
      </ol>
    </div>
  </div>
</template>
