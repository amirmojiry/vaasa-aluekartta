import type { LivingMetric } from '@/domain/postal'
import type { AppLanguage } from '@/i18n'
import type { PlaceKind, Standing } from '@/services/addressInsights'

export type InsightMetric =
  | LivingMetric
  | 'income'
  | 'students'
  | 'unemployed'
  | 'employed'
  | 'population'
  | 'language-swedish'
  | 'language-finnish'
  | 'language-other'

type Ranked = Exclude<Standing, 'middle'>

export interface AddressMessages {
  eyebrow: string
  loading: string
  invalid: string
  searchAnother: string
  outside: string
  belongsTo: string
  major: string
  minor: string
  postal: string
  town: string
  highlights: string
  noHighlights: (city: string) => string
  daily: string
  dailyNote: string
  residents: string
  homes: string
  years: (value: string) => string
  squareMetres: (value: string) => string
  residentsNote: (total: number, city: string) => string
  languages: string
  cityLanguages: (city: string) => string
  areaLanguages: (area: string) => string
  regionSource: string
  cityElections: (city: string) => string
  elections: string
  map: string
  about: string
  aboutText: string
  placesDate: string
  compare: string
  cityAverage: (city: string) => string
  wholeCity: (city: string) => string
  district: (name: string) => string
  copyAddress: string
  copyPostal: string
  districtElections: string
  districtNote: string
  median: string
  nationalRankOf: (rank: number, total: number) => string
  notPublished: string
  rankOf: (rank: number, total: number) => string
  metres: (value: string) => string
  kilometres: (value: string) => string
  walk: (minutes: string) => string
  within: (count: string) => string
  centre: string
  places: Record<PlaceKind, string>
  metrics: Record<InsightMetric, string>
  claims: Record<InsightMetric, Record<Ranked, string>>
  scope: {
    postal: (total: string, city: string) => string
    minor: (total: string) => string
    area: (total: string, city: string) => string
  }
  walkHighlight: (place: string, metres: string, minutes: string) => string
  distanceHighlight: (place: string, metres: string) => string
  voteLead: (party: string, percent: string) => string
  voteHighest: (party: string) => string
  coverage: { partial: string; associated: string }
  details: string
  failed: string
}

