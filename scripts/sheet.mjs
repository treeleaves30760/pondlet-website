#!/usr/bin/env node
// A contact sheet for review: a tall still cut into columns, or many images in a grid, drawn by
// the system's Chrome and saved as one PNG. Nothing is served; files are read from disk.
//
//   node scripts/sheet.mjs --out sheet.png --columns 6 --width 2400 tall.png
//   node scripts/sheet.mjs --out sheet.png --grid 4 --width 2400 a.png b.png c.png ...
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'
import { decodePng } from './png.mjs'

const argv = process.argv.slice(2)
const opt = {}
const files = []
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[(i += 1)]
  else files.push(argv[i])
}
const width = Number(opt.width ?? 2400)
const uri = async (f) => `data:image/png;base64,${(await readFile(f)).toString('base64')}`

let html = '<!doctype html><body style="margin:0;background:#222;font:12px sans-serif;color:#ddd">'
if (opt.columns) {
  const f = files[0]
  const png = await readFile(f)
  const { width: w, height: h } = decodePng(png)
  const cols = Number(opt.columns)
  const colW = Math.floor((width - (cols + 1) * 8) / cols)
  const scale = colW / w
  const slice = Math.ceil(h / cols)
  html += `<div style="display:flex;gap:8px;padding:8px;align-items:flex-start">`
  for (let c = 0; c < cols; c += 1) {
    const hh = Math.min(slice, h - c * slice)
    html += `<div style="width:${colW}px;height:${Math.round(hh * scale)}px;background:url(${await uri(f)}) 0 ${-Math.round(c * slice * scale)}px / ${colW}px auto no-repeat"></div>`
  }
  html += '</div>'
} else {
  const n = Number(opt.grid ?? 4)
  const colW = Math.floor((width - (n + 1) * 8) / n)
  html += `<div style="display:grid;grid-template-columns:repeat(${n},${colW}px);gap:8px;padding:8px">`
  for (const f of files) html += `<figure style="margin:0"><img src="${await uri(f)}" style="width:100%;display:block"><figcaption>${basename(f)}</figcaption></figure>`
  html += '</div>'
}
const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
try {
  const page = await browser.newPage({ viewport: { width, height: 800 } })
  await page.setContent(html, { waitUntil: 'load' })
  await page.screenshot({ path: opt.out ?? 'sheet.png', fullPage: true })
  console.log(opt.out ?? 'sheet.png')
} finally {
  await browser.close()
}
