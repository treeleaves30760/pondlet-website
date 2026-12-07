#!/usr/bin/env node
// Turns PNG screenshots of pondlet's page into WebP for the site, using the system's Chrome
// (through playwright-core; no browser is downloaded). The pixels are not edited: only the
// encoding changes.
//
//   node scripts/images.mjs <out-dir> <name>=<png>[@<width>] [...]
//
// With @<width>, the picture is scaled down to that width (for the smaller entry of a srcset).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'

const [outDir, ...pairs] = process.argv.slice(2)
if (!outDir || pairs.length === 0) {
  console.error('usage: node scripts/images.mjs <out-dir> <name>=<png> ...')
  process.exit(2)
}
mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
try {
  const page = await browser.newPage()
  for (const pair of pairs) {
    const [name, spec] = pair.split('=')
    const sized = /^(.*)@(\d+)$/.exec(spec)
    const file = sized ? sized[1] : spec
    const width = sized ? sized[2] : undefined
    const data = `data:image/png;base64,${readFileSync(file).toString('base64')}`
    const webp = await page.evaluate(async ([src, want]) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const w = want ? Number(want) : img.naturalWidth
      const h = Math.round((img.naturalHeight * w) / img.naturalWidth)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, w, h)
      return { url: canvas.toDataURL('image/webp', 0.86), w, h }
    }, [data, width])
    const bytes = Buffer.from(webp.url.split(',')[1], 'base64')
    writeFileSync(join(outDir, `${name}.webp`), bytes)
    console.log(`${name}.webp  ${webp.w}x${webp.h}  ${bytes.length} bytes`)
  }
} finally {
  await browser.close()
}
