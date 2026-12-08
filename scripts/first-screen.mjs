#!/usr/bin/env node
// The first screen, held geometrically in a real browser against the built site (`dist/`).
//
//   npm run build && npm run test:screen
//
// On a wide screen (1440 × 900, 1366 × 768, 1280 × 720, 1920 × 1080), in both languages, the
// replay's panel (its caption and controls included) ends at least 48 px above the fold, and its
// transcript shows a whole number of lines. At 768 × 1024 the lede and both buttons are above
// the fold. At every width nothing in the header reaches past the screen's edge. Uses the
// Chrome already installed (scripts/chrome.mjs); serves `dist/` itself on a free local port.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'

const ROOT = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' }
const FOLD_ROOM = 48

const server = createServer(async (req, res) => {
  try {
    let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '')
    let file = join(ROOT, path)
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html')
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`

const failures = []
const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
try {
  for (const path of ['/', '/zh-tw/']) {
    for (const [w, h] of [[1440, 900], [1366, 768], [1280, 720], [1920, 1080], [2560, 1440], [768, 1024], [390, 844], [360, 800]]) {
      const mobile = w < 641
      const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' })
      await page.goto(base + path, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      const r = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect()
        const t = document.querySelector('.hero .transcript')
        const cw = document.documentElement.clientWidth
        const header = [...document.querySelectorAll('.site-header, .site-header *')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height && (b.right > cw + 0.5 || b.left < -0.5)).length
        return { dock: box('.hero .dock').bottom, actions: box('.hero .actions').bottom, lines: t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight), header, over: document.documentElement.scrollWidth - cw }
      })
      const where = `${path} ${w}x${h}`
      const line = `${where}: panel ends ${Math.round(r.dock)} (${Math.round(h - r.dock)} px above the fold), buttons end ${Math.round(r.actions)}, ${r.lines.toFixed(2)} lines`
      console.log(line)
      if (w >= 1100 && h - r.dock < FOLD_ROOM) failures.push(`${where}: the panel ends ${Math.round(h - r.dock)} px above the fold (at least ${FOLD_ROOM})`)
      if (w >= 641 && w < 1100 && r.actions > h) failures.push(`${where}: the buttons end below the fold (${Math.round(r.actions)})`)
      if (Math.abs(r.lines - Math.round(r.lines)) > 0.02) failures.push(`${where}: the transcript shows ${r.lines.toFixed(2)} lines, not a whole number`)
      if (r.header) failures.push(`${where}: ${r.header} element(s) of the header reach past the screen's edge`)
      if (r.over > 0) failures.push(`${where}: the page is ${r.over} px wider than the screen`)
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
console.log('first screen: all held')
