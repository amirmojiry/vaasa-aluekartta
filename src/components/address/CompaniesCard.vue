<script setup lang="ts">
/** What has lately been started in the postal code. */
import { computed, shallowRef, watch } from 'vue'

import { COMPANY_TEXT } from '@/companyI18n'
import CardHeading from '@/components/ui/CardHeading.vue'
import { SECTION_ICONS } from '@/config/icons'
import { localeForLanguage, useI18n } from '@/i18n'
import { folded } from '@/services/collapsedSections'
import {
  COMPANY_SOURCE,
  companyPage,
  fetchNewCompanies,
  sameNumber,
  type Company,
} from '@/services/newCompanies'

const SHOWN = 10
/** A chosen field is listed in longer steps than the newest. */
const FIELD_STEP = 20

const props = defineProps<{
  postalCode: string
  /** The town's Finnish name, which the address search knows it by, and its code. */
  town: string
  townCode: string
  address: { street: string; number: number } | null
}>()
const { language, buildUrl } = useI18n()
const searchHref = (item: Company) =>
  buildUrl({
    q: `${`${item.street} ${item.number}`.trim()}, ${props.town}`,
    town: props.townCode,
    go: '1',
  })
const text = computed(() => COMPANY_TEXT[language.value])
const result = shallowRef<{ companies: Company[]; partial: boolean } | null>(null)
const failed = shallowRef(false)
const chosen = shallowRef<Company['group'] | null>(null)
const limit = shallowRef(FIELD_STEP)

function choose(group: Company['group']): void {
  chosen.value = chosen.value === group ? null : group
  limit.value = FIELD_STEP
}

const number = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value)).format(value)
const day = (value: string) =>
  value
    ? new Intl.DateTimeFormat(localeForLanguage(language.value), {
        dateStyle: 'medium',
        timeZone: 'UTC',
        calendar: 'gregory',
      }).format(new Date(value))
    : ''
/** The register has no Persian words, so Persian pages name the broader group. */
const field = (company: Company) =>
  (language.value !== 'fa' && company.line[language.value]) || text.value.groups[company.group]

const here = computed(() => {
  const at = props.address
  return at
    ? (result.value?.companies.filter((item) => sameNumber(item, at.street, at.number)) ?? [])
    : []
})
const latest = computed(
  () => result.value?.companies.filter((item) => !here.value.includes(item)).slice(0, SHOWN) ?? [],
)
const inField = computed(
  () => result.value?.companies.filter((item) => item.group === chosen.value) ?? [],
)
const lists = computed(() =>
  (chosen.value
    ? [{ title: text.value.groups[chosen.value], items: inField.value.slice(0, limit.value) }]
    : [
        { title: text.value.here, items: here.value },
        { title: text.value.latest, items: latest.value },
      ]
  ).filter((list) => list.items.length),
)
const common = computed(() => {
  const counts = new Map<Company['group'], number>()
  for (const item of result.value?.companies ?? [])
    if (item.group !== 'unknown') counts.set(item.group, (counts.get(item.group) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5)
})

// A folded box asks for nothing until it is opened.
let asked = false
watch(
  () => folded.value.includes('companies'),
  async (hidden) => {
    if (hidden || asked) return
    asked = true
    const since = new Date()
    since.setFullYear(since.getFullYear() - 1)
    try {
      result.value = await fetchNewCompanies(props.postalCode, since.toISOString().slice(0, 10))
    } catch {
      failed.value = true
    }
  },
  { immediate: true },
)
</script>

<template>
  <section id="companies" class="address-card">
    <CardHeading fold-id="companies">
      <template #title>
        <component :is="SECTION_ICONS.companies" class="ui-icon" />{{ text.title }}
      </template>
      <p class="address-card__note">
        {{ text.note(postalCode) }}
        <a :href="COMPANY_SOURCE" target="_blank" rel="noreferrer">PRH · YTJ (CC BY 4.0)</a>
      </p>
    </CardHeading>
    <p v-if="failed" role="alert">{{ text.failed }}</p>
    <p v-else-if="!result" role="status">{{ text.loading }}</p>
    <p v-else-if="!result.companies.length">{{ text.none }}</p>
    <template v-else>
      <p>
        {{ (result.partial ? text.partial : text.total)(number(result.companies.length)) }}
      </p>
      <h3 v-if="common.length">{{ text.common }}</h3>
      <ul class="company-fields">
        <li v-for="[group, count] in common" :key="group">
          <button type="button" :aria-pressed="chosen === group" @click="choose(group)">
            {{ text.groups[group] }} <strong>{{ number(count) }}</strong>
          </button>
        </li>
      </ul>
      <template v-for="list in lists" :key="list.title">
        <h3>{{ list.title }}</h3>
        <ul class="company-list">
          <li v-for="item in list.items" :key="item.id">
            <a :href="companyPage(item.id)" target="_blank" rel="noreferrer" dir="auto">
              {{ item.name }}
            </a>
            <span>{{ field(item) }}</span>
            <small>
              <a v-if="item.street" :href="searchHref(item)">
                <bdi>{{ item.street }} {{ item.number }}</bdi>
              </a>
              <span>{{ day(item.registered) }}</span>
              <a v-if="item.website" :href="item.website" target="_blank" rel="noreferrer nofollow">
                {{ text.website }}
              </a>
            </small>
          </li>
        </ul>
      </template>
      <button
        v-if="chosen && inField.length > limit"
        type="button"
        class="building-summary__more"
        @click="limit += FIELD_STEP"
      >
        {{ text.more(number(inField.length - limit)) }}
      </button>
    </template>
  </section>
</template>
