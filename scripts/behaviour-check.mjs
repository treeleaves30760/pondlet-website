#!/usr/bin/env node
// What the page does when it is used, held in a real browser against the built site (`dist/`).
//
//   npm run build && npm run test:behaviour            (every group)
//   node scripts/behaviour-check.mjs steps copy        (only the groups named)
//
// Groups, each in both languages:
//   steps  Try it: a step named by the address (#step-check), on load and on every later change
//          of the address, and a stone or Next pressed: the step shown, the counter, the lit
//          stone and the selected tab all name the same step. Without script, the named step is
//          on the screen.
//   skip   From a fresh load, Tab then Enter on the skip link puts focus in <main>, and the next
//          Tab goes to the first thing in <main> that takes focus.
//   copy   Every Copy button copies the commands its block shows, says "Copied" on the button
//          and in a polite live region outside it, and says "Copy" again after a moment.
//   scan   At 360 × 800 the whole page, scrolled in steps (and with the menu and Graduate's
//          disclosure open and shut): the header's top is at 0 and nothing paints above it.
//
// One line per case; exits non-zero if any case fails. Serves `dist/` (or DIST) on a free local
// port with the site's Content-Security-Policy (public/_headers), and drives the Chrome already
// installed (scripts/chrome.mjs).
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { findChrome } from './chrome.mjs'

const here = (p) => new URL(p, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const ROOT = process.env.DIST ? resolve(process.env.DIST) : here('../dist/')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' }
const CSP = (await readFile(here('../public/_headers'), 'utf8')).match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1]
if (!CSP) throw new Error('no Content-Security-Policy in public/_headers')

const STEPS = ['build', 'project', 'init', 'check', 'up', 'run', 'watch', 'down']
const LANGS = [
  { path: '/', name: 'en', copy: 'Copy', copied: 'Copied' },
  { path: '/zh-tw/', name: 'zh', copy: '複製', copied: '已複製' },
]
const GROUPS = ['steps', 'skip', 'copy', 'scan']
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : GROUPS
for (const g of wanted) if (!GROUPS.includes(g)) throw new Error(`unknown group ${g}; one of ${GROUPS.join(', ')}`)

const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '')
    let file = join(ROOT, path)
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html')
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}`

let failed = 0
let passed = 0
function report(ok, line) {
  if (ok) passed++
  else failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`)
}

async function poll(fn, ok, ms = 10000) {
  const end = Date.now() + ms
  let v = await fn()
  while (!ok(v) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 100))
    v = await fn()
  }
  return v
}

const browser = await chromium.launch({ executablePath: findChrome(), headless: true })
const pageErrors = []
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...opts })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text())
  })
  return page
}

// ---- steps ---------------------------------------------------------------------------------

/** What the Try it section says is the current step, by each of its marks. */
function stepState() {
  const start = document.getElementById('start')
  const visible = [...start.querySelectorAll('.panel')].filter((p) => getComputedStyle(p).display !== 'none')
  const lit = [...start.querySelectorAll('.stone')].filter((s) => getComputedStyle(s).getPropertyValue('--cur').trim() === 'block')
  const selected = [...start.querySelectorAll('[role="tab"][aria-selected="true"]')]
  const counter = start.querySelector('.bar .where')?.textContent ?? ''
  const shown = visible[0]
  const r = shown?.getBoundingClientRect()
  return {
    visible: visible.map((p) => p.id.replace(/^step-/, '')),
    heading: shown?.querySelector('h3')?.textContent?.trim() ?? '',
    number: shown?.querySelector('.words .n')?.textContent?.trim() ?? '',
    counter: counter.match(/(\d+)\s*\/\s*(\d+)/)?.[1] ?? counter,
    lit: lit.map((s) => s.id.replace(/^tab-/, '')),
    selected: selected.map((s) => s.id.replace(/^tab-/, '')),
    inView: Boolean(r && r.bottom > 0 && r.top < innerHeight),
  }
}

function agrees(s, step) {
  const n = String(STEPS.indexOf(step) + 1).padStart(2, '0')
  return s.visible.length === 1 && s.visible[0] === step && s.number === n && s.counter === n && s.lit.length === 1 && s.lit[0] === step && s.selected.length === 1 && s.selected[0] === step
}

function describe(s) {
  return `shown [${s.visible}] "${s.number} ${s.heading}", counter ${s.counter}, lit [${s.lit}], aria-selected [${s.selected}], in view ${s.inView}`
}

