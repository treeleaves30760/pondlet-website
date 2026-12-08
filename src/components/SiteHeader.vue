<script setup lang="ts">
/**
 * The header: the brand, the section you are in (at every width), and the way around. From
 * 900 px the sections are a row of links; below, they sit in a menu with the language and the
 * theme. The menu is a <details>, so it opens without script too; with script it also closes
 * when a link is taken, on Escape, and when focus leaves it.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import KoiMark from './KoiMark.vue'
import { site } from '@/content/site'
import { LOCALES, useI18n } from '@/i18n'

const { t, locale } = useI18n()
const other = computed(() => (locale === 'en' ? LOCALES['zh-TW'] : LOCALES.en))
const otherLang = computed(() => (locale === 'en' ? 'zh-Hant-TW' : 'en'))
const links = computed(() => [
  { id: 'team', label: t.header.links.team },
  { id: 'delivery', label: t.header.links.delivery },
  { id: 'screens', label: t.header.links.screens },
  { id: 'start', label: t.header.links.start },
  { id: 'graduate', label: t.header.links.graduate },
  { id: 'status', label: t.header.links.status },
])

/** The section whose top has passed a line a third of the way down the screen. */
const current = ref<string | null>(null)
const currentLabel = computed(() => links.value.find((l) => l.id === current.value)?.label ?? '')
/** The other language, at the same place: the section you are in travels as its anchor. */
const otherHref = computed(() => (current.value ? `${other.value.path}#${current.value}` : other.value.path))
const menu = ref<HTMLDetailsElement | null>(null)
/** The theme in force: the visitor's choice, else the system's. */
const dark = ref(false)

function measure() {
  const line = window.innerHeight / 3
  let found: string | null = null
  for (const l of links.value) {
    const el = document.getElementById(l.id)
    if (el && el.getBoundingClientRect().top <= line) found = l.id
  }
  current.value = found
}

let frame = 0
function onScroll() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    measure()
  })
}

function closeMenu() {
  if (menu.value) menu.value.open = false
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && menu.value?.open) {
    closeMenu()
    menu.value.querySelector('summary')?.focus()
  }
}

function toggleTheme() {
  dark.value = !dark.value
  const theme = dark.value ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem('pondlet-theme', theme)
  } catch {
    // Storage may be off; the choice then lasts for this page.
  }
}

onMounted(() => {
  const chosen = document.documentElement.dataset.theme
  dark.value = chosen ? chosen === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
  measure()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  document.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  document.removeEventListener('keydown', onKey)
  cancelAnimationFrame(frame)
})
</script>

<template>
  <header class="site-header">
    <div class="wrap bar">
      <a class="brand" href="#top" :aria-label="t.header.home">
        <KoiMark />
        <span class="word">pondlet</span>
      </a>
      <p v-if="current" class="where">
        <span class="visually-hidden">{{ t.header.now }}: </span>
        <span class="where-name">{{ currentLabel }}</span>
      </p>
      <nav class="sections" :aria-label="t.header.nav">
        <a v-for="link in links" :key="link.id" :href="`#${link.id}`" :aria-current="current === link.id ? 'location' : undefined">{{ link.label }}</a>
      </nav>
      <div class="end">
        <a class="lang" :href="otherHref" :hreflang="other.hreflang" :lang="otherLang" :aria-label="t.header.switchLabel">{{ t.header.switchTo }}</a>
        <button type="button" class="theme icon" :aria-pressed="dark" :aria-label="t.header.darkTheme" :title="t.header.darkTheme" @click="toggleTheme">
          <svg class="sun" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="3.6" /><path d="M10 1.8v2.4M10 15.8v2.4M1.8 10h2.4M15.8 10h2.4M4.2 4.2l1.7 1.7M14.1 14.1l1.7 1.7M4.2 15.8l1.7-1.7M14.1 5.9l1.7-1.7" /></svg>
          <svg class="moon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M15.6 12.9A6.6 6.6 0 0 1 7.1 4.4a6.6 6.6 0 1 0 8.5 8.5z" /></svg>
        </button>
        <a class="source" :href="site.repo" :aria-label="t.header.sourceLabel">
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
          <span>{{ t.header.source }}</span>
        </a>
      </div>
      <details ref="menu" class="menu" @focusout="(e: FocusEvent) => { if (!menu?.contains(e.relatedTarget as Node | null)) closeMenu() }">
        <summary>
          <span class="burger" aria-hidden="true"><span /><span /><span /></span>
          {{ t.header.menu }}
        </summary>
        <div class="menu-panel">
          <nav :aria-label="t.header.nav">
            <a v-for="link in links" :key="link.id" :href="`#${link.id}`" :aria-current="current === link.id ? 'location' : undefined" @click="closeMenu">{{ link.label }}</a>
          </nav>
          <div class="menu-end">
            <a class="lang" :href="otherHref" :hreflang="other.hreflang" :lang="otherLang" :aria-label="t.header.switchLabel">{{ t.header.switchTo }}</a>
            <button type="button" class="theme" :aria-pressed="dark" @click="toggleTheme">
              <svg class="sun" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="3.6" /><path d="M10 1.8v2.4M10 15.8v2.4M1.8 10h2.4M15.8 10h2.4M4.2 4.2l1.7 1.7M14.1 14.1l1.7 1.7M4.2 15.8l1.7-1.7M14.1 5.9l1.7-1.7" /></svg>
              <svg class="moon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M15.6 12.9A6.6 6.6 0 0 1 7.1 4.4a6.6 6.6 0 1 0 8.5 8.5z" /></svg>
              <span>{{ t.header.darkTheme }}</span>
            </button>
            <a class="source" :href="site.repo" :aria-label="t.header.sourceLabel">{{ t.header.source }}</a>
          </div>
        </div>
      </details>
    </div>
  </header>
