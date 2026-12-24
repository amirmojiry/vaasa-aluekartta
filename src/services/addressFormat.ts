import { computed } from 'vue'

import { ADDRESS_MESSAGES, type InsightMetric } from '@/addressI18n'
import { localeForLanguage, useI18n } from '@/i18n'

export function useAddressFormat() {
  const { language } = useI18n()
  const text = computed(() => ADDRESS_MESSAGES[language.value])
  const locale = computed(() => localeForLanguage(language.value))

  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(locale.value, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)
  const percent = (value: number) =>
    new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 1 }).format(
      value / 100,
    )
  const money = (value: number) =>
    new Intl.NumberFormat(locale.value, {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(value)
  const year = (value: number) =>
    new Intl.NumberFormat(locale.value, { useGrouping: false }).format(value)
  const distance = (metres: number) =>
    metres < 1000
      ? text.value.metres(number(Math.round(metres / 10) * 10))
      : text.value.kilometres(number(metres / 1000, 1))
  const metric = (kind: InsightMetric, value: number) => {
    if (kind === 'income') return money(value)
    if (kind === 'population') return number(value)
    if (kind === 'mean_age') return text.value.years(number(value))
    if (kind === 'dwelling_size') return text.value.squareMetres(number(value))
    return percent(value)
  }

  return { text, number, percent, year, distance, metric }
}

/** Nominatim appends region and country to every label; the first parts are enough. */
export function shortAddress(label: string): string {
  return label.split(', ').slice(0, 4).join(', ')
}
