#!/usr/bin/env node
// Measures the hero's boxes in Chrome on the built site and writes test/fixtures/hero-boxes.ts,
// which the label rule (test/tags.test.ts) and the choreography tests read.
//
//   npm run build && node scripts/hero-boxes.mjs
//
// Reduced motion, web fonts loaded, scrolled to the top, at each width the hero is tested at. The
// boxes are measured by the page's own code (src/pond/measure.ts, as HeroSection.vue runs it);
// scripts/first-screen.mjs fails when the page and the fixture part.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'
import { serveDist } from './dist-server.mjs'
import { FIRST_SCREEN_EDGE, measureHeroBoxes } from '../src/pond/measure.ts'

/** The widths the hero is tested at, and the screen each is measured on. */
export const HERO_SCREENS = [[360, 800], [390, 844], [768, 1024], [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]]
/** Below this width the pond is a picture of its own, not the first screen's water (HeroSection.vue). */
export const WIDE = 1100

/** The hero's boxes on an open page, measured by the page's own code. */
export async function heroBoxesOf(page, width) {
  return page.evaluate(`(${measureHeroBoxes.toString()})(document.querySelector('.hero'), ${width >= WIDE}, ${FIRST_SCREEN_EDGE})`)
}

/** Keeps only the boxes that lie over the pond (below 1100 px the words and the panel sit above and below it). */
export function overPond(boxes) {
  const on = (r) => r.x < boxes.box.w && r.y < boxes.box.h && r.x + r.w > 0 && r.y + r.h > 0
  return { ...boxes, keepOut: boxes.keepOut.filter(on), ink: boxes.ink.filter(on) }
}

async function main() {
  const server = await serveDist()
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
  const out = { '/': [], '/zh-tw/': [] }
  try {
    for (const path of Object.keys(out)) {
      for (const [w, h] of HERO_SCREENS) {
        const mobile = w < 641
        const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' })
        await page.goto(server.base + path, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
        const b = overPond(await heroBoxesOf(page, w))
        const fmt = (r) => `{ x: ${r.x}, y: ${r.y}, w: ${r.w}, h: ${r.h} }`
        out[path].push(`  ${w}: {\n    box: { w: ${b.box.w}, h: ${b.box.h} },\n    keepOut: [${b.keepOut.map(fmt).join(', ')}],\n    ink: [${b.ink.map(fmt).join(', ')}],\n    visible: ${fmt(b.visible)},\n  },`)
        console.log(`${path} ${w}x${h}: ${b.keepOut.length} keep-out, ${b.ink.length} ink boxes, visible ${fmt(b.visible)}`)
        await page.close()
      }
    }
  } finally {
    await browser.close()
    await server.close()
  }
  const file = `/**
 * The hero's pond box and the boxes laid over its water, in CSS pixels from the pond box's top-left
 * corner, by viewport width, for each page. The label rule (test/tags.test.ts), the choreography
 * tests and scripts/tagdebug.ts read them from here.
 *
 * MEASURED in Chrome on the built site by scripts/hero-boxes.mjs (which wrote this file), with the
 * page's own code (src/pond/measure.ts): reduced motion, web fonts loaded, at the top of the page,
 * on screens of ${HERO_SCREENS.map(([w, h]) => `${w} x ${h}`).join(', ')}. Only boxes
 * that lie over the pond are kept (below 1100 px the words and the panel sit above and below it).
 * scripts/first-screen.mjs fails when the page no longer gives these boxes: measure again.
 *
 * - keepOut: the headline, the words and the panel, whole (fish and tags keep clear of them);
 * - ink: what is drawn there line by line (pads and their labels keep clear of it);
 * - visible: the part of the picture that is the first screen, less its margin (tags stay inside).
 */
export type Size = { w: number; h: number }
/** A box in CSS pixels: x, y its top-left corner. */
export type CssBox = { x: number; y: number; w: number; h: number }
type Hero = Record<number, { box: Size; keepOut: CssBox[]; ink: CssBox[]; visible: CssBox }>

/** The English page. */
export const HERO: Hero = {
${out['/'].join('\n')}
}

/** The Chinese page (its headline and words are a little taller). */
export const HERO_ZH: Hero = {
${out['/zh-tw/'].join('\n')}
}

/** Every width the hero is tested at. */
export const HERO_WIDTHS = Object.keys(HERO).map(Number)
`
  await writeFile(new URL('../test/fixtures/hero-boxes.ts', import.meta.url), file)
  console.log('wrote test/fixtures/hero-boxes.ts')
}

if (process.argv[1]?.endsWith('hero-boxes.mjs')) await main()
