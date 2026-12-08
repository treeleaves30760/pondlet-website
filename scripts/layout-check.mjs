#!/usr/bin/env node
// Three layout rules held in a real browser against the built site (`dist/`, or the folder given).
//
//   npm run build && npm run test:layout
//
// 1. Team file: the pond (its drawing, caption and legend) never covers the pondlet.toml listing
//    nor any other part of the section, while the section is scrolled through in steps of at most
//    60 px, for each of the four teams, with the listing collapsed and with the whole file open.
//    From 1100 px wide the pond is pinned beside the words; between 821 and 1099 px it is in the
//    flow; at 820 px and below it is pinned under the header on purpose, over the words, and the
//    rule there is that it never covers the listing.
// 2. Inline code (every `code` outside a `pre`, with every disclosure open) breaks only at a
//    space: no option, flag with its value or path is split across lines, so no line starts or
//    ends with a lone "-". And none reaches past the side of the box it sits in.
// 3. The page is as tall at load as it is once scrolled to the end (within 2 %): the sections'
//    size estimates for the browser's deferred layout are close to their real heights.
//
// Prints one line per case and exits non-zero on any failure. Uses the Chrome already installed
// (scripts/chrome.mjs); serves the site itself on a free loopback port with its CSP (dist/_headers).
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'

const ROOT = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' }
const LANGS = [['en', '/'], ['zh', '/zh-tw/']]
const TEAM_SIZES = [[1280, 800], [1440, 900], [1920, 1080], [2560, 1440], [1099, 800], [1024, 768], [820, 1180], [768, 1024], [390, 844], [360, 800]]
const CODE_SIZES = [[360, 800], [390, 844], [768, 1024], [1280, 800], [1366, 768], [1440, 900], [1920, 1080]]
const HEIGHT_SIZES = [[360, 800], [390, 844], [768, 1024], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440]]
const STEP = 50
const HEIGHT_SLACK = 0.02
// LAYOUT_ONLY=team|code|height runs one part (while working on it); the gate runs all three.
const only = (part) => !process.env.LAYOUT_ONLY || process.env.LAYOUT_ONLY === part

const policy = (await readFile(join(ROOT, '_headers'), 'utf8')).match(/Content-Security-Policy: (.+)/)[1].trim()
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '')
    let file = join(ROOT, path)
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html')
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-security-policy': policy })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}`

const failures = []
const fail = (line) => failures.push(line)
const browser = await chromium.launch({ executablePath: findChrome(), headless: true })

async function open(w, h, path) {
  const mobile = w < 641
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile })
  await page.goto(base + path, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  return page
}

// Scrolls #team through in steps and returns the worst overlap of the pond's boxes with the
// listing and with the section's other content.
function scrollTeam({ step, phone }) {
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const sec = document.querySelector('#team')
  const visible = (e) => e && e.getClientRects().length > 0
  const pondParts = ['.drawn', '.mini-pond', '.drawn > .note', '.drawn > .legend'].map((s) => sec.querySelector(s)).filter(visible)
  const file = sec.querySelector('.file-area')
  const others = ['.section-head', '.tabs', '.summary', '.terms', '.aside'].map((s) => sec.querySelector(s)).filter(visible)
  // On a phone the drawing is display: contents and its pinned box is .mini-pond, which is meant to
  // pass over the words: there only the listing is checked against it.
  const parts = pondParts.filter((e) => getComputedStyle(e).display !== 'contents')
  const overWords = (e) => phone && e.matches('.mini-pond')
  const overlap = (a, b) => {
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
    const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    return x > 0.5 && y > 0.5 ? Math.round(y) : 0
  }
  const name = (e) => e.className.split(' ').find((c) => c && !c.startsWith('data-')) || e.tagName
  return (async () => {
    const top = sec.getBoundingClientRect().top + scrollY
    const end = top + sec.offsetHeight
    const worst = { file: 0, other: 0, otherWhat: '', at: 0, steps: 0 }
    for (let y = Math.max(0, top - innerHeight); y <= end; y += step) {
      scrollTo({ top: y, behavior: 'instant' })
      await frame()
      worst.steps += 1
      const fb = file.getBoundingClientRect()
      for (const p of parts) {
        const pb = p.getBoundingClientRect()
        const f = overlap(pb, fb)
        if (f > worst.file) Object.assign(worst, { file: f, at: Math.round(scrollY - top), fileWhat: name(p) })
        if (overWords(p)) continue
        for (const o of others) {
          const v = overlap(pb, o.getBoundingClientRect())
          if (v > worst.other) Object.assign(worst, { other: v, otherWhat: `${name(p)} over ${name(o)}`, otherAt: Math.round(scrollY - top) })
        }
      }
    }
    return worst
  })()
}

