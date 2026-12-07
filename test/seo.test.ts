import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { docsSite, site } from '@/content/site'
import { LOCALE_KEYS, LOCALES } from '@/i18n'
import { MESSAGES } from '@/i18n/all'
import { alternates, capturedFrom, jsonLd, jsonLdText, sitemapXml } from '@/seo'

describe('seo', () => {
  it('names the version the captures were made with', () => {
    const version = readFileSync(join(process.cwd(), 'src', 'content', 'captured', 'version.txt'), 'utf8').trim()
    expect(version).toBe(`pondlet ${capturedFrom.version}`)
    for (const locale of LOCALE_KEYS) expect(MESSAGES[locale].start.note).toContain(capturedFrom.commit)
  })

  it('alternates: every language once, plus x-default on the English page', () => {
    expect(alternates()).toEqual([
      { hreflang: 'en', href: 'https://pondlet.treeleaves30760.com/' },
      { hreflang: 'zh-TW', href: 'https://pondlet.treeleaves30760.com/zh-tw/' },
      { hreflang: 'x-default', href: 'https://pondlet.treeleaves30760.com/' },
    ])
    // hreflang uses a form Google documents (language-region); <html lang> keeps the script.
    expect(LOCALES['zh-TW'].htmlLang).toBe('zh-Hant-TW')
  })

  it('sitemap: both pages, the alternates, and a lastmod only when known', () => {
    const xml = sitemapXml('2026-12-07')
    expect(xml.match(/<url>/g)).toHaveLength(2)
    expect(xml.match(/<lastmod>2026-12-07<\/lastmod>/g)).toHaveLength(2)
    expect(xml.match(/hreflang="x-default"/g)).toHaveLength(2)
    expect(sitemapXml()).not.toContain('<lastmod>')
    expect(() => sitemapXml('7 Dec 2026')).toThrow()
  })

  it('JSON-LD: the expected types, and nothing the page does not say', () => {
    for (const locale of LOCALE_KEYS) {
      const data = JSON.parse(jsonLdText(jsonLd(locale, MESSAGES[locale].meta)))
      const types = data['@graph'].map((n: { '@type': string }) => n['@type'])
      expect(types).toEqual(['WebSite', 'WebPage', 'SoftwareApplication', 'SoftwareSourceCode', 'Person'])
      const app = data['@graph'][2]
      expect(app.operatingSystem).toBe('Windows')
      expect(app.isAccessibleForFree).toBe(true)
      expect(app.offers.price).toBe('0')
      const text = JSON.stringify(data)
      for (const key of ['aggregateRating', 'review', 'datePublished', 'dateModified', 'downloadUrl', 'installUrl', 'email']) expect(text).not.toContain(`"${key}":`)
      expect(data['@graph'][4]).toEqual({ '@type': 'Person', '@id': 'https://github.com/treeleaves30760', name: 'treeleaves30760', url: 'https://github.com/treeleaves30760' })
    }
  })

  it('documentation links are on the documentation site, one page per docs/<name>.md', () => {
    for (const url of Object.values(site.docs)) expect(url).toMatch(new RegExp(`^${docsSite.replace(/[.]/g, '\\.')}/([a-z0-9-]+)?$`))
    for (const url of [site.repo, site.roadmap, site.licence]) expect(url.startsWith('https://github.com/treeleaves30760/pondlet')).toBe(true)
  })
})
