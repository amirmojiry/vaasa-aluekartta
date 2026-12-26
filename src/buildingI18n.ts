/** Words for what the building register records, and the sentences made of them. */
import type { AppLanguage } from '@/i18n'

interface Names {
  purposes: Record<string, string>
  sources: Record<string, string>
  methods: Record<string, string>
}

const NAMES: Record<AppLanguage, Names> = {
  en: {
    purposes: {
      '01': 'Holiday home',
      '02': 'Office, industrial or other',
      '03': 'Outbuilding',
      '04': 'Sauna',
      '05': 'Small house (detached or terraced)',
      '06': 'Block of flats',
      '07': 'Public building',
    },
    sources: {
      '01': 'District heating',
      '02': 'Light fuel oil',
      '03': 'Heavy fuel oil',
      '04': 'Electricity',
      '05': 'Gas',
      '06': 'Coal',
      '07': 'Wood',
      '08': 'Peat',
      '09': 'Ground heat or similar',
      '1101': 'Heat pump',
      '99': 'Other',
    },
    methods: {
      '01': 'Water-borne central heating',
      '02': 'Warm-air central heating',
      '03': 'Electric heating',
      '04': 'Stoves or fireplaces',
      '07': 'No fixed heating',
    },
  },
  fi: {
    purposes: {
      '01': 'Vapaa-ajan asuinrakennus',
      '02': 'Toimisto-, tuotanto- tai muu rakennus',
      '03': 'Talousrakennus',
      '04': 'Saunarakennus',
      '05': 'Pientalo',
      '06': 'Kerrostalo',
      '07': 'Julkinen rakennus',
    },
    sources: {
      '01': 'Kauko- tai aluelämpö',
      '02': 'Kevyt polttoöljy',
      '03': 'Raskas polttoöljy',
      '04': 'Sähkö',
      '05': 'Kaasu',
      '06': 'Kivihiili',
      '07': 'Puu',
      '08': 'Turve',
      '09': 'Maalämpö tms.',
      '1101': 'Maalämpöpumppu',
      '99': 'Muu',
    },
    methods: {
      '01': 'Vesikeskuslämmitys',
      '02': 'Ilmakeskuslämmitys',
      '03': 'Sähkölämmitys',
      '04': 'Uuni- tai takkalämmitys',
      '07': 'Ei kiinteää lämmityslaitetta',
    },
  },
  fa: {
    purposes: {
      '01': 'خانهٔ تفریحی',
      '02': 'اداری، صنعتی یا دیگر',
      '03': 'انباری و ساختمان جانبی',
      '04': 'سونا',
      '05': 'خانهٔ کوچک (ویلایی یا ردیفی)',
      '06': 'آپارتمان',
      '07': 'ساختمان عمومی',
    },
    sources: {
      '01': 'گرمایش شهری',
      '02': 'گازوئیل سبک',
      '03': 'نفت کورهٔ سنگین',
      '04': 'برق',
      '05': 'گاز',
      '06': 'زغال‌سنگ',
      '07': 'چوب',
      '08': 'تورب',
      '09': 'گرمای زمین و مشابه',
      '1101': 'پمپ حرارتی',
      '99': 'دیگر',
    },
    methods: {
      '01': 'رادیاتور یا لولهٔ آب گرم مرکزی',
      '02': 'هوای گرم مرکزی',
      '03': 'گرمایش برقی',
      '04': 'بخاری یا شومینه',
      '07': 'بدون گرمایش ثابت',
    },
  },
}

interface Messages {
  title: string
  built: string
  stands: (purpose: string) => string
  unnamed: string
  several: (count: string) => string
  more: (count: string) => string
  fewer: string
  age: (age: string, year: string) => string
  newThisYear: (year: string) => string
  heating: (source: string) => string
  system: (method: string) => string
  storeys: (count: string) => string
  dwellings: (count: string) => string
  addNumber: string
  noRecord: string
  search: string
  loading: string
  note: string
}

