#!/usr/bin/env node
// Frame sequences of the site's motion, for review, each a real screenshot of the built page in
// headless Chrome: the hero's replay at 1440 x 900 (a frame every 0.8 s through all four
// chapters), the delivery drawing and the five state pictures (every 0.6 s, one 12 s loop), the
// graduation (every 0.35 s through its four steps), and on a 360 x 780 phone a chapter tap and a
// word tap, to show the pond stays in view.
//
//   npm run build && node scripts/motion.mjs --out review/round-3/motion [--locale en|zh-tw]
import { createServer } from 'node:http'
import { mkdir, readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, arg, i, all) => (arg.startsWith('--') ? [...acc, [arg.slice(2), all[i + 1]]] : acc), []),
)
const out = join(root, args.out ?? 'review/motion')
const locale = args.locale ?? 'en'
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' }

const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/\\/g, '/')
  if (path.endsWith('/')) path += 'index.html'
  try {
    const body = await readFile(join(dist, path))
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(`http://127.0.0.1:${port}${locale === 'en' ? '/' : '/zh-tw/'}`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  for (let i = 0; i < 48; i += 1) {
    await page.screenshot({ path: join(out, `${locale}-hero-${String(i).padStart(2, '0')}.png`) })
    await page.waitForTimeout(800)
  }
  const delivery = page.locator('#delivery .drawn')
  await delivery.scrollIntoViewIfNeeded()
  for (let i = 0; i < 20; i += 1) {
    await delivery.screenshot({ path: join(out, `${locale}-delivery-${String(i).padStart(2, '0')}.png`) })
    await page.locator('#delivery .vignettes').screenshot({ path: join(out, `${locale}-states-${String(i).padStart(2, '0')}.png`) })
    await page.waitForTimeout(600)
  }
  await page.evaluate(() => document.querySelector('#graduate .top')?.scrollIntoView({ block: 'start' }))
  await page.evaluate(() => window.scrollBy(0, -80))
  await page.waitForTimeout(1200)
  // Pressed from script, so the page does not scroll to the button.
  await page.evaluate(() => document.querySelector('#graduate .again')?.click())
  for (let i = 0; i < 22; i += 1) {
    await page.screenshot({ path: join(out, `${locale}-graduate-${String(i).padStart(2, '0')}.png`) })
    await page.waitForTimeout(350)
  }
  await page.close()

  // A phone: tap the second chapter, then a word in the team section.
  const phone = await browser.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  await phone.goto(`http://127.0.0.1:${port}${locale === 'en' ? '/' : '/zh-tw/'}`, { waitUntil: 'networkidle' })
  await phone.evaluate(() => document.fonts.ready)
  await phone.waitForTimeout(1500)
  await phone.screenshot({ path: join(out, `${locale}-phone-chapter-00.png`) })
  await phone.locator('.chapter').nth(1).tap()
  for (let i = 1; i < 8; i += 1) {
    await phone.waitForTimeout(700)
    await phone.screenshot({ path: join(out, `${locale}-phone-chapter-${String(i).padStart(2, '0')}.png`) })
  }
  await phone.evaluate(() => window.scrollBy(0, 260))
  await phone.waitForTimeout(500)
  await phone.screenshot({ path: join(out, `${locale}-phone-chapter-08-scrolled.png`) })
  await phone.evaluate(() => document.querySelector('#team .terms')?.scrollIntoView({ block: 'start' }))
  await phone.waitForTimeout(900)
  await phone.locator('.term-button').nth(2).tap()
  for (let i = 0; i < 3; i += 1) {
    await phone.waitForTimeout(500)
    await phone.screenshot({ path: join(out, `${locale}-phone-word-${String(i).padStart(2, '0')}.png`) })
  }
  await phone.evaluate(() => document.querySelector('#team .file')?.scrollIntoView({ block: 'center' }))
  await phone.waitForTimeout(500)
  await phone.screenshot({ path: join(out, `${locale}-phone-word-03-file.png`) })
  console.log(`frames in ${out}`)
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
  console.log('browser closed; server closed')
}
