#!/usr/bin/env node
// The social images (public/og.png, public/og-zh-tw.png), 1200 x 630, made from the built page
// itself: its own fonts, colours and the hero's pond (its still frame), beside the title.
// Run after `npm run build`, then build again so the images are copied into dist/.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' }
const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname))
  if (path.endsWith('/') || path.endsWith('\\')) path = join(path, 'index.html')
  try {
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' })
    res.end(await readFile(join(dist, path)))
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
try {
  for (const [path, file] of [
    ['/', 'og.png'],
    ['/zh-tw/', 'og-zh-tw.png'],
  ]) {
    // The first screen itself at 1200 x 630, still (reduced motion): the headline and lede on
    // the water, the school beside them. The replay panel and buttons are left out.
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', reducedMotion: 'reduce' })
    await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'networkidle' })
    await page.addStyleTag({
      content: `.site-header,.hero .dock,.hero .actions{display:none!important}
        .hero{padding-top:56px!important}
        .hero .grid{min-height:574px!important;grid-template-rows:auto auto 1fr!important}
        .hero .title{font-size:64px!important}
        html[lang='zh-Hant-TW'] .hero .title{font-size:58px!important}`,
    })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    await page.screenshot({ path: join(root, 'public', file), clip: { x: 0, y: 0, width: 1200, height: 630 } })
    console.log(`public/${file}`)
    await page.close()
  }
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
}
