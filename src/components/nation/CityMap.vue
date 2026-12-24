<script setup lang="ts">
/** A municipality's postal code areas coloured by one figure, with places on top. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L, { type LayerGroup, type Map as LeafletMap, type Polygon } from 'leaflet'

import { ADDRESS_MESSAGES, type InsightMetric } from '@/addressI18n'
import { TILE_LAYER } from '@/config/map'
import { POI_CATEGORIES, type PoiCategory, type PoiFeature } from '@/domain/pois'
import type { PostalCodeArea } from '@/domain/postal'
import { useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import { poiText, type PoiMessageKey } from '@/poiI18n'
import { poiCategoryDefinition } from '@/config/pois'
import { useAddressFormat } from '@/services/addressFormat'
import { fetchMunicipalityData } from '@/services/finlandData'
import { fetchMunicipalityPoiFeatureCollection, localizedPoiName } from '@/services/poiData'
import { postalMetricValue } from '@/services/postalData'
import { postalRingsForLeaflet } from '@/services/postalGeometry'

const props = defineProps<{ city: string; name: string }>()
const { language } = useI18n()
const { metric: format } = useAddressFormat()
const text = computed(() => NATION_MESSAGES[language.value])
const names = computed(() => ADDRESS_MESSAGES[language.value].metrics)

const METRICS = [
  'population',
  'income',
  'students',
  'unemployed',
  'employed',
  'mean_age',
  'children_share',
  'seniors_share',
  'rented_share',
  'flat_share',
  'dwelling_size',
] as const satisfies readonly InsightMetric[]
type Metric = (typeof METRICS)[number]

const chosen = ref<Metric>('population')
const category = ref<PoiCategory | ''>('')
const selected = ref('')
const areas = ref<PostalCodeArea[]>([])
const places = ref<PoiFeature[]>([])
const failed = ref(false)
const element = ref<HTMLElement | null>(null)
let map: LeafletMap | null = null
let markers: LayerGroup | null = null
const shapes = new Map<string, Polygon>()

function valueOf(area: PostalCodeArea, metric: Metric): number | null {
  switch (metric) {
    case 'population':
    case 'income':
    case 'students':
    case 'unemployed':
    case 'employed':
      return postalMetricValue(area, metric)
    default:
      return area.living[metric]
  }
}

const rows = computed(() =>
  areas.value
    .map((area) => ({ area, value: valueOf(area, chosen.value) }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1)),
)
const largest = computed(() => Math.max(1, ...rows.value.map((row) => row.value ?? 0)))
const smallest = computed(() =>
  Math.min(largest.value, ...rows.value.flatMap((row) => row.value ?? [])),
)
const title = (area: PostalCodeArea) => `${area.code} · ${area.nameFi}`
const show = (value: number | null) =>
  value === null ? ADDRESS_MESSAGES[language.value].notPublished : format(chosen.value, value)

function paint(): void {
  for (const { area, value } of rows.value) {
    const span = largest.value - smallest.value || 1
    const strength = value === null ? 0 : 0.15 + 0.65 * ((value - smallest.value) / span)
    const shape = shapes.get(area.code)
    shape?.setStyle({
      color: area.code === selected.value ? '#de6d45' : '#0b3d3a',
      weight: area.code === selected.value ? 3 : 1,
      fillColor: '#0b6b5f',
      fillOpacity: strength,
    })
    const label = document.createElement('div')
    label.dir = 'auto'
    label.textContent = `${title(area)}: ${show(value)}`
    shape?.bindPopup(label)
  }
}

function select(code: string): void {
  selected.value = code
  paint()
  const shape = shapes.get(code)
  if (shape && map) {
    map.fitBounds(shape.getBounds(), { maxZoom: 13 })
    shape.openPopup()
  }
}

async function drawPlaces(): Promise<void> {
  markers?.clearLayers()
  const wanted = category.value
  if (!wanted) return
  if (!places.value.length) {
    places.value = (await fetchMunicipalityPoiFeatureCollection(props.city)).features
  }
  // Another choice may have been made while the places loaded.
  if (category.value !== wanted) return
  markers?.clearLayers()
  const color = poiCategoryDefinition(category.value).color
  for (const feature of places.value) {
    if (feature.properties.category !== category.value) continue
    const [lon, lat] = feature.geometry.coordinates
    const label = document.createElement('div')
    label.dir = 'auto'
    label.textContent = localizedPoiName(feature, language.value)
    L.circleMarker([lat, lon], { radius: 5, color, fillOpacity: 0.9 })
      .bindPopup(label)
      .addTo(markers!)
  }
}

watch(chosen, paint)
watch(category, () => void drawPlaces().catch(() => (failed.value = true)))

onMounted(async () => {
  try {
    areas.value = (await fetchMunicipalityData(props.city)).postal.areas
    if (!element.value) return
    map = L.map(element.value)
    L.tileLayer(TILE_LAYER.url, TILE_LAYER.options).addTo(map)
    const all = L.featureGroup()
    for (const area of areas.value) {
      const shape = L.polygon(postalRingsForLeaflet(area))
      shape.on('click', () => {
        selected.value = area.code
        paint()
      })
      shapes.set(area.code, shape)
      all.addLayer(shape)
    }
    all.addTo(map)
    markers = L.layerGroup().addTo(map)
    map.fitBounds(all.getBounds())
    paint()
  } catch {
    failed.value = true
  }
})
onBeforeUnmount(() => {
  map?.remove()
  map = null
})
</script>

<template>
  <div class="nation-block">
    <h1>{{ text.mapTitle(name) }}</h1>
    <p v-if="failed" class="address-card" role="alert">{{ text.failed }}</p>
    <div class="nation-controls">
      <label>
        {{ text.mapMetric }}
        <select v-model="chosen">
          <option v-for="item in METRICS" :key="item" :value="item">{{ names[item] }}</option>
        </select>
      </label>
      <label>
        {{ text.mapPlaces }}
        <select v-model="category">
          <option value="">{{ text.none }}</option>
          <option v-for="item in POI_CATEGORIES" :key="item" :value="item">
            {{ poiText(language, item as PoiMessageKey) }}
          </option>
        </select>
      </label>
    </div>
    <div
      ref="element"
      class="map-canvas address-map"
      role="region"
      :aria-label="text.mapTitle(name)"
    />
    <p class="address-card__note">{{ text.mapNote }} Paavo · Statistics Finland</p>
    <div class="address-card scroll-list" tabindex="0">
      <ol class="share-bars">
        <li v-for="row in rows" :key="row.area.code">
          <span class="share-bars__label">
            <button type="button" class="link-button" @click="select(row.area.code)">
              <bdi>{{ title(row.area) }}</bdi>
            </button>
            <strong>{{ show(row.value) }}</strong>
          </span>
          <span class="share-bars__track" aria-hidden="true">
            <span :style="{ width: `${((row.value ?? 0) / largest) * 100}%` }" />
          </span>
        </li>
      </ol>
    </div>
  </div>
</template>
