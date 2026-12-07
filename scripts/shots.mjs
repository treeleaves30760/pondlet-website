#!/usr/bin/env node
// Screenshots of the built site for review: every section, at every width, in both languages
// and both themes. Serves dist/ on a loopback port of its own, drives the system's Chrome
// through playwright-core (nothing is downloaded), then stops both and says so.
//
//   npm run build && node scripts/shots.mjs --out review/round-1 [--widths 360,768,1440,2560]
//     [--locales en,zh-tw] [--themes light,dark] [--sections hero,team,...] [--reduced] [--full]
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'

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
const heights = { 360: 780, 768: 1024, 1440: 900, 2560: 1440 }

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
        const context = await browser.newContext({
          viewport: { width, height: heights[width] ?? 900 },
          deviceScaleFactor: width <= 768 ? 2 : 1,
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
        if (args.full) await page.screenshot({ path: join(out, `${tag}-full.png`), fullPage: true })
        // Section shots: the sticky header would sit over each section's top, so it is let go.
        await page.addStyleTag({ content: '.site-header{position:static!important}' })
        for (const name of sections) {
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
