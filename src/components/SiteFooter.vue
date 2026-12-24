<script setup lang="ts">
import { useI18n } from '@/i18n'

const { t } = useI18n()
const version = import.meta.env.APP_VERSION
const releaseUrl = `https://github.com/amirmojiry/vaasa-aluekartta/releases/tag/v${version}`
</script>

<template>
  <footer class="site-footer">
    <span>{{ t('designedBy') }}</span>
    <a :href="releaseUrl" target="_blank" rel="noreferrer">
      {{ t('siteVersion') }} <bdi>{{ version }}</bdi>
    </a>
  </footer>
</template>
