import type { AppLanguage } from '@/i18n'
import type { TravelMode } from '@/services/travel'

type Names = Record<TravelMode, string> & { legend: string; minutes: (value: string) => string }

export const TRAVEL_NAMES: Record<AppLanguage, Names> = {
  en: {
    legend: 'How you move',
    walk: 'On foot',
    bike: 'By bicycle',
    scooter: 'By scooter',
    transit: 'By public transport',
    car: 'By car',
    minutes: (value) => `about ${value} min`,
  },
  fi: {
    legend: 'Kulkutapa',
    walk: 'Kävellen',
    bike: 'Pyörällä',
    scooter: 'Potkulaudalla',
    transit: 'Joukkoliikenteellä',
    car: 'Autolla',
    minutes: (value) => `noin ${value} min`,
  },
  fa: {
    legend: 'وسیلهٔ رفت‌وآمد',
    walk: 'پیاده',
    bike: 'با دوچرخه',
    scooter: 'با اسکوتر',
    transit: 'با حمل‌ونقل عمومی',
    car: 'با ماشین',
    minutes: (value) => `حدود ${value} دقیقه`,
  },
}