const MESSAGES: Record<AppLanguage, Messages> = {
  en: {
    title: 'About this address',
    built: 'Year built',
    stands: (purpose) => `The building at this number: ${purpose}.`,
    unnamed: 'A building stands at this number.',
    several: (count) => `${count} buildings are registered at this number:`,
    fewer: 'Show fewer',
    more: (count) => `And ${count} more.`,
    age: (age, year) => `It is ${age} years old (built ${year}).`,
    newThisYear: (year) => `It was built this year (${year}).`,
    heating: (source) => `Heating energy: ${source}.`,
    system: (method) => `Heating system: ${method}.`,
    storeys: (count) => `Storeys: ${count}.`,
    dwellings: (count) => `Dwellings: ${count}.`,
    addNumber: 'Add the house number to the address for more exact information.',
    noRecord: 'The register gave nothing for this number.',
    search: 'Edit the address in the search',
    loading: 'Looking up the building…',
    note: 'Asked from the Ryhti register of the Finnish Environment Institute, which receives the address for this.',
  },
  fi: {
    title: 'Tästä osoitteesta',
    built: 'Rakennusvuosi',
    stands: (purpose) => `Tällä numerolla on rakennus: ${purpose}.`,
    unnamed: 'Tällä numerolla on rakennus.',
    several: (count) => `Tällä numerolla on ${count} rakennusta:`,
    fewer: 'Näytä vähemmän',
    more: (count) => `Ja ${count} muuta.`,
    age: (age, year) => `Ikää ${age} vuotta (valmistunut ${year}).`,
    newThisYear: (year) => `Valmistunut tänä vuonna (${year}).`,
    heating: (source) => `Lämmityksen energianlähde: ${source}.`,
    system: (method) => `Lämmitystapa: ${method}.`,
    storeys: (count) => `Kerroksia: ${count}.`,
    dwellings: (count) => `Asuntoja: ${count}.`,
    addNumber: 'Lisää talon numero osoitteeseen, niin saat tarkemmat tiedot.',
    noRecord: 'Rekisteristä ei saatu tietoja tälle numerolle.',
    search: 'Muokkaa osoitetta haussa',
    loading: 'Haetaan rakennusta…',
    note: 'Haettu Suomen ympäristökeskuksen Ryhti-järjestelmästä, joka saa tätä varten osoitteen.',
  },
  fa: {
    title: 'دربارهٔ این پلاک',
    built: 'سال ساخت',
    stands: (purpose) => `در این پلاک یک ${purpose} قرار دارد.`,
    unnamed: 'در این پلاک یک ساختمان قرار دارد.',
    several: (count) => `در این پلاک ${count} ساختمان ثبت شده است:`,
    fewer: 'نمایش کمتر',
    more: (count) => `و ${count} ساختمان دیگر.`,
    age: (age, year) => `${age} سال قدمت دارد (سال ساخت: ${year}).`,
    newThisYear: (year) => `امسال ساخته شده است (${year}).`,
    heating: (source) => `منبع گرمایش: ${source}.`,
    system: (method) => `روش گرمایش: ${method}.`,
    storeys: (count) => `${count} طبقه دارد.`,
    dwellings: (count) => `${count} واحد مسکونی دارد.`,
    addNumber: 'با وارد کردن پلاک در نشانی، اطلاعات دقیق‌تری دریافت کنید.',
    noRecord: 'برای این پلاک اطلاعاتی دریافت نشد.',
    search: 'ویرایش نشانی در جستجو',
    loading: 'در حال پیدا کردن ساختمان…',
    note: 'از سامانهٔ Ryhti مؤسسهٔ محیط‌زیست فنلاند گرفته می‌شود و برای این کار نشانی به آن فرستاده می‌شود.',
  },
}

export const BUILDING_TEXT = (language: AppLanguage) => ({
  ...MESSAGES[language],
  ...NAMES[language],
})
