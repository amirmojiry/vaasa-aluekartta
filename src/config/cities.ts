/** Cities whose addresses can be looked up. Vaasa also has its own finer statistical areas. */
import type { AppLanguage } from '@/i18n'

export interface City {
  /** Official municipality code. */
  code: string
  names: Record<AppLanguage, string>
  /** Finnish needs its own "of the city" form. */
  genitiveFi: string
}

export const VAASA: City = {
  code: '905',
  names: { en: 'Vaasa', fi: 'Vaasa', fa: 'واسا' },
  genitiveFi: 'Vaasan',
}

export const CITIES: City[] = [
  VAASA,
  {
    code: '743',
    names: { en: 'Seinäjoki', fi: 'Seinäjoki', fa: 'سینه‌یوکی' },
    genitiveFi: 'Seinäjoen',
  },
  {
    code: '837',
    names: { en: 'Tampere', fi: 'Tampere', fa: 'تامپره' },
    genitiveFi: 'Tampereen',
  },
]

export function cityByCode(code: string | null | undefined): City {
  return CITIES.find((city) => city.code === code) ?? VAASA
}

/** The city as it reads inside a sentence such as "of … postal codes". */
export function cityLabel(city: City, language: AppLanguage): string {
  return language === 'fi' ? city.genitiveFi : city.names[language]
}

/** "Hämeenkatu 5, Tampere" names its city; return it and the address without it. */
export function cityInQuery(query: string): { city: City | null; rest: string } {
  for (const city of CITIES) {
    // Finnish and Swedish spellings of the city name, as a separate word at the end.
    const names = city === VAASA ? 'Vaasa|Vasa' : city.names.fi
    const pattern = new RegExp(`(?<=\\S)[\\s,]+(?:${names}|${city.names.fa})\\s*$`, 'iu')
    if (pattern.test(query)) return { city, rest: query.replace(pattern, '') }
  }
  return { city: null, rest: query }
}
