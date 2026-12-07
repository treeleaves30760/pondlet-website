import { readFileSync, readdirSync, statSync } from 'node:fs'
import { site } from '@/content/site'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = join(__dirname, '..', 'src')
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === 'captured' ? [] : files(path)
    return /\.(ts|vue)$/.test(name) ? [path] : []
  })
}

describe('links', () => {
  it('every outbound URL lives in src/content/site.ts', () => {
    for (const file of files(src)) {
      if (file.endsWith(join('content', 'site.ts'))) continue
      const text = readFileSync(file, 'utf8').replace(/https:\/\/schema\.org|https:\/\/opensource\.org\/licenses\/MIT|http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9|http:\/\/www\.w3\.org\/1999\/xhtml/g, '')
      expect(text.match(/https?:\/\/[^\s'"`)]+/g) ?? [], file).toEqual([])
    }
  })
})

describe('the address', () => {
  it('robots.txt names the sitemap on the same origin as the pages', () => {
    expect(site.origin).toBe('https://pondlet.treeleaves30760.com')
    const robots = readFileSync(join(process.cwd(), 'public', 'robots.txt'), 'utf8')
    expect(robots).toContain(`Sitemap: ${site.origin}/sitemap.xml`)
    const hosts = [...robots.matchAll(/https:\/\/[^/<\s]+/g)].map((m) => m[0])
    for (const host of hosts) expect(host).toBe(site.origin)
  })

  it('the sitemap is written by the build, never kept as a static file that could drift', () => {
    expect(() => statSync(join(process.cwd(), 'public', 'sitemap.xml'))).toThrow()
  })
})
