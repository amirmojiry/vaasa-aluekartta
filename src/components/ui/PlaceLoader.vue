<script setup lang="ts">
/** A pin looking around a little neighbourhood while something is being fetched. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { useI18n, type AppLanguage } from '@/i18n'

const props = defineProps<{ kind: 'search' | 'profile' }>()
const { language } = useI18n()

/** What is being done takes turns on screen; it is not a measure of progress. */
const STEPS: Record<AppLanguage, Record<'search' | 'profile', string[]>> = {
  en: {
    search: ['Searching for the address…', 'Looking along the streets…', 'Checking house numbers…'],
    profile: [
      'Gathering information about this address…',
      'Looking for shops and bus stops…',
      'Reading neighbourhood figures…',
      'Counting the votes…',
    ],
  },
  fi: {
    search: ['Haetaan osoitetta…', 'Katsellaan katuja…', 'Tarkistetaan talonumeroita…'],
    profile: [
      'Kootaan tietoja osoitteesta…',
      'Etsitään kauppoja ja pysäkkejä…',
      'Luetaan alueen tilastoja…',
      'Lasketaan ääniä…',
    ],
  },
  fa: {
    search: ['در حال جستجوی نشانی…', 'خیابان‌ها را می‌گردیم…', 'پلاک‌ها را بررسی می‌کنیم…'],
    profile: [
      'در حال جمع‌آوری اطلاعات این نشانی…',
      'دنبال فروشگاه و ایستگاه می‌گردیم…',
      'آمار محله را می‌خوانیم…',
      'رأی‌ها را می‌شماریم…',
    ],
  },
}

const step = ref(0)
const steps = computed(() => STEPS[language.value][props.kind])
let timer = 0
onMounted(() => {
  timer = window.setInterval(() => (step.value += 1), 2200)
})
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <div class="place-loader" role="status">
    <svg class="place-loader__scene" viewBox="0 0 220 130" aria-hidden="true">
      <path class="place-loader__street" d="M8 112 H212" />
      <path
        class="place-loader__homes"
        d="M18 112V86l16-13 16 13v26 M62 112V70h26v42 M132 112V80l18-15 18 15v32 M180 112V92h24v20"
      />
      <path class="place-loader__windows" d="M70 80h10 M70 92h10 M29 98h10 M145 94h10 M188 101h8" />
      <ellipse class="place-loader__shadow" cx="110" cy="112" rx="16" ry="4" />
      <g class="place-loader__pin">
        <path d="M110 104c-13-18-20-28-20-39a20 20 0 0 1 40 0c0 11-7 21-20 39Z" />
        <circle cx="110" cy="64" r="7" />
      </g>
    </svg>
    <p :key="step" class="place-loader__text">{{ steps[step % steps.length] }}</p>
  </div>
</template>
