<script setup lang="ts">
import { useI18n } from '@/i18n'

const { t } = useI18n()
const version = import.meta.env.APP_VERSION
const logoCreditsUrl =
  'https://github.com/amirmojiry/vaasa-aluekartta/blob/main/public/logos/manifest.json'
const releaseUrl = `https://github.com/amirmojiry/vaasa-aluekartta/releases/tag/v${version}`
</script>

<template>
  <footer class="site-footer">
    <span>{{ t('designedBy') }}</span>
    <a :href="releaseUrl" target="_blank" rel="noreferrer">
      {{ t('siteVersion') }} <bdi>{{ version }}</bdi>
    </a>
    <a :href="logoCreditsUrl" target="_blank" rel="noreferrer">{{ t('logoCredits') }}</a>
  </footer>
</template>
