import type { AppLanguage } from '@/i18n'

export interface VideoMessages {
  title: string
  intro: string
  create: string
  again: string
  cancel: string
  recording: string
  stayHere: string
  hideNumber: string
  hideNumberNote: string
  save: string
  share: string
  shareText: string
  unsupported: string
  interrupted: string
  failed: string
  preview: string
  kicker: string
  nearby: string
  minutes: (value: string) => string
  highlights: string
  outro: string
  sources: string
  music: string
  noMusic: string
  listen: string
  stopListening: string
  tracks: Record<'folk' | 'news' | 'calm' | 'bright' | 'winter', string>
  finland: string
}

export const VIDEO_MESSAGES: Record<AppLanguage, VideoMessages> = {
  en: {
    title: 'Video of this address',
    intro: 'A short vertical video of what living here is like, to save or share.',
    create: 'Make the video',
    again: 'Make it again',
    cancel: 'Cancel',
    recording: 'Making the video',
    stayHere: 'It takes under a minute. Keep this page open.',
    hideNumber: 'Leave out the house number',
    hideNumberNote: 'The exact spot is not marked and the link is to the front page.',
    save: 'Save',
    share: 'Share',
    shareText: 'What it is like to live here',
    unsupported: 'This browser cannot make video files. Try a newer Chrome or Safari.',
    interrupted: 'The video was stopped because the page was hidden. Please try again.',
    failed: 'The video could not be made in this browser.',
    preview: 'Video preview',
    kicker: 'Living at this address',
    nearby: 'Daily life nearby',
    minutes: (value) => `${value} min walk`,
    highlights: 'What is special here',
    outro: 'Look up your own address',
    sources: 'Sources',
    music: 'Music',
    noMusic: 'No music',
    listen: 'Listen',
    stopListening: 'Stop',
    tracks: {
      folk: 'Finnish folk waltz',
      news: 'News',
      calm: 'Calm',
      bright: 'Cheerful',
      winter: 'Winter bells',
    },
    finland: 'Finland',
  },
  fi: {
    title: 'Video tästä osoitteesta',
    intro: 'Lyhyt pystyvideo asumisesta täällä, tallennettavaksi tai jaettavaksi.',
    create: 'Tee video',
    again: 'Tee uudelleen',
    cancel: 'Peruuta',
    recording: 'Videota tehdään',
    stayHere: 'Se kestää alle minuutin. Pidä sivu auki.',
    hideNumber: 'Jätä talon numero pois',
    hideNumberNote: 'Tarkkaa paikkaa ei merkitä, ja linkki vie etusivulle.',
    save: 'Tallenna',
    share: 'Jaa',
    shareText: 'Millaista täällä on asua',
    unsupported: 'Tämä selain ei osaa tehdä videotiedostoja. Kokeile uudempaa Chromea tai Safaria.',
    interrupted: 'Video keskeytettiin, koska sivu piilotettiin. Yritä uudelleen.',
    failed: 'Videota ei voitu tehdä tässä selaimessa.',
    preview: 'Videon esikatselu',
    kicker: 'Asuminen tässä osoitteessa',
    nearby: 'Arki lähellä',
    minutes: (value) => `${value} min kävellen`,
    highlights: 'Mikä täällä on erityistä',
    outro: 'Katso oma osoitteesi',
    sources: 'Lähteet',
    music: 'Musiikki',
    noMusic: 'Ei musiikkia',
    listen: 'Kuuntele',
    stopListening: 'Lopeta',
    tracks: {
      folk: 'Kansanvalssi',
      news: 'Uutiset',
      calm: 'Rauhallinen',
      bright: 'Iloinen',
      winter: 'Talven kellot',
    },
    finland: 'Suomi',
  },
  fa: {
    title: 'ویدیوی این نشانی',
    intro: 'یک ویدیوی کوتاه عمودی از زندگی در اینجا، برای ذخیره یا اشتراک.',
    create: 'ساخت ویدیو',
    again: 'ساخت دوباره',
    cancel: 'لغو',
    recording: 'در حال ساخت ویدیو',
    stayHere: 'کمتر از یک دقیقه طول می‌کشد. این صفحه را باز نگه دارید.',
    hideNumber: 'پلاک را نشان نده',
    hideNumberNote: 'نقطهٔ دقیق علامت‌گذاری نمی‌شود و لینک به صفحهٔ اول می‌رود.',
    save: 'ذخیره',
    share: 'اشتراک',
    shareText: 'زندگی در اینجا چطور است',
    unsupported: 'این مرورگر نمی‌تواند فایل ویدیو بسازد. Chrome یا Safari جدیدتر را امتحان کنید.',
    interrupted: 'چون صفحه پنهان شد، ساخت ویدیو متوقف شد. دوباره امتحان کنید.',
    failed: 'ساخت ویدیو در این مرورگر ممکن نشد.',
    preview: 'پیش‌نمایش ویدیو',
    kicker: 'زندگی در این نشانی',
    nearby: 'زندگی روزمره در نزدیکی',
    minutes: (value) => `${value} دقیقه پیاده`,
    highlights: 'چه چیزی اینجا خاص است',
    outro: 'نشانی خودتان را ببینید',
    sources: 'منبع‌ها',
    music: 'موسیقی',
    noMusic: 'بدون موسیقی',
    listen: 'گوش دادن',
    stopListening: 'توقف',
    tracks: {
      folk: 'والس محلی فنلاندی',
      news: 'شبیه اخبار',
      calm: 'آرام',
      bright: 'شاد',
      winter: 'زنگ‌های زمستانی',
    },
    finland: 'فنلاند',
  },
}
