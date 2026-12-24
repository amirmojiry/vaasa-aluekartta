<script setup lang="ts">
/** Parties as bars with logos, linking to the party's page for the same municipality. */
import PartyLogo from '@/components/ui/PartyLogo.vue'
import { localeForLanguage, useI18n } from '@/i18n'
import { NATION_MESSAGES } from '@/nationI18n'
import type { PartyShare } from '@/services/nationData'
import { partyColor } from '@/services/electionStatistics'
import { usePartyNames } from '@/services/partyNames'

defineProps<{ parties: PartyShare[]; city: string | null; country?: PartyShare[] }>()
const { language } = useI18n()
const { name, page } = usePartyNames()
const percent = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value), {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(value / 100)
</script>

<template>
  <ol class="share-bars">
    <li v-for="party in parties" :key="party.code">
      <span class="share-bars__label">
        <a :href="page(party.code, city)">
          <PartyLogo :code="party.code" />{{ name(party.code) }}
        </a>
        <strong>{{ percent(party.percent) }}</strong>
      </span>
      <small v-if="country?.some((item) => item.code === party.code)">
        {{ NATION_MESSAGES[language].countryShare }}:
        {{ percent(country.find((item) => item.code === party.code)!.percent) }}
      </small>
      <span class="share-bars__track" aria-hidden="true">
        <span :style="{ width: `${party.percent}%`, background: partyColor(party.code) }" />
      </span>
    </li>
  </ol>
</template>
