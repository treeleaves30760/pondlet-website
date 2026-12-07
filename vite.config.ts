import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { LOCALE_KEYS, LOCALES, type Locale } from './src/i18n/locales'
import { en } from './src/i18n/messages/en'
import { zhTW } from './src/i18n/messages/zh-TW'
import { breakSource } from './src/i18n/zhbreak'
import { jsonLd, jsonLdText, sitemapXml } from './src/seo'

const MESSAGES: Record<Locale, { meta: { title: string; description: string; ogAlt: string } }> = { en, 'zh-TW': zhTW }

const outDir = fileURLToPath(new URL('./dist', import.meta.url))

/** What the visitor sees is made from these paths; a change anywhere else (tests, workflows, README) does not change the pages. */
const PAGE_SOURCES = ['src', 'public', 'index.html']

/**
 * The sitemap's `lastmod`: SOURCE_DATE_EPOCH when set, otherwise the date (UTC) of the last commit
 * that changed what the pages are made from. CI checks out the full history for this, and deploys
 * every commit on main, so it is when the live pages last changed. Without either, `lastmod` is
 * left out rather than invented.
 */
function lastModified(): string | undefined {
  const epoch = process.env.SOURCE_DATE_EPOCH
  if (epoch) return new Date(Number(epoch) * 1000).toISOString().slice(0, 10)
  try {
    // %ct (Unix seconds) rather than %cI: the ISO form carries the committer's offset, so its
    // date part can be a day ahead of UTC.
    const seconds = execFileSync('git', ['log', '-1', '--format=%ct', '--', ...PAGE_SOURCES], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return seconds ? new Date(Number(seconds) * 1000).toISOString().slice(0, 10) : undefined
  } catch {
    return undefined
  }
}

export default defineConfig({
  plugins: [
    vue(),
    // The Chinese copy gets its line-break opportunities here, at build time and in Node, so the
    // prerendered page and the hydrating script carry the same text (src/i18n/zhbreak.ts).
    {
      name: 'zh-breaks',
      enforce: 'pre',
      transform(code, id) {
        if (/[\\/]src[\\/]i18n[\\/]messages[\\/]zh-TW\.ts$/.test(id.split('?')[0] ?? id)) return { code: breakSource(code), map: null }
      },
    },
  ],
  // `HYDRATION_DEBUG=1 npm run build` names every hydration mismatch in the browser console.
  define: process.env.HYDRATION_DEBUG ? { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true' } : {},
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    outDir,
    target: 'es2022',
    modulePreload: { polyfill: false },
    cssCodeSplit: false,
    // CSP font-src and img-src are 'self': never inline fonts or images as data: URIs.
    assetsInlineLimit: 0,
  },
  ssgOptions: {
    formatting: 'minify',
    script: 'defer',
    dirStyle: 'nested',
    // vite-ssg preloads every chunk the prerender touched. All of them are sections hydrated
    // later (or never, see HomePage.vue), so preloading them only competes with the first
    // screen; each is fetched when its section hydrates.
    // The JSON-LD is written here, into the prerendered HTML only: a JSON data block, never
    // executed (so the CSP's script-src does not apply), and kept out of the entry script.
    onPageRendered: (route: string, html: string) => {
      const locale = LOCALE_KEYS.find((key) => LOCALES[key].path.replace(/\/$/, '') === route.replace(/\/$/, ''))
      if (!locale) throw new Error(`no locale for the route ${route}`)
      const block = `<script type="application/ld+json">${jsonLdText(jsonLd(locale, MESSAGES[locale].meta))}</script>`
      return html.replace(/<link rel="modulepreload"[^>]*>/g, '').replace('</head>', `${block}</head>`)
    },
    // Written from the same locale table as the pages' hreflang links, so the two cannot drift.
    onFinished() {
      writeFileSync(join(outDir, 'sitemap.xml'), sitemapXml(lastModified()))
    },
  },
})
