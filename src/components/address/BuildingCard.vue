<script setup lang="ts">
/** What kind of building stands at the address and how it is heated. */
import { computed, onMounted, shallowRef } from 'vue'

import CardHeading from '@/components/ui/CardHeading.vue'
import { localeForLanguage, useI18n, type AppLanguage } from '@/i18n'
import {
  BUILDING_SOURCE,
  fetchBuildings,
  streetAndNumber,
  type Building,
} from '@/services/buildingInfo'

const props = defineProps<{ label: string; municipality: string }>()
const { language } = useI18n()

interface Messages {
  title: string
  purpose: string
  source: string
  method: string
  completed: string
  storeys: string
  dwellings: string
  unknown: string
  several: string
  needNumber: string
  notFound: string
  failed: string
  loading: string
  note: string
  purposes: Record<string, string>
  sources: Record<string, string>
  methods: Record<string, string>
}

const MESSAGES: Record<AppLanguage, Messages> = {
  en: {
    title: 'Building and heating',
    purpose: 'Type of building',
    source: 'Heating energy',
    method: 'Heating system',
    completed: 'Completed',
    storeys: 'Storeys',
    dwellings: 'Dwellings',
    unknown: 'Not recorded',
    several: 'Several buildings share this house number.',
    needNumber: 'Search with the house number to see the building.',
    notFound: 'The register has no building for this house number.',
    failed: 'The building register could not be reached.',
    loading: 'Looking up the building…',
    note: 'Asked from the Ryhti register of the Finnish Environment Institute, which receives the address for this.',
    purposes: {
      '01': 'Holiday home',
      '02': 'Office, industrial or other',
      '03': 'Outbuilding',
      '04': 'Sauna',
      '05': 'Small house (detached or terraced)',
      '06': 'Block of flats',
      '07': 'Public building',
    },
    sources: {
      '01': 'District heating',
      '02': 'Light fuel oil',
      '03': 'Heavy fuel oil',
      '04': 'Electricity',
      '05': 'Gas',
      '06': 'Coal',
      '07': 'Wood',
      '08': 'Peat',
      '09': 'Ground heat or similar',
      '1101': 'Heat pump',
      '99': 'Other',
    },
    methods: {
      '01': 'Water-borne central heating',
      '02': 'Warm-air central heating',
      '03': 'Electric heating',
      '04': 'Stoves or fireplaces',
      '07': 'No fixed heating',
    },
  },
  fi: {
    title: 'Rakennus ja lämmitys',
    purpose: 'Käyttötarkoitus',
    source: 'Lämmityksen energianlähde',
    method: 'Lämmitystapa',
    completed: 'Valmistunut',
    storeys: 'Kerroksia',
    dwellings: 'Asuntoja',
    unknown: 'Ei merkitty',
    several: 'Samalla numerolla on useita rakennuksia.',
    needNumber: 'Hae talon numerolla, niin näet rakennuksen.',
    notFound: 'Rekisterissä ei ole rakennusta tällä numerolla.',
    failed: 'Rakennusrekisteriin ei saatu yhteyttä.',
    loading: 'Haetaan rakennusta…',
    note: 'Haettu Suomen ympäristökeskuksen Ryhti-järjestelmästä, joka saa tätä varten osoitteen.',
    purposes: {
      '01': 'Vapaa-ajan asuinrakennus',
      '02': 'Toimisto-, tuotanto- tai muu rakennus',
      '03': 'Talousrakennus',
      '04': 'Saunarakennus',
      '05': 'Pientalo',
      '06': 'Kerrostalo',
      '07': 'Julkinen rakennus',
    },
    sources: {
      '01': 'Kauko- tai aluelämpö',
      '02': 'Kevyt polttoöljy',
      '03': 'Raskas polttoöljy',
      '04': 'Sähkö',
      '05': 'Kaasu',
      '06': 'Kivihiili',
      '07': 'Puu',
      '08': 'Turve',
      '09': 'Maalämpö tms.',
      '1101': 'Maalämpöpumppu',
      '99': 'Muu',
    },
    methods: {
      '01': 'Vesikeskuslämmitys',
      '02': 'Ilmakeskuslämmitys',
      '03': 'Sähkölämmitys',
      '04': 'Uuni- tai takkalämmitys',
      '07': 'Ei kiinteää lämmityslaitetta',
    },
  },
  fa: {
    title: 'ساختمان و گرمایش',
    purpose: 'نوع ساختمان',
    source: 'منبع گرمایش',
    method: 'روش گرمایش',
    completed: 'سال ساخت',
    storeys: 'طبقه',
    dwellings: 'واحد مسکونی',
    unknown: 'ثبت نشده',
    several: 'چند ساختمان با همین پلاک ثبت شده است.',
    needNumber: 'برای دیدن ساختمان، نشانی را با پلاک جستجو کنید.',
    notFound: 'برای این پلاک ساختمانی در سامانه ثبت نشده است.',
    failed: 'دسترسی به سامانهٔ ساختمان‌ها ممکن نشد.',
    loading: 'در حال پیدا کردن ساختمان…',
    note: 'از سامانهٔ Ryhti مؤسسهٔ محیط‌زیست فنلاند گرفته می‌شود و برای این کار نشانی به آن فرستاده می‌شود.',
    purposes: {
      '01': 'خانهٔ تفریحی',
      '02': 'اداری، صنعتی یا دیگر',
      '03': 'انباری و ساختمان جانبی',
      '04': 'سونا',
      '05': 'خانهٔ کوچک (ویلایی یا ردیفی)',
      '06': 'آپارتمان',
      '07': 'ساختمان عمومی',
    },
    sources: {
      '01': 'گرمایش شهری',
      '02': 'گازوئیل سبک',
      '03': 'نفت کورهٔ سنگین',
      '04': 'برق',
      '05': 'گاز',
      '06': 'زغال‌سنگ',
      '07': 'چوب',
      '08': 'تورب',
      '09': 'گرمای زمین و مشابه',
      '1101': 'پمپ حرارتی',
      '99': 'دیگر',
    },
    methods: {
      '01': 'رادیاتور یا لولهٔ آب گرم مرکزی',
      '02': 'هوای گرم مرکزی',
      '03': 'گرمایش برقی',
      '04': 'بخاری یا شومینه',
      '07': 'بدون گرمایش ثابت',
    },
  },
}

