import type { AppLanguage } from '@/i18n'

interface Messages {
  title: string
  buy: string
  rent: string
  cheapest: string
  perMetre: (price: string) => string
  forSale: (amount: string, size: string) => string
  forRent: (amount: string, size: string) => string
  town: string
  region: string
  country: string
  note: (year: string, quarter: string) => string
  quarter: (part: number, year: string) => string
}

export const COMPARE_PRICES: Record<AppLanguage, Messages> = {
  en: {
    title: 'Buying and renting',
    quarter: (part, year) => `Q${part} ${year}`,
    buy: 'Buying',
    rent: 'Renting',
    cheapest: 'Cheapest',
    perMetre: (price) => `${price}/m²`,
    forSale: (amount, size) => `about ${amount} for ${size} m²`,
    forRent: (amount, size) => `about ${amount} a month for ${size} m²`,
    town: 'whole town',
    region: 'the region',
    country: 'all of Finland',
    note: (year, quarter) =>
      `Averages, not the price of these homes. Sales ${year}, new non-subsidised leases ${quarter}; rents are by municipality, so addresses in one town share them.`,
  },
  fi: {
    title: 'Ostaminen ja vuokraaminen',
    quarter: (part, year) => `${year} Q${part}`,
    buy: 'Ostaminen',
    rent: 'Vuokraaminen',
    cheapest: 'Edullisin',
    perMetre: (price) => `${price}/m²`,
    forSale: (amount, size) => `noin ${amount}, ${size} m²`,
    forRent: (amount, size) => `noin ${amount}/kk, ${size} m²`,
    town: 'koko kunta',
    region: 'maakunta',
    country: 'koko maa',
    note: (year, quarter) =>
      `Keskiarvoja, ei näiden asuntojen hintoja. Kaupat ${year}, uudet vapaarahoitteiset vuokrat ${quarter}; vuokrat ovat kunnittaisia, joten saman kunnan osoitteilla ne ovat samat.`,
  },
  fa: {
    title: 'خرید و اجارهٔ خانه',
    quarter: (part, year) => `سه‌ماههٔ ${['اول', 'دوم', 'سوم', 'چهارم'][part - 1]} ${year}`,
    buy: 'خرید',
    rent: 'اجاره',
    cheapest: 'ارزان‌ترین',
    perMetre: (price) => `متری ${price}`,
    forSale: (amount, size) => `حدود ${amount} برای ${size} متر`,
    forRent: (amount, size) => `حدود ${amount} در ماه برای ${size} متر`,
    town: 'کل شهر',
    region: 'کل استان',
    country: 'کل فنلاند',
    note: (year, quarter) =>
      `این‌ها میانگین‌اند، نه قیمت همین خانه‌ها. خرید مربوط به سال ${year} و اجارهٔ قراردادهای جدید و آزاد مربوط به ${quarter} است؛ اجاره برای هر شهر منتشر می‌شود، پس نشانی‌های یک شهر عدد یکسان دارند.`,
  },
}
