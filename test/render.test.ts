import { renderToString } from 'vue/server-renderer'
import { createSSRApp, h } from 'vue'
import { createHead } from '@unhead/vue/server'
import { describe, expect, it } from 'vitest'
import HomePage from '@/pages/HomePage.vue'

async function render(locale: 'en' | 'zh-TW') {
  const app = createSSRApp({ render: () => h(HomePage, { locale }) })
  app.use(createHead())
  const html = await renderToString(app)
  document.body.innerHTML = html
  return document.body
}

describe.each(['en', 'zh-TW'] as const)('the page in %s', (locale) => {
  it('has one h1 and headings that never skip a level', async () => {
    const body = await render(locale)
    expect(body.querySelectorAll('h1')).toHaveLength(1)
    let last = 1
    for (const h of body.querySelectorAll('h1, h2, h3, h4')) {
      const level = Number(h.tagName.slice(1))
      expect(level - last, h.textContent ?? '').toBeLessThanOrEqual(1)
      last = level
    }
  })

  it('has its landmarks, a skip link, and named images', async () => {
    const body = await render(locale)
    expect(body.querySelector('header')).not.toBeNull()
    expect(body.querySelector('main#main')).not.toBeNull()
    expect(body.querySelector('footer')).not.toBeNull()
    expect(body.querySelector('a.skip-link[href="#main"]')).not.toBeNull()
    for (const img of body.querySelectorAll('img')) expect(img.getAttribute('alt')?.length).toBeGreaterThan(10)
    for (const svg of body.querySelectorAll('svg[role="img"]')) expect(svg.getAttribute('aria-labelledby')).toBeTruthy()
  })

  it('prerenders "Try it" as eight tabs and all eight steps, in order, each with its commands', async () => {
    const body = await render(locale)
    const tabs = [...body.querySelectorAll('#start [role="tablist"] [role="tab"]')]
    const panels = [...body.querySelectorAll('#start [role="tabpanel"]')]
    expect(tabs).toHaveLength(8)
    expect(panels).toHaveLength(8)
    panels.forEach((p, i) => {
      const tab = tabs[i]!
      expect(tab.getAttribute('aria-controls')).toBe(p.id)
      expect(p.getAttribute('aria-labelledby')).toBe(tab.id)
      expect(tab.getAttribute('href')).toBe(`#${p.id}`)
      expect(tab.getAttribute('aria-selected')).toBe(i === 0 ? 'true' : 'false')
      expect(tab.getAttribute('tabindex')).toBe(i === 0 ? '0' : '-1')
      expect(p.querySelectorAll('.cmd').length, p.id).toBeGreaterThan(0)
    })
  })

  it('every button and link has a name', async () => {
    const body = await render(locale)
    for (const el of body.querySelectorAll('a, button')) {
      const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim()
      expect(name.length, el.outerHTML.slice(0, 80)).toBeGreaterThan(0)
    }
  })

  it('prerenders the pond as a real picture and the replay as text', async () => {
    const body = await render(locale)
    expect(body.querySelectorAll('#top svg.pond path.body')).toHaveLength(3)
    // The prerendered page is where the replay starts (chapter 1), so the first paint never swaps.
    expect(body.querySelector('#hero-transcript pre')?.textContent).toContain('reviewer   idle')
    expect(body.querySelector('#chapter-idle')?.getAttribute('aria-selected')).toBe('true')
  })

  it('carries no inline style attribute (the CSP allows none)', async () => {
    const body = await render(locale)
    expect([...body.querySelectorAll('[style]')].map((el) => el.outerHTML.slice(0, 120))).toEqual([])
  })
})