const en: AddressMessages = {
  eyebrow: 'About this address',
  loading: 'Gathering information about this address…',
  invalid: 'This link does not contain a valid address.',
  searchAnother: 'Search another address',
  outside: 'This address is not in a Finnish postal code area.',
  belongsTo: 'This address belongs to',
  major: 'Major area',
  minor: 'Minor area',
  postal: 'Postal code',
  town: 'Municipality',
  highlights: 'What stands out here',
  noHighlights: (city) => `No indicator puts this neighbourhood near the top or bottom of ${city}.`,
  daily: 'Daily life',
  dailyNote:
    'Distances are straight lines. Times are rough estimates from them, not a route search: streets add 30%. On foot 80 m a minute (shown up to 30 minutes), bicycle 15 km/h, scooter 17 km/h, car 30 km/h plus 3 minutes for parking, public transport 18 km/h plus 8 minutes of walking and waiting; timetables are not used. Places come from OpenStreetMap and may be incomplete.',
  residents: 'Who lives in this postal code',
  residentsNote: (total, city) =>
    `Ranked among ${total} ${city} postal codes with at least 150 residents. Shares are of all residents.`,
  homes: 'Homes and neighbours',
  years: (value) => `${value} years`,
  squareMetres: (value) => `${value} m²`,
  languages: 'Mother tongue in this area',
  cityLanguages: (city) => `Mother tongue in ${city}`,
  areaLanguages: (area) => `Mother tongue in ${area}`,
  regionSource: 'Helsinki Region Statistics; Finnish includes Sámi',
  cityElections: (city) => `How ${city} voted`,
  elections: 'How the area around you voted',
  map: 'Address and nearest places',
  about: 'Sources and limits',
  aboutText:
    'Figures describe the surrounding statistical area, not this building. Each section shows its own year.',
  placesDate: 'Places snapshot',
  compare: 'Compare all areas',
  cityAverage: (city) => `${city} average`,
  wholeCity: (city) => `All of ${city}, not only this neighbourhood.`,
  district: (name) => `Voting district: ${name}`,
  copyAddress: 'Copy the address',
  copyPostal: 'Copy the postal code',
  districtElections: 'How this voting district voted',
  districtNote:
    'A voting district is the group of addresses, this one included, whose votes are counted together. It is matched from the street address.',
  median: 'Median',
  nationalRankOf: (rank, total) => `#${rank} of ${total} in Finland`,
  notPublished: 'Not published',
  rankOf: (rank, total) => `#${rank} of ${total}`,
  metres: (value) => `${value} m`,
  kilometres: (value) => `${value} km`,
  walk: (minutes) => `about ${minutes} min walk`,
  within: (count) => `${count} within 1 km`,
  centre: 'Vaasa Market Square',
  places: {
    grocery: 'Grocery store',
    bus: 'Bus stop',
    daycare: 'Day care',
    school: 'School or college',
    pharmacy: 'Pharmacy',
    health: 'Health care',
    park: 'Park or playground',
    sports: 'Sports',
    library: 'Library',
    cafe: 'Café or restaurant',
    train: 'Railway station',
    airport: 'Airport',
  },
  metrics: {
    mean_age: 'Average age',
    children_share: 'Children aged 0–12',
    seniors_share: 'Residents 65 or older',
    family_household_share: 'Households with children',
    single_household_share: 'One-person households',
    rented_share: 'Rented homes',
    dwelling_size: 'Average home size',
    flat_share: 'Homes in blocks of flats',
    income: 'Average annual income',
    students: 'Students',
    unemployed: 'Unemployed',
    employed: 'Employed',
    population: 'Residents',
    'language-swedish': 'Swedish',
    'language-finnish': 'Finnish',
    'language-other': 'Other languages',
  },
  claims: {
    mean_age: {
      highest: 'Oldest residents on average',
      lowest: 'Youngest residents on average',
      'near-highest': 'Among the older neighbourhoods',
      'near-lowest': 'Among the younger neighbourhoods',
    },
    children_share: {
      highest: 'The most children',
      lowest: 'The fewest children',
      'near-highest': 'Lots of children',
      'near-lowest': 'Very few children',
    },
    seniors_share: {
      highest: 'The largest share of older people',
      lowest: 'The smallest share of older people',
      'near-highest': 'Many older residents',
      'near-lowest': 'Few older residents',
    },
    family_household_share: {
      highest: 'The most families with children',
      lowest: 'The fewest families with children',
      'near-highest': 'A family neighbourhood',
      'near-lowest': 'Few families with children',
    },
    single_household_share: {
      highest: 'The most people living alone',
      lowest: 'The fewest people living alone',
      'near-highest': 'Many people live alone',
      'near-lowest': 'Few people live alone',
    },
    rented_share: {
      highest: 'The most rented homes',
      lowest: 'The fewest rented homes',
      'near-highest': 'Mostly a renting area',
      'near-lowest': 'Mostly owner-occupied',
    },
    dwelling_size: {
      highest: 'The largest homes',
      lowest: 'The smallest homes',
      'near-highest': 'Roomy homes',
      'near-lowest': 'Compact homes',
    },
    flat_share: {
      highest: 'The most apartment-block living',
      lowest: 'The fewest apartment blocks',
      'near-highest': 'Mostly apartment blocks',
      'near-lowest': 'Mostly houses rather than apartment blocks',
    },
    income: {
      highest: 'Highest average income',
      lowest: 'Lowest average income',
      'near-highest': 'Among the highest incomes',
      'near-lowest': 'Among the lowest incomes',
    },
    students: {
      highest: 'The largest share of students',
      lowest: 'The smallest share of students',
      'near-highest': 'Lots of students',
      'near-lowest': 'Very few students',
    },
    unemployed: {
      highest: 'Highest unemployment',
      lowest: 'Lowest unemployment',
      'near-highest': 'Among the highest unemployment',
      'near-lowest': 'Among the lowest unemployment',
    },
    employed: {
      highest: 'The largest share of employed residents',
      lowest: 'The smallest share of employed residents',
      'near-highest': 'Many residents are employed',
      'near-lowest': 'Few residents are employed',
    },
    population: {
      highest: 'The most populous postal code',
      lowest: 'The least populous postal code',
      'near-highest': 'Densely lived-in: among the most residents',
      'near-lowest': 'A small community: among the fewest residents',
    },
    'language-swedish': {
      highest: 'Swedish is spoken here more than anywhere else',
      lowest: 'The smallest share of Swedish speakers',
      'near-highest': 'A strongly Swedish-speaking area',
      'near-lowest': 'Very few Swedish speakers',
    },
    'language-finnish': {
      highest: 'The largest share of Finnish speakers',
      lowest: 'The smallest share of Finnish speakers',
      'near-highest': 'A strongly Finnish-speaking area',
      'near-lowest': 'Fewer Finnish speakers than almost anywhere',
    },
    'language-other': {
      highest: 'The most international: largest share of other mother tongues',
      lowest: 'The smallest share of other mother tongues',
      'near-highest': 'A very international area',
      'near-lowest': 'Very few residents with other mother tongues',
    },
  },
  scope: {
    postal: (total, city) => `of ${total} ${city} postal codes`,
    minor: (total) => `of ${total} Vaasa minor areas with data (none in Vähäkyrö)`,
    area: (total, city) => `of ${total} neighbourhoods in ${city}`,
  },
  walkHighlight: (place, metres, minutes) =>
    `${place}: ${metres} away, about ${minutes} min on foot`,
  distanceHighlight: (place, metres) => `${place}: ${metres} away`,
  voteLead: (party, percent) => `${party} got the most votes: ${percent}`,
  voteHighest: (party) => `${party}'s strongest district among those with exact boundaries`,
  coverage: {
    partial: 'The voting district covers only part of this area.',
    associated: 'The voting district is larger than, or different from, this area.',
  },
  details: 'Details',
  failed: 'Some information could not be loaded.',
}

