/** Finnish municipalities as places to look up addresses in. */
import type { AppLanguage } from '@/i18n'

export interface Municipality {
  /** Official municipality code. */
  code: string
  names: Record<AppLanguage, string> & { sv: string }
  /** minLon, minLat, maxLon, maxLat */
  bbox: [number, number, number, number]
}

/** Persian spellings for the best-known cities; the others keep their Finnish name. */
const PERSIAN_NAMES: Record<string, string> = {
  '049': 'اسپو',
  '091': 'هلسینکی',
  '092': 'وانتا',
  '167': 'یوئنسو',
  '179': 'یوواسکولا',
  '286': 'کوولا',
  '297': 'کواوپیو',
  '398': 'لاهتی',
  '405': 'لاپین‌رانتا',
  '564': 'اولو',
  '609': 'پوری',
  '698': 'روانیمی',
  '743': 'سینه‌یوکی',
  '837': 'تامپره',
  '853': 'تورکو',
  '905': 'واسا',
}

export interface MunicipalityEntry {
  code: string
  fi: string
  sv: string
  bbox: Municipality['bbox']
}

export function municipalityFrom({ code, fi, sv, bbox }: MunicipalityEntry): Municipality {
  return { code, bbox, names: { fi, sv, en: fi, fa: PERSIAN_NAMES[code] ?? fi } }
}

/** Vaasa also has its own finer statistical areas. */
export const VAASA = municipalityFrom({
  code: '905',
  fi: 'Vaasa',
  sv: 'Vasa',
  bbox: [21.29, 62.97, 22.23, 63.18],
})

/** "Hämeenkatu 5, Tampere" names its town; return it and the address without it. */
export function municipalityInQuery(
  query: string,
  municipalities: Municipality[],
): { municipality: Municipality | null; rest: string } {
  // The town is a separate word, or words, at the end.
  const separator = /[\s,]+/gu
  for (let match = separator.exec(query); match; match = separator.exec(query)) {
    const rest = query.slice(0, match.index)
    const tail = query.slice(separator.lastIndex).trim().toLocaleLowerCase('fi')
    const municipality = municipalities.find(({ names }) =>
      [names.fi, names.sv, names.fa].some((name) => name.toLocaleLowerCase('fi') === tail),
    )
    if (rest && municipality) return { municipality, rest }
  }
  return { municipality: null, rest: query }
}
