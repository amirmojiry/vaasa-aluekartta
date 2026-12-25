<script setup lang="ts">
/** Questions an address search answers, one after another under the search box. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { useI18n, type AppLanguage } from '@/i18n'

const EXAMPLES: Record<AppLanguage, string[]> = {
  en: [
    'What do homes at this address rent for?',
    'Is this a young neighbourhood or an old one?',
    'How far is the nearest supermarket?',
    'How is this building heated?',
    'How did this area vote?',
    'Which languages do the neighbours speak?',
    'Is there a day care or school within walking distance?',
  ],
  fi: [
    'Millä hinnalla täällä asuntoja vuokrataan?',
    'Onko tämä nuorten vai vanhojen asuinalue?',
    'Kuinka kaukana on lähin ruokakauppa?',
    'Miten tämä talo lämpiää?',
    'Miten täällä äänestettiin?',
    'Mitä kieliä naapurit puhuvat?',
    'Onko päiväkoti tai koulu kävelymatkan päässä?',
  ],
  fa: [
    'خانه‌های این نشانی به چه قیمتی اجاره داده می‌شوند؟',
    'اینجا محله‌ای جوان است یا سالمند؟',
    'نزدیک‌ترین سوپرمارکت چقدر فاصله دارد؟',
    'این ساختمان با چه چیزی گرم می‌شود؟',
    'مردم این منطقه به چه حزبی رأی داده‌اند؟',
    'همسایه‌ها به چه زبان‌هایی حرف می‌زنند؟',
    'مهدکودک یا مدرسه پیاده در دسترس است؟',
  ],
}

const { language } = useI18n()
const index = ref(0)
const examples = computed(() => EXAMPLES[language.value])
let timer = 0
onMounted(() => {
  timer = window.setInterval(() => (index.value += 1), 3200)
})
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <div class="examples">
    <Transition name="examples">
      <p :key="index % examples.length">{{ examples[index % examples.length] }}</p>
    </Transition>
  </div>
</template>