const fi: AddressMessages = {
  eyebrow: 'Tietoa osoitteesta',
  loading: 'Haetaan osoitteen tietoja…',
  invalid: 'Linkissä ei ole kelvollista osoitetta.',
  searchAnother: 'Hae toinen osoite',
  outside: 'Osoite ei sijaitse millään Suomen postinumeroalueella.',
  belongsTo: 'Osoite kuuluu alueisiin',
  major: 'Suuralue',
  minor: 'Pienalue',
  postal: 'Postinumero',
  town: 'Kunta',
  highlights: 'Mikä täällä erottuu',
  noHighlights: (city) => `Mikään mittari ei nosta aluetta kärkeen tai häntäpäähän (${city}).`,
  daily: 'Arki',
  dailyNote:
    'Etäisyydet ovat linnuntietä. Ajat ovat niistä laskettuja karkeita arvioita, eivät reittihakuja: katuverkko lisää 30 %. Kävellen 80 m minuutissa (näytetään enintään 30 minuuttiin), pyörällä 15 km/h, potkulaudalla 17 km/h, autolla 30 km/h ja 3 minuuttia pysäköintiin, joukkoliikenteellä 18 km/h ja 8 minuuttia kävelyyn ja odotukseen; aikatauluja ei käytetä. Kohteet ovat OpenStreetMapista ja voivat olla puutteellisia.',
  residents: 'Keitä postinumeroalueella asuu',
  residentsNote: (total, city) =>
    `Sijoitus vähintään 150 asukkaan postinumeroalueiden joukossa (${city}, ${total} aluetta). Osuudet ovat kaikista asukkaista.`,
  homes: 'Asunnot ja naapurit',
  years: (value) => `${value} vuotta`,
  squareMetres: (value) => `${value} m²`,
  languages: 'Äidinkieli alueella',
  cityLanguages: (city) => `Äidinkieli: ${city}`,
  areaLanguages: (area) => `Äidinkieli alueella ${area}`,
  regionSource: 'Helsingin seudun aluesarjat; suomeen sisältyy saame',
  cityElections: (city) => `Näin äänestettiin: ${city}`,
  elections: 'Näin lähialueesi äänesti',
  map: 'Osoite ja lähimmät kohteet',
  about: 'Lähteet ja rajoitukset',
  aboutText:
    'Luvut kuvaavat ympäröivää tilastoaluetta, eivät tätä rakennusta. Jokaisessa osiossa näkyy oma vuotensa.',
  placesDate: 'Kohdetiedot poimittu',
  compare: 'Vertaa kaikkia alueita',
  cityAverage: (city) => `Keskiarvo (${city})`,
  wholeCity: (city) => `Koko kunta (${city}), ei vain tämä kaupunginosa.`,
  district: (name) => `Äänestysalue: ${name}`,
  copyAddress: 'Kopioi osoite',
  copyPostal: 'Kopioi postinumero',
  districtElections: 'Näin tällä äänestysalueella äänestettiin',
  districtNote:
    'Äänestysalue on osoitejoukko, tämä osoite mukaan lukien, jonka äänet lasketaan yhdessä. Se on päätelty katuosoitteesta.',
  median: 'Mediaani',
  nationalRankOf: (rank, total) => `Koko Suomi: ${rank}. / ${total}`,
  notPublished: 'Ei julkaista',
  rankOf: (rank, total) => `sija ${rank}/${total}`,
  metres: (value) => `${value} m`,
  kilometres: (value) => `${value} km`,
  walk: (minutes) => `noin ${minutes} min kävellen`,
  within: (count) => `${count} alle 1 km:n päässä`,
  centre: 'Vaasan kauppatori',
  places: {
    grocery: 'Ruokakauppa',
    bus: 'Bussipysäkki',
    daycare: 'Päiväkoti',
    school: 'Koulu tai oppilaitos',
    pharmacy: 'Apteekki',
    health: 'Terveyspalvelu',
    park: 'Puisto tai leikkipaikka',
    sports: 'Liikunta',
    library: 'Kirjasto',
    cafe: 'Kahvila tai ravintola',
    train: 'Rautatieasema',
    airport: 'Lentoasema',
  },
  metrics: {
    mean_age: 'Keski-ikä',
    children_share: '0–12-vuotiaat lapset',
    seniors_share: '65 vuotta täyttäneet',
    family_household_share: 'Lapsitaloudet',
    single_household_share: 'Yhden hengen taloudet',
    rented_share: 'Vuokra-asunnot',
    dwelling_size: 'Asuntojen keskikoko',
    flat_share: 'Kerrostaloasunnot',
    income: 'Keskimääräiset vuositulot',
    students: 'Opiskelijat',
    unemployed: 'Työttömät',
    employed: 'Työlliset',
    population: 'Asukkaat',
    'language-swedish': 'Ruotsi',
    'language-finnish': 'Suomi',
    'language-other': 'Muut kielet',
  },
  claims: {
    mean_age: {
      highest: 'Korkein keski-ikä',
      lowest: 'Matalin keski-ikä',
      'near-highest': 'Iäkkäimpien alueiden joukossa',
      'near-lowest': 'Nuorimpien alueiden joukossa',
    },
    children_share: {
      highest: 'Eniten lapsia',
      lowest: 'Vähiten lapsia',
      'near-highest': 'Paljon lapsia',
      'near-lowest': 'Hyvin vähän lapsia',
    },
    seniors_share: {
      highest: 'Suurin ikäihmisten osuus',
      lowest: 'Pienin ikäihmisten osuus',
      'near-highest': 'Paljon ikäihmisiä',
      'near-lowest': 'Vähän ikäihmisiä',
    },
    family_household_share: {
      highest: 'Eniten lapsiperheitä',
      lowest: 'Vähiten lapsiperheitä',
      'near-highest': 'Lapsiperheiden alue',
      'near-lowest': 'Vähän lapsiperheitä',
    },
    single_household_share: {
      highest: 'Eniten yksin asuvia',
      lowest: 'Vähiten yksin asuvia',
      'near-highest': 'Moni asuu yksin',
      'near-lowest': 'Harva asuu yksin',
    },
    rented_share: {
      highest: 'Eniten vuokra-asumista',
      lowest: 'Vähiten vuokra-asumista',
      'near-highest': 'Vuokravaltainen alue',
      'near-lowest': 'Omistusasuminen on yleistä',
    },
    dwelling_size: {
      highest: 'Suurimmat asunnot',
      lowest: 'Pienimmät asunnot',
      'near-highest': 'Tilavat asunnot',
      'near-lowest': 'Pienet asunnot',
    },
    flat_share: {
      highest: 'Kerrostalovaltaisin',
      lowest: 'Vähiten kerrostaloja',
      'near-highest': 'Pääosin kerrostaloja',
      'near-lowest': 'Enemmän pientaloja kuin kerrostaloja',
    },
    income: {
      highest: 'Korkeimmat keskitulot',
      lowest: 'Matalimmat keskitulot',
      'near-highest': 'Korkeimpien tulojen joukossa',
      'near-lowest': 'Matalimpien tulojen joukossa',
    },
    students: {
      highest: 'Suurin opiskelijoiden osuus',
      lowest: 'Pienin opiskelijoiden osuus',
      'near-highest': 'Paljon opiskelijoita',
      'near-lowest': 'Hyvin vähän opiskelijoita',
    },
    unemployed: {
      highest: 'Korkein työttömyys',
      lowest: 'Matalin työttömyys',
      'near-highest': 'Korkeimman työttömyyden joukossa',
      'near-lowest': 'Matalimman työttömyyden joukossa',
    },
    employed: {
      highest: 'Suurin työllisten osuus',
      lowest: 'Pienin työllisten osuus',
      'near-highest': 'Moni asukas on työssä',
      'near-lowest': 'Harva asukas on työssä',
    },
    population: {
      highest: 'Väkirikkain postinumeroalue',
      lowest: 'Vähäväkisin postinumeroalue',
      'near-highest': 'Asukasmäärältään suurimpien joukossa',
      'near-lowest': 'Pieni yhteisö: asukkaita vähiten',
    },
    'language-swedish': {
      highest: 'Ruotsia puhutaan täällä enemmän kuin missään muualla',
      lowest: 'Pienin ruotsinkielisten osuus',
      'near-highest': 'Vahvasti ruotsinkielinen alue',
      'near-lowest': 'Hyvin vähän ruotsinkielisiä',
    },
    'language-finnish': {
      highest: 'Suurin suomenkielisten osuus',
      lowest: 'Pienin suomenkielisten osuus',
      'near-highest': 'Vahvasti suomenkielinen alue',
      'near-lowest': 'Suomenkielisiä vähemmän kuin juuri muualla',
    },
    'language-other': {
      highest: 'Kansainvälisin: eniten muunkielisiä',
      lowest: 'Pienin muunkielisten osuus',
      'near-highest': 'Hyvin kansainvälinen alue',
      'near-lowest': 'Hyvin vähän muunkielisiä',
    },
  },
  scope: {
    postal: (total, city) => `${total} postinumeroalueesta (${city})`,
    minor: (total) => `${total} Vaasan pienalueesta, joista on tietoa (ei Vähäkyröstä)`,
    area: (total, city) => `${city}: ${total} aluetta`,
  },
  walkHighlight: (place, metres, minutes) => `${place}: ${metres}, noin ${minutes} min kävellen`,
  distanceHighlight: (place, metres) => `${place}: ${metres}`,
  voteLead: (party, percent) => `${party} sai eniten ääniä: ${percent}`,
  voteHighest: (party) => `Puolueen ${party} vahvin alue tarkasti rajatuista`,
  coverage: {
    partial: 'Äänestysalue kattaa vain osan tästä alueesta.',
    associated: 'Äänestysalue on tätä aluetta suurempi tai erilainen.',
  },
  details: 'Lisätiedot',
  failed: 'Osaa tiedoista ei voitu ladata.',
}

