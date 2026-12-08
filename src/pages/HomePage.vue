<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { defineAsyncComponent, hydrateOnIdle, hydrateOnInteraction, hydrateOnVisible, onMounted, type HydrationStrategy } from 'vue'
import HeroSection from '@/components/HeroSection.vue'

/*
 * Only the parts that move or answer the visitor are hydrated, and only when needed: the pond
 * at once; the team section and graduation when they come into view; the copy buttons on first
 * use. Sections that are text and pictures are never hydrated, so their code (and the captures
 * they show) is never downloaded: the prerendered HTML is all they need.
 */
const never: HydrationStrategy = () => {}
// The header shows where you are and holds the menu, so it is hydrated once the page is idle.
const SiteHeader = defineAsyncComponent({ loader: () => import('@/components/SiteHeader.vue'), hydrate: hydrateOnIdle(2000) })
const TeamSection = defineAsyncComponent({ loader: () => import('@/components/TeamSection.vue'), hydrate: hydrateOnVisible({ rootMargin: '200px' }) })
const DeliverySection = defineAsyncComponent({ loader: () => import('@/components/DeliverySection.vue'), hydrate: hydrateOnVisible({ rootMargin: '300px' }) })
const ScreensSection = defineAsyncComponent({ loader: () => import('@/components/ScreensSection.vue'), hydrate: never })
// Try it: on first use, or at once when the address names one of its steps (#step-run), on load
// or later, so its counter and selected tab follow the address (CSS alone shows only the step).
const onUseOrStep: HydrationStrategy = (hydrate, forEach) => {
  const named = () => location.hash.startsWith('#step-')
  if (named()) {
    hydrate()
    return
  }
  const onHash = () => {
    if (!named()) return
    teardown()
    hydrate()
  }
  window.addEventListener('hashchange', onHash)
  const stopUse = hydrateOnInteraction(['click', 'focusin'])(() => {
    teardown()
    hydrate()
  }, forEach)
  function teardown() {
    window.removeEventListener('hashchange', onHash)
    stopUse?.()
  }
  return teardown
}
const StartSection = defineAsyncComponent({ loader: () => import('@/components/StartSection.vue'), hydrate: onUseOrStep })
const GraduateSection = defineAsyncComponent({ loader: () => import('@/components/GraduateSection.vue'), hydrate: hydrateOnVisible({ rootMargin: '200px' }) })
const StatusSection = defineAsyncComponent({ loader: () => import('@/components/StatusSection.vue'), hydrate: never })
const SiteFooter = defineAsyncComponent({ loader: () => import('@/components/SiteFooter.vue'), hydrate: never })
import { fontPreloads } from '@/fonts'
import { DEFAULT_LOCALE, LOCALE_KEYS, LOCALES, provideI18n, type Locale } from '@/i18n'
import { absoluteUrl, alternates, ogImages } from '@/seo'

const props = withDefaults(defineProps<{ locale?: Locale }>(), { locale: DEFAULT_LOCALE })
const { t, info } = provideI18n(props.locale)

// The Chinese page's other characters, once the first screen is drawn (fonts-rest.ts; a chunk
// of its own, so the English page and the entry script do not carry its ranges).
onMounted(() => {
  if (props.locale !== 'en') void import('@/fonts-rest').then((m) => m.scheduleRestFonts())
})

const pageUrl = absoluteUrl(info.path)
const og = ogImages[props.locale]
const image = absoluteUrl(og.path)

useHead({
  title: t.meta.title,
  htmlAttrs: { lang: info.htmlLang },
  link: [
    { rel: 'canonical', href: pageUrl },
    ...alternates().map((a) => ({ rel: 'alternate', hreflang: a.hreflang, href: a.href })),
    ...fontPreloads(props.locale),
  ],
  meta: [
    { name: 'description', content: t.meta.description },
    { name: 'robots', content: 'index, follow, max-image-preview:large' },
    { name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#e6eae3' },
    { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#0a1918' },
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: 'pondlet' },
    { property: 'og:title', content: t.meta.title },
    { property: 'og:description', content: t.meta.description },
    { property: 'og:url', content: pageUrl },
    { property: 'og:image', content: image },
    { property: 'og:image:type', content: og.type },
    { property: 'og:image:width', content: String(og.width) },
    { property: 'og:image:height', content: String(og.height) },
    { property: 'og:image:alt', content: t.meta.ogAlt },
    { property: 'og:locale', content: info.ogLocale },
    ...LOCALE_KEYS.filter((key) => key !== props.locale).map((key) => ({ property: 'og:locale:alternate', content: LOCALES[key].ogLocale })),
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: t.meta.title },
    { name: 'twitter:description', content: t.meta.description },
    { name: 'twitter:image', content: image },
    { name: 'twitter:image:alt', content: t.meta.ogAlt },
  ],
  // The JSON-LD block is added to the prerendered HTML by the build (vite.config.ts), so its
  // code and text stay out of the entry script.
})
</script>

<template>
  <a class="skip-link" href="#main">{{ t.skip }}</a>
  <SiteHeader />
  <!-- tabindex -1: the skip link moves focus into main (not only the next Tab's starting point). -->
  <main id="main" tabindex="-1">
    <HeroSection />
    <TeamSection />
    <DeliverySection />
    <ScreensSection />
    <StartSection />
    <GraduateSection />
    <StatusSection />
  </main>
  <SiteFooter />
</template>

<style scoped>
/* main takes focus only from the skip link; the link's own ring has shown where focus went. */
main:focus {
  outline: none;
}
</style>
