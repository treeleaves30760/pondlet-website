// Both languages, registered: the pages load only their own (src/i18n/index.ts).
import '@/i18n/all'
import { createHead } from '@unhead/vue/client'
import { config } from '@vue/test-utils'
import type { App } from 'vue'

// The page calls useHead(), which needs a head instance; vite-ssg provides one at build time,
// so tests install a fresh one per mounted app.
config.global.plugins.push({ install: (app: App) => app.use(createHead()) })
