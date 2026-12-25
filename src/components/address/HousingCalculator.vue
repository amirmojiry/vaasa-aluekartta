<script setup lang="ts">
/** The reader describes a home; the area's averages say roughly what it would cost. */
import { computed, reactive, watch } from 'vue'

import { localeForLanguage, useI18n, type AppLanguage } from '@/i18n'
import type { HousingFigures } from '@/services/housing'
import {
  BEDROOMS,
  homesForSale,
  loadChoice,
  MAX_SIZE,
  MIN_SIZE,
  purchaseCosts,
  rentAverage,
  RULES,
  saleAverage,
  storeChoice,
  validSize,
} from '@/services/housingEstimate'

const props = defineProps<{ mode: 'buy' | 'rent'; figures: HousingFigures }>()
const { language } = useI18n()

interface Messages {
  home: string
  flat: string
  terraced: string
  bedrooms: string
  studio: string
  two: string
  size: string
  badSize: string
  price: string
  rent: string
  perMonth: (amount: string) => string
  basis: (price: string) => string
  missing: string
  deposit: (percent: string) => string
  tax: (percent: string) => string
  cash: string
  rentDeposit: (months: string) => string
  upTo: (amount: string) => string
  buyNote: (date: string) => string
  townNote: string
  rentNote: (date: string) => string
  loanSource: string
  taxSource: string
  depositSource: string
}

