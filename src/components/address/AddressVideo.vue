<script setup lang="ts">
/** Draws the story of an address on a canvas and records it into a video file. */
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

import { useI18n } from '@/i18n'
import {
  drawStory,
  loadVideoFont,
  storySeconds,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from '@/services/videoRender'
import type { Story } from '@/services/videoStory'
import { VIDEO_MESSAGES } from '@/videoI18n'

const props = defineProps<{ story: (hideNumber: boolean) => Story; site: string; page: string }>()
const { language } = useI18n()
const text = computed(() => VIDEO_MESSAGES[language.value])

const TYPES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
const supported =
  typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype

const hideNumber = ref(true)
const recording = ref(false)
const progress = ref(0)
const error = ref('')
const video = ref<{ url: string; file: File } | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
let recorder: MediaRecorder | null = null
let frame = 0

const canShare = computed(
  () => Boolean(video.value) && Boolean(navigator.canShare?.({ files: [video.value!.file] })),
)

function discard(): void {
  if (video.value) URL.revokeObjectURL(video.value.url)
  video.value = null
}

/** Ends a recording without keeping it. */
function stop(message = ''): void {
  cancelAnimationFrame(frame)
  document.removeEventListener('visibilitychange', hidden)
  if (recorder) {
    recorder.ondataavailable = null
    recorder.onstop = null
    if (recorder.state !== 'inactive') recorder.stop()
    recorder.stream.getTracks().forEach((track) => track.stop())
    recorder = null
  }
  recording.value = false
  error.value = message
}

// Browsers stop drawing hidden pages, which would freeze the video.
function hidden(): void {
  if (document.hidden) stop(text.value.interrupted)
}

async function record(): Promise<void> {
  discard()
  error.value = ''
  progress.value = 0
  recording.value = true
  await Promise.all([nextTick(), loadVideoFont()])
  const element = canvas.value
  const ctx = element?.getContext('2d')
  if (!recording.value || !element || !ctx) return
  try {
    const story = props.story(hideNumber.value)
    const total = storySeconds(story)
    drawStory(ctx, story, 0)
    const type = TYPES.find((item) => MediaRecorder.isTypeSupported(item))
    const chunks: Blob[] = []
    recorder = new MediaRecorder(element.captureStream(30), {
      mimeType: type,
      videoBitsPerSecond: 4_000_000,
    })
    recorder.ondataavailable = (event) => chunks.push(event.data)
    recorder.onerror = () => stop(text.value.failed)
    recorder.onstop = () => {
      const mime = (recorder?.mimeType || type || 'video/webm').split(';')[0]!
      const file = new File(chunks, `finland-address.${mime.includes('mp4') ? 'mp4' : 'webm'}`, {
        type: mime,
      })
      stop()
      if (file.size) video.value = { url: URL.createObjectURL(file), file }
      else error.value = text.value.failed
    }
    document.addEventListener('visibilitychange', hidden)
    recorder.start(1000)
    const start = performance.now()
    const tick = (now: number) => {
      const seconds = Math.max(0, (now - start) / 1000)
      drawStory(ctx, story, seconds)
      progress.value = Math.min(100, Math.round((seconds / total) * 100))
      if (seconds < total) frame = requestAnimationFrame(tick)
      else recorder?.stop()
    }
    frame = requestAnimationFrame(tick)
  } catch {
    stop(text.value.failed)
  }
}

async function share(): Promise<void> {
  if (!video.value) return
  try {
    await navigator.share({
      files: [video.value.file],
      // The page address holds the exact spot.
      text: `${text.value.shareText}\n${hideNumber.value ? props.site : props.page}`,
    })
  } catch {
    // Closing the share sheet is not an error.
  }
}

onBeforeUnmount(() => {
  stop()
  discard()
})
</script>

<template>
  <section class="address-card address-video" aria-labelledby="video-title">
    <h2 id="video-title"><span aria-hidden="true">🎬 </span>{{ text.title }}</h2>
    <p>{{ text.intro }}</p>
    <p v-if="!supported" role="status">{{ text.unsupported }}</p>
    <template v-else>
      <label class="address-video__option">
        <!-- prettier-ignore -->
        <input v-model="hideNumber" type="checkbox" :disabled="recording" @change="discard">
        <span>
          {{ text.hideNumber }}
          <small>{{ text.hideNumberNote }}</small>
        </span>
      </label>
      <div class="address-video__actions">
        <button v-if="!recording" type="button" @click="record">
          {{ video ? text.again : text.create }}
        </button>
        <button v-else type="button" @click="stop()">{{ text.cancel }}</button>
        <template v-if="video">
          <button v-if="canShare" type="button" @click="share">{{ text.share }}</button>
          <a :href="video.url" :download="video.file.name">{{ text.save }}</a>
        </template>
      </div>
      <p v-if="recording" role="status">
        {{ text.recording }} <bdi>{{ progress }}%</bdi> · {{ text.stayHere }}
      </p>
      <p v-if="error" role="alert">{{ error }}</p>
      <canvas
        v-show="recording"
        ref="canvas"
        class="address-video__screen"
        :width="VIDEO_WIDTH"
        :height="VIDEO_HEIGHT"
        :aria-label="text.preview"
      />
      <video
        v-if="video"
        class="address-video__screen"
        :src="video.url"
        :aria-label="text.preview"
        controls
        playsinline
      />
    </template>
  </section>
</template>
