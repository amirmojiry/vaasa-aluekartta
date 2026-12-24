<script setup lang="ts">
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import { useI18n, type MessageKey } from '@/i18n'

export type SiteSection = 'home' | 'map' | 'statistics' | 'elections' | 'saved'

defineProps<{ current?: SiteSection }>()
const { buildUrl, t } = useI18n()

const LINKS: Array<{ id: SiteSection; label: MessageKey }> = [
  { id: 'home', label: 'navHome' },
  { id: 'map', label: 'navMap' },
  { id: 'statistics', label: 'navStatistics' },
  { id: 'elections', label: 'navElections' },
  { id: 'saved', label: 'navSaved' },
]
</script>

<template>
  <header class="site-header">
    <div class="site-header__inner">
      <a class="brand" :href="buildUrl()" :aria-label="t('homeAria')">
        <span class="brand__mark" aria-hidden="true">VA</span>
        <span>{{ t('appName') }}</span>
      </a>
      <LanguageSwitcher />
      <nav class="site-menu" :aria-label="t('primaryNavigation')">
        <a
          v-for="link in LINKS"
          :key="link.id"
          :href="buildUrl({ view: link.id === 'home' ? null : link.id })"
          :aria-current="current === link.id ? 'page' : undefined"
        >
          {{ t(link.label) }}
        </a>
      </nav>
    </div>
  </header>
</template>
