/** Numbers of the nationwide pages in the reader's language. */
import { computed } from 'vue'

import { localeForLanguage, useI18n } from '@/i18n'

export function useNationFormat() {
  const { language } = useI18n()
  const locale = computed(() => localeForLanguage(language.value))
  const number = (value: number, digits = 1) =>
    new Intl.NumberFormat(locale.value, { maximumFractionDigits: digits }).format(value)
  /** A municipality key figure: everything but the population is a percentage. */
  const figure = (key: string, value: number) => {
    if (key === 'population') return number(value, 0)
    return new Intl.NumberFormat(locale.value, {
      style: 'percent',
      maximumFractionDigits: 1,
      signDisplay: key === 'population_change' ? 'exceptZero' : 'auto',
    }).format(value / 100)
  }
  const year = (value: number | string) =>
    new Intl.NumberFormat(locale.value, { useGrouping: false }).format(Number(value))
  return { number, figure, year }
}
