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
  myLocation: string
  onMap: string
  searchHere: string
  zoomIn: string
  close: string
  locationDenied: string
  noLocation: string
}

export const COORDINATE_TEXT: Record<AppLanguage, Messages> = {
  en: {
    hint: 'Coordinates, a full Google Maps link, your location or a spot on the map work too; the point is then sent to the Ryhti register of the Finnish Environment Institute.',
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
    myLocation: 'My location',
    onMap: 'Pick on the map',
    searchHere: 'Search this spot',
    zoomIn: 'Zoom in until you can see the building.',
    close: 'Close',
    locationDenied: 'Location access was not allowed. You can allow it in the browser’s settings.',
    noLocation: 'Your location could not be found.',
  },
  fi: {
    hint: 'Myös koordinaatit, koko Google Maps -linkki, sijaintisi tai kohta kartalla käyvät; piste lähetetään silloin Suomen ympäristökeskuksen Ryhti-järjestelmään.',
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
    myLocation: 'Oma sijainti',
    onMap: 'Valitse kartalta',
    searchHere: 'Hae tästä kohdasta',
    zoomIn: 'Lähennä, kunnes näet rakennuksen.',
    close: 'Sulje',
    locationDenied: 'Sijaintia ei sallittu. Voit sallia sen selaimen asetuksista.',
    noLocation: 'Sijaintiasi ei saatu selville.',
  },
  fa: {
    hint: 'با مختصات، لینک کامل Google Maps، موقعیت خودتان یا نقطه‌ای روی نقشه هم می‌شود جستجو کرد؛ در این حالت نقطه به سامانهٔ Ryhti مؤسسهٔ محیط‌زیست فنلاند فرستاده می‌شود.',
    choose: (metres) => `نشانی‌های تا ${metres} متریِ این نقطه:`,
    none: (metres) => `تا ${metres} متریِ این نقطه نشانی‌ای پیدا نشد.`,
    failed: 'دسترسی به سامانهٔ نشانی‌ها ممکن نشد.',
    showPoint: 'دیدن صفحهٔ خود همین نقطه',
    metres: (value) => `${value} متر`,
    'short-link':
      'لینک کوتاهِ نقشه مقصدش را نشان نمی‌دهد. آن را باز کنید و مختصات یا لینک کامل را اینجا بچسبانید.',
    'link-without-position': 'در این لینک مختصاتی نیست. مختصات مکان را بچسبانید.',
    outside: 'این نقطه در فنلاند نیست.',
    myLocation: 'موقعیت من',
    onMap: 'انتخاب روی نقشه',
    searchHere: 'جستجوی همین نقطه',
    zoomIn: 'نقشه را آن‌قدر بزرگ کنید که ساختمان دیده شود.',
    close: 'بستن',
    locationDenied: 'اجازهٔ دسترسی به موقعیت داده نشد. می‌توانید در تنظیمات مرورگر اجازه بدهید.',
    noLocation: 'موقعیت شما پیدا نشد.',
  },
}
