<script setup lang="ts">
/** What a home costs to buy or rent around the address. */
import { computed, onMounted, ref, shallowRef } from 'vue'
import { Calculator } from '@lucide/vue'

import HousingCalculator from '@/components/address/HousingCalculator.vue'
import AppModal from '@/components/ui/AppModal.vue'

import CardHeading from '@/components/ui/CardHeading.vue'
import { localeForLanguage, useI18n, type AppLanguage } from '@/i18n'
import {
  EXAMPLE_SIZE,
  fetchHousing,
  housingFigures,
  type HomeKind,
  type HousingSnapshot,
} from '@/services/housing'

const props = defineProps<{ postalCode: string; municipality: string; city: string }>()
const { language } = useI18n()

interface Messages {
  title: string
  buy: string
  rent: string
  perMetre: (price: string) => string
  about: (amount: string, size: string) => string
  aboutMonthly: (amount: string, size: string) => string
  sales: (count: string) => string
  kinds: Record<HomeKind, string>
  inPostal: (code: string, year: string) => string
  inTown: (city: string, year: string) => string
  rentTown: (city: string, quarter: string) => string
  rentRegion: (quarter: string) => string
  rentCountry: (quarter: string) => string
  note: string
  region: string
  country: string
  missing: string
  calculator: (part: string) => string
  close: string
  quarter: (number: number, year: string) => string
}

const MESSAGES: Record<AppLanguage, Messages> = {
  en: {
    title: 'Buying and renting',
    buy: 'Buying',
    rent: 'Renting',
    perMetre: (price) => `${price} per m²`,
    about: (amount, size) => `about ${amount} for ${size} m²`,
    aboutMonthly: (amount, size) => `about ${amount} a month for ${size} m²`,
    sales: (count) => `${count} sales`,
    kinds: {
      one: 'One-room flat',
      two: 'Two-room flat',
      three: 'Three rooms or more',
      terraced: 'Terraced house',
      blocks: 'Flat in a block',
      all: 'All homes',
    },
    inPostal: (code, year) => `Old homes sold in postal code ${code}, ${year}.`,
    inTown: (city, year) =>
      `Not published for this postal code, so these are for all of ${city}, ${year}.`,
    rentTown: (city, quarter) => `New non-subsidised leases in ${city}, ${quarter}.`,
    rentRegion: (quarter) =>
      `Not published for this municipality, so these are new non-subsidised leases in its region, ${quarter}.`,
    rentCountry: (quarter) =>
      `Not published here, so these are new non-subsidised leases in all of Finland, ${quarter}.`,
    note: 'Averages, not the price of this home. Detached houses are not included in sale prices.',
    region: 'the region',
    country: 'all of Finland',
    calculator: (part) => `${part}: calculator`,
    close: 'Close',
    missing: 'No sale prices are published for this area.',
    quarter: (part, year) => `Q${part} ${year}`,
  },
  fi: {
    title: 'Ostaminen ja vuokraaminen',
    buy: 'Ostaminen',
    rent: 'Vuokraaminen',
    perMetre: (price) => `${price} / m²`,
    about: (amount, size) => `noin ${amount}, ${size} m²`,
    aboutMonthly: (amount, size) => `noin ${amount}/kk, ${size} m²`,
    sales: (count) => `${count} kauppaa`,
    kinds: {
      one: 'Yksiö',
      two: 'Kaksio',
      three: 'Kolmio tai suurempi',
      terraced: 'Rivitalo',
      blocks: 'Kerrostaloasunto',
      all: 'Kaikki asunnot',
    },
    inPostal: (code, year) => `Vanhojen asuntojen kaupat postinumeroalueella ${code}, ${year}.`,
    inTown: (city, year) =>
      `Postinumeroalueelta ei julkaista, joten luvut koskevat koko kuntaa (${city}), ${year}.`,
    rentTown: (city, quarter) => `Uudet vapaarahoitteiset vuokrasuhteet, ${city}, ${quarter}.`,
    rentRegion: (quarter) =>
      `Kunnasta ei julkaista, joten luvut ovat maakunnan uusista vapaarahoitteisista vuokrista, ${quarter}.`,
    rentCountry: (quarter) =>
      `Täältä ei julkaista, joten luvut ovat koko maan uusista vapaarahoitteisista vuokrista, ${quarter}.`,
    note: 'Keskiarvoja, ei tämän asunnon hinta. Omakotitalot eivät ole mukana kauppahinnoissa.',
    region: 'maakunta',
    country: 'koko maa',
    calculator: (part) => `${part}: laskuri`,
    close: 'Sulje',
    missing: 'Alueelta ei julkaista kauppahintoja.',
    quarter: (part, year) => `${year} Q${part}`,
  },
  fa: {
    title: 'خرید و اجارهٔ خانه',
    buy: 'خرید',
    rent: 'اجاره',
    perMetre: (price) => `متری ${price}`,
    about: (amount, size) => `حدود ${amount} برای ${size} متر`,
    aboutMonthly: (amount, size) => `حدود ${amount} در ماه برای ${size} متر`,
    sales: (count) => `${count} معامله`,
    kinds: {
      one: 'آپارتمان یک‌اتاقه',
      two: 'آپارتمان دواتاقه',
      three: 'سه اتاق و بیشتر',
      terraced: 'خانهٔ ردیفی',
      blocks: 'آپارتمان',
      all: 'همهٔ خانه‌ها',
    },
    inPostal: (code, year) => `خانه‌های دست‌دوم فروخته‌شده در کد پستی ${code}، سال ${year}.`,
    inTown: (city, year) =>
      `برای این کد پستی منتشر نشده، پس این عددها برای کل ${city} است، سال ${year}.`,
    rentTown: (city, quarter) =>
      `قراردادهای جدید اجارهٔ آزاد (بدون یارانه) در ${city}، ${quarter}.`,
    rentRegion: (quarter) =>
      `برای این شهر منتشر نشده، پس این عددها اجارهٔ جدید و آزاد در استان آن است، ${quarter}.`,
    rentCountry: (quarter) =>
      `برای اینجا منتشر نشده، پس این عددها اجارهٔ جدید و آزاد در کل فنلاند است، ${quarter}.`,
    note: 'این‌ها میانگین‌اند، نه قیمت همین خانه. خانهٔ ویلایی در قیمت‌های خرید نیست.',
    region: 'استان',
    country: 'کل فنلاند',
    calculator: (part) => `محاسبه‌گر ${part}`,
    close: 'بستن',
    missing: 'برای این محدوده قیمت فروشی منتشر نشده است.',
    quarter: (part, year) => `سه‌ماههٔ ${['اول', 'دوم', 'سوم', 'چهارم'][part - 1]} ${year}`,
  },
}