const text = computed(() => MESSAGES[language.value])
const address = streetAndNumber(props.label)
const buildings = shallowRef<Building[] | null>(null)
const failed = shallowRef(false)

const number = (value: number) =>
  new Intl.NumberFormat(localeForLanguage(language.value), { useGrouping: false }).format(value)

function rows(building: Building) {
  const t = text.value
  const named = (names: Record<string, string>, key: string | null) =>
    (key && names[key]) || t.unknown
  return [
    [t.purpose, named(t.purposes, building.purpose)],
    [t.source, named(t.sources, building.heatingSource)],
    [t.method, named(t.methods, building.heatingMethod)],
    [t.completed, building.completed ? number(building.completed) : t.unknown],
    [t.storeys, building.storeys ? number(building.storeys) : t.unknown],
    [t.dwellings, building.dwellings ? number(building.dwellings) : t.unknown],
  ]
}

onMounted(async () => {
  if (!address) return
  try {
    buildings.value = await fetchBuildings(address.street, address.number, props.municipality)
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <section id="building" class="address-card">
    <CardHeading>
      <template #title><span aria-hidden="true">🏠 </span>{{ text.title }}</template>
      <p class="address-card__note">
        {{ text.note }}
        <a :href="BUILDING_SOURCE" target="_blank" rel="noreferrer">Syke · Ryhti (CC BY 4.0)</a>
      </p>
    </CardHeading>
    <p v-if="!address">{{ text.needNumber }}</p>
    <p v-else-if="failed" role="alert">{{ text.failed }}</p>
    <p v-else-if="!buildings" role="status">{{ text.loading }}</p>
    <p v-else-if="!buildings.length">{{ text.notFound }}</p>
    <template v-else>
      <p v-if="buildings.length > 1">{{ text.several }}</p>
      <dl v-for="(building, index) in buildings" :key="index" class="address-stats">
        <div v-for="[name, value] in rows(building)" :key="name">
          <dt>{{ name }}</dt>
          <dd>
            <strong>{{ value }}</strong>
          </dd>
        </div>
      </dl>
    </template>
  </section>
</template>