async function checkStep(page, where, step, needView) {
  const s = await poll(() => page.evaluate(stepState), (v) => agrees(v, step) && (!needView || v.inView))
  report(agrees(s, step) && (!needView || s.inView), `${where} → ${step}: ${describe(s)}`)
}

async function steps() {
  for (const lang of LANGS) {
    // On load, one fresh page per step: the section has not been touched, so it has not hydrated.
    for (const step of STEPS) {
      const page = await newPage()
      await page.goto(`${base}${lang.path}#step-${step}`, { waitUntil: 'load' })
      await checkStep(page, `steps ${lang.name} load ${lang.path}#step-${step}`, step, true)
      await page.context().close()
    }
    // By hashchange after load, untouched (the first change comes before any hydration).
    {
      const page = await newPage()
      await page.goto(`${base}${lang.path}`, { waitUntil: 'networkidle' })
      for (const step of ['check', 'build', 'down', 'project', 'watch', 'init', 'run', 'up']) {
        await page.evaluate((h) => {
          location.hash = h
        }, `#step-${step}`)
        await checkStep(page, `steps ${lang.name} hashchange #step-${step}`, step, true)
      }
      // Back and forward through the history the hash changes made.
      await page.goBack()
      await checkStep(page, `steps ${lang.name} history back`, 'run', true)
      await page.goForward()
      await checkStep(page, `steps ${lang.name} history forward`, 'up', true)
      // An in-page link to a step, as a link elsewhere on the page would be (outside the app,
      // so no hydration replaces it).
      await page.evaluate(() => {
        const a = document.createElement('a')
        a.href = '#step-watch'
        a.id = 'probe-link'
        a.textContent = 'probe'
        document.body.append(a)
      })
      await page.click('#probe-link')
      await checkStep(page, `steps ${lang.name} in-page link #step-watch`, 'watch', true)
      await page.context().close()
    }
    // Stones and Next, pressed.
    {
      const page = await newPage()
      await page.goto(`${base}${lang.path}`, { waitUntil: 'networkidle' })
      for (const step of ['init', 'down', 'build', 'run']) {
        await page.click(`#tab-${step}`)
        await checkStep(page, `steps ${lang.name} stone ${step}`, step, false)
      }
      await page.click('#step-run .next a')
      await checkStep(page, `steps ${lang.name} Next from run`, 'watch', false)
      const url = await page.evaluate(() => location.hash)
      report(url === '#step-watch', `steps ${lang.name} Next keeps the address: ${url}`)
      await page.context().close()
    }
    // Without script: the step named is on the screen (every step stands in order).
    {
      const page = await newPage({ javaScriptEnabled: false })
      await page.goto(`${base}${lang.path}#step-check`, { waitUntil: 'load' })
      const r = await page.evaluate(() => {
        const p = document.getElementById('step-check').getBoundingClientRect()
        const shown = [...document.querySelectorAll('#start .panel')].filter((x) => getComputedStyle(x).display !== 'none').length
        return { top: Math.round(p.top), shown }
      })
      report(r.top >= 0 && r.top < 450 && r.shown === 8, `steps ${lang.name} no script #step-check: step 04 at ${r.top} px, ${r.shown} of 8 steps shown`)
      await page.context().close()
    }
  }
}

// ---- skip link -----------------------------------------------------------------------------

