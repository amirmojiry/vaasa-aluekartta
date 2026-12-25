<script setup lang="ts">
/** Coloured areas on a map of the whole country, drawn on a canvas for thousands of them. */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L, { type LayerGroup, type Map as LeafletMap, type Polygon } from 'leaflet'

import { TILE_LAYER } from '@/config/map'
import type { MapOutline } from '@/services/nationData'

export interface MapArea {
  outline: MapOutline
  /** 0–1; null where there is no figure. */
  strength: number | null
  color: string
  label: string
  link?: { href: string; text: string }
}

/** A place with a figure but no boundary. */
export interface MapPoint {
  code: string
  at: [number, number]
  strength: number
  color: string
  label: string
}

const props = defineProps<{
  areas: MapArea[]
  label: string
  points?: MapPoint[]
  /** Zoom to the areas instead of showing the whole country. */
  fit?: boolean
}>()
const element = ref<HTMLElement | null>(null)
let map: LeafletMap | null = null
const shapes = new Map<string, Polygon>()
let dots: LayerGroup | null = null
let fitted = false

function popup(area: { label: string; link?: MapArea['link'] }): HTMLElement {
  const box = document.createElement('div')
  box.dir = 'auto'
  const text = box.appendChild(document.createElement('p'))
  text.textContent = area.label
  if (area.link) {
    const link = box.appendChild(document.createElement('a'))
    link.href = area.link.href
    link.textContent = area.link.text
  }
  return box
}

function paint(): void {
  if (!map) return
  const wanted = new Set(props.areas.map((area) => area.outline.code))
  for (const [code, shape] of shapes) {
    if (wanted.has(code)) continue
    shape.remove()
    shapes.delete(code)
  }
  for (const area of props.areas) {
    let shape = shapes.get(area.outline.code)
    if (!shape) {
      shape = L.polygon(
        area.outline.rings.map((ring) => ring.map(([lon, lat]) => [lat, lon] as [number, number])),
        { weight: 0.5, color: '#0b3d3a' },
      ).addTo(map)
      shapes.set(area.outline.code, shape)
    }
    shape.setStyle({
      fillColor: area.color,
      fillOpacity: area.strength === null ? 0 : 0.12 + 0.75 * area.strength,
    })
    shape.bindPopup(popup(area))
  }
  if (props.fit && !fitted && shapes.size) {
    const bounds = [...shapes.values()].map((shape) => shape.getBounds())
    map.fitBounds(bounds.reduce((all, next) => all.extend(next), L.latLngBounds([])))
    fitted = true
  }
  dots?.remove()
  dots = L.layerGroup(
    (props.points ?? []).map((point) =>
      L.circleMarker(point.at, {
        radius: 7,
        weight: 1,
        color: point.color,
        fillColor: point.color,
        fillOpacity: 0.15 + 0.8 * point.strength,
      }).bindPopup(popup(point)),
    ),
  ).addTo(map)
}

watch(() => [props.areas, props.points], paint)
onMounted(() => {
  if (!element.value) return
  map = L.map(element.value, { preferCanvas: true }).fitBounds([
    [59.8, 20.5],
    [70.1, 31.6],
  ])
  L.tileLayer(TILE_LAYER.url, TILE_LAYER.options).addTo(map)
  paint()
})
onBeforeUnmount(() => {
  map?.remove()
  map = null
  shapes.clear()
  dots = null
  fitted = false
})
</script>

<template>
  <div ref="element" class="map-canvas country-map" role="region" :aria-label="label" />
</template>
