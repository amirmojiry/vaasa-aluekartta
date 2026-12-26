<script setup lang="ts">
/** Which kinds of place are on the map, and a list of those shown. */
import { computed } from 'vue'

import { POI_CATEGORY_GROUPS, poiCategoryDefinition } from '@/config/pois'
import { POI_CATEGORIES, type PoiCategory, type PoiFeature } from '@/domain/pois'
import { localeForLanguage, useI18n } from '@/i18n'
import { poiText } from '@/poiI18n'
import { localizedPoiName } from '@/services/poiData'

const props = defineProps<{ places: PoiFeature[]; chosen: PoiCategory[] }>()
const emit = defineEmits<{ choose: [chosen: PoiCategory[]]; open: [id: string] }>()
const { language } = useI18n()
const number = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value)).format(value)
const counts = computed(() => {
  const found = new Map<PoiCategory, number>()
  for (const place of props.places)
    found.set(place.properties.category, (found.get(place.properties.category) ?? 0) + 1)
  return found
})
const shown = computed(() =>
  props.places.filter((place) => props.chosen.includes(place.properties.category)),
)

function toggle(category: PoiCategory): void {
  emit(
    'choose',
    props.chosen.includes(category)
      ? props.chosen.filter((item) => item !== category)
      : [...props.chosen, category],
  )
}
</script>

<template>
  <details class="poi-control">
    <summary class="poi-control__summary">
      <span class="poi-control__title">
        <strong>{{ poiText(language, 'places') }}</strong>
        <small>{{ poiText(language, 'placesHint') }}</small>
      </span>
    </summary>
    <div class="poi-control__body">
      <div class="poi-control__actions">
        <button type="button" @click="emit('choose', [...POI_CATEGORIES])">
          {{ poiText(language, 'showAll') }}
        </button>
        <button type="button" @click="emit('choose', [])">
          {{ poiText(language, 'hideAll') }}
        </button>
      </div>
      <div class="poi-control__groups">
        <section v-for="group in POI_CATEGORY_GROUPS" :key="group.id" class="poi-control__group">
          <h3>{{ group.labels[language] }}</h3>
          <div class="poi-control__categories">
            <button
              v-for="category in group.categories"
              :key="category"
              type="button"
              :class="['poi-control__category', { 'is-active': chosen.includes(category) }]"
              :aria-pressed="chosen.includes(category)"
              @click="toggle(category)"
            >
              <i
                :style="{ backgroundColor: poiCategoryDefinition(category).color }"
                aria-hidden="true"
              />
              {{ poiCategoryDefinition(category).labels[language] }}
              <span>{{ number(counts.get(category) ?? 0) }}</span>
            </button>
          </div>
        </section>
      </div>
      <div class="poi-control__footer">
        <span class="poi-control__status" role="status">
          {{ poiText(language, 'placesShown') }}: {{ number(shown.length) }}/{{
            number(places.length)
          }}
        </span>
        <a
          class="poi-control__source"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          {{ poiText(language, 'source') }}
        </a>
      </div>
    </div>
  </details>

  <details v-if="shown.length" class="poi-list">
    <summary>{{ poiText(language, 'placeList') }} · {{ number(shown.length) }}</summary>
    <ul>
      <li v-for="place in shown" :key="place.properties.id">
        <button
          type="button"
          :aria-label="`${poiText(language, 'openOnMap')}: ${localizedPoiName(place, language)}`"
          @click="emit('open', place.properties.id)"
        >
          <strong>{{ localizedPoiName(place, language) }}</strong>
          <span class="poi-list__category">
            <i
              :style="{ backgroundColor: poiCategoryDefinition(place.properties.category).color }"
              aria-hidden="true"
            />
            {{ poiCategoryDefinition(place.properties.category).labels[language] }}
          </span>
        </button>
      </li>
    </ul>
  </details>
</template>
