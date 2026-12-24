import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { configDefaults, defineConfig } from 'vitest/config'

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/vaasa-aluekartta/' : '/',
  define: { 'import.meta.env.APP_VERSION': JSON.stringify(version) },
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    css: true,
    globals: true,
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
}))