const text = computed(() => MESSAGES[language.value])
const data = shallowRef<HousingSnapshot | null>(null)
const open = ref<'buy' | 'rent' | null>(null)
const figures = computed(() =>
  data.value ? housingFigures(data.value, props.postalCode, props.municipality) : null,
)

const locale = computed(() => localeForLanguage(language.value))
const number = (value: number, options: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat(locale.value, options).format(value)
const euros = (value: number, digits = 0) =>
  number(value, { style: 'currency', currency: 'EUR', maximumFractionDigits: digits })
/** Amounts worked out from an average are rounded, so as not to look exact. */
const round = (value: number, step: number) => Math.round(value / step) * step
const year = (value: number) => number(value, { useGrouping: false })
const quarter = (value: string) => {
  const [full = '', part = ''] = value.split('Q')
  return text.value.quarter(Number(part), year(Number(full)))
}

const rentNote = computed(() => {
  const rents = figures.value?.rents
  if (!rents) return ''
  const when = quarter(rents.quarter)
  if (rents.scope === 'municipality') return text.value.rentTown(props.city, when)
  return rents.scope === 'region' ? text.value.rentRegion(when) : text.value.rentCountry(when)
})

onMounted(async () => {
  data.value = await fetchHousing().catch(() => null)
})
</script>

<template>
  <section v-if="data && figures" id="prices" class="address-card">
    <CardHeading>
      <template #title><span aria-hidden="true">🏷️ </span>{{ text.title }}</template>
      <p v-if="figures.sales" class="address-card__note">
        {{
          figures.sales.scope === 'postal'
            ? text.inPostal(postalCode, year(figures.sales.year))
            : text.inTown(city, year(figures.sales.year))
        }}
        <a :href="data.price.sourceUrl" target="_blank" rel="noreferrer">Statistics Finland</a>
      </p>
      <p v-if="figures.rents" class="address-card__note">
        {{ rentNote }}
        <a :href="data.rent.sourceUrl" target="_blank" rel="noreferrer">Statistics Finland</a>
      </p>
      <p class="address-card__note">{{ text.note }}</p>
    </CardHeading>

    <!-- Figures of a wider area are marked as such in the open. -->
    <h3>
      {{ text.buy }}
      <small v-if="figures.sales && figures.sales.scope !== 'postal'">· {{ city }}</small>
    </h3>
    <button v-if="figures.sales" type="button" class="housing-open" @click="open = 'buy'">
      <Calculator class="ui-icon" aria-hidden="true" />{{ text.calculator(text.buy) }}
    </button>
    <template v-if="figures.sales">
      <dl class="address-stats">
        <div v-for="row in figures.sales.rows" :key="row.kind">
          <dt>{{ text.kinds[row.kind] }}</dt>
          <dd>
            <strong>{{ text.perMetre(euros(row.perMetre)) }}</strong>
            <span>
              {{
                text.about(
                  euros(round(row.perMetre * EXAMPLE_SIZE[row.kind], 1000)),
                  number(EXAMPLE_SIZE[row.kind]),
                )
              }}
            </span>
            <span v-if="row.sales !== null">{{ text.sales(number(row.sales)) }}</span>
          </dd>
        </div>
      </dl>
    </template>
    <p v-else>{{ text.missing }}</p>

    <template v-if="figures.rents">
      <h3>
        {{ text.rent }}
        <small v-if="figures.rents.scope === 'region'">· {{ text.region }}</small>
        <small v-else-if="figures.rents.scope === 'country'">· {{ text.country }}</small>
      </h3>
      <button type="button" class="housing-open" @click="open = 'rent'">
        <Calculator class="ui-icon" aria-hidden="true" />{{ text.calculator(text.rent) }}
      </button>
      <dl class="address-stats">
        <div v-for="row in figures.rents.rows" :key="row.kind">
          <dt>{{ text.kinds[row.kind] }}</dt>
          <dd>
            <strong>{{ text.perMetre(euros(row.perMetre, 2)) }}</strong>
            <span>
              {{
                text.aboutMonthly(
                  euros(round(row.perMetre * EXAMPLE_SIZE[row.kind], 10)),
                  number(EXAMPLE_SIZE[row.kind]),
                )
              }}
            </span>
          </dd>
        </div>
      </dl>
    </template>

    <AppModal
      v-if="open"
      :title="text.calculator(open === 'buy' ? text.buy : text.rent)"
      :close-label="text.close"
      @close="open = null"
    >
      <HousingCalculator :mode="open" :figures="figures" />
    </AppModal>
  </section>
</template>