function focusState() {
  const main = document.querySelector('main')
  const a = document.activeElement
  const focusable = [...main.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')].filter((e) => {
    if (e.tabIndex < 0 || e.disabled || e.closest('[inert]')) return false
    if (!e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return false
    const closed = e.closest('details:not([open])')
    return !closed || (e.tagName === 'SUMMARY' && e.parentElement === closed)
  })
  const name = (e) => (e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''} "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)}"` : 'none')
  return { inMain: main.contains(a), active: name(a), first: name(focusable[0]), isFirst: a === focusable[0], skip: a?.classList.contains('skip-link') }
}

async function skip() {
  for (const lang of LANGS) {
    for (const [w, h] of [[1440, 900], [360, 800]]) {
      const mobile = w < 641
      const page = await newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile })
      await page.goto(`${base}${lang.path}`, { waitUntil: 'networkidle' })
      const where = `skip ${lang.name} ${w}x${h}`
      await page.keyboard.press('Tab')
      const s0 = await page.evaluate(focusState)
      report(s0.skip, `${where}: first Tab reaches the skip link (${s0.active})`)
      await page.keyboard.press('Enter')
      const s1 = await poll(() => page.evaluate(focusState), (v) => v.inMain, 2000)
      report(s1.inMain, `${where}: Enter puts focus in main (${s1.active})`)
      await page.keyboard.press('Tab')
      const s2 = await page.evaluate(focusState)
      report(s2.isFirst, `${where}: the next Tab goes to ${s2.active} (first in main: ${s2.first})`)
      await page.context().close()
    }
  }
}

// ---- copy ----------------------------------------------------------------------------------

function copyState(id) {
  const btn = document.querySelector(`[data-probe="${id}"]`)
  const start = document.getElementById('start')
  const live = [...start.querySelectorAll('[aria-live="polite"], [role="status"]')].filter((e) => !e.closest('button'))
  return {
    // Without the zero-width spaces the Chinese page's line breaking puts between words.
    text: (btn?.textContent ?? '').replace(/​/g, '').trim(),
    live: live.map((e) => e.textContent.replace(/​/g, '').trim()).join(' | '),
    lives: live.length,
    shown: [...btn.closest('.pane').querySelectorAll('.cmd')].map((c) => c.textContent).join('\n'),
  }
}

async function copy() {
  for (const lang of LANGS) {
    const page = await newPage()
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
    await page.goto(`${base}${lang.path}`, { waitUntil: 'networkidle' })
    let n = 0
    for (const step of STEPS) {
      await page.click(`#tab-${step}`)
      await poll(() => page.evaluate(stepState), (v) => agrees(v, step), 5000)
      const count = await page.evaluate((s) => {
        const btns = [...document.querySelectorAll(`#step-${s} .copy`)]
        btns.forEach((b, i) => b.setAttribute('data-probe', `${s}-${i}`))
        return btns.length
      }, step)
      for (let i = 0; i < count; i++) {
        const id = `${step}-${i}`
        const where = `copy ${lang.name} ${id}`
        n++
        await page.evaluate(() => navigator.clipboard.writeText('-'))
        const before = await page.evaluate(copyState, id)
        await page.click(`[data-probe="${id}"]`)
        const after = await poll(() => page.evaluate(copyState, id), (v) => v.text === lang.copied && v.live.includes(lang.copied), 1500)
        // The system clipboard on Windows holds CRLF line ends; what was written had LF.
        const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')
        report(before.text === lang.copy, `${where}: reads "${before.text}" before`)
        report(after.text === lang.copied, `${where}: reads "${after.text}" after the press`)
        report(after.lives >= 1 && after.live.includes(lang.copied), `${where}: polite live region outside the button says "${after.live}" (${after.lives} region(s))`)
        report(clip === after.shown, `${where}: copied ${JSON.stringify(clip)}, shown ${JSON.stringify(after.shown)}`)
        const back = await poll(() => page.evaluate(copyState, id), (v) => v.text === lang.copy && !v.live.includes(lang.copied), 4000)
        report(back.text === lang.copy && !back.live.includes(lang.copied), `${where}: reads "${back.text}" again after the moment, live region "${back.live}"`)
      }
    }
    report(n === 9, `copy ${lang.name}: ${n} copy buttons pressed (9 expected)`)
    await page.context().close()
  }
}

// ---- scan at 360 ---------------------------------------------------------------------------

