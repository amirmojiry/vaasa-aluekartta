<script setup lang="ts">
export interface RankRow {
  key: string
  place: string
  label: string
  value: string
  amount: number
  href?: string
}

defineProps<{ title: string; rows: RankRow[]; largest: number; color?: string }>()
</script>

<template>
  <div>
    <h3>{{ title }}</h3>
    <ol class="share-bars">
      <li v-for="row in rows" :key="row.key">
        <span class="share-bars__label">
          <span>
            <small>{{ row.place }}.</small>
            <component :is="row.href ? 'a' : 'span'" :href="row.href">
              <bdi>{{ row.label }}</bdi>
            </component>
          </span>
          <strong>{{ row.value }}</strong>
        </span>
        <span class="share-bars__track" aria-hidden="true">
          <span
            :style="{
              width: `${(Math.abs(row.amount) / (largest || 1)) * 100}%`,
              background: color,
            }"
          />
        </span>
      </li>
    </ol>
  </div>
</template>