const MESSAGES: Record<AppLanguage, Messages> = {
  en: {
    home: 'Kind of home',
    flat: 'Flat',
    terraced: 'Terraced house',
    bedrooms: 'Bedrooms',
    studio: 'None (studio)',
    two: '2 or more',
    size: 'Size, m²',
    badSize: 'Give a size from 10 to 300 m².',
    price: 'Estimated price',
    rent: 'Estimated rent',
    perMonth: (amount) => `about ${amount} a month`,
    basis: (price) => `Average here: ${price} per m²`,
    missing: 'No average is published here for such a home.',
    deposit: (percent) => `Smallest down payment (${percent})`,
    tax: (percent) => `Transfer tax (${percent})`,
    cash: 'Own money needed, at least',
    rentDeposit: (months) => `Deposit, at most ${months} months’ rent`,
    upTo: (amount) => `up to ${amount}`,
    buyNote: (date) =>
      `A loan may cover at most 95% of the collateral’s value; a bank may ask for more of your own money. Bank fees and monthly maintenance charges are not included. Rules checked ${date}.`,
    townNote: 'The figures for the whole town do not separate flats by bedrooms.',
    rentNote: (date) =>
      `Rents are published by number of rooms, not by kind of house. Most landlords ask for less than the legal maximum. Water and electricity may come on top. Rules checked ${date}.`,
    loanSource: 'Loan cap: FIN-FSA',
    taxSource: 'Transfer tax: Tax Administration',
    depositSource: 'Deposit: InfoFinland',
  },
  fi: {
    home: 'Asuntotyyppi',
    flat: 'Kerrostaloasunto',
    terraced: 'Rivitalo',
    bedrooms: 'Makuuhuoneita',
    studio: 'Ei yhtään (yksiö)',
    two: '2 tai enemmän',
    size: 'Pinta-ala, m²',
    badSize: 'Anna pinta-ala väliltä 10–300 m².',
    price: 'Arvioitu hinta',
    rent: 'Arvioitu vuokra',
    perMonth: (amount) => `noin ${amount} kuukaudessa`,
    basis: (price) => `Alueen keskiarvo: ${price} / m²`,
    missing: 'Tällaiselle asunnolle ei julkaista keskiarvoa.',
    deposit: (percent) => `Pienin käsiraha (${percent})`,
    tax: (percent) => `Varainsiirtovero (${percent})`,
    cash: 'Omaa rahaa tarvitaan vähintään',
    rentDeposit: (months) => `Vakuus, enintään ${months} kuukauden vuokra`,
    upTo: (amount) => `enintään ${amount}`,
    buyNote: (date) =>
      `Laina saa olla enintään 95 % vakuuden arvosta; pankki voi vaatia enemmän omaa rahaa. Pankin kulut ja hoitovastike eivät ole mukana. Säännöt tarkistettu ${date}.`,
    townNote: 'Koko kunnan luvuissa kerrostaloasuntoja ei eritellä makuuhuoneiden mukaan.',
    rentNote: (date) =>
      `Vuokrat julkaistaan huoneluvun mukaan, ei talotyypin. Useimmat vuokranantajat pyytävät lain enimmäismäärää pienemmän vakuuden. Vesi ja sähkö voivat tulla päälle. Säännöt tarkistettu ${date}.`,
    loanSource: 'Lainakatto: Finanssivalvonta',
    taxSource: 'Varainsiirtovero: Verohallinto',
    depositSource: 'Vakuus: InfoFinland',
  },
  fa: {
    home: 'نوع خانه',
    flat: 'آپارتمان',
    terraced: 'خانهٔ ردیفی',
    bedrooms: 'تعداد اتاق خواب',
    studio: 'بدون خواب (استودیو)',
    two: '۲ یا بیشتر',
    size: 'متراژ (متر مربع)',
    badSize: 'متراژ را بین ۱۰ تا ۳۰۰ متر وارد کنید.',
    price: 'قیمت تقریبی',
    rent: 'اجارهٔ تقریبی',
    perMonth: (amount) => `حدود ${amount} در ماه`,
    basis: (price) => `میانگین اینجا: متری ${price}`,
    missing: 'برای چنین خانه‌ای در اینجا میانگینی منتشر نشده است.',
    deposit: (percent) => `کمترین پیش‌پرداخت (${percent})`,
    tax: (percent) => `مالیات انتقال (${percent})`,
    cash: 'کمترین پولی که خودتان لازم دارید',
    rentDeposit: (months) => `ودیعه، حداکثر ${months} ماه اجاره`,
    upTo: (amount) => `تا ${amount}`,
    buyNote: (date) =>
      `وام حداکثر می‌تواند ۹۵٪ ارزش وثیقه باشد؛ بانک ممکن است پول بیشتری از خودتان بخواهد. کارمزد بانک و شارژ ماهانهٔ ساختمان حساب نشده است. قانون‌ها در ${date} بررسی شده‌اند.`,
    townNote: 'آمار کل شهر، آپارتمان‌ها را بر اساس تعداد خواب جدا نمی‌کند.',
    rentNote: (date) =>
      `اجاره بر اساس تعداد اتاق منتشر می‌شود، نه نوع ساختمان. بیشتر صاحب‌خانه‌ها ودیعه‌ای کمتر از سقف قانونی می‌خواهند. آب و برق ممکن است جدا باشد. قانون‌ها در ${date} بررسی شده‌اند.`,
    loanSource: 'سقف وام: FIN-FSA',
    taxSource: 'مالیات انتقال: ادارهٔ مالیات',
    depositSource: 'ودیعه: InfoFinland',
  },
}

const text = computed(() => MESSAGES[language.value])
const choice = reactive(loadChoice())
watch(choice, () => storeChoice({ ...choice }))

const homes = computed(() => (props.figures.sales ? homesForSale(props.figures.sales) : []))
/** A remembered kind that is not sold here is not forced on the reader. */
const home = computed({
  get: () => (homes.value.includes(choice.home) ? choice.home : (homes.value[0] ?? 'flat')),
  set: (value) => (choice.home = value),
})
const askBedrooms = computed(
  () => props.mode === 'rent' || (home.value === 'flat' && props.figures.sales?.scope === 'postal'),
)

const locale = computed(() => localeForLanguage(language.value))
const number = (value: number, options: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat(locale.value, options).format(value)
const euros = (value: number, step: number) =>
  number(Math.round(value / step) * step, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  })