async function scan() {
  const decoder = await (await browser.newContext()).newPage()
  // Mean brightness of the top two rows of the screen, from a screenshot.
  async function topBrightness(page) {
    const png = (await page.screenshot()).toString('base64')
    return decoder.evaluate(async (b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const c = new OffscreenCanvas(bmp.width, bmp.height)
      const g = c.getContext('2d')
      g.drawImage(bmp, 0, 0)
      const d = g.getImageData(0, 0, bmp.width, 2).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3
      return sum / (d.length / 4)
    }, png)
  }
  const state = () => {
    const h = document.querySelector('.site-header').getBoundingClientRect()
    const hit = document.elementFromPoint(180, 1)
    return { top: h.top, hit: Boolean(hit?.closest('.site-header')), hitName: hit ? `${hit.tagName.toLowerCase()}.${hit.className}` : 'none', y: scrollY, vv: visualViewport.offsetTop, sh: document.documentElement.scrollHeight }
  }
  // Something above the screen that changes height moves everything the reader is looking at
  // (the browser's scroll anchoring puts it back, and may draw one frame first with the page,
  // header and all, out of place). Records each such change: an element wholly above the top
  // of the screen whose height changes after it was first laid out.
  const watchAbove = () => {
    window.__above = []
    const seen = new WeakMap()
    const name = (e) => e.id || `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`
    const ro = new ResizeObserver((entries) => {
      for (const en of entries) {
        const h = en.borderBoxSize?.[0]?.blockSize ?? en.contentRect.height
        const before = seen.get(en.target)
        seen.set(en.target, h)
        if (before === undefined || Math.abs(h - before) < 1) continue
        const r = en.target.getBoundingClientRect()
        if (r.bottom <= 0) window.__above.push(`${en.target.closest('main > section')?.id ?? '?'} ${name(en.target)} ${Math.round(before)} → ${Math.round(h)} px at scrollY ${Math.round(scrollY)}`)
      }
    })
    document.querySelectorAll('main > section > *, main > section > * > *, main > section > * > * > *').forEach((e) => ro.observe(e))
  }
  for (const lang of LANGS) {
    const page = await newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, colorScheme: 'light', reducedMotion: 'no-preference' })
    await page.goto(`${base}${lang.path}`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(watchAbove)
    const above = []
    const bad = []
    let n = 0
    async function look(label) {
      // The picture first, then the measures: a frame drawn out of place lasts only a moment.
      const b = await topBrightness(page)
      const s = await page.evaluate(state)
      n++
      // The header is dark at the top of the screen in the light theme; the page ground is light.
      if (Math.abs(s.top) > 0.5 || !s.hit || s.vv !== 0 || b > 120) bad.push(`${label}: header top ${s.top}, at (180,1) ${s.hitName}, visual viewport ${s.vv}, top rows brightness ${Math.round(b)}, scrollY ${s.y}, height ${s.sh}`)
    }
    for (let y = 0; ; y += 400) {
      const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      if (y > max + 400) break
      await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await look(`scroll ${y}`)
    }
    // As a reader's scroll would: the page's own smooth scrolling, 720 px at a time, a look 650 ms
    // after each (the review's scan, which caught the header pushed down once at 14,400 px).
    // A fresh page, so the sections below are still at their estimated heights.
    above.push(...(await page.evaluate(() => window.__above)))
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    await page.evaluate(watchAbove)
    const total = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < total; y += 720) {
      await page.evaluate((t) => scrollTo(0, t), y)
      await page.waitForTimeout(650)
      await look(`smooth scroll ${y}`)
    }
    // Back up the page in the same steps.
    for (let y = await page.evaluate(() => scrollY); y >= 0; y -= 400) {
      await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
      await look(`scroll up ${y}`)
    }
    // The menu, open and shut, at a few places.
    for (const sel of ['#team', '#start', '#graduate', '.site-footer']) {
      await page.evaluate((s) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY, behavior: 'instant' }), sel)
      await page.click('.site-header .menu summary')
      await look(`menu open at ${sel}`)
      await page.click('.site-header .menu summary')
      await look(`menu shut at ${sel}`)
    }
    // Graduate's disclosure, open, scrolled through, and shut.
    await page.evaluate(() => scrollTo({ top: document.querySelector('.more-pairs').getBoundingClientRect().top + scrollY - 300, behavior: 'instant' }))
    await page.click('.more-pairs > summary')
    await look('graduate pairs open')
    const from = await page.evaluate(() => scrollY)
    for (let y = from - 800; y < from + 2400; y += 200) {
      await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), Math.max(0, y))
      await look(`graduate pairs open, scroll ${Math.max(0, y)}`)
    }
    await page.evaluate(() => scrollTo({ top: document.querySelector('.more-pairs').getBoundingClientRect().top + scrollY - 300, behavior: 'instant' }))
    await page.click('.more-pairs > summary')
    await look('graduate pairs shut')
    above.push(...(await page.evaluate(() => window.__above)))
    report(bad.length === 0, `scan ${lang.name} 360x800: ${n} frames, ${bad.length} with the header off its place${bad.length ? `\n     ${bad.join('\n     ')}` : ''}`)
    report(above.length === 0, `scan ${lang.name} 360x800: ${above.length} change(s) of height above the screen while scrolled past${above.length ? `\n     ${[...new Set(above)].join('\n     ')}` : ''}`)
    await page.context().close()
  }
  await decoder.context().close()
}

try {
  if (wanted.includes('steps')) await steps()
  if (wanted.includes('skip')) await skip()
  if (wanted.includes('copy')) await copy()
  if (wanted.includes('scan')) await scan()
} finally {
  await browser.close()
  server.close()
}
const errors = [...new Set(pageErrors)].filter((e) => !/favicon/.test(e))
report(errors.length === 0, `no script errors or CSP violations in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`)
console.log(`\nbehaviour: ${passed} held, ${failed} failed`)
process.exit(failed ? 1 : 0)
