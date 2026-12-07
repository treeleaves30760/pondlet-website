#!/usr/bin/env node
// Screenshots of the built site for review: every section, at every width, in both languages
// and both themes. Serves dist/ on a loopback port of its own, drives the system's Chrome
// through playwright-core (nothing is downloaded), then stops both and says so.
//
//   npm run build && node scripts/shots.mjs --out review/round-1 [--widths 360,768,1440,2560]
//     [--locales en,zh-tw] [--themes light,dark] [--sections hero,team,...] [--reduced] [--full]
//     [--walk] [--no-sections]
//
// --full: the whole page as one image, taken screen by screen and joined (Chrome's own full-page
//   capture repeats from 16 384 px, and sections with content-visibility: auto are not painted
//   until they come near the screen; scrolling paints each). Sticky parts are let go for it, so
//   the page is shown once, top to bottom.
// --walk: a phone walk-through at 360 x 800, device scale 3, touch: every screen from the top to
//   the footer as the visitor sees it (sticky parts stay sticky), one file each.
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'
import { joinPngs } from './png.mjs'

/** Scrolls the page screen by screen; calls `shoot(index, y, from)` with how many rows of the screen are new. */
async function screens(page, shoot) {
  const vh = await page.evaluate(() => window.innerHeight)
  const total = () => page.evaluate(() => document.documentElement.scrollHeight)
  let index = 0
  // The page's height is read again each screen: sections below are laid out as they come near.
  for (let y = 0; y < (await total()); y += vh) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(450)
    const at = await page.evaluate(() => window.scrollY)
    await shoot(index, y, y - at)
    index += 1
  }
}

/** The whole page as one image, joined from screens (see the head of this file). */
async function fullPage(page, path, scale) {
  await page.evaluate(() => {
    // A pinned scene (delivery) is shown as the visitor sees it pinned: one screen, without the
    // screens of scrolling that play it.
    for (const el of document.querySelectorAll('.scene-track')) {
      el.style.setProperty('height', 'auto', 'important')
      el.firstElementChild?.style.setProperty('position', 'relative', 'important')
    }
    for (const el of document.querySelectorAll('body *')) if (getComputedStyle(el).position === 'sticky') el.style.setProperty('position', 'static', 'important')
    // Every section laid out now, so the page's height holds while it is taken.
    for (const el of document.querySelectorAll('.section, .site-footer')) el.style.setProperty('content-visibility', 'visible')
  })
  await page.waitForTimeout(300)
  const parts = []
  await screens(page, async (_i, _y, skip) => {
    parts.push({ png: await page.screenshot(), from: Math.round(skip * scale) })
  })
  await writeFile(path, joinPngs(parts))
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
}

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, arg, i, all) => {
    if (arg.startsWith('--')) acc.push([arg.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true'])
    return acc
  }, []),
)
const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const out = join(root, args.out ?? 'review/latest')
const widths = (args.widths ?? '360,768,1440,2560').split(',').map(Number)
const locales = (args.locales ?? 'en,zh-tw').split(',')
const themes = (args.themes ?? 'light,dark').split(',')
const SECTIONS = { hero: '#top', team: '#team', delivery: '#delivery', screens: '#screens', start: '#start', graduate: '#graduate', status: '#status', footer: '.site-footer' }
const sections = (args.sections ?? Object.keys(SECTIONS).join(',')).split(',')
const heights = { 360: 800, 768: 1024, 1440: 900, 2560: 1440 }

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain' }
const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname))
  if (path.endsWith('/') || path.endsWith('\\')) path = join(path, 'index.html')
  try {
    const body = await readFile(join(dist, path))
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' })
    res.end(await readFile(join(dist, '404.html')).catch(() => 'not found'))
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
await mkdir(out, { recursive: true })

const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
const report = []
try {
  for (const locale of locales) {
    for (const theme of themes) {
      for (const width of widths) {
        const phone = width <= 640
        const scale = args.walk && phone ? 3 : width <= 768 ? 2 : 1
        const context = await browser.newContext({
          viewport: { width, height: heights[width] ?? 900 },
          deviceScaleFactor: scale,
          isMobile: phone,
          hasTouch: phone,
          colorScheme: theme,
          reducedMotion: args.reduced ? 'reduce' : 'no-preference',
        })
        const page = await context.newPage()
        const requests = []
        page.on('request', (r) => requests.push(r.url()))
        const errors = []
        page.on('pageerror', (e) => errors.push(String(e)))
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
        await page.goto(`http://127.0.0.1:${port}${locale === 'en' ? '/' : '/zh-tw/'}`, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        // Let lazy images in and the pond move a little.
        await page.evaluate(async () => {
          for (const img of document.querySelectorAll('img')) img.loading = 'eager'
          await Promise.all([...document.images].map((img) => (img.complete ? null : img.decode().catch(() => null))))
        })
        await page.waitForTimeout(1500)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        const tag = `${locale}-${theme}-${width}`
        if (args.walk && phone) {
          const dir = join(out, `walk-${tag}`)
          await mkdir(dir, { recursive: true })
          await screens(page, async (i) => page.screenshot({ path: join(dir, `${String(i).padStart(2, '0')}.png`) }))
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
        }
        if (args.full) await fullPage(page, join(out, `${tag}-full.png`), scale)
        // Section shots: the sticky header would sit over each section's top, so it is let go.
        await page.addStyleTag({ content: '.site-header{position:static!important}' })
        for (const name of args['no-sections'] ? [] : sections) {
          const el = page.locator(SECTIONS[name]).first()
          if ((await el.count()) === 0) continue
          await el.scrollIntoViewIfNeeded()
          if (name === 'graduate') {
            // Its play starts when the case is half in view; press "Again" so the shot is
            // always of the finished state, whatever the scroll did before.
            await page.waitForTimeout(800)
            const again = page.locator('#graduate .again')
            if ((await again.count()) > 0) await again.click()
          }
          await page.waitForTimeout(name === 'graduate' ? 7200 : 600)
          await el.screenshot({ path: join(out, `${tag}-${name}.png`) })
        }
        const foreign = requests.filter((u) => !u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:'))
        report.push({ tag, overflow, foreign, errors })
        console.log(`${tag}: overflow ${overflow}px, foreign requests ${foreign.length}, errors ${errors.length}`)
        await context.close()
      }
    }
  }
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2))
  console.log(`browser closed; server on port ${port} closed; ${join(out, 'report.json')}`)
}
