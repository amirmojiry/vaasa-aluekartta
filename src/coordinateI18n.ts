import type { AppLanguage } from '@/i18n'

interface Messages {
  hint: string
  choose: (metres: string) => string
  none: (metres: string) => string
  failed: string
  showPoint: string
  metres: (value: string) => string
  'short-link': string
  'link-without-position': string
  outside: string
}

export const COORDINATE_TEXT: Record<AppLanguage, Messages> = {
  en: {
    hint: 'Coordinates or a full Google Maps link work too; the point is then sent to the Ryhti register of the Finnish Environment Institute.',
    choose: (metres) => `Addresses within ${metres} m of the point:`,
    none: (metres) => `No address was found within ${metres} m of the point.`,
    failed: 'The address register could not be reached.',
    showPoint: 'Open the page of the point itself',
    metres: (value) => `${value} m`,
    'short-link':
      'A short map link does not say where it leads. Open it, then paste the coordinates or the full link here.',
    'link-without-position':
      'This link holds no coordinates. Paste the coordinates of the place instead.',
    outside: 'The point is not in Finland.',
  },
  fi: {
    hint: 'Myös koordinaatit tai koko Google Maps -linkki käyvät; piste lähetetään silloin Suomen ympäristökeskuksen Ryhti-järjestelmään.',
    choose: (metres) => `Osoitteet ${metres} m:n säteellä pisteestä:`,
    none: (metres) => `${metres} m:n säteeltä ei löytynyt osoitetta.`,
    failed: 'Osoiterekisteriin ei saatu yhteyttä.',
    showPoint: 'Avaa itse pisteen sivu',
    metres: (value) => `${value} m`,
    'short-link':
      'Lyhyt karttalinkki ei kerro kohdettaan. Avaa se ja liitä tähän koordinaatit tai koko linkki.',
    'link-without-position':
      'Linkissä ei ole koordinaatteja. Liitä sen sijaan paikan koordinaatit.',
    outside: 'Piste ei ole Suomessa.',
  },
  fa: {
    hint: 'با مختصات یا لینک کامل Google Maps هم می‌شود جستجو کرد؛ در این حالت نقطه به سامانهٔ Ryhti مؤسسهٔ محیط‌زیست فنلاند فرستاده می‌شود.',
    choose: (metres) => `نشانی‌های تا ${metres} متریِ این نقطه:`,
    none: (metres) => `تا ${metres} متریِ این نقطه نشانی‌ای پیدا نشد.`,
    failed: 'دسترسی به سامانهٔ نشانی‌ها ممکن نشد.',
    showPoint: 'دیدن صفحهٔ خود همین نقطه',
    metres: (value) => `${value} متر`,
    'short-link':
      'لینک کوتاهِ نقشه مقصدش را نشان نمی‌دهد. آن را باز کنید و مختصات یا لینک کامل را اینجا بچسبانید.',
    'link-without-position': 'در این لینک مختصاتی نیست. مختصات مکان را بچسبانید.',
    outside: 'این نقطه در فنلاند نیست.',
  },
}
