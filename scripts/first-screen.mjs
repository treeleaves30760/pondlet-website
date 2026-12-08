#!/usr/bin/env node
// The first screen, held geometrically in a real browser against the built site (`dist/`).
//
//   npm run build && npm run test:screen
//
// At every size below, in both languages, still (reduced motion):
// - on a wide screen the replay's panel (its caption and controls included) ends at least 48 px
//   above the fold, and its transcript shows a whole number of lines; at 768 × 1024 the lede and
//   both buttons are above the fold; nothing in the header reaches past the screen's edge;
// - the replay's chapter tabs: each tab's words inside the tab, every tab inside the panel's head
//   (its content box), and at least TAB_GAP px between neighbouring tabs;
// - the pads and their labels keep clear of what is drawn over the water (the headline's lines,
//   the lede's, the buttons, the status line and its link, the panel);
// - the page gives the hero's pond the boxes test/fixtures/hero-boxes.ts holds (else measure
//   again: node scripts/hero-boxes.mjs).
// Then the replay, played in real time through one whole loop at every size and in both
// languages: every tag stays inside the visible first screen (the picture's part of the screen
// between the header and the fold, FIRST_SCREEN_EDGE px in from its edges, src/pond/measure.ts).
// Uses the Chrome already installed (scripts/chrome.mjs); serves `dist/` itself on a free local port.
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'
import { serveDist } from './dist-server.mjs'
import { heroBoxesOf, HERO_SCREENS, overPond } from './hero-boxes.mjs'
import { HERO, HERO_ZH } from '../test/fixtures/hero-boxes.ts'

const FOLD_ROOM = 48
/** The least room between two chapter tabs, in CSS pixels. */
const TAB_GAP = 6
/** How far the page's boxes may lie from the fixture's before the fixture is out of date. */
const FIXTURE_SLACK = 2
/** One loop of the replay is 47.8 s (src/content/replay.ts): watched for a little longer. */
const LOOP_MS = 50_000
/** Replays watched at once (each in its own page). */
const AT_ONCE = 4

const { base, close } = await serveDist()
const failures = []
const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
const PATHS = ['/', '/zh-tw/']

function samebox(a, b) {
  return Math.abs(a.x - b.x) <= FIXTURE_SLACK && Math.abs(a.y - b.y) <= FIXTURE_SLACK && Math.abs(a.w - b.w) <= FIXTURE_SLACK && Math.abs(a.h - b.h) <= FIXTURE_SLACK
}