const percent = (value: number) => number(value, { style: 'percent', maximumFractionDigits: 1 })
const checked = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: 'medium',
    timeZone: 'UTC',
    calendar: 'gregory',
  }).format(new Date(RULES.checked)),
)

const sale = computed(() =>
  props.mode === 'buy' && props.figures.sales
    ? saleAverage(props.figures.sales, { ...choice, home: home.value })
    : null,
)
const rent = computed(() =>
  props.mode === 'rent' && props.figures.rents
    ? rentAverage(props.figures.rents, choice.bedrooms)
    : null,
)
const average = computed(() => (sale.value ?? rent.value)?.perMetre ?? null)
const total = computed(() =>
  average.value !== null && validSize(choice.size) ? average.value * choice.size : null,
)
const costs = computed(() => (total.value === null ? null : purchaseCosts(total.value)))
</script>

<template>
  <form class="housing-calculator" @submit.prevent>
    <label v-if="mode === 'buy'">
      {{ text.home }}
      <select v-model="home">
        <option v-for="item in homes" :key="item" :value="item">{{ text[item] }}</option>
      </select>
    </label>
    <label v-if="askBedrooms">
      {{ text.bedrooms }}
      <select v-model="choice.bedrooms">
        <option v-for="count in BEDROOMS" :key="count" :value="count">
          {{ count === 0 ? text.studio : count === 2 ? text.two : number(count) }}
        </option>
      </select>
    </label>
    <label>
      {{ text.size }}
      <!-- prettier-ignore -->
      <input v-model.number="choice.size" type="number" inputmode="numeric" :min="MIN_SIZE" :max="MAX_SIZE" dir="ltr">
    </label>
    <p v-if="mode === 'buy' && figures.sales?.scope === 'municipality'">{{ text.townNote }}</p>

    <div class="housing-calculator__result" aria-live="polite">
      <p v-if="average === null">{{ text.missing }}</p>
      <p v-else-if="total === null">{{ text.badSize }}</p>
      <template v-else>
        <p>
          {{ mode === 'buy' ? text.price : text.rent }}
          <strong>
            {{ mode === 'buy' ? euros(total, 1000) : text.perMonth(euros(total, 10)) }}
          </strong>
          <small>{{
            text.basis(
              number(average, {
                style: 'currency',
                currency: 'EUR',
                maximumFractionDigits: mode === 'buy' ? 0 : 2,
                minimumFractionDigits: mode === 'buy' ? 0 : 2,
              }),
            )
          }}</small>
        </p>
        <dl v-if="mode === 'buy' && costs">
          <div>
            <dt>{{ text.deposit(percent(1 - RULES.maxLoanShare)) }}</dt>
            <dd>{{ euros(costs.deposit, 100) }}</dd>
          </div>
          <div>
            <dt>{{ text.tax(percent(RULES.transferTax)) }}</dt>
            <dd>{{ euros(costs.tax, 100) }}</dd>
          </div>
          <div>
            <dt>{{ text.cash }}</dt>
            <dd>{{ euros(costs.cash, 100) }}</dd>
          </div>
        </dl>
        <dl v-else>
          <div>
            <dt>{{ text.rentDeposit(number(RULES.maxDepositMonths)) }}</dt>
            <dd>{{ text.upTo(euros(total * RULES.maxDepositMonths, 10)) }}</dd>
          </div>
        </dl>
      </template>
    </div>

    <p class="address-card__note">
      {{ mode === 'buy' ? text.buyNote(checked) : text.rentNote(checked) }}
      <template v-if="mode === 'buy'">
        <a :href="RULES.loanUrl" target="_blank" rel="noreferrer">{{ text.loanSource }}</a> ·
        <a :href="RULES.taxUrl" target="_blank" rel="noreferrer">{{ text.taxSource }}</a>
      </template>
      <a v-else :href="RULES.depositUrl" target="_blank" rel="noreferrer">
        {{ text.depositSource }}
      </a>
    </p>
  </form>
</template>
