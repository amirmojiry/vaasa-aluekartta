import type { AppLanguage } from '@/i18n'

interface NationMessages {
  countryMapTitle: string
  countryStatisticsTitle: string
  countryElectionsTitle: string
  mapBy: string
  byMunicipality: string
  byPostalCode: string
  openCity: string
  highest: string
  lowest: string
  municipalRanking: string
  postalRanking: string
  postalRankingNote: string
  measure: string
  leadingParty: string
  shown: string
  municipalitiesWon: (count: string) => string
  noPostalElections: string
  city: string
  choose: string
  show: string
  unknownCity: string
  didYouMean: string
  wholeCountry: string
  loading: string
  failed: string
  source: string
  mapTitle: (city: string) => string
  mapMetric: string
  mapPlaces: string
  none: string
  mapNote: string
  statisticsTitle: (city: string) => string
  electionsTitle: (city: string) => string
  election: string
  districts: (count: string) => string
  countryShare: string
  rankAmong: (rank: string, total: string) => string
  partyIn: (city: string) => string
  partyByCity: string
  partyHistory: string
  partyDistricts: string
  noVotes: string
  languages: string
  figures: Record<string, string>
}

export const NATION_MESSAGES: Record<AppLanguage, NationMessages> = {
  en: {
    countryMapTitle: 'Map of Finland',
    countryStatisticsTitle: 'Finland in figures',
    countryElectionsTitle: 'How Finland votes',
    mapBy: 'Show areas as',
    byMunicipality: 'Municipalities',
    byPostalCode: 'Postal code areas',
    openCity: 'Open the municipality',
    highest: 'Highest',
    lowest: 'Lowest',
    municipalRanking: 'Municipalities compared',
    postalRanking: 'Postal code areas compared',
    postalRankingNote: 'Areas with at least 150 residents. Paavo · Statistics Finland',
    measure: 'Figure',
    leadingParty: 'Leading party',
    shown: 'Show on the map',
    municipalitiesWon: (count) => `largest in ${count} municipalities`,
    noPostalElections: 'Election results are not published by postal code.',
    city: 'Municipality',
    choose: 'Type a municipality',
    show: 'Show',
    unknownCity: 'No municipality has that name.',
    didYouMean: 'Did you mean one of these? Choose it from the list.',
    wholeCountry: 'All of Finland',
    loading: 'Loading…',
    failed: 'These figures could not be loaded.',
    source: 'Source',
    mapTitle: (city) => `Map of ${city}`,
    mapMetric: 'Colour the postal code areas by',
    mapPlaces: 'Show places',
    none: 'None',
    mapNote: 'Darker means a larger value. Choose an area on the map or in the list.',
    statisticsTitle: (city) => `${city} in figures`,
    electionsTitle: (city) => `How ${city} votes`,
    election: 'Parliamentary election',
    districts: (count) => `${count} voting districts, 2023`,
    countryShare: 'All of Finland',
    rankAmong: (rank, total) => `#${rank} of ${total} municipalities`,
    partyIn: (city) => `Support in ${city}`,
    partyByCity: 'Where support is strongest, 2023',
    partyHistory: 'Parliamentary elections',
    partyDistricts: 'By voting district, 2023',
    noVotes: 'This party has no recorded votes here.',
    languages: 'Mother tongue',
    figures: {
      population: 'Population',
      population_change: 'Population change in a year',
      children_share: 'Aged under 15',
      working_age_share: 'Aged 15 to 64',
      seniors_share: 'Aged 64 or over',
      swedish_share: 'Swedish speakers',
      foreign_citizen_share: 'Foreign citizens',
      detached_share: 'Living in houses, not flats',
      rented_share: 'Renting',
      secondary_education_share: 'At least upper secondary education',
      tertiary_education_share: 'Higher education degree',
      employment_rate: 'Employment rate, 20 to 64',
      unemployment_rate: 'Unemployment rate',
      pensioner_share: 'Pensioners',
    },
  },
  fi: {
    countryMapTitle: 'Suomen kartta',
    countryStatisticsTitle: 'Suomi lukuina',
    countryElectionsTitle: 'Näin Suomi äänestää',
    mapBy: 'Näytä alueet',
    byMunicipality: 'Kunnat',
    byPostalCode: 'Postinumeroalueet',
    openCity: 'Avaa kunta',
    highest: 'Suurimmat',
    lowest: 'Pienimmät',
    municipalRanking: 'Kunnat vertailussa',
    postalRanking: 'Postinumeroalueet vertailussa',
    postalRankingNote: 'Alueet, joilla on vähintään 150 asukasta. Paavo · Tilastokeskus',
    measure: 'Tunnusluku',
    leadingParty: 'Suurin puolue',
    shown: 'Näytä kartalla',
    municipalitiesWon: (count) => `suurin ${count} kunnassa`,
    noPostalElections: 'Vaalituloksia ei julkaista postinumeroalueittain.',
    city: 'Kunta',
    choose: 'Kirjoita kunnan nimi',
    show: 'Näytä',
    unknownCity: 'Tämännimistä kuntaa ei ole.',
    didYouMean: 'Tarkoititko jotakin näistä? Valitse luettelosta.',
    wholeCountry: 'Koko Suomi',
    loading: 'Ladataan…',
    failed: 'Tietoja ei voitu ladata.',
    source: 'Lähde',
    mapTitle: (city) => `Kartta: ${city}`,
    mapMetric: 'Väritä postinumeroalueet',
    mapPlaces: 'Näytä kohteet',
    none: 'Ei mitään',
    mapNote: 'Tummempi tarkoittaa suurempaa arvoa. Valitse alue kartalta tai luettelosta.',
    statisticsTitle: (city) => `Lukuina: ${city}`,
    electionsTitle: (city) => `Näin äänestetään: ${city}`,
    election: 'Eduskuntavaalit',
    districts: (count) => `${count} äänestysaluetta, 2023`,
    countryShare: 'Koko Suomi',
    rankAmong: (rank, total) => `Sija ${rank} / ${total} kuntaa`,
    partyIn: (city) => `Kannatus: ${city}`,
    partyByCity: 'Vahvimmat kunnat, 2023',
    partyHistory: 'Eduskuntavaalit',
    partyDistricts: 'Äänestysalueittain, 2023',
    noVotes: 'Puolueella ei ole täällä kirjattuja ääniä.',
    languages: 'Äidinkieli',
    figures: {
      population: 'Väkiluku',
      population_change: 'Väkiluvun muutos vuodessa',
      children_share: 'Alle 15-vuotiaat',
      working_age_share: '15–64-vuotiaat',
      seniors_share: 'Yli 64-vuotiaat',
      swedish_share: 'Ruotsinkieliset',
      foreign_citizen_share: 'Ulkomaan kansalaiset',
      detached_share: 'Asuu pientalossa',
      rented_share: 'Asuu vuokralla',
      secondary_education_share: 'Vähintään toisen asteen tutkinto',
      tertiary_education_share: 'Korkea-asteen tutkinto',
      employment_rate: 'Työllisyysaste, 20–64',
      unemployment_rate: 'Työttömyysaste',
      pensioner_share: 'Eläkeläiset',
    },
  },
  fa: {
    countryMapTitle: 'نقشهٔ فنلاند',
    countryStatisticsTitle: 'آمار فنلاند',
    countryElectionsTitle: 'رأی مردم فنلاند',
    mapBy: 'تقسیم‌بندی نقشه',
    byMunicipality: 'شهرها',
    byPostalCode: 'کدهای پستی',
    openCity: 'دیدن این شهر',
    highest: 'بیشترین‌ها',
    lowest: 'کمترین‌ها',
    municipalRanking: 'مقایسهٔ شهرها',
    postalRanking: 'مقایسهٔ کدهای پستی همهٔ شهرها',
    postalRankingNote: 'کدهای پستی با دست‌کم ۱۵۰ ساکن. منبع: Paavo، مرکز آمار فنلاند',
    measure: 'شاخص',
    leadingParty: 'حزب اول',
    shown: 'روی نقشه',
    municipalitiesWon: (count) => `اول در ${count} شهر`,
    noPostalElections: 'نتایج انتخابات به تفکیک کد پستی منتشر نمی‌شود.',
    city: 'شهر',
    choose: 'نام شهر را بنویسید',
    show: 'نمایش',
    unknownCity: 'شهری با این نام نیست.',
    didYouMean: 'منظورتان یکی از این‌هاست؟ از فهرست انتخاب کنید.',
    wholeCountry: 'کل فنلاند',
    loading: 'در حال بارگذاری…',
    failed: 'این داده‌ها بارگذاری نشد.',
    source: 'منبع',
    mapTitle: (city) => `نقشهٔ ${city}`,
    mapMetric: 'رنگ‌بندی محدوده‌های کد پستی بر اساس',
    mapPlaces: 'نمایش مکان‌ها',
    none: 'هیچ‌کدام',
    mapNote: 'رنگ پررنگ‌تر یعنی مقدار بیشتر. محدوده را از نقشه یا فهرست انتخاب کنید.',
    statisticsTitle: (city) => `آمار ${city}`,
    electionsTitle: (city) => `رأی مردم ${city}`,
    election: 'انتخابات مجلس',
    districts: (count) => `${count} حوزهٔ رأی‌گیری، ۲۰۲۳`,
    countryShare: 'کل فنلاند',
    rankAmong: (rank, total) => `رتبهٔ ${rank} از ${total} شهر`,
    partyIn: (city) => `رأی حزب در ${city}`,
    partyByCity: 'شهرهایی که بیشترین رأی را داده‌اند، ۲۰۲۳',
    partyHistory: 'انتخابات مجلس',
    partyDistricts: 'به تفکیک حوزهٔ رأی‌گیری، ۲۰۲۳',
    noVotes: 'برای این حزب در این‌جا رأیی ثبت نشده است.',
    languages: 'زبان مادری',
    figures: {
      population: 'جمعیت',
      population_change: 'تغییر جمعیت در یک سال',
      children_share: 'زیر ۱۵ سال',
      working_age_share: '۱۵ تا ۶۴ سال',
      seniors_share: 'بالای ۶۴ سال',
      swedish_share: 'سوئدی‌زبان',
      foreign_citizen_share: 'تابعیت خارجی',
      detached_share: 'ساکن خانهٔ ویلایی یا ردیفی',
      rented_share: 'اجاره‌نشین',
      secondary_education_share: 'دست‌کم دیپلم',
      tertiary_education_share: 'مدرک دانشگاهی',
      employment_rate: 'نرخ اشتغال، ۲۰ تا ۶۴ سال',
      unemployment_rate: 'نرخ بیکاری',
      pensioner_share: 'بازنشسته',
    },
  },
}
