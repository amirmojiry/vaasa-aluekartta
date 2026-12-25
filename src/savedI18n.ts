import type { AppLanguage } from '@/i18n'

export interface SavedMessages {
  save: string
  update: string
  remove: string
  name: string
  namePlaceholder: string
  saved: string
  removed: string
  storageFailed: string
  savedTitle: string
  savedLink: (count: string) => string
  empty: string
  privacy: string
  rename: string
  confirm: string
  open: string
  select: string
  compare: (count: string) => string
  pickMore: string
  compareTitle: string
  needTwo: string
  summary: string
  closestTo: (count: string, total: string) => string
  closest: string
  highest: string
  samePostal: string
  noData: string
  didYouMean: string
  saveShort: string
  savedShort: string
  videoShort: string
  close: string
  compareShort: string
  compareAdded: (count: string) => string
  compareRemoved: string
  compareFull: string
  compareOpen: string
}

const en: SavedMessages = {
  save: 'Save address',
  update: 'Update name',
  remove: 'Remove',
  name: 'Name for this address',
  namePlaceholder: 'e.g. The flat near the sea',
  saved: 'Saved in this browser.',
  removed: 'Removed from saved addresses.',
  storageFailed: 'This browser does not allow saving (private mode or full storage).',
  savedTitle: 'Saved addresses',
  savedLink: (count) => `Saved addresses and comparison (${count})`,
  empty: 'No saved addresses yet. Search an address and save it from its page.',
  privacy:
    'Saved only in this browser on this device. Clearing browser data removes them, and nobody else can see them.',
  rename: 'Rename',
  confirm: 'OK',
  open: 'Open',
  select: 'Select two to five addresses to compare.',
  compare: (count) => `Compare ${count} addresses`,
  pickMore: 'Pick at least two',
  compareTitle: 'Compare addresses',
  needTwo: 'Choose at least two saved addresses to compare.',
  summary: 'Closest to everyday places',
  closestTo: (count, total) => `closest for ${count} of ${total}`,
  closest: 'Closest',
  highest: 'Highest',
  samePostal: 'Some of these addresses share a postal code, so their area figures are identical.',
  noData: 'No data',
  didYouMean: 'No exact match. Did you mean one of these?',
  saveShort: 'Save',
  savedShort: 'Saved',
  videoShort: 'Video',
  close: 'Close',
  compareShort: 'Add to comparison',
  compareAdded: (count) => `Added to the comparison (${count}).`,
  compareRemoved: 'Taken off the comparison.',
  compareFull: 'The comparison holds five addresses already.',
  compareOpen: 'Open',
}

const fi: SavedMessages = {
  save: 'Tallenna osoite',
  update: 'Päivitä nimi',
  remove: 'Poista',
  name: 'Nimi osoitteelle',
  namePlaceholder: 'esim. Asunto meren lähellä',
  saved: 'Tallennettu tähän selaimeen.',
  removed: 'Poistettu tallennetuista.',
  storageFailed: 'Selain ei salli tallennusta (yksityinen tila tai täysi muisti).',
  savedTitle: 'Tallennetut osoitteet',
  savedLink: (count) => `Tallennetut osoitteet ja vertailu (${count})`,
  empty: 'Ei vielä tallennettuja osoitteita. Hae osoite ja tallenna se sen sivulta.',
  privacy:
    'Tallentuvat vain tähän selaimeen tällä laitteella. Selaimen tietojen tyhjennys poistaa ne, eivätkä muut näe niitä.',
  rename: 'Nimeä uudelleen',
  confirm: 'OK',
  open: 'Avaa',
  select: 'Valitse vertailuun kahdesta viiteen osoitetta.',
  compare: (count) => `Vertaa ${count} osoitetta`,
  pickMore: 'Valitse vähintään kaksi',
  compareTitle: 'Vertaa osoitteita',
  needTwo: 'Valitse vertailuun vähintään kaksi tallennettua osoitetta.',
  summary: 'Lähimpänä arjen palveluja',
  closestTo: (count, total) => `lähin ${count}/${total} kohteessa`,
  closest: 'Lähin',
  highest: 'Suurin',
  samePostal: 'Osalla osoitteista on sama postinumero, joten niiden alueluvut ovat samat.',
  noData: 'Ei tietoa',
  didYouMean: 'Tarkkaa osumaa ei löytynyt. Tarkoititko jotakin näistä?',
  saveShort: 'Tallenna',
  savedShort: 'Tallennettu',
  videoShort: 'Video',
  close: 'Sulje',
  compareShort: 'Lisää vertailuun',
  compareAdded: (count) => `Lisätty vertailuun (${count}).`,
  compareRemoved: 'Poistettu vertailusta.',
  compareFull: 'Vertailussa on jo viisi osoitetta.',
  compareOpen: 'Avaa',
}

const fa: SavedMessages = {
  save: 'ذخیرهٔ نشانی',
  update: 'به‌روزرسانی نام',
  remove: 'حذف',
  name: 'نام دلخواه برای این نشانی',
  namePlaceholder: 'مثلاً خانهٔ نزدیک دریا',
  saved: 'در همین مرورگر ذخیره شد.',
  removed: 'از نشانی‌های ذخیره‌شده حذف شد.',
  storageFailed: 'این مرورگر اجازهٔ ذخیره نمی‌دهد (حالت خصوصی یا حافظهٔ پر).',
  savedTitle: 'نشانی‌های ذخیره‌شده',
  savedLink: (count) => `نشانی‌های ذخیره‌شده و مقایسه (${count})`,
  empty: 'هنوز نشانی‌ای ذخیره نکرده‌اید. نشانی‌ای را جستجو کنید و از صفحه‌اش ذخیره کنید.',
  privacy:
    'فقط در همین مرورگر و همین دستگاه ذخیره می‌شوند. با پاک کردن داده‌های مرورگر حذف می‌شوند و کس دیگری آن‌ها را نمی‌بیند.',
  rename: 'تغییر نام',
  confirm: 'تأیید',
  open: 'مشاهده',
  select: 'دو تا پنج نشانی را برای مقایسه انتخاب کنید.',
  compare: (count) => `مقایسهٔ ${count} نشانی`,
  pickMore: 'دست‌کم دو نشانی انتخاب کنید',
  compareTitle: 'مقایسهٔ نشانی‌ها',
  needTwo: 'برای مقایسه دست‌کم دو نشانی ذخیره‌شده انتخاب کنید.',
  summary: 'نزدیک‌تر به نیازهای روزمره',
  closestTo: (count, total) => `در ${count} مورد از ${total} نزدیک‌ترین`,
  closest: 'نزدیک‌ترین',
  highest: 'بیشترین',
  samePostal: 'بعضی از این نشانی‌ها کد پستی یکسان دارند، پس آمار محله‌شان یکی است.',
  noData: 'بدون داده',
  didYouMean: 'دقیقاً همین نشانی پیدا نشد. منظورتان یکی از این‌هاست؟',
  saveShort: 'ذخیره',
  savedShort: 'ذخیره‌شده',
  videoShort: 'ویدیو',
  close: 'بستن',
  compareShort: 'افزودن به مقایسه',
  compareAdded: (count) => `به فهرست مقایسه اضافه شد (${count}).`,
  compareRemoved: 'از فهرست مقایسه برداشته شد.',
  compareFull: 'فهرست مقایسه پنج نشانی دارد و پر است.',
  compareOpen: 'دیدن فهرست',
}

export const SAVED_MESSAGES: Record<AppLanguage, SavedMessages> = { en, fi, fa }