</template>

<style scoped>
/* The header is the pond's near edge: water-dark in both themes, like the first screen. */
.site-header {
  --bg: #0b2a27;
  --ink: #eef5f1;
  --ink-2: #c9dcd5;
  --ink-3: #abc5bd;
  --line: #24514b;
  --teal-ink: #9fdccf;

  color-scheme: dark;
  color: var(--ink);
  position: sticky;
  top: 0;
  z-index: 10;
  background: color-mix(in oklab, var(--bg) 88%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid color-mix(in oklab, var(--line) 70%, transparent);
}

.bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 3.75rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 2.75rem;
  color: var(--ink);
  text-decoration: none;
}

.word {
  font-size: 1.28rem;
  font-weight: 700;
  font-variation-settings: 'CASL' 1, 'MONO' 0;
  letter-spacing: -0.01em;
  font-family: 'Recursive Pond', 'Recursive Fallback', system-ui, sans-serif;
}

/* The section you are in, beside the name: a lily pad and the section's name. */
.where {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin-left: -0.6rem;
  color: var(--teal-ink);
  font-size: var(--step--1);
  font-weight: 600;
  white-space: nowrap;
  min-width: 0;
}

.where::before {
  content: '';
  flex: none;
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  background: conic-gradient(from 20deg, transparent 0 28deg, #6fae7f 28deg 360deg);
}

.sections {
  display: flex;
  gap: clamp(0.7rem, 0.2rem + 1vw, 1.8rem);
  margin-left: auto;
}

.sections a,
.lang,
.source,
.theme {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  color: var(--ink-2);
  text-decoration: none;
  font-size: var(--step--1);
  font-weight: 500;
}

.sections a[aria-current='location'] {
  color: var(--ink);
  text-decoration: underline;
  text-decoration-color: #6fae7f;
  text-decoration-thickness: 2px;
  text-underline-offset: 0.45em;
}

.sections a:hover,
.lang:hover,
.source:hover,
.theme:hover {
  color: var(--ink);
  text-decoration: underline;
}

/*
 * The theme is a switch named "Dark theme" (aria-pressed): its name never changes, so its width
 * never does. The icon shows the theme in force, by CSS from the first paint (before the header
 * is hydrated): a sun on the light page, a moon on the dark one.
 */
.theme {
  gap: 0.5rem;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  font: inherit;
  font-size: var(--step--1);
}

.theme.icon {
  justify-content: center;
  width: 2.75rem;
  margin-inline: -0.55rem;
  border-radius: 999px;
}

.theme svg {
  flex: none;
  width: 1.15rem;
  height: 1.15rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}

.theme .sun circle {
  fill: currentColor;
  stroke: none;
}

.theme .moon {
  display: none;
  fill: currentColor;
  stroke: none;
}

:root[data-theme='dark'] .theme .moon {
  display: block;
}

:root[data-theme='dark'] .theme .sun {
  display: none;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .theme .moon {
    display: block;
  }

  :root:not([data-theme='light']) .theme .sun {
    display: none;
  }
}

.menu:not([open]) .menu-panel {
  display: none;
}

.end {
  display: flex;
  align-items: center;
  gap: 1.1rem;
}

.lang:lang(zh-Hant-TW) {
  /* The English page shows its one Chinese word in the system's face, so it never loads the Chinese fonts. */
  font-family: 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans TC', sans-serif;
}

.source {
  gap: 0.45rem;
}

.source svg {
  width: 1.05rem;
  height: 1.05rem;
  fill: currentColor;
}

.menu {
  display: none;
  margin-left: auto;
}

.menu summary {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 2.75rem;
  padding: 0 0.9rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  list-style: none;
  font-size: var(--step--1);
  font-weight: 600;
  color: var(--ink);
}

.menu summary::-webkit-details-marker {
  display: none;
}

.burger {
  display: grid;
  gap: 3px;
}

.burger span {
  display: block;
  width: 14px;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
}

.menu-panel {
  position: absolute;
  right: var(--gutter);
  left: var(--gutter);
  top: calc(100% + 0.4rem);
  display: grid;
  gap: 0.6rem;
  padding: 0.6rem 1rem 0.8rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--bg);
  box-shadow: 0 18px 40px -18px rgb(0 0 0 / 0.6);
}

.menu-panel nav {
  display: grid;
}

.menu-panel nav a {
  display: flex;
  align-items: center;
  min-height: 2.9rem;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  font-size: var(--step-0);
  font-weight: 600;
  text-decoration: none;
}

.menu-panel nav a[aria-current='location'] {
  color: var(--teal-ink);
}

.menu-end {
  display: flex;
  flex-wrap: wrap;
  gap: 0 1.4rem;
}

@media (max-width: 1239px) {
  .source span {
    display: none;
  }
}

/*
 * The right-hand group keeps one width while the fonts arrive (it holds the language, the theme
 * switch and Source), so the row of section links beside it does not move when Recursive swaps in.
 */
@media (min-width: 1240px) {
  .end {
    min-width: 11.8rem;
    justify-content: flex-end;
  }
}

@media (max-width: 1099px) {
  .sections,
  .end {
    display: none;
  }

  .menu {
    display: block;
  }
}
</style>