try {
  // 1. The team file's pond.
  for (const [w, h] of only('team') ? TEAM_SIZES : []) {
    for (const [lang, path] of LANGS) {
      const page = await open(w, h, path)
      const tabs = await page.$$eval('#team [role="tab"]', (els) => els.map((e) => e.id))
      if (tabs.length !== 4) fail(`team ${lang} ${w}x${h}: ${tabs.length} team tabs, expected 4`)
      for (const tab of tabs) {
        await page.evaluate((id) => document.getElementById(id).scrollIntoView({ block: 'center', behavior: 'instant' }), tab)
        await page.click(`#${tab}`)
        if ((await page.getAttribute(`#${tab}`, 'aria-selected')) !== 'true') fail(`team ${lang} ${w}x${h}: the tab ${tab} did not open`)
        for (const whole of [false, true]) {
          await page.evaluate((o) => { document.querySelector('#team details.whole').open = o }, whole)
          const r = await page.evaluate(scrollTeam, { step: STEP, phone: w <= 820 })
          const where = `team ${lang} ${w}x${h} ${tab.replace('team-tab-', '')} ${whole ? 'whole file' : 'collapsed'}`
          console.log(`${where}: pond over listing ${r.file} px${r.file ? ` (${r.fileWhat}, at +${r.at})` : ''}, over other content ${r.other} px${r.other ? ` (${r.otherWhat}, at +${r.otherAt})` : ''} [${r.steps} steps]`)
          if (r.file) fail(`${where}: the pond (${r.fileWhat}) covers ${r.file} px of the listing at +${r.at} px`)
          if (r.other) fail(`${where}: ${r.otherWhat} by ${r.other} px at +${r.otherAt} px`)
        }
      }
      await page.close()
    }
  }

  // 2. Inline code.
  for (const [w, h] of only('code') ? CODE_SIZES : []) {
    for (const [lang, path] of LANGS) {
      const page = await open(w, h, path)
      const r = await page.evaluate(() => {
        for (const d of document.querySelectorAll('details')) d.open = true
        // Lay every section out now (CSSOM, allowed by the CSP), not only those near the screen.
        for (const s of document.querySelectorAll('.section, .site-footer')) s.style.contentVisibility = 'visible'
        const splits = []
        const overflows = []
        let count = 0
        const codes = [...document.querySelectorAll('code')].filter((c) => !c.closest('pre') && c.getClientRects().length)
        for (const code of codes) {
          count += 1
          // Each character's box, in order; a new line starts when a box sits lower than the last.
          const chars = []
          const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT)
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            for (let i = 0; i < n.data.length; i += 1) {
              const range = document.createRange()
              range.setStart(n, i)
              range.setEnd(n, i + 1)
              const rect = [...range.getClientRects()].find((b) => b.width > 0 || b.height > 0)
              chars.push({ ch: n.data[i], rect })
            }
          }
          const lines = []
          let lastTop = null
          for (const c of chars) {
            if (!c.rect) {
              if (lines.length) lines[lines.length - 1].text += c.ch
              continue
            }
            if (lastTop === null || c.rect.top > lastTop + c.rect.height / 2) {
              lines.push({ text: '', rects: [] })
              lastTop = c.rect.top
            }
            lines[lines.length - 1].text += c.ch
            lines[lines.length - 1].rects.push(c.rect)
          }
          for (let i = 1; i < lines.length; i += 1) {
            const before = lines[i - 1].text
            const after = lines[i].text
            if (!/\s$/.test(before) && !/^\s/.test(after)) splits.push(`"${before.trim()}" / "${after.trim()}"`)
          }
          // The box it sits in: the nearest ancestor that is not inline.
          let box = code.parentElement
          while (box && /^(inline|contents)/.test(getComputedStyle(box).display)) box = box.parentElement
          const cs = getComputedStyle(box)
          const br = box.getBoundingClientRect()
          const left = Math.max(br.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), 0)
          const right = Math.min(br.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth), document.documentElement.clientWidth)
          for (const b of code.getClientRects()) {
            const past = Math.max(b.right - right, left - b.left)
            if (past > 1) overflows.push(`"${code.textContent}" by ${Math.round(past)} px (in ${box.tagName.toLowerCase()}.${[...box.classList].join('.')})`)
          }
        }
        return { count, splits, overflows }
      })
      const where = `code ${lang} ${w}x${h}`
      console.log(`${where}: ${r.count} inline code, ${r.splits.length} split inside a word, ${r.overflows.length} past their box`)
      for (const s of r.splits) fail(`${where}: split inside a word: ${s}`)
      for (const o of r.overflows) fail(`${where}: reaches past its box: ${o}`)
      await page.close()
    }
  }

  // 3. The page's height at load against its height once scrolled to the end.
  for (const [w, h] of only('height') ? HEIGHT_SIZES : []) {
    for (const [lang, path] of LANGS) {
      const page = await open(w, h, path)
      const r = await page.evaluate(async () => {
        const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        await frame()
        const root = document.documentElement
        const start = root.scrollHeight
        for (let y = 0; y < root.scrollHeight - innerHeight; y += innerHeight / 2) {
          scrollTo({ top: y, behavior: 'instant' })
          await frame()
        }
        scrollTo({ top: root.scrollHeight, behavior: 'instant' })
        await frame()
        return { start, end: root.scrollHeight }
      })
      const off = (r.start - r.end) / r.end
      const where = `height ${lang} ${w}x${h}`
      console.log(`${where}: ${r.start} px at load, ${r.end} px at the end (${(off * 100).toFixed(1)} %)`)
      if (Math.abs(off) > HEIGHT_SLACK) fail(`${where}: ${r.start} px at load but ${r.end} px at the end (${(off * 100).toFixed(1)} %, at most ${HEIGHT_SLACK * 100} %)`)
      await page.close()
    }
  }
} finally {
  await browser.close()
  server.close()
}
if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n${failures.join('\n')}`)
  process.exit(1)
}
console.log('layout: all held')