try {
  for (const path of PATHS) {
    for (const [w, h] of HERO_SCREENS) {
      const mobile = w < 641
      const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' })
      await page.goto(base + path, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      const r = await page.evaluate((tabGap) => {
        const box = (s) => document.querySelector(s).getBoundingClientRect()
        const t = document.querySelector('.hero .transcript')
        const cw = document.documentElement.clientWidth
        const header = [...document.querySelectorAll('.site-header, .site-header *')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height && (b.right > cw + 0.5 || b.left < -0.5)).length
        // The chapter tabs.
        const tabs = []
        const head = document.querySelector('.hero .dock-head')
        const hs = getComputedStyle(head)
        const hr = head.getBoundingClientRect()
        const content = {
          left: hr.left + parseFloat(hs.borderLeftWidth) + parseFloat(hs.paddingLeft),
          right: hr.right - parseFloat(hs.borderRightWidth) - parseFloat(hs.paddingRight),
          top: hr.top + parseFloat(hs.borderTopWidth) + parseFloat(hs.paddingTop),
          bottom: hr.bottom - parseFloat(hs.borderBottomWidth) - parseFloat(hs.paddingBottom),
        }
        const rects = [...document.querySelectorAll('.hero .chapter')].map((tab) => {
          const name = tab.querySelector('.chapter-title').textContent
          const b = tab.getBoundingClientRect()
          if (tab.scrollWidth > tab.clientWidth) tabs.push(`tab "${name}": its words are ${tab.scrollWidth - tab.clientWidth} px wider than the tab`)
          const range = document.createRange()
          range.selectNodeContents(tab)
          for (const run of [...range.getClientRects()].filter((q) => q.width > 0.5)) {
            if (run.left < b.left + 0.5 || run.right > b.right - 0.5 || run.top < b.top - 0.5 || run.bottom > b.bottom + 0.5) {
              tabs.push(`tab "${name}": its words reach past the tab (${Math.round(run.left - b.left)}..${Math.round(run.right - b.left)} of ${Math.round(b.width)} px)`)
              break
            }
          }
          if (b.left < content.left - 0.5 || b.right > content.right + 0.5 || b.top < content.top - 0.5 || b.bottom > content.bottom + 0.5) tabs.push(`tab "${name}": outside the panel's head (${Math.round(b.left - content.left)}, ${Math.round(content.right - b.right)} px in from its sides)`)
          return { name, b }
        })
        let tightest = Infinity
        rects.forEach((a, i) => {
          rects.forEach((c, j) => {
            if (j <= i) return
            // Neighbours side by side, or one above the other: the room between them.
            const across = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top) > 0
            const along = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left) > 0
            const gap = across ? Math.max(c.b.left - a.b.right, a.b.left - c.b.right) : along ? Math.max(c.b.top - a.b.bottom, a.b.top - c.b.bottom) : Infinity
            tightest = Math.min(tightest, gap)
            if (gap < tabGap - 0.01) tabs.push(`tabs "${a.name}" and "${c.name}": ${gap.toFixed(1)} px apart (at least ${tabGap})`)
          })
        })
        return { dock: box('.hero .dock').bottom, actions: box('.hero .actions').bottom, lines: t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight), header, over: document.documentElement.scrollWidth - cw, tabs, tightest }
      }, TAB_GAP)
      const where = `${path} ${w}x${h}`
      console.log(`${where}: panel ends ${Math.round(r.dock)} (${Math.round(h - r.dock)} px above the fold), buttons end ${Math.round(r.actions)}, ${r.lines.toFixed(2)} lines, tabs at least ${r.tightest.toFixed(1)} px apart`)
      if (w >= 1100 && h - r.dock < FOLD_ROOM) failures.push(`${where}: the panel ends ${Math.round(h - r.dock)} px above the fold (at least ${FOLD_ROOM})`)
      if (w >= 641 && w < 1100 && r.actions > h) failures.push(`${where}: the buttons end below the fold (${Math.round(r.actions)})`)
      if (Math.abs(r.lines - Math.round(r.lines)) > 0.02) failures.push(`${where}: the transcript shows ${r.lines.toFixed(2)} lines, not a whole number`)
      if (r.header) failures.push(`${where}: ${r.header} element(s) of the header reach past the screen's edge`)
      if (r.over > 0) failures.push(`${where}: the page is ${r.over} px wider than the screen`)
      for (const t of r.tabs) failures.push(`${where}: ${t}`)

      // The hero's boxes: the fixture the tests read, and the pads against what is drawn.
      const boxes = overPond(await heroBoxesOf(page, w))
      const fixture = (path === '/' ? HERO : HERO_ZH)[w]
      const parts = fixture && samebox({ x: 0, y: 0, ...fixture.box }, { x: 0, y: 0, ...boxes.box }) && ['keepOut', 'ink'].every((k) => fixture[k].length === boxes[k].length && fixture[k].every((b, i) => samebox(b, boxes[k][i]))) && samebox(fixture.visible, boxes.visible)
      if (!parts) failures.push(`${where}: the hero's boxes are not the ones test/fixtures/hero-boxes.ts holds (measure again: node scripts/hero-boxes.mjs)`)
      const pads = await page.evaluate((ink) => {
        const pond = document.querySelector('.hero .pond-box').getBoundingClientRect()
        const out = []
        const rel = (b) => ({ left: b.left - pond.left, right: b.right - pond.left, top: b.top - pond.top, bottom: b.bottom - pond.top })
        const meets = (a, b) => a.left < b.x + b.w - 0.5 && b.x < a.right - 0.5 && a.top < b.y + b.h - 0.5 && b.y < a.bottom - 0.5
        for (const l of document.querySelectorAll('.hero .pad-label')) {
          const b = rel(l.getBoundingClientRect())
          if (ink.some((i) => meets(b, i))) out.push(`the label ${l.textContent} lies on the words or the panel at ${Math.round(b.left)},${Math.round(b.top)}`)
        }
        for (const p of document.querySelectorAll('.hero .pad-leaf')) {
          const b = rel(p.getBoundingClientRect())
          const c = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, r: (b.right - b.left) / 2 }
          for (const i of ink) {
            const dx = Math.max(Math.abs(c.x - (i.x + i.w / 2)) - i.w / 2, 0)
            const dy = Math.max(Math.abs(c.y - (i.y + i.h / 2)) - i.h / 2, 0)
            if (Math.hypot(dx, dy) < c.r - 0.5) out.push(`a pad lies on the words or the panel at ${Math.round(b.left)},${Math.round(b.top)}`)
          }
        }
        return out
      }, boxes.ink)
      for (const p of pads) failures.push(`${where}: ${p}`)
      await page.close()
    }
  }

  // The replay, in real time: every tag inside the visible first screen.
  const runs = PATHS.flatMap((path) => HERO_SCREENS.map(([w, h]) => ({ path, w, h })))
  for (let i = 0; i < runs.length; i += AT_ONCE) {
    const results = await Promise.all(
      runs.slice(i, i + AT_ONCE).map(async ({ path, w, h }) => {
        const mobile = w < 641
        const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference' })
        await page.goto(base + path, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        // The picture as a visitor sees it: on a wide screen at the top of the page; on a narrower one scrolled into view.
        const visible = (await heroBoxesOf(page, w)).visible
        if (w < 1100) await page.evaluate(() => document.querySelector('.hero .pond-box').scrollIntoView({ block: 'center', behavior: 'instant' }))
        const report = await page.evaluate(
          ({ visible, ms }) =>
            new Promise((resolve) => {
              const out = { samples: 0, bad: [] }
              const t0 = performance.now()
              const tick = () => {
                const pond = document.querySelector('.hero .pond-box').getBoundingClientRect()
                out.samples += 1
                for (const tag of document.querySelectorAll('.hero .tags .tag')) {
                  const r = tag.querySelector('.tag-bg')?.getBoundingClientRect()
                  if (!r || !r.width) continue
                  const x0 = r.left - pond.left
                  const y0 = r.top - pond.top
                  const off = Math.max(visible.x - x0, x0 + r.width - (visible.x + visible.w), visible.y - y0, y0 + r.height - (visible.y + visible.h))
                  if (off > 1) out.bad.push(`${((performance.now() - t0) / 1000).toFixed(1)} s:"${[...tag.querySelectorAll('tspan')].map((t) => t.textContent.trim()).join(' ')}" ${off.toFixed(1)} px past the visible first screen`)
                }
                if (performance.now() - t0 < ms) setTimeout(tick, 100)
                else resolve(out)
              }
              tick()
            }),
          { visible, ms: LOOP_MS },
        )
        await page.close()
        return { where: `${path} ${w}x${h} replay`, report }
      }),
    )
    for (const { where, report } of results) {
      console.log(`${where}: ${report.samples} samples, ${report.bad.length} with a tag past the visible first screen`)
      for (const b of report.bad.slice(0, 5)) failures.push(`${where}: ${b}`)
      if (report.bad.length > 5) failures.push(`${where}: and ${report.bad.length - 5} more`)
    }
  }
} finally {
  await browser.close()
  await close()
}
if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n${failures.join('\n')}`)
  process.exit(1)
}
console.log('first screen: all held')
