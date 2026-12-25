import type { AppLanguage } from '@/i18n'
import type { HomeKind } from '@/services/housing'

export const HOME_KIND_NAMES: Record<AppLanguage, Record<HomeKind, string>> = {
  en: {
    one: 'One-room flat',
    two: 'Two-room flat',
    three: 'Three rooms or more',
    terraced: 'Terraced house',
    blocks: 'Flat in a block',
    all: 'All homes',
  },
  fi: {
    one: 'Yksiö',
    two: 'Kaksio',
    three: 'Kolmio tai suurempi',
    terraced: 'Rivitalo',
    blocks: 'Kerrostaloasunto',
    all: 'Kaikki asunnot',
  },
  fa: {
    one: 'آپارتمان یک‌اتاقه',
    two: 'آپارتمان دواتاقه',
    three: 'سه اتاق و بیشتر',
    terraced: 'خانهٔ ردیفی',
    blocks: 'آپارتمان',
    all: 'همهٔ خانه‌ها',
  },
}
