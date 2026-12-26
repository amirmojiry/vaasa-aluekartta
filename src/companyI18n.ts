import type { AppLanguage } from '@/i18n'
import type { Group } from '@/services/newCompanies'

interface Messages {
  title: string
  loading: string
  failed: string
  none: string
  total: (count: string) => string
  partial: (count: string) => string
  common: string
  here: string
  latest: string
  website: string
  more: (count: string) => string
  note: (code: string) => string
  groups: Record<Group, string>
}

export const COMPANY_TEXT: Record<AppLanguage, Messages> = {
  en: {
    title: 'New businesses in this postal code',
    loading: 'Asking the company register…',
    failed: 'The company register could not be reached.',
    none: 'No business has been registered here in the last 12 months.',
    total: (count) => `${count} registered in the last 12 months.`,
    partial: (count) => `At least ${count} in the last 12 months; the list is not complete.`,
    common: 'Most common fields',
    here: 'Registered at this house number',
    latest: 'Latest',
    website: 'Website',
    more: (count) => `Show more (${count} left)`,
    note: (code) =>
      `Companies and other organisations entered in the Trade Register with an address in ${code}; housing companies are left out. A registered address is not always where the work is done. The postal code is sent to PRH.`,
    groups: {
      farming: 'Farming, forestry, fishing',
      mining: 'Mining',
      manufacturing: 'Manufacturing',
      energy: 'Energy, water and waste',
      construction: 'Construction',
      trade: 'Trade',
      transport: 'Transport and storage',
      food: 'Accommodation and food',
      media: 'Publishing and media',
      tech: 'IT and telecoms',
      finance: 'Finance and insurance',
      property: 'Real estate',
      professional: 'Professional and technical services',
      support: 'Business support services',
      public: 'Public administration',
      education: 'Education',
      health: 'Health and social work',
      culture: 'Arts and recreation',
      services: 'Other services',
      unknown: 'Field not recorded',
    },
  },
  fi: {
    title: 'Uudet yritykset tällä postinumeroalueella',
    loading: 'Kysytään yritysrekisteristä…',
    failed: 'Yritysrekisteriin ei saatu yhteyttä.',
    none: 'Tänne ei ole rekisteröity yritystä viimeisten 12 kuukauden aikana.',
    total: (count) => `${count} rekisteröity viimeisten 12 kuukauden aikana.`,
    partial: (count) => `Vähintään ${count} 12 kuukaudessa; luettelo ei ole täydellinen.`,
    common: 'Yleisimmät toimialat',
    here: 'Rekisteröity tähän numeroon',
    latest: 'Uusimmat',
    website: 'Verkkosivu',
    more: (count) => `Näytä lisää (${count} jäljellä)`,
    note: (code) =>
      `Kaupparekisteriin merkityt yritykset ja yhteisöt, joiden osoite on alueella ${code}; asunto-osakeyhtiöt on jätetty pois. Rekisteriosoite ei aina ole toimipaikka. Postinumero lähetetään PRH:lle.`,
    groups: {
      farming: 'Maa-, metsä- ja kalatalous',
      mining: 'Kaivostoiminta',
      manufacturing: 'Teollisuus',
      energy: 'Energia, vesi ja jätehuolto',
      construction: 'Rakentaminen',
      trade: 'Kauppa',
      transport: 'Kuljetus ja varastointi',
      food: 'Majoitus ja ravitsemus',
      media: 'Kustantaminen ja media',
      tech: 'IT ja televiestintä',
      finance: 'Rahoitus ja vakuutus',
      property: 'Kiinteistöala',
      professional: 'Ammatilliset ja tekniset palvelut',
      support: 'Hallinto- ja tukipalvelut',
      public: 'Julkinen hallinto',
      education: 'Koulutus',
      health: 'Terveys- ja sosiaalipalvelut',
      culture: 'Taiteet ja virkistys',
      services: 'Muut palvelut',
      unknown: 'Toimialaa ei ole merkitty',
    },
  },
  fa: {
    title: 'کسب‌وکارهای تازه در این کد پستی',
    loading: 'در حال پرسیدن از دفتر ثبت شرکت‌ها…',
    failed: 'دسترسی به دفتر ثبت شرکت‌ها ممکن نشد.',
    none: 'در ۱۲ ماه گذشته کسب‌وکاری اینجا ثبت نشده است.',
    total: (count) => `${count} مورد در ۱۲ ماه گذشته ثبت شده است.`,
    partial: (count) => `دست‌کم ${count} مورد در ۱۲ ماه گذشته؛ فهرست کامل نیست.`,
    common: 'رشته‌های پرتکرار',
    here: 'ثبت‌شده در همین پلاک',
    latest: 'تازه‌ترین‌ها',
    website: 'وب‌سایت',
    more: (count) => `نمایش بیشتر (${count} مورد دیگر)`,
    note: (code) =>
      `شرکت‌ها و سازمان‌هایی که با نشانی کد پستی ${code} در دفتر ثبت آمده‌اند؛ شرکت‌های مسکن حذف شده‌اند. نشانی ثبتی همیشه محل کار نیست. کد پستی به PRH فرستاده می‌شود.`,
    groups: {
      farming: 'کشاورزی، جنگل و ماهیگیری',
      mining: 'معدن',
      manufacturing: 'تولید و صنعت',
      energy: 'انرژی، آب و پسماند',
      construction: 'ساختمان‌سازی',
      trade: 'خرید و فروش',
      transport: 'حمل‌ونقل و انبار',
      food: 'اقامت و غذا',
      media: 'نشر و رسانه',
      tech: 'فناوری اطلاعات و مخابرات',
      finance: 'مالی و بیمه',
      property: 'املاک',
      professional: 'خدمات تخصصی و فنی',
      support: 'خدمات پشتیبانی',
      public: 'ادارهٔ عمومی',
      education: 'آموزش',
      health: 'سلامت و مددکاری',
      culture: 'هنر و تفریح',
      services: 'خدمات دیگر',
      unknown: 'رشته ثبت نشده',
    },
  },
}