const fa: AddressMessages = {
  eyebrow: 'دربارهٔ این نشانی',
  loading: 'در حال جمع‌آوری اطلاعات این نشانی…',
  invalid: 'این پیوند نشانی معتبری ندارد.',
  searchAnother: 'جستجوی نشانی دیگر',
  outside: 'این نشانی در هیچ محدودهٔ کد پستی فنلاند نیست.',
  belongsTo: 'این نشانی در این محدوده‌هاست',
  major: 'منطقه بزرگ',
  minor: 'منطقه کوچک',
  postal: 'کد پستی',
  town: 'شهر',
  highlights: 'چه چیزی این‌جا خاص است',
  noHighlights: (city) => `در هیچ شاخصی این محله جزو بالاترین یا پایین‌ترین‌های ${city} نیست.`,
  daily: 'زندگی روزمره',
  dailyNote:
    'فاصله‌ها خط مستقیم‌اند. زمان‌ها تخمین تقریبی از روی همین فاصله‌اند، نه مسیریابی: ۳۰٪ برای پیچ خیابان‌ها اضافه می‌شود. پیاده ۸۰ متر در دقیقه (تا ۳۰ دقیقه نشان داده می‌شود)، دوچرخه ۱۵، اسکوتر ۱۷ و ماشین ۳۰ کیلومتر در ساعت به‌اضافهٔ ۳ دقیقه برای پارک، و حمل‌ونقل عمومی ۱۸ کیلومتر در ساعت به‌اضافهٔ ۸ دقیقه پیاده‌روی و انتظار؛ جدول حرکت در نظر گرفته نمی‌شود. مکان‌ها از OpenStreetMap هستند و ممکن است کامل نباشند.',
  residents: 'چه کسانی در این کد پستی زندگی می‌کنند',
  residentsNote: (total, city) =>
    `رتبه‌ها میان ${total.toLocaleString('fa-IR')} کد پستی ${city} با دست‌کم ۱۵۰ ساکن است. درصدها نسبت به کل ساکنان‌اند.`,
  homes: 'خانه‌ها و همسایه‌ها',
  years: (value) => `${value} سال`,
  squareMetres: (value) => `${value} متر مربع`,
  languages: 'زبان مادری در این منطقه',
  cityLanguages: (city) => `زبان مادری در ${city}`,
  areaLanguages: (area) => `زبان مادری در محلهٔ ${area}`,
  regionSource: 'آمار منطقهٔ هلسینکی؛ «فنلاندی» سامی را هم شامل می‌شود',
  cityElections: (city) => `رأی مردم ${city}`,
  elections: 'رأی منطقهٔ اطراف شما',
  map: 'نشانی و نزدیک‌ترین مکان‌ها',
  about: 'منابع و محدودیت‌ها',
  aboutText:
    'اعداد مربوط به منطقه آماری اطراف‌اند، نه خود این ساختمان. سال هر بخش کنارش نوشته شده است.',
  placesDate: 'تاریخ برداشت مکان‌ها',
  compare: 'مقایسه همه مناطق',
  cityAverage: (city) => `میانگین ${city}`,
  wholeCity: (city) => `مربوط به کل شهر ${city} است، نه فقط این محله.`,
  district: (name) => `حوزهٔ رأی‌گیری: ${name}`,
  copyAddress: 'کپی نشانی',
  copyPostal: 'کپی کد پستی',
  districtElections: 'رأی این حوزهٔ رأی‌گیری',
  districtNote:
    'حوزهٔ رأی‌گیری مجموعهٔ نشانی‌هایی است (از جمله همین نشانی) که رأی‌هایشان با هم شمرده می‌شود. حوزه از روی نشانی خیابان تشخیص داده شده است.',
  median: 'میانه',
  nationalRankOf: (rank, total) =>
    `در کل فنلاند: رتبه ${rank.toLocaleString('fa-IR')} از ${total.toLocaleString('fa-IR')}`,
  notPublished: 'منتشر نشده',
  rankOf: (rank, total) =>
    `رتبه ${rank.toLocaleString('fa-IR')} از ${total.toLocaleString('fa-IR')}`,
  metres: (value) => `${value} متر`,
  kilometres: (value) => `${value} کیلومتر`,
  walk: (minutes) => `حدود ${minutes} دقیقه پیاده`,
  within: (count) => `${count} مورد تا ۱ کیلومتر`,
  centre: 'میدان بازار واسا',
  places: {
    grocery: 'سوپرمارکت',
    bus: 'ایستگاه اتوبوس',
    daycare: 'مهدکودک',
    school: 'مدرسه یا آموزشگاه',
    pharmacy: 'داروخانه',
    health: 'مرکز درمانی',
    park: 'پارک یا زمین بازی',
    sports: 'ورزش',
    library: 'کتابخانه',
    cafe: 'کافه یا رستوران',
    train: 'ایستگاه قطار',
    airport: 'فرودگاه',
  },
  metrics: {
    mean_age: 'میانگین سن',
    children_share: 'کودکان ۰ تا ۱۲ سال',
    seniors_share: 'ساکنان ۶۵ سال به بالا',
    family_household_share: 'خانوارهای دارای فرزند',
    single_household_share: 'خانوارهای تک‌نفره',
    rented_share: 'خانه‌های اجاره‌ای',
    dwelling_size: 'میانگین متراژ خانه',
    flat_share: 'واحدهای آپارتمانی',
    income: 'میانگین درآمد سالانه',
    students: 'دانشجو و دانش‌آموز',
    unemployed: 'بیکار',
    employed: 'شاغل',
    population: 'جمعیت',
    'language-swedish': 'سوئدی',
    'language-finnish': 'فنلاندی',
    'language-other': 'زبان‌های دیگر',
  },
  claims: {
    mean_age: {
      highest: 'مسن‌ترین ساکنان',
      lowest: 'جوان‌ترین ساکنان',
      'near-highest': 'جزو محله‌های مسن‌تر',
      'near-lowest': 'جزو محله‌های جوان‌تر',
    },
    children_share: {
      highest: 'بیشترین کودک',
      lowest: 'کمترین کودک',
      'near-highest': 'پر از کودک',
      'near-lowest': 'کودک بسیار کم',
    },
    seniors_share: {
      highest: 'بیشترین سهم سالمندان',
      lowest: 'کمترین سهم سالمندان',
      'near-highest': 'سالمند زیاد',
      'near-lowest': 'سالمند کم',
    },
    family_household_share: {
      highest: 'بیشترین خانوادهٔ فرزنددار',
      lowest: 'کمترین خانوادهٔ فرزنددار',
      'near-highest': 'محله‌ای خانوادگی',
      'near-lowest': 'خانوادهٔ فرزنددار کم',
    },
    single_household_share: {
      highest: 'بیشترین تک‌نشینی',
      lowest: 'کمترین تک‌نشینی',
      'near-highest': 'خیلی‌ها تنها زندگی می‌کنند',
      'near-lowest': 'کمتر کسی تنها زندگی می‌کند',
    },
    rented_share: {
      highest: 'بیشترین اجاره‌نشینی',
      lowest: 'کمترین اجاره‌نشینی',
      'near-highest': 'بیشتر اجاره‌نشین',
      'near-lowest': 'بیشتر صاحب‌خانه',
    },
    dwelling_size: {
      highest: 'بزرگ‌ترین خانه‌ها',
      lowest: 'کوچک‌ترین خانه‌ها',
      'near-highest': 'خانه‌های جادار',
      'near-lowest': 'خانه‌های کوچک',
    },
    flat_share: {
      highest: 'آپارتمانی‌ترین محله',
      lowest: 'کمترین آپارتمان',
      'near-highest': 'بیشتر آپارتمان',
      'near-lowest': 'بیشتر خانهٔ ویلایی تا آپارتمان',
    },
    income: {
      highest: 'بالاترین میانگین درآمد',
      lowest: 'پایین‌ترین میانگین درآمد',
      'near-highest': 'جزو پردرآمدترین‌ها',
      'near-lowest': 'جزو کم‌درآمدترین‌ها',
    },
    students: {
      highest: 'بیشترین سهم دانشجو و دانش‌آموز',
      lowest: 'کمترین سهم دانشجو و دانش‌آموز',
      'near-highest': 'پر از دانشجو و دانش‌آموز',
      'near-lowest': 'دانشجو و دانش‌آموز بسیار کم',
    },
    unemployed: {
      highest: 'بالاترین بیکاری',
      lowest: 'پایین‌ترین بیکاری',
      'near-highest': 'جزو مناطق پربیکاری',
      'near-lowest': 'جزو مناطق کم‌بیکاری',
    },
    employed: {
      highest: 'بیشترین سهم شاغلان',
      lowest: 'کمترین سهم شاغلان',
      'near-highest': 'سهم زیادی از ساکنان شاغل‌اند',
      'near-lowest': 'سهم کمی از ساکنان شاغل‌اند',
    },
    population: {
      highest: 'پرجمعیت‌ترین کد پستی',
      lowest: 'کم‌جمعیت‌ترین کد پستی',
      'near-highest': 'جزو پرجمعیت‌ترین‌ها',
      'near-lowest': 'محله‌ای کوچک و کم‌جمعیت',
    },
    'language-swedish': {
      highest: 'این‌جا بیشتر از هر جای دیگر سوئدی حرف می‌زنند',
      lowest: 'کمترین سهم سوئدی‌زبان',
      'near-highest': 'منطقه‌ای به‌شدت سوئدی‌زبان',
      'near-lowest': 'سوئدی‌زبان بسیار کم',
    },
    'language-finnish': {
      highest: 'بیشترین سهم فنلاندی‌زبان',
      lowest: 'کمترین سهم فنلاندی‌زبان',
      'near-highest': 'منطقه‌ای به‌شدت فنلاندی‌زبان',
      'near-lowest': 'فنلاندی‌زبان کمتر از بیشتر جاها',
    },
    'language-other': {
      highest: 'بین‌المللی‌ترین: بیشترین سهم زبان‌های دیگر',
      lowest: 'کمترین سهم زبان‌های دیگر',
      'near-highest': 'منطقه‌ای بسیار بین‌المللی',
      'near-lowest': 'خارجی‌زبان بسیار کم',
    },
  },
  scope: {
    postal: (total, city) => `میان ${total} کد پستی ${city}`,
    minor: (total) => `میان ${total} منطقه کوچک واسا که داده دارند (وهه‌کورو داده ندارد)`,
    area: (total, city) => `میان ${total} محلهٔ ${city}`,
  },
  walkHighlight: (place, metres, minutes) =>
    `${place}: ${metres} فاصله، حدود ${minutes} دقیقه پیاده`,
  distanceHighlight: (place, metres) => `${place}: ${metres} فاصله`,
  voteLead: (party, percent) => `${party} بیشترین رأی را آورد: ${percent}`,
  voteHighest: (party) => `بالاترین رأی ${party} در میان حوزه‌هایی با مرز دقیق`,
  coverage: {
    partial: 'حوزه رأی‌گیری فقط بخشی از این منطقه را پوشش می‌دهد.',
    associated: 'حوزه رأی‌گیری بزرگ‌تر از این منطقه یا متفاوت با آن است.',
  },
  details: 'جزئیات',
  failed: 'بخشی از اطلاعات بارگذاری نشد.',
}

export const ADDRESS_MESSAGES: Record<AppLanguage, AddressMessages> = { en, fi, fa }
